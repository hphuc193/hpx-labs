import os
import zipfile
import hashlib
from typing import Dict, Any, List, Optional

def calculate_hashes(file_path: str) -> Dict[str, str]:
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Tệp không tồn tại: {file_path}")
        
    sha256 = hashlib.sha256()
    sha512 = hashlib.sha512()
    md5 = hashlib.md5()
    sha1 = hashlib.sha1()
    
    # Đọc luồng theo khối 64KB để không tốn RAM
    with open(file_path, 'rb') as f:
        while chunk := f.read(65536):
            sha256.update(chunk)
            sha512.update(chunk)
            md5.update(chunk)
            sha1.update(chunk)
            
    return {
        "file_path": file_path,
        "filename": os.path.basename(file_path),
        "size_bytes": os.path.getsize(file_path),
        "sha256": sha256.hexdigest(),
        "sha512": sha512.hexdigest(),
        "md5": md5.hexdigest(),
        "sha1": sha1.hexdigest(),
    }

def create_zip(
    items_to_zip: List[str],
    output_zip_path: str,
    compression_level: int = zipfile.ZIP_DEFLATED
) -> Dict[str, Any]:
    os.makedirs(os.path.dirname(os.path.abspath(output_zip_path)), exist_ok=True)
    
    out_abs = os.path.abspath(output_zip_path).lower()
    used = set()

    def unique(name: str) -> str:
        """Files with the same name from different folders must not overwrite each other."""
        base, ext = os.path.splitext(name)
        candidate, n = name, 1
        while candidate.lower() in used:
            candidate = f"{base} ({n}){ext}"
            n += 1
        used.add(candidate.lower())
        return candidate

    with zipfile.ZipFile(output_zip_path, 'w', compression=compression_level) as zf:
        for item in items_to_zip:
            if os.path.isfile(item):
                zf.write(item, unique(os.path.basename(item)))
            elif os.path.isdir(item):
                root_name = unique(os.path.basename(os.path.normpath(item)))
                for root, _, files in os.walk(item):
                    for file in files:
                        full_path = os.path.join(root, file)
                        if os.path.abspath(full_path).lower() == out_abs:
                            continue
                        zf.write(full_path, os.path.join(root_name, os.path.relpath(full_path, item)))

    return {
        "output_path": output_zip_path,
        "size_bytes": os.path.getsize(output_zip_path),
        "total_files": len(zf.namelist())
    }

def extract_zip(zip_path: str, extract_dir: str) -> Dict[str, Any]:
    if not os.path.exists(zip_path):
        raise FileNotFoundError(f"Tệp ZIP không tồn tại: {zip_path}")
        
    os.makedirs(extract_dir, exist_ok=True)
    abs_extract_dir = os.path.abspath(extract_dir)
    extracted_files = []
    
    with zipfile.ZipFile(zip_path, 'r') as zf:
        for member in zf.infolist():
            # Phòng thủ Zip Slip lỗ hổng duyệt thư mục (Path Traversal)
            target_path = os.path.abspath(os.path.join(abs_extract_dir, member.filename))
            if not target_path.startswith(abs_extract_dir + os.sep) and target_path != abs_extract_dir:
                raise PermissionError(f"Phát hiện nguy cơ bảo mật Zip Slip: {member.filename}")
                
            zf.extract(member, abs_extract_dir)
            extracted_files.append(target_path)
            
    return {
        "extract_dir": extract_dir,
        "extracted_count": len(extracted_files),
        "message": f"Đã giải nén {len(extracted_files)} mục."
    }

def analyze_folder(folder_path: str, top_n_large_files: int = 20) -> Dict[str, Any]:
    if not os.path.isdir(folder_path):
        raise NotADirectoryError(f"Đường dẫn không phải thư mục: {folder_path}")
        
    total_size = 0
    total_files = 0
    total_folders = 0
    all_files = []
    
    for root, dirs, files in os.walk(folder_path):
        total_folders += len(dirs)
        for f in files:
            fp = os.path.join(root, f)
            try:
                sz = os.path.getsize(fp)
                total_size += sz
                total_files += 1
                all_files.append({
                    "path": fp,
                    "filename": f,
                    "size_bytes": sz,
                    "rel_path": os.path.relpath(fp, folder_path)
                })
            except (OSError, PermissionError):
                continue
                
    # Sort large files descending
    all_files.sort(key=lambda x: x["size_bytes"], reverse=True)
    
    return {
        "folder_path": folder_path,
        "total_size_bytes": total_size,
        "total_files": total_files,
        "total_folders": total_folders,
        "top_large_files": all_files[:top_n_large_files]
    }

def find_duplicates(folder_path: str) -> List[Dict[str, Any]]:
    """
    Tìm các tệp trùng lặp: Nhóm theo dung lượng trước, sau đó tính mã băm SHA-256
    để đạt hiệu năng tối đa mà không quét băm không cần thiết.
    """
    size_map: Dict[int, List[str]] = {}
    
    for root, _, files in os.walk(folder_path):
        for f in files:
            fp = os.path.join(root, f)
            try:
                sz = os.path.getsize(fp)
                if sz > 0:
                    size_map.setdefault(sz, []).append(fp)
            except (OSError, PermissionError):
                continue
                
    duplicates = []
    
    for size, paths in size_map.items():
        if len(paths) > 1:
            # Có nhiều hơn 1 tệp cùng kích thước, tính SHA-256
            hash_map: Dict[str, List[str]] = {}
            for p in paths:
                try:
                    h = hashlib.sha256()
                    with open(p, 'rb') as f:
                        while chunk := f.read(65536):
                            h.update(chunk)
                    file_hash = h.hexdigest()
                    hash_map.setdefault(file_hash, []).append(p)
                except Exception:
                    continue
                    
            for f_hash, dup_paths in hash_map.items():
                if len(dup_paths) > 1:
                    duplicates.append({
                        "size_bytes": size,
                        "sha256": f_hash,
                        "files": dup_paths,
                        "count": len(dup_paths)
                    })
                    
    return duplicates
