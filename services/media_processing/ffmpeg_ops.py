import os
import subprocess
import json
import re
import math
from fractions import Fraction
from typing import Dict, Any, List, Optional, Callable
from PIL import Image, ImageDraw, ImageFont

def get_ffmpeg_paths() -> Dict[str, str]:
    bin_dir = os.environ.get("HPX_BIN_DIR", "").strip()
    if bin_dir and os.path.isdir(bin_dir):
        ff_cand = os.path.join(bin_dir, "ffmpeg.exe" if os.name == "nt" else "ffmpeg")
        fp_cand = os.path.join(bin_dir, "ffprobe.exe" if os.name == "nt" else "ffprobe")
        if os.path.exists(ff_cand) and os.path.exists(fp_cand):
            return {"ffmpeg": ff_cand, "ffprobe": fp_cand}
    return {"ffmpeg": "ffmpeg", "ffprobe": "ffprobe"}

def _parse_fps(rate_str: str) -> float:
    """Safely parse FFprobe r_frame_rate strings like '30000/1001' without eval()."""
    if not rate_str or not isinstance(rate_str, str):
        return 0.0
    try:
        if "/" in rate_str:
            frac = Fraction(rate_str.strip())
            return round(float(frac), 3) if frac.denominator != 0 else 0.0
        return round(float(rate_str.strip()), 3)
    except Exception:
        return 0.0

def get_media_info(input_path: str) -> Dict[str, Any]:
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Tệp media không tồn tại: {input_path}")
        
    cmd = [
        "ffprobe",
        "-v", "quiet",
        "-print_format", "json",
        "-show_format",
        "-show_streams",
        input_path
    ]
    
    try:
        proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
        data = json.loads(proc.stdout)
    except Exception as e:
        raise RuntimeError(f"Lỗi khi đọc thông tin media bằng ffprobe: {str(e)}")
        
    streams = data.get("streams", [])
    format_info = data.get("format", {})
    
    video_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
    audio_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)
    
    duration = float(format_info.get("duration", 0))
    size_bytes = int(format_info.get("size", os.path.getsize(input_path)))
    
    res = {
        "path": input_path,
        "filename": os.path.basename(input_path),
        "duration_seconds": duration,
        "size_bytes": size_bytes,
        "format_name": format_info.get("format_long_name", format_info.get("format_name", "")),
        "bit_rate": int(format_info.get("bit_rate", 0)) if format_info.get("bit_rate") else 0
    }
    
    if video_stream:
        res["video"] = {
            "codec": video_stream.get("codec_name", ""),
            "width": int(video_stream.get("width", 0)),
            "height": int(video_stream.get("height", 0)),
            "fps": _parse_fps(video_stream.get("r_frame_rate", "0/1"))
        }
        
    if audio_stream:
        res["audio"] = {
            "codec": audio_stream.get("codec_name", ""),
            "sample_rate": int(audio_stream.get("sample_rate", 0)),
            "channels": int(audio_stream.get("channels", 0))
        }
        
    return res

def convert_video(
    input_path: str,
    output_path: str,
    resolution: Optional[str] = None, # "1920x1080", "1280x720", "854x480"
    crf: int = 23, # 18-28 (lower = better quality)
    preset: str = "medium",
    remove_audio: bool = False,
    fps: int = 0,
    progress=None
) -> Dict[str, Any]:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    
    cmd = ["ffmpeg", "-y", "-i", input_path]
    
    filters = []
    if resolution:
        # Fit inside the requested box, keep the aspect ratio, never upscale
        w, h = (int(x) for x in resolution.lower().split("x"))
        filters.append(
            f"scale=w='if(gte(iw,ih),min({w},iw),min({h},iw))':h='if(gte(iw,ih),min({h},ih),min({w},ih))'"
            ":force_original_aspect_ratio=decrease:force_divisible_by=2"
        )
    if fps:
        filters.append(f"fps={int(fps)}")
    if filters:
        cmd.extend(["-vf", ",".join(filters)])
        
    target_ext = os.path.splitext(output_path)[1].lower()
    if target_ext in ('.mp4', '.mov', '.mkv'):
        cmd.extend(["-c:v", "libx264", "-crf", str(crf), "-preset", preset, "-pix_fmt", "yuv420p"])
        if target_ext != '.mkv':
            cmd.extend(["-movflags", "+faststart"])
    elif target_ext == '.webm':
        cmd.extend(["-c:v", "libvpx-vp9", "-crf", str(crf), "-b:v", "0"])
        
    if remove_audio:
        cmd.append("-an")
    else:
        if target_ext == '.webm':
            cmd.extend(["-c:a", "libopus"])
        else:
            cmd.extend(["-c:a", "aac", "-b:a", "192k"])
            
    cmd.append(output_path)

    from services.media_processing.media_extra import _run
    total = get_media_info(input_path).get("duration_seconds") or 0
    _run(cmd[2:], "Chuyển đổi video", total, progress)
        
    return {
        "output_path": output_path,
        "input_size": os.path.getsize(input_path),
        "output_size": os.path.getsize(output_path)
    }

