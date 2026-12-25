import sys
import os
import json
import warnings
import traceback
from typing import Dict, Any

# Ensure UTF-8 for standard streams on Windows (fixing charmap codec errors)
if hasattr(sys.stdin, "reconfigure"):
    try:
        sys.stdin.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
if hasattr(sys.stderr, "reconfigure"):
    try:
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

# Suppress library deprecation warnings so stdout remains clean JSON
warnings.filterwarnings("ignore")
os.environ["PYTHONWARNINGS"] = "ignore"
os.environ["PYTHONIOENCODING"] = "utf-8"
os.environ["PYTHONUTF8"] = "1"

# Ensure project root is in sys.path
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

import importlib

from services.python_worker import extra_actions


class _LazyModule:
    """Import module chỉ khi được dùng lần đầu: worker khởi động nhanh, tác vụ nhẹ không phải chờ OpenCV/pydub."""

    def __init__(self, name: str):
        self._name = name
        self._mod = None

    def __getattr__(self, attr):
        if self._mod is None:
            self._mod = importlib.import_module(self._name)
        return getattr(self._mod, attr)


image_ops = _LazyModule("services.image_processing.image_ops")
pdf_ops = _LazyModule("services.pdf_processing.pdf_ops")
ffmpeg_ops = _LazyModule("services.media_processing.ffmpeg_ops")
audio_ops = _LazyModule("services.media_processing.audio_ops")
file_ops = _LazyModule("services.file_utilities.file_ops")
dev_ops = _LazyModule("services.developer_tools.dev_ops")
pipeline = _LazyModule("services.automation.pipeline")
diagnostics = _LazyModule("services.system.diagnostics")

# Kênh giao thức: mọi thông điệp JSON gửi về Electron đi qua đây.
# Ở chế độ phục vụ (serve), sys.stdout bị chuyển sang stderr để thư viện bên thứ ba
# in ra màn hình không làm hỏng giao thức JSON-lines.
_PROTOCOL_OUT = sys.stdout


def _emit(line: str) -> None:
    try:
        _PROTOCOL_OUT.write(line + "\n")
        _PROTOCOL_OUT.flush()
    except Exception:
        pass


def report_progress(percent: int, message: str):
    """Outputs progress update line to the protocol channel in JSON format."""
    try:
        data = {
            "progress": max(0, min(100, int(percent))),
            "message": str(message)
        }
        _emit(f"PROGRESS:{json.dumps(data, ensure_ascii=False)}")
    except Exception:
        pass

