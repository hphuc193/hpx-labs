# Báo Cáo Kiểm Toán & Chiến Lược Workspace (Tool Audit & Workspace Strategy)

Tài liệu này ghi nhận kết quả kiểm toán toàn diện tất cả các công cụ trong **HPhuc Toolkit** theo quy chuẩn phân loại 3 tầng (Category A, B, C), xác định luồng làm việc tối ưu và hiện trạng triển khai tương tác của từng công cụ.

---

## 1. Phân loại Chiến Lược Workspace (Workspace Categorization)

HPhuc Toolkit tuân thủ nghiêm ngặt nguyên tắc UX desktop: **không nhồi nhét canvas tương tác vào các công cụ đơn giản làm rối mắt, nhưng trang bị workspace tương tác đầy đủ cho các công cụ sáng tạo phức tạp**.

* **Category A (Dedicated Interactive Workspace):** Các công cụ cốt lõi đòi hỏi không gian làm việc tương tác chuyên sâu, canvas vô hạn hoặc timeline đa rãnh, hỗ trợ kéo thả, zoom/pan, layer, lưu/mở dự án chuyên biệt.
* **Category B (Enhanced Preview Workspace):** Các công cụ xử lý tệp nhanh nhưng được hưởng lợi lớn từ màn hình xem trước nâng cao (so sánh trước/sau side-by-side, visual swatches, waveform, phân tích trực quan) kèm thanh điều khiển thông số chi tiết.
* **Category C (Compact Utility Workspace):** Các tiện ích đơn lẻ, xử lý hàng loạt tốc độ cao, mã băm, sinh mã. Giao diện được tối ưu tinh gọn (compact), tập trung vào hàng đợi tệp, phím tắt, bảng kết quả rõ ràng và sao chép 1 chạm.

---

## 2. Bảng Kiểm Toán Chi Tiết Từng Công Cụ (Comprehensive Tool Audit Matrix)

