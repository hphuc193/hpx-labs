# Bảng tính năng HPX labs 2.1.1

107 công cụ có trong giao diện, lấy từ `apps/desktop/renderer/src/lib/toolRegistry.ts`.

Điểm chung: xem trước kết quả trước khi lưu ở hầu hết công cụ xử lý tệp, chọn nơi lưu, không ghi đè tệp gốc, lịch sử tác vụ, và nút dùng tiếp kết quả cho công cụ khác.

## Word, Excel, PowerPoint (18)

| Công cụ | Làm gì |
|---|---|
| Word sang PDF | Giữ phông chữ, bảng, ảnh. Dùng Microsoft Office nếu máy có cài |
| PDF sang Word | Tạo tệp .docx chỉnh sửa được, giữ bố cục và bảng |
| Word sang Excel | Lấy mọi bảng trong tài liệu, mỗi bảng một sheet |
| Ghép tệp Word | Nối nhiều tài liệu thành một, giữ định dạng |
| Tìm và thay trong Word | Thay chữ trong nhiều tệp cùng lúc, giữ nguyên định dạng |
| Trộn thư từ Excel | Điền dữ liệu Excel vào mẫu Word, tạo hàng loạt văn bản |
| Word sang Markdown, HTML, TXT | Xuất nội dung sạch cho web hoặc ghi chú |
| Markdown, TXT sang Word, PDF | Biến ghi chú thành tài liệu có định dạng |
| Excel sang PDF | Tự co cột vừa trang, chọn hướng giấy |
| PDF sang Excel | Nhận diện bảng trong PDF và đổi số đúng kiểu |
| Excel sang Word | Đưa bảng tính vào tài liệu Word |
| Gộp tệp Excel | Mỗi tệp một sheet hoặc nối dòng theo tên cột |
| Tách tệp Excel | Theo sheet, theo giá trị cột hoặc theo số dòng |
| Làm sạch dữ liệu Excel | Xóa dòng trùng, ô trống, khoảng trắng thừa |
| Đổi định dạng bảng tính | XLSX, XLS, CSV, TSV, JSON qua lại |
| PowerPoint sang PDF | Xuất slide bằng PowerPoint trên máy |
| PDF sang PowerPoint | Mỗi trang một slide, chữ nằm trong ghi chú |
| Lấy ảnh trong tệp Office | Xuất ảnh gốc từ Word, Excel, PowerPoint |

## PDF (18)

| Công cụ | Làm gì |
|---|---|
| Ghép PDF | Nối nhiều tệp theo thứ tự tùy chọn |
| Tách PDF | Theo dải trang hoặc từng trang |
| Sắp xếp & Xoay trang PDF | Xem thu nhỏ, kéo đổi thứ tự, xoay, xóa trang |
| Nhiều trang trên một tờ | In 2, 4, 6, 9 trang mỗi tờ A4 để tiết kiệm giấy |
| Cắt lề PDF | Tự bỏ lề trắng để đọc dễ hơn trên màn hình nhỏ |
| Chèn chữ ký, con dấu | Đặt ảnh chữ ký hoặc logo lên trang đã chọn |
| Đóng dấu PDF | Chữ chìm chéo trang, hỗ trợ tiếng Việt |
| Đánh số trang PDF | Vị trí, định dạng "1 / 10" |
| Che thông tin nhạy cảm | Xóa thật tên, số điện thoại, mã số khỏi tệp |
| Đọc chữ PDF scan (OCR) | Tạo PDF tìm kiếm được, Word hoặc TXT |
| Thông tin tài liệu PDF | Sửa hoặc xóa tiêu đề, tác giả, từ khóa |
| Ảnh sang PDF | Ghép ảnh thành một tài liệu |
| PDF sang ảnh | Xuất trang PNG theo DPI |
| Lấy ảnh trong PDF | Xuất ảnh gốc, bỏ qua icon nhỏ |
| Trích xuất văn bản PDF | Xuất nội dung ra TXT |
| Nén PDF | Nén lại ảnh nhúng, 4 mức chất lượng |
| Đặt mật khẩu PDF | Mã hóa chống xem trái phép |
| Gỡ mật khẩu PDF | Bỏ bảo vệ khi bạn có mật khẩu |

