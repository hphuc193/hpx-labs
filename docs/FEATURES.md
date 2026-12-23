# Bảng tính năng HPX labs

Tài liệu này liệt kê các tính năng có trong giao diện của **HPX labs**. Những phần chỉ có trong mã nguồn mà chưa có giao diện được ghi riêng ở [mục 7](#7-chưa-có-trong-giao-diện).

---

## 1. Công cụ Xử lý Hình ảnh & Image Studio (Image Tools & Studio)
| Tính năng | Trạng thái | Ghi chú & Thư viện sử dụng |
|---|---|---|
| **Image Editor Studio** | Đã triển khai | Canvas tương tác, zoom/pan, cắt theo tỷ lệ, quản lý lớp, watermark kéo thả & xoay, lặp lưới, 15 bộ lọc phong cách, đồ thị màu, cọ vẽ, lưu dự án `.hptimg`, xuất PNG/JPG/WebP |
| AI Studio trong Image Editor | Đã triển khai | Xóa vật thể (OpenCV inpainting) và chỉnh sửa theo câu lệnh hoặc 1-Click, chạy cục bộ |
| Chuyển đổi định dạng ảnh (PNG, JPG, WebP, BMP, TIFF, ICO) | Đã triển khai | Hỗ trợ chất lượng nén, bảo toàn kênh trong suốt (Alpha channel) |
| Nén tối ưu dung lượng ảnh (JPEG, PNG, WebP) | Đã triển khai | Cho phép chọn thanh trượt chất lượng & tính tỷ lệ giảm dung lượng |
| Chỉnh sửa ảnh cơ bản (Resize, Crop, Rotate, Flip) | Đã triển khai | Giữ nguyên tỷ lệ khung hình hoặc nhập kích thước tùy chỉnh |
| Bộ lọc màu & Hiệu ứng (Brightness, Contrast, Saturation, Blur, Sharpen, Grayscale) | Đã triển khai | Dùng Pillow & OpenCV |
| Tách nền AI (Background Removal) | Đã triển khai | Chạy cục bộ bằng `rembg`; cần mạng để tải mô hình trong lần dùng đầu tiên |
| Thay nền bằng màu | Đã triển khai | Chọn màu hex cho nền mới sau khi tách nền |
| Đóng dấu bản quyền (Watermark) chuẩn Unicode | Đã triển khai | Hỗ trợ tiếng Việt đầy đủ (UTF-8 font resolver), góc xoay tùy chỉnh, chế độ lặp lưới (Tiled) |
| Trích xuất bảng màu ảnh (Color Palette Extraction) | Đã triển khai | Trích xuất 5-8 màu chủ đạo và mã HEX/RGB |
| Xem & Xóa siêu dữ liệu ảnh (EXIF Metadata) | Đã triển khai | Bảo vệ quyền riêng tư khi chia sẻ ảnh |
| Chuyển đổi Image sang Base64 & ngược lại | Đã triển khai | Hỗ trợ xem trước và sao chép vào clipboard |

---

## 2. Công cụ PDF & Tài liệu (PDF & Document Tools)
| Tính năng | Trạng thái | Ghi chú & Thư viện sử dụng |
|---|---|---|
| Ghép tệp PDF (Merge PDF) | Đã triển khai | Ghép nhiều tệp PDF theo thứ tự tùy chỉnh |
| Tách tệp PDF (Split PDF) | Đã triển khai | Tách theo khoảng trang hoặc tách từng trang riêng biệt |
| Trích xuất & Sắp xếp lại trang PDF | Đã triển khai | Lưới ảnh thu nhỏ: kéo thả đổi thứ tự, xoay 90°, xóa/khôi phục trang |
| Đóng dấu chữ chìm PDF (Watermark) | Đã triển khai (v1.5.0) | Chữ chéo trang, độ mờ/màu/cỡ chữ, font Unicode được subset |
| Đánh số trang PDF | Đã triển khai (v1.5.0) | 6 vị trí, định dạng "{n} / {total}", "Trang {n}"…, số bắt đầu |
| Chuyển đổi Ảnh sang PDF (Images to PDF) | Đã triển khai | Ghép nhiều ảnh thành 1 tài liệu PDF chất lượng cao |
| Chuyển đổi PDF sang Ảnh (PDF to Images) | Đã triển khai | Xuất các trang PDF ra định dạng PNG/JPG sắc nét |
| Nén & Tối ưu hóa PDF | Đã triển khai | 4 mức (lossless/light/balanced/strong): nén lại ảnh nhúng + tối ưu cấu trúc; giữ bản gốc nếu không nhỏ hơn |
| Đặt & Gỡ mật khẩu bảo vệ PDF | Đã triển khai | Mã hóa bảo vệ tài liệu; chỉ gỡ khi người dùng cung cấp mật khẩu hợp lệ |
| Trích xuất văn bản từ PDF (Text Extraction) | Đã triển khai | Trích xuất toàn bộ nội dung text sạch ra tệp TXT |

---

## 3. Công cụ Âm thanh & Video (Audio & Video)
| Tính năng | Trạng thái | Ghi chú & Thư viện sử dụng |
|---|---|---|
| Chuyển đổi định dạng Video (MP4, WebM, MKV, MOV, AVI) | Đã triển khai | Dùng FFmpeg đi kèm bộ cài |
| Nén video & Thay đổi độ phân giải (1080p, 720p, 480p) | Đã triển khai | CRF thông minh giúp giảm dung lượng tối đa |
| Cắt video (Trim Video) | Đã triển khai | Chọn mốc thời gian bắt đầu và kết thúc chính xác |
| Trích xuất âm thanh từ video | Đã triển khai | Xuất ra MP3, WAV, AAC, FLAC |
| Tạo ảnh động GIF từ đoạn video | Đã triển khai | Tối ưu bảng màu GIF chất lượng cao |
| Trích xuất khung hình video (Snapshot) | Đã triển khai | Chụp khung hình tại mốc thời gian chỉ định |
| Tắt âm thanh (Remove Audio track) | Đã triển khai | Tùy chọn khi chuyển đổi video |
| Chuyển đổi âm thanh (MP3, WAV, FLAC, OGG, AAC) | Đã triển khai | Thay đổi bitrate và sample rate tùy biến |
| Cắt tệp âm thanh (Trim Audio) | Đã triển khai | Cắt theo mốc bắt đầu và thời lượng |
| Lọc nhiễu & tăng âm lượng | Đã triển khai | Chạy cục bộ bằng FFmpeg |
| Giọng nói thành văn bản (`.txt`, `.srt`, `.vtt`, `.json`) | Đã triển khai | Google Speech (mặc định, cần mạng), Whisper offline (`faster-whisper`), Whisper Cloud (Groq/OpenAI, cần API key) |
| Văn bản thành giọng nói | Đã triển khai | Giọng Google (mặc định, cần mạng) hoặc Windows SAPI5 (ngoại tuyến) |
| Nhân bản giọng nói | Đã triển khai | Engine mặc định phân tích mẫu giọng trên máy nhưng gửi văn bản tới Microsoft Edge TTS (dự phòng: Google); chuyển giọng từ bản ghi âm (speech-to-speech) chạy cục bộ; ElevenLabs cần mạng và API key |

---

## 4. Tiện ích Tệp tin (File Utilities)
| Tính năng | Trạng thái | Ghi chú & Thư viện sử dụng |
|---|---|---|
| Đổi tên tệp hàng loạt (Batch Rename) | Đã triển khai | Đánh số thứ tự, tìm & thay thế, tiền tố/hậu tố, đổi kiểu chữ; xem trước và hoàn tác |
| Tính toán mã băm tệp tin (SHA-256, SHA-512, MD5, SHA-1) | Đã triển khai | Tính toán theo luồng không tốn RAM; cảnh báo độ an toàn đối với MD5/SHA-1 |
| Phân tích dung lượng thư mục & Tìm tệp lớn | Đã triển khai | Thống kê thư mục và liệt kê các tệp chiếm nhiều dung lượng |
| Tìm tệp tin trùng lặp (Duplicate File Finder) | Đã triển khai | So sánh nội dung bằng SHA-256; chuyển bản thừa bạn chọn vào Thùng rác, luôn giữ ít nhất một bản mỗi nhóm |
| So sánh văn bản (Text Diff Viewer) | Đã triển khai | So sánh từng dòng giữa hai đoạn văn bản |

---

## 5. Công cụ Nhà phát triển (Developer Tools)
| Tính năng | Trạng thái | Ghi chú & Thư viện sử dụng |
|---|---|---|
| **WCAG 2.1 Color Contrast Checker** | Đã triển khai | Tính toán tỷ lệ tương phản chuẩn xác theo công thức độ chói tương đối, kiểm tra mức độ đáp ứng AA / AAA cho chữ thường, chữ lớn và UI kèm xem trước cỡ chữ thực tế |
| **Data Visualization Mini Studio** | Đã triển khai | Vẽ biểu đồ cột hoặc đường (SVG) từ dữ liệu CSV (nhãn, giá trị) |
| Định dạng & Xác thực JSON (Format, Minify, Validate) | Đã triển khai | Đánh dấu lỗi cú pháp chi tiết |
| Chuyển đổi JSON <-> YAML | Đã triển khai | Chuyển đổi hai chiều chính xác |
| Chuyển đổi JSON <-> CSV | Đã triển khai | Phân tích mảng đối tượng thành bảng tính |
| Định dạng SQL | Đã triển khai | Làm đẹp truy vấn SQL |
| Regex Tester, Markdown Preview, SVG Preview | Đã triển khai | Xem trước Markdown và SVG đã được làm sạch để chống XSS |
| Mã hóa & Giải mã Base64, URL | Đã triển khai | Hỗ trợ văn bản |
| Giải mã JWT (Header & Payload) | Đã triển khai | Giải mã cục bộ, cảnh báo rõ ràng không thay thế xác thực chữ ký |
| Tạo mã UUID ngẫu nhiên (v4) | Đã triển khai | Tạo nhanh danh sách UUID theo số lượng |
| Tạo mã QR (QR Code Generator) | Đã triển khai | Tùy chỉnh màu mã và màu nền, xuất ảnh PNG |
| Bảng chuyển đổi màu sắc (HEX, RGB, HSL) | Đã triển khai | Xem trước màu và sao chép nhanh |
| Chuyển đổi Unix Timestamp | Đã triển khai | Chuyển đổi thời gian Unix sang định dạng dễ đọc và ngược lại |

---

## 6. Xử lý hàng loạt & Quy trình tự động (Batch & Workflows)
| Tính năng | Trạng thái | Ghi chú |
|---|---|---|
| Bộ điều phối hàng loạt (Universal Batch Processing) | Đã triển khai | 14 thao tác, chạy song song, tiến trình từng tệp, dừng, thử lại tệp lỗi, xuất báo cáo CSV |
| Xây dựng quy trình tự động (Visual Workflow Builder) | Đã triển khai | Ghép chuỗi các bước xử lý (VD: Tách nền -> Resize -> Đổi WebP) |
| Lưu & Tải kịch bản quy trình (Workflow Presets) | Đã triển khai | Lưu cục bộ; nhập/xuất `.hpxflow.json` (mật khẩu không bao giờ được lưu) |
| Động cơ pipeline phía Python (`pipeline:run`) | Đã triển khai (v1.5.0) | Chạy nhiều bước trên 1 tệp trong thư mục tạm, tự dọn dẹp, báo lỗi theo bước |
| Mẫu quy trình có sẵn | Đã triển khai (v1.5.0) | Ảnh thương mại điện tử, mạng xã hội, ảnh web, chia sẻ PDF, podcast |

---

## 7. Chưa có trong giao diện
| Tính năng | Trạng thái | Ghi chú |
|---|---|---|
| Nén & Giải nén ZIP | Chỉ có ở bộ xử lý | Có hàm xử lý trong Python (chống Zip-Slip), chưa có màn hình sử dụng |
| Media Contact Sheet | Chỉ có ở bộ xử lý | Có hàm tạo bảng khung hình video, chưa có màn hình sử dụng |
| Nhận diện chữ viết (OCR) | Chưa triển khai | Trang Cài đặt chỉ kiểm tra máy có Tesseract hay không |
| Video Editor Studio nhiều track, Diagram Studio | Không có trong bản hiện tại | |