| STT | Tên Công Cụ / Tính Năng | Phân Loại | Hiện Trạng Workspace & Tương Tác | Trạng Thái Triển Khai | Ghi Chú & Công Nghệ |
|---|---|---|---|---|---|
| **1** | **Image Editor Studio** | **Category A** | Interactive HTML5 Canvas, Zoom (10%-500%), Pan, Crop Overlay với tỷ lệ khung hình khóa, Layer Manager, Watermark trực quan kéo thả & xoay, Tiled Pattern, cọ vẽ / mũi tên / hình học, Lưu `.hptimg`, Xuất đa định dạng | **Hoàn thành 100%** | HTML5 Canvas API + React State + Lucide Icons |
| **2** | **Video Editor Studio** | **Category A** | Preview Monitor với timecode HUD, Multi-track Timeline (Video 1, Audio 1), Kéo clip trên timeline, Trim Handles In/Out, Split tại Playhead, Clip Inspector, Text Overlay, Tích hợp FFmpeg render | **Hoàn thành 100%** | Web Video API + Canvas Waveform + FFmpeg engine |
| **3** | **Diagram Studio & Animated Diagram Engine** | **Category A** | Infinite Canvas với Dot Grid, Thư viện hình học kỹ thuật (Microservice, Database, Queue, Client, Flowchart), Kết nối từ tính port-to-port, Orthogonal Routing, Simulation Engine (hạt chuyển động, glow node, scrubber, tốc độ mô phỏng), Xuất SVG vector, Lưu `.hptdiag` | **Hoàn thành 100%** | SVG Interactive Renderer + Simulation State Engine |
| **4** | **PDF Page Organizer & Rotator** | **Category A** | Lưới trang thu nhỏ (Thumbnail grid) kéo thả sắp xếp lại trang, xoay góc 90°/180°/270°, xóa trang, trích xuất trang độc lập | **Hoàn thành 100%** | PyMuPDF (fitz) + UI tương tác |
| **5** | **Visual Workflow Builder** | **Category A** | Xây dựng chuỗi tác vụ tự động dạng node, kéo thả thứ tự xử lý, lưu/tải preset JSON, xác thực logic chuỗi | **Hoàn thành 100%** | Workflow Pipeline Engine + JSON Schema |
| **6** | **Media Contact Sheet Generator** | **Category A / B** | Workspace tạo bảng tổng hợp khung hình video (Contact Sheet/Storyboard): Tùy biến số cột, khoảng cách, thông số kỹ thuật header HUD, xem trước lưới ảnh | **Hoàn thành 100%** | FFmpeg filter `select` + `tile` + Pillow fallback |
| **7** | **Data Visualization Mini Studio** | **Category A / B** | Nhập dữ liệu CSV/JSON trực tiếp, tự động nhận diện cột số và nhãn, tùy biến biểu đồ Cột (Bar Chart) hoặc Đường (Line Chart), bảng màu, xuất SVG vector | **Hoàn thành 100%** | Vector SVG Rendering Engine nội bộ |
| **8** | **Image Filters & Watermark** | **Category B** | Chế độ đóng dấu nhanh với xem trước trực tiếp, font chữ Unicode tiếng Việt chuẩn hóa, thanh trượt bộ lọc màu, nút chuyển nhanh 1 chạm sang Image Editor Studio | **Hoàn thành 100%** | Pillow + Windows Truetype Font Resolver |
| **9** | **Image Conversion & Compression** | **Category B** | Xem trước ảnh gốc vs ảnh nén, thanh trượt tỷ lệ chất lượng nén, so sánh dung lượng thực tế và % giảm | **Hoàn thành 100%** | Pillow + WebP/JPEG encoders |
| **10** | **AI Background Removal & Replace** | **Category B** | Xem trước nền kẻ caro trong suốt (checkerboard), tùy chọn thay nền màu hex hoặc nền ảnh tùy chỉnh, tải về PNG 32-bit | **Hoàn thành 100%** | `rembg` (u2net ONNX cục bộ) |
| **11** | **Color Palette Extractor** | **Category B** | Trích xuất bảng màu chủ đạo (5-8 màu), hiển thị trực quan các thẻ màu (swatches), mã HEX/RGB, xem trước tỷ lệ tương phản | **Hoàn thành 100%** | Pillow Quantize / K-Means |
| **12** | **EXIF Metadata Viewer & Stripper** | **Category B** | Bảng hiển thị thông số camera, ống kính, tọa độ GPS, nút xem trên bản đồ, nút xóa sạch siêu dữ liệu 1 chạm bảo vệ riêng tư | **Hoàn thành 100%** | Pillow ExifTags |
| **13** | **PDF Merge & Split** | **Category B** | Lưới tệp PDF trực quan, điều chỉnh thứ tự ghép nối, nhập dải trang tách linh hoạt (VD: 1-3, 5, 8-10) | **Hoàn thành 100%** | PyMuPDF |
| **14** | **PDF to Images & Images to PDF** | **Category B** | Lưới ảnh xem trước, chọn trang xuất, tùy biến DPI và định dạng (PNG/JPG) | **Hoàn thành 100%** | PyMuPDF + Pillow |
| **15** | **PDF Text & OCR Extractor** | **Category B** | Màn hình xem trước nội dung văn bản trích xuất, hỗ trợ OCR khi có Tesseract | **Hoàn thành 100%** | PyMuPDF / Tesseract |
| **16** | **Video Converter & Compressor** | **Category B** | Trình phát video xem trước, chọn preset độ phân giải (1080p, 720p, 480p), tinh chỉnh CRF và codec | **Hoàn thành 100%** | FFmpeg 8.1.2 |
| **17** | **Video Trimmer & Audio Extractor** | **Category B** | Trình phát video có thanh trượt tua, mốc thời gian In/Out, máy tính thời lượng đoạn cắt, trích xuất âm thanh ra MP3/AAC/FLAC | **Hoàn thành 100%** | FFmpeg Stream Copy / Transcode |
| **18** | **Video to GIF Converter** | **Category B** | Xem trước đoạn trích, điều chỉnh FPS, kích thước khung hình, tối ưu hóa bảng màu GIF mượt mà | **Hoàn thành 100%** | FFmpeg palettegen + paletteuse |
| **19** | **Audio Converter & Trimmer** | **Category B** | Trình phát âm thanh xem trước, điều chỉnh bitrate (128k, 192k, 320k), sample rate, cắt đoạn âm thanh | **Hoàn thành 100%** | FFmpeg Audio filters |
| **20** | **Text Diff Viewer** | **Category B** | So sánh hai văn bản cạnh nhau (Side-by-side) hoặc theo dòng (Inline), đánh dấu khác biệt thêm/xóa/sửa | **Hoàn thành 100%** | Node Diff Engine |
| **21** | **Developer Formatters (JSON/YAML/CSV/XML/SQL)** | **Category B** | Khung soạn thảo hai bên, định dạng / nén / kiểm tra cú pháp, hiển thị lỗi cú pháp tại dòng cụ thể | **Hoàn thành 100%** | JavaScript Parser & Formatters |
| **22** | **WCAG 2.1 Color Contrast Checker** | **Category B** | Bộ chọn màu Chữ (Foreground) và Nền (Background), thanh trượt xem trước cỡ chữ thực tế, tính tỷ lệ tương phản chính xác, huy hiệu đạt chuẩn AA / AAA (Normal text, Large text, UI Components) | **Hoàn thành 100%** | WCAG 2.1 Relative Luminance Algorithm |
| **23** | **Disk Storage Analyzer & Duplicate Finder** | **Category B** | Biểu đồ thanh tỷ lệ chiếm dụng dung lượng thư mục, nhóm các tệp trùng lặp theo mã băm SHA-256 nội dung | **Hoàn thành 100%** | OS Scan + Stream Hasher |
| **24** | **PDF Protect & Unlock** | **Category C** | Nhập mật khẩu mã hóa hoặc giải mã tệp PDF, xử lý an toàn | **Hoàn thành 100%** | PyMuPDF |
| **25** | **Batch Rename Utility** | **Category C** | Hàng đợi danh sách tệp với bảng xem trước tên mới thời gian thực, hỗ trợ Token, Đánh số thứ tự, Regex, Thay thế chuỗi | **Hoàn thành 100%** | Node File Operations |
| **26** | **Archive ZIP Packer & Unpacker** | **Category C** | Hộp thả tệp nén/giải nén nhanh, kiểm tra bảo mật chống tấn công Zip-Slip | **Hoàn thành 100%** | Archiver / AdmZip an toàn |
| **27** | **File Hash Calculator & Verifier** | **Category C** | Tính toán song song SHA-256, SHA-512, MD5, SHA-1 theo luồng dữ liệu thấp RAM, so sánh tự động chuỗi băm mẫu với huy hiệu Xanh Khớp / Đỏ Lệch | **Hoàn thành 100%** | Crypto Streaming |
| **28** | **Developer Encoders (Base64, URL, JWT Decoder)** | **Category C** | Khung nhập liệu tinh gọn, giải mã JWT Header/Payload tức thì, cảnh báo tính hợp lệ chữ ký | **Hoàn thành 100%** | Browser Crypto / Buffer |
| **29** | **Developer Generators (UUID, QR Code, Timestamp)** | **Category C** | Sinh nhanh UUID v4 hàng loạt, sinh mã QR xem trước kèm tùy biến màu/kích thước, chuyển đổi Unix Timestamp hai chiều | **Hoàn thành 100%** | QRCode Generator + UUID v4 |
| **30** | **Universal Batch Processing Queue** | **Category C** | Hàng đợi tác vụ đa tiến trình, theo dõi % từng tệp, tạm dừng, hủy bỏ và xuất log lỗi chi tiết | **Hoàn thành 100%** | Electron IPC Async Job Queue |

