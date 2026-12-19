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

def merge_pdfs(file_list: List[str], output_path: str) -> Dict[str, Any]:
    if not file_list:
        raise ValueError("Danh sách tệp rỗng.")
    
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    writer = pypdf.PdfWriter()
    
    for file_path in file_list:
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"Tệp không tồn tại: {file_path}")
        reader = pypdf.PdfReader(file_path)
        for page in reader.pages:
            writer.add_page(page)
            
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
    page_actions: List[Dict[str, Any]] # e.g. [{"page": 1, "rotate": 90, "delete": False}]
) -> Dict[str, Any]:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    reader = pypdf.PdfReader(input_path)
    writer = pypdf.PdfWriter()
    
    actions_by_page = {a["page"]: a for a in page_actions if "page" in a}
    
    for idx, page in enumerate(reader.pages):
        page_num = idx + 1
        action = actions_by_page.get(page_num, {})
        if action.get("delete", False):
            continue
            
        rot = action.get("rotate", 0)
        if rot != 0:
            page.rotate(rot)
        writer.add_page(page)
        
    with open(output_path, "wb") as f_out:
        writer.write(f_out)
        
    return {
        "output_path": output_path,
        "page_count": len(writer.pages),
        "size_bytes": os.path.getsize(output_path)
    }

def compress_pdf(input_path: str, output_path: str) -> Dict[str, Any]:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    doc = fitz.open(input_path)
    # Tối ưu hóa cấu trúc luồng PDF và loại bỏ rác
    doc.save(output_path, garbage=4, deflate=True, clean=True)
    doc.close()
    
    in_size = os.path.getsize(input_path)
    out_size = os.path.getsize(output_path)
    return {
        "output_path": output_path,
        "input_size": in_size,
        "output_size": out_size,
        "reduction_percent": round((1 - out_size / in_size) * 100, 2) if in_size > 0 else 0
    }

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
