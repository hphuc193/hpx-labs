import os
import sys
import subprocess
import json
import math
import tempfile
import re
from typing import Dict, Any, List, Optional, Callable
import speech_recognition as sr
import requests
from pydub import AudioSegment
from pydub.silence import detect_silence

def format_srt_timestamp(seconds: float) -> str:
    """Formats seconds into SRT timestamp format: HH:MM:SS,mmm"""
    total_ms = int(round(seconds * 1000))
    hours = total_ms // 3600000
    minutes = (total_ms % 3600000) // 60000
    secs = (total_ms % 60000) // 1000
    millis = total_ms % 1000
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"

def format_vtt_timestamp(seconds: float) -> str:
    """Formats seconds into WebVTT timestamp format: HH:MM:SS.mmm"""
    total_ms = int(round(seconds * 1000))
    hours = total_ms // 3600000
    minutes = (total_ms % 3600000) // 60000
    secs = (total_ms % 60000) // 1000
    millis = total_ms % 1000
    return f"{hours:02d}:{minutes:02d}:{secs:02d}.{millis:03d}"

def get_audio_duration(file_path: str) -> float:
    """Get accurate audio duration in seconds via ffprobe"""
    cmd = [
        "ffprobe",
        "-v", "quiet",
        "-print_format", "json",
        "-show_format",
        "-show_streams",
        file_path
    ]
    try:
        proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
        data = json.loads(proc.stdout)
        dur = float(data.get("format", {}).get("duration", 0))
        if dur > 0:
            return dur
        for s in data.get("streams", []):
            if s.get("duration"):
                return float(s.get("duration"))
    except Exception:
        pass
    return 0.0

def get_chunk_boundaries(total_ms: int, silences: List[List[int]], min_ms: int = 18000, max_ms: int = 35000) -> List[tuple]:
    """Calculates chunk boundaries that slice strictly at natural silences."""
    if total_ms <= 55000:
        return [(0, total_ms)]
    boundaries = []
    current_start = 0
    while current_start < total_ms:
        if total_ms - current_start <= max_ms:
            boundaries.append((current_start, total_ms))
            break
        w_start = current_start + min_ms
        w_end = current_start + max_ms
        candidates = [s for s in silences if s[0] >= w_start and s[1] <= w_end]
        if not candidates:
            candidates = [s for s in silences if s[0] >= w_start - 6000 and s[0] <= w_end + 6000]
        if candidates:
            best = max(candidates, key=lambda s: (s[1] - s[0]))
            cut = (best[0] + best[1]) // 2
        else:
            cut = w_end
        boundaries.append((current_start, cut))
        current_start = cut
    return boundaries

def transcribe_with_whisper_api(
    input_wav: str,
    api_key: str,
    provider: str = "groq",
    model: str = "whisper-large-v3",
    language: str = "vi-VN",
    progress_callback: Optional[Callable[[int, str], None]] = None
) -> Dict[str, Any]:
    def notify(p: int, m: str):
        if progress_callback:
            try:
                progress_callback(p, m)
            except Exception:
                pass

    if not api_key or not api_key.strip():
        raise ValueError("Chưa cung cấp API Key. Vui lòng nhập API Key để sử dụng mô hình Whisper Cloud (Groq hoặc OpenAI).")

    url = "https://api.groq.com/openai/v1/audio/transcriptions" if provider == "groq" else "https://api.openai.com/v1/audio/transcriptions"
    
    notify(25, f"Đang chuẩn bị dữ liệu gửi tới Whisper Cloud AI ({provider.upper()})...")

    # Check file size. If larger than 20MB, compress to 48k mono MP3 for transmission
    file_to_send = input_wav
    temp_mp3 = None
    if os.path.exists(input_wav) and os.path.getsize(input_wav) > 20 * 1024 * 1024:
        notify(30, "Tệp lớn hơn 20MB, đang nén định dạng tối ưu gửi đám mây...")
        temp_mp3 = input_wav + ".compressed.mp3"
        cmd = ["ffmpeg", "-y", "-i", input_wav, "-ar", "16000", "-ac", "1", "-b:a", "48k", temp_mp3]
        subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)
        file_to_send = temp_mp3

    headers = {
        "Authorization": f"Bearer {api_key.strip()}"
    }

    lang_code = language.split("-")[0].lower() if "-" in language else language.lower()

    notify(45, f"Đang tải lên và xử lý qua mô hình {model} ({provider.upper()})...")

    try:
        with open(file_to_send, "rb") as f:
            files = {
                "file": (os.path.basename(file_to_send), f, "audio/mpeg" if file_to_send.endswith(".mp3") else "audio/wav")
            }
            data = {
                "model": model or ("whisper-large-v3" if provider == "groq" else "whisper-1"),
                "language": lang_code,
                "response_format": "verbose_json"
            }
            resp = requests.post(url, headers=headers, files=files, data=data, timeout=180)

        notify(80, "Đã nhận phản hồi từ AI, đang phân tách phân đoạn thời gian...")

        if resp.status_code != 200:
            err_msg = resp.text
            try:
                err_json = resp.json()
                err_msg = err_json.get("error", {}).get("message", resp.text)
            except Exception:
                pass
            raise RuntimeError(f"Lỗi từ Whisper API ({provider.upper()} - {resp.status_code}): {err_msg}")

        res_json = resp.json()
        raw_text = res_json.get("text", "").strip()
        raw_segments = res_json.get("segments", [])

        segments = []
        for idx, seg in enumerate(raw_segments):
            st = float(seg.get("start", 0))
            et = float(seg.get("end", 0))
            seg_text = seg.get("text", "").strip()
            if seg_text:
                segments.append({
                    "id": idx + 1,
                    "start": round(st, 2),
                    "end": round(et, 2),
                    "start_formatted": format_srt_timestamp(st),
                    "end_formatted": format_srt_timestamp(et),
                    "text": seg_text
                })

        return {
            "text": raw_text,
            "segments": segments
        }
    finally:
        if temp_mp3 and os.path.exists(temp_mp3):
            try:
                os.remove(temp_mp3)
            except Exception:
                pass

