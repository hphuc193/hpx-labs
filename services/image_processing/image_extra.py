"""Extra image tools: collage, stitch, grid split, icon pack, screenshot frame, target size, GIF, ID photo, QR reader."""
import io
import json
import os
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image, ImageDraw, ImageFilter, ImageOps

from services.common import ensure_parent, need_file, result, results


def _load(path: str) -> Image.Image:
    need_file(path, "Ảnh")
    with Image.open(path) as im:
        im = ImageOps.exif_transpose(im)
        return im.convert("RGBA") if im.mode in ("RGBA", "LA", "P", "PA") else im.convert("RGB")


def _rgb(color: Optional[str], default=(255, 255, 255)) -> Tuple[int, int, int]:
    c = (color or "").lstrip("#")
    if len(c) == 3:
        c = "".join(x * 2 for x in c)
    try:
        return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16))
    except ValueError:
        return default


def _save(im: Image.Image, path: str, quality: int = 92, bg=(255, 255, 255), **kw) -> None:
    ensure_parent(path)
    ext = os.path.splitext(path)[1].lower()
    if ext in (".jpg", ".jpeg", ".bmp") and im.mode == "RGBA":
        flat = Image.new("RGB", im.size, bg)
        flat.paste(im, mask=im.getchannel("A"))
        im = flat
    if ext in (".jpg", ".jpeg"):
        im.convert("RGB").save(path, "JPEG", quality=quality, subsampling=0 if quality > 90 else 2, optimize=True, **kw)
    elif ext == ".webp":
        im.save(path, "WEBP", quality=quality, method=4)
    elif ext == ".png":
        im.save(path, "PNG", optimize=True, **kw)
    else:
        im.save(path)


def _rounded_mask(size, radius: int) -> Image.Image:
    # Draw at 4x and shrink for smooth corners
    s = 4 if max(size) < 3000 else 2
    m = Image.new("L", (size[0] * s, size[1] * s), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size[0] * s - 1, size[1] * s - 1), radius * s, fill=255)
    return m.resize(size, Image.Resampling.LANCZOS)


