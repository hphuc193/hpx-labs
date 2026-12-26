# Nhật Ký Thay Đổi (Changelog)

## [2.1.1] - 2026-12-26
- Vùng tai thỏ: thêm tùy chọn **Ẩn khi đang ở màn hình desktop**. Khi không mở cửa sổ nào, tai thỏ trượt khỏi màn hình và tự hiện ra khi kéo tệp tới gần mép trên.
- Sửa: tai thỏ biến mất và không nhận tệp khi bấm Win+D hoặc khi chỉ còn màn hình desktop.
- Sửa: lần mở tai thỏ đầu tiên bị khựng.
- Sửa: chạy từ mã nguồn làm taskbar hiện icon Electron thay cho icon HPX labs.

## [2.1.0] - 2026-12-26
### Vùng tai thỏ
- Vùng nhỏ ở mép trên giữa màn hình, bật trong **Cài đặt** hoặc màn hình **Vùng tai thỏ**. Kéo tệp tới gần thì tự mở ra, thả vào một ô để đổi định dạng ngay. Chỉ những ô hợp với loại tệp đang kéo mới hiện.
- Ô thao tác nhanh thêm, bớt, sắp xếp, đổi tên và chỉnh tùy chọn được.
- Kệ tệp: cất tạm tệp từ nhiều nơi, kéo ra lại một lần, chép để dán, hoặc xử lý tiếp. Kết quả cũng kéo thẳng ra được.
- Tiến trình, bộ đếm giờ và dung lượng giảm được hiện ngay trên tai thỏ, kể cả với tác vụ chạy từ cửa sổ chính.
- Tiện ích: điều khiển nhạc, hẹn giờ, chụp vùng màn hình, lấy màu, đọc chữ hoặc tạo QR từ bộ nhớ tạm, giữ máy thức, tệp gần đây.
- Tùy chỉnh kiểu dáng, màu, kích thước, chuyển động, vị trí, phím mở nhanh, chạy cùng Windows. Tự ẩn khi có ứng dụng toàn màn hình.
- Khi tai thỏ đang bật, đóng cửa sổ chính thì ứng dụng vẫn chạy ở khay hệ thống; thoát hẳn bằng menu của biểu tượng ở khay.

## [2.0.1] - 2026-12-26
- Sửa: tách nền AI (và đổi phông nền ảnh thẻ) không chạy trong bản đóng gói; cố định mô hình U2-Net.
- Sửa: không mở khóa được PDF mã hóa AES trong bản đóng gói.
- Sửa: nén video theo MB báo lỗi với bản FFmpeg mới đi kèm ứng dụng.
- Quy trình phát hành chạy thử các công cụ xử lý tệp trên chính bản đóng gói, có lỗi thì không phát hành.

## [2.0.0] - 2026-12-26
### Word, Excel, PDF
- Màn hình mới với 18 công cụ: chuyển đổi hai chiều Word, Excel, PDF; Markdown, HTML, TXT, CSV, JSON; PowerPoint.
- Trộn thư từ Excel vào mẫu Word, ghép Word, tìm và thay trong nhiều tệp, gộp, tách và làm sạch Excel, lấy ảnh trong tệp Office.
- PDF: chữ ký và con dấu, che thông tin nhạy cảm, đọc chữ bản scan (OCR), nhiều trang trên một tờ, cắt lề, lấy ảnh, sửa thông tin tài liệu.

### Ảnh, video, âm thanh, tệp
- Ảnh: nén theo KB, ảnh thẻ, ghép lưới, nối ảnh, chia ô, khung ảnh chụp màn hình, OCR, tạo GIF, bộ icon.
- Video: nén theo MB, ghép, tốc độ, xoay, đổi tỷ lệ khung hình, đóng dấu, phụ đề, nhạc nền, trình chiếu, bảng ảnh thu nhỏ.
- Âm thanh: ghép, tách theo khoảng lặng, tốc độ và cao độ, khử ồn.
- Tệp và văn bản: nén, giải nén ZIP, đọc mã QR, tạo mật khẩu, xử lý văn bản.

