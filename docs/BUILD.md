# Hướng Dẫn Cài Đặt, Phát Triển & Đóng Gói (Build Guide)

## 1. Yêu cầu hệ thống
- **Hệ điều hành**: Windows 10/11 (64-bit) (Hỗ trợ macOS và Linux trong tương lai).
- **Node.js**: v18.0.0 trở lên (khuyến nghị v22.x LTS).
- **Python**: 3.10 trở lên (đã cài đặt `pillow`, `opencv-python`, `rembg`, `pypdf`, `pymupdf`, `pyyaml`, `qrcode`, `sqlparse`).
- **FFmpeg**: Có sẵn trên biến môi trường PATH hoặc đặt trong thư mục công cụ của ứng dụng.

## 2. Cài đặt các gói phụ thuộc
```bash
# Cài đặt các gói npm cho giao diện Desktop
npm install

# Kiểm tra môi trường Python
python -c "import PIL, rembg, pypdf, fitz, qrcode, yaml, sqlparse; print('Môi trường Python đầy đủ!')"

# Kiểm tra FFmpeg
ffmpeg -version
```

## 3. Chạy ở chế độ phát triển (Development Mode)
```bash
# Khởi động ứng dụng cùng giao diện nóng (Hot Reload)
npm run dev
```

## 4. Chạy kiểm thử tự động (Running Tests)
```bash
# Chạy bộ kiểm thử tự động toàn diện
npm test
python -m unittest discover tests/unit
python -m unittest discover tests/integration
```

## 5. Đóng gói bản phát hành Windows (Production Build)
```bash
# Biên dịch giao diện React & TypeScript
npm run build

# Đóng gói ra bản thực thi Windows độc lập (.exe)
npm run package:win
```
Tệp tin hoàn chỉnh sẽ được tạo trong thư mục `dist/` hoặc `dist-electron/` dưới dạng tệp chạy trực tiếp (Portable Executable) hoặc bộ cài đặt (Installer).