def trim_video(
    input_path: str,
    output_path: str,
    start_time: str, # "00:00:05" or "5.0"
    duration: Optional[str] = None, # "00:00:10" or "10"
    end_time: Optional[str] = None,
    precise: bool = False,
    progress=None
) -> Dict[str, Any]:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)

    if precise:
        # Stream copy can only cut on keyframes; re-encode to hit the exact frame
        from services.media_processing.media_extra import _run, _venc
        args = ["-ss", str(start_time), "-i", input_path]
        if duration:
            args += ["-t", str(duration)]
        _run([*args, *_venc(output_path), output_path], "Cắt video")
        return {"output_path": output_path, "input_size": os.path.getsize(input_path), "output_size": os.path.getsize(output_path)}
    
    cmd = ["ffmpeg", "-y", "-ss", str(start_time), "-i", input_path]
    if duration:
        cmd.extend(["-t", str(duration)])
    elif end_time:
        cmd.extend(["-to", str(end_time)])
        
    cmd.extend(["-c", "copy", output_path])
    
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        # Fallback to re-encoding if stream copy fails
        cmd_fallback = ["ffmpeg", "-y", "-ss", str(start_time), "-i", input_path]
        if duration:
            cmd_fallback.extend(["-t", str(duration)])
        elif end_time:
            cmd_fallback.extend(["-to", str(end_time)])
        cmd_fallback.extend(["-c:v", "libx264", "-c:a", "aac", output_path])
        proc2 = subprocess.run(cmd_fallback, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        if proc2.returncode != 0:
            raise RuntimeError(f"Lỗi khi cắt video: {proc2.stderr[-400:]}")
            
    return {
        "output_path": output_path,
        "size_bytes": os.path.getsize(output_path)
    }

def extract_audio(
    input_path: str,
    output_path: str,
    audio_format: str = "mp3", # mp3, wav, aac, flac
    bitrate: str = "192k"
) -> Dict[str, Any]:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    
    cmd = ["ffmpeg", "-y", "-i", input_path, "-vn"]
    
    fmt = audio_format.lower()
    if fmt == "mp3":
        cmd.extend(["-c:a", "libmp3lame", "-b:a", bitrate])
    elif fmt == "wav":
        cmd.extend(["-c:a", "pcm_s16le"])
    elif fmt == "flac":
        cmd.extend(["-c:a", "flac"])
    elif fmt == "aac":
        cmd.extend(["-c:a", "aac", "-b:a", bitrate])
    elif fmt == "ogg":
        cmd.extend(["-c:a", "libvorbis", "-q:a", "4"])
        
    cmd.append(output_path)
    
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"Lỗi khi trích xuất âm thanh: {proc.stderr[-400:]}")
        
    return {
        "output_path": output_path,
        "size_bytes": os.path.getsize(output_path)
    }

def extract_frame(
    input_path: str,
    output_path: str,
    timestamp: str = "00:00:01"
) -> Dict[str, Any]:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    
    cmd = [
        "ffmpeg", "-y",
        "-ss", str(timestamp),
        "-i", input_path,
        "-vframes", "1",
        "-q:v", "2",
        output_path
    ]
    
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"Lỗi khi trích xuất khung hình: {proc.stderr[-400:]}")
        
    return {
        "output_path": output_path,
        "size_bytes": os.path.getsize(output_path)
    }

def video_to_gif(
    input_path: str,
    output_path: str,
    start_time: str = "00:00:00",
    duration: str = "5",
    fps: int = 15,
    width: int = 480
) -> Dict[str, Any]:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    
    # 2-pass palettegen filter for high-quality GIFs
    vf_filter = f"fps={fps},scale={width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse"
    
    cmd = [
        "ffmpeg", "-y",
        "-ss", str(start_time),
        "-t", str(duration),
        "-i", input_path,
        "-vf", vf_filter,
        output_path
    ]
    
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"Lỗi khi tạo GIF từ video: {proc.stderr[-400:]}")
        
    return {
        "output_path": output_path,
        "size_bytes": os.path.getsize(output_path)
    }