### Xem trước và trải nghiệm
- Xem trước kết quả trước khi lưu: trang tài liệu, bảng, so sánh trước và sau, đoạn thử 6 giây.
- Nút dùng tiếp kết quả cho công cụ khác, sắp xếp tệp bằng kéo thả, nhận diện loại tệp bằng màu.
- 8 thao tác Office, OCR mới trong Xử lý hàng loạt (tổng 22) và 3 mẫu quy trình mới (tổng 8).
- Giao diện mới, bỏ dấu gạch ngang dài và nút màu tím xanh trên toàn ứng dụng và trang tải.

### Cập nhật ứng dụng
- Bản cài đặt tự tải phiên bản mới và hiện nút **Khởi động lại để cập nhật**. Người dùng 1.5.1 trở về trước cần cài 2.0.0 một lần.
- Workflow phát hành tải kèm `latest.yml` và `.blockmap`.

### Sửa lỗi
- Base64 không có ô chọn tệp; so sánh văn bản lệch dòng; ZIP mất tệp trùng tên; đổi kích thước làm méo ảnh; cắt video lệch mốc; ảnh chụp dọc bị xoay ngang.
- Image Editor Studio: ảnh mở ra nằm giữa khung; kéo thả ảnh vào studio; Ctrl+O, Ctrl+N, Ctrl+S hoạt động; Ctrl+V dán được ảnh chụp màn hình.
- Sửa các mô tả sai về độ chính xác và về việc xử lý cục bộ ở phần giọng nói.

### Trang tải xuống
- Thiết kế lại toàn bộ: bộ chọn định dạng, ảnh chụp theo giao diện sáng và tối, tìm trong 106 công cụ, hạt tương tác với chuột tạo hình DOCX, PDF, XLSX.

## [1.5.1] - 2026-12-22
### Sửa lỗi
- Sửa lỗi bộ cài hiện màn hình trắng: workflow phát hành không build giao diện (`dist/`) trước khi đóng gói, nên `app.asar` thiếu giao diện (lỗi có từ v1.4.1).
- Workflow phát hành giờ kiểm tra `dist/index.html`, `worker.exe`, FFmpeg trước khi đóng gói và kiểm tra lại `app.asar` sau khi đóng gói; thiếu tệp thì dừng thay vì phát hành bản hỏng.
- Bản đã đóng gói không bao giờ rơi về máy chủ dev `localhost:5173` nữa mà hiện thông báo lỗi rõ ràng.

## [1.5.0] - 2026-12-22
### Nền tảng & hiệu năng
- Bộ xử lý Python thường trực (`apps/desktop/main/workerPool.cjs`, `worker.py --serve`, giao thức JSON-lines): bỏ chi phí khởi động ~3 giây mỗi tác vụ; hàng đợi, giới hạn song song theo Cài đặt, hủy tác vụ (kết thúc cả cây tiến trình FFmpeg), tự tắt khi rảnh.
- Tiến trình đẩy theo sự kiện (`task:active`, `history:update`) thay cho polling 3 giây; tiến trình trên taskbar; thông báo Windows khi tác vụ dài hoàn tất.
- Bảo vệ tệp: không bao giờ ghi đè tệp đầu vào; chính sách tệp kết quả trùng tên (tự đổi tên / hỏi / ghi đè).
- Chỉ một cửa sổ ứng dụng (mở tệp từ Explorer sẽ chuyển vào cửa sổ đang chạy), lưu vị trí/kích thước cửa sổ, ghi lịch sử nguyên tử, xoay vòng log.
- Sửa kéo thả tệp (Electron 41 đã bỏ `File.path` → dùng `webUtils.getPathForFile`).

