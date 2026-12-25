import os
from typing import Dict, Any, List, Optional
import pypdf
import fitz # PyMuPDF

def get_pdf_info(input_path: str) -> Dict[str, Any]:
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Tệp không tồn tại: {input_path}")
    
    doc = fitz.open(input_path)
    page_count = len(doc)
    metadata = doc.metadata or {}
    is_encrypted = doc.is_encrypted
    doc.close()
    
    return {
        "path": input_path,
        "filename": os.path.basename(input_path),
        "size_bytes": os.path.getsize(input_path),
        "page_count": page_count,
        "is_encrypted": is_encrypted,
        "title": metadata.get("title", ""),
        "author": metadata.get("author", ""),
        "creator": metadata.get("creator", ""),
        "producer": metadata.get("producer", "")
    }

def merge_pdfs(file_list: List[str], output_path: str, bookmarks: bool = False) -> Dict[str, Any]:
    if not file_list:
        raise ValueError("Danh sách tệp rỗng.")
    
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    writer = pypdf.PdfWriter()
    
    for file_path in file_list:
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"Tệp không tồn tại: {file_path}")
        reader = pypdf.PdfReader(file_path)
        if reader.is_encrypted and not reader.decrypt(""):
            raise ValueError(f"PDF có mật khẩu: {os.path.basename(file_path)}. Hãy gỡ mật khẩu trước khi ghép.")
        title = os.path.splitext(os.path.basename(file_path))[0]
        # append() keeps the documents' own bookmarks and links
        writer.append(reader, outline_item=title if bookmarks else None, import_outline=True)
            
    with open(output_path, "wb") as f_out:
        writer.write(f_out)
        
    return {
        "output_path": output_path,
        "page_count": len(writer.pages),
        "size_bytes": os.path.getsize(output_path)
    }

def split_pdf(input_path: str, output_dir: str, page_range_str: Optional[str] = None) -> List[str]:
    """
    Tách PDF. Nếu không chỉ định page_range_str, tách mỗi trang thành một tệp riêng.
    Nếu chỉ định '1-3, 5, 7-10', xuất các dải trang tương ứng.
    """
    os.makedirs(output_dir, exist_ok=True)
    reader = pypdf.PdfReader(input_path)
    total_pages = len(reader.pages)
    base_name = os.path.splitext(os.path.basename(input_path))[0]
    output_files = []
    
    if not page_range_str or page_range_str.strip() == "":
        # Tách từng trang
        for idx, page in enumerate(reader.pages):
            writer = pypdf.PdfWriter()
            writer.add_page(page)
            out_file = os.path.join(output_dir, f"{base_name}_page_{idx + 1}.pdf")
            with open(out_file, "wb") as f:
                writer.write(f)
            output_files.append(out_file)
    else:
        # Tách theo range ví dụ "1-3, 5, 7-9"
        ranges = [r.strip() for r in page_range_str.split(",") if r.strip()]
        for r_idx, r in enumerate(ranges):
            writer = pypdf.PdfWriter()
            if "-" in r:
                start_str, end_str = r.split("-", 1)
                start = max(1, int(start_str.strip()))
                end = min(total_pages, int(end_str.strip()))
            else:
                start = end = int(r.strip())
                
            for page_num in range(start, end + 1):
                if 1 <= page_num <= total_pages:
                    writer.add_page(reader.pages[page_num - 1])
                    
            if len(writer.pages) > 0:
                out_file = os.path.join(output_dir, f"{base_name}_part_{r_idx + 1}_{r.replace(' ', '')}.pdf")
                with open(out_file, "wb") as f:
                    writer.write(f)
                output_files.append(out_file)
                
    return output_files

