import os
import unittest
import tempfile
from PIL import Image
from services.media_processing import ffmpeg_ops

class TestContactSheet(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.mkdtemp(prefix="hphuc_cs_test_")
        # Create 6 sample test images in folder
        self.img_folder = os.path.join(self.temp_dir, "images")
        os.makedirs(self.img_folder, exist_ok=True)
        colors = [(255, 0, 0), (0, 255, 0), (0, 0, 255), (255, 255, 0), (255, 0, 255), (0, 255, 255)]
        for i, c in enumerate(colors):
            im = Image.new("RGB", (200, 150), color=c)
            im.save(os.path.join(self.img_folder, f"sample_{i+1:02d}.jpg"))

    def tearDown(self):
        import shutil
        if os.path.exists(self.temp_dir):
            shutil.rmtree(self.temp_dir, ignore_errors=True)

    def test_image_folder_contact_sheet(self):
        out_sheet = os.path.join(self.temp_dir, "contact_sheet_result.jpg")
        res = ffmpeg_ops.generate_contact_sheet(
            input_path=self.img_folder,
            output_path=out_sheet,
            columns=3,
            thumb_width=160,
            thumb_height=100,
            bg_color="#0F172A",
            num_frames=6,
            show_labels=True
        )

        self.assertTrue(os.path.exists(out_sheet))
        self.assertGreater(os.path.getsize(out_sheet), 0)
        self.assertEqual(res["frames_count"], 6)
        self.assertEqual(res["grid"], "3x2")

if __name__ == "__main__":
    unittest.main()