def generate_contact_sheet(
    input_path: str,
    output_path: str,
    columns: int = 4,
    thumb_width: int = 320,
    thumb_height: int = 180,
    bg_color: str = "#0F172A",
    num_frames: int = 16,
    show_labels: bool = True
) -> Dict[str, Any]:
    """
    Tạo bảng tổng hợp khung hình (Contact Sheet) từ video hoặc thư mục ảnh.
    Hỗ trợ bố cục lưới (Grid), nhãn thời gian / tên file, màu nền tùy biến.
    """
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    images_with_labels = []

    if os.path.isfile(input_path):
        # Extract frames from video
        info = get_media_info(input_path)
        duration = info.get("duration_seconds", 10.0)
        temp_dir = os.path.join(os.path.dirname(os.path.abspath(output_path)), f"_temp_cs_{int(os.path.getsize(input_path) % 100000)}")
        os.makedirs(temp_dir, exist_ok=True)

        step = max(0.5, duration / (num_frames + 1))
        for i in range(num_frames):
            ts_sec = (i + 1) * step
            mins = int(ts_sec // 60)
            secs = int(ts_sec % 60)
            label = f"{mins:02d}:{secs:02d}"
            frame_file = os.path.join(temp_dir, f"frame_{i:03d}.jpg")
            
            cmd = ["ffmpeg", "-y", "-ss", f"{ts_sec:.2f}", "-i", input_path, "-vframes", "1", "-s", f"{thumb_width}x{thumb_height}", frame_file]
            subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
            if os.path.exists(frame_file):
                try:
                    img = Image.open(frame_file).convert("RGB")
                    images_with_labels.append((img, label))
                except Exception:
                    pass

        # Cleanup temp frame files
        import shutil
        shutil.rmtree(temp_dir, ignore_errors=True)

    elif os.path.isdir(input_path):
        # Process image files in folder
        valid_exts = ('.png', '.jpg', '.jpeg', '.webp', '.bmp')
        files = [f for f in sorted(os.listdir(input_path)) if f.lower().endswith(valid_exts)][:num_frames]
        for f in files:
            fp = os.path.join(input_path, f)
            try:
                img = Image.open(fp).convert("RGB").resize((thumb_width, thumb_height), Image.Resampling.LANCZOS)
                images_with_labels.append((img, f[:20]))
            except Exception:
                pass

    if not images_with_labels:
        raise RuntimeError("Không thể trích xuất được khung hình nào từ nguồn đầu vào.")

    # Calculate grid dimensions
    count = len(images_with_labels)
    cols = max(1, min(columns, count))
    rows = math.ceil(count / cols)

    padding = 16
    label_h = 24 if show_labels else 0
    cell_w = thumb_width
    cell_h = thumb_height + label_h

    sheet_w = padding * 2 + cols * cell_w + (cols - 1) * padding
    sheet_h = padding * 2 + rows * cell_h + (rows - 1) * padding

    # Parse hex background color
    hex_clean = bg_color.lstrip('#')
    if len(hex_clean) == 3:
        hex_clean = "".join([c*2 for c in hex_clean])
    bg_rgb = tuple(int(hex_clean[i:i+2], 16) for i in (0, 2, 4)) if len(hex_clean) == 6 else (15, 23, 42)

    sheet = Image.new("RGB", (sheet_w, sheet_h), bg_rgb)
    draw = ImageDraw.Draw(sheet)

    try:
        font = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 12)
    except Exception:
        font = ImageFont.load_default()

    for idx, (img, label) in enumerate(images_with_labels):
        r = idx // cols
        c = idx % cols
        x = padding + c * (cell_w + padding)
        y = padding + r * (cell_h + padding)

        sheet.paste(img, (x, y))

        if show_labels:
            # Draw semi-transparent label banner
            draw.rectangle([x, y + thumb_height, x + cell_w, y + cell_h], fill=(0, 0, 0))
            draw.text((x + 6, y + thumb_height + 4), label, fill=(240, 240, 240), font=font)

    sheet.save(output_path, "JPEG", quality=90)

    return {
        "output_path": output_path,
        "frames_count": count,
        "grid": f"{cols}x{rows}",
        "sheet_width": sheet_w,
        "sheet_height": sheet_h,
        "size_bytes": os.path.getsize(output_path)
    }