def collage(input_paths: List[str], output_path: str, columns: int = 0, gap: int = 16, radius: int = 0, bg_color: str = "#FFFFFF",
            width: int = 2000, cell_ratio: str = "1:1", progress=None) -> Dict[str, Any]:
    if len(input_paths) < 2:
        raise ValueError("Cần ít nhất 2 ảnh để ghép.")
    n = len(input_paths)
    cols = int(columns) or max(1, round(n ** 0.5 + 0.2))
    cols = min(cols, n)
    rows = -(-n // cols)
    width = max(200, min(10000, int(width)))
    cw = (width - gap * (cols + 1)) // cols
    if cw < 20:
        raise ValueError("Khoảng cách quá lớn so với chiều rộng ảnh ghép.")
    rw, rh = (float(x) for x in cell_ratio.split(":"))
    ch = max(20, round(cw * rh / rw))
    canvas = Image.new("RGB", (width, gap + rows * (ch + gap)), _rgb(bg_color))
    for i, p in enumerate(input_paths):
        if progress:
            progress(int(i * 90 / n), f"Ảnh {i + 1}/{n}")
        r, c = divmod(i, cols)
        # Stretch the last row so there is no empty hole
        last = n - r * cols
        w = cw if last >= cols else (width - gap * (last + 1)) // last
        x = gap + c * (w + gap)
        tile = ImageOps.fit(_load(p), (w, ch), Image.Resampling.LANCZOS)
        mask = _rounded_mask((w, ch), min(radius, w // 2, ch // 2)) if radius else None
        if tile.mode == "RGBA":
            a = tile.getchannel("A")
            if mask is not None:
                from PIL import ImageChops
                a = ImageChops.multiply(a, mask)
            mask = a
        canvas.paste(tile.convert("RGB"), (x, gap + r * (ch + gap)), mask)
    _save(canvas, output_path)
    return result(output_path, input_paths, width=canvas.width, height=canvas.height)


def stitch(input_paths: List[str], output_path: str, direction: str = "vertical", gap: int = 0, bg_color: str = "#FFFFFF", progress=None) -> Dict[str, Any]:
    if len(input_paths) < 2:
        raise ValueError("Cần ít nhất 2 ảnh để nối.")
    imgs = [_load(p) for p in input_paths]
    vert = direction == "vertical"
    base = min(max(i.width if vert else i.height for i in imgs), 4000)
    scaled = []
    for im in imgs:
        k = base / (im.width if vert else im.height)
        scaled.append(im if abs(k - 1) < 1e-3 else im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.Resampling.LANCZOS))
    total = sum(i.height if vert else i.width for i in scaled) + gap * (len(scaled) - 1)
    limit = 65000 if output_path.lower().endswith((".jpg", ".jpeg")) else 16000 if output_path.lower().endswith(".webp") else 200000
    if total > limit:
        raise ValueError(f"Ảnh nối dài {total}px, vượt giới hạn {limit}px của định dạng này. Hãy chọn PNG hoặc bớt ảnh.")
    canvas = Image.new("RGB", (base, total) if vert else (total, base), _rgb(bg_color))
    at = 0
    for im in scaled:
        canvas.paste(im.convert("RGB"), (0, at) if vert else (at, 0), im.getchannel("A") if im.mode == "RGBA" else None)
        at += (im.height if vert else im.width) + gap
    _save(canvas, output_path)
    return result(output_path, input_paths, width=canvas.width, height=canvas.height)


def split_grid(input_path: str, output_dir: str, rows: int = 3, columns: int = 3, square: bool = False, progress=None) -> Dict[str, Any]:
    im = _load(input_path)
    rows, columns = max(1, min(20, int(rows))), max(1, min(20, int(columns)))
    if rows * columns < 2:
        raise ValueError("Cần ít nhất 2 ô.")
    if square:
        side = min(im.width // columns, im.height // rows)
        im = ImageOps.fit(im, (side * columns, side * rows), Image.Resampling.LANCZOS)
    os.makedirs(output_dir, exist_ok=True)
    stem, ext = os.path.splitext(os.path.basename(input_path))
    ext = ext.lower() if ext.lower() in (".jpg", ".jpeg", ".png", ".webp") else ".png"
    files = []
    for r in range(rows):
        for c in range(columns):
            box = (im.width * c // columns, im.height * r // rows, im.width * (c + 1) // columns, im.height * (r + 1) // rows)
            out = os.path.join(output_dir, f"{stem}_{r * columns + c + 1:02d}{ext}")
            _save(im.crop(box), out)
            files.append(out)
    return results(files, [input_path], message=f"Đã cắt thành {len(files)} ảnh.")


def icon_pack(input_path: str, output_dir: str, app_name: str = "App", bg_color: str = "", progress=None) -> Dict[str, Any]:
    """favicon.ico, PNG icons and a web manifest from one image."""
    im = _load(input_path).convert("RGBA")
    side = max(im.size)
    sq = Image.new("RGBA", (side, side), (*_rgb(bg_color), 255) if bg_color else (0, 0, 0, 0))
    sq.alpha_composite(im, ((side - im.width) // 2, (side - im.height) // 2))
    os.makedirs(output_dir, exist_ok=True)
    files = []

    def out(name: str) -> str:
        files.append(os.path.join(output_dir, name))
        return files[-1]

    names = {16: "favicon-16x16.png", 32: "favicon-32x32.png", 48: "favicon-48x48.png", 180: "apple-touch-icon.png",
             192: "android-chrome-192x192.png", 256: "icon-256x256.png", 512: "android-chrome-512x512.png"}
    big = sq.resize((512, 512), Image.Resampling.LANCZOS)
    big_path = out(names[512])
    big.save(big_path)
    for size, name in names.items():
        if size == 512:
            continue
        ic = sq.resize((size, size), Image.Resampling.LANCZOS)
        if size == 180:  # iOS paints transparency black
            flat = Image.new("RGB", ic.size, _rgb(bg_color) if bg_color else (255, 255, 255))
            flat.paste(ic, mask=ic.getchannel("A"))
            ic = flat
        ic.save(out(name))
    sq.resize((256, 256), Image.Resampling.LANCZOS).save(out("favicon.ico"), sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
    with open(out("site.webmanifest"), "w", encoding="utf-8") as f:
        json.dump({"name": app_name, "short_name": app_name, "display": "standalone",
                   "icons": [{"src": f"/{names[s]}", "sizes": f"{s}x{s}", "type": "image/png"} for s in (192, 512)]}, f, ensure_ascii=False, indent=2)
    with open(out("head-snippet.html"), "w", encoding="utf-8") as f:
        f.write('<link rel="icon" href="/favicon.ico" sizes="any">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n'
                '<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">\n')
    return results(files, [input_path], message=f"Đã tạo {len(files)} tệp biểu tượng.")


def beautify(input_path: str, output_path: str, padding: int = 8, radius: int = 14, shadow: int = 60, bg_color: str = "#E8E6E1", ratio: str = "auto", progress=None) -> Dict[str, Any]:
    """Put a screenshot on a coloured backdrop with rounded corners and a soft shadow."""
    im = _load(input_path)
    w, h = im.size
    pad = round(max(w, h) * max(0, min(40, padding)) / 100)
    cw, ch = w + 2 * pad, h + 2 * pad
    if ratio != "auto":
        a, b = (float(x) for x in ratio.split(":"))
        if cw / ch < a / b:
            cw = round(ch * a / b)
        else:
            ch = round(cw * b / a)
    canvas = Image.new("RGB", (cw, ch), _rgb(bg_color))
    x, y = (cw - w) // 2, (ch - h) // 2
    r = round(min(w, h) * max(0, min(50, radius)) / 200)
    mask = _rounded_mask((w, h), r) if r else Image.new("L", (w, h), 255)
    if shadow > 0 and pad > 2:
        blur = max(2, pad // 4)
        layer = Image.new("L", (cw, ch), 0)
        layer.paste(mask.point(lambda v: int(v * min(100, shadow) / 140)), (x, y + max(1, pad // 8)))
        layer = layer.filter(ImageFilter.GaussianBlur(blur))
        canvas.paste((0, 0, 0), (0, 0), layer)
    if im.mode == "RGBA":
        from PIL import ImageChops
        mask = ImageChops.multiply(mask, im.getchannel("A"))
    canvas.paste(im.convert("RGB"), (x, y), mask)
    _save(canvas, output_path)
    return result(output_path, [input_path], width=cw, height=ch)


def compress_to_size(input_path: str, output_path: str, target_kb: int = 200, progress=None) -> Dict[str, Any]:
    """Find the best quality (then resolution) that fits under target_kb."""
    target = max(5, int(target_kb)) * 1024
    im = _load(input_path)
    ext = os.path.splitext(output_path)[1].lower()
    fmt = "WEBP" if ext == ".webp" else "JPEG"
    if fmt == "JPEG" and im.mode == "RGBA":
        flat = Image.new("RGB", im.size, (255, 255, 255))
        flat.paste(im, mask=im.getchannel("A"))
        im = flat

    def encode(img: Image.Image, q: int) -> bytes:
        buf = io.BytesIO()
        img.save(buf, fmt, quality=q, **({"method": 4} if fmt == "WEBP" else {"optimize": True}))
        return buf.getvalue()

    scale = 1.0
    best = None
    quality = 0
    while best is None and scale > 0.05:
        img = im if scale == 1 else im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.Resampling.LANCZOS)
        lo, hi = 35 if scale > 0.3 else 10, 95
        while lo <= hi:
            q = (lo + hi) // 2
            data = encode(img, q)
            if len(data) <= target:
                best, quality, lo = data, q, q + 1
                dims = img.size
            else:
                hi = q - 1
        if best is None:
            scale *= 0.85
    if best is None:
        raise ValueError(f"Không thể nén ảnh này xuống {target_kb} KB.")
    ensure_parent(output_path)
    with open(output_path, "wb") as f:
        f.write(best)
    return result(output_path, [input_path], width=dims[0], height=dims[1], quality=quality,
                  message=f"{len(best) / 1024:.0f} KB, chất lượng {quality}%, {dims[0]}x{dims[1]} px.")


def images_to_gif(input_paths: List[str], output_path: str, duration_ms: int = 600, width: int = 640, loop: bool = True, progress=None) -> Dict[str, Any]:
    if len(input_paths) < 2:
        raise ValueError("Cần ít nhất 2 ảnh để tạo GIF.")
    first = _load(input_paths[0])
    w = max(16, min(1920, int(width)))
    size = (w, max(1, round(first.height * w / first.width)))
    frames = []
    for p in input_paths:
        im = ImageOps.pad(_load(p).convert("RGBA"), size, Image.Resampling.LANCZOS, color=(255, 255, 255, 255))
        flat = Image.new("RGB", size, (255, 255, 255))
        flat.paste(im, mask=im.getchannel("A"))
        frames.append(flat.quantize(256, dither=Image.Dither.FLOYDSTEINBERG))
    ensure_parent(output_path)
    kw = {"loop": 0} if loop else {}
    frames[0].save(output_path, save_all=True, append_images=frames[1:], duration=max(20, int(duration_ms)), optimize=False, **kw)
    return result(output_path, input_paths, width=size[0], height=size[1])


_ID_SIZES = {"3x4": (30, 40), "4x6": (40, 60), "2x3": (20, 30), "3.5x4.5": (35, 45), "5x5": (50.8, 50.8)}


def id_photo(input_path: str, output_path: str, size: str = "3x4", background: str = "keep", sheet: str = "none", offset_y: float = 35,
             zoom: float = 100, dpi: int = 300, progress=None) -> Dict[str, Any]:
    """Crop to a standard ID photo size, optionally replace the backdrop and lay out a print sheet."""
    if size not in _ID_SIZES:
        raise ValueError("Khổ ảnh không hỗ trợ.")
    im = _load(input_path)
    if background != "keep":
        if progress:
            progress(20, "Đang tách nền...")
        try:
            from rembg import remove
        except ImportError:
            raise RuntimeError("Thư viện rembg chưa được cài đặt.")
        im.thumbnail((2400, 2400))
        cut = remove(im.convert("RGB")).convert("RGBA")
        flat = Image.new("RGB", cut.size, _rgb(background))
        flat.paste(cut, mask=cut.getchannel("A"))
        im = flat
    mm = dpi / 25.4
    tw, th = (round(v * mm) for v in _ID_SIZES[size])
    ratio = tw / th
    cw, ch = (im.width, im.width / ratio) if im.width / im.height < ratio else (im.height * ratio, im.height)
    k = 100 / max(100, min(400, zoom))
    cw, ch = cw * k, ch * k
    x = (im.width - cw) / 2
    y = (im.height - ch) * max(0, min(100, offset_y)) / 100
    photo = im.convert("RGB").resize((tw, th), Image.Resampling.LANCZOS, box=(x, y, x + cw, y + ch))
    msg = f"Ảnh {size} cm, {tw}x{th} px ở {dpi} DPI."
    if sheet != "none":
        sw, sh = (round(v * mm) for v in ({"10x15": (152, 102), "a4": (210, 297)}[sheet]))
        gap = round(2 * mm)
        margin = round(4 * mm)
        cols, rows = (sw - 2 * margin + gap) // (tw + gap), (sh - 2 * margin + gap) // (th + gap)
        if cols < 1 or rows < 1:
            raise ValueError("Khổ giấy nhỏ hơn ảnh.")
        page = Image.new("RGB", (sw, sh), (255, 255, 255))
        d = ImageDraw.Draw(page)
        ox = (sw - (cols * (tw + gap) - gap)) // 2
        oy = (sh - (rows * (th + gap) - gap)) // 2
        for r in range(rows):
            for c in range(cols):
                px, py = ox + c * (tw + gap), oy + r * (th + gap)
                page.paste(photo, (px, py))
                d.rectangle((px - 1, py - 1, px + tw, py + th), outline=(200, 200, 200))
        photo = page
        msg = f"{cols * rows} ảnh {size} cm trên giấy {sheet.upper()}, in ở 100% ({dpi} DPI)."
    _save(photo, output_path, quality=95, dpi=(dpi, dpi))
    return result(output_path, [input_path], width=photo.width, height=photo.height, message=msg)


def read_qr(input_path: str) -> Dict[str, Any]:
    import cv2
    import numpy as np
    im = np.asarray(_load(input_path).convert("RGB"))[:, :, ::-1].copy()
    det = cv2.QRCodeDetector()
    codes: List[str] = []
    for scale in (1.0, 2.0, 0.5):
        img = im if scale == 1 else cv2.resize(im, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC)
        if min(img.shape[:2]) < 30 or max(img.shape[:2]) > 8000:
            continue
        ok, texts, _, _ = det.detectAndDecodeMulti(img)
        codes = [t for t in (texts if ok else []) if t]
        if not codes:
            t, _, _ = det.detectAndDecode(img)
            codes = [t] if t else []
        if codes:
            break
    if not codes:
        raise ValueError("Không đọc được mã QR nào trong ảnh.")
    return {"text": "\n".join(codes), "count": len(codes)}