def patch_av_open_for_faster_whisper():
    """
    Fixes TypeError: open() got an unexpected keyword argument 'metadata_errors'
    in PyAV with faster-whisper.
    """
    try:
        import av
        if not hasattr(av, "_hpx_patched"):
            orig_open = av.open
            def safe_open(*args, **kwargs):
                kwargs.pop("metadata_errors", None)
                return orig_open(*args, **kwargs)
            av.open = safe_open
            av._hpx_patched = True
    except Exception:
        pass

def transcribe_with_faster_whisper(
    input_wav: str,
    model_size: str = "base",
    language: str = "vi-VN",
    progress_callback: Optional[Callable[[int, str], None]] = None
) -> Dict[str, Any]:
    patch_av_open_for_faster_whisper()
    def notify(p: int, m: str):
        if progress_callback:
            try:
                progress_callback(p, m)
            except Exception:
                pass

    notify(25, f"Đang khởi tạo mô hình Faster-Whisper ({model_size}) trên CPU...")
    from faster_whisper import WhisperModel
    lang_code = language.split("-")[0].lower() if "-" in language else language.lower()
    selected_model = model_size if model_size in ["tiny", "base", "small"] else "base"
    model = WhisperModel(selected_model, device="cpu", compute_type="int8")

    notify(45, "Đang nhận diện giọng nói và cấu trúc văn bản ngoại tuyến...")
    segments_gen, info = model.transcribe(input_wav, language=lang_code, beam_size=5)

    segments = []
    text_pieces = []
    for idx, seg in enumerate(segments_gen):
        t = seg.text.strip()
        if t:
            text_pieces.append(t)
            segments.append({
                "id": idx + 1,
                "start": round(seg.start, 2),
                "end": round(seg.end, 2),
                "start_formatted": format_srt_timestamp(seg.start),
                "end_formatted": format_srt_timestamp(seg.end),
                "text": t
            })
    return {
        "text": " ".join(text_pieces).strip(),
        "segments": segments
    }

def transcribe_with_google_pro(
    normalized_wav_path: str,
    language: str = "vi-VN",
    total_duration: float = 0.0,
    progress_callback: Optional[Callable[[int, str], None]] = None
) -> Dict[str, Any]:
    def notify(p: int, m: str):
        if progress_callback:
            try:
                progress_callback(p, m)
            except Exception:
                pass

    recognizer = sr.Recognizer()
    recognizer.energy_threshold = 40
    recognizer.dynamic_energy_threshold = False

    segments: List[Dict[str, Any]] = []
    full_text_list: List[str] = []

    # If audio is short (<= 55s), transcribe in ONE single pass with 0 cuts
    if total_duration > 0 and total_duration <= 55.0:
        notify(30, "Tệp âm thanh ngắn (≤ 55s), đang nhận diện nguyên vẹn trong một lượt...")
        try:
            with sr.AudioFile(normalized_wav_path) as source:
                audio_data = recognizer.record(source)
                txt = recognizer.recognize_google(audio_data, language=language)
                if txt.strip():
                    full_text_list.append(txt.strip())
                    segments.append({
                        "id": 1,
                        "start": 0.0,
                        "end": round(total_duration, 2),
                        "start_formatted": format_srt_timestamp(0.0),
                        "end_formatted": format_srt_timestamp(total_duration),
                        "text": txt.strip()
                    })
        except sr.UnknownValueError:
            pass
        except Exception:
            pass
        notify(85, "Nhận diện hoàn tất, đang trích xuất câu...")
    else:
        # Load audio into pydub to slice at natural silences
        notify(22, "Đang tải phổ âm thanh và phân tích khoảng lặng giữa các câu...")
        sound = AudioSegment.from_file(normalized_wav_path)
        total_ms = len(sound)

        # Detect silences (pauses between words/sentences)
        silence_thresh = max(-48.0, sound.dBFS - 14.0)
        silences = detect_silence(sound, min_silence_len=300, silence_thresh=silence_thresh)
        if not silences:
            silences = detect_silence(sound, min_silence_len=250, silence_thresh=max(-42.0, sound.dBFS - 10.0))

        boundaries = get_chunk_boundaries(total_ms, silences, min_ms=18000, max_ms=35000)
        total_chunks = len(boundaries)
        notify(28, f"Đã tối ưu hóa thành {total_chunks} phân đoạn ngắt câu tự nhiên.")

        with tempfile.TemporaryDirectory() as tmp_dir:
            for i, (st_ms, et_ms) in enumerate(boundaries):
                chunk_slice = sound[st_ms:et_ms]
                if len(chunk_slice) < 500:
                    continue

                chunk_wav = os.path.join(tmp_dir, f"chunk_{i:04d}.wav")
                chunk_slice.export(chunk_wav, format="wav")

                start_sec = st_ms / 1000.0
                end_sec = et_ms / 1000.0
                curr_pct = 30 + int(((i + 1) / total_chunks) * 55)
                notify(curr_pct, f"Đang nhận diện đoạn {i+1}/{total_chunks} ({format_srt_timestamp(start_sec)} - {format_srt_timestamp(end_sec)})...")

                chunk_text = ""
                try:
                    with sr.AudioFile(chunk_wav) as source:
                        audio_data = recognizer.record(source)
                        chunk_text = recognizer.recognize_google(audio_data, language=language)
                except sr.UnknownValueError:
                    chunk_text = ""
                except Exception:
                    chunk_text = ""

                if chunk_text.strip():
                    full_text_list.append(chunk_text.strip())
                    segments.append({
                        "id": len(segments) + 1,
                        "start": round(start_sec, 2),
                        "end": round(end_sec, 2),
                        "start_formatted": format_srt_timestamp(start_sec),
                        "end_formatted": format_srt_timestamp(end_sec),
                        "text": chunk_text.strip()
                    })

    return {
        "text": " ".join(full_text_list).strip(),
        "segments": segments
    }

