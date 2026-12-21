# Bảng Tính Năng HPhuc Toolkit (Feature Matrix)

Tài liệu này ghi nhận đầy đủ trạng thái các tính năng của bộ công cụ **HPhuc Toolkit** theo các tiêu chuẩn nghiêm ngặt:
- **Đã triển khai & Kiểm thử (Implemented & Tested)**
- **Đã triển khai, đang kiểm thử hoàn thiện (Implemented & Verification in progress)**
- **Một phần (Partially Implemented)**
- **Bị khóa do thiếu phụ thuộc môi trường (Blocked by missing dependency)**
- **Chưa triển khai (Not implemented)**

---

## 1. Công cụ Xử lý Hình ảnh & Image Studio (Image Tools & Studio)
| Tính năng | Trạng thái | Ghi chú & Thư viện sử dụng |
|---|---|---|
| **Image Editor Studio** | Đã triển khai | Workspace canvas tương tác, zoom/pan, crop tỷ lệ khóa, quản lý layer, watermark trực quan kéo thả & xoay, tiled repeat, bộ lọc màu thời gian thực, brush/arrow vẽ tự do, lưu `.hptimg`, xuất PNG/JPG/WebP |
| Chuyển đổi định dạng ảnh (PNG, JPG, WebP, BMP, TIFF, ICO) | Đã triển khai | Hỗ trợ chất lượng nén, bảo toàn kênh trong suốt (Alpha channel) |
| Nén tối ưu dung lượng ảnh (JPEG, PNG, WebP) | Đã triển khai | Cho phép chọn thanh trượt chất lượng & tính tỷ lệ giảm dung lượng |
| Chỉnh sửa ảnh cơ bản (Resize, Crop, Rotate, Flip) | Đã triển khai | Giữ nguyên tỷ lệ khung hình hoặc nhập kích thước tùy chỉnh |
| Bộ lọc màu & Hiệu ứng (Brightness, Contrast, Saturation, Blur, Sharpen, Grayscale) | Đã triển khai | Dùng Pillow & OpenCV |
| Tách nền AI (Background Removal) | Đã triển khai | Sử dụng thư viện `rembg` cục bộ 100%, không cần kết nối mạng |
| Thay nền màu hoặc nền ảnh tùy chỉnh | Đã triển khai | Hỗ trợ chọn màu hex hoặc tệp ảnh nền mới |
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
| Nhận diện chữ viết OCR (Tesseract / EasyOCR) | Phụ thuộc | Tự động phát hiện nếu hệ thống có Tesseract |

---

## 3. Công cụ Âm thanh, Video & Video Studio (Audio, Video & Video Studio)
| Tính năng | Trạng thái | Ghi chú & Thư viện sử dụng |
|---|---|---|
| **Video Editor Studio** | Đã triển khai | Màn hình xem trước với timecode HUD, Multi-track Timeline (Video 1 & Audio 1), kéo clip, In/Out Trim handles, Split at playhead, Clip volume/mute, Text Overlay, tích hợp xuất video FFmpeg |
| **Media Contact Sheet Generator** | Đã triển khai | Tạo bảng tổng hợp storyboard khung hình video theo lưới tự động, nhãn thời gian HUD |
| Chuyển đổi định dạng Video (MP4, WebM, MKV, MOV, AVI) | Đã triển khai | Dùng FFmpeg 8.1.2 bản quyền mở |
| Nén video & Thay đổi độ phân giải (1080p, 720p, 480p) | Đã triển khai | CRF thông minh giúp giảm dung lượng tối đa |
| Cắt video (Trim Video) | Đã triển khai | Chọn mốc thời gian bắt đầu và kết thúc chính xác |
| Trích xuất âm thanh từ video | Đã triển khai | Xuất ra MP3, WAV, AAC, FLAC |
| Tạo ảnh động GIF từ đoạn video | Đã triển khai | Tối ưu bảng màu GIF chất lượng cao |
| Trích xuất khung hình video (Snapshot / Frame Extraction) | Đã triển khai | Chụp frame tại giây chỉ định hoặc theo chu kỳ |
| Tắt âm thanh (Remove Audio track) | Đã triển khai | Giữ nguyên video gốc không nén lại (stream copy) |
| Chuyển đổi âm thanh (MP3, WAV, FLAC, OGG, AAC) | Đã triển khai | Thay đổi bitrate và sample rate tùy biến |
| Cắt ghép tệp âm thanh (Trim Audio) | Đã triển khai | Cắt các đoạn âm thanh nhanh chóng |

---

## 4. Tiện ích Tệp tin (File Utilities)
| Tính năng | Trạng thái | Ghi chú & Thư viện sử dụng |
|---|---|---|
| Đổi tên tệp hàng loạt (Batch Rename) | Đã triển khai | Đánh số thứ tự, tìm & thay thế chuỗi, thêm tiền tố/hậu tố, ngày tháng, xem trước thời gian thực |
| Nén & Giải nén tệp lưu trữ ZIP | Đã triển khai | Bảo vệ chống lỗ hổng Zip-Slip, xử lý an toàn đường dẫn |
| Tính toán mã băm tệp tin (SHA-256, SHA-512, MD5, SHA-1) | Đã triển khai | Tính toán theo luồng không tốn RAM; cảnh báo độ an toàn đối với MD5/SHA-1 |
| Phân tích dung lượng thư mục & Tìm tệp lớn | Đã triển khai | Liệt kê cây thư mục và cảnh báo các tệp chiếm nhiều dung lượng |
| Tìm tệp tin trùng lặp (Duplicate File Finder) | Đã triển khai | So sánh kích thước và mã băm SHA-256 nội dung; không tự động xóa |
| So sánh văn bản (Text Diff Viewer) | Đã triển khai | So sánh trực quan sự khác biệt từng dòng giữa 2 tệp |