def rotate_and_organize_pdf(
    input_path: str,
    output_path: str,
    page_actions: List[Dict[str, Any]], # e.g. [{"page": 1, "rotate": 90, "delete": False}]
    page_order: Optional[List[int]] = None # 1-based page numbers in the desired output order
) -> Dict[str, Any]:
    """
    Sắp xếp lại, xoay và xóa trang PDF.
    - page_actions: thao tác theo số trang gốc (1-based).
    - page_order: thứ tự trang gốc mong muốn ở đầu ra. Trang không có trong danh sách sẽ bị loại bỏ.
    """
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    reader = pypdf.PdfReader(input_path)
    writer = pypdf.PdfWriter()
    total = len(reader.pages)

    actions_by_page = {int(a["page"]): a for a in page_actions if "page" in a}
    order = [int(p) for p in page_order] if page_order else list(range(1, total + 1))

    for page_num in order:
        if page_num < 1 or page_num > total:
            raise ValueError(f"Số trang không hợp lệ: {page_num} (tài liệu có {total} trang)")
        action = actions_by_page.get(page_num, {})
        if action.get("delete", False):
            continue
        page = reader.pages[page_num - 1]
        rot = int(action.get("rotate", 0)) % 360
        if rot != 0:
            page.rotate(rot)
        writer.add_page(page)

    if len(writer.pages) == 0:
        raise ValueError("Tài liệu đầu ra không còn trang nào.")

    with open(output_path, "wb") as f_out:
        writer.write(f_out)

    return {
        "output_path": output_path,
        "page_count": len(writer.pages),
        "size_bytes": os.path.getsize(output_path)
    }

# Mức nén: (dpi mục tiêu cho ảnh, chất lượng JPEG). None = chỉ tối ưu cấu trúc
_PDF_COMPRESS_LEVELS = {
    "lossless": None,
    "light": (200, 85),
    "balanced": (150, 70),
    "strong": (100, 55),
}

def compress_pdf(input_path: str, output_path: str, level: str = "balanced") -> Dict[str, Any]:
    """
    Nén PDF. Ngoài việc dọn đối tượng thừa, các mức light/balanced/strong
    sẽ lấy mẫu lại (downsample) và nén JPEG các ảnh nhúng, hiệu quả cao với PDF scan.
    """
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    level = level if level in _PDF_COMPRESS_LEVELS else "balanced"
    doc = fitz.open(input_path)
    try:
        cfg = _PDF_COMPRESS_LEVELS[level]
        if cfg is not None and hasattr(doc, "rewrite_images"):
            dpi, quality = cfg
            try:
                doc.rewrite_images(
                    dpi_threshold=dpi + 10,
                    dpi_target=dpi,
                    quality=quality,
                    lossy=True,
                    lossless=True,
                    bitonal=False,
                    color=True,
                    gray=True,
                    set_to_gray=False,
                )
            except Exception:
                # Một số tài liệu có ảnh định dạng lạ: vẫn tiếp tục với tối ưu cấu trúc
                pass
        doc.save(output_path, garbage=4, deflate=True, deflate_images=True, deflate_fonts=True, clean=True, use_objstms=1)
    finally:
        doc.close()

    in_size = os.path.getsize(input_path)
    out_size = os.path.getsize(output_path)
    if out_size >= in_size and level != "lossless":
        # Không nén được thêm: giữ bản gốc để không làm tệp lớn hơn
        import shutil
        shutil.copyfile(input_path, output_path)
        out_size = in_size
    return {
        "output_path": output_path,
        "input_size": in_size,
        "output_size": out_size,
        "level": level,
        "reduction_percent": round((1 - out_size / in_size) * 100, 2) if in_size > 0 else 0
    }

def render_thumbnails(input_path: str, max_size: int = 220, max_pages: int = 300) -> Dict[str, Any]:
    """Tạo ảnh thu nhỏ (PNG data URL) cho từng trang để hiển thị Page Organizer."""
    import base64
    doc = fitz.open(input_path)
    try:
        pages = []
        for idx, page in enumerate(doc):
            if idx >= max_pages:
                break
            rect = page.rect
            scale = max_size / max(rect.width, rect.height, 1)
            pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
            data = base64.b64encode(pix.tobytes("png")).decode("ascii")
            pages.append({
                "page": idx + 1,
                "width": round(rect.width),
                "height": round(rect.height),
                "rotation": page.rotation,
                "thumbnail": f"data:image/png;base64,{data}",
            })
        return {"page_count": len(doc), "pages": pages, "truncated": len(doc) > max_pages}
    finally:
        doc.close()

