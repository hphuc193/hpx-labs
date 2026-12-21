# HPX labs

> **Bộ công cụ xử lý tệp tin tất-cả-trong-một (All-in-one Desktop File Utility) — Miễn phí, Local-First, Riêng tư & Đầy đủ công cụ thực tế.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Platform: Windows](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D6.svg)](#)
[![Release](https://img.shields.io/badge/Version-v1.5.0-black.svg)](#)

---

## 🌟 Nguyên tắc cốt lõi
1. **Miễn phí & Mã nguồn mở**: Không tài khoản bắt buộc, không quảng cáo, không theo dõi (telemetry).
2. **Xử lý Cục bộ mặc định (Local-First)**: Ảnh, PDF, video, âm thanh, mã băm (hash), và công cụ lập trình viên chạy trực tiếp trên máy của bạn.
3. **API Cloud tùy chọn minh bạch**: Các tính năng nâng cao tùy chọn (Google Speech Pro, Whisper Cloud qua Groq/OpenAI, ElevenLabs Deep Voice Clone, Microsoft Edge TTS) chỉ gửi dữ liệu khi bạn chủ động chọn engine tương ứng. API Key do bạn tự nhập được mã hóa cục bộ qua Windows DPAPI (`Electron safeStorage`).
4. **An toàn quy trình & dữ liệu**: Không ghi đè tệp nguồn mặc định, bảo vệ chống Command Injection, Zip-Slip và XSS.

---

## 🛠️ Danh mục tính năng

### 1. Image Editor Studio & Xử lý Hình ảnh
- **Image Editor Studio**: Chỉnh sửa đa lớp, đồ thị đường cong HSL chéo từng kênh màu, 36+ bộ lọc màu trực quan, chèn văn bản tùy chỉnh, cắt xén khóa tỷ lệ, vẽ cọ/hình học, watermark kéo thả & **Xóa vật thể bằng AI (AI Inpaint)** + **Chỉnh sửa AI theo câu lệnh & 1-Click**.
- **Image Tools**: Chuyển đổi định dạng (PNG, JPG, WebP, BMP, TIFF, ICO), nén tối ưu dung lượng, tách nền AI cục bộ (`rembg`), trích xuất bảng màu, soi & xóa siêu dữ liệu EXIF, Image <-> Base64.

### 2. Công cụ PDF & Tài liệu
- Ghép tệp PDF (Merge), tách trang (Split), **sắp xếp/xoay/xóa trang bằng ảnh thu nhỏ kéo thả**.
- **Đóng dấu chữ chìm** (hỗ trợ tiếng Việt), **đánh số trang** (vị trí & định dạng tùy chọn).
- Chuyển đổi qua lại Images <-> PDF, **nén PDF 4 mức** (nén lại ảnh nhúng, giảm tới ~50%), đặt/gỡ mật khẩu PDF và trích xuất văn bản.

### 3. Audio & Video Studio (FFmpeg & AI Speech)
- **Audio Tools**:
  - **Chuyển giọng nói thành văn bản (Audio/Video to Text)**: Hỗ trợ Google Speech Pro (miễn phí), Whisper Cloud AI (Groq/OpenAI) và Whisper Offline (`faster-whisper`), xuất `.txt`, `.srt`, `.vtt` kèm thanh tiến trình thời gian thực.
  - **Nhân bản giọng nói AI (Voice Cloning)**: Offline Neural Acoustic Clone & ElevenLabs Cloud Clone, chuyển văn bản thành giọng nói (TTS).
  - Cắt ghép, chuyển đổi định dạng (MP3, WAV, FLAC, OGG, AAC) và lọc nhiễu/chuẩn hóa âm lượng.
- **Media Tools**: Chuyển đổi video (MP4, WebM, MKV, MOV), nén CRF, cắt đoạn, trích xuất âm thanh, xuất GIF chất lượng cao (`palettegen`), trích xuất khung hình & Contact Sheet.

### 4. Tiện ích Tệp tin & Lập trình viên
- **File Utilities**: Đổi tên hàng loạt (Regex/số thứ tự/xem trước), nén & giải nén ZIP (chống Zip-Slip), tính mã băm SHA-256/SHA-512/MD5/SHA-1 theo luồng, phân tích dung lượng thư mục, tìm tệp trùng lặp (SHA-256), so sánh văn bản (Diff).
- **Developer Tools**: JSON/YAML/CSV/SQL Formatter, JWT Decoder cục bộ, Regex Tester, Markdown & SVG Preview (đã làm sạch XSS), Base64/URL Codec, UUID v4, QR Code Generator, Color Contrast WCAG 2.1, Timestamp.
- **Batch & Workflows**: Xử lý hàng loạt song song (14 thao tác ảnh/PDF/video/âm thanh), dừng/thử lại tệp lỗi, xuất báo cáo CSV; trình dựng quy trình nhiều bước với mẫu có sẵn, nhập/xuất `.hpxflow.json`.

### 5. Trải nghiệm & Nền tảng (v1.5.0)
- **Bộ xử lý Python thường trực** (worker pool): tác vụ sau lần đầu chạy tức thì thay vì khởi động lại Python mỗi lần; hàng đợi, giới hạn song song và **hủy tác vụ** thực sự.
- **Không bao giờ ghi đè tệp gốc**; tệp kết quả trùng tên được tự đổi tên / hỏi / ghi đè theo cài đặt.
- **Thả tệp thông minh** ở trang chủ (hoặc mở tệp bằng HPX từ Explorer) → gợi ý công cụ phù hợp.
- Trung tâm tác vụ, thông báo Windows, tiến trình trên taskbar, Command Palette điều khiển bằng bàn phím, yêu thích & công cụ gần đây.
- Kiểm tra hệ thống thực tế (Python, FFmpeg, thư viện), dọn tệp tạm, sao lưu/khôi phục cài đặt.
- Tìm tệp trùng lặp → chuyển vào Thùng rác (có thể khôi phục); hoàn tác đổi tên hàng loạt.

---

## 🚀 Hướng dẫn Cài đặt & Phát triển

### Yêu cầu môi trường phát triển
1. **Node.js** (>= 20.x) và npm.
2. **Python** 3.10+ với các gói trong `requirements.txt`:
   ```bash
   pip install -r requirements.txt
   ```
3. **FFmpeg & FFprobe** có sẵn trong `PATH` (hoặc đặt trong `build/bin/` khi đóng gói).

### Các lệnh thường dùng
```bash
# 1. Cài đặt dependencies Node.js
npm install

# 2. Chạy ở chế độ phát triển (Development)
npm run dev

# 3. Kiểm tra kiểu dữ liệu TypeScript & Build giao diện
npm run typecheck
npm run build

# 4. Chạy kiểm thử tự động (Unit & Integration Tests)
npm test
npm run test:integration

# 5. Đóng gói bản cài đặt Windows hoàn chỉnh (Installer NSIS + Portable)
npm run package:installer
```

---

## 📄 Giấy phép
Phát hành theo giấy phép [MIT License](LICENSE).
