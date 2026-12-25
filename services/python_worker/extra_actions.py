"""Actions added in v2.0: name -> callable(params, progress)."""
from typing import Any, Callable, Dict


def _b(v: Any) -> bool:
    return v if isinstance(v, bool) else str(v).lower() in ("1", "true", "yes")


def _call(module: str, func: str, **casts: Callable[[Any], Any]):
    """Import lazily and pass only known, type-cast parameters."""
    def run(p: Dict[str, Any], progress) -> Any:
        import importlib
        import inspect
        fn = getattr(importlib.import_module(module), func)
        names = inspect.signature(fn).parameters
        kw = {}
        for k, v in p.items():
            if k in names and v is not None:
                kw[k] = casts[k](v) if k in casts else v
        if "progress" in names:
            kw["progress"] = progress
        return fn(**kw)
    return run


O = "services.office_processing.office_ops"
P = "services.pdf_processing.pdf_extra"
I = "services.image_processing.image_extra"
R = "services.image_processing.ocr_ops"
M = "services.media_processing.media_extra"

ACTIONS: Dict[str, Callable[[Dict[str, Any], Any], Any]] = {
    # Office
    "office:word_to_pdf": _call(O, "word_to_pdf"),
    "office:excel_to_pdf": _call(O, "excel_to_pdf", grid=_b),
    "office:ppt_to_pdf": _call(O, "powerpoint_to_pdf"),
    "office:pdf_to_word": _call(O, "pdf_to_word"),
    "office:pdf_to_excel": _call(O, "pdf_to_excel"),
    "office:pdf_to_ppt": _call(O, "pdf_to_powerpoint", dpi=int),
    "office:word_to_excel": _call(O, "word_to_excel", include_text=_b),
    "office:excel_to_word": _call(O, "excel_to_word", header=_b),
    "office:word_export": _call(O, "word_export"),
    "office:text_to_document": _call(O, "text_to_document"),
    "office:word_replace": _call(O, "word_replace", match_case=_b, whole_word=_b),
    "office:mail_merge": _call(O, "mail_merge", limit=int),
    "office:merge_word": _call(O, "merge_word", page_break=_b),
    "office:merge_excel": _call(O, "merge_excel", add_source=_b),
    "office:split_excel": _call(O, "split_excel", rows_per_file=int),
    "office:convert_sheet": _call(O, "convert_sheet"),
    "office:clean_excel": _call(O, "clean_excel", trim=_b, drop_empty=_b, dedupe=_b),
    "office:extract_media": _call(O, "extract_media"),
    # PDF
    "pdf:nup": _call(P, "n_up", per_sheet=int, border=_b, gap=float),
    "pdf:stamp": _call(P, "stamp_image", width_percent=float, opacity=float, margin=float, remove_white=_b),
    "pdf:crop": _call(P, "crop_pages", margin_mm=float),
    "pdf:redact": _call(P, "redact_text"),
    "pdf:extract_images": _call(P, "extract_images", min_size=int),
    "pdf:metadata": _call(P, "edit_metadata", strip=_b),
    "pdf:ocr": _call(R, "pdf_ocr", dpi=int),
    # Image
    "image:ocr": _call(R, "image_ocr"),
    "image:ocr_languages": _call(R, "languages"),
    "image:collage": _call(I, "collage", columns=int, gap=int, radius=int, width=int),
    "image:stitch": _call(I, "stitch", gap=int),
    "image:split_grid": _call(I, "split_grid", rows=int, columns=int, square=_b),
    "image:icon_pack": _call(I, "icon_pack"),
    "image:beautify": _call(I, "beautify", padding=int, radius=int, shadow=int),
    "image:target_size": _call(I, "compress_to_size", target_kb=int),
    "image:gif": _call(I, "images_to_gif", duration_ms=int, width=int, loop=_b),
    "image:id_photo": _call(I, "id_photo", offset_y=float, zoom=float, dpi=int),
    "image:read_qr": _call(I, "read_qr"),
    # Video
    "media:merge": _call(M, "merge_videos", fps=int),
    "media:speed": _call(M, "change_speed", speed=float, keep_audio=_b),
    "media:rotate": _call(M, "rotate_video"),
    "media:reframe": _call(M, "reframe", height=int),
    "media:target_size": _call(M, "compress_to_size", target_mb=float),
    "media:watermark": _call(M, "watermark_video", size_percent=float, opacity=float),
    "media:subtitles": _call(M, "add_subtitles", font_size=int),
    "media:slideshow": _call(M, "slideshow", seconds=float, fade=_b),
    "media:music": _call(M, "replace_audio", music_volume=float),
    # Audio
    "audio:merge": _call(M, "merge_audio", crossfade=float),
    "audio:pitch": _call(M, "change_tempo", speed=float, semitones=float),
    "audio:split_silence": _call(M, "split_silence", threshold_db=float, min_silence=float, min_part=float),
}


def handle(action: str, params: Dict[str, Any], progress, execute) -> Any:
    if action == "preview:file":
        from services.system.preview import preview_file
        return preview_file(params["path"], int(params.get("page") or 1), params.get("sheet") or "", int(params.get("max_size") or 1100))
    if action == "preview:run":
        from services.system.preview import preview_run
        return preview_run(params["action"], params.get("params") or {}, execute, int(params.get("page") or 1), int(params.get("max_size") or 1100))
    return ACTIONS[action](params, progress)


def supports(action: str) -> bool:
    return action in ACTIONS or action in ("preview:file", "preview:run")