def transcribe_audio(
    input_path: str,
    output_path: Optional[str] = None,
    language: str = "vi-VN",
    output_format: str = "all",
    engine: str = "google_pro",
    api_key: Optional[str] = None,
    api_provider: str = "groq",
    whisper_model: str = "whisper-large-v3",
    progress_callback: Optional[Callable[[int, str], None]] = None
) -> Dict[str, Any]:
    """
    Transcribes an audio or video file to text and subtitles (SRT, VTT) with high accuracy.
    Supports Google Speech Pro (smart silence slicing & volume normalization),
    Cloud Whisper API (Groq/OpenAI), and Local faster-whisper.
    """
    def notify(p: int, m: str):
        if progress_callback:
            try:
                progress_callback(p, m)
            except Exception:
                pass

    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Tệp không tồn tại: {input_path}")

    notify(5, "Đang đọc thông tin tệp âm thanh/video...")
    total_duration = get_audio_duration(input_path)

    with tempfile.TemporaryDirectory() as tmp_dir:
        notify(12, "Đang chuẩn hóa âm lượng chuẩn EBU R128 và dải tần giọng nói...")
        # Pre-normalize and standardize input to 16kHz mono WAV with loudness normalization
        normalized_wav = os.path.join(tmp_dir, "normalized_16k.wav")
        norm_cmd = [
            "ffmpeg", "-y",
            "-i", input_path,
            "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,highpass=f=80",
            "-ar", "16000",
            "-ac", "1",
            normalized_wav
        ]
        norm_proc = subprocess.run(norm_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if not os.path.exists(normalized_wav) or os.path.getsize(normalized_wav) < 100:
            # Fallback simple conversion if loudnorm fails
            norm_cmd_simple = [
                "ffmpeg", "-y",
                "-i", input_path,
                "-ar", "16000",
                "-ac", "1",
                normalized_wav
            ]
            subprocess.run(norm_cmd_simple, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)

        if total_duration <= 0.0:
            total_duration = get_audio_duration(normalized_wav)

        if engine == "whisper_api":
            result_data = transcribe_with_whisper_api(
                normalized_wav,
                api_key=api_key or "",
                provider=api_provider or "groq",
                model=whisper_model or "whisper-large-v3",
                language=language,
                progress_callback=progress_callback
            )
        elif engine == "whisper_local":
            result_data = transcribe_with_faster_whisper(
                normalized_wav,
                model_size=whisper_model or "base",
                language=language,
                progress_callback=progress_callback
            )
        else: # default: google_pro
            result_data = transcribe_with_google_pro(
                normalized_wav,
                language=language,
                total_duration=total_duration,
                progress_callback=progress_callback
            )

    notify(90, "Đang khởi tạo các tệp phụ đề SRT, WebVTT và tài liệu...")
    full_text = result_data.get("text", "").strip()
    segments = result_data.get("segments", [])

    if not full_text:
        full_text = "(Không nhận diện được giọng nói hoặc tệp âm thanh chỉ có nhạc nền/yên lặng)"

    # Build SubRip (.srt) Subtitles
    srt_lines = []
    for s in segments:
        srt_lines.append(str(s["id"]))
        srt_lines.append(f"{format_srt_timestamp(s['start'])} --> {format_srt_timestamp(s['end'])}")
        srt_lines.append(s["text"])
        srt_lines.append("")
    srt_content = "\n".join(srt_lines)

    # Build WebVTT (.vtt) Subtitles
    vtt_lines = ["WEBVTT", ""]
    for s in segments:
        vtt_lines.append(str(s["id"]))
        vtt_lines.append(f"{format_vtt_timestamp(s['start'])} --> {format_vtt_timestamp(s['end'])}")
        vtt_lines.append(s["text"])
        vtt_lines.append("")
    vtt_content = "\n".join(vtt_lines)

    # Write output file if requested
    saved_file = None
    if output_path:
        os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
        ext = os.path.splitext(output_path)[1].lower()
        if ext == ".srt":
            with open(output_path, "w", encoding="utf-8") as f:
                f.write(srt_content)
        elif ext == ".vtt":
            with open(output_path, "w", encoding="utf-8") as f:
                f.write(vtt_content)
        elif ext == ".json":
            with open(output_path, "w", encoding="utf-8") as f:
                json.dump({
                    "text": full_text,
                    "segments": segments,
                    "duration": total_duration,
                    "language": language
                }, f, ensure_ascii=False, indent=2)
        else:
            with open(output_path, "w", encoding="utf-8") as f:
                f.write(full_text)
        saved_file = output_path

    word_count = len(full_text.split()) if full_text else 0
    notify(100, "Hoàn tất nhận diện giọng nói!")

    return {
        "text": full_text,
        "srt": srt_content,
        "vtt": vtt_content,
        "segments": segments,
        "total_segments": len(segments),
        "language": language,
        "duration_seconds": round(total_duration, 2),
        "word_count": word_count,
        "output_path": saved_file,
        "engine": engine
    }

def text_to_speech(
    text: str,
    output_path: str,
    language: str = "vi",
    speed: float = 1.0,
    engine: str = "auto"
) -> Dict[str, Any]:
    """
    Converts text to speech audio file (.mp3 / .wav) with natural or offline voice.
    Supports speed adjustment (0.5x to 2.0x).
    """
    if not text.strip():
        raise ValueError("Nội dung văn bản không được để trống")

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    temp_raw = output_path + ".tmp.mp3"

    used_engine = "gTTS (Google Natural Voice)"
    try:
        if engine == "offline":
            raise RuntimeError("Chế độ ngoại tuyến được chọn")
        # Online natural voice with gTTS
        from gtts import gTTS
        # gTTS lang codes: 'vi', 'en', 'ja', 'ko', 'zh-CN', 'fr', 'de', 'es'
        lang_code = language.split("-")[0].lower() if "-" in language else language.lower()
        tts = gTTS(text=text.strip(), lang=lang_code, slow=False)
        tts.save(temp_raw)
    except Exception as e:
        # Offline Windows SAPI5 fallback with pyttsx3
        used_engine = "pyttsx3 (Windows SAPI5 Offline)"
        import pyttsx3
        py_engine = pyttsx3.init()
        # Adjust rate
        rate = py_engine.getProperty('rate')
        py_engine.setProperty('rate', int(rate * speed))
        temp_wav = output_path + ".tmp.wav"
        py_engine.save_to_file(text.strip(), temp_wav)
        py_engine.runAndWait()
        temp_raw = temp_wav

    # If speed needs adjusting and we used gTTS or need format conversion
    cmd = ["ffmpeg", "-y", "-i", temp_raw]
    if abs(speed - 1.0) > 0.05:
        cmd.extend(["-filter:a", f"atempo={speed}"])
    
    target_ext = os.path.splitext(output_path)[1].lower()
    if target_ext == ".mp3":
        cmd.extend(["-c:a", "libmp3lame", "-b:a", "192k"])
    elif target_ext == ".wav":
        cmd.extend(["-c:a", "pcm_s16le"])
    elif target_ext == ".m4a" or target_ext == ".aac":
        cmd.extend(["-c:a", "aac", "-b:a", "192k"])
    
    cmd.append(output_path)
    subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)

    # Clean up temp files
    if os.path.exists(temp_raw):
        try:
            os.remove(temp_raw)
        except Exception:
            pass

    dur = get_audio_duration(output_path)
    size_bytes = os.path.getsize(output_path)

    return {
        "output_path": output_path,
        "duration_seconds": round(dur, 2),
        "size_bytes": size_bytes,
        "engine": used_engine,
        "language": language,
        "speed": speed
    }

