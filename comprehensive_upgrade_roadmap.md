# HPX labs — Lộ trình Nâng cấp Toàn diện (v1.5.0)

> Tài liệu này được lập sau khi kiểm toán toàn bộ mã nguồn v1.4.1 (Electron main/preload, renderer React, Python worker và các service). Mỗi mục ghi rõ **vấn đề thực tế đã phát hiện** → **giải pháp** → **trạng thái**.

---

## 1. Kết quả kiểm toán — Các lỗi & điểm yếu thực tế

| # | Mức độ | Vấn đề phát hiện | Bằng chứng trong mã v1.4.1 |
|---|---|---|---|
| A1 | 🔴 Nghiêm trọng | **Kéo-thả tệp không hoạt động** trên Electron ≥ 32 (đang dùng Electron 41): `File.path` đã bị gỡ bỏ, nên vùng thả chỉ nhận được *tên tệp*, không có đường dẫn. | `FileDropZone.tsx`: `f.path \|\| f.name` |
| A2 | 🔴 Nghiêm trọng | **Ghi đè tệp đầu ra âm thầm**: cài đặt `overwriteAction` tồn tại nhưng không được áp dụng ở đâu; chạy 2 lần cùng tác vụ sẽ ghi đè kết quả cũ, thậm chí có thể ghi đè tệp nguồn nếu hậu tố rỗng. | `index.cjs` không kiểm tra `output_path` |
| A3 | 🟠 Cao | **Mỗi tác vụ khởi động một tiến trình Python mới** (~3 giây import Pillow/OpenCV/PyMuPDF/pydub…). Batch 100 ảnh mất thêm ~5 phút chỉ để khởi động. | `task:execute` → `spawn(python …)` cho từng tác vụ |
| A4 | 🟠 Cao | **Không thể hủy tác vụ** đang chạy (video dài, phiên âm, tách nền). | Không có IPC hủy, không giữ tham chiếu tiến trình |
| A5 | 🟠 Cao | **`maxParallelTasks` không có tác dụng**: Batch chạy tuần tự, không có hàng đợi. | `BatchProcessingScreen.tsx` vòng `for … await` |
| A6 | 🟠 Cao | **Workflow bỏ qua lỗi**: kết quả `success:false` không bị kiểm tra nên bước sau chạy trên tệp không tồn tại, báo "thành công". Tệp trung gian `_step1_nobg.png`… rác để lại cạnh tệp gốc. Preset cứng, không tự tạo được. | `WorkflowsScreen.tsx` |
| A7 | 🟡 Trung bình | **Màn hình Cài đặt "giả"**: trạng thái hệ thống luôn "Hoạt động tốt", nút dọn cache chỉ `alert()`, các toggle không lưu. `system:info` trả về `True` cố định. | `SettingsScreen.tsx`, `worker.py` |
| A8 | 🟡 Trung bình | Lịch sử tác vụ **poll mỗi 3 giây**, ghi đĩa đồng bộ mỗi tác vụ; không tìm kiếm/lọc/xóa từng mục; tên hành động hiển thị thô (`image:convert`). | `App.tsx`, `index.cjs` |
| A9 | 🟡 Trung bình | Thả tệp ở Trang chủ chỉ chuyển màn hình, **tệp bị mất** — người dùng phải chọn lại. | `HomeScreen.tsx` |
| A10 | 🟡 Trung bình | Backend đã có **Sắp xếp/xoay trang PDF** và **Gỡ mật khẩu PDF** nhưng giao diện không có. | `pdf_ops.rotate_and_organize_pdf`, `unlock_pdf` |
| A11 | 🟡 Trung bình | Nén PDF chỉ dọn luồng đối tượng, **không nén ảnh nhúng** → hầu như không giảm dung lượng với PDF scan. | `compress_pdf` |
| A12 | 🟢 Thấp | Các class `animate-fade-in`, `animate-in fade-in zoom-in-95` được dùng khắp nơi nhưng **không được định nghĩa** (không cài tailwindcss-animate). | `index.css` |
| A13 | 🟢 Thấp | Command Palette không điều hướng bằng bàn phím (↑/↓/Enter), tìm kiếm không bỏ dấu tiếng Việt. | `CommandPalette.tsx` |
| A14 | 🟢 Thấp | Lỗi render một màn hình làm sập toàn bộ ứng dụng (không có Error Boundary). Không lưu vị trí/kích thước cửa sổ; mở 2 lần tạo 2 cửa sổ. | `main.tsx`, `index.cjs` |

---

## 2. Kế hoạch nâng cấp v1.5.0

