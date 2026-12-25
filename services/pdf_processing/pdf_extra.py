"""Extra PDF tools: n-up, stamp, crop, redact, images, metadata."""
import os
from typing import Any, Dict, List, Optional

import fitz

from services.common import ensure_parent, need_file, parse_pages, result, results


def _open(path: str):
    need_file(path)
    doc = fitz.open(path)
    if doc.needs_pass:
        doc.close()
        raise ValueError("PDF có mật khẩu. Hãy gỡ mật khẩu trước.")
    return doc


def _save(doc, out: str) -> None:
    ensure_parent(out)
    doc.save(out, garbage=3, deflate=True)


def n_up(input_path: str, output_path: str, per_sheet: int = 2, border: bool = True, gap: float = 10, progress=None) -> Dict[str, Any]:
    """Print 2/4/6/9 pages on one A4 sheet."""
    layouts = {2: (2, 1), 4: (2, 2), 6: (3, 2), 9: (3, 3)}
    if per_sheet not in layouts:
        raise ValueError("Số trang mỗi tờ phải là 2, 4, 6 hoặc 9.")
    src = _open(input_path)
    out = fitz.open()
    try:
        first = src[0].rect
        portrait = first.height >= first.width
        cols, rows = layouts[per_sheet]
        # 2-up and 6-up of portrait pages read best on a landscape sheet
        land = (cols > rows) == portrait if cols != rows else not portrait
        if not land and cols != rows:
            cols, rows = rows, cols
        w, h = (842, 595) if land else (595, 842)
        m = 18
        cw, ch = (w - 2 * m - gap * (cols - 1)) / cols, (h - 2 * m - gap * (rows - 1)) / rows
        sheet = None
        for i in range(len(src)):
            if i % per_sheet == 0:
                sheet = out.new_page(width=w, height=h)
            k = i % per_sheet
            x, y = m + (k % cols) * (cw + gap), m + (k // cols) * (ch + gap)
            cell = fitz.Rect(x, y, x + cw, y + ch)
            r = src[i].rect
            s = min(cw / r.width, ch / r.height)
            dw, dh = r.width * s, r.height * s
            dest = fitz.Rect(x + (cw - dw) / 2, y + (ch - dh) / 2, x + (cw + dw) / 2, y + (ch + dh) / 2)
            try:
                sheet.show_pdf_page(dest, src, i)
            except ValueError:
                pass  # empty source page: leave the slot blank
            if border:
                sheet.draw_rect(dest, color=(0.72, 0.72, 0.72), width=0.5)
            del cell
        _save(out, output_path)
        return result(output_path, [input_path], page_count=len(out), message=f"{len(src)} trang được xếp vào {len(out)} tờ.")
    finally:
        out.close()
        src.close()


def stamp_image(input_path: str, output_path: str, image_path: str, position: str = "bottom-right", width_percent: float = 25,
                opacity: float = 1.0, margin: float = 36, pages: Optional[str] = None, remove_white: bool = False, progress=None) -> Dict[str, Any]:
    """Place a signature, stamp or logo on pages."""
    import io
    from PIL import Image
    need_file(image_path, "Ảnh chữ ký")
    doc = _open(input_path)
    try:
        with Image.open(image_path) as im:
            im = im.convert("RGBA")
            im.thumbnail((1600, 1600))
            if remove_white:
                import numpy as np
                a = np.asarray(im).copy()
                light = a[..., :3].min(axis=2).astype(int)
                a[..., 3] = (a[..., 3] * np.clip((250 - light) / 60.0, 0, 1)).astype("uint8")
                im = Image.fromarray(a, "RGBA")
            if opacity < 1:
                im.putalpha(im.getchannel("A").point(lambda v: int(v * max(0.05, opacity))))
            buf = io.BytesIO()
            im.save(buf, "PNG")
            ratio = im.height / im.width
        xref = 0
        wanted = parse_pages(pages, len(doc))
        for n in wanted:
            page = doc[n - 1]
            r = page.rect
            w = r.width * max(3, min(100, width_percent)) / 100
            h = w * ratio
            if h > r.height * 0.95:
                h = r.height * 0.95
                w = h / ratio
            vert, _, hor = position.partition("-")
            x = {"left": margin, "right": r.width - margin - w}.get(hor, (r.width - w) / 2)
            y = {"top": margin, "bottom": r.height - margin - h}.get(vert, (r.height - h) / 2)
            box = fitz.Rect(x, y, x + w, y + h) * page.derotation_matrix
            box.normalize()
            kw = {"xref": xref} if xref else {"stream": buf.getvalue()}
            xref = page.insert_image(box, rotate=page.rotation, overlay=True, **kw) or xref
        _save(doc, output_path)
        return result(output_path, [input_path], page_count=len(wanted))
    finally:
        doc.close()


def crop_pages(input_path: str, output_path: str, mode: str = "auto", margin_mm: float = 5, pages: Optional[str] = None, progress=None) -> Dict[str, Any]:
    """auto: trim white margins and keep `margin_mm`; fixed: cut `margin_mm` from every edge."""
    doc = _open(input_path)
    pt = max(0.0, float(margin_mm)) * 72 / 25.4
    done = 0
    try:
        for n in parse_pages(pages, len(doc)):
            page = doc[n - 1]
            rot = page.rotation
            page.set_rotation(0)
            r = page.rect
            if mode == "fixed":
                box = fitz.Rect(r.x0 + pt, r.y0 + pt, r.x1 - pt, r.y1 - pt)
            else:
                import numpy as np
                pix = page.get_pixmap(dpi=50, colorspace=fitz.csGRAY, alpha=False)
                a = np.frombuffer(pix.samples, dtype="uint8").reshape(pix.height, pix.stride)[:, : pix.width]
                ys, xs = np.where(a < 245)
                if not len(xs):
                    page.set_rotation(rot)
                    continue
                k = 72 / 50
                box = fitz.Rect(xs.min() * k - pt, ys.min() * k - pt, (xs.max() + 1) * k + pt, (ys.max() + 1) * k + pt) & r
            if box.width < 20 or box.height < 20:
                raise ValueError("Lề cắt quá lớn so với khổ trang.")
            off = page.cropbox.tl
            page.set_cropbox(fitz.Rect(box.x0 + off.x, box.y0 + off.y, box.x1 + off.x, box.y1 + off.y) & page.mediabox)
            page.set_rotation(rot)
            done += 1
        _save(doc, output_path)
        return result(output_path, [input_path], page_count=done, message=f"Đã cắt lề {done} trang.")
    finally:
        doc.close()


def _flatten_page(source: str, doc, index: int, boxes, fill, dpi: int = 220) -> None:
    from PIL import Image, ImageDraw
    import io
    k = dpi / 72
    with fitz.open(source) as original:
        page = original[index]
        size = page.rect
        m = page.rotation_matrix
        pix = page.get_pixmap(dpi=dpi, alpha=False)
    im = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    d = ImageDraw.Draw(im)
    for b in boxes:
        r = b * m
        r.normalize()
        d.rectangle((r.x0 * k, r.y0 * k, r.x1 * k, r.y1 * k), fill=tuple(int(c * 255) for c in fill))
    buf = io.BytesIO()
    im.save(buf, "PNG", optimize=True)
    doc.delete_page(index)
    new = doc.new_page(pno=index if index < len(doc) else -1, width=size.width, height=size.height)
    new.insert_image(new.rect, stream=buf.getvalue())


def redact_text(input_path: str, output_path: str, terms: str, color: str = "#000000", progress=None) -> Dict[str, Any]:
    """Permanently remove text (one term per line) and cover it."""
    words = [w.strip() for w in str(terms or "").splitlines() if w.strip()]
    if not words:
        raise ValueError("Hãy nhập ít nhất một từ hoặc cụm từ cần che.")
    from services.pdf_processing.pdf_ops import _hex_to_rgb01
    doc = _open(input_path)
    fill = _hex_to_rgb01(color)
    hits = 0
    flattened = 0
    try:
        for i in range(len(doc)):
            page = doc[i]
            if progress:
                progress(int(i * 95 / len(doc)), f"Trang {i + 1}/{len(doc)}")
            boxes = [q.rect for w in words for q in page.search_for(w, quads=True)]
            if not boxes:
                continue
            hits += len(boxes)
            keep = [(w[4], w[0], w[1]) for w in page.get_text("words") if not any(fitz.Rect(w[:4]).intersects(b + (-6, 0, 6, 0)) for b in boxes)]
            for b in boxes:
                page.add_redact_annot(b, fill=fill)
            page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_PIXELS)
            now = {}
            for w in page.get_text("words"):
                now.setdefault(w[4], []).append((w[0], w[1]))
            moved = any(not any(abs(x - a) < 1 and abs(y - c) < 1 for a, c in now.get(t, [])) for t, x, y in keep)
            if moved:
                # MuPDF can shift the rest of a line when it is stored as one string.
                # Keep the exact look instead: replace the page with a covered picture of it.
                _flatten_page(input_path, doc, i, boxes, fill)
                flattened += 1
        if not hits:
            raise ValueError("Không tìm thấy nội dung cần che. Với PDF quét, hãy chạy OCR trước.")
        # The same text often survives in the document properties
        meta = dict(doc.metadata or {})
        for k, v in meta.items():
            if isinstance(v, str):
                for w in words:
                    low = v.lower().find(w.lower())
                    if low >= 0:
                        v = ""
                        break
                meta[k] = v
        doc.set_metadata(meta)
        _save(doc, output_path)
        return result(output_path, [input_path], replacements=hits, message=f"Đã xóa vĩnh viễn {hits} vị trí." + (f" {flattened} trang được chuyển thành ảnh để giữ nguyên bố cục." if flattened else ""))
    finally:
        doc.close()


