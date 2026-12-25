"""
File previews and dry-run previews.

preview_file: one page / grid / waveform of any supported file, as JSON.
preview_run:  run a tool on a small sample inside a private temp folder and
              return the "before" and "after" previews. Nothing is written
              next to the user's files.
"""
import base64
import hashlib
import io
import os
import shutil
import tempfile
import time
import zipfile
from typing import Any, Dict, List, Optional

from services.common import need_file

IMAGE = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff", ".gif", ".ico"}
VIDEO = {".mp4", ".mkv", ".webm", ".mov", ".avi", ".m4v"}
AUDIO = {".mp3", ".wav", ".flac", ".ogg", ".aac", ".m4a", ".opus", ".wma"}
SHEET = {".xlsx", ".xlsm", ".xls", ".csv", ".tsv"}
TEXT = {".txt", ".md", ".markdown", ".json", ".xml", ".yaml", ".yml", ".html", ".htm", ".css", ".js", ".ts", ".py", ".sql", ".log", ".srt", ".vtt", ".ass", ".ini", ".webmanifest"}

ROOT = os.path.join(tempfile.gettempdir(), "hpx_preview")


def _prune(max_age: float = 3600) -> None:
    try:
        for name in os.listdir(ROOT):
            p = os.path.join(ROOT, name)
            if time.time() - os.path.getmtime(p) > max_age:
                shutil.rmtree(p, ignore_errors=True) if os.path.isdir(p) else os.remove(p)
    except OSError:
        pass


def _data_url(im, max_size: int) -> str:
    im.thumbnail((max_size, max_size))
    buf = io.BytesIO()
    if im.mode in ("RGBA", "LA", "PA") or "transparency" in im.info:
        im.convert("RGBA").save(buf, "PNG")
        mime = "png"
    else:
        im.convert("RGB").save(buf, "JPEG", quality=86)
        mime = "jpeg"
    return f"data:image/{mime};base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def _image(path: str, max_size: int) -> Dict[str, Any]:
    from PIL import Image, ImageOps
    with Image.open(path) as im:
        w, h = im.size
        fmt = im.format
        frames = getattr(im, "n_frames", 1)
        src = None
        if fmt == "GIF" and frames > 1 and os.path.getsize(path) < 12_000_000:
            src = "data:image/gif;base64," + base64.b64encode(open(path, "rb").read()).decode("ascii")
        if im.mode in ("I;16", "I", "F"):
            im = im.convert("L")
        if src is None:
            im.draft("RGB", (max_size * 2, max_size * 2))
            src = _data_url(ImageOps.exif_transpose(im), max_size)
    return {"kind": "image", "src": src, "width": w, "height": h, "format": fmt, "frames": frames}


def _pdf(path: str, page: int, max_size: int) -> Dict[str, Any]:
    import fitz
    doc = fitz.open(path)
    try:
        if doc.needs_pass:
            return {"kind": "locked", "message": "PDF được bảo vệ bằng mật khẩu."}
        total = len(doc)
        page = max(1, min(total, page))
        p = doc[page - 1]
        r = p.rect
        s = max_size / max(r.width, r.height, 1)
        pix = p.get_pixmap(matrix=fitz.Matrix(s, s), alpha=False)
        return {"kind": "pages", "src": "data:image/jpeg;base64," + base64.b64encode(pix.tobytes("jpeg", jpg_quality=88)).decode("ascii"),
                "page": page, "page_count": total, "width": round(r.width), "height": round(r.height)}
    finally:
        doc.close()


def _docx(path: str, page: int, max_size: int) -> Dict[str, Any]:
    """Render with the built-in engine and cache the PDF by content stamp."""
    from services.office_processing.pdf_render import docx_to_pdf
    st = os.stat(path)
    key = hashlib.sha1(f"{os.path.abspath(path)}|{st.st_mtime_ns}|{st.st_size}".encode()).hexdigest()[:20]
    os.makedirs(ROOT, exist_ok=True)
    pdf = os.path.join(ROOT, f"{key}.pdf")
    if not os.path.isfile(pdf):
        tmp = f"{pdf}.{os.getpid()}.tmp"
        docx_to_pdf(path, tmp, max_blocks=600)
        os.replace(tmp, pdf)
    out = _pdf(pdf, page, max_size)
    out["approximate"] = True
    return out


