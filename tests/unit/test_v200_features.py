"""Tests for v2.0.0: Office conversions, new PDF/image/media tools, previews."""
import csv
import json
import os
import shutil
import subprocess
import tempfile
import unittest
import zipfile

import fitz
from docx import Document
from openpyxl import Workbook, load_workbook
from PIL import Image, ImageDraw

from services.file_utilities import file_ops
from services.image_processing import image_ops
from services.media_processing import ffmpeg_ops
from services.python_worker import extra_actions
from services.python_worker.worker import handle_action

HAS_FFMPEG = shutil.which("ffmpeg") is not None


def act(name, **params):
    return extra_actions.handle(name, params, lambda *_: None, handle_action)


def size_of(path):
    with Image.open(path) as im:
        return im.size


class Base(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp(prefix="hpx_test_")

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def p(self, name):
        return os.path.join(self.dir, name)


class OfficeTests(Base):
    def setUp(self):
        super().setUp()
        self.docx = self.p("báo cáo.docx")
        d = Document()
        d.add_heading("Báo cáo quý", 1)
        d.add_paragraph("Kính gửi Nguyễn Văn An, tổng cộng 15 mục.")
        t = d.add_table(rows=1, cols=3)
        for c, v in zip(t.rows[0].cells, ("Tên", "SL", "Giá")):
            c.text = v
        for r in (("Bút", "10", "2500"), ("Vở", "5", "12000")):
            for c, v in zip(t.add_row().cells, r):
                c.text = v
        d.save(self.docx)
        self.xlsx = self.p("bảng.xlsx")
        wb = Workbook()
        ws = wb.active
        ws.title = "Dữ liệu"
        for r in (("Tên", "Phòng", "Lương"), ("An", "IT", 100), ("Bình", "HR", 200), ("An", "IT", 100), ("Chi", "IT", 300)):
            ws.append(r)
        wb.save(self.xlsx)

    def test_word_pdf_word_round_trip(self):
        pdf = self.p("o.pdf")
        act("office:word_to_pdf", input_path=self.docx, output_path=pdf, engine="builtin")
        with fitz.open(pdf) as doc:
            text = doc[0].get_text()
        self.assertIn("Nguyễn Văn An", text)
        self.assertIn("12000", text)
        back = self.p("back.docx")
        act("office:pdf_to_word", input_path=pdf, output_path=back, mode="text")
        self.assertIn("Nguyễn Văn An", "\n".join(x.text for x in Document(back).paragraphs))

    def test_excel_pdf_excel_round_trip(self):
        pdf = self.p("o.pdf")
        act("office:excel_to_pdf", input_path=self.xlsx, output_path=pdf, engine="builtin", orientation="auto", grid=True)
        out = self.p("b.xlsx")
        act("office:pdf_to_excel", input_path=pdf, output_path=out, layout="single", numbers="en")
        cells = [c for r in load_workbook(out).active.iter_rows(values_only=True) for c in r]
        self.assertIn("Bình", cells)
        self.assertIn(200, cells)

    def test_word_excel_both_ways(self):
        x = self.p("w.xlsx")
        act("office:word_to_excel", input_path=self.docx, output_path=x, numbers="en")
        self.assertIn(12000, [c for ws in load_workbook(x) for r in ws.iter_rows(values_only=True) for c in r])
        w = self.p("e.docx")
        act("office:excel_to_word", input_path=self.xlsx, output_path=w)
        self.assertEqual(Document(w).tables[0].cell(2, 0).text, "Bình")

    def test_replace_keeps_original(self):
        out = self.p("r.docx")
        act("office:word_replace", input_path=self.docx, output_path=out, find="nguyễn văn an", replace="Trần Bình", match_case=False)
        self.assertIn("Trần Bình", "\n".join(x.text for x in Document(out).paragraphs))
        self.assertIn("Nguyễn Văn An", "\n".join(x.text for x in Document(self.docx).paragraphs))

    def test_mail_merge_one_file_per_row(self):
        tpl = self.p("mẫu.docx")
        d = Document()
        d.add_paragraph("Chào {{Tên}}, phòng {{Phòng}}")
        d.save(tpl)
        out = self.p("merged")
        r = act("office:mail_merge", template_path=tpl, data_path=self.xlsx, output_dir=out, name_field="Tên", fmt="docx")
        self.assertEqual(len(r["output_files"]), 4)
        self.assertEqual(len(set(r["output_files"])), 4)  # "An" appears twice
        self.assertIn("Chào An, phòng IT", [x.text for x in Document(r["output_files"][0]).paragraphs])

    def test_clean_split_convert(self):
        c = self.p("c.xlsx")
        act("office:clean_excel", input_path=self.xlsx, output_path=c, dedupe=True, trim=True, drop_empty=True)
        self.assertEqual(load_workbook(c).active.max_row, 4)
        r = act("office:split_excel", input_path=self.xlsx, output_dir=self.p("s"), mode="column", column="Phòng")
        self.assertEqual(len(r["output_files"]), 2)
        j = self.p("o.json")
        act("office:convert_sheet", input_path=self.xlsx, output_path=j, fmt="json")
        with open(j, encoding="utf-8") as f:
            self.assertEqual(json.load(f)[1]["Tên"], "Bình")
        v = self.p("o.csv")
        act("office:convert_sheet", input_path=self.xlsx, output_path=v, fmt="csv", delimiter=";")
        with open(v, encoding="utf-8-sig") as f:
            self.assertEqual(list(csv.reader(f, delimiter=";"))[1][0], "An")

    def test_merge(self):
        w = self.p("m.docx")
        act("office:merge_word", file_list=[self.docx, self.docx], output_path=w)
        self.assertEqual(len(Document(w).tables), 2)
        x = self.p("m.xlsx")
        act("office:merge_excel", file_list=[self.xlsx, self.xlsx], output_path=x, mode="stack", add_source=False)
        self.assertEqual(load_workbook(x).active.max_row, 9)


class PdfTests(Base):
    def setUp(self):
        super().setUp()
        self.pdf = self.p("a.pdf")
        doc = fitz.open()
        for i in range(4):
            doc.new_page().insert_text((72, 100), f"Trang {i + 1} secret 0912", fontsize=20)
        doc.save(self.pdf)
        doc.close()

    def test_redact_removes_the_text(self):
        out = self.p("r.pdf")
        act("pdf:redact", input_path=self.pdf, output_path=out, terms="secret\n0912", color="#000000")
        with fitz.open(out) as d:
            text = "".join(p.get_text() for p in d)
        self.assertNotIn("secret", text)
        self.assertNotIn("0912", text)

    def test_nup_and_crop(self):
        out = self.p("n.pdf")
        act("pdf:nup", input_path=self.pdf, output_path=out, per_sheet=4)
        with fitz.open(out) as d:
            self.assertEqual(len(d), 1)
        act("pdf:crop", input_path=self.pdf, output_path=out, mode="auto", margin_mm=2)
        with fitz.open(out) as d, fitz.open(self.pdf) as o:
            self.assertLess(d[0].rect.height, o[0].rect.height)

    def test_merge_bookmarks_and_images_to_a4(self):
        out = self.p("m.pdf")
        handle_action("pdf:merge", {"file_list": [self.pdf, self.pdf], "output_path": out, "bookmarks": True})
        with fitz.open(out) as d:
            self.assertEqual(len(d), 8)
            self.assertEqual([t[2] for t in d.get_toc()], [1, 5])
        img = self.p("i.png")
        Image.new("RGB", (800, 400), "red").save(img)
        handle_action("pdf:images_to_pdf", {"image_paths": [img], "output_path": out, "page_size": "a4", "margin_mm": 10})
        with fitz.open(out) as d:
            self.assertGreater(d[0].rect.width, d[0].rect.height)


class ImageTests(Base):
    def make(self, name="a.png", size=(400, 200), color="#336699"):
        p = self.p(name)
        im = Image.new("RGB", size, color)
        ImageDraw.Draw(im).rectangle((10, 10, 60, 60), fill="white")
        im.save(p)
        return p

    def test_resize_keeps_proportions(self):
        out = self.p("o.png")
        image_ops.edit_image(self.make(), out, {"resize": {"mode": "pixels", "width": 100, "height": 100, "preserve_aspect": True}})
        self.assertEqual(size_of(out), (100, 50))
        image_ops.edit_image(self.make(), out, {"crop_ratio": "1:1"})
        self.assertEqual(size_of(out), (200, 200))

    def test_exif_orientation_is_applied(self):
        p = self.p("phone.jpg")
        im = Image.new("RGB", (400, 200))
        ex = im.getexif()
        ex[0x0112] = 6
        im.save(p, exif=ex)
        out = self.p("o.png")
        image_ops.convert_image(p, out, "PNG")
        self.assertEqual(size_of(out), (200, 400))

    def test_new_tools(self):
        a, b = self.make("a.png"), self.make("b.png", color="#aa3322")
        act("image:stitch", input_paths=[a, b], output_path=self.p("s.png"), direction="vertical")
        self.assertEqual(size_of(self.p("s.png")), (400, 400))
        r = act("image:split_grid", input_path=a, output_dir=self.p("g"), rows=2, columns=3, square=False)
        self.assertEqual(len(r["output_files"]), 6)
        act("image:gif", input_paths=[a, b], output_path=self.p("g.gif"), duration_ms=100, width=100)
        with Image.open(self.p("g.gif")) as gif:
            self.assertEqual(gif.n_frames, 2)
        noise = self.p("n.png")
        Image.effect_noise((900, 900), 80).convert("RGB").save(noise)
        act("image:target_size", input_path=noise, output_path=self.p("t.jpg"), target_kb=60)
        self.assertLessEqual(os.path.getsize(self.p("t.jpg")), 60 * 1024)


class PreviewTests(Base):
    def test_preview_never_touches_the_source_folder(self):
        img = self.p("a.png")
        Image.new("RGB", (300, 300), "green").save(img)
        r = act("preview:run", action="image:compress", params={"input_path": img, "output_path": "preview.jpg", "quality": 50})
        self.assertEqual(r["after"]["kind"], "image")
        self.assertTrue(r["after"]["src"].startswith("data:image"))
        self.assertEqual(os.listdir(self.dir), ["a.png"])

    def test_preview_file_kinds(self):
        csvp = self.p("a.csv")
        with open(csvp, "w", encoding="utf-8") as f:
            f.write("a,b\n1,2\n")
        self.assertEqual(act("preview:file", path=csvp)["kind"], "table")
        txt = self.p("a.txt")
        with open(txt, "w", encoding="utf-8") as f:
            f.write("xin chào")
        self.assertIn("xin chào", act("preview:file", path=txt)["text"])


class FileTests(Base):
    def test_zip_keeps_files_with_the_same_name(self):
        items = []
        for i in range(2):
            os.makedirs(self.p(str(i)))
            items.append(self.p(f"{i}/same.txt"))
            with open(items[-1], "w") as f:
                f.write(str(i))
        file_ops.create_zip(items, self.p("o.zip"))
        with zipfile.ZipFile(self.p("o.zip")) as z:
            self.assertEqual(len(set(z.namelist())), 2)


@unittest.skipUnless(HAS_FFMPEG, "FFmpeg not installed")
class MediaTests(Base):
    def setUp(self):
        super().setUp()
        self.vid = self.p("v.mp4")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "testsrc=s=320x240:d=4:r=15", "-f", "lavfi", "-i", "sine=d=4",
                        "-pix_fmt", "yuv420p", "-g", "200", "-shortest", self.vid], check=True)

    def info(self, p):
        r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=width,height:format=duration", "-of", "json", p], capture_output=True, text=True, check=True)
        j = json.loads(r.stdout)
        v = next((s for s in j["streams"] if "width" in s), {})
        return v.get("width"), v.get("height"), float(j["format"]["duration"])

    def test_convert_keeps_aspect_ratio(self):
        out = self.p("c.mp4")
        ffmpeg_ops.convert_video(self.vid, out, resolution="160x160")
        self.assertEqual(self.info(out)[:2], (160, 120))

    def test_precise_trim(self):
        out = self.p("t.mp4")
        ffmpeg_ops.trim_video(self.vid, out, "1", "1.5", precise=True)
        self.assertAlmostEqual(self.info(out)[2], 1.5, delta=0.2)

    def test_speed_merge_reframe(self):
        out = self.p("s.mp4")
        act("media:speed", input_path=self.vid, output_path=out, speed=2, keep_audio=True)
        self.assertAlmostEqual(self.info(out)[2], 2, delta=0.3)
        act("media:merge", input_paths=[self.vid, self.vid], output_path=out, size="first", fps=15)
        self.assertAlmostEqual(self.info(out)[2], 8, delta=0.5)
        act("media:reframe", input_path=self.vid, output_path=out, ratio="1:1", mode="blur", height=240)
        w, h, _ = self.info(out)
        self.assertEqual(w, h)


if __name__ == "__main__":
    unittest.main()
