"""Helpers shared by the processing modules."""
import os
from typing import Any, Dict, List, Optional


def need_file(path: str, label: str = "Tệp") -> str:
    if not path or not os.path.isfile(path):
        raise FileNotFoundError(f"{label} không tồn tại: {path}")
    return path


def ensure_parent(path: str) -> str:
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    return path


def result(output_path: str, inputs: Optional[List[str]] = None, **extra: Any) -> Dict[str, Any]:
    """Uniform result record understood by the renderer (sizes, history, preview)."""
    if not os.path.isfile(output_path):
        raise RuntimeError("Không tạo được tệp kết quả.")
    res: Dict[str, Any] = {"output_path": output_path, "output_size": os.path.getsize(output_path)}
    if inputs:
        res["input_size"] = sum(os.path.getsize(p) for p in inputs if os.path.isfile(p))
    res.update(extra)
    return res


def results(output_files: List[str], inputs: Optional[List[str]] = None, **extra: Any) -> Dict[str, Any]:
    if not output_files:
        raise RuntimeError("Không có tệp kết quả nào được tạo.")
    res: Dict[str, Any] = {
        "output_files": output_files,
        "output_size": sum(os.path.getsize(p) for p in output_files if os.path.isfile(p)),
    }
    if inputs:
        res["input_size"] = sum(os.path.getsize(p) for p in inputs if os.path.isfile(p))
    res.update(extra)
    return res


def unique_path(path: str) -> str:
    if not os.path.exists(path):
        return path
    base, ext = os.path.splitext(path)
    n = 1
    while os.path.exists(f"{base} ({n}){ext}"):
        n += 1
    return f"{base} ({n}){ext}"


def safe_name(text: str, fallback: str = "file") -> str:
    """Make a string usable as a Windows file name."""
    cleaned = "".join("_" if (c in '<>:"/\\|?*' or ord(c) < 32) else c for c in str(text)).strip(" .")
    if cleaned.split(".")[0].upper() in {"CON", "PRN", "AUX", "NUL", *(f"COM{i}" for i in range(1, 10)), *(f"LPT{i}" for i in range(1, 10))}:
        cleaned = f"_{cleaned}"
    return cleaned[:120] or fallback


def parse_pages(spec: Optional[str], total: int) -> List[int]:
    """'1-3, 5' -> [1, 2, 3, 5] (1-based). Empty means every page."""
    if not spec or not str(spec).strip():
        return list(range(1, total + 1))
    pages: List[int] = []
    for part in str(spec).replace(";", ",").split(","):
        part = part.strip()
        if not part:
            continue
        try:
            if "-" in part:
                a, b = part.split("-", 1)
                start = int(a) if a.strip() else 1
                end = int(b) if b.strip() else total
            else:
                start = end = int(part)
        except ValueError:
            raise ValueError(f"Dải trang không hợp lệ: '{part}'. Ví dụ đúng: 1-3, 5")
        for n in range(max(1, start), min(total, end) + 1):
            if n not in pages:
                pages.append(n)
    if not pages:
        raise ValueError(f"Dải trang nằm ngoài tài liệu ({total} trang).")
    return pages


_rembg_session = None


def load_rembg():
    """Return a background remover (U2-Net) that does not need numba, which the packaged app excludes.

    rembg imports pymatting at module level, but only calls it when alpha_matting=True,
    which this app never uses, so placeholders are enough.
    """
    import sys
    import types

    def unavailable(*_args, **_kwargs):
        raise RuntimeError("Alpha matting is not included in this build.")

    if "rembg" not in sys.modules:
        for name, attr in (
            ("pymatting", None), ("pymatting.alpha", None), ("pymatting.foreground", None), ("pymatting.util", None),
            ("pymatting.alpha.estimate_alpha_cf", "estimate_alpha_cf"),
            ("pymatting.foreground.estimate_foreground_ml", "estimate_foreground_ml"),
            ("pymatting.util.util", "stack_images"),
        ):
            module = types.ModuleType(name)
            module.__path__ = []
            if attr:
                setattr(module, attr, unavailable)
            sys.modules.setdefault(name, module)
    try:
        from rembg import new_session, remove
    except ImportError as e:
        raise RuntimeError(f"Không nạp được thư viện tách nền (rembg): {e}")

    def cut_out(data):
        # Name the model: the default of newer rembg versions is a different, much larger one
        global _rembg_session
        if _rembg_session is None:
            _rembg_session = new_session("u2net")
        return remove(data, session=_rembg_session)

    return cut_out
