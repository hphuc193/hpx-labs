"""Extra video and audio tools built on FFmpeg."""
import os
import re
import shutil
import subprocess
import tempfile
from typing import Any, Dict, List, Optional

from services.common import ensure_parent, need_file, result, results
from services.media_processing.ffmpeg_ops import get_ffmpeg_paths, get_media_info


def _run(args: List[str], what: str, total: float = 0, progress=None, cwd: Optional[str] = None, base: int = 0, span: int = 98) -> str:
    """Run FFmpeg, reporting progress from its -progress stream. Returns the log."""
    cmd = [get_ffmpeg_paths()["ffmpeg"], "-hide_banner", "-nostdin", "-y", *(["-progress", "pipe:1", "-nostats"] if progress and total > 0 else []), *args]
    with tempfile.TemporaryFile() as log:
        proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=log, stdin=subprocess.DEVNULL, cwd=cwd, creationflags=0x08000000 if os.name == "nt" else 0)
        last = -1
        for raw in proc.stdout:
            if progress and total > 0 and raw.startswith(b"out_time_us="):
                try:
                    pct = base + int(min(1.0, int(raw.split(b"=")[1]) / 1e6 / total) * span)
                except ValueError:
                    continue
                if pct != last:
                    last = pct
                    progress(pct, what)
        code = proc.wait()
        log.seek(0)
        text = log.read().decode("utf-8", "replace")
    if code != 0:
        lines = [ln for ln in text.strip().splitlines() if ln.strip()]
        raise RuntimeError(f"{what}: FFmpeg báo lỗi. " + " | ".join(lines[-3:])[-400:])
    return text


def _venc(out: str) -> List[str]:
    if out.lower().endswith(".webm"):
        return ["-c:v", "libvpx-vp9", "-crf", "32", "-b:v", "0", "-row-mt", "1", "-c:a", "libopus"]
    return ["-c:v", "libx264", "-crf", "21", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart"]


def _video(path: str) -> Dict[str, Any]:
    info = get_media_info(need_file(path))
    if not info.get("video"):
        raise ValueError(f"Tệp không có hình ảnh video: {os.path.basename(path)}")
    return info


def merge_videos(input_paths: List[str], output_path: str, size: str = "first", fps: int = 30, progress=None) -> Dict[str, Any]:
    if len(input_paths) < 2:
        raise ValueError("Cần ít nhất 2 video để ghép.")
    infos = [_video(p) for p in input_paths]
    if size == "first":
        w, h = infos[0]["video"]["width"], infos[0]["video"]["height"]
    else:
        w, h = (int(x) for x in size.split("x"))
    w, h = w - w % 2, h - h % 2
    args: List[str] = []
    for p in input_paths:
        args += ["-i", p]
    parts, labels = [], ""
    for i, inf in enumerate(infos):
        parts.append(f"[{i}:v:0]scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps={int(fps)},format=yuv420p[v{i}]")
        if inf.get("audio"):
            parts.append(f"[{i}:a:0]aresample=48000,aformat=channel_layouts=stereo[a{i}]")
        else:
            parts.append(f"anullsrc=r=48000:cl=stereo,atrim=duration={inf['duration_seconds']:.3f}[a{i}]")
        labels += f"[v{i}][a{i}]"
    parts.append(f"{labels}concat=n={len(infos)}:v=1:a=1[v][a]")
    ensure_parent(output_path)
    total = sum(i["duration_seconds"] for i in infos)
    _run([*args, "-filter_complex", ";".join(parts), "-map", "[v]", "-map", "[a]", *_venc(output_path), output_path], "Ghép video", total, progress)
    return result(output_path, input_paths, duration_seconds=round(total, 2))


def change_speed(input_path: str, output_path: str, speed: float = 1.5, keep_audio: bool = True, progress=None) -> Dict[str, Any]:
    info = _video(input_path)
    speed = max(0.1, min(10.0, float(speed)))
    args = ["-i", input_path, "-vf", f"setpts=PTS/{speed}"]
    if keep_audio and info.get("audio"):
        chain, s = [], speed
        while s > 2.0:
            chain.append("atempo=2.0")
            s /= 2
        while s < 0.5:
            chain.append("atempo=0.5")
            s /= 0.5
        args += ["-af", ",".join(chain + [f"atempo={s:.4f}"])]
    else:
        args += ["-an"]
    ensure_parent(output_path)
    _run([*args, *_venc(output_path), output_path], "Đổi tốc độ", info["duration_seconds"] / speed, progress)
    return result(output_path, [input_path], duration_seconds=round(info["duration_seconds"] / speed, 2))


def rotate_video(input_path: str, output_path: str, transform: str = "90", progress=None) -> Dict[str, Any]:
    vf = {"90": "transpose=1", "270": "transpose=2", "180": "hflip,vflip", "hflip": "hflip", "vflip": "vflip"}.get(str(transform))
    if not vf:
        raise ValueError("Kiểu xoay không hợp lệ.")
    info = _video(input_path)
    ensure_parent(output_path)
    _run(["-i", input_path, "-vf", vf + ",scale=trunc(iw/2)*2:trunc(ih/2)*2", *_venc(output_path), output_path], "Xoay video", info["duration_seconds"], progress)
    return result(output_path, [input_path])


def reframe(input_path: str, output_path: str, ratio: str = "9:16", mode: str = "blur", height: int = 1080, progress=None) -> Dict[str, Any]:
    """Change aspect ratio: crop the centre, or fit over a blurred copy / black bars."""
    a, b = (int(x) for x in ratio.split(":"))
    short = max(240, min(2160, int(height)))
    w, h = (short, round(short * b / a)) if a < b else (round(short * a / b), short)
    w, h = w - w % 2, h - h % 2
    info = _video(input_path)
    fit = f"scale={w}:{h}:force_original_aspect_ratio=decrease"
    fill = f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}"
    if mode == "crop":
        fc = f"[0:v]{fill},setsar=1[v]"
    elif mode == "blur":
        fc = f"[0:v]split[a][b];[a]{fill},gblur=sigma=28,eq=brightness=-0.06[bg];[b]{fit}[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1[v]"
    else:
        fc = f"[0:v]{fit},pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1[v]"
    ensure_parent(output_path)
    _run(["-i", input_path, "-filter_complex", fc, "-map", "[v]", "-map", "0:a?", *_venc(output_path), output_path], "Đổi khung hình", info["duration_seconds"], progress)
    return result(output_path, [input_path], width=w, height=h)


