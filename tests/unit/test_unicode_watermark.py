import os
import unittest
import tempfile
import json
import subprocess
import sys
from PIL import Image
from services.image_processing import image_ops

class TestUnicodeWatermark(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.mkdtemp(prefix="hphuc_unicode_test_")
        self.sample_img_path = os.path.join(self.temp_dir, "sample.png")
        # Create base test image
        img = Image.new("RGB", (600, 400), color=(70, 130, 180))
        img.save(self.sample_img_path)

    def tearDown(self):
        import shutil
        if os.path.exists(self.temp_dir):
            shutil.rmtree(self.temp_dir, ignore_errors=True)

    def test_watermark_vietnamese_phuc(self):
        out_path = os.path.join(self.temp_dir, "out_phuc.png")
        res = image_ops.edit_image(
            self.sample_img_path,
            out_path,
            options={
                "watermark_text": "Ảnh của Hoàng Phúc",
                "watermark_position": "bottom-right",
                "watermark_opacity": 200
            }
        )
        self.assertTrue(os.path.exists(out_path))
        self.assertGreater(os.path.getsize(out_path), 0)
        self.assertEqual(res["width"], 600)

    def test_watermark_vietnamese_anh(self):
        out_path = os.path.join(self.temp_dir, "out_anh.png")
        res = image_ops.edit_image(
            self.sample_img_path,
            out_path,
            options={
                "watermark_text": "Đặng Thị Ánh – Ứng dụng Việt Nam",
                "watermark_position": "center",
                "watermark_opacity": 180
            }
        )
        self.assertTrue(os.path.exists(out_path))
        self.assertGreater(os.path.getsize(out_path), 0)

    def test_watermark_copyright_symbols(self):
        out_path = os.path.join(self.temp_dir, "out_symbols.png")
        res = image_ops.edit_image(
            self.sample_img_path,
            out_path,
            options={
                "watermark_text": "© Hoàng Phúc — 100%",
                "watermark_position": "top-left",
                "watermark_opacity": 220
            }
        )
        self.assertTrue(os.path.exists(out_path))
        self.assertGreater(os.path.getsize(out_path), 0)

    def test_watermark_tiled_mode(self):
        out_path = os.path.join(self.temp_dir, "out_tiled.png")
        res = image_ops.edit_image(
            self.sample_img_path,
            out_path,
            options={
                "watermark_text": "Copyright 2026",
                "watermark_tiled": True,
                "watermark_rotation": -35,
                "watermark_opacity": 90
            }
        )
        self.assertTrue(os.path.exists(out_path))
        self.assertGreater(os.path.getsize(out_path), 0)

    def test_unicode_filename_support(self):
        # File with Vietnamese diacritics in path
        unicode_in_path = os.path.join(self.temp_dir, "Ảnh phong cảnh Đà Lạt.png")
        unicode_out_path = os.path.join(self.temp_dir, "Kết quả xử lý Việt Nam.png")
        img = Image.new("RGB", (400, 300), color=(34, 139, 34))
        img.save(unicode_in_path)

        res = image_ops.edit_image(
            unicode_in_path,
            unicode_out_path,
            options={
                "watermark_text": "Đà Lạt Mộng Mơ — 2026",
                "watermark_position": "bottom-right"
            }
        )
        self.assertTrue(os.path.exists(unicode_out_path))
        self.assertGreater(os.path.getsize(unicode_out_path), 0)

    def test_worker_cli_unicode_ipc(self):
        # Test worker.py subprocess directly via JSON CLI call with Vietnamese characters
        worker_script = os.path.abspath("services/python_worker/worker.py")
        out_path = os.path.join(self.temp_dir, "out_worker_unicode.png")
        
        req = {
            "id": "test_unicode_ipc",
            "action": "image:edit",
            "params": {
                "input_path": self.sample_img_path,
                "output_path": out_path,
                "options": {
                    "watermark_text": "Ảnh của Hoàng Phúc — Đặng Thị Ánh \u1ea2"
                }
            }
        }
        
        env = os.environ.copy()
        env["PYTHONUTF8"] = "1"
        env["PYTHONIOENCODING"] = "utf-8"
        
        proc = subprocess.run(
            [sys.executable, worker_script, json.dumps(req, ensure_ascii=False)],
            capture_output=True,
            text=True,
            encoding="utf-8",
            env=env
        )
        
        self.assertEqual(proc.returncode, 0, f"Worker failed: {proc.stderr}")
        response = json.loads(proc.stdout.strip())
        self.assertTrue(response.get("success"), f"Worker returned failure: {response}")
        self.assertTrue(os.path.exists(out_path))

if __name__ == "__main__":
    unittest.main()