### 2.1. Lõi xử lý (Core Engine)
- [x] **Worker Pool Python bền vững**: giữ tiến trình worker sống, giao tiếp JSON-lines, số worker = `maxParallelTasks`, tự tắt khi nhàn rỗi 3 phút, tự khởi động lại khi lỗi. Tác vụ thứ 2 trở đi chạy gần như tức thì.
- [x] **Hàng đợi & Hủy tác vụ**: `api.cancelTask(id)` dừng đúng worker đang chạy (kill cây tiến trình kể cả FFmpeg con), tác vụ trong hàng đợi bị hủy ngay.
- [x] **Chống ghi đè đầu ra**: áp dụng `overwriteAction` (`rename` → tự thêm ` (1)`, ` (2)`…), luôn chặn ghi đè tệp nguồn.
- [x] **Sửa kéo-thả** bằng `webUtils.getPathForFile` qua preload.
- [x] **Sự kiện đẩy (push)** thay cho poll: `task:active` (tác vụ đang chạy, tiến trình) và `history:update`, lịch sử lưu đĩa có debounce.
- [x] **Thanh tiến trình Taskbar Windows** + **thông báo hệ thống** khi tác vụ dài (> 8 giây) hoàn tất lúc cửa sổ không được focus.
- [x] **Single-instance** + **lưu vị trí/kích thước cửa sổ**.
- [x] **Thùng rác an toàn**: `shell.trashItem` (có thể khôi phục) cho Duplicate Finder.

### 2.2. Python Services
- [x] `system:diagnostics` thật: kiểm tra FFmpeg/FFprobe (phiên bản), Pillow, OpenCV, PyMuPDF, pypdf, rembg, faster-whisper, Tesseract… bằng `find_spec` (không import nặng).
- [x] `pipeline:run` — **động cơ quy trình** chạy chuỗi bước trên một tệp trong thư mục tạm, kiểm tra từng bước, dọn tệp trung gian, báo tiến trình theo bước.
- [x] `pdf:thumbnails` (ảnh thu nhỏ trang), `pdf:organize` hỗ trợ **sắp xếp lại thứ tự**, `pdf:watermark`, `pdf:page_numbers`, `pdf:compress` với **nén lại ảnh nhúng** theo mức (nhẹ/cân bằng/mạnh).
- [x] Import trì hoãn (lazy) các module nặng trong worker.

### 2.3. Tính năng mới
- [x] **Task Center** trên Header: danh sách tác vụ đang chạy/hàng đợi, % tiến trình, nút hủy.
- [x] **Toast notifications** toàn cục.
- [x] **Smart Drop** trên Trang chủ: thả tệp → đề xuất công cụ phù hợp → tệp được chuyển thẳng vào công cụ.
- [x] **PDF Page Organizer** trực quan (thumbnail, kéo đổi thứ tự, xoay, xóa) + tab Gỡ mật khẩu, Đóng dấu, Đánh số trang.
- [x] **Workflow Builder** tự tạo: chọn bước từ thư viện, cấu hình tham số, sắp xếp, lưu/xuất/nhập preset JSON.
- [x] **Batch 2.0**: 12+ thao tác (ảnh, PDF, video, âm thanh, hash), tham số tùy chỉnh, chạy song song, hủy, thử lại lỗi, thống kê dung lượng tiết kiệm, xuất báo cáo CSV.
- [x] **Lịch sử 2.0**: tìm kiếm, lọc theo trạng thái/nhóm, nhãn thân thiện, xóa từng mục, thống kê, mở tệp kết quả.
- [x] **Công cụ yêu thích & gần đây** trên Trang chủ; phím tắt `Ctrl+1…9` chuyển nhanh.

### 2.4. Giao diện & Trải nghiệm
- [x] Định nghĩa animation thiếu, focus ring khả truy cập, tôn trọng `prefers-reduced-motion`.
- [x] Sidebar chia nhóm (Studio / Công cụ / Tự động hóa / Hệ thống), hiển thị số tác vụ đang chạy.
- [x] Command Palette 2.0: điều hướng bàn phím, tìm không dấu, lệnh hành động (đổi theme, ngôn ngữ, xóa lịch sử).
- [x] Error Boundary cho từng màn hình, có nút thử lại.
- [x] Cài đặt thật: chẩn đoán hệ thống, dọn tệp tạm thật, chính sách ghi đè, thông báo hệ thống, xuất/nhập cài đặt.

### 2.5. Chất lượng
- [x] Unit test mới cho pipeline, PDF tools, chẩn đoán và giao thức worker liên tục.
- [x] Cập nhật README, CHANGELOG, FEATURES, phiên bản 1.5.0.

---

## 3. Định hướng sau v1.5.0 (chưa thực hiện)
- OCR tiếng Việt (Tesseract `vie` / PaddleOCR) cho PDF scan.
- Upscale ảnh Real-ESRGAN (ONNX, GPU tùy chọn).
- Đóng gói macOS (dmg) & Linux (AppImage); tự động cập nhật (electron-updater) qua GitHub Releases.
- Ký số mã (code signing) bản cài Windows để tránh cảnh báo SmartScreen.
