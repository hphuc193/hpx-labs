import os
import unittest
from PIL import Image
from services.image_processing import image_ops
from services.file_utilities import file_ops
from services.developer_tools import dev_ops
from services.pdf_processing import pdf_ops

FIXTURES_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "fixtures")
os.makedirs(FIXTURES_DIR, exist_ok=True)

class TestToolkitCore(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Create a sample test PNG image
        cls.sample_png = os.path.join(FIXTURES_DIR, "test_sample.png")
        img = Image.new("RGBA", (100, 100), (255, 0, 0, 255))
        img.save(cls.sample_png)
        
        # Create a sample text file
        cls.sample_txt = os.path.join(FIXTURES_DIR, "test_sample.txt")
        with open(cls.sample_txt, "w", encoding="utf-8") as f:
            f.write("Xin chao HPhuc Toolkit! Day la tep kiem thu.\n123456789\n")

    def test_image_info(self):
        info = image_ops.get_image_info(self.sample_png)
        self.assertEqual(info["width"], 100)
        self.assertEqual(info["height"], 100)
        self.assertEqual(info["format"], "PNG")
        self.assertTrue(info["has_alpha"])

    def test_image_convert_and_compress(self):
        out_jpg = os.path.join(FIXTURES_DIR, "out_test.jpg")
        res = image_ops.convert_image(self.sample_png, out_jpg, "JPG", quality=80)
        self.assertTrue(os.path.exists(out_jpg))
        self.assertEqual(res["format"], "JPEG")
        self.assertGreater(res["output_size"], 0)

        out_webp = os.path.join(FIXTURES_DIR, "out_test.webp")
        res_webp = image_ops.convert_image(self.sample_png, out_webp, "WEBP", quality=75)
        self.assertTrue(os.path.exists(out_webp))
        self.assertGreater(res_webp["output_size"], 0)

    def test_image_edit(self):
        out_edit = os.path.join(FIXTURES_DIR, "out_edited.png")
        res = image_ops.edit_image(self.sample_png, out_edit, {
            "resize": {"mode": "pixels", "width": 50, "height": 50},
            "rotate": 90
        })
        self.assertTrue(os.path.exists(out_edit))
        self.assertEqual(res["width"], 50)
        self.assertEqual(res["height"], 50)

    def test_file_hashes(self):
        hashes = file_ops.calculate_hashes(self.sample_txt)
        self.assertIn("sha256", hashes)
        self.assertEqual(len(hashes["sha256"]), 64)
        self.assertIn("md5", hashes)
        self.assertEqual(len(hashes["md5"]), 32)

    def test_zip_create_and_extract(self):
        out_zip = os.path.join(FIXTURES_DIR, "out_test.zip")
        res = file_ops.create_zip([self.sample_txt, self.sample_png], out_zip)
        self.assertTrue(os.path.exists(out_zip))
        self.assertEqual(res["total_files"], 2)

        extract_dir = os.path.join(FIXTURES_DIR, "extracted")
        res_ext = file_ops.extract_zip(out_zip, extract_dir)
        self.assertTrue(os.path.exists(extract_dir))
        self.assertEqual(res_ext["extracted_count"], 2)

    def test_qr_code_generation(self):
        out_qr = os.path.join(FIXTURES_DIR, "out_qr.png")
        res = dev_ops.generate_qr_code("https://github.com/hphuc-toolkit", out_qr)
        self.assertTrue(os.path.exists(out_qr))
        self.assertGreater(res["size_bytes"], 0)

    def test_sql_and_yaml(self):
        sql = "select id, name from users where status = 1 order by id desc"
        fmt = dev_ops.format_sql(sql)
        self.assertIn("SELECT", fmt)
        self.assertIn("FROM", fmt)

        yaml_str = "app:\n  name: HPhuc Toolkit\n  version: 1.0.0"
        json_res = dev_ops.yaml_to_json(yaml_str)
        self.assertIn('"HPhuc Toolkit"', json_res)

    def test_pdf_creation_and_merge(self):
        # Create PDF from image
        out_pdf1 = os.path.join(FIXTURES_DIR, "test_page1.pdf")
        pdf_ops.images_to_pdf([self.sample_png], out_pdf1)
        self.assertTrue(os.path.exists(out_pdf1))

        out_pdf2 = os.path.join(FIXTURES_DIR, "test_page2.pdf")
        pdf_ops.images_to_pdf([self.sample_png], out_pdf2)

        # Merge
        merged_pdf = os.path.join(FIXTURES_DIR, "merged.pdf")
        res_merge = pdf_ops.merge_pdfs([out_pdf1, out_pdf2], merged_pdf)
        self.assertTrue(os.path.exists(merged_pdf))
        self.assertEqual(res_merge["page_count"], 2)

    def test_ai_inpaint_and_edit(self):
        # 1. AI Inpaint with 4-channel RGBA canvas-style mask (all alpha=255, black bg, white center)
        import numpy as np
        import cv2

        # Create 100x100 test image with green background and red square in the center
        src_img = np.full((100, 100, 3), (0, 200, 0), dtype=np.uint8)
        cv2.rectangle(src_img, (40, 40), (60, 60), (0, 0, 255), -1)
        src_path = os.path.join(FIXTURES_DIR, "inpaint_src.png")
        cv2.imwrite(src_path, src_img)

        # Create 4-channel RGBA mask: black bg, white center, alpha=255 everywhere (exact canvas output)
        mask_rgba = np.zeros((100, 100, 4), dtype=np.uint8)
        mask_rgba[:, :, 3] = 255
        cv2.rectangle(mask_rgba, (38, 38), (62, 62), (255, 255, 255, 255), -1)
        mask_png = os.path.join(FIXTURES_DIR, "test_mask_rgba.png")
        cv2.imwrite(mask_png, mask_rgba)

        out_inpaint = os.path.join(FIXTURES_DIR, "out_inpaint.png")
        inpaint_res = image_ops.ai_inpaint_object(src_path, mask_png, output_path=out_inpaint, algorithm="telea")
        self.assertTrue(os.path.exists(out_inpaint))
        self.assertIn("data_url", inpaint_res)
        self.assertEqual(inpaint_res["width"], 100)

        # Verify that the red square was actually removed (center pixel is now green, not red!)
        inpainted_img = cv2.imread(out_inpaint)
        center_color = inpainted_img[50, 50]
        # In BGR, green is index 1, red is index 2
        self.assertGreater(int(center_color[1]), 100, "Green channel should dominate after inpainting")
        self.assertLess(int(center_color[2]), 50, "Red channel should be removed after inpainting")

        # 2. AI Edit Image (Auto Enhance & Style Anime)
        out_edit_ai = os.path.join(FIXTURES_DIR, "out_ai_edit.jpg")
        edit_res = image_ops.ai_edit_image(self.sample_png, mode="auto_enhance", output_path=out_edit_ai)
        self.assertTrue(os.path.exists(out_edit_ai))
        self.assertIn("data_url", edit_res)

        anime_res = image_ops.ai_edit_image(self.sample_png, mode="style_anime")
        self.assertEqual(anime_res["mode"], "style_anime")

    def test_worker_stdin_mode_and_safe_fps_parse(self):
        import subprocess
        import json
        from services.media_processing import ffmpeg_ops

        # Safe FPS parsing without eval()
        self.assertAlmostEqual(ffmpeg_ops._parse_fps("30000/1001"), 29.97, places=2)
        self.assertEqual(ffmpeg_ops._parse_fps("0/0"), 0.0)
        self.assertEqual(ffmpeg_ops._parse_fps("__import__('os').system('echo pwned')"), 0.0)

        # Single-shot --stdin worker mode
        worker_script = os.path.abspath("services/python_worker/worker.py")
        payload = json.dumps({"id": "stdin_test", "action": "ping", "params": {}})
        proc = subprocess.run(
            ["python", worker_script, "--stdin"],
            input=payload + "\n",
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=True,
        )
        res = json.loads(proc.stdout.strip().splitlines()[-1])
        self.assertTrue(res["success"])
        self.assertTrue(res["data"]["pong"])

if __name__ == "__main__":
    unittest.main()