def compress_to_size(input_path: str, output_path: str, target_mb: float = 25, progress=None) -> Dict[str, Any]:
    """Two-pass encode that lands just below target_mb."""
    info = _video(input_path)
    dur = max(0.5, info["duration_seconds"])
    total_kbps = float(target_mb) * 8192 * 0.96 / dur
    audio = 0 if not info.get("audio") else 128 if total_kbps > 900 else 64 if total_kbps > 250 else 32
    video = total_kbps - audio
    if video < 40:
        raise ValueError(f"Video dài {dur:.0f} giây không thể nén xuống {target_mb:g} MB. Hãy tăng dung lượng hoặc cắt ngắn video.")
    cap = 480 if video < 450 else 720 if video < 1500 else 1080 if video < 5000 else 2160
    vf = f"scale=-2:'min({cap},ih)',format=yuv420p"
    ensure_parent(output_path)
    with tempfile.TemporaryDirectory(prefix="hpx_2pass_") as work:
        log = os.path.join(work, "p")
        common = ["-i", input_path, "-vf", vf, "-c:v", "libx264", "-preset", "medium", "-b:v", f"{int(video)}k", "-maxrate", f"{int(video * 1.4)}k", "-bufsize", f"{int(video * 2)}k", "-passlogfile:v", log]
        _run([*common, "-pass:v", "1", "-an", "-f", "null", "NUL" if os.name == "nt" else "/dev/null"], "Phân tích video (1/2)", dur, progress, base=0, span=45)
        aud = ["-c:a", "aac", "-b:a", f"{audio}k"] if audio else ["-an"]
        _run([*common, "-pass:v", "2", *aud, "-movflags", "+faststart", output_path], "Nén video (2/2)", dur, progress, base=45, span=53)
    return result(output_path, [input_path], message=f"Đích {target_mb:g} MB, video {int(video)} kbps, tối đa {cap}p.")