def _hex_to_rgb01(color: str) -> tuple:
    c = (color or "#808080").lstrip("#")
    if len(c) == 3:
        c = "".join(ch * 2 for ch in c)
    try:
        return tuple(int(c[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    except ValueError:
        return (0.5, 0.5, 0.5)

def _find_unicode_fontfile() -> Optional[str]:
    """Tìm font hệ thống hỗ trợ tiếng Việt cho văn bản chèn vào PDF."""
    candidates = []
    windir = os.environ.get("WINDIR", "C:\\Windows")
    for name in ("arial.ttf", "segoeui.ttf", "tahoma.ttf", "calibri.ttf"):
        candidates.append(os.path.join(windir, "Fonts", name))
    candidates += [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/Library/Fonts/Arial Unicode.ttf",
        "/System/Library/Fonts/Supplemental/Arial.ttf",
    ]
    for p in candidates:
        if os.path.exists(p):
            return p
    return None

def _subset_fonts_safe(doc) -> None:
    """Chỉ nhúng các ký tự đã dùng của font để tránh làm phình dung lượng PDF."""
    try:
        doc.subset_fonts()
    except Exception:
        pass

def watermark_pdf(
    input_path: str,
    output_path: str,
    text: str,
    opacity: float = 0.18,
    font_size: int = 48,
    color: str = "#808080",
    rotate: int = 45,
) -> Dict[str, Any]:
    """Đóng dấu chữ chìm chéo giữa mọi trang PDF (hỗ trợ tiếng Việt)."""
    if not text or not text.strip():
        raise ValueError("Vui lòng nhập nội dung đóng dấu.")
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    fontfile = _find_unicode_fontfile()
    rgb = _hex_to_rgb01(color)
    opacity = max(0.02, min(1.0, float(opacity)))
    doc = fitz.open(input_path)
    try:
        for page in doc:
            rect = page.rect
            font = fitz.Font(fontfile=fontfile) if fontfile else fitz.Font("helv")
            size = max(8, int(font_size))
            text_w = font.text_length(text, fontsize=size)
            # Thu nhỏ nếu chữ dài hơn đường chéo trang
            diag = (rect.width ** 2 + rect.height ** 2) ** 0.5
            if text_w > diag * 0.85:
                size = max(8, int(size * (diag * 0.85) / text_w))
                text_w = font.text_length(text, fontsize=size)
            center = fitz.Point(rect.width / 2, rect.height / 2)
            writer = fitz.TextWriter(rect, opacity=opacity, color=rgb)
            writer.append(fitz.Point(center.x - text_w / 2, center.y + size / 3), text, font=font, fontsize=size)
            morph = (center, fitz.Matrix(-int(rotate)))
            writer.write_text(page, morph=morph, opacity=opacity, color=rgb)
        _subset_fonts_safe(doc)
        doc.save(output_path, garbage=3, deflate=True)
        page_count = len(doc)
    finally:
        doc.close()
    return {"output_path": output_path, "page_count": page_count, "size_bytes": os.path.getsize(output_path)}

def add_page_numbers(
    input_path: str,
    output_path: str,
    position: str = "bottom-center",
    fmt: str = "{n} / {total}",
    font_size: int = 10,
    start_number: int = 1,
    margin: int = 24,
) -> Dict[str, Any]:
    """Đánh số trang PDF. fmt hỗ trợ {n} và {total}."""
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    fontfile = _find_unicode_fontfile()
    doc = fitz.open(input_path)
    try:
        total = len(doc)
        font = fitz.Font(fontfile=fontfile) if fontfile else fitz.Font("helv")
        for idx, page in enumerate(doc):
            label = (fmt or "{n}").replace("{n}", str(idx + start_number)).replace("{total}", str(total + start_number - 1))
            rect = page.rect
            w = font.text_length(label, fontsize=font_size)
            vertical, _, horizontal = position.partition("-")
            x = {"left": margin, "right": rect.width - margin - w}.get(horizontal, (rect.width - w) / 2)
            y = margin + font_size if vertical == "top" else rect.height - margin
            writer = fitz.TextWriter(rect, color=(0.25, 0.25, 0.25))
            writer.append(fitz.Point(x, y), label, font=font, fontsize=font_size)
            # Áp dụng vào hệ tọa độ hiển thị nếu trang bị xoay
            writer.write_text(page)
        _subset_fonts_safe(doc)
        doc.save(output_path, garbage=3, deflate=True)
    finally:
        doc.close()
    return {"output_path": output_path, "page_count": total, "size_bytes": os.path.getsize(output_path)}

def images_to_pdf(image_paths: List[str], output_path: str) -> Dict[str, Any]:
    from PIL import Image
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    
    opened_images = []
    for p in image_paths:
        if os.path.exists(p):
            im = Image.open(p)
            if im.mode in ('RGBA', 'LA', 'P'):
                im = im.convert('RGB')
            opened_images.append(im)
            
    if not opened_images:
        raise ValueError("Không có hình ảnh hợp lệ để tạo PDF.")
        
    first = opened_images[0]
    rest = opened_images[1:] if len(opened_images) > 1 else []
    first.save(output_path, "PDF", resolution=100.0, save_all=True, append_images=rest)
    
    return {
        "output_path": output_path,
        "page_count": len(opened_images),
        "size_bytes": os.path.getsize(output_path)
    }

def pdf_to_images(
    input_path: str,
    output_dir: str,
    dpi: int = 150,
    img_format: str = "PNG"
) -> List[str]:
    os.makedirs(output_dir, exist_ok=True)
    doc = fitz.open(input_path)
    base_name = os.path.splitext(os.path.basename(input_path))[0]
    output_files = []
    
    zoom = dpi / 72.0
    matrix = fitz.Matrix(zoom, zoom)
    
    for idx, page in enumerate(doc):
        pix = page.get_pixmap(matrix=matrix)
        out_file = os.path.join(output_dir, f"{base_name}_page_{idx + 1}.{img_format.lower()}")
        pix.save(out_file)
        output_files.append(out_file)
        
    doc.close()
    return output_files

def protect_pdf(input_path: str, output_path: str, password: str) -> Dict[str, Any]:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    reader = pypdf.PdfReader(input_path)
    writer = pypdf.PdfWriter()
    for page in reader.pages:
        writer.add_page(page)
    writer.encrypt(password)
    with open(output_path, "wb") as f:
        writer.write(f)
    return {
        "output_path": output_path,
        "size_bytes": os.path.getsize(output_path)
    }

def unlock_pdf(input_path: str, output_path: str, password: str) -> Dict[str, Any]:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    reader = pypdf.PdfReader(input_path)
    if reader.is_encrypted:
        success = reader.decrypt(password)
        if not success:
            raise ValueError("Mật khẩu không chính xác hoặc không thể giải mã.")
    writer = pypdf.PdfWriter()
    for page in reader.pages:
        writer.add_page(page)
    with open(output_path, "wb") as f:
        writer.write(f)
    return {
        "output_path": output_path,
        "size_bytes": os.path.getsize(output_path)
    }

def extract_text(input_path: str, output_path: str) -> Dict[str, Any]:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    doc = fitz.open(input_path)
    full_text = []
    for idx, page in enumerate(doc):
        text = page.get_text()
        full_text.append(f"--- Trang {idx + 1} ---\n{text}\n")
    doc.close()
    
    result_text = "\n".join(full_text)
    with open(output_path, "w", encoding="utf-8") as f:
        f.write(result_text)
        
    return {
        "output_path": output_path,
        "char_count": len(result_text),
        "size_bytes": os.path.getsize(output_path)
    }
