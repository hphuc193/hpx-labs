# Kiểm tra công cụ

## Cách kiểm tra

`tests/integration/test_tool_specs.py` đọc `lib/toolSpecs.ts` (mô tả biểu mẫu của từng công cụ), tạo đúng tham số mà giao diện gửi đi, chạy thật trên tệp mẫu rồi dựng bản xem trước. Nhờ vậy, giao diện và bộ xử lý không thể lệch nhau mà không ai biết.

`tests/unit/test_pipeline_office.py` kiểm tra danh sách bước quy trình trong giao diện khớp với động cơ Python.

## Không được bao phủ tự động

| Công cụ | Lý do |
|---|---|
| Tách nền AI | Cần tải mô hình |
| PowerPoint sang PDF | Cần Microsoft PowerPoint |
| Giọng nói thành văn bản, văn bản thành giọng nói, nhân bản giọng | Cần mạng hoặc mô hình |
| Image Editor Studio, sắp xếp trang PDF | Thao tác bằng chuột, kiểm tra bằng tay |

## Loại xem trước

| Kiểu | Công cụ |
|---|---|
| Trang tài liệu | Word, PDF, Excel sang PDF, chữ ký, số trang, che thông tin |
| Bảng | PDF sang Excel, làm sạch, gộp, đổi định dạng bảng tính |
| So sánh trước và sau | Nén ảnh, bộ lọc, đổi định dạng ảnh |
| Đoạn thử 6 giây | Cắt, đổi tỷ lệ, phụ đề, đóng dấu video; khử ồn, đổi cao độ |