### Tính năng mới
- PDF: sắp xếp/xoay/xóa trang bằng ảnh thu nhỏ kéo thả; đóng dấu chữ chìm (Unicode, font được subset); đánh số trang; gỡ mật khẩu; nén 4 mức có nén lại ảnh nhúng.
- Xử lý hàng loạt: 14 thao tác, chạy song song, dừng, thử lại tệp lỗi, xuất báo cáo CSV.
- Quy trình tự động: động cơ pipeline Python (`pipeline:run`) với thư mục tạm tự dọn, 5 mẫu có sẵn, trình soạn bước có tham số, nhập/xuất `.hpxflow.json`.
- Trang chủ: Thả tệp thông minh gợi ý công cụ, thống kê, yêu thích, công cụ gần đây, mục "Mới".
- Lịch sử: tìm kiếm, lọc trạng thái/nhóm, xem chi tiết, xóa từng mục, xuất CSV.
- Cài đặt: kiểm tra hệ thống thực tế (`system:diagnostics`), dọn tệp tạm, xuất/nhập/khôi phục cài đặt, thông báo, mức song song.
- Tiện ích tệp: chuyển tệp trùng lặp vào Thùng rác (luôn giữ ít nhất 1 bản/nhóm), hoàn tác đổi tên hàng loạt.

### Giao diện & trải nghiệm
- Trung tâm tác vụ trên thanh tiêu đề (xem/hủy tác vụ đang chạy), Command Palette điều hướng bằng bàn phím, phím tắt Ctrl+1..9 / Ctrl+H / Ctrl+,.
- Toast thông báo, ErrorBoundary cho từng màn hình, khung chờ (skeleton), focus-visible, liên kết bỏ qua tới nội dung, tôn trọng "giảm chuyển động".
- Bổ sung ~200 chuỗi dịch Việt/Anh.

### Kiểm thử
- `tests/unit/test_v150_features.py`: PDF organize/watermark/đánh số/thu nhỏ/nén, pipeline, diagnostics, giao thức worker thường trực.

## [1.2.0] - 2026-10-23
### Nâng Cấp Toàn Diện Bộ Ba Không Gian Sáng Tạo Chuyên Nghiệp (Image, Video & Diagram Studios)
- **Nền Tảng Tương Tác Dùng Chung (Shared Interaction Foundation)**:
  - Xây dựng hệ thống chuyển đổi tọa độ chuẩn xác giữa Màn hình, Khung nhìn Canvas và Tọa độ thực của Tài liệu ([`canvasNavigation.ts`](apps/desktop/renderer/src/utils/canvasNavigation.ts)).
  - Hỗ trợ thao tác cuộn chuột phóng to/thu nhỏ tập trung chính xác tại vị trí con trỏ chuột (`Ctrl + Wheel`), giữ nguyên vị trí điểm ảnh dưới chuột.
  - Hỗ trợ phím `Space + Rê chuột trái` hoặc nhấn giữ chuột giữa để kéo Canvas tự do (Pan) mượt mà.
  - Phím tắt `0` để tự động thu phóng vừa vặn màn hình (Fit to viewport) và phím `1` để về 100% kích thước gốc.
  - Xây dựng hệ thống quản lý lịch sử chỉnh sửa hoàn tác/làm lại dạng dòng lệnh ([`historyManager.ts`](apps/desktop/renderer/src/utils/historyManager.ts)) với cơ chế gom nhóm cử chỉ kéo thả (Coalescing), đảm bảo 1 cử chỉ kéo chỉ tạo ra 1 bước Undo.
  - Bổ sung bộ kiểm thử đơn vị toán học tương tác canvas: `tests/unit/test_canvas_interaction.py`.