def handle_action(action: str, params: Dict[str, Any]) -> Any:
    if extra_actions.supports(action):
        return extra_actions.handle(action, params, report_progress, handle_action)

    # 1. System & Health
    if action == "ping":
        return {"pong": True, "python_version": sys.version}
    elif action in ("system:info", "system:diagnostics"):
        return diagnostics.run_diagnostics()

    # 1.5 Automation pipeline (Workflow & Batch)
    elif action == "pipeline:run":
        return pipeline.run_pipeline(
            params["input_path"],
            params.get("steps", []),
            params.get("output_dir"),
            params.get("output_stem"),
            bool(params.get("overwrite", False)),
            progress=report_progress
        )

    # 2. Image Tools
    elif action == "image:info":
        return image_ops.get_image_info(params["input_path"])
    elif action == "image:convert":
        return image_ops.convert_image(
            params["input_path"],
            params["output_path"],
            params.get("format", "PNG"),
            int(params.get("quality", 85))
        )
    elif action == "image:compress":
        return image_ops.compress_image(
            params["input_path"],
            params["output_path"],
            int(params.get("quality", 75))
        )
    elif action == "image:edit":
        return image_ops.edit_image(
            params["input_path"],
            params["output_path"],
            params.get("options", {})
        )
    elif action == "image:remove_bg":
        return image_ops.remove_background(
            params["input_path"],
            params["output_path"],
            params.get("bg_color"),
            params.get("bg_image_path")
        )
    elif action == "image:palette":
        return image_ops.extract_palette(
            params["input_path"],
            int(params.get("num_colors", 6))
        )
    elif action == "image:remove_meta":
        return image_ops.remove_metadata(
            params["input_path"],
            params["output_path"]
        )
    elif action == "image:get_exif":
        return image_ops.get_exif_metadata(params["input_path"])
    elif action == "image:to_base64":
        return {"data_url": image_ops.image_to_base64(params["input_path"])}
    elif action == "image:from_base64":
        return image_ops.base64_to_image(
            params["base64_data"],
            params["output_path"]
        )
    elif action == "image:ai_inpaint":
        report_progress(25, "Đang khởi tạo thuật toán AI Inpainting...")
        res = image_ops.ai_inpaint_object(
            params["image_data"],
            params["mask_data"],
            output_path=params.get("output_path"),
            algorithm=params.get("algorithm", "telea"),
            radius=int(params.get("radius", 5)),
            dilate_pixels=int(params.get("dilate_pixels", 4))
        )
        report_progress(100, "Hoàn tất xóa vật thể AI!")
        return res
    elif action == "image:ai_edit":
        report_progress(30, "Đang phân tích và xử lý hình ảnh qua mô hình AI...")
        res = image_ops.ai_edit_image(
            params["image_data"],
            mode=params.get("mode", "auto_enhance"),
            prompt=params.get("prompt"),
            mask_data=params.get("mask_data"),
            output_path=params.get("output_path"),
            options=params.get("options")
        )
        report_progress(100, "Hoàn tất chỉnh sửa bằng AI!")
        return res

    # 3. PDF Tools
    elif action == "pdf:info":
        return pdf_ops.get_pdf_info(params["input_path"])
    elif action == "pdf:merge":
        return pdf_ops.merge_pdfs(
            params["file_list"],
            params["output_path"],
            bool(params.get("bookmarks", False))
        )
    elif action == "pdf:split":
        return {"output_files": pdf_ops.split_pdf(
            params["input_path"],
            params["output_dir"],
            params.get("page_ranges")
        )}
    elif action == "pdf:organize":
        return pdf_ops.rotate_and_organize_pdf(
            params["input_path"],
            params["output_path"],
            params.get("page_actions", []),
            params.get("page_order")
        )
    elif action == "pdf:compress":
        return pdf_ops.compress_pdf(
            params["input_path"],
            params["output_path"],
            params.get("level", "balanced")
        )
    elif action == "pdf:thumbnails":
        return pdf_ops.render_thumbnails(
            params["input_path"],
            int(params.get("max_size", 220))
        )
    elif action == "pdf:watermark":
        return pdf_ops.watermark_pdf(
            params["input_path"],
            params["output_path"],
            params.get("text", ""),
            float(params.get("opacity", 0.18)),
            int(params.get("font_size", 48)),
            params.get("color", "#808080"),
            int(params.get("rotate", 45))
        )
    elif action == "pdf:page_numbers":
        return pdf_ops.add_page_numbers(
            params["input_path"],
            params["output_path"],
            params.get("position", "bottom-center"),
            params.get("format", "{n} / {total}"),
            int(params.get("font_size", 10)),
            int(params.get("start_number", 1))
        )
    elif action == "pdf:images_to_pdf":
        if params.get("page_size", "image") != "image":
            from services.pdf_processing.pdf_extra import images_to_pages
            return images_to_pages(params["image_paths"], params["output_path"], params["page_size"], float(params.get("margin_mm") or 0), report_progress)
        return pdf_ops.images_to_pdf(
            params["image_paths"],
            params["output_path"]
        )
    elif action == "pdf:pdf_to_images":
        return {"output_files": pdf_ops.pdf_to_images(
            params["input_path"],
            params["output_dir"],
            int(params.get("dpi", 150)),
            params.get("format", "PNG")
        )}
    elif action == "pdf:protect":
        return pdf_ops.protect_pdf(
            params["input_path"],
            params["output_path"],
            params["password"]
        )
    elif action == "pdf:unlock":
        return pdf_ops.unlock_pdf(
            params["input_path"],
            params["output_path"],
            params["password"]
        )
    elif action == "pdf:extract_text":
        return pdf_ops.extract_text(
            params["input_path"],
            params["output_path"]
        )

    # 4. Media Tools (FFmpeg)
    elif action == "media:info":
        return ffmpeg_ops.get_media_info(params["input_path"])
    elif action == "media:convert":
        return ffmpeg_ops.convert_video(
            params["input_path"],
            params["output_path"],
            params.get("resolution"),
            int(params.get("crf", 23)),
            params.get("preset", "medium"),
            bool(params.get("remove_audio", False)),
            int(params.get("fps") or 0),
            progress=report_progress
        )
    elif action == "media:trim":
        return ffmpeg_ops.trim_video(
            params["input_path"],
            params["output_path"],
            params["start_time"],
            params.get("duration"),
            params.get("end_time"),
            precise=bool(params.get("precise", False))
        )
    elif action == "media:extract_audio":
        return ffmpeg_ops.extract_audio(
            params["input_path"],
            params["output_path"],
            params.get("format", "mp3"),
            params.get("bitrate", "192k")
        )
    elif action == "media:extract_frame":
        return ffmpeg_ops.extract_frame(
            params["input_path"],
            params["output_path"],
            params.get("timestamp", "00:00:01")
        )
    elif action == "media:video_to_gif":
        return ffmpeg_ops.video_to_gif(
            params["input_path"],
            params["output_path"],
            params.get("start_time", "00:00:00"),
            params.get("duration", "5"),
            int(params.get("fps", 15)),
            int(params.get("width", 480))
        )
    elif action == "media:contact_sheet":
        return ffmpeg_ops.generate_contact_sheet(
            params["input_path"],
            params["output_path"],
            int(params.get("columns", 4)),
            int(params.get("thumb_width", 320)),
            int(params.get("thumb_height", 180)),
            params.get("bg_color", "#0F172A"),
            int(params.get("num_frames", 16)),
            bool(params.get("show_labels", True))
        )

    # 4.5. Audio & Speech Tools
    elif action == "audio:transcribe":
        return audio_ops.transcribe_audio(
            params["input_path"],
            params.get("output_path"),
            params.get("language", "vi-VN"),
            params.get("output_format", "all"),
            engine=params.get("engine", "google_pro"),
            api_key=params.get("api_key"),
            api_provider=params.get("api_provider", "groq"),
            whisper_model=params.get("whisper_model", "whisper-large-v3"),
            progress_callback=report_progress
        )
    elif action == "audio:tts":
        return audio_ops.text_to_speech(
            params["text"],
            params["output_path"],
            params.get("language", "vi"),
            float(params.get("speed", 1.0)),
            params.get("engine", "auto")
        )
    elif action == "audio:convert":
        return audio_ops.convert_audio(
            params["input_path"],
            params["output_path"],
            params.get("format", "mp3"),
            params.get("bitrate", "192k"),
            int(params.get("sample_rate", 44100)),
            int(params.get("channels", 2))
        )
    elif action == "audio:trim":
        return audio_ops.trim_audio(
            params["input_path"],
            params["output_path"],
            params.get("start_time", "00:00:00"),
            params.get("duration"),
            params.get("end_time"),
            float(params.get("fade_in", 0)),
            float(params.get("fade_out", 0))
        )
    elif action == "audio:tempo":
        return audio_ops.adjust_audio_tempo(
            params["input_path"],
            params["output_path"],
            float(params.get("speed", 1.25))
        )
    elif action == "audio:boost":
        return audio_ops.boost_and_normalize_audio(
            params["input_path"],
            params["output_path"],
            float(params.get("gain_db", 6.0)),
            bool(params.get("normalize", True))
        )
    elif action == "audio:denoise":
        return audio_ops.denoise_audio(
            params["input_path"],
            params["output_path"],
            int(params.get("noise_reduction_db", 12)),
            int(params.get("high_pass_hz", 80))
        )
    elif action == "audio:voice_profile":
        return audio_ops.analyze_voice_profile(
            params["input_path"],
            start_time=params.get("start_time", "00:00:00"),
            duration=float(params.get("duration", 15.0)),
            progress_callback=report_progress
        )
    elif action == "audio:voice_clone":
        return audio_ops.clone_voice_tts(
            params["reference_path"],
            params["text"],
            params["output_path"],
            engine=params.get("engine", "neural_acoustic"),
            language=params.get("language", "vi"),
            gender_override=params.get("gender_override", "auto"),
            pitch_adjustment=float(params.get("pitch_adjustment", 0.0)),
            speed=float(params.get("speed", 1.0)),
            warmth=float(params.get("warmth", 50.0)),
            api_key=params.get("api_key"),
            eleven_voice_id=params.get("eleven_voice_id"),
            start_time=params.get("start_time", "00:00:00"),
            duration=float(params.get("duration", 15.0)),
            progress_callback=report_progress
        )
    elif action == "audio:voice_convert":
        return audio_ops.convert_voice_speech_to_speech(
            params["source_path"],
            params["reference_path"],
            params["output_path"],
            pitch_shift_semitones=float(params.get("pitch_shift_semitones", 0.0)),
            progress_callback=report_progress
        )

    # 5. File Utilities
    elif action == "file:hashes":
        return file_ops.calculate_hashes(params["input_path"])
    elif action == "file:zip_create":
        return file_ops.create_zip(
            params["items"],
            params["output_path"]
        )
    elif action == "file:zip_extract":
        return file_ops.extract_zip(
            params["zip_path"],
            params["output_dir"]
        )
    elif action == "file:analyze_folder":
        return file_ops.analyze_folder(
            params["folder_path"],
            int(params.get("top_n", 20))
        )
    elif action == "file:find_duplicates":
        return {"duplicates": file_ops.find_duplicates(params["folder_path"])}

    # 6. Developer Tools
    elif action == "dev:qr":
        return dev_ops.generate_qr_code(
            params["data"],
            params["output_path"],
            params.get("fg_color", "#000000"),
            params.get("bg_color", "#FFFFFF"),
            params.get("error_correction", "M"),
            int(params.get("box_size", 10))
        )
    elif action == "dev:sql_format":
        return {"formatted_sql": dev_ops.format_sql(params["sql_text"], params.get("case", "upper"))}
    elif action == "dev:yaml_to_json":
        return {"json_str": dev_ops.yaml_to_json(params["yaml_str"])}
    elif action == "dev:json_to_yaml":
        return {"yaml_str": dev_ops.json_to_yaml(params["json_str"])}

    else:
        raise ValueError(f"Hành động không được hỗ trợ: {action}")

