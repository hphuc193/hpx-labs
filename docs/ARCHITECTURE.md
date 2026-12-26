# Kiến Trúc Hệ Thống HPX labs (System Architecture)

## 1. Giới thiệu tổng quan
**HPX labs** là bộ ứng dụng desktop tất-cả-trong-một (All-in-one Desktop File Utility) tập trung vào xử lý tệp tin cục bộ (Local-first), quyền riêng tư (Privacy by default), miễn phí và không phụ thuộc vào bất kỳ dịch vụ đám mây hay tài khoản bắt buộc nào.

## 2. Lựa chọn công nghệ & Đánh giá môi trường

### 2.1. Đánh giá môi trường phát triển (Environment Assessment)
- **Hệ điều hành**: Windows 11 / Windows 10 (hỗ trợ mở rộng macOS & Linux).
- **Node.js**: v22.11.0, npm 11.0.0.
- **Python**: 3.12.6 với các thư viện: `rembg` (AI background removal), `pillow`, `opencv-python`, `torch`, `torchvision`, `onnxruntime`, `pypdf`, `pymupdf`, `pyyaml`, `qrcode`, `sqlparse`, `psutil`.
- **FFmpeg / FFprobe**: 8.1.2-full_build (hỗ trợ đầy đủ bộ codec âm thanh và video phổ biến).
- **Flutter**: Flutter SDK 3.32.2 có sẵn nhưng thiếu Visual Studio C++ Native Workload (yêu cầu bộ cài ~15GB MSVC toolchain, không khả thi trên phân vùng máy hiện tại).

### 2.2. Quyết định kiến trúc (Architectural Decision)
Để đảm bảo ứng dụng chạy mượt mà, giao diện tinh tế chuẩn Material 3 Soft-minimal, hỗ trợ đầy đủ các tính năng xem trước tệp tin (video, audio, hình ảnh, tài liệu) và đóng gói ra tệp thực thi Windows độc lập (.exe):
1. **Frontend**: **Electron + React 19 + TypeScript + Vite + Tailwind CSS**.
   - Cung cấp trải nghiệm desktop native: điều khiển cửa sổ mượt mà, kéo thả tệp tin (drag-and-drop), xem trước hình ảnh/âm thanh/video trực tiếp không cần trung gian, phím tắt toàn cục, Command Palette (`Ctrl+K`), Theme sáng/tối/hệ thống, đa ngôn ngữ (Tiếng Việt & English).
2. **Task Engine & Core Services**:
   - **Python Worker (`services/python_worker/`)**: Xử lý chuyên sâu về hình ảnh (Pillow, OpenCV), tách nền AI offline (`rembg` ONNX), xử lý tài liệu PDF (PyMuPDF / PyPDF), OCR bằng Windows OCR, tạo mã QR, định dạng YAML/SQL.
   - **FFmpeg Media Engine (`services/media_processing/`)**: Xử lý video/audio (chuyển đổi định dạng, nén, cắt nối, trích xuất âm thanh/khung hình, tạo GIF).
   - **Native Node.js Utilities (`services/file_utilities/` & `services/developer_tools/`)**: Xử lý tốc độ cao cho tiện ích tệp tin (đổi tên hàng loạt, mã băm SHA-256/SHA-512, nén/giải nén ZIP chống lỗ hổng Zip Slip, tìm tệp trùng lặp, giải mã JWT, Base64).
3. **Giao tiếp IPC (Inter-Process Communication)**:
   - Giao tiếp giữa Electron Main và Python Worker thông qua luồng **stdin/stdout** với giao thức JSON có định dạng chuẩn (Structured JSON IPC).
   - Hỗ trợ cập nhật tiến trình (streaming progress updates), hủy tác vụ (cancellation), giới hạn timeout và thông báo lỗi rõ ràng.
4. **Lưu trữ cục bộ (Local Persistence)**:
   - Lịch sử tác vụ (Task History), Cài đặt (Settings), Công cụ yêu thích (Favorites), và Quy trình làm việc (Workflows) được lưu trữ cục bộ trong thư mục `%APPDATA%/HPhucToolkit/`.