def _sheet(path: str, sheet: str) -> Dict[str, Any]:
    from services.office_processing.office_ops import open_workbook
    from services.office_processing.pdf_render import format_cell
    wb = open_workbook(path)
    ws = wb[sheet] if sheet and sheet in wb.sheetnames else wb.worksheets[0]
    rows, cols = ws.max_row or 0, ws.max_column or 0
    grid = [[format_cell(c.value, c.number_format)[:200] for c in row] for row in ws.iter_rows(max_row=min(rows, 100), max_col=min(cols, 30))]
    return {"kind": "table", "sheets": wb.sheetnames, "sheet": ws.title, "rows": grid, "total_rows": rows, "total_cols": cols}


def _pptx(path: str) -> Dict[str, Any]:
    from pptx import Presentation
    prs = Presentation(path)
    out = []
    for i, s in enumerate(prs.slides, 1):
        texts = [sh.text_frame.text.strip() for sh in s.shapes if sh.has_text_frame and sh.text_frame.text.strip()]
        out.append(f"--- Slide {i} ---\n" + "\n".join(texts))
    return {"kind": "text", "text": "\n\n".join(out)[:40000], "slides": len(prs.slides)}


def waveform(path: str, points: int = 240) -> List[float]:
    """Peak envelope (0..1) for drawing."""
    import subprocess
    import numpy as np
    from services.media_processing.ffmpeg_ops import get_ffmpeg_paths
    cmd = [get_ffmpeg_paths()["ffmpeg"], "-v", "error", "-nostdin", "-t", "3600", "-i", path, "-vn", "-ac", "1", "-ar", "2000", "-f", "s16le", "-"]
    raw = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, stdin=subprocess.DEVNULL, creationflags=0x08000000 if os.name == "nt" else 0).stdout
    a = np.abs(np.frombuffer(raw[: len(raw) // 2 * 2], dtype="<i2").astype("float32")) / 32768
    if not len(a):
        return []
    peaks = [float(c.max()) for c in np.array_split(a, min(points, len(a)))]
    top = max(peaks) or 1.0
    return [round(p / top, 3) for p in peaks]


def _media(path: str, video: bool, max_size: int) -> Dict[str, Any]:
    from services.media_processing.ffmpeg_ops import get_ffmpeg_paths, get_media_info
    info = get_media_info(path)
    out: Dict[str, Any] = {"kind": "video" if video else "audio", "path": path, "duration": info["duration_seconds"], "bit_rate": info.get("bit_rate"),
                           "video": info.get("video"), "audio": info.get("audio")}
    if video:
        import subprocess
        at = min(1.0, info["duration_seconds"] / 3)
        raw = subprocess.run([get_ffmpeg_paths()["ffmpeg"], "-v", "error", "-nostdin", "-ss", f"{at:.2f}", "-i", path, "-frames:v", "1", "-vf", f"scale='min({max_size},iw)':-2", "-f", "image2pipe", "-c:v", "mjpeg", "-"],
                             stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, stdin=subprocess.DEVNULL, creationflags=0x08000000 if os.name == "nt" else 0).stdout
        if raw:
            out["src"] = "data:image/jpeg;base64," + base64.b64encode(raw).decode("ascii")
    else:
        out["waveform"] = waveform(path)
    return out


def preview_file(path: str, page: int = 1, sheet: str = "", max_size: int = 1100) -> Dict[str, Any]:
    need_file(path)
    _prune()
    ext = os.path.splitext(path)[1].lower()
    size = os.path.getsize(path)
    max_size = max(64, min(2400, int(max_size)))
    if ext in IMAGE:
        out = _image(path, max_size)
    elif ext == ".pdf":
        out = _pdf(path, int(page), max_size)
    elif ext in (".docx", ".docm"):
        out = _docx(path, int(page), max_size)
    elif ext in SHEET:
        out = _sheet(path, sheet) if size < 30_000_000 else {"kind": "none", "message": "Bảng tính quá lớn để xem trước."}
    elif ext == ".pptx":
        out = _pptx(path)
    elif ext in VIDEO or ext in AUDIO:
        out = _media(path, ext in VIDEO, min(max_size, 960))
    elif ext in TEXT:
        from services.office_processing.office_ops import read_text
        if size > 5_000_000:
            with open(path, "rb") as f:
                text = f.read(40000).decode("utf-8", "replace")
        else:
            text = read_text(path)
        out = {"kind": "text", "text": text[:40000], "truncated": len(text) > 40000 or size > 5_000_000}
    elif ext == ".zip" and zipfile.is_zipfile(path):
        with zipfile.ZipFile(path) as z:
            items = [i for i in z.infolist() if not i.is_dir()]
            out = {"kind": "list", "count": len(items), "items": [{"name": i.filename, "size": i.file_size} for i in items[:300]]}
    else:
        out = {"kind": "none"}
    out["size_bytes"] = size
    out["name"] = os.path.basename(path)
    return out


# --------------------------------------------------------------------------
# Dry run
# --------------------------------------------------------------------------

_ALLOWED = ("image:", "pdf:", "media:", "audio:", "office:", "pipeline:")
_BLOCKED = {"audio:transcribe", "audio:tts", "audio:voice_clone", "audio:voice_convert", "audio:voice_profile"}
_SAMPLE_SECONDS = 6


def _sample(path: str, action: str, work: str) -> tuple:
    """Return (path to use, was it shortened)."""
    ext = os.path.splitext(path)[1].lower()
    if ext == ".pdf" and action != "pdf:ocr":
        import fitz
        with fitz.open(path) as doc:
            if not doc.needs_pass and len(doc) > 40:
                doc.select(list(range(20)))
                out = os.path.join(work, "in_" + os.path.basename(path))
                doc.save(out, garbage=3)
                return out, True
    if ext in VIDEO | AUDIO:
        from services.media_processing.ffmpeg_ops import get_media_info
        from services.media_processing.media_extra import _run
        info = get_media_info(path)
        if info["duration_seconds"] > _SAMPLE_SECONDS + 1:
            at = min(info["duration_seconds"] - _SAMPLE_SECONDS, info["duration_seconds"] * 0.2)
            is_video = ext in VIDEO
            out = os.path.join(work, "in.mp4" if is_video else "in.wav")
            enc = ["-c:v", "libx264", "-preset", "ultrafast", "-crf", "16", "-pix_fmt", "yuv420p", "-c:a", "aac"] if is_video else ["-vn", "-c:a", "pcm_s16le"]
            _run(["-ss", f"{at:.2f}", "-t", str(_SAMPLE_SECONDS), "-i", path, *enc, out], "Tạo đoạn mẫu")
            return out, True
    return path, False


def preview_run(action: str, params: Dict[str, Any], execute, page: int = 1, max_size: int = 1100, progress=None) -> Dict[str, Any]:
    if not action.startswith(_ALLOWED) or action in _BLOCKED:
        raise ValueError("Công cụ này không hỗ trợ xem trước.")
    os.makedirs(ROOT, exist_ok=True)
    _prune()
    work = tempfile.mkdtemp(prefix="run_", dir=ROOT)
    p = dict(params)
    sampled = False
    # Time-based tools need the real timeline; everything else can use a short clip
    timed = action in ("media:trim", "media:video_to_gif", "media:extract_frame", "media:contact_sheet", "audio:trim")
    src = p.get("input_path")
    if timed:
        if action in ("media:trim", "media:video_to_gif"):
            p["duration"] = min(_SAMPLE_SECONDS, _seconds(p.get("duration")) or _SAMPLE_SECONDS)
    elif isinstance(src, str) and os.path.isfile(src):
        p["input_path"], sampled = _sample(src, action, work)
    out_dir = os.path.join(work, "out")
    os.makedirs(out_dir)
    for k in ("output_dir", "extract_dir"):
        if k in p:
            p[k] = out_dir
    if p.get("output_path"):
        p["output_path"] = os.path.join(out_dir, os.path.basename(p["output_path"]))
    res = execute(action, p)
    files = [res["output_path"]] if isinstance(res, dict) and res.get("output_path") else list(res if isinstance(res, list) else (res or {}).get("output_files") or [])
    files = [f for f in files if isinstance(f, str) and os.path.isfile(f)]
    if not files:
        raise RuntimeError("Không tạo được bản xem trước.")
    after = preview_file(files[0], page, "", max_size)
    before = None
    if isinstance(p.get("input_path"), str) and os.path.isfile(p["input_path"]):
        try:
            before = preview_file(p["input_path"], page, "", max_size)
        except Exception:
            before = None
    out = {"before": before, "after": after, "sampled": sampled, "file_count": len(files), "message": res.get("message") if isinstance(res, dict) else None}
    if len(files) > 1:
        thumbs = []
        for f in files[:12]:
            try:
                t = preview_file(f, 1, "", 220)
                thumbs.append({"name": os.path.basename(f), "src": t.get("src"), "size": t["size_bytes"]})
            except Exception:
                thumbs.append({"name": os.path.basename(f)})
        out["files"] = thumbs
    # Players stream media from disk, so those folders live until the hourly prune
    if after["kind"] not in ("video", "audio") and (before or {}).get("kind") not in ("video", "audio"):
        shutil.rmtree(work, ignore_errors=True)
    return out


def _seconds(v: Any) -> Optional[float]:
    try:
        parts = [float(x) for x in str(v).split(":")]
    except ValueError:
        return None
    total = 0.0
    for x in parts:
        total = total * 60 + x
    return total or None