def _run_single_request(req: Dict[str, Any]):
    task_id = req.get("id", "cli")
    try:
        action = req.get("action")
        params = req.get("params", {}) or {}
        res = handle_action(action, params)
        _emit(json.dumps({"type": "result", "id": task_id, "success": True, "data": res}, ensure_ascii=False))
    except Exception as e:
        _emit(json.dumps({
            "type": "result",
            "id": task_id,
            "success": False,
            "error": str(e),
            "details": traceback.format_exc()
        }, ensure_ascii=False))


def _serve_forever():
    """
    Chế độ worker bền vững: đọc từng dòng JSON từ stdin, xử lý tuần tự, trả kết quả
    JSON-lines. Electron giữ tiến trình sống giữa các tác vụ để tránh chi phí khởi động.
    """
    sys.stdout = sys.stderr  # bảo vệ kênh giao thức khỏi print() của thư viện
    _emit(json.dumps({"type": "ready", "pid": os.getpid()}))
    while True:
        line = sys.stdin.readline()
        if not line:
            break  # stdin đóng: Electron yêu cầu dừng
        line = line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
        except Exception as e:
            _emit(json.dumps({"type": "result", "id": "unknown", "success": False, "error": f"JSON không hợp lệ: {e}"}))
            continue
        if req.get("action") == "__shutdown__":
            break
        _run_single_request(req)


