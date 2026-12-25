"""
Pipeline engine: chạy một chuỗi bước xử lý trên một tệp.

Mỗi bước nhận tệp đầu vào, ghi kết quả vào thư mục tạm riêng của lần chạy, và
bước sau dùng kết quả của bước trước. Chỉ tệp cuối cùng được chuyển tới thư mục
đích; các tệp trung gian luôn được dọn sạch kể cả khi có lỗi.
"""
import os
import shutil
import tempfile
from typing import Any, Callable, Dict, List, Optional

ProgressFn = Optional[Callable[[int, str], None]]

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff", ".gif", ".ico"}
VIDEO_EXTS = {".mp4", ".mkv", ".webm", ".mov", ".avi", ".m4v"}
WORD_EXTS = {".docx", ".docm", ".doc", ".rtf", ".odt"}
EXCEL_EXTS = {".xlsx", ".xlsm", ".xls", ".csv", ".tsv"}
AUDIO_EXTS = {".mp3", ".wav", ".flac", ".ogg", ".aac", ".m4a", ".opus"}


def _ext(path: str) -> str:
    return os.path.splitext(path)[1].lower()


def _require(path: str, kinds: set, step: str) -> None:
    if _ext(path) not in kinds:
        raise ValueError(f"Bước '{step}' không hỗ trợ tệp {_ext(path) or '(không có đuôi)'}")


