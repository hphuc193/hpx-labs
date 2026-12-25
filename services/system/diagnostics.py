"""Kiểm tra thực tế môi trường xử lý (không import các thư viện nặng)."""
import importlib.util
import os
import platform
import shutil
import subprocess
import sys
from typing import Any, Dict, List, Optional


def _module_version(name: str) -> Optional[str]:
    try:
        from importlib.metadata import version
        return version(name)
    except Exception:
        return None


def _check_module(label: str, module: str, dist: Optional[str], purpose: str, required: bool) -> Dict[str, Any]:
    found = importlib.util.find_spec(module) is not None
    return {
        "id": module,
        "name": label,
        "available": found,
        "version": _module_version(dist or module) if found else None,
        "purpose": purpose,
        "required": required,
        "install_hint": None if found else f"pip install {dist or module}",
    }


def _binary_version(cmd: str) -> Optional[str]:
    bin_dir = os.environ.get("HPX_BIN_DIR", "").strip()
    exe = cmd + (".exe" if os.name == "nt" else "")
    candidate = os.path.join(bin_dir, exe) if bin_dir else ""
    path = candidate if candidate and os.path.exists(candidate) else shutil.which(cmd)
    if not path:
        return None
    try:
        flags = 0x08000000 if os.name == "nt" else 0  # CREATE_NO_WINDOW
        proc = subprocess.run([path, "-version"], capture_output=True, text=True, timeout=8, creationflags=flags)
        first = (proc.stdout or proc.stderr or "").splitlines()
        return first[0].strip() if first else "unknown"
    except Exception:
        return None


def run_diagnostics() -> Dict[str, Any]:
    checks: List[Dict[str, Any]] = [
        _check_module("Pillow", "PIL", "pillow", "Xử lý ảnh cơ bản", True),
        _check_module("OpenCV", "cv2", "opencv-python", "AI Inpaint & bộ lọc nâng cao", True),
        _check_module("NumPy", "numpy", "numpy", "Tính toán ma trận", True),
        _check_module("PyMuPDF", "fitz", "pymupdf", "Đọc, nén, đóng dấu PDF", True),
        _check_module("pypdf", "pypdf", "pypdf", "Ghép, tách, mã hóa PDF", True),
        _check_module("python-docx", "docx", "python-docx", "Đọc và ghi Word", True),
        _check_module("openpyxl", "openpyxl", "openpyxl", "Đọc và ghi Excel", True),
        _check_module("python-pptx", "pptx", "python-pptx", "Tạo PowerPoint", True),
        _check_module("pdf2docx", "pdf2docx", "pdf2docx", "PDF sang Word", True),
        _check_module("rembg", "rembg", "rembg", "Tách nền AI (U2-Net)", False),
        _check_module("ONNX Runtime", "onnxruntime", "onnxruntime", "Chạy mô hình AI cục bộ", False),
        _check_module("pydub", "pydub", "pydub", "Xử lý âm thanh", True),
        _check_module("SpeechRecognition", "speech_recognition", "SpeechRecognition", "Phiên âm Google Speech", False),
        _check_module("faster-whisper", "faster_whisper", "faster-whisper", "Phiên âm Whisper ngoại tuyến", False),
        _check_module("edge-tts", "edge_tts", "edge-tts", "Giọng đọc Microsoft Edge TTS", False),
        _check_module("qrcode", "qrcode", "qrcode", "Tạo mã QR", True),
        _check_module("sqlparse", "sqlparse", "sqlparse", "Định dạng SQL", True),
        _check_module("PyYAML", "yaml", "pyyaml", "Chuyển đổi YAML", True),
    ]

    ffmpeg = _binary_version("ffmpeg")
    ffprobe = _binary_version("ffprobe")
    checks.insert(0, {
        "id": "ffmpeg", "name": "FFmpeg", "available": bool(ffmpeg), "version": ffmpeg,
        "purpose": "Chuyển đổi, nén, cắt video & âm thanh", "required": True,
        "install_hint": None if ffmpeg else "Cài FFmpeg và thêm vào PATH (winget install Gyan.FFmpeg)",
    })
    checks.insert(1, {
        "id": "ffprobe", "name": "FFprobe", "available": bool(ffprobe), "version": ffprobe,
        "purpose": "Đọc thông tin media", "required": True,
        "install_hint": None if ffprobe else "Đi kèm bộ cài FFmpeg",
    })
    try:
        from services.image_processing import ocr_ops
        langs = [str(x.get("tag") or x.get("name")) if isinstance(x, dict) else str(x) for x in ocr_ops.languages()["languages"] if x]
    except Exception:
        langs = []
    checks.append({
        "id": "windows_ocr", "name": "Windows OCR", "available": bool(langs), "version": ", ".join(langs) or None,
        "purpose": "Đọc chữ trong ảnh và PDF scan. Thêm ngôn ngữ trong Cài đặt Windows > Ngôn ngữ", "required": False,
        "install_hint": None if langs else "Cài gói OCR trong Cài đặt Windows > Thời gian và ngôn ngữ > Ngôn ngữ",
    })
    for app in ("Word", "Excel", "PowerPoint"):
        try:
            from services.office_processing import office_ops
            have = office_ops.office_available(app.lower())
        except Exception:
            have = False
        checks.append({
            "id": f"ms_{app.lower()}", "name": f"Microsoft {app}", "available": have, "version": None,
            "purpose": "Chuyển sang PDF giống bản in. Không có thì dùng bộ dựng trang tích hợp" if app != "PowerPoint" else "Cần cho PowerPoint sang PDF",
            "required": False, "install_hint": None,
        })

    missing_required = [c["name"] for c in checks if c["required"] and not c["available"]]
    return {
        "python_version": sys.version.split()[0],
        "python_executable": sys.executable,
        "platform": platform.platform(),
        "frozen": bool(getattr(sys, "frozen", False)),
        "checks": checks,
        "healthy": not missing_required,
        "missing_required": missing_required,
    }