def main():
    # Single-shot stdin mode: avoids Windows ENAMETOOLONG and never writes secrets to disk
    if len(sys.argv) > 1 and sys.argv[1] == "--stdin":
        try:
            raw_stdin = sys.stdin.read().strip()
            req = json.loads(raw_stdin) if raw_stdin else {}
            _run_single_request(req)
        except Exception as e:
            _emit(json.dumps({
                "type": "result",
                "id": "stdin",
                "success": False,
                "error": str(e),
                "details": traceback.format_exc()
            }, ensure_ascii=False))
        return

    # If invoked with file argument (--file <path_to_json>)
    if len(sys.argv) > 2 and sys.argv[1] == "--file":
        try:
            with open(sys.argv[2], "r", encoding="utf-8") as f:
                req = json.load(f)
            _run_single_request(req)
        except Exception as e:
            _emit(json.dumps({"type": "result", "id": "cli", "success": False, "error": str(e), "details": traceback.format_exc()}, ensure_ascii=False))
        return

    # If invoked with single CLI argument (JSON string)
    if len(sys.argv) > 1 and sys.argv[1].startswith("{"):
        try:
            _run_single_request(json.loads(sys.argv[1]))
        except Exception as e:
            _emit(json.dumps({"type": "result", "id": "cli", "success": False, "error": str(e), "details": traceback.format_exc()}, ensure_ascii=False))
        return

    # Default / --serve: persistent JSON-lines worker
    _serve_forever()


if __name__ == "__main__":
    main()