def _image_ext_for(path: str) -> str:
    """Giữ định dạng ảnh hiện tại cho các bước chỉnh sửa (PNG cho định dạng không ghi được)."""
    e = _ext(path)
    return e if e in {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"} else ".png"


# ---------------------------------------------------------------------------
# Step implementations: (input_path, work_dir, index, params) -> output_path
# ---------------------------------------------------------------------------

def _step_image_resize(src, work, i, p):
    from services.image_processing import image_ops
    _require(src, IMAGE_EXTS, "image.resize")
    out = os.path.join(work, f"s{i}{_image_ext_for(src)}")
    mode = p.get("mode", "fit")
    if mode == "percent":
        resize = {"mode": "percentage", "percent": float(p.get("percent", 50))}
    else:
        from PIL import Image
        with Image.open(src) as im:
            w0, h0 = im.size
        max_w = int(p.get("width") or w0)
        max_h = int(p.get("height") or h0)
        if mode == "exact":
            resize = {"mode": "pixels", "width": max_w, "height": max_h, "preserve_aspect": False}
        else:  # fit: giữ tỷ lệ, nằm gọn trong khung, không phóng to
            scale = min(max_w / w0, max_h / h0, 1.0 if not p.get("allow_upscale") else 10.0)
            resize = {"mode": "pixels", "width": max(1, round(w0 * scale)), "height": max(1, round(h0 * scale)), "preserve_aspect": False}
    image_ops.edit_image(src, out, {"resize": resize})
    return out


def _step_image_adjust(src, work, i, p):
    from services.image_processing import image_ops
    _require(src, IMAGE_EXTS, "image.adjust")
    out = os.path.join(work, f"s{i}{_image_ext_for(src)}")
    opts: Dict[str, Any] = {}
    for key in ("brightness", "contrast", "saturation"):
        if p.get(key) is not None:
            opts[key] = float(p[key])
    if p.get("sharpen"):
        opts["sharpen"] = True
    if p.get("grayscale"):
        opts["grayscale"] = True
    image_ops.edit_image(src, out, opts)
    return out


def _step_image_rotate(src, work, i, p):
    from services.image_processing import image_ops
    _require(src, IMAGE_EXTS, "image.rotate")
    out = os.path.join(work, f"s{i}{_image_ext_for(src)}")
    image_ops.edit_image(src, out, {
        "rotate": int(p.get("angle", 90)),
        "flip_horizontal": bool(p.get("flip_horizontal")),
        "flip_vertical": bool(p.get("flip_vertical")),
    })
    return out


def _step_image_watermark(src, work, i, p):
    from services.image_processing import image_ops
    _require(src, IMAGE_EXTS, "image.watermark")
    text = (p.get("text") or "").strip()
    if not text:
        raise ValueError("Bước đóng dấu cần nội dung chữ.")
    out = os.path.join(work, f"s{i}{_image_ext_for(src)}")
    image_ops.edit_image(src, out, {
        "watermark_text": text,
        "watermark_position": p.get("position", "bottom-right"),
        "watermark_opacity": int(p.get("opacity", 140)),
        "watermark_color": p.get("color", "#FFFFFF"),
        "watermark_tiled": bool(p.get("tiled", False)),
    })
    return out


def _step_image_remove_bg(src, work, i, p):
    from services.image_processing import image_ops
    _require(src, IMAGE_EXTS, "image.remove_bg")
    out = os.path.join(work, f"s{i}.png")
    image_ops.remove_background(src, out, p.get("bg_color") or None)
    return out


def _step_image_strip_metadata(src, work, i, p):
    from services.image_processing import image_ops
    _require(src, IMAGE_EXTS, "image.strip_metadata")
    out = os.path.join(work, f"s{i}{_image_ext_for(src)}")
    image_ops.remove_metadata(src, out)
    return out


def _step_image_convert(src, work, i, p):
    from services.image_processing import image_ops
    _require(src, IMAGE_EXTS, "image.convert")
    fmt = str(p.get("format", "WEBP")).upper()
    ext = {"JPEG": ".jpg", "JPG": ".jpg", "PNG": ".png", "WEBP": ".webp", "BMP": ".bmp", "TIFF": ".tiff", "ICO": ".ico"}.get(fmt)
    if not ext:
        raise ValueError(f"Định dạng ảnh không hỗ trợ: {fmt}")
    out = os.path.join(work, f"s{i}{ext}")
    image_ops.convert_image(src, out, fmt, int(p.get("quality", 85)))
    return out


def _step_pdf_compress(src, work, i, p):
    from services.pdf_processing import pdf_ops
    _require(src, {".pdf"}, "pdf.compress")
    out = os.path.join(work, f"s{i}.pdf")
    pdf_ops.compress_pdf(src, out, p.get("level", "balanced"))
    return out


def _step_pdf_watermark(src, work, i, p):
    from services.pdf_processing import pdf_ops
    _require(src, {".pdf"}, "pdf.watermark")
    out = os.path.join(work, f"s{i}.pdf")
    pdf_ops.watermark_pdf(src, out, p.get("text", ""), float(p.get("opacity", 0.18)))
    return out


def _step_pdf_page_numbers(src, work, i, p):
    from services.pdf_processing import pdf_ops
    _require(src, {".pdf"}, "pdf.page_numbers")
    out = os.path.join(work, f"s{i}.pdf")
    pdf_ops.add_page_numbers(src, out, p.get("position", "bottom-center"), p.get("format", "{n} / {total}"))
    return out


def _step_pdf_protect(src, work, i, p):
    from services.pdf_processing import pdf_ops
    _require(src, {".pdf"}, "pdf.protect")
    if not p.get("password"):
        raise ValueError("Bước đặt mật khẩu PDF cần mật khẩu.")
    out = os.path.join(work, f"s{i}.pdf")
    pdf_ops.protect_pdf(src, out, p["password"])
    return out


def _step_video_compress(src, work, i, p):
    from services.media_processing import ffmpeg_ops
    _require(src, VIDEO_EXTS, "video.compress")
    out = os.path.join(work, f"s{i}.{p.get('container', 'mp4')}")
    ffmpeg_ops.convert_video(src, out, p.get("resolution") or None, int(p.get("crf", 26)), p.get("preset", "medium"), bool(p.get("remove_audio")))
    return out


def _step_video_extract_audio(src, work, i, p):
    from services.media_processing import ffmpeg_ops
    _require(src, VIDEO_EXTS, "video.extract_audio")
    fmt = p.get("format", "mp3")
    out = os.path.join(work, f"s{i}.{fmt}")
    ffmpeg_ops.extract_audio(src, out, fmt, p.get("bitrate", "192k"))
    return out


def _step_audio_convert(src, work, i, p):
    from services.media_processing import audio_ops
    _require(src, AUDIO_EXTS | VIDEO_EXTS, "audio.convert")
    fmt = p.get("format", "mp3")
    out = os.path.join(work, f"s{i}.{fmt}")
    audio_ops.convert_audio(src, out, fmt, p.get("bitrate", "192k"), int(p.get("sample_rate", 44100)), int(p.get("channels", 2)))
    return out


def _step_audio_normalize(src, work, i, p):
    from services.media_processing import audio_ops
    _require(src, AUDIO_EXTS, "audio.normalize")
    out = os.path.join(work, f"s{i}{_ext(src)}")
    audio_ops.boost_and_normalize_audio(src, out, float(p.get("gain_db", 0.0)), True)
    return out


def _step_image_to_pdf(src, work, i, p):
    from services.pdf_processing import pdf_extra
    _require(src, IMAGE_EXTS, "image.to_pdf")
    out = os.path.join(work, f"s{i}.pdf")
    pdf_extra.images_to_pages([src], out, p.get("page_size", "a4"), float(p.get("margin_mm", 10)))
    return out


def _step_pdf_ocr(src, work, i, p):
    from services.image_processing import ocr_ops
    _require(src, {".pdf"}, "pdf.ocr")
    out = os.path.join(work, f"s{i}.pdf")
    ocr_ops.pdf_ocr(src, out, p.get("language", "vi"), "pdf")
    return out


def _step_pdf_redact(src, work, i, p):
    from services.pdf_processing import pdf_extra
    _require(src, {".pdf"}, "pdf.redact")
    if not str(p.get("terms") or "").strip():
        raise ValueError("Bước che thông tin cần nội dung cần che.")
    out = os.path.join(work, f"s{i}.pdf")
    pdf_extra.redact_text(src, out, str(p["terms"]).replace(";", "\n"))
    return out


def _step_pdf_to_word(src, work, i, p):
    from services.office_processing import office_ops
    _require(src, {".pdf"}, "pdf.to_word")
    out = os.path.join(work, f"s{i}.docx")
    office_ops.pdf_to_word(src, out)
    return out


def _step_pdf_to_excel(src, work, i, p):
    from services.office_processing import office_ops
    _require(src, {".pdf"}, "pdf.to_excel")
    out = os.path.join(work, f"s{i}.xlsx")
    office_ops.pdf_to_excel(src, out, layout=p.get("layout", "per_page"))
    return out


def _step_word_to_pdf(src, work, i, p):
    from services.office_processing import office_ops
    _require(src, WORD_EXTS, "word.to_pdf")
    out = os.path.join(work, f"s{i}.pdf")
    office_ops.word_to_pdf(src, out)
    return out


def _step_word_replace(src, work, i, p):
    from services.office_processing import office_ops
    _require(src, WORD_EXTS, "word.replace")
    if not p.get("find"):
        raise ValueError("Bước tìm và thay cần nội dung cần tìm.")
    out = os.path.join(work, f"s{i}.docx")
    office_ops.word_replace(src, out, p["find"], p.get("replace", ""), bool(p.get("match_case")))
    return out


def _step_excel_to_pdf(src, work, i, p):
    from services.office_processing import office_ops
    _require(src, EXCEL_EXTS, "excel.to_pdf")
    out = os.path.join(work, f"s{i}.pdf")
    office_ops.excel_to_pdf(src, out, orientation=p.get("orientation", "auto"))
    return out


def _step_excel_clean(src, work, i, p):
    from services.office_processing import office_ops
    _require(src, EXCEL_EXTS, "excel.clean")
    out = os.path.join(work, f"s{i}.xlsx")
    office_ops.clean_excel(src, out, dedupe=bool(p.get("dedupe", True)))
    return out


STEPS: Dict[str, Callable[[str, str, int, Dict[str, Any]], str]] = {
    "image.resize": _step_image_resize,
    "image.adjust": _step_image_adjust,
    "image.rotate": _step_image_rotate,
    "image.watermark": _step_image_watermark,
    "image.remove_bg": _step_image_remove_bg,
    "image.strip_metadata": _step_image_strip_metadata,
    "image.convert": _step_image_convert,
    "pdf.compress": _step_pdf_compress,
    "pdf.watermark": _step_pdf_watermark,
    "pdf.page_numbers": _step_pdf_page_numbers,
    "pdf.protect": _step_pdf_protect,
    "image.to_pdf": _step_image_to_pdf,
    "pdf.ocr": _step_pdf_ocr,
    "pdf.redact": _step_pdf_redact,
    "pdf.to_word": _step_pdf_to_word,
    "pdf.to_excel": _step_pdf_to_excel,
    "word.to_pdf": _step_word_to_pdf,
    "word.replace": _step_word_replace,
    "excel.to_pdf": _step_excel_to_pdf,
    "excel.clean": _step_excel_clean,
    "video.compress": _step_video_compress,
    "video.extract_audio": _step_video_extract_audio,
    "audio.convert": _step_audio_convert,
    "audio.normalize": _step_audio_normalize,
}


def unique_path(path: str) -> str:
    """Trả về đường dẫn chưa tồn tại bằng cách thêm hậu tố ' (1)', ' (2)'..."""
    if not os.path.exists(path):
        return path
    base, ext = os.path.splitext(path)
    n = 1
    while os.path.exists(f"{base} ({n}){ext}"):
        n += 1
    return f"{base} ({n}){ext}"


def run_pipeline(
    input_path: str,
    steps: List[Dict[str, Any]],
    output_dir: str,
    output_stem: Optional[str] = None,
    overwrite: bool = False,
    progress: ProgressFn = None,
) -> Dict[str, Any]:
    if not input_path or not os.path.isfile(input_path):
        raise FileNotFoundError(f"Tệp đầu vào không tồn tại: {input_path}")
    if not steps:
        raise ValueError("Quy trình chưa có bước nào.")
    for st in steps:
        if st.get("type") not in STEPS:
            raise ValueError(f"Bước không được hỗ trợ: {st.get('type')}")

    output_dir = output_dir or os.path.dirname(os.path.abspath(input_path))
    os.makedirs(output_dir, exist_ok=True)
    stem = output_stem or (os.path.splitext(os.path.basename(input_path))[0] + "_processed")
    input_size = os.path.getsize(input_path)

    work = tempfile.mkdtemp(prefix="hpx_pipeline_")
    step_reports: List[Dict[str, Any]] = []
    try:
        current = input_path
        total = len(steps)
        for idx, st in enumerate(steps):
            st_type = st["type"]
            if progress:
                progress(int(idx * 100 / total), f"Bước {idx + 1}/{total}: {st.get('label') or st_type}")
            try:
                nxt = STEPS[st_type](current, work, idx, st.get("params") or {})
            except Exception as e:
                raise RuntimeError(f"Bước {idx + 1} ({st.get('label') or st_type}) thất bại: {e}") from e
            if not nxt or not os.path.isfile(nxt):
                raise RuntimeError(f"Bước {idx + 1} ({st_type}) không tạo ra tệp kết quả.")
            step_reports.append({"type": st_type, "size_bytes": os.path.getsize(nxt)})
            current = nxt

        final = os.path.join(output_dir, stem + _ext(current))
        if os.path.abspath(final).lower() == os.path.abspath(input_path).lower() or not overwrite:
            final = unique_path(final)
        shutil.move(current, final)
        if progress:
            progress(100, "Hoàn tất quy trình")
        out_size = os.path.getsize(final)
        return {
            "output_path": final,
            "input_size": input_size,
            "output_size": out_size,
            "reduction_percent": round((1 - out_size / input_size) * 100, 2) if input_size else 0,
            "steps": step_reports,
        }
    finally:
        shutil.rmtree(work, ignore_errors=True)
