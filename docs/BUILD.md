# Hướng Dẫn Cài Đặt, Phát Triển & Đóng Gói (Build Guide)

## 1. Yêu cầu hệ thống
- **Hệ điều hành**: Windows 10/11 (64-bit) (Hỗ trợ macOS và Linux trong tương lai).
- **Node.js**: v18.0.0 trở lên (khuyến nghị v22.x LTS).
- **Python**: 3.10 trở lên (cài thư viện bằng `pip install -r requirements.txt`).
- **FFmpeg**: Có sẵn trên biến môi trường PATH hoặc đặt trong thư mục công cụ của ứng dụng.

## 2. Cài đặt các gói phụ thuộc
```bash
# Cài đặt các gói npm cho giao diện Desktop
npm install

# Cài đặt thư viện Python
pip install -r requirements.txt

# Kiểm tra môi trường Python
python -c "import PIL, rembg, pypdf, fitz, docx, openpyxl, pptx, pdf2docx, reportlab, qrcode, yaml, sqlparse; print('Môi trường Python đầy đủ!')"

# Kiểm tra FFmpeg
ffmpeg -version
```

## 3. Chạy ở chế độ phát triển (Development Mode)
```bash
# Build giao diện rồi mở ứng dụng
npm run build
npm start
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

# Đóng gói bộ xử lý Python, giao diện, bộ cài và bản portable
pip install pyinstaller
npm run package:installer
```
Kết quả nằm trong `dist-release/`:

| Tệp | Dùng để |
|---|---|
| `HPX-labs-<phiên bản>-win-x64-setup.exe` | Bộ cài đặt |
| `HPX-labs-<phiên bản>-win-x64-portable.zip` | Bản giải nén rồi chạy |
| `win-unpacked/HPX labs.exe` | Chạy thử ngay, không cần cài |
| `latest.yml`, `*.blockmap` | Dữ liệu cho cập nhật tự động |

## 6. Phát hành và cập nhật tự động
1. Tăng `version` trong `package.json`, cập nhật `CHANGELOG.md`.
2. Đẩy tag `v<phiên bản>`. GitHub Actions build, kiểm tra và tạo bản phát hành.
3. Bản phát hành **phải có** `latest.yml` và `.blockmap`. Thiếu chúng, ứng dụng đã cài không biết có bản mới.

`apps/desktop/main/updater.cjs` chỉ bật cập nhật tại chỗ cho bản cài bằng bộ cài. Bản portable mở trang tải.