## Hình ảnh (17)

| Công cụ | Làm gì |
|---|---|
| Chuyển đổi định dạng ảnh | PNG, JPG, WebP, BMP, TIFF, ICO |
| Nén ảnh | Giảm dung lượng với chất lượng tùy chỉnh |
| Nén ảnh theo dung lượng | Nhập số KB tối đa, ảnh tự vừa giới hạn nộp hồ sơ |
| Đổi kích thước & Cắt ảnh | Theo pixel hoặc phần trăm, giữ tỷ lệ |
| Bộ lọc & Watermark ảnh | Sáng, tương phản, xoay, đóng dấu tiếng Việt |
| Tách nền AI | Xóa phông nền ngoại tuyến bằng U2-Net |
| Ảnh thẻ | Khổ 3x4, 4x6, đổi phông nền, xếp sẵn để in |
| Khung ảnh chụp màn hình | Thêm nền, bo góc, đổ bóng cho ảnh đăng bài |
| Ghép ảnh dạng lưới | Xếp nhiều ảnh thành một lưới đều |
| Nối ảnh dài | Nối dọc hoặc ngang, hợp với ảnh chụp tin nhắn |
| Cắt ảnh thành ô | Tạo lưới 3x3 cho Instagram hoặc tùy chọn |
| Đọc chữ trong ảnh (OCR) | Chạy ngoại tuyến bằng OCR của Windows |
| Ảnh thành GIF động | Ghép ảnh thành ảnh động, chỉnh tốc độ |
| Bộ icon ứng dụng, favicon | Đủ cỡ cho web, iOS, Android từ một ảnh |
| Lấy màu & Bảng màu | HEX, RGB, HSL và màu chủ đạo |
| Xem & Xóa EXIF | Bảo vệ riêng tư: GPS, máy ảnh |
| Ảnh ↔ Base64 | Data URL cho lập trình |

## Video (15)

| Công cụ | Làm gì |
|---|---|
| Chuyển đổi & Nén video | MP4, WebM, MKV, MOV, CRF, độ phân giải |
| Nén video theo dung lượng | Vừa giới hạn 8, 25, 100 MB của ứng dụng chat, email |
| Cắt video | Chọn mốc bắt đầu & kết thúc |
| Ghép video | Nối clip khác cỡ, khác định dạng thành một |
| Đổi tốc độ video | Từ 0.25x đến 8x, giọng nói không bị méo |
| Xoay, lật video | Sửa video quay ngang, quay ngược |
| Đổi tỷ lệ khung hình | Video ngang thành dọc 9:16 với nền mờ |
| Đóng dấu video | Chữ tiếng Việt hoặc logo, chỉnh độ đậm |
| Gắn phụ đề | In lên hình hoặc kèm phụ đề bật tắt được |
| Thêm nhạc nền | Trộn với tiếng gốc hoặc thay hoàn toàn |
| Ảnh thành video | Trình chiếu ảnh có chuyển cảnh và nhạc |
| Tách âm thanh từ video | MP3, WAV, AAC, FLAC |
| Video sang GIF | GIF chất lượng cao 2-pass |
| Chụp khung hình | Ảnh tại thời điểm bất kỳ |
| Bảng ảnh thu nhỏ | Tổng quan video bằng lưới khung hình |

## Âm thanh và giọng nói (10)

| Công cụ | Làm gì |
|---|---|
| Giọng nói thành văn bản | Phụ đề SRT/VTT, Whisper, Google |
| Văn bản thành giọng nói | Giọng đọc tự nhiên đa ngôn ngữ |
| Nhân bản giọng nói | Neural cục bộ & ElevenLabs |
| Chuyển đổi âm thanh | MP3, WAV, FLAC, OGG, AAC, OPUS |
| Cắt âm thanh | Fade-in / fade-out mượt mà |
| Ghép âm thanh | Nối nhiều tệp, chồng mờ giữa các đoạn |
| Tách theo khoảng lặng | Cắt bản ghi dài thành từng đoạn nói |
| Tốc độ và cao độ | Đổi tốc độ không đổi giọng, dịch nửa cung |
| Khử ồn & Chuẩn hóa | Tăng âm lượng, EBU R128, lọc tạp âm |
| Khử ồn | Giảm tiếng quạt, tiếng ù trong bản ghi |

