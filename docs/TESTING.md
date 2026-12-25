# Chiến Lược & Báo Cáo Kiểm Thử (Testing Strategy)

## 1. Mục tiêu kiểm thử
Bộ công cụ **HPX labs** tuân thủ nguyên tắc: *"Không bao giờ tuyên bố tính năng hoạt động nếu chưa được kiểm thử thực tế hoặc chưa công khai giới hạn."*

## 2. Các tầng kiểm thử (Testing Layers)

### 2.1. Kiểm thử đơn vị (Unit Tests)
- **Kiểm thử xử lý đường dẫn & Tên tệp**: Kiểm tra ký tự Unicode, dấu cách, khoảng trắng, các ký tự đặc biệt (`#`, `%`, `&`, `[`, `]`, `()`).
- **Kiểm định mã băm (Hashing Integrity)**: So sánh kết quả tính SHA-256, SHA-512, MD5 với các giá trị chuẩn (NIST vectors).
- **Kiểm định cấu trúc dữ liệu**: Phân tích JSON, XML, chuyển đổi định dạng YAML, CSV, giải mã JWT.
- **Kiểm tra an toàn lưu trữ**: Xác thực chống Zip Slip và Path Traversal.

### 2.2. Kiểm thử tích hợp (Integration Tests)
- **Xử lý ảnh thực tế**: Kiểm thử chuyển đổi PNG sang JPG, WebP, nén ảnh, tách nền với `rembg`.
- **Xử lý PDF thực tế**: Hợp nhất tệp PDF, tách trang, xoay trang, nén PDF, trích xuất văn bản với tệp mẫu thực tế.
- **Xử lý Đa phương tiện (FFmpeg)**: Chuyển đổi định dạng video, trích xuất khung hình, trích xuất âm thanh từ video clip mẫu.
- **Tiện ích tệp**: Đổi tên hàng loạt trên tập tệp tin mẫu giả lập, nén và giải nén tệp zip.

### 2.3. Kiểm thử Giao diện & Trải nghiệm (E2E / UI Verification)
- Khởi động ứng dụng Electron thành công.
- Chuyển đổi qua lại giữa tất cả các danh mục (Home, Image Tools, PDF, Media, File Utilities, Dev Tools, Batch, Workflows, History, Settings).
- Khả năng kéo thả tệp tin (Drag & Drop) vào các vùng nhận tệp.
- Chuyển đổi giao diện Sáng / Tối / Tự động theo hệ thống (Dark / Light Theme).
- Tra cứu công cụ nhanh qua Command Palette (`Ctrl+K`).

### 2.4. Mọi công cụ với tham số thật của giao diện
`tests/integration/test_tool_specs.py` chạy từng công cụ bằng tham số mặc định mà biểu mẫu tạo ra và kiểm tra bản xem trước. Chia nhỏ để chạy song song bằng biến `HPX_SPEC_PART`, ví dụ `1/3`, `2/3`, `3/3`. Cần `node`, `ffmpeg` trong `PATH`, và gói OCR tiếng Anh của Windows.

Đặt `HPX_WORKER_EXE` để chạy cùng bộ kiểm thử trên `worker.exe` đã đóng gói, và `HPX_TEST_MODELS=1` để thử cả tách nền AI (tải mô hình khoảng 170 MB). Quy trình phát hành bật cả hai và dừng lại nếu có lỗi.
