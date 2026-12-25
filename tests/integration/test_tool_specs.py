"""Runs every tool of the interface with the exact parameters its form produces.

The specs live in TypeScript (lib/toolSpecs.ts); esbuild (installed with Vite) turns
them into JSON, then each action is executed for real and previewed.
Set HPX_SPEC_PART=1/3 to run one part of the list.
Set HPX_TEST_MODELS=1 to include AI background removal (downloads its model).
Set HPX_WORKER_EXE to a packaged worker.exe to test it instead of the source code.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)

import fitz
from docx import Document
from openpyxl import Workbook
from PIL import Image, ImageDraw, ImageFont

from services.python_worker import worker

SPEC_JS = r"""
const { SPECS, defaults, buildParams, outputExt } = require(process.argv[2]);
const over = JSON.parse(process.argv[3]);
const file = { png: 'a.png', pdf: 'a.pdf', mp4: 'a.mp4', mp3: 'a.mp3', docx: 'a.docx', xlsx: 'a.xlsx', pptx: 'a.pptx', md: 'a.md', zip: 'a.zip' };
const out = {};
for (const [id, s] of Object.entries(SPECS)) {
  const src = s.accepts.map((e) => file[e]).find(Boolean) || 'a.png';
  const v = { ...defaults(s), ...(s.previewValues && s.fields.some((f) => f.key === 'engine') ? { engine: 'builtin' } : {}), ...(over[id] || {}) };
  const p = buildParams(s, v, 'vi');
  if (s.multiKey) p[s.multiKey] = [src, src.replace('a.', 'b.')]; else p[s.inputKey || 'input_path'] = src;
  if (s.dir) p.output_dir = 'out_' + id; else if (s.ext) p.output_path = 'out_' + id + '.' + outputExt(s, v, src);
  out[id] = { action: s.action, params: p, preview: s.preview !== 'none', multi: s.multiKey || null };
}
console.log(JSON.stringify(out));
"""
OVERRIDES = {
    "pdf_stamp": {"image_path": "a.png"}, "pdf_redact": {"terms": "Trang"}, "pdf_protect": {"password": "x1", "confirm": "x1"}, "pdf_unlock": {"password": "x1"},
    "office_replace": {"find": "Xin", "replace": "Chao"}, "office_mail_merge": {"data_path": "a.xlsx"}, "office_split_excel": {"mode": "column", "column": "Phòng"},
    "media_trim": {"end": "0:02"}, "media_gif": {"end": "0:01"}, "media_subtitles": {"subtitle_path": "a.srt"}, "media_music": {"audio_path": "a.mp3"},
    "media_target": {"target_mb": 1}, "audio_trim": {"end": "0:02"}, "img_ocr": {"language": "en-US"}, "pdf_ocr": {"language": "en-US"},
}
SKIP = {"office_ppt_pdf": "needs PowerPoint"}
if not os.environ.get("HPX_TEST_MODELS"):
    SKIP["img_rembg"] = "downloads a 170 MB model"


def make_inputs(d):
    p = lambda n: os.path.join(d, n)
    for n, c in (("a.png", "#e8e2d4"), ("b.png", "#1f4d3a")):
        im = Image.new("RGB", (640, 480), c)
        ImageDraw.Draw(im).ellipse((180, 100, 460, 380), fill="#c65d3b")
        ImageDraw.Draw(im).text((30, 20), "HELLO WORLD 2026", fill="#000000" if n == "a.png" else "#ffffff", font=ImageFont.truetype("arial.ttf", 48))
        im.save(p(n))
    import qrcode
    qrcode.make("hpx-labs").save(p("qr.png"))
    for n in ("a.pdf", "b.pdf"):
        doc = fitz.open()
        for i in range(3):
            page = doc.new_page()
            page.insert_text((72, 90), f"Trang {i + 1} noi dung", fontsize=18)
            page.insert_image(fitz.Rect(72, 120, 372, 345), filename=p("a.png"))
        doc.save(p(n))
        doc.close()
    enc = fitz.open(p("a.pdf"))
    enc.save(p("locked.pdf"), encryption=fitz.PDF_ENCRYPT_AES_256, user_pw="x1", owner_pw="x1")
    enc.close()
    for n in ("a.docx", "b.docx"):
        w = Document()
        w.add_heading("Xin chào", 1)
        w.add_paragraph("Gửi {{Tên}} ở phòng {{Phòng}}")
        t = w.add_table(rows=2, cols=2)
        for i, v in enumerate(("Tên", "SL", "Bút", "5")):
            t.cell(i // 2, i % 2).text = v
        w.add_picture(p("a.png"), width=2000000)
        w.save(p(n))
    for n in ("a.xlsx", "b.xlsx"):
        wb = Workbook()
        for r in (("Tên", "Phòng", "Lương"), ("An", "IT", 10), ("Bình", "HR", 20)):
            wb.active.append(r)
        wb.save(p(n))
    with open(p("a.md"), "w", encoding="utf-8") as f:
        f.write("# Tiêu đề\n\n- một\n- hai\n")
    with open(p("a.srt"), "w", encoding="utf-8") as f:
        f.write("1\n00:00:00,000 --> 00:00:02,000\nXin chào\n")
    with zipfile.ZipFile(p("a.zip"), "w") as z:
        z.write(p("a.md"), "a.md")
    ff = ["ffmpeg", "-y", "-v", "error"]
    for n in ("a", "b"):
        subprocess.run(ff + ["-f", "lavfi", "-i", "testsrc=s=320x240:d=3:r=15", "-f", "lavfi", "-i", "sine=d=3", "-pix_fmt", "yuv420p", p(n + ".mp4")], check=True)
        subprocess.run(ff + ["-f", "lavfi", "-i", "sine=d=2:f=500", "-f", "lavfi", "-i", "anullsrc=d=1.2", "-f", "lavfi", "-i", "sine=d=1.5:f=900",
                             "-filter_complex", "[0][1][2]concat=n=3:v=0:a=1", p(n + ".mp3")], check=True)


class PackagedWorker:
    """Talks to worker.exe the way the desktop app does (JSON lines over --serve)."""

    def __init__(self, exe):
        env = dict(os.environ, PYTHONIOENCODING="utf-8", HPX_BIN_DIR=os.path.join(ROOT, "build", "bin"))
        self.proc = subprocess.Popen([exe, "--serve"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=env, encoding="utf-8")
        self.count = 0

    def handle_action(self, action, params):
        self.count += 1
        self.proc.stdin.write(json.dumps({"id": str(self.count), "action": action, "params": params}) + "\n")
        self.proc.stdin.flush()
        for line in self.proc.stdout:
            try:
                msg = json.loads(line)
            except ValueError:
                continue
            if str(msg.get("id")) != str(self.count) or "success" not in msg:
                continue
            if not msg["success"]:
                raise RuntimeError(f"{msg.get('error')}\n{msg.get('details')}")
            return msg.get("data") or msg.get("result") or msg
        raise RuntimeError("worker.exe stopped")

    def close(self):
        self.proc.kill()
        self.proc.communicate()


@unittest.skipUnless(shutil.which("node") and shutil.which("ffmpeg"), "needs node and ffmpeg")
class ToolSpecTests(unittest.TestCase):
    def test_every_tool(self):
        d = tempfile.mkdtemp(prefix="hpx_specs_")
        self.addCleanup(shutil.rmtree, d, True)
        make_inputs(d)
        bundle, js = os.path.join(d, "specs.cjs"), os.path.join(d, "run.cjs")
        esbuild = os.path.join(ROOT, "node_modules", "esbuild", "bin", "esbuild")
        subprocess.run(["node", esbuild, os.path.join(ROOT, "apps/desktop/renderer/src/lib/toolSpecs.ts"), "--bundle", "--platform=node", "--format=cjs", f"--outfile={bundle}", "--log-level=error"], check=True)
        with open(js, "w", encoding="utf-8") as f:
            f.write(SPEC_JS)
        specs = json.loads(subprocess.run(["node", js, bundle, json.dumps(OVERRIDES)], capture_output=True, encoding="utf-8", check=True).stdout)

        part, total = (int(x) for x in os.environ.get("HPX_SPEC_PART", "1/1").split("/"))
        worker.report_progress = lambda *_: None
        run = worker.handle_action
        if os.environ.get("HPX_WORKER_EXE"):
            packaged = PackagedWorker(os.path.abspath(os.environ["HPX_WORKER_EXE"]))
            self.addCleanup(packaged.close)
            run = packaged.handle_action
        cwd = os.getcwd()
        os.chdir(d)
        self.addCleanup(os.chdir, cwd)
        absolute = lambda v: os.path.join(d, v) if isinstance(v, str) and (v.startswith("out_") or os.path.exists(os.path.join(d, v)) and v) else [absolute(x) for x in v] if isinstance(v, list) else v
        for i, (tid, s) in enumerate(specs.items()):
            if tid in SKIP or i % total != part - 1:
                continue
            if tid == "pdf_unlock":
                s["params"]["input_path"] = "locked.pdf"
            if tid == "dev_qr_read":
                s["params"]["input_path"] = "qr.png"
            params = {k: absolute(v) for k, v in s["params"].items()}
            with self.subTest(tool=tid, action=s["action"]):
                t0 = time.time()
                res = run(s["action"], dict(params))
                if "output_path" in params:
                    self.assertTrue(os.path.getsize(params["output_path"]) > 0)
                elif "output_dir" in params:
                    self.assertTrue(os.listdir(params["output_dir"]))
                t1 = time.time()
                if s["preview"]:
                    pr = run("preview:run", {"action": s["action"], "params": params})
                    self.assertNotIn(pr["after"]["kind"], ("none",), pr)
                    print(f"{tid}: {t1 - t0:.1f}s, preview {pr['after']['kind']} {time.time() - t1:.1f}s", file=sys.stderr)
                else:
                    print(f"{tid}: {t1 - t0:.1f}s", file=sys.stderr)


if __name__ == "__main__":
    unittest.main()
