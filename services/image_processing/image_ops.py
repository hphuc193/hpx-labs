import os
import io
import math
import base64
from typing import Dict, Any, List, Optional, Tuple
import cv2
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ImageOps, ImageDraw, ImageFont

def resolve_font_for_vietnamese(font_size: int, preferred_font: Optional[str] = None) -> ImageFont.FreeTypeFont:
    """
    Tìm kiếm và nạp phông chữ TrueType hỗ trợ đầy đủ bộ ký tự Unicode Tiếng Việt.
    Ưu tiên phông người dùng chọn, sau đó thử các phông hệ thống có độ phủ ký tự tiếng Việt cao.
    """
    candidates = []
    if preferred_font:
        candidates.append(preferred_font)
        # Check if just a name like "arial" or "segoeui"
        if not preferred_font.endswith(('.ttf', '.otf', '.ttc')):
            candidates.append(f"{preferred_font}.ttf")

    # Windows fonts with full Vietnamese glyphs
    candidates.extend([
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/calibri.ttf",
        "C:/Windows/Fonts/tahoma.ttf",
        "C:/Windows/Fonts/times.ttf",
        "segoeui.ttf",
        "arial.ttf",
        "calibri.ttf",
        # Linux fonts
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        # macOS fonts
        "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/System/Library/Fonts/Helvetica.ttc"
    ])

    for font_path in candidates:
        try:
            return ImageFont.truetype(font_path, font_size)
        except Exception:
            continue

    try:
        return ImageFont.load_default(size=font_size)
    except Exception:
        return ImageFont.load_default()

def get_image_info(input_path: str) -> Dict[str, Any]:
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Tệp không tồn tại: {input_path}")
    
    file_size = os.path.getsize(input_path)
    with Image.open(input_path) as img:
        width, height = img.size
        img_format = img.format or os.path.splitext(input_path)[1].replace('.', '').upper()
        mode = img.mode
        has_alpha = mode in ('RGBA', 'LA') or (mode == 'P' and 'transparency' in img.info)
    
    return {
        "path": input_path,
        "filename": os.path.basename(input_path),
        "size_bytes": file_size,
        "width": width,
        "height": height,
        "format": img_format,
        "mode": mode,
        "has_alpha": has_alpha
    }