def extract_images(input_path: str, output_dir: str, min_size: int = 64, progress=None) -> Dict[str, Any]:
    doc = _open(input_path)
    os.makedirs(output_dir, exist_ok=True)
    stem = os.path.splitext(os.path.basename(input_path))[0]
    files: List[str] = []
    seen = set()
    try:
        for i in range(len(doc)):
            if progress:
                progress(int(i * 95 / len(doc)), f"Trang {i + 1}/{len(doc)}")
            for img in doc.get_page_images(i, full=True):
                xref, smask = img[0], img[1]
                if xref in seen:
                    continue
                seen.add(xref)
                if min(img[2], img[3]) < min_size:
                    continue
                n = len(files) + 1
                if smask:
                    pix = fitz.Pixmap(doc, xref)
                    if pix.colorspace and pix.colorspace.n > 3:
                        pix = fitz.Pixmap(fitz.csRGB, pix)
                    if pix.alpha:
                        pix = fitz.Pixmap(pix, 0)
                    try:
                        pix = fitz.Pixmap(pix, fitz.Pixmap(doc, smask))
                    except Exception:
                        pass
                    out = os.path.join(output_dir, f"{stem}_p{i + 1}_{n:03d}.png")
                    pix.save(out)
                else:
                    d = doc.extract_image(xref)
                    out = os.path.join(output_dir, f"{stem}_p{i + 1}_{n:03d}.{d['ext']}")
                    with open(out, "wb") as f:
                        f.write(d["image"])
                files.append(out)
    finally:
        doc.close()
    if not files:
        raise ValueError("PDF này không chứa ảnh nhúng đủ lớn.")
    return results(files, [input_path], message=f"Đã trích xuất {len(files)} ảnh.")