- **Image Studio - Cải Tiến Theo Tiêu Chuẩn Photoshop & Canva ([`ImageEditorStudio.tsx`](apps/desktop/renderer/src/screens/ImageEditorStudio.tsx))**:
  - Bổ sung thanh công cụ dọc với phím tắt chuyên nghiệp: Move (`V`), Pan (`H`), Crop (`C`), Brush (`B`), Eraser (`E`), Text (`T`), Shapes (`U`), Eyedropper (`I`).
  - Khung xén ảnh (Crop Overlay) tương tác hoàn chỉnh với **8 tay cầm** (Corners & Edges) và tỷ lệ khóa (Free, 1:1, 4:3, 16:9, 9:16), đường lưới tỷ lệ vàng 1/3 (Rule-of-Thirds).
  - Quản lý Layer trực quan (Background Base, Watermark, Vector Drawings) với độ mờ và bật/tắt hiển thị.
  - Đóng dấu Watermark trực quan: kéo thả vị trí, tay xoay góc chuyên biệt, chỉnh độ mờ, font chữ và chế độ đóng dấu lặp dạng lưới gạch (Tiled Pattern).
  - Bộ lọc ánh sáng & màu sắc thời gian thực (Brightness, Contrast, Saturation, Blur, Vignette) và thư viện Preset 1 chạm (Điện ảnh, Ấm áp, Lạnh dịu, Cổ điển, Đen trắng, Mềm mại).
  - Kính lúp lấy mẫu màu (Eyedropper / Color Inspector): hiển thị chính xác mã màu HEX, RGB, HSL tại tọa độ con trỏ chuột.
  - Chế độ so sánh tức thì trước/sau (Before/After comparison).
  - Xuất ảnh đa định dạng (PNG, JPEG với thanh trượt chất lượng, WebP) và lưu dự án `.hptimg`.
- **Diagram Studio - Đột Phá Thiết Kế Theo Chuẩn draw.io & Modeling ([`DiagramStudio.tsx`](apps/desktop/renderer/src/screens/DiagramStudio.tsx))**:
  - Infinite Canvas với nền lưới chấm (Dot Grid) thu phóng không giới hạn.
  - Thư viện hình học phân loại theo danh mục: **Microservices & Cloud** (API Gateway, Microservice Worker, PostgreSQL DB, Redis Cache, RabbitMQ, Web Client, Cloud), **Flowchart** (Start/End, Process, Decision, Data I/O), và **UML**.
  - Kết nối từ tính 4 cổng (Magnetic Ports): kéo thả từ cổng tròn để tạo kết nối tự động bẻ góc 90° (Orthogonal Routing) và mũi tên chỉ hướng.
  - Các đường nối tự động bám dính và tính toán lại lộ trình khi di chuyển Node.
  - Nhấp đúp chuột vào Node để chỉnh sửa nhãn văn bản trực tiếp ngay trên sơ đồ.
  - **Animated Diagram Engine (Động cơ mô phỏng luồng thực thi)**:
    - Mô phỏng hạt tín hiệu phát sáng chuyển động mượt mà dọc theo các đường kết nối trực giao.
    - Hiệu ứng phát sáng viền (Glow pulse) trên node đang tiếp nhận xử lý.
    - Thanh điều khiển Play, Pause, Reset, Scrubber nhảy từng bước xử lý và tùy chọn tốc độ (0.5x, 1x, 2x).
    - Thư viện mẫu tải sẵn: Kiến trúc Microservices phân tán và Quy trình Flowchart.
    - Xuất tệp vector SVG tĩnh độ phân giải cao và **Animated SVG** với CSS `@keyframes` tự chạy chuyển động.
- **Video Studio - Nâng Cấp Bàn Dựng Theo Chuẩn CapCut Desktop ([`VideoEditorStudio.tsx`](apps/desktop/renderer/src/screens/VideoEditorStudio.tsx))**:
  - Dòng thời gian đa rãnh (Multi-track Timeline) tách biệt: Video 1, Video 2 Overlay, Text Overlay, Audio 1, Audio 2.
  - Thước đo thời gian trực quan với đầu đọc (Playhead) kéo thả và hiển thị đồng hồ timecode HUD chính xác đến mili-giây.
  - Tương tác clip trực quan: kéo clip di chuyển trên dòng thời gian, tay cầm co kéo In/Out Trim ở hai đầu clip để cắt ngắn/dài clip trực tiếp.
  - Phím tắt cắt clip tại vị trí đầu đọc (`Ctrl + B`), xóa clip (`Delete`), lùi/tiến 1 khung hình (`Arrow Left / Right`), phát/dừng (`Space`).
  - Bảng Inspector chi tiết: Tọa độ X/Y, tỷ lệ thu phóng (Scale 20%-300%), độ trong suốt (Opacity), âm lượng clip (0%-200%), Fade In / Fade Out âm thanh, và nội dung phụ đề Text.
  - Tích hợp động cơ FFmpeg kết xuất video chất lượng cao (1080p, 720p, 4K với các thùng chứa MP4, MKV, WebM).