def watermark_video(input_path: str, output_path: str, text: str = "", image_path: str = "", position: str = "bottom-right", size_percent: float = 18,
                    opacity: float = 0.8, color: str = "#FFFFFF", progress=None) -> Dict[str, Any]:
    from PIL import Image, ImageDraw
    info = _video(input_path)
    vw, vh = info["video"]["width"], info["video"]["height"]
    target = max(16, round(vw * max(2, min(100, size_percent)) / 100))
    if image_path:
        with Image.open(need_file(image_path, "Ảnh logo")) as im:
            mark = im.convert("RGBA")
        mark = mark.resize((target, max(1, round(mark.height * target / mark.width))), Image.Resampling.LANCZOS)
    elif text.strip():
        from services.image_processing.image_ops import resolve_font_for_vietnamese
        font = resolve_font_for_vietnamese(100)
        box = ImageDraw.Draw(Image.new("L", (1, 1))).textbbox((0, 0), text, font=font)
        w, h = box[2] - box[0], box[3] - box[1]
        mark = Image.new("RGBA", (w + 16, h + 16), (0, 0, 0, 0))
        d = ImageDraw.Draw(mark)
        c = color.lstrip("#")
        d.text((11 - box[0], 11 - box[1]), text, font=font, fill=(0, 0, 0, 130))
        d.text((8 - box[0], 8 - box[1]), text, font=font, fill=(int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), 255))
        mark = mark.resize((target, max(1, round(mark.height * target / mark.width))), Image.Resampling.LANCZOS)
    else:
        raise ValueError("Hãy nhập chữ hoặc chọn ảnh logo.")
    mark.putalpha(mark.getchannel("A").point(lambda v: int(v * max(0.05, min(1, opacity)))))
    m = max(8, round(min(vw, vh) * 0.03))
    vert, _, hor = position.partition("-")
    x = {"left": str(m), "right": f"W-w-{m}"}.get(hor, "(W-w)/2")
    y = {"top": str(m), "bottom": f"H-h-{m}"}.get(vert, "(H-h)/2")
    ensure_parent(output_path)
    with tempfile.TemporaryDirectory(prefix="hpx_wm_") as work:
        png = os.path.join(work, "m.png")
        mark.save(png)
        _run(["-i", input_path, "-i", png, "-filter_complex", f"[0:v][1:v]overlay={x}:{y},format=yuv420p[v]", "-map", "[v]", "-map", "0:a?", *_venc(output_path), output_path],
             "Đóng dấu video", info["duration_seconds"], progress)
    return result(output_path, [input_path])


def add_subtitles(input_path: str, output_path: str, subtitle_path: str, mode: str = "burn", font_size: int = 22, progress=None) -> Dict[str, Any]:
    """burn: draw subtitles on the picture; soft: add a selectable track (mp4/mkv)."""
    info = _video(input_path)
    need_file(subtitle_path, "Tệp phụ đề")
    ext = os.path.splitext(subtitle_path)[1].lower()
    if ext not in (".srt", ".vtt", ".ass"):
        raise ValueError("Phụ đề phải là .srt, .vtt hoặc .ass")
    ensure_parent(output_path)
    with tempfile.TemporaryDirectory(prefix="hpx_sub_") as work:
        # A plain relative name avoids FFmpeg filter escaping of drive letters and quotes
        from services.office_processing.office_ops import read_text
        with open(os.path.join(work, "s" + ext), "w", encoding="utf-8") as f:
            f.write(read_text(subtitle_path))
        src, dst = os.path.abspath(input_path), os.path.abspath(output_path)
        if mode == "soft":
            codec = "mov_text" if dst.lower().endswith((".mp4", ".mov", ".m4v")) else "srt" if dst.lower().endswith(".mkv") else ""
            if not codec:
                raise ValueError("Phụ đề rời cần đầu ra MP4 hoặc MKV.")
            _run(["-i", src, "-i", "s" + ext, "-map", "0:v", "-map", "0:a?", "-map", "1:0", "-c", "copy", "-c:s", codec, dst], "Thêm phụ đề", cwd=work)
        else:
            style = "" if ext == ".ass" else f":force_style='FontName=Arial,FontSize={int(font_size)},Outline=1.2,Shadow=0,MarginV=22'"
            _run(["-i", src, "-vf", f"subtitles=s{ext}{style}", *_venc(dst), dst], "Gắn phụ đề", info["duration_seconds"], progress, cwd=work)
    return result(output_path, [input_path])


