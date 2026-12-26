# Chính Sách Bảo Mật & Quyền Riêng Tư (Security & Privacy Policy)

**HPX labs** được thiết kế theo triết lý **Local-First** và **Privacy by Default**.

## 1. Phạm vi xử lý Cục bộ vs. Cloud API tùy chọn
- Ứng dụng **không yêu cầu** tài khoản, không chứa mã theo dõi hành vi (telemetry) hay quảng cáo.
- Toàn bộ các tác vụ Word, Excel, PowerPoint, OCR, xử lý hình ảnh, AI Inpainting, tách nền (`rembg`), PDF, chuyển đổi video/âm thanh, tính mã băm và công cụ lập trình viên chạy **100% cục bộ** trên máy người dùng.
- Các dịch vụ đám mây (Google Speech, giọng Google, Groq/OpenAI Whisper, ElevenLabs, Microsoft Edge TTS) chỉ được gọi khi bạn dùng công cụ giọng nói. **Google Speech và giọng Google là lựa chọn mặc định** của hai công cụ đó, còn nhân bản giọng nói tích hợp gửi văn bản tới Microsoft Edge TTS. Muốn giữ mọi thứ trên máy, chọn Whisper offline và giọng Windows.
- Khi người dùng nhập API Key cá nhân (Groq, OpenAI, ElevenLabs), khóa được mã hóa cục bộ bằng **Windows DPAPI thông qua Electron `safeStorage`**, không lưu dưới dạng văn bản thuần vào `localStorage` hay tệp lịch sử tác vụ (`history.json` tự động che dấu `***REDACTED***` cho mọi trường `api_key`, `password`, `token`, `secret`).

- **Cập nhật:** bản cài đặt hỏi GitHub Releases khi mở và mỗi 4 giờ, tải bản mới qua HTTPS và đối chiếu mã SHA-512 trong `latest.yml` trước khi cài. Ứng dụng chưa có chữ ký số nên không kiểm tra được chữ ký nhà phát hành. Có thể tắt trong Cài đặt.

- **Vùng tai thỏ:** khi bật, ứng dụng đọc vị trí con trỏ và trạng thái nút chuột trái để biết lúc bạn kéo tệp tới gần; không ghi lại gì và không theo dõi bàn phím. Bộ nhớ tạm chỉ được đọc khi bạn mở mục Tiện ích, bấm dán hoặc chụp màn hình. Danh sách kệ tệp nằm trong `notch-shelf.json`, ảnh chụp và ảnh dán nằm trong `notch-files`, tự xóa sau 7 ngày nếu không còn trên kệ, đều ở thư mục dữ liệu ứng dụng.

## 2. Cách ly tiến trình & Chống XSS / Command Injection
- **Electron Sandbox & Context Isolation:** Bật `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, chặn điều hướng trái phép (`will-navigate`) và chỉ cho phép mở liên kết `https://` ngoài trình duyệt hệ thống (`setWindowOpenHandler`).
- **Content-Security-Policy (CSP):** Bản phát hành áp dụng CSP nghiêm ngặt (`script-src 'self'`), loại bỏ inline script và làm sạch mã SVG (`sanitizeSvg`) trước khi hiển thị xem trước để chống XSS.
- **Safe Subprocess Execution & Stdin Pipe:** Toàn bộ lệnh gọi FFmpeg và Python Worker truyền mảng đối số (tuyệt đối không dùng `shell: true`). Dữ liệu tác vụ giữa Electron Main và Python Worker được truyền qua đường ống chuẩn (`stdin --stdin`) thay vì ghi payload chứa mật khẩu hay API key ra tham số dòng lệnh hay tệp tạm trên đĩa.
- **Safe Metadata Parsing:** Phân tích tốc độ khung hình video sử dụng `fractions.Fraction` thay cho `eval()`.

## 3. Phòng Chống Lỗ Hổng Lưu Trữ (Zip Slip Defense)
- Khi giải nén tệp ZIP, `services/file_utilities/file_ops.py` kiểm tra và chuẩn hóa đường dẫn từng phần tử; mọi đường dẫn tìm cách thoát khỏi thư mục đích (`../` hoặc `..\`) đều bị từ chối ngay lập tức.

## 4. An Toàn Dữ Liệu Tệp Gốc
- Mặc định, HPX labs không ghi đè trực tiếp tệp gốc của người dùng; các tệp xuất mới sử dụng tên riêng hoặc hậu tố cấu hình.
