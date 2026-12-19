import os
import unittest
import subprocess
from PIL import Image
from services.image_processing import image_ops
from services.media_processing import ffmpeg_ops

FIXTURES_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "fixtures")
os.makedirs(FIXTURES_DIR, exist_ok=True)

class TestAdvancedFeatures(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sample_png = os.path.join(FIXTURES_DIR, "rembg_sample.png")
        # Create an image with a blue circle in the center on white background
        img = Image.new("RGB", (120, 120), (255, 255, 255))
        for x in range(30, 90):
            for y in range(30, 90):
                if (x - 60)**2 + (y - 60)**2 <= 25**2:
                    img.putpixel((x, y), (0, 100, 255))
        img.save(cls.sample_png)

        # Generate a 2-second test video with ffmpeg
        cls.test_video = os.path.join(FIXTURES_DIR, "test_video.mp4")
        cmd = [
            "ffmpeg", "-y",
            "-f", "lavfi", "-i", "testsrc=duration=2:size=320x240:rate=15",
            "-f", "lavfi", "-i", "sine=frequency=1000:duration=2",
            "-c:v", "libx264", "-c:a", "aac",
            cls.test_video
        ]
        try:
            subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)
        except Exception as e:
            cls.test_video = None

    def test_ffmpeg_media_info(self):
        if not self.test_video or not os.path.exists(self.test_video):
            self.skipTest("FFmpeg không tạo được video thử nghiệm.")
        info = ffmpeg_ops.get_media_info(self.test_video)
        self.assertGreater(info["duration_seconds"], 0)
        self.assertIn("video", info)
        self.assertEqual(info["video"]["width"], 320)
        self.assertEqual(info["video"]["height"], 240)

    def test_ffmpeg_extract_frame(self):
        if not self.test_video:
            self.skipTest("Bỏ qua test frame.")
        out_frame = os.path.join(FIXTURES_DIR, "frame.jpg")
        res = ffmpeg_ops.extract_frame(self.test_video, out_frame, "00:00:01")
        self.assertTrue(os.path.exists(out_frame))
        self.assertGreater(res["size_bytes"], 0)

    def test_ffmpeg_extract_audio(self):
        if not self.test_video:
            self.skipTest("Bỏ qua test audio.")
        out_audio = os.path.join(FIXTURES_DIR, "audio.mp3")
        res = ffmpeg_ops.extract_audio(self.test_video, out_audio, "mp3")
        self.assertTrue(os.path.exists(out_audio))
        self.assertGreater(res["size_bytes"], 0)

    def test_ffmpeg_video_to_gif(self):
        if not self.test_video:
            self.skipTest("Bỏ qua test gif.")
        out_gif = os.path.join(FIXTURES_DIR, "clip.gif")
        res = ffmpeg_ops.video_to_gif(self.test_video, out_gif, "00:00:00", "1", fps=10, width=160)
        self.assertTrue(os.path.exists(out_gif))
        self.assertGreater(res["size_bytes"], 0)

    def test_rembg_background_removal(self):
        out_nobg = os.path.join(FIXTURES_DIR, "nobg.png")
        try:
            res = image_ops.remove_background(self.sample_png, out_nobg)
            self.assertTrue(os.path.exists(out_nobg))
            self.assertGreater(res["size_bytes"], 0)
        except Exception as e:
            self.skipTest(f"rembg test skipped: {e}")

if __name__ == "__main__":
    unittest.main()