def edit_metadata(input_path: str, output_path: str, title: str = "", author: str = "", subject: str = "", keywords: str = "", strip: bool = False, progress=None) -> Dict[str, Any]:
    doc = _open(input_path)
    try:
        if strip:
            doc.set_metadata({})
            doc.del_xml_metadata()
        else:
            meta = dict(doc.metadata or {})
            for k, v in (("title", title), ("author", author), ("subject", subject), ("keywords", keywords)):
                if v.strip():
                    meta[k] = v.strip()
            doc.set_metadata({k: v for k, v in meta.items() if k not in ("format", "encryption")})
        _save(doc, output_path)
        return result(output_path, [input_path], page_count=len(doc), message="Đã xóa toàn bộ thông tin tài liệu." if strip else "Đã cập nhật thông tin tài liệu.")
    finally:
        doc.close()


def images_to_pages(image_paths: List[str], output_path: str, page_size: str = "a4", margin_mm: float = 10, progress=None) -> Dict[str, Any]:
    """One picture per fixed-size page, rotated to portrait/landscape automatically."""
    import io
    from PIL import Image, ImageOps
    sizes = {"a4": (595, 842), "a5": (420, 595), "letter": (612, 792)}
    if not image_paths:
        raise ValueError("Hãy chọn ít nhất một ảnh.")
    pw, ph = sizes.get(page_size, sizes["a4"])
    m = max(0.0, margin_mm) * 72 / 25.4
    doc = fitz.open()
    try:
        for i, p in enumerate(image_paths):
            if progress:
                progress(int(i * 95 / len(image_paths)), f"Ảnh {i + 1}/{len(image_paths)}")
            need_file(p)
            with Image.open(p) as im:
                im = ImageOps.exif_transpose(im)
                wide = im.width > im.height
                buf = io.BytesIO()
                if im.mode in ("RGBA", "LA", "P", "PA"):
                    im.convert("RGBA").save(buf, "PNG")
                else:
                    im.convert("RGB").save(buf, "JPEG", quality=92)
            w, h = (ph, pw) if wide else (pw, ph)
            page = doc.new_page(width=w, height=h)
            page.insert_image(fitz.Rect(m, m, w - m, h - m), stream=buf.getvalue(), keep_proportion=True)
        _save(doc, output_path)
        return result(output_path, image_paths, page_count=len(doc))
    finally:
        doc.close()