- **Cài Đặt & Hướng Dẫn Phím Tắt**:
  - Cập nhật [`SettingsScreen.tsx`](apps/desktop/renderer/src/screens/SettingsScreen.tsx) bổ sung mục "Tùy Chọn Không Gian Sáng Tạo & Thao Tác Chuột" (Zoom to Cursor, Snap to Grid).
  - Cập nhật [`ShortcutsModal.tsx`](apps/desktop/renderer/src/components/ShortcutsModal.tsx) và tạo [`docs/SHORTCUTS.md`](docs/SHORTCUTS.md).

## [1.1.0] - 2026-10-23
### Nâng Cấp Không Gian Làm Việc Chuyên Sâu, Công Cụ Sáng Tạo & Khắc Phục Lỗi Mã Hóa Unicode
- **Sửa lỗi Hệ thống & Khắc phục Triệt để Unicode tiếng Việt (P0)**:
  - Khắc phục hoàn toàn lỗi Windows charmap `UnicodeEncodeError: 'charmap' codec can't encode character '\u1ea2'` khi đóng dấu ảnh với chữ tiếng Việt (Ả, đ, Á, ê, v.v.).
  - Bổ sung cấu hình luồng chuẩn UTF-8 trong `worker.py` (`sys.stdin/stdout/stderr.reconfigure(encoding='utf-8')`).
  - Truyền biến môi trường bắt buộc `PYTHONUTF8: '1'` và `PYTHONIOENCODING: 'utf-8'` khi khởi tạo child process từ Electron IPC `index.cjs`.
  - Tích hợp bộ tìm nạp font chữ tiếng Việt hệ thống Windows (`resolve_font_for_vietnamese`: Segoe UI, Arial, Calibri, Tahoma) đảm bảo không bị lỗi ô vuông / ký tự lạ.
  - Bổ sung bộ kiểm thử hồi quy tự động `tests/unit/test_unicode_watermark.py` bao phủ tên tiếng Việt, ký hiệu đặc biệt, đường dẫn Unicode và giao tiếp JSON IPC qua CLI worker.
- **Image Editor Studio (P1 - Dedicated Workspace)**:
  - Không gian đồ họa tương tác hoàn chỉnh dựa trên HTML5 Canvas.
  - Hỗ trợ Zoom mượt mà (10% - 500%), thu phóng vừa màn hình (Fit screen) và Pan kéo canvas.
  - Khung xén ảnh (Crop Overlay) tương tác với tay cầm kéo co giãn, hỗ trợ khóa tỷ lệ khung hình (1:1, 4:3, 16:9, Tự do).
  - Quản lý Layer trực quan (ẩn/hiện, khóa, xóa layer).
  - Đóng dấu Watermark đồ họa tương tác: kéo thả vị trí, tay xoay góc (Rotation handle), chỉnh độ mờ (Opacity), tỷ lệ kích thước và chế độ đóng dấu lặp dạng lưới gạch (Tiled Repeat Pattern).
  - Bộ điều chỉnh ánh sáng thời gian thực: Độ sáng (Brightness), Tương phản (Contrast), Độ bão hòa (Saturation), Độ mờ (Blur), Đảo màu (Invert), Tách tông nâu (Sepia).
  - Công cụ vẽ tự do (Brush), kẻ mũi tên chỉ dẫn (Arrow), chèn khung chữ ký hiệu hình chữ nhật.
  - Lưu và mở dự án biên tập gốc định dạng `.hptimg`, xuất tệp ảnh chất lượng cao (PNG, JPEG, WebP).