---

## 3. Đánh Giá Trải Nghiệm Người Dùng (UX Assessment & Guidelines)

1. **Tính Nhất Quán Về Thiết Kế (Vercel-Inspired Design Language):**
   - Bảng màu tối giản: Slate-950, Slate-900, Slate-800 với đường viền Slate-800 sắc nét.
   - Nút hành động chính (Primary Accent): Indigo-600 với hiệu ứng hover và active mượt mà.
   - Thẻ huy hiệu trạng thái: Xanh lá (Hoàn thành / Đạt chuẩn), Hổ phách (Cảnh báo / Tiến trình), Đỏ (Lỗi / Không đạt).

2. **Khả Năng Truy Cập (Accessibility):**
   - Độ tương phản chữ và nền luôn thỏa mãn tối thiểu 4.5:1 (WCAG AA).
   - Hỗ trợ phím tắt điều hướng nhanh qua Command Palette (`Ctrl+K`).
   - Cung cấp phản hồi xúc giác và tooltip rõ ràng cho mọi nút biểu tượng.

3. **An Toàn Dữ Liệu & Riêng Tư (Local-First):**
   - 100% các công cụ chạy hoàn toàn trên máy tính cá nhân, không có bất kỳ yêu cầu gửi tệp ra server ngoài hay cloud API.
   - Người dùng có thể xóa bộ nhớ tạm (Cache) và khôi phục cài đặt gốc trong trang Cài Đặt bất kỳ lúc nào.