---

## 5. Công cụ Nhà phát triển (Developer Tools)
| Tính năng | Trạng thái | Ghi chú & Thư viện sử dụng |
|---|---|---|
| **WCAG 2.1 Color Contrast Checker** | Đã triển khai | Tính toán tỷ lệ tương phản chuẩn xác theo công thức độ chói tương đối, kiểm tra mức độ đáp ứng AA / AAA cho chữ thường, chữ lớn và UI kèm xem trước cỡ chữ thực tế |
| **Data Visualization Mini Studio** | Đã triển khai | Nhập dữ liệu CSV/JSON trực tiếp, vẽ biểu đồ Cột (Bar Chart) hoặc Đường (Line Chart) vector SVG sắc nét, hỗ trợ tải tệp SVG |
| Định dạng & Xác thực JSON (Format, Minify, Validate) | Đã triển khai | Đánh dấu lỗi cú pháp chi tiết |
| Chuyển đổi JSON <-> YAML | Đã triển khai | Chuyển đổi hai chiều chính xác |
| Chuyển đổi JSON <-> CSV | Đã triển khai | Phân tích mảng đối tượng thành bảng tính |
| Định dạng XML & SQL | Đã triển khai | Làm đẹp truy vấn SQL và tài liệu XML |
| Mã hóa & Giải mã Base64, URL | Đã triển khai | Hỗ trợ văn bản và tệp tin |
| Giải mã JWT (Header & Payload) | Đã triển khai | Giải mã cục bộ, cảnh báo rõ ràng không thay thế xác thực chữ ký |
| Tạo mã UUID ngẫu nhiên (v4) | Đã triển khai | Tạo nhanh danh sách UUID theo số lượng |
| Tạo mã QR (QR Code Generator) | Đã triển khai | Tùy chỉnh màu sắc, mức sửa lỗi, xuất ảnh PNG/SVG |
| Bảng chuyển đổi màu sắc (HEX, RGB, HSL) | Đã triển khai | Xem trước màu và sao chép nhanh |
| Chuyển đổi Unix Timestamp | Đã triển khai | Chuyển đổi thời gian Unix sang định dạng dễ đọc và ngược lại |

---

## 6. Sơ Đồ Kỹ Thuật & Động Cơ Mô Phỏng Sơ Đồ (Diagram Studio & Simulation)
| Tính năng | Trạng thái | Ghi chú |
|---|---|---|
| **Diagram Studio (Infinite Canvas)** | Đã triển khai | Canvas vô hạn với Dot Grid, thu phóng & kéo rê mượt mà, thư viện hình học Microservices & Flowchart |
| **Magnetic Ports & Orthogonal Routing** | Đã triển khai | Điểm kết nối từ tính 4 cạnh, tự động tính đường bẻ góc 90 độ và đầu mũi tên chỉ hướng |
| **Animated Diagram Engine (Mô phỏng Luồng)** | Đã triển khai | Hạt tín hiệu chuyển động dọc kết nối hoạt động, hiệu ứng glow node, điều khiển play/pause/step/speed |
| **Sơ đồ mẫu (Templates)** | Đã triển khai | Mẫu Microservices Architecture phân tán và Flowchart phê duyệt quy trình tải sẵn |
| **Lưu trữ & Xuất tệp** | Đã triển khai | Lưu và mở dự án gốc `.hptdiag`, xuất tệp vector SVG độ phân giải cao |

---

## 7. Xử lý hàng loạt & Quy trình tự động (Batch & Workflows)
| Tính năng | Trạng thái | Ghi chú |
|---|---|---|
| Bộ điều phối hàng loạt (Universal Batch Processing) | Đã triển khai | Kéo thả nhiều tệp, theo dõi tiến trình từng tệp, thử lại tệp lỗi |
| Xây dựng quy trình tự động (Visual Workflow Builder) | Đã triển khai | Ghép chuỗi các bước xử lý (VD: Tách nền -> Resize -> Đổi WebP) |
| Lưu & Tải kịch bản quy trình (Workflow Presets) | Đã triển khai | Lưu cục bộ; nhập/xuất `.hpxflow.json` (mật khẩu không bao giờ được lưu) |
| Động cơ pipeline phía Python (`pipeline:run`) | Đã triển khai (v1.5.0) | Chạy nhiều bước trên 1 tệp trong thư mục tạm, tự dọn dẹp, báo lỗi theo bước |
| Mẫu quy trình có sẵn | Đã triển khai (v1.5.0) | Ảnh thương mại điện tử, mạng xã hội, ảnh web, chia sẻ PDF, podcast |