- **Diagram Studio & Animated Diagram Engine (P2 - Core Differentiator)**:
  - Không gian thiết kế sơ đồ vô hạn (Infinite Canvas) với nền lưới chấm (Dot Grid).
  - Thư viện hình học kỹ thuật: Microservices Architecture (Service, Database, Queue, Client, Cache), Flowchart (Start/End, Process, Decision, Data), UML Class và Sequence.
  - Điểm kết nối từ tính (Magnetic Ports) gắn tại 4 cạnh hình học, tự động tính toán đường nối trực giao (Orthogonal Routing) và mũi tên hướng đi.
  - **Animated Diagram Engine (Động cơ Mô phỏng Luồng Thực thi)**:
    - Mô phỏng hạt tín hiệu chuyển động mượt mà dọc theo các đường kết nối đang hoạt động.
    - Hiệu ứng phát sáng viền (Glow pulse) trên các node đang tiếp nhận xử lý.
    - Thanh điều khiển mô phỏng trực quan: Play/Pause, Scrubber nhảy từng bước xử lý, điều chỉnh tốc độ mô phỏng (0.5x, 1x, 2x).
    - Thư viện mẫu sẵn có (Templates): Kiến trúc Microservices phân tán chuẩn mực và Quy trình phê duyệt Flowchart.
    - Lưu/Mở dự án `.hptdiag` và Xuất sơ đồ dạng vector SVG chất lượng cao không vỡ nét.
- **Video Editor Studio (P3 - Timeline Workspace)**:
  - Bàn biên tập video trực quan: Thư viện tài nguyên đa phương tiện (Media Library) hỗ trợ kéo thả tệp.
  - Màn hình kiểm âm & hình (Preview Monitor) tích hợp đồng hồ timecode HUD hiển thị mili-giây chính xác.
  - Dòng thời gian đa rãnh (Multi-track Timeline): Rãnh Video 1 và Rãnh Audio 1 với thước đo thời gian (Time ruler).
  - Kéo clip di chuyển trên timeline, co kéo tay cầm In/Out để cắt đầu/cuối clip nhanh chóng.
  - Cắt clip tại vị trí đầu đọc (Split at Playhead), xóa clip, điều chỉnh âm lượng hoặc tắt tiếng clip độc lập.
  - Chèn lớp chữ đè (Text Overlay) tùy biến nội dung, vị trí và kích cỡ font.
  - Tích hợp động cơ FFmpeg kết xuất tệp video chất lượng cao (MP4 H.264/AAC).
- **Media Contact Sheet Generator (P4 - High Value Media Feature)**:
  - Tạo bảng tổng hợp khung hình video (Contact Sheet / Video Storyboard) tự động.
  - Trích xuất khung hình đều đặn theo thời gian, ghép thành lưới ảnh với header HUD hiển thị tên tệp, độ phân giải, thời lượng, bitrate và nhãn thời gian từng khung.
  - Đã kiểm thử tự động với `tests/unit/test_contact_sheet.py`.
- **Mở rộng Công cụ Nhà phát triển (P5 - Developer Tools Expansion)**:
  - **WCAG 2.1 Color Contrast Checker**: Tính toán tỷ lệ tương phản chuẩn xác theo công thức độ chói tương đối (Relative Luminance), hiển thị đánh giá chuẩn AA / AAA cho Normal Text, Large Text và UI Components kèm thanh trượt xem trước cỡ chữ thực tế.
  - **Data Visualization Mini Studio**: Nhập dữ liệu thô định dạng CSV hoặc JSON, tự động phân tích cột số liệu và trực quan hóa thành biểu đồ Cột (Bar Chart) hoặc Đường (Line Chart) dạng vector SVG sắc nét kèm tải về tệp `.svg`.
- **Cài đặt & Dọn dẹp Hệ thống**:
  - Quản lý bộ nhớ đệm (Cache) và tệp tạm trong trang Cài Đặt với khả năng tính toán dung lượng và nút xóa an toàn 1 chạm.
  - Xuất báo cáo chẩn đoán hệ thống (System Diagnostics Report) định dạng JSON phục vụ kiểm tra lỗi.
- **Tài liệu & Kiểm toán**:
  - Hoàn thiện tài liệu `docs/TOOL_AUDIT.md` phân loại toàn diện 30 công cụ theo chiến lược Category A, B, C.