def convert_audio(
    input_path: str,
    output_path: str,
    format: str = "mp3",
    bitrate: str = "192k",
    sample_rate: int = 44100,
    channels: int = 2
) -> Dict[str, Any]:
    """
    Extracts audio from video or converts between audio formats.
    """
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Tệp không tồn tại: {input_path}")

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    cmd = ["ffmpeg", "-y", "-i", input_path, "-vn"]

    if sample_rate > 0:
        cmd.extend(["-ar", str(sample_rate)])
    if channels in (1, 2):
        cmd.extend(["-ac", str(channels)])

    fmt = format.lower()
    if fmt == "mp3":
        cmd.extend(["-c:a", "libmp3lame", "-b:a", bitrate])
    elif fmt == "wav":
        cmd.extend(["-c:a", "pcm_s16le"])
    elif fmt in ("aac", "m4a"):
        cmd.extend(["-c:a", "aac", "-b:a", bitrate])
    elif fmt == "flac":
        cmd.extend(["-c:a", "flac"])
    elif fmt == "ogg":
        cmd.extend(["-c:a", "libvorbis", "-b:a", bitrate])
    elif fmt == "opus":
        cmd.extend(["-c:a", "libopus", "-b:a", bitrate])

    cmd.append(output_path)
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"Lỗi chuyển đổi âm thanh: {proc.stderr}")

    dur = get_audio_duration(output_path)
    size_bytes = os.path.getsize(output_path)
    return {
        "output_path": output_path,
        "format": format.upper(),
        "duration_seconds": round(dur, 2),
        "size_bytes": size_bytes,
        "bitrate": bitrate,
        "sample_rate": sample_rate
    }

def trim_audio(
    input_path: str,
    output_path: str,
    start_time: str = "00:00:00",
    duration: Optional[str] = None,
    end_time: Optional[str] = None,
    fade_in: float = 0,
    fade_out: float = 0
) -> Dict[str, Any]:
    """
    Cuts and trims audio with optional fade-in and fade-out.
    """
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Tệp không tồn tại: {input_path}")

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    cmd = ["ffmpeg", "-y", "-ss", start_time, "-i", input_path]

    if duration:
        cmd.extend(["-t", duration])
    elif end_time:
        cmd.extend(["-to", end_time])

    # Fade filters
    filters = []
    if fade_in > 0:
        filters.append(f"afade=t=in:ss=0:d={fade_in}")
    if fade_out > 0:
        # approximate segment length
        seg_dur = 10.0
        if duration:
            parts = [float(p) for p in duration.split(":")]
            if len(parts) == 3:
                seg_dur = parts[0]*3600 + parts[1]*60 + parts[2]
            elif len(parts) == 1:
                seg_dur = parts[0]
        filters.append(f"afade=t=out:st={max(0, seg_dur - fade_out)}:d={fade_out}")

    if filters:
        cmd.extend(["-af", ",".join(filters)])

    cmd.append(output_path)
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"Lỗi cắt âm thanh: {proc.stderr}")

    dur = get_audio_duration(output_path)
    size_bytes = os.path.getsize(output_path)
    return {
        "output_path": output_path,
        "duration_seconds": round(dur, 2),
        "size_bytes": size_bytes
    }