## Tiện ích tệp tin (8)

| Công cụ | Làm gì |
|---|---|
| Đổi tên hàng loạt | Đánh số, regex, xem trước, hoàn tác |
| Tìm tệp trùng lặp | So khớp SHA-256, chuyển vào Thùng rác |
| Phân tích dung lượng | Tìm tệp lớn chiếm chỗ |
| Tính mã băm | SHA-256, SHA-512, MD5, SHA-1 |
| Kiểm tra checksum | So khớp mã băm tải về |
| So sánh văn bản | Khác biệt từng dòng |
| Nén ZIP | Gom tệp và thư mục vào một tệp ZIP |
| Giải nén ZIP | Chặn tệp ZIP ghi ra ngoài thư mục đích |

## Lập trình và văn bản (17)

| Công cụ | Làm gì |
|---|---|
| JSON Formatter | Định dạng, nén, kiểm tra lỗi |
| JSON ↔ YAML | Chuyển đổi hai chiều |
| JSON ↔ CSV | Bảng tính từ dữ liệu |
| SQL Formatter | Làm đẹp truy vấn |
| Markdown Preview | Xem trước an toàn |
| Làm sạch SVG | Bỏ siêu dữ liệu thừa, xem trước |
| Vẽ biểu đồ nhanh | Biểu đồ cột, đường từ CSV |
| Base64 và URL | Mã hóa, giải mã chuỗi |
| Giải mã JWT | Header & payload cục bộ |
| Tạo UUID | UUID v4 hàng loạt |
| Tạo mật khẩu | Ngẫu nhiên an toàn, đo độ mạnh |
| Regex Tester | Kiểm tra mẫu & nhóm |
| Xử lý văn bản | Bỏ dấu, đổi hoa thường, lọc dòng trùng, đếm từ |
| Tạo mã QR | Màu & mức sửa lỗi |
| Đọc mã QR từ ảnh | Lấy nội dung từ ảnh chụp mã QR |
| Đổi mã màu, thời gian | HEX, RGB, HSL và Unix timestamp |
| Tương phản WCAG | Kiểm tra AA / AAA |

## Studio (1)

| Công cụ | Làm gì |
|---|---|
| Image Editor Studio | Chỉnh sửa đa lớp, AI xóa vật thể, HSL, cắt, watermark |

## Tự động hóa (3)

| Công cụ | Làm gì |
|---|---|
| Xử lý hàng loạt | Áp dụng một thao tác cho hàng trăm tệp, song song |
| Quy trình tự động | Ghép nhiều bước thành dây chuyền tái sử dụng |
| Vùng tai thỏ | Kéo tệp tới mép trên màn hình để đổi định dạng ngay, kệ tệp, tiện ích nhanh |

## Giới hạn cần biết

- **PDF sang Word:** dựng lại nội dung sửa được, trang có bố cục phức tạp có thể lệch. Bản scan cần chạy OCR trước.
- **PDF sang PowerPoint:** mỗi trang là một ảnh trên slide, chữ không sửa trực tiếp được.
- **PowerPoint sang PDF:** cần Microsoft PowerPoint trên máy.
- **Làm sạch, gộp, tách Excel:** tệp kết quả chứa giá trị, công thức không được giữ khi làm sạch.
- **OCR:** dùng bộ OCR của Windows. Muốn đọc tiếng Việt chính xác cần cài gói OCR tiếng Việt trong Cài đặt Windows.
- **Che thông tin PDF:** nếu việc xóa làm xê dịch chữ khác, trang đó được chuyển thành ảnh 220 DPI để giữ bố cục.
- **Vùng tai thỏ:** không nhận tệp kéo từ ứng dụng chạy bằng quyền quản trị, do Windows chặn. Một lần thả chạy một ô.
- **Giọng Google, Microsoft Edge, Whisper Cloud, ElevenLabs:** cần mạng, xem [SECURITY.md](SECURITY.md).
