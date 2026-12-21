"""Tests for features added in v1.5.0: PDF organize/watermark/page numbers/
thumbnails/compress levels, the pipeline engine, diagnostics and the
persistent worker (serve) protocol."""
import json
import os
import subprocess
import sys
import tempfile
import unittest

import fitz
from PIL import Image

from services.pdf_processing import pdf_ops
from services.automation import pipeline
from services.system import diagnostics

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WORKER = os.path.join(ROOT, "services", "python_worker", "worker.py")


def make_pdf(path, pages=3, with_image=False):
    doc = fitz.open()
    for i in range(pages):
        page = doc.new_page(width=595, height=842)
        page.insert_text((72, 100), f"Page {i + 1}", fontsize=24)
        if with_image:
            img = Image.effect_noise((800, 800), 64).convert("RGB")
            tmp = path + f".{i}.png"
            img.save(tmp)
            page.insert_image(fitz.Rect(72, 150, 500, 578), filename=tmp)
            os.remove(tmp)
    doc.save(path)
    doc.close()


def page_texts(path):
    with fitz.open(path) as doc:
        return [p.get_text().replace("\xa0", " ").strip() for p in doc]


class TestPdfV150(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.src = os.path.join(self.tmp.name, "src.pdf")
        make_pdf(self.src, pages=3)

    def tearDown(self):
        self.tmp.cleanup()

    def test_organize_reorders_rotates_and_drops(self):
        out = os.path.join(self.tmp.name, "org.pdf")
        pdf_ops.rotate_and_organize_pdf(self.src, out, [{"page": 3, "rotate": 90}], page_order=[3, 1])
        texts = page_texts(out)
        self.assertEqual(len(texts), 2)
        self.assertIn("Page 3", texts[0])
        self.assertIn("Page 1", texts[1])
        with fitz.open(out) as doc:
            self.assertEqual(doc[0].rotation, 90)

    def test_organize_rejects_invalid_page(self):
        with self.assertRaises(Exception):
            pdf_ops.rotate_and_organize_pdf(self.src, os.path.join(self.tmp.name, "x.pdf"), [], page_order=[9])

    def test_thumbnails(self):
        res = pdf_ops.render_thumbnails(self.src, max_size=120)
        self.assertEqual(res["page_count"], 3)
        self.assertEqual(len(res["pages"]), 3)
        self.assertTrue(res["pages"][0]["thumbnail"].startswith("data:image/"))

    def test_watermark_unicode_and_small(self):
        out = os.path.join(self.tmp.name, "wm.pdf")
        pdf_ops.watermark_pdf(self.src, out, "BẢN NHÁP – Tài liệu nội bộ")
        self.assertIn("BẢN NHÁP", "".join(page_texts(out)))
        # Font subsetting keeps the file small
        self.assertLess(os.path.getsize(out), 300_000)

    def test_page_numbers(self):
        out = os.path.join(self.tmp.name, "num.pdf")
        pdf_ops.add_page_numbers(self.src, out, fmt="Trang {n} / {total}", start_number=1)
        texts = page_texts(out)
        self.assertIn("Trang 1 / 3", texts[0])
        self.assertIn("Trang 3 / 3", texts[2])

    def test_compress_levels_shrink_images(self):
        big = os.path.join(self.tmp.name, "big.pdf")
        make_pdf(big, pages=2, with_image=True)
        out = os.path.join(self.tmp.name, "small.pdf")
        res = pdf_ops.compress_pdf(big, out, level="strong")
        self.assertTrue(os.path.exists(out))
        self.assertLessEqual(os.path.getsize(out), os.path.getsize(big))
        self.assertIsInstance(res, dict)


class TestPipeline(unittest.TestCase):
    def test_image_pipeline_and_temp_cleanup(self):
        with tempfile.TemporaryDirectory() as tmp:
            src = os.path.join(tmp, "photo.png")
            Image.new("RGB", (1200, 800), (200, 30, 30)).save(src)
            steps = [
                {"type": "image.resize", "params": {"mode": "fit", "width": 600, "height": 600}},
                {"type": "image.convert", "params": {"format": "WEBP", "quality": 80}},
            ]
            res = pipeline.run_pipeline(src, steps, tmp, output_stem="photo_web")
            out = res["output_path"]
            self.assertTrue(out.lower().endswith(".webp"))
            with Image.open(out) as im:
                self.assertLessEqual(max(im.size), 600)
            # never overwrites: second run gets a unique name
            res2 = pipeline.run_pipeline(src, steps, tmp, output_stem="photo_web")
            self.assertNotEqual(res2["output_path"], out)
            leftovers = [d for d in os.listdir(tempfile.gettempdir()) if d.startswith("hpx_pipeline_")]
            self.assertFalse(any(os.path.isdir(os.path.join(tempfile.gettempdir(), d)) and d in res.get("temp_dir", "") for d in leftovers))

    def test_pdf_pipeline(self):
        with tempfile.TemporaryDirectory() as tmp:
            src = os.path.join(tmp, "doc.pdf")
            make_pdf(src, pages=2)
            steps = [
                {"type": "pdf.watermark", "params": {"text": "MẬT"}},
                {"type": "pdf.page_numbers", "params": {}},
            ]
            res = pipeline.run_pipeline(src, steps, tmp)
            self.assertTrue(os.path.exists(res["output_path"]))
            self.assertIn("MẬT", "".join(page_texts(res["output_path"])))

    def test_unknown_step_fails_cleanly(self):
        with tempfile.TemporaryDirectory() as tmp:
            src = os.path.join(tmp, "a.png")
            Image.new("RGB", (10, 10)).save(src)
            with self.assertRaises(Exception):
                pipeline.run_pipeline(src, [{"type": "nope.nope", "params": {}}], tmp)


class TestDiagnostics(unittest.TestCase):
    def test_report_shape(self):
        rep = diagnostics.run_diagnostics()
        self.assertIn("checks", rep)
        ids = {c["id"] for c in rep["checks"]}
        self.assertIn("ffmpeg", ids)
        self.assertIsInstance(rep["healthy"], bool)


class TestServeProtocol(unittest.TestCase):
    def test_serve_roundtrip(self):
        env = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONUNBUFFERED="1")
        proc = subprocess.Popen(
            [sys.executable, WORKER, "--serve"],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            cwd=ROOT, env=env, text=True, encoding="utf-8",
        )
        try:
            ready = json.loads(proc.stdout.readline())
            self.assertEqual(ready.get("type"), "ready")
            proc.stdin.write(json.dumps({"id": "t1", "action": "ping", "params": {}}) + "\n")
            proc.stdin.write(json.dumps({"id": "t2", "action": "does:not_exist", "params": {}}) + "\n")
            proc.stdin.flush()
            results = {}
            while len(results) < 2:
                line = proc.stdout.readline()
                self.assertTrue(line, "worker closed stdout unexpectedly")
                msg = json.loads(line)
                if msg.get("type") == "result":
                    results[msg["id"]] = msg
            self.assertTrue(results["t1"]["success"])
            self.assertFalse(results["t2"]["success"])
            proc.stdin.write(json.dumps({"action": "__shutdown__"}) + "\n")
            proc.stdin.flush()
            proc.wait(timeout=15)
        finally:
            if proc.poll() is None:
                proc.kill()
            proc.stdin.close()
            proc.stdout.close()


if __name__ == "__main__":
    unittest.main()