def adjust_audio_tempo(
    input_path: str,
    output_path: str,
    speed: float = 1.25
) -> Dict[str, Any]:
    """
    Adjusts audio playback speed (0.5x to 2.0x) without altering pitch.
    """
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Tệp không tồn tại: {input_path}")

    speed = max(0.5, min(2.0, float(speed)))
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)

    cmd = [
        "ffmpeg", "-y",
        "-i", input_path,
        "-filter:a", f"atempo={speed}",
        output_path
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"Lỗi điều chỉnh tốc độ âm thanh: {proc.stderr}")

    dur = get_audio_duration(output_path)
    return {
        "output_path": output_path,
        "speed": speed,
        "duration_seconds": round(dur, 2),
        "size_bytes": os.path.getsize(output_path)
    }

def boost_and_normalize_audio(
    input_path: str,
    output_path: str,
    gain_db: float = 6.0,
    normalize: bool = True
) -> Dict[str, Any]:
    """
    Boosts audio volume and normalizes dynamic range using EBU R128 standard.
    """
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Tệp không tồn tại: {input_path}")

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    filters = []
    if gain_db != 0:
        filters.append(f"volume={gain_db}dB")
    if normalize:
        filters.append("loudnorm=I=-16:TP=-1.5:LRA=11")

    cmd = ["ffmpeg", "-y", "-i", input_path]
    if filters:
        cmd.extend(["-filter:a", ",".join(filters)])
    cmd.append(output_path)

    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"Lỗi khuếch đại âm thanh: {proc.stderr}")

    dur = get_audio_duration(output_path)
    return {
        "output_path": output_path,
        "gain_db": gain_db,
        "normalized": normalize,
        "duration_seconds": round(dur, 2),
        "size_bytes": os.path.getsize(output_path)
    }

def denoise_audio(
    input_path: str,
    output_path: str,
    noise_reduction_db: int = 12,
    high_pass_hz: int = 80
) -> Dict[str, Any]:
    """
    Filters background hum, hiss, and ambient noise using FFT denoiser + High-pass filter.
    """
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Tệp không tồn tại: {input_path}")

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    nr = max(5, min(30, int(noise_reduction_db)))
    
    # afftdn (FFT based audio denoiser) + highpass (cuts mic rumble below 80Hz)
    filters = [
        f"highpass=f={high_pass_hz}",
        f"afftdn=nr={nr}:nf=-50"
    ]

    cmd = [
        "ffmpeg", "-y",
        "-i", input_path,
        "-filter:a", ",".join(filters),
        output_path
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"Lỗi lọc tạp âm: {proc.stderr}")

    dur = get_audio_duration(output_path)
    return {
        "output_path": output_path,
        "noise_reduction_db": nr,
        "duration_seconds": round(dur, 2),
        "size_bytes": os.path.getsize(output_path)
    }