def convert_image(
    input_path: str,
    output_path: str,
    target_format: str,
    quality: int = 85,
    palette_png: bool = False
) -> Dict[str, Any]:
    target_format = target_format.upper()
    if target_format == 'JPG':
        target_format = 'JPEG'
    
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    
    with Image.open(input_path) as img:
        # Giữ đúng chiều ảnh chụp từ điện thoại (cờ xoay EXIF)
        img = ImageOps.exif_transpose(img)
        # Xử lý kênh alpha nếu định dạng đích không hỗ trợ
        if target_format in ('JPEG', 'BMP'):
            if img.mode in ('RGBA', 'LA', 'P', 'PA'):
                rgba = img.convert('RGBA')
                img_to_save = Image.new('RGB', img.size, (255, 255, 255))
                img_to_save.paste(rgba, mask=rgba.getchannel('A'))
            else:
                img_to_save = img.convert('RGB') if img.mode not in ('RGB', 'L') else img.copy()
        else:
            img_to_save = img.copy()
        if palette_png and target_format == 'PNG' and img_to_save.mode in ('RGB', 'RGBA'):
            # 256 màu có dither: thường giảm 60-80% dung lượng PNG
            method = Image.Quantize.FASTOCTREE if img_to_save.mode == 'RGBA' else Image.Quantize.MEDIANCUT
            img_to_save = img_to_save.quantize(256, method=method, dither=Image.Dither.FLOYDSTEINBERG)

        save_kwargs: Dict[str, Any] = {}
        if target_format in ('JPEG', 'WEBP'):
            save_kwargs['quality'] = max(1, min(100, quality))
        if target_format == 'PNG':
            save_kwargs['optimize'] = True
        if target_format == 'ICO':
            # Resample for ICO standard icons
            sizes = [(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
            img_to_save.save(output_path, format='ICO', sizes=sizes)
            return {
                "output_path": output_path,
                "input_size": os.path.getsize(input_path),
                "output_size": os.path.getsize(output_path),
                "format": "ICO"
            }

        img_to_save.save(output_path, format=target_format, **save_kwargs)

    in_size = os.path.getsize(input_path)
    out_size = os.path.getsize(output_path)
    return {
        "output_path": output_path,
        "input_size": in_size,
        "output_size": out_size,
        "reduction_percent": round((1 - out_size / in_size) * 100, 2) if in_size > 0 else 0,
        "format": target_format
    }

def compress_image(
    input_path: str,
    output_path: str,
    quality: int = 75
) -> Dict[str, Any]:
    ext = os.path.splitext(output_path)[1].lower()
    target_format = 'JPEG'
    if ext in ('.png',):
        target_format = 'PNG'
    elif ext in ('.webp',):
        target_format = 'WEBP'
    
    return convert_image(input_path, output_path, target_format, quality, palette_png=quality < 90)

def edit_image(
    input_path: str,
    output_path: str,
    options: Dict[str, Any]
) -> Dict[str, Any]:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    
    with Image.open(input_path) as img:
        # Respect the camera orientation flag, otherwise phone photos come out sideways
        res = ImageOps.exif_transpose(img)
        if res.mode in ('P', 'PA', '1', 'I;16', 'CMYK'):
            res = res.convert('RGBA' if 'transparency' in img.info or res.mode == 'PA' else 'RGB')
        
        # 1. Rotate
        rotate_deg = options.get("rotate", 0)
        if rotate_deg != 0:
            res = res.rotate(-rotate_deg, expand=True)
            
        # 2. Flip
        if options.get("flip_horizontal"):
            res = ImageOps.mirror(res)
        if options.get("flip_vertical"):
            res = ImageOps.flip(res)
            
        # 3. Resize
        resize_opts = options.get("resize")
        if resize_opts:
            mode = resize_opts.get("mode", "pixels") # "pixels" or "percentage"
            orig_w, orig_h = res.size
            if mode == "percentage":
                scale = float(resize_opts.get("percent", 100)) / 100.0
                new_w = max(1, int(orig_w * scale))
                new_h = max(1, int(orig_h * scale))
            else:
                new_w = int(resize_opts.get("width", orig_w))
                new_h = int(resize_opts.get("height", orig_h))
                if resize_opts.get("preserve_aspect", True):
                    aspect = orig_w / orig_h
                    if new_w != orig_w and new_h == orig_h:
                        new_h = max(1, int(new_w / aspect))
                    elif new_h != orig_h and new_w == orig_w:
                        new_w = max(1, int(new_h * aspect))
                    else:
                        # Both sides given: fit inside the box instead of stretching
                        scale = min(new_w / orig_w, new_h / orig_h)
                        new_w = max(1, round(orig_w * scale))
                        new_h = max(1, round(orig_h * scale))
            res = res.resize((new_w, new_h), Image.Resampling.LANCZOS)
            
        # 4. Crop
        crop_opts = options.get("crop")
        if crop_opts:
            left = max(0, int(crop_opts.get("left", 0)))
            top = max(0, int(crop_opts.get("top", 0)))
            right = min(res.size[0], int(crop_opts.get("right", res.size[0])))
            bottom = min(res.size[1], int(crop_opts.get("bottom", res.size[1])))
            if right > left and bottom > top:
                res = res.crop((left, top, right, bottom))
                
        # 4b. Aspect-ratio crop, anchored by percentage
        ratio = options.get("crop_ratio")
        if ratio and ratio != "none":
            a, b = (float(x) for x in str(ratio).split(":"))
            w, h = res.size
            cw, ch = (w, round(w * b / a)) if w / h < a / b else (round(h * a / b), h)
            ax = float(options.get("crop_x", 50)) / 100
            ay = float(options.get("crop_y", 50)) / 100
            x, y = round((w - cw) * ax), round((h - ch) * ay)
            res = res.crop((x, y, x + cw, y + ch))

        # 5. Brightness, Contrast, Saturation
        if "brightness" in options:
            val = float(options["brightness"]) # 1.0 = normal
            res = ImageEnhance.Brightness(res).enhance(val)
        if "contrast" in options:
            val = float(options["contrast"]) # 1.0 = normal
            res = ImageEnhance.Contrast(res).enhance(val)
        if "saturation" in options:
            val = float(options["saturation"]) # 1.0 = normal
            res = ImageEnhance.Color(res).enhance(val)
            
        # 6. Grayscale
        if options.get("grayscale"):
            res = ImageOps.grayscale(res).convert("RGB")
            
        # 7. Blur / Sharpen
        if options.get("blur"):
            radius = float(options.get("blur_radius", 2))
            res = res.filter(ImageFilter.GaussianBlur(radius))
        if options.get("sharpen"):
            res = res.filter(ImageFilter.SHARPEN)
            
        # 8. Watermark Text (Enhanced Unicode / Vietnamese support)
        watermark_text = options.get("watermark_text")
        if watermark_text:
            if res.mode != 'RGBA':
                res = res.convert('RGBA')
            
            # Determine font size
            custom_size = options.get("watermark_size")
            font_size = int(custom_size) if custom_size else max(16, int(res.size[1] / 22))
            
            # Resolve Vietnamese font
            preferred_font = options.get("watermark_font")
            font = resolve_font_for_vietnamese(font_size, preferred_font)
            
            # Color and opacity
            opacity = max(0, min(255, int(options.get("watermark_opacity", 128))))
            raw_color = options.get("watermark_color", "#FFFFFF")
            if isinstance(raw_color, str) and raw_color.startswith("#"):
                c_hex = raw_color.lstrip("#")
                if len(c_hex) == 3:
                    c_hex = "".join([c*2 for c in c_hex])
                fill_rgb = tuple(int(c_hex[i:i+2], 16) for i in (0, 2, 4))
            elif isinstance(raw_color, (list, tuple)) and len(raw_color) >= 3:
                fill_rgb = (int(raw_color[0]), int(raw_color[1]), int(raw_color[2]))
            else:
                fill_rgb = (255, 255, 255)
            text_fill = (*fill_rgb, opacity)

            is_tiled = bool(options.get("watermark_tiled", False))
            rotation_deg = float(options.get("watermark_rotation", 0))

            if is_tiled:
                # Tiled watermark pattern across entire canvas
                tile_angle = rotation_deg if rotation_deg != 0 else -30
                # Measure text
                temp_draw = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
                bbox = temp_draw.textbbox((0, 0), watermark_text, font=font)
                tw = max(10, bbox[2] - bbox[0])
                th = max(10, bbox[3] - bbox[1])
                
                # Single stamp image
                stamp = Image.new('RGBA', (tw + 40, th + 30), (0, 0, 0, 0))
                s_draw = ImageDraw.Draw(stamp)
                s_draw.text((20, 15), watermark_text, fill=text_fill, font=font)
                if tile_angle != 0:
                    stamp = stamp.rotate(tile_angle, expand=True, resample=Image.Resampling.BICUBIC)
                
                sw, sh = stamp.size
                txt_layer = Image.new('RGBA', res.size, (0, 0, 0, 0))
                spacing_x = int(options.get("watermark_spacing_x", sw + 60))
                spacing_y = int(options.get("watermark_spacing_y", sh + 60))
                
                for y in range(-sh, res.size[1] + sh, max(20, spacing_y)):
                    for x in range(-sw, res.size[0] + sw, max(20, spacing_x)):
                        txt_layer.paste(stamp, (x, y), stamp)
                
                res = Image.alpha_composite(res, txt_layer)
            else:
                # Single placement watermark
                temp_draw = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
                bbox = temp_draw.textbbox((0, 0), watermark_text, font=font)
                tw = bbox[2] - bbox[0]
                th = bbox[3] - bbox[1]
                
                margin = int(options.get("watermark_margin", 24))
                pos_mode = options.get("watermark_position", "bottom-right")
                
                if pos_mode == "bottom-right":
                    pos_x = res.size[0] - tw - margin
                    pos_y = res.size[1] - th - margin
                elif pos_mode == "bottom-left":
                    pos_x = margin
                    pos_y = res.size[1] - th - margin
                elif pos_mode == "top-right":
                    pos_x = res.size[0] - tw - margin
                    pos_y = margin
                elif pos_mode == "top-left":
                    pos_x = margin
                    pos_y = margin
                elif pos_mode == "center":
                    pos_x = (res.size[0] - tw) // 2
                    pos_y = (res.size[1] - th) // 2
                elif pos_mode == "custom":
                    pos_x = int(options.get("watermark_x", res.size[0] - tw - margin))
                    pos_y = int(options.get("watermark_y", res.size[1] - th - margin))
                else:
                    pos_x = res.size[0] - tw - margin
                    pos_y = res.size[1] - th - margin

                if rotation_deg != 0:
                    # Create rotated stamp
                    stamp = Image.new('RGBA', (tw + 40, th + 40), (0, 0, 0, 0))
                    s_draw = ImageDraw.Draw(stamp)
                    s_draw.text((20, 20), watermark_text, fill=text_fill, font=font)
                    rotated_stamp = stamp.rotate(rotation_deg, expand=True, resample=Image.Resampling.BICUBIC)
                    rw, rh = rotated_stamp.size
                    target_x = pos_x - (rw - tw) // 2
                    target_y = pos_y - (rh - th) // 2
                    txt_layer = Image.new('RGBA', res.size, (0, 0, 0, 0))
                    txt_layer.paste(rotated_stamp, (target_x, target_y), rotated_stamp)
                    res = Image.alpha_composite(res, txt_layer)
                else:
                    txt_layer = Image.new('RGBA', res.size, (0, 0, 0, 0))
                    draw = ImageDraw.Draw(txt_layer)
                    draw.text((pos_x, pos_y), watermark_text, fill=text_fill, font=font)
                    res = Image.alpha_composite(res, txt_layer)
            
        # Save output
        target_ext = os.path.splitext(output_path)[1].lower()
        if target_ext in ('.jpg', '.jpeg'):
            if res.mode in ('RGBA', 'LA'):
                bg = Image.new('RGB', res.size, (255, 255, 255))
                bg.paste(res, mask=res.split()[-1])
                res = bg
            elif res.mode != 'RGB':
                res = res.convert('RGB')
            res.save(output_path, 'JPEG', quality=options.get("quality", 90))
        else:
            res.save(output_path)
            
    return {
        "output_path": output_path,
        "width": res.size[0],
        "height": res.size[1],
        "size_bytes": os.path.getsize(output_path)
    }

def remove_background(
    input_path: str,
    output_path: str,
    bg_color: Optional[str] = None, # HEX '#FFFFFF' or None for transparent
    bg_image_path: Optional[str] = None
) -> Dict[str, Any]:
    try:
        from rembg import remove
    except ImportError:
        raise RuntimeError("Thư viện rembg chưa được cài đặt.")
        
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    
    with open(input_path, 'rb') as f:
        input_bytes = f.read()
        
    output_bytes = remove(input_bytes)
    no_bg_img = Image.open(io.BytesIO(output_bytes)).convert("RGBA")
    
    final_img = no_bg_img
    
    # Custom solid background replacement
    if bg_color:
        hex_str = bg_color.lstrip('#')
        rgb = tuple(int(hex_str[i:i+2], 16) for i in (0, 2, 4))
        bg = Image.new("RGBA", no_bg_img.size, (*rgb, 255))
        bg.paste(no_bg_img, mask=no_bg_img.split()[-1])
        final_img = bg
    elif bg_image_path and os.path.exists(bg_image_path):
        with Image.open(bg_image_path) as custom_bg:
            custom_bg = custom_bg.convert("RGBA").resize(no_bg_img.size, Image.Resampling.LANCZOS)
            custom_bg.paste(no_bg_img, mask=no_bg_img.split()[-1])
            final_img = custom_bg
            
    final_img.save(output_path, "PNG")
    
    return {
        "output_path": output_path,
        "width": final_img.size[0],
        "height": final_img.size[1],
        "size_bytes": os.path.getsize(output_path)
    }

def extract_palette(input_path: str, num_colors: int = 6) -> List[Dict[str, Any]]:
    with Image.open(input_path) as img:
        img = img.convert('RGB')
        # Resize small for fast quantization
        img = img.resize((150, 150))
        quantized = img.quantize(colors=num_colors)
        palette = quantized.getpalette()[:num_colors * 3]
        
        colors = []
        for i in range(num_colors):
            r = palette[i * 3]
            g = palette[i * 3 + 1]
            b = palette[i * 3 + 2]
            hex_code = f"#{r:02X}{g:02X}{b:02X}"
            colors.append({
                "hex": hex_code,
                "rgb": [r, g, b]
            })
        return colors

def remove_metadata(input_path: str, output_path: str) -> Dict[str, Any]:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    with Image.open(input_path) as img:
        data = list(img.getdata())
        clean_img = Image.new(img.mode, img.size)
        clean_img.putdata(data)
        clean_img.save(output_path)
    return {
        "output_path": output_path,
        "size_bytes": os.path.getsize(output_path)
    }

def image_to_base64(input_path: str) -> str:
    with open(input_path, 'rb') as f:
        data = f.read()
    ext = os.path.splitext(input_path)[1].replace('.', '').lower()
    if ext == 'jpg': ext = 'jpeg'
    b64 = base64.b64encode(data).decode('utf-8')
    return f"data:image/{ext};base64,{b64}"

def base64_to_image(b64_str: str, output_path: str) -> Dict[str, Any]:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    if ',' in b64_str:
        b64_str = b64_str.split(',', 1)[1]
    data = base64.b64decode(b64_str)
    with open(output_path, 'wb') as f:
        f.write(data)
    return {
        "output_path": output_path,
        "size_bytes": os.path.getsize(output_path)
    }

def get_exif_metadata(input_path: str) -> Dict[str, Any]:
    from PIL.ExifTags import TAGS, GPSTAGS
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Tệp không tồn tại: {input_path}")
    
    exif_data = {}
    gps_info = {}
    with Image.open(input_path) as img:
        info = getattr(img, '_getexif', lambda: None)()
        if info:
            for tag, value in info.items():
                decoded = TAGS.get(tag, str(tag))
                if decoded == "GPSInfo":
                    for t in value:
                        sub_decoded = GPSTAGS.get(t, str(t))
                        gps_info[sub_decoded] = str(value[t])
                else:
                    try:
                        exif_data[decoded] = str(value)
                    except Exception:
                        pass
    return {
        "exif": exif_data,
        "gps": gps_info,
        "has_exif": len(exif_data) > 0,
        "total_tags": len(exif_data)
    }

# ==============================================================================
# AI OBJECT REMOVAL & AI IMAGE EDITING ENGINE
# ==============================================================================

def decode_image_or_b64(data_str: str, flags: int = None) -> Tuple[np.ndarray, bool]:
    """
    Decodes an image from either a file path or a base64 Data URL.
    Returns (image_array, has_alpha).
    """
    import cv2
    import numpy as np

    if flags is None:
        flags = cv2.IMREAD_UNCHANGED

    # Base64 Data URI or raw base64 string
    if data_str.startswith("data:") or (len(data_str) > 200 and not os.path.exists(data_str)):
        b64_clean = data_str.split(",", 1)[1] if "," in data_str else data_str
        raw_bytes = base64.b64decode(b64_clean)
        arr = np.frombuffer(raw_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, flags)
    else:
        # File path (handling Unicode on Windows safely)
        if not os.path.exists(data_str):
            raise FileNotFoundError(f"Tệp không tồn tại: {data_str}")
        with open(data_str, "rb") as f:
            arr = np.frombuffer(f.read(), dtype=np.uint8)
            img = cv2.imdecode(arr, flags)

    if img is None:
        raise ValueError("Không thể giải mã dữ liệu hình ảnh")

    has_alpha = len(img.shape) == 3 and img.shape[2] == 4
    return img, has_alpha

def encode_image_to_b64_and_file(img: np.ndarray, output_path: Optional[str] = None) -> Dict[str, Any]:
    """Encodes a BGR/BGRA numpy image to base64 Data URL and saves to output_path if provided."""
    import cv2
    import tempfile

    has_alpha = len(img.shape) == 3 and img.shape[2] == 4
    ext = ".png" if has_alpha else ".jpg"

    if not output_path:
        tmp_dir = os.path.join(tempfile.gettempdir(), "hpx_ai_studio")
        os.makedirs(tmp_dir, exist_ok=True)
        output_path = os.path.join(tmp_dir, f"ai_result_{int(os.times().elapsed * 1000)}{ext}")

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    out_ext = os.path.splitext(output_path)[1].lower() or ext

    # Encode to bytes
    success, encoded = cv2.imencode(out_ext, img)
    if not success:
        raise RuntimeError(f"Lỗi mã hóa ảnh định dạng {out_ext}")

    bytes_out = encoded.tobytes()
    with open(output_path, "wb") as f:
        f.write(bytes_out)

    mime = "image/png" if out_ext in (".png", ".webp") else "image/jpeg"
    b64_str = base64.b64encode(bytes_out).decode("utf-8")
    data_url = f"data:{mime};base64,{b64_str}"

    h, w = img.shape[:2]
    return {
        "output_path": output_path,
        "data_url": data_url,
        "width": w,
        "height": h,
        "size_bytes": len(bytes_out)
    }

def extract_binary_mask(mask_raw: np.ndarray, target_h: int, target_w: int) -> np.ndarray:
    """
    Extracts a 1-channel binary mask (0 or 255) from raw decoded image data.
    Handles:
      - 4-channel BGRA with transparent background (alpha=0) and opaque painted strokes (alpha>0).
      - 4-channel or 3-channel BGR with black background (0,0,0) and white painted mask (255,255,255).
      - 1-channel grayscale mask.
    """
    import cv2
    import numpy as np

    if len(mask_raw.shape) == 3:
        if mask_raw.shape[2] == 4:
            b, g, r, a = cv2.split(mask_raw)
            a_min, a_max = int(np.min(a)), int(np.max(a))
            # If alpha varies significantly (contains transparent bg and opaque strokes)
            if a_min < 50 and a_max > 100:
                mask_gray = a
            else:
                # If alpha is uniform (e.g. all 255), use RGB grayscale
                mask_gray = cv2.cvtColor(mask_raw[:, :, :3], cv2.COLOR_BGR2GRAY)
        else:
            mask_gray = cv2.cvtColor(mask_raw, cv2.COLOR_BGR2GRAY)
    else:
        mask_gray = mask_raw

    if mask_gray.shape[:2] != (target_h, target_w):
        mask_gray = cv2.resize(mask_gray, (target_w, target_h), interpolation=cv2.INTER_NEAREST)

    _, binary_mask = cv2.threshold(mask_gray, 15, 255, cv2.THRESH_BINARY)
    return binary_mask

def ai_inpaint_object(
    image_data: str,
    mask_data: str,
    output_path: Optional[str] = None,
    algorithm: str = "telea",
    radius: int = 5,
    dilate_pixels: int = 4
) -> Dict[str, Any]:
    """
    AI Object Removal (Inpainting).
    Removes objects or unwanted regions identified by mask_data and fills seamlessly with background.
    Algorithms:
      - 'telea': Fast Marching Method (Smooth gradients, natural textures)
      - 'ns': Navier-Stokes Fluid Dynamics (Edge-preserving, architectural)
      - 'hybrid': Dual-pass inpainting with edge-preserving bilateral seam blending
    """
    import cv2
    import numpy as np

    img, has_alpha = decode_image_or_b64(image_data)
    h, w = img.shape[:2]

    # Decode mask robustly
    mask_raw, _ = decode_image_or_b64(mask_data, flags=cv2.IMREAD_UNCHANGED)
    binary_mask = extract_binary_mask(mask_raw, h, w)

    # Dilate mask if requested to cover boundary transitions and shadows
    d_pixels = max(0, min(30, int(dilate_pixels)))
    if d_pixels > 0:
        kernel_size = d_pixels * 2 + 1
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kernel_size, kernel_size))
        final_mask = cv2.dilate(binary_mask, kernel, iterations=1)
    else:
        final_mask = binary_mask

    # If mask is empty, return original image
    if cv2.countNonZero(final_mask) == 0:
        return encode_image_to_b64_and_file(img, output_path)

    # Separate color and alpha
    if has_alpha:
        bgr = img[:, :, :3]
        alpha = img[:, :, 3]
    else:
        bgr = img if len(img.shape) == 3 else cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
        alpha = None

    r = max(1, min(25, int(radius)))
    algo = str(algorithm).lower().strip()

    if algo == "ns":
        inpainted_bgr = cv2.inpaint(bgr, final_mask, inpaintRadius=r, flags=cv2.INPAINT_NS)
    elif algo == "hybrid":
        # Dual-pass: Telea inpaint + edge-preserving bilateral seam blend
        base_inpaint = cv2.inpaint(bgr, final_mask, inpaintRadius=r, flags=cv2.INPAINT_TELEA)
        refined = cv2.edgePreservingFilter(base_inpaint, flags=1, sigma_s=40, sigma_r=0.25)
        
        # Feather the mask boundary to keep non-inpainted areas 100% bit-exact
        feathered = cv2.GaussianBlur(final_mask, (7, 7), 2).astype(np.float32) / 255.0
        feathered_3ch = cv2.merge([feathered, feathered, feathered])
        inpainted_bgr = (refined * feathered_3ch + bgr * (1.0 - feathered_3ch)).astype(np.uint8)
    else: # Default: telea
        inpainted_bgr = cv2.inpaint(bgr, final_mask, inpaintRadius=r, flags=cv2.INPAINT_TELEA)

    if has_alpha:
        # Update alpha where mask was to fully opaque
        new_alpha = alpha.copy()
        new_alpha[final_mask > 0] = 255
        res_final = cv2.merge([inpainted_bgr[:, :, 0], inpainted_bgr[:, :, 1], inpainted_bgr[:, :, 2], new_alpha])
    else:
        res_final = inpainted_bgr

    return encode_image_to_b64_and_file(res_final, output_path)