## [1.0.0] - 2026-10-22
### Khởi tạo & Phát hành phiên bản đầu tiên của HPhuc Toolkit
- **Giao diện người dùng**:
  - Hệ thống giao diện Material 3 Soft-minimal hiện đại, thanh thoát.
  - Hỗ trợ chế độ Sáng (Light), Tối (Dark) và Tự động theo Hệ thống (System).
  - Song ngữ Tiếng Việt & Tiếng Anh.
  - Thanh tìm kiếm nhanh & Bảng lệnh Command Palette (`Ctrl+K`).
  - Điều hướng sidebar mượt mà với 11 màn hình chuyên biệt.
- **Động cơ tác vụ (Task Engine)**:
  - Hàng đợi tác vụ đa luồng, hỗ trợ trạng thái `queued`, `running`, `succeeded`, `failed`, `cancelled`.
  - Thanh tiến trình thực tế, hủy bỏ tác vụ an toàn, lưu trữ lịch sử tác vụ bền vững.
- **Bộ công cụ Hình ảnh (Image Tools)**:
  - Chuyển đổi định dạng PNG/JPG/WebP/BMP/TIFF/ICO với chất lượng tùy biến.
  - Nén ảnh thông minh hiển thị kích thước trước/sau và tỷ lệ giảm dung lượng.
  - Thay đổi kích thước (Resize), cắt xén (Crop), xoay (Rotate), lật (Flip).
  - Tách nền ảnh bằng AI cục bộ (`rembg`) và thay nền màu/nền ảnh mới.
  - Đóng dấu bản quyền (Watermark), trích xuất bảng màu ảnh (Color Palette), xóa thông tin EXIF, Image <-> Base64.
- **Bộ công cụ PDF & Tài liệu (PDF & Document Tools)**:
  - Ghép nhiều tệp PDF (Merge), tách trang (Split), xoay trang, xóa trang.
  - Chuyển đổi qua lại giữa Ảnh và PDF (Images to PDF, PDF to Images).
  - Nén PDF, bảo vệ tài liệu bằng mật khẩu hoặc gỡ mật khẩu khi được ủy quyền.
  - Trích xuất toàn bộ văn bản (Text Extraction) từ tài liệu PDF.
- **Bộ công cụ Âm thanh & Video (Audio & Video Tools - FFmpeg)**:
  - Chuyển đổi định dạng MP4, WebM, MKV, MOV, AVI, MP3, WAV, FLAC, OGG, AAC.
  - Nén video, thay đổi độ phân giải (1080p, 720p, 480p), cắt ghép thời gian (Trim).
  - Trích xuất âm thanh từ video, tạo ảnh GIF từ video clip, chụp khung hình video.
- **Bộ công cụ Tiện ích Tệp tin (File Utilities)**:
  - Đổi tên tệp hàng loạt (Batch Rename) với quy tắc đánh số, tìm thay thế chuỗi, xem trước trực tiếp.
  - Nén & giải nén tệp lưu trữ ZIP với cơ chế chống lỗ hổng Zip Slip.
  - Tính mã băm SHA-256, SHA-512, MD5, SHA-1 theo luồng dữ liệu.
  - Phân tích dung lượng thư mục, tìm tệp lớn và tệp trùng lặp (Duplicate Finder).
  - So sánh trực quan nội dung văn bản (Text Diff Viewer).
- **Bộ công cụ Nhà phát triển (Developer Tools)**:
  - Format, Minify, Validate JSON, XML, SQL.
  - Chuyển đổi qua lại giữa JSON, YAML, CSV.
  - Mã hóa/Giải mã Base64 và URL.
  - Giải mã JWT Header & Payload cục bộ an toàn.
  - Tạo UUID v4, tạo mã QR tùy chỉnh màu sắc và mức sửa lỗi.
- **Xử lý hàng loạt & Quy trình tự động (Batch & Workflows)**:
  - Giao diện Universal Batch cho phép áp dụng công cụ lên hàng chục tệp cùng lúc.
  - Trình tạo quy trình trực quan (Visual Workflow Builder) cho phép xâu chuỗi các bước xử lý liên tiếp.