def extract_clean_voice_sample(
    input_path: str,
    output_path: str,
    start_time: str = "00:00:00",
    duration: float = 15.0
) -> Dict[str, Any]:
    """
    Extracts a clean, speech-optimized 16kHz mono WAV sample from any audio or video file.
    Applies high-pass filter (80Hz) to cut rumble, mild denoising, and volume normalization.
    """
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Tệp không tồn tại: {input_path}")

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    
    cmd = [
        "ffmpeg", "-y",
        "-ss", str(start_time),
        "-i", input_path,
        "-t", str(duration),
        "-vn",
        "-af", "highpass=f=80,afftdn=nr=10:nf=-45,loudnorm=I=-16:TP=-1.5:LRA=11",
        "-ar", "16000",
        "-ac", "1",
        output_path
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if not os.path.exists(output_path) or os.path.getsize(output_path) < 100:
        cmd_fallback = [
            "ffmpeg", "-y",
            "-ss", str(start_time),
            "-i", input_path,
            "-t", str(duration),
            "-vn",
            "-ar", "16000",
            "-ac", "1",
            output_path
        ]
        subprocess.run(cmd_fallback, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)

    dur = get_audio_duration(output_path)
    return {
        "output_path": output_path,
        "duration_seconds": round(dur, 2),
        "size_bytes": os.path.getsize(output_path)
    }

def analyze_voice_profile(
    input_path: str,
    start_time: str = "00:00:00",
    duration: float = 15.0,
    progress_callback: Optional[Callable[[int, str], None]] = None
) -> Dict[str, Any]:
    """
    Analyzes an audio or video file to extract the speaker's vocal characteristics (Voice DNA):
    - Fundamental Frequency (F0 in Hz) via autocorrelation
    - Gender & Vocal Register (Bass, Baritone, Tenor, Alto, Mezzo-Soprano, Soprano)
    - Timbre Spectral Centroid (Brightness) & 4-Band Energy (Warmth & Resonance)
    - Estimated Speaking Rate (Tempo / WPM)
    - Playable preview snippet path
    """
    def notify(p: int, m: str):
        if progress_callback:
            try:
                progress_callback(p, m)
            except Exception:
                pass

    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Tệp không tồn tại: {input_path}")

    notify(15, "Đang trích xuất kênh âm thanh sạch từ tệp audio/video mẫu...")
    
    cache_dir = os.path.join(tempfile.gettempdir(), "hpx_voice_profiles")
    os.makedirs(cache_dir, exist_ok=True)
    base_name = os.path.splitext(os.path.basename(input_path))[0]
    sample_wav = os.path.join(cache_dir, f"{base_name}_voice_sample.wav")
    
    extract_clean_voice_sample(input_path, sample_wav, start_time=start_time, duration=duration)
    sample_dur = get_audio_duration(sample_wav)

    notify(40, "Đang phân tích phổ tần số cơ bản (F0) và độ cao giọng nói...")
    import scipy.io.wavfile as wavfile
    import numpy as np

    sr_read, raw_data = wavfile.read(sample_wav)
    if raw_data.ndim > 1:
        data = raw_data.mean(axis=1).astype(np.float64)
    else:
        data = raw_data.astype(np.float64)

    # Autocorrelation pitch extraction
    frame_size = int(sr_read * 0.04)  # 40ms frame
    hop_size = int(sr_read * 0.02)    # 20ms hop
    min_lag = int(sr_read / 450)      # 450 Hz max (soprano/child)
    max_lag = int(sr_read / 65)       # 65 Hz min (deep bass)

    f0_list = []
    voiced_signal = []

    for i in range(0, len(data) - frame_size, hop_size):
        frame = data[i : i + frame_size]
        energy = np.sum(frame ** 2)
        if energy < 1e5:
            continue
        corr = np.correlate(frame, frame, mode="full")[len(frame) - 1 :]
        search = corr[min_lag:max_lag]
        if len(search) == 0:
            continue
        peak_idx = np.argmax(search) + min_lag
        f0 = sr_read / peak_idx
        if 65 <= f0 <= 450:
            f0_list.append(f0)
            voiced_signal.extend(frame[:hop_size])

    if len(f0_list) > 0:
        median_f0 = float(np.median(f0_list))
        f0_std = float(np.std(f0_list))
    else:
        median_f0 = 135.0
        f0_std = 15.0

    notify(65, "Đang tính toán đặc trưng âm sắc (Timbre) và năng lượng dải tần...")
    
    # Gender & Vocal Classification
    if median_f0 < 115:
        gender = "male"
        voice_type = "Nam trầm (Bass)"
    elif median_f0 < 155:
        gender = "male"
        voice_type = "Nam trung (Baritone)"
    elif median_f0 < 185:
        gender = "male"
        voice_type = "Nam cao (Tenor)"
    elif median_f0 < 210:
        gender = "female"
        voice_type = "Nữ trầm (Alto)"
    elif median_f0 < 255:
        gender = "female"
        voice_type = "Nữ trung (Mezzo-Soprano)"
    else:
        gender = "female"
        voice_type = "Nữ cao (Soprano)"

    # Spectral centroid (Timbre Brightness) & 4-Band profile
    if len(voiced_signal) > 512:
        v_sig = np.array(voiced_signal[:sr_read * 8])
        fft_mag = np.abs(np.fft.rfft(v_sig))
        freqs = np.fft.rfftfreq(len(v_sig), 1.0 / sr_read)
        spectral_centroid = float(np.sum(freqs * fft_mag) / (np.sum(fft_mag) + 1e-9))
        
        bass_mask = freqs < 250
        body_mask = (freqs >= 250) & (freqs < 1000)
        mid_mask = (freqs >= 1000) & (freqs < 4000)
        air_mask = freqs >= 4000
        
        tot_energy = np.sum(fft_mag) + 1e-9
        bass_ratio = np.sum(fft_mag[bass_mask]) / tot_energy
        body_ratio = np.sum(fft_mag[body_mask]) / tot_energy
        mid_ratio = np.sum(fft_mag[mid_mask]) / tot_energy
        air_ratio = np.sum(fft_mag[air_mask]) / tot_energy
        
        warmth_idx = max(0, min(100, int((bass_ratio * 1.5 + body_ratio * 1.2) * 120)))
        brightness_idx = max(0, min(100, int((spectral_centroid / 2500.0) * 80)))
    else:
        spectral_centroid = 1200.0
        warmth_idx = 55
        brightness_idx = 50
        bass_ratio, body_ratio, mid_ratio, air_ratio = 0.25, 0.35, 0.30, 0.10

    # Estimate speaking tempo (WPM)
    try:
        with open(sample_wav, "rb") as f_wav:
            sound = AudioSegment.from_file(f_wav, format="wav")
            silences = detect_silence(sound, min_silence_len=200, silence_thresh=sound.dBFS - 12.0)
            speech_duration_sec = (len(sound) - sum((e - s) for s, e in silences)) / 1000.0
            speech_duration_sec = max(1.0, speech_duration_sec)
            tempo_wpm = int(round(135 + (speech_duration_sec / max(1.0, sample_dur)) * 15))
            tempo_wpm = max(90, min(220, tempo_wpm))
    except Exception:
        tempo_wpm = 145

    base_voice_vi = "vi-VN-HoaiMyNeural" if gender == "female" else "vi-VN-NamMinhNeural"
    base_f0 = 220.0 if gender == "female" else 130.0
    rec_pitch_shift = round(median_f0 - base_f0, 1)

    notify(95, "Đã hoàn tất phân tích Voice DNA!")

    return {
        "sample_path": sample_wav,
        "input_path": input_path,
        "duration_seconds": round(sample_dur, 2),
        "f0_hz": round(median_f0, 1),
        "f0_std": round(f0_std, 1),
        "gender": gender,
        "voice_type": voice_type,
        "spectral_centroid_hz": round(spectral_centroid, 1),
        "brightness_idx": brightness_idx,
        "warmth_idx": warmth_idx,
        "tempo_wpm": tempo_wpm,
        "recommended_base_voice": base_voice_vi,
        "recommended_pitch_shift": rec_pitch_shift,
        "eq_profile": {
            "bass_ratio": round(float(bass_ratio), 3),
            "body_ratio": round(float(body_ratio), 3),
            "mid_ratio": round(float(mid_ratio), 3),
            "air_ratio": round(float(air_ratio), 3)
        }
    }

def clone_voice_tts(
    reference_path: str,
    text: str,
    output_path: str,
    engine: str = "neural_acoustic",
    language: str = "vi",
    gender_override: Optional[str] = "auto",
    pitch_adjustment: float = 0.0,
    speed: float = 1.0,
    warmth: float = 50.0,
    api_key: Optional[str] = None,
    eleven_voice_id: Optional[str] = None,
    start_time: str = "00:00:00",
    duration: float = 15.0,
    progress_callback: Optional[Callable[[int, str], None]] = None
) -> Dict[str, Any]:
    """
    Clones voice from reference audio or video and synthesizes custom text into speech.
    Supports:
    1. 'neural_acoustic': Ultra-fast, free, offline neural voice matching with acoustic timbre transfer.
    2. 'elevenlabs': Cloud AI Instant Voice Cloning (ElevenLabs API).
    """
    def notify(p: int, m: str):
        if progress_callback:
            try:
                progress_callback(p, m)
            except Exception:
                pass

    if not text or not text.strip():
        raise ValueError("Văn bản cần đọc không được để trống")

    if not os.path.exists(reference_path):
        raise FileNotFoundError(f"Tệp mẫu giọng nói không tồn tại: {reference_path}")

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)

    if engine == "elevenlabs":
        # Cloud AI ElevenLabs Instant Voice Cloning
        if not api_key or not api_key.strip():
            raise ValueError("Chưa cung cấp ElevenLabs API Key. Vui lòng nhập API Key để sử dụng tính năng Deep Voice Clone.")

        notify(15, "Đang trích xuất đoạn âm thanh mẫu gửi lên ElevenLabs...")
        with tempfile.TemporaryDirectory() as tmp_dir:
            sample_wav = os.path.join(tmp_dir, "eleven_sample.wav")
            extract_clean_voice_sample(reference_path, sample_wav, start_time=start_time, duration=min(30.0, duration))
            
            headers = {"xi-api-key": api_key.strip()}
            voice_id = eleven_voice_id

            if not voice_id:
                notify(35, "Đang tạo hồ sơ Voice Clone trên ElevenLabs...")
                voice_name = f"HPX Clone {os.path.splitext(os.path.basename(reference_path))[0][:16]}"
                url_add = "https://api.elevenlabs.io/v1/voices/add"
                with open(sample_wav, "rb") as f:
                    files = {"files": (os.path.basename(sample_wav), f, "audio/wav")}
                    data = {"name": voice_name, "description": "Cloned via HPX labs"}
                    resp = requests.post(url_add, headers=headers, files=files, data=data, timeout=60)
                if resp.status_code != 200:
                    raise RuntimeError(f"Lỗi tạo Voice trên ElevenLabs ({resp.status_code}): {resp.text}")
                voice_id = resp.json().get("voice_id")

            notify(65, f"Đang tổng hợp giọng nói nhân bản (Voice ID: {voice_id})...")
            url_tts = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
            tts_payload = {
                "text": text.strip(),
                "model_id": "eleven_multilingual_v2",
                "voice_settings": {
                    "stability": 0.5,
                    "similarity_boost": 0.85,
                    "style": 0.2,
                    "use_speaker_boost": True
                }
            }
            resp_tts = requests.post(url_tts, headers={**headers, "Content-Type": "application/json"}, json=tts_payload, timeout=120)
            if resp_tts.status_code != 200:
                raise RuntimeError(f"Lỗi tổng hợp âm thanh ElevenLabs ({resp_tts.status_code}): {resp_tts.text}")

            notify(90, "Đang lưu tệp âm thanh hoàn thiện...")
            with open(output_path, "wb") as f:
                f.write(resp_tts.content)

        notify(100, "Hoàn tất nhân bản giọng nói ElevenLabs!")
        return {
            "output_path": output_path,
            "engine": "elevenlabs",
            "voice_id": voice_id,
            "duration_seconds": round(get_audio_duration(output_path), 2),
            "size_bytes": os.path.getsize(output_path)
        }

    # Default: Neural Acoustic Voice Clone (Offline & Fast)
    notify(10, "Đang trích xuất và phân tích hồ sơ âm học giọng nói mẫu...")
    profile = analyze_voice_profile(reference_path, start_time=start_time, duration=duration)
    
    # Determine effective gender
    target_gender = profile["gender"]
    if gender_override in ("male", "female"):
        target_gender = gender_override

    notify(35, f"Đã nhận diện: {profile['voice_type']}. Đang chọn mô hình Neural tương thích...")

    lang_code = language.split("-")[0].lower() if "-" in language else language.lower()
    voice_map = {
        "vi": ("vi-VN-NamMinhNeural", "vi-VN-HoaiMyNeural"),
        "en": ("en-US-GuyNeural", "en-US-JennyNeural"),
        "ja": ("ja-JP-KeitaNeural", "ja-JP-NanamiNeural"),
        "ko": ("ko-KR-InJoonNeural", "ko-KR-SunHiNeural"),
        "zh": ("zh-CN-YunxiNeural", "zh-CN-XiaoxiaoNeural"),
        "fr": ("fr-FR-HenriNeural", "fr-FR-DeniseNeural"),
        "de": ("de-DE-ConradNeural", "de-DE-KatjaNeural"),
        "es": ("es-ES-AlvaroNeural", "es-ES-ElviraNeural"),
    }
    male_v, fem_v = voice_map.get(lang_code, ("vi-VN-NamMinhNeural", "vi-VN-HoaiMyNeural"))
    chosen_base_voice = fem_v if target_gender == "female" else male_v
    base_f0 = 220.0 if target_gender == "female" else 130.0

    # Calculate pitch offset
    delta_f0 = (profile["f0_hz"] - base_f0) + float(pitch_adjustment)
    delta_f0 = max(-60.0, min(60.0, delta_f0))
    pitch_str = f"{int(round(delta_f0)):+d}Hz"

    # Rate string
    rate_pct = int(round((speed - 1.0) * 100))
    rate_pct = max(-50, min(100, rate_pct))
    rate_str = f"{rate_pct:+d}%"

    notify(55, f"Đang tổng hợp giọng nói Neural với cao độ điều chỉnh ({pitch_str})...")

    with tempfile.TemporaryDirectory() as tmp_dir:
        raw_mp3 = os.path.join(tmp_dir, "raw_tts.mp3")
        try:
            import edge_tts
            import asyncio
            async def _synthesize():
                comm = edge_tts.Communicate(text.strip(), chosen_base_voice, pitch=pitch_str, rate=rate_str)
                await comm.save(raw_mp3)
            asyncio.run(_synthesize())
        except Exception:
            text_to_speech(text.strip(), raw_mp3, language=language, speed=speed)

        notify(78, "Đang chuyển giao âm sắc (Timbre EQ) và chuẩn hóa năng lượng EBU R128...")
        
        # Warmth modifier: scale around 50 (neutral)
        w_factor = (warmth - 50.0) / 50.0
        bass_g = round((profile["eq_profile"]["bass_ratio"] * 8.0 - 2.0) + w_factor * 3.0, 1)
        body_g = round((profile["eq_profile"]["body_ratio"] * 6.0 - 2.0) + w_factor * 2.0, 1)
        mid_g = round((profile["eq_profile"]["mid_ratio"] * 4.0 - 1.0) - w_factor * 1.5, 1)
        air_g = round((profile["eq_profile"]["air_ratio"] * 5.0 - 1.0) - w_factor * 2.0, 1)

        filters = [
            f"equalizer=f=120:width_type=o:w=1:g={bass_g}",
            f"equalizer=f=600:width_type=o:w=1:g={body_g}",
            f"equalizer=f=2500:width_type=o:w=1:g={mid_g}",
            f"equalizer=f=7500:width_type=o:w=1:g={air_g}",
            "loudnorm=I=-16:TP=-1.5:LRA=11"
        ]

        cmd = [
            "ffmpeg", "-y",
            "-i", raw_mp3,
            "-filter:a", ",".join(filters),
            output_path
        ]
        subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)

    dur = get_audio_duration(output_path)
    notify(100, "Hoàn tất nhân bản giọng nói AI!")

    return {
        "output_path": output_path,
        "engine": "neural_acoustic",
        "voice_profile": profile,
        "base_voice": chosen_base_voice,
        "pitch_shift": pitch_str,
        "speed": speed,
        "duration_seconds": round(dur, 2),
        "size_bytes": os.path.getsize(output_path)
    }

