import unittest
import os
import tempfile
import json
from services.media_processing import audio_ops

class TestAudioOps(unittest.TestCase):
    def test_timestamp_formatting(self):
        srt = audio_ops.format_srt_timestamp(65.432)
        self.assertEqual(srt, "00:01:05,432")

        vtt = audio_ops.format_vtt_timestamp(65.432)
        self.assertEqual(vtt, "00:01:05.432")

        srt_zero = audio_ops.format_srt_timestamp(0)
        self.assertEqual(srt_zero, "00:00:00,000")

    def test_text_to_speech_and_convert(self):
        with tempfile.TemporaryDirectory() as tmp_dir:
            out_mp3 = os.path.join(tmp_dir, "test_tts.mp3")
            out_wav = os.path.join(tmp_dir, "test_converted.wav")

            # 1. Generate short TTS
            res = audio_ops.text_to_speech("Xin chào HPX labs", out_mp3, language="vi", speed=1.0)
            self.assertTrue(os.path.exists(out_mp3))
            self.assertGreater(os.path.getsize(out_mp3), 500)
            self.assertIn("duration_seconds", res)

            # 2. Convert to WAV
            conv_res = audio_ops.convert_audio(out_mp3, out_wav, format="wav", sample_rate=16000, channels=1)
            self.assertTrue(os.path.exists(out_wav))
            self.assertGreater(os.path.getsize(out_wav), 1000)

            # 3. Trim audio
            out_trim = os.path.join(tmp_dir, "test_trim.wav")
            trim_res = audio_ops.trim_audio(out_wav, out_trim, start_time="00:00:00", duration="00:00:01")
            self.assertTrue(os.path.exists(out_trim))

            # 4. Tempo adjust
            out_tempo = os.path.join(tmp_dir, "test_tempo.wav")
            tempo_res = audio_ops.adjust_audio_tempo(out_wav, out_tempo, speed=1.25)
            self.assertTrue(os.path.exists(out_tempo))

            # 5. Denoise
            out_denoise = os.path.join(tmp_dir, "test_denoise.wav")
            denoise_res = audio_ops.denoise_audio(out_wav, out_denoise, noise_reduction_db=10)
            self.assertTrue(os.path.exists(out_denoise))

    def test_voice_clone_and_profiling(self):
        with tempfile.TemporaryDirectory() as tmp_dir:
            test_audio = "tests/fixtures/audio.mp3"
            test_video = "tests/fixtures/test_video.mp4"

            # 1. Voice profiling on audio file
            prof_audio = audio_ops.analyze_voice_profile(test_audio, duration=3.0)
            self.assertIn("f0_hz", prof_audio)
            self.assertIn("gender", prof_audio)
            self.assertIn("voice_type", prof_audio)
            self.assertIn("sample_path", prof_audio)
            self.assertTrue(os.path.exists(prof_audio["sample_path"]))

            # 2. Voice profiling on video file
            prof_video = audio_ops.analyze_voice_profile(test_video, duration=3.0)
            self.assertIn("f0_hz", prof_video)
            self.assertIn("gender", prof_video)
            self.assertTrue(os.path.exists(prof_video["sample_path"]))

            # 3. Neural Voice Clone TTS
            out_cloned = os.path.join(tmp_dir, "cloned_speech.mp3")
            clone_res = audio_ops.clone_voice_tts(
                reference_path=test_audio,
                text="Xin chào, giọng nói đã được nhân bản thành công.",
                output_path=out_cloned,
                engine="neural_acoustic",
                language="vi",
                duration=3.0
            )
            self.assertTrue(os.path.exists(out_cloned))
            self.assertGreater(os.path.getsize(out_cloned), 1000)
            self.assertEqual(clone_res["engine"], "neural_acoustic")

            # 4. Speech to speech voice conversion
            out_converted = os.path.join(tmp_dir, "sts_converted.mp3")
            sts_res = audio_ops.convert_voice_speech_to_speech(
                source_path=test_audio,
                reference_path=test_audio,
                output_path=out_converted
            )
            self.assertTrue(os.path.exists(out_converted))
            self.assertGreater(os.path.getsize(out_converted), 1000)

if __name__ == "__main__":
    unittest.main()