def ai_edit_image(
    image_data: str,
    mode: str = "auto_enhance",
    prompt: Optional[str] = None,
    mask_data: Optional[str] = None,
    output_path: Optional[str] = None,
    options: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    AI Image Editing:
    Supports prompt-based editing and computational AI enhancements:
      - 'auto_enhance': Auto White Balance + LAB CLAHE Contrast + Saturation Boost
      - 'smart_sharp': Multi-scale Detail Enhancement + Unsharp Masking
      - 'denoise': Fast Non-Local Means Denoising
      - 'remove_bg': AI Background Removal (rembg)
      - 'style_anime': Cel-shading + Adaptive Edge Inking + Vibrant Palette
      - 'style_sketch': High-definition Pencil Sketch
      - 'style_oil': Impressionist Oil Painting Stylization
      - 'style_cyberpunk': Teal & Hot Pink Dual-tone Futuristic Grade
      - 'style_vintage': Film Vintage Warm Tone + Vignette
      - 'prompt_edit': Smart routing based on natural language prompt description
    If mask_data is provided, applies edit exclusively to the masked region (Generative Fill / Regional Edit).
    """
    import cv2
    import numpy as np

    opts = options or {}
    img, has_alpha = decode_image_or_b64(image_data)
    h, w = img.shape[:2]

    # Handle Alpha channel
    if has_alpha:
        bgr = img[:, :, :3]
        alpha = img[:, :, 3]
    else:
        bgr = img if len(img.shape) == 3 else cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
        alpha = None

    effective_mode = mode.lower().strip()
    norm_prompt = (prompt or "").lower().strip()

    # Smart Prompt Routing if mode is 'prompt_edit'
    if effective_mode == "prompt_edit":
        if any(w in norm_prompt for w in ["anime", "hoạt hình", "manga", "cartoon", "wibu"]):
            effective_mode = "style_anime"
        elif any(w in norm_prompt for w in ["chì", "sketch", "pencil", "phác họa", "vẽ nét", "bản vẽ"]):
            effective_mode = "style_sketch"
        elif any(w in norm_prompt for w in ["sơn dầu", "oil", "painting", "tranh vẽ", "hội họa", "artistic"]):
            effective_mode = "style_oil"
        elif any(w in norm_prompt for w in ["cyberpunk", "neon", "tương lai", "futuristic", "đêm rực rỡ", "hồng xanh"]):
            effective_mode = "style_cyberpunk"
        elif any(w in norm_prompt for w in ["vintage", "cổ điển", "retro", "film", "thập niên", "sepia"]):
            effective_mode = "style_vintage"
        elif any(w in norm_prompt for w in ["nét", "sharp", "chi tiết", "rõ nét", "phục hồi"]):
            effective_mode = "smart_sharp"
        elif any(w in norm_prompt for w in ["khử nhiễu", "denoise", "mịn", "làm mịn", "lọc hạt", "nhiễu"]):
            effective_mode = "denoise"
        elif any(w in norm_prompt for w in ["tách nền", "xóa nền", "remove bg", "background"]):
            effective_mode = "remove_bg"
        else: # Default prompt action: auto_enhance + detail boost
            effective_mode = "auto_enhance"

    # 1. AI Background Removal
    if effective_mode == "remove_bg":
        try:
            from rembg import remove
            success, enc = cv2.imencode(".png", img)
            out_bytes = remove(enc.tobytes())
            no_bg = cv2.imdecode(np.frombuffer(out_bytes, dtype=np.uint8), cv2.IMREAD_UNCHANGED)
            return encode_image_to_b64_and_file(no_bg, output_path)
        except Exception as e:
            raise RuntimeError(f"Lỗi khi tách nền AI: {e}")

    # 2. Auto AI Enhance (CLAHE + White Balance)
    if effective_mode == "auto_enhance":
        lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
        l, a, b_ch = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8))
        l_clahe = clahe.apply(l)
        lab_enh = cv2.merge([l_clahe, a, b_ch])
        bgr_enh = cv2.cvtColor(lab_enh, cv2.COLOR_LAB2BGR)

        # Gray world auto white balance
        avg_b = np.mean(bgr_enh[:, :, 0])
        avg_g = np.mean(bgr_enh[:, :, 1])
        avg_r = np.mean(bgr_enh[:, :, 2])
        avg_gray = (avg_b + avg_g + avg_r) / 3.0 + 1e-5

        scale_b = np.clip(avg_gray / avg_b, 0.8, 1.25)
        scale_g = np.clip(avg_gray / avg_g, 0.8, 1.25)
        scale_r = np.clip(avg_gray / avg_r, 0.8, 1.25)

        wb = bgr_enh.astype(np.float32)
        wb[:, :, 0] = np.clip(wb[:, :, 0] * scale_b, 0, 255)
        wb[:, :, 1] = np.clip(wb[:, :, 1] * scale_g, 0, 255)
        wb[:, :, 2] = np.clip(wb[:, :, 2] * scale_r, 0, 255)
        transformed_bgr = wb.astype(np.uint8)

    # 3. Smart Sharpness & Detail Boost
    elif effective_mode == "smart_sharp":
        detail = cv2.detailEnhance(bgr, sigma_s=12, sigma_r=0.18)
        gaussian = cv2.GaussianBlur(detail, (0, 0), 2.0)
        transformed_bgr = cv2.addWeighted(detail, 1.35, gaussian, -0.35, 0)

    # 4. AI Denoising
    elif effective_mode == "denoise":
        transformed_bgr = cv2.fastNlMeansDenoisingColored(
            bgr, None, h=8, hColor=8, templateWindowSize=7, searchWindowSize=21
        )

    # 5. Anime / Cartoon Style
    elif effective_mode == "style_anime":
        smooth = cv2.bilateralFilter(bgr, d=9, sigmaColor=75, sigmaSpace=75)
        gray = cv2.cvtColor(smooth, cv2.COLOR_BGR2GRAY)
        edges = cv2.adaptiveThreshold(
            cv2.medianBlur(gray, 5), 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY, 9, 2
        )
        edges_3ch = cv2.cvtColor(edges, cv2.COLOR_GRAY2BGR)
        # Saturate colors slightly for anime look
        hsv = cv2.cvtColor(smooth, cv2.COLOR_BGR2HSV).astype(np.float32)
        hsv[:, :, 1] = np.clip(hsv[:, :, 1] * 1.25, 0, 255)
        smooth_sat = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)
        transformed_bgr = cv2.bitwise_and(smooth_sat, edges_3ch)

    # 6. Pencil Sketch
    elif effective_mode == "style_sketch":
        _, sketch_color = cv2.pencilSketch(bgr, sigma_s=60, sigma_r=0.07, shade_factor=0.05)
        transformed_bgr = sketch_color

    # 7. Oil Painting Stylization
    elif effective_mode == "style_oil":
        transformed_bgr = cv2.stylization(bgr, sigma_s=50, sigma_r=0.45)

    # 8. Cyberpunk Neon Dual-tone
    elif effective_mode == "style_cyberpunk":
        cb = bgr.astype(np.float32)
        # Deepen contrast
        cb = ((cb / 255.0 - 0.5) * 1.25 + 0.5) * 255.0
        cb = np.clip(cb, 0, 255)
        # Shift shadows to teal/cyan, highlights to magenta/pink
        cb[:, :, 0] = np.clip(cb[:, :, 0] * 1.35 + 15, 0, 255)  # Blue
        cb[:, :, 1] = np.clip(cb[:, :, 1] * 1.05, 0, 255)       # Green
        cb[:, :, 2] = np.clip(cb[:, :, 2] * 1.30 + 10, 0, 255)  # Red
        transformed_bgr = cb.astype(np.uint8)

    # 9. Vintage Film
    elif effective_mode == "style_vintage":
        v = bgr.astype(np.float32)
        # Sepia tint
        v[:, :, 0] = np.clip(v[:, :, 0] * 0.85, 0, 255)       # B lower
        v[:, :, 1] = np.clip(v[:, :, 1] * 0.98 + 10, 0, 255)  # G slight warm
        v[:, :, 2] = np.clip(v[:, :, 2] * 1.15 + 15, 0, 255)  # R warm
        # Vignette
        rows, cols = v.shape[:2]
        kernel_x = cv2.getGaussianKernel(cols, cols / 2)
        kernel_y = cv2.getGaussianKernel(rows, rows / 2)
        kernel = kernel_y * kernel_x.T
        mask = 255 * kernel / np.linalg.norm(kernel)
        mask = mask / np.max(mask)
        vig = np.clip(mask * 1.15, 0.45, 1.0)
        for i in range(3):
            v[:, :, i] = v[:, :, i] * vig
        transformed_bgr = np.clip(v, 0, 255).astype(np.uint8)

    else:
        transformed_bgr = bgr

    # Regional Blend if mask is provided
    if mask_data:
        mask_raw, _ = decode_image_or_b64(mask_data, flags=cv2.IMREAD_UNCHANGED)
        bin_mask = extract_binary_mask(mask_raw, h, w)
        if cv2.countNonZero(bin_mask) > 0:
            feathered = cv2.GaussianBlur(bin_mask, (7, 7), 2).astype(np.float32) / 255.0
            feathered_3ch = cv2.merge([feathered, feathered, feathered])
            transformed_bgr = (transformed_bgr * feathered_3ch + bgr * (1.0 - feathered_3ch)).astype(np.uint8)

    # Reattach Alpha if original had it
    if has_alpha:
        res_final = cv2.merge([transformed_bgr[:, :, 0], transformed_bgr[:, :, 1], transformed_bgr[:, :, 2], alpha])
    else:
        res_final = transformed_bgr

    res = encode_image_to_b64_and_file(res_final, output_path)
    res["mode"] = effective_mode
    res["prompt"] = prompt
    return res