## 3. Cấu trúc mô-đun
```
hphuc-toolkit/
├── apps/
│   └── desktop/                # Ứng dụng Electron & giao diện React
│       ├── main/               # Electron Main process (IPC, window, file dialogs)
│       ├── preload/            # Preload scripts (ContextBridge an toàn)
│       └── renderer/           # Giao diện người dùng React 19 + Tailwind
├── packages/
│   ├── shared_models/          # Schema và định nghĩa kiểu dữ liệu (TypeScript & Python)
│   ├── shared_ui/              # Các thành phần UI dùng chung (Buttons, Modals, Cards, Dropzones)
│   └── task_engine/            # Bộ điều phối tác vụ (Task Queue, Concurrency, Retry, Cancel)
├── services/
│   ├── python_worker/          # Script điều phối Python IPC
│   ├── image_processing/       # Xử lý hình ảnh, nén, chuyển đổi, tách nền AI
│   ├── pdf_processing/         # Hợp nhất, chia tách, nén, trích xuất trang PDF
│   ├── media_processing/       # Xử lý FFmpeg cho Video & Audio
│   ├── file_utilities/         # Đổi tên, băm hash, nén ZIP, so sánh tệp
│   └── developer_tools/        # Định dạng JSON/XML/YAML/SQL, Regex, JWT, Base64
├── assets/                     # Biểu tượng, hình minh họa
├── tests/                      # Kiểm thử Unit & Integration
└── docs/                       # Tài liệu hướng dẫn & kỹ thuật
```

## 4. Nguyên tắc bảo mật & quyền riêng tư
1. **Cục bộ mặc định**: Tệp được xử lý trên máy. Ngoại lệ là các dịch vụ giọng nói trực tuyến, liệt kê trong [SECURITY.md](SECURITY.md).
2. **An toàn tiến trình (Safe Process Execution)**: Không sử dụng ghép chuỗi shell command (không dùng `shell: true`), luôn truyền danh sách tham số đã được kiểm duyệt.
3. **Chống Path Traversal**: Kiểm tra nghiêm ngặt đường dẫn khi giải nén tệp lưu trữ ZIP và tạo tệp đầu ra.
4. **Bảo vệ tệp gốc**: Không bao giờ ghi đè tệp gốc trừ khi người dùng chỉ định rõ ràng; hỗ trợ cơ chế tự động đổi tên chống trùng lặp.

## 5. Bổ sung trong 2.0.0
- **Biểu mẫu theo mô tả:** `lib/toolSpecs.ts` khai báo tệp nhận vào, trường nhập và tham số của mỗi công cụ. `ToolPanel.tsx` dựng giao diện, xem trước và chạy từ mô tả đó.
- **Xem trước:** `services/system/preview.py` chạy đúng tác vụ thật trên tệp tạm (video và âm thanh lấy 6 giây, PDF lấy 20 trang đầu), rồi trả về ảnh trang, bảng hoặc đoạn phát thử.
- **Office:** `services/office_processing/`. Có Microsoft Office thì gọi qua COM, không có thì dùng python-docx, openpyxl và ReportLab.
- **Cập nhật:** `main/updater.cjs` dùng electron-updater với GitHub Releases, trạng thái được đẩy tới nút trên thanh tiêu đề qua `update:state`.

## 6. Vùng tai thỏ (2.1.0)
- **Cửa sổ:** `main/notch.cjs` tạo một cửa sổ trong suốt luôn nằm trên cùng, kích thước cố định và cho chuột đi xuyên qua. Vòng kiểm tra nhẹ (24 đến 90 ms) xem con trỏ và nút chuột để bật nhận chuột khi đang kéo tới gần. Hiệu ứng mở chạy hoàn toàn bằng CSS bên trong nên không phải đổi kích thước cửa sổ.
- **Hàm Windows:** `main/native.cjs` gọi user32, shell32 qua `koffi` (trạng thái nút chuột, phím nhạc, chép tệp, phát hiện toàn màn hình). Thiếu thư viện thì các phần đó tự tắt.
- **Giao diện:** trang riêng `renderer/notch.html`, mã trong `src/notch/`. `config.ts` giữ thiết lập và ô mặc định, `run.ts` chạy thao tác theo đúng mô tả trong `toolSpecs.ts`.