def convert_voice_speech_to_speech(
    source_path: str,
    reference_path: str,
    output_path: str,
    pitch_shift_semitones: float = 0.0,
    progress_callback: Optional[Callable[[int, str], None]] = None
) -> Dict[str, Any]:
    """
    Converts speech in source audio/video to match the vocal pitch and timbre of the reference sample.
    """
    def notify(p: int, m: str):
        if progress_callback:
            try:
                progress_callback(p, m)
            except Exception:
                pass

    if not os.path.exists(source_path):
        raise FileNotFoundError(f"Tệp nguồn không tồn tại: {source_path}")
    if not os.path.exists(reference_path):
        raise FileNotFoundError(f"Tệp mẫu không tồn tại: {reference_path}")

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)

    notify(15, "Đang phân tích phổ giọng nói tệp nguồn...")
    src_profile = analyze_voice_profile(source_path, duration=15.0)

    notify(35, "Đang phân tích phổ giọng nói tệp đích mẫu...")
    ref_profile = analyze_voice_profile(reference_path, duration=15.0)

    notify(60, "Đang tính toán bước chuyển dịch cao độ và âm sắc...")
    src_f0 = max(65.0, src_profile["f0_hz"])
    ref_f0 = max(65.0, ref_profile["f0_hz"])
    semitones = 12.0 * math.log2(ref_f0 / src_f0) + float(pitch_shift_semitones)
    semitones = max(-18.0, min(18.0, semitones))

    pitch_ratio = 2.0 ** (semitones / 12.0)

    notify(80, "Đang xử lý biến đổi giọng nói qua bộ lọc âm học...")
    target_sr = int(round(44100 * pitch_ratio))
    inv_tempo = 1.0 / pitch_ratio
    
    atempo_filters = []
    curr_tempo = inv_tempo
    while curr_tempo < 0.5:
        atempo_filters.append("atempo=0.5")
        curr_tempo /= 0.5
    while curr_tempo > 2.0:
        atempo_filters.append("atempo=2.0")
        curr_tempo /= 2.0
    atempo_filters.append(f"atempo={round(curr_tempo, 4)}")

    filters = [
        f"asetrate={target_sr}",
        ",".join(atempo_filters),
        "aresample=44100",
        "loudnorm=I=-16:TP=-1.5:LRA=11"
    ]

    cmd = [
        "ffmpeg", "-y",
        "-i", source_path,
        "-filter:a", ",".join(filters),
        output_path
    ]
    subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)

    dur = get_audio_duration(output_path)
    notify(100, "Hoàn tất biến đổi giọng nói!")

    return {
        "output_path": output_path,
        "source_profile": src_profile,
        "reference_profile": ref_profile,
        "semitones_shifted": round(semitones, 1),
        "duration_seconds": round(dur, 2),
        "size_bytes": os.path.getsize(output_path)
    }