def slideshow(input_paths: List[str], output_path: str, seconds: float = 3, size: str = "1920x1080", fade: bool = True, audio_path: str = "", progress=None) -> Dict[str, Any]:
    from PIL import Image, ImageFilter, ImageOps
    if not input_paths:
        raise ValueError("Hãy chọn ảnh.")
    w, h = (int(x) for x in size.split("x"))
    seconds = max(0.5, min(60, float(seconds)))
    n = len(input_paths)
    ft = min(0.6, seconds / 3) if fade and n > 1 else 0
    if fade and n > 60:
        ft = 0  # hundreds of crossfade inputs exhaust memory
    ensure_parent(output_path)
    with tempfile.TemporaryDirectory(prefix="hpx_show_") as work:
        for i, p in enumerate(input_paths):
            with Image.open(need_file(p)) as im:
                im = ImageOps.exif_transpose(im).convert("RGB")
            bg = ImageOps.fit(im, (w // 8, h // 8)).filter(ImageFilter.GaussianBlur(6)).resize((w, h))
            fg = ImageOps.contain(im, (w, h), Image.Resampling.LANCZOS)
            bg.paste(fg, ((w - fg.width) // 2, (h - fg.height) // 2))
            bg.save(os.path.join(work, f"{i:04d}.jpg"), quality=94)
        total = n * seconds - ft * (n - 1)
        if ft:
            args: List[str] = []
            for i in range(n):
                args += ["-loop", "1", "-t", f"{seconds}", "-r", "30", "-i", os.path.join(work, f"{i:04d}.jpg")]
            fc, prev = [], "0:v"
            for i in range(1, n):
                fc.append(f"[{prev}][{i}:v]xfade=transition=fade:duration={ft}:offset={i * (seconds - ft):.3f}[x{i}]")
                prev = f"x{i}"
            fc.append(f"[{prev}]format=yuv420p[v]")
            vid = ["-filter_complex", ";".join(fc), "-map", "[v]"]
            audio_index = n
        else:
            args = ["-framerate", f"1/{seconds}", "-i", os.path.join(work, "%04d.jpg")]
            vid = ["-vf", "fps=30,format=yuv420p", "-map", "0:v"]
            audio_index = 1
        if audio_path:
            args += ["-stream_loop", "-1", "-i", need_file(audio_path, "Tệp nhạc")]
            vid += ["-map", f"{audio_index}:a", "-af", f"afade=t=out:st={max(0, total - 1.5):.2f}:d=1.5"]
        _run([*args, *vid, "-t", f"{total:.3f}", *_venc(output_path), output_path], "Tạo video từ ảnh", total, progress)
    return result(output_path, input_paths, duration_seconds=round(total, 2))


def replace_audio(input_path: str, output_path: str, audio_path: str, mode: str = "mix", music_volume: float = 30, progress=None) -> Dict[str, Any]:
    info = _video(input_path)
    dur = info["duration_seconds"]
    vol = max(0, min(200, float(music_volume))) / 100
    music = f"[1:a]volume={vol},afade=t=out:st={max(0, dur - 1.5):.2f}:d=1.5"
    if mode == "mix" and info.get("audio"):
        fc = f"{music}[m];[0:a][m]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]"
    else:
        fc = f"{music}[a]"
    ensure_parent(output_path)
    acodec = "libopus" if output_path.lower().endswith(".webm") else "aac"
    _run(["-i", input_path, "-stream_loop", "-1", "-i", need_file(audio_path, "Tệp nhạc"), "-filter_complex", fc, "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", acodec, "-t", f"{dur:.3f}", output_path],
         "Ghép nhạc", dur, progress)
    return result(output_path, [input_path, audio_path])


# --------------------------------------------------------------------------
# Audio
# --------------------------------------------------------------------------

def _aenc(out: str, bitrate: str = "192k") -> List[str]:
    ext = os.path.splitext(out)[1].lower()
    return {".mp3": ["-c:a", "libmp3lame", "-b:a", bitrate], ".m4a": ["-c:a", "aac", "-b:a", bitrate], ".aac": ["-c:a", "aac", "-b:a", bitrate],
            ".ogg": ["-c:a", "libvorbis", "-b:a", bitrate], ".opus": ["-c:a", "libopus", "-b:a", bitrate], ".flac": ["-c:a", "flac"], ".wav": ["-c:a", "pcm_s16le"]}.get(ext, [])


def merge_audio(input_paths: List[str], output_path: str, crossfade: float = 0, progress=None) -> Dict[str, Any]:
    if len(input_paths) < 2:
        raise ValueError("Cần ít nhất 2 tệp âm thanh để ghép.")
    durs = []
    args: List[str] = []
    for p in input_paths:
        inf = get_media_info(need_file(p))
        if not inf.get("audio"):
            raise ValueError(f"Tệp không có âm thanh: {os.path.basename(p)}")
        durs.append(inf["duration_seconds"])
        args += ["-i", p]
    n = len(input_paths)
    fc = [f"[{i}:a:0]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo[a{i}]" for i in range(n)]
    cf = min(max(0.0, float(crossfade)), min(durs) / 2.5)
    if cf > 0.05:
        prev = "a0"
        for i in range(1, n):
            fc.append(f"[{prev}][a{i}]acrossfade=d={cf:.2f}[x{i}]")
            prev = f"x{i}"
    else:
        fc.append("".join(f"[a{i}]" for i in range(n)) + f"concat=n={n}:v=0:a=1[x]")
        prev = "x"
    ensure_parent(output_path)
    _run([*args, "-filter_complex", ";".join(fc), "-map", f"[{prev}]", *_aenc(output_path), output_path], "Ghép âm thanh", sum(durs), progress)
    return result(output_path, input_paths, duration_seconds=round(sum(durs) - (cf * (n - 1) if cf > 0.05 else 0), 2))


def change_tempo(input_path: str, output_path: str, speed: float = 1.0, semitones: float = 0, progress=None) -> Dict[str, Any]:
    """Independent speed and pitch."""
    info = get_media_info(need_file(input_path))
    speed = max(0.5, min(2.0, float(speed)))
    k = 2 ** (max(-12, min(12, float(semitones))) / 12)
    sr = 44100
    af = [f"aresample={sr}"]
    tempo = speed
    if abs(k - 1) > 1e-4:
        af += [f"asetrate={round(sr * k)}", f"aresample={sr}"]
        tempo = speed / k
    while tempo > 2:
        af.append("atempo=2.0")
        tempo /= 2
    while tempo < 0.5:
        af.append("atempo=0.5")
        tempo /= 0.5
    af.append(f"atempo={tempo:.5f}")
    ensure_parent(output_path)
    _run(["-i", input_path, "-vn", "-af", ",".join(af), *_aenc(output_path), output_path], "Đổi tốc độ và cao độ", info["duration_seconds"] / speed, progress)
    return result(output_path, [input_path], duration_seconds=round(info["duration_seconds"] / speed, 2))


def split_silence(input_path: str, output_dir: str, threshold_db: float = -35, min_silence: float = 0.7, min_part: float = 1.0, progress=None) -> Dict[str, Any]:
    info = get_media_info(need_file(input_path))
    dur = info["duration_seconds"]
    log = _run(["-i", input_path, "-vn", "-af", f"silencedetect=noise={float(threshold_db)}dB:d={max(0.1, float(min_silence))}", "-f", "null", "-"], "Tìm khoảng lặng", dur, progress, span=50)
    marks = [(m[0], max(0.0, float(m[1]))) for m in re.findall(r"silence_(start|end): (-?[\d.]+)", log)]
    parts, at = [], 0.0
    for kind, t in marks:
        if kind == "start":
            parts.append((at, t))
        else:
            at = t
    if not marks or marks[-1][0] == "end":
        parts.append((at, dur))
    parts = [(max(0, a - 0.1), min(dur, b + 0.1)) for a, b in parts if b - a >= float(min_part)]
    if len(parts) < 2:
        raise ValueError("Không tìm thấy khoảng lặng để tách. Hãy tăng ngưỡng dB hoặc giảm thời gian lặng tối thiểu.")
    os.makedirs(output_dir, exist_ok=True)
    stem, ext = os.path.splitext(os.path.basename(input_path))
    ext = ext.lower() if _aenc("x" + ext) else ".mp3"
    files = []
    for i, (a, b) in enumerate(parts, 1):
        if progress:
            progress(50 + int(i * 48 / len(parts)), f"Đoạn {i}/{len(parts)}")
        out = os.path.join(output_dir, f"{stem}_{i:03d}{ext}")
        _run(["-ss", f"{a:.3f}", "-t", f"{b - a:.3f}", "-i", input_path, "-vn", *_aenc(out), out], "Tách âm thanh")
        files.append(out)
    return results(files, [input_path], message=f"Đã tách thành {len(files)} đoạn.")
