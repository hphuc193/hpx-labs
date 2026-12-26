<div align="center">

<img src="docs/images/banner.webp" alt="HPX labs: Image Editor Studio, Quy trình Tự động và Công cụ Video" width="100%" />

# HPX labs

**Mọi công cụ xử lý tệp. Chạy ngay trên máy bạn.**

Word, Excel, PDF, ảnh, video, âm thanh và quy trình tự động trong một ứng dụng Windows.<br />
Miễn phí, mã nguồn mở, không cần tài khoản.

[![Release](https://img.shields.io/github/v/release/hphuc193/hpx-labs?label=Release&color=black)](https://github.com/hphuc193/hpx-labs/releases/latest)
[![CI](https://github.com/hphuc193/hpx-labs/actions/workflows/ci-and-release.yml/badge.svg?branch=main)](https://github.com/hphuc193/hpx-labs/actions/workflows/ci-and-release.yml)
[![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011%20(x64)-0078D6)](https://github.com/hphuc193/hpx-labs/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue)](LICENSE)

[**⬇️ Tải cho Windows**](https://github.com/hphuc193/hpx-labs/releases/latest) ·
[**🌐 Trang chủ**](https://hphuc193.github.io/hpx-labs/) ·
[Nhật ký thay đổi](CHANGELOG.md) ·
[Báo lỗi](https://github.com/hphuc193/hpx-labs/issues)

</div>

---

## Mục lục

- [Giới thiệu](#giới-thiệu)
- [Ảnh chụp ứng dụng](#ảnh-chụp-ứng-dụng)
- [Tải xuống và cài đặt](#tải-xuống-và-cài-đặt)
- [Tính năng](#tính-năng)
- [Phím tắt](#phím-tắt)
- [Quyền riêng tư và bảo mật](#quyền-riêng-tư-và-bảo-mật)
- [Phát triển](#phát-triển)
- [Tài liệu](#tài-liệu)
- [Giấy phép](#giấy-phép)

## Giới thiệu

HPX labs gom **107 công cụ** xử lý tệp hằng ngày vào một ứng dụng, thay cho việc tải tệp lên nhiều trang web khác nhau.

- **Xử lý cục bộ mặc định.** Ảnh, PDF, video và tệp tin được xử lý trên máy bạn. Các dịch vụ giọng nói trực tuyến là [ngoại lệ được liệt kê rõ](#khi-nào-ứng-dụng-dùng-mạng).
- **Xem trước kết quả.** Hầu hết công cụ dựng thử kết quả ngay khi chọn tệp, trước khi lưu.
- **Không ghi đè tệp gốc.** Kết quả luôn là tệp mới. Nếu trùng tên với một kết quả cũ, ứng dụng tự đổi tên, hỏi bạn hoặc ghi đè kết quả cũ, tùy cài đặt.
- **Tự cập nhật.** Bản cài đặt tự tải phiên bản mới, bạn chỉ cần bấm **Khởi động lại để cập nhật**.
- **Không phải cài thêm gì.** Bộ cài đã kèm bộ xử lý Python và FFmpeg.
- **Tiếng Việt và tiếng Anh**, giao diện sáng, tối hoặc theo hệ thống.

## Ảnh chụp ứng dụng

### Tổng quan

Thả một tệp bất kỳ vào **Thả tệp thông minh** để nhận gợi ý công cụ phù hợp. Trang này cũng có thống kê, công cụ yêu thích và các tác vụ gần đây.

<img src="docs/images/screenshot-home.webp" alt="Trang Tổng quan với Thả tệp thông minh, thống kê và công cụ yêu thích" width="100%" />

### Word, Excel, PDF

Chọn tệp là khung bên phải dựng thử kết quả. Đổi tùy chọn, bản xem trước đổi theo.

<img src="docs/images/screenshot-word-pdf.webp" alt="Word sang PDF với bản xem trước hợp đồng" width="100%" />

<img src="docs/images/screenshot-excel.webp" alt="Làm sạch dữ liệu Excel với bảng xem trước, giao diện sáng" width="100%" />

### Quy trình Tự động

Ghép nhiều bước thành một quy trình rồi chạy cho nhiều tệp cùng lúc, ví dụ *Word → PDF → Đánh số trang → Nén*.

<img src="docs/images/screenshot-workflows.webp" alt="Trình tạo Quy trình Tự động với các mẫu có sẵn và danh sách bước xử lý" width="100%" />

### Vùng tai thỏ

Kéo tệp tới mép trên màn hình, thả vào một ô để đổi định dạng ngay.

<img src="docs/images/screenshot-notch.webp" alt="Màn hình tùy chỉnh vùng tai thỏ với bản xem trước" width="100%" />

### Image Editor Studio

Chỉnh sửa ảnh theo lớp với bộ lọc xem trước, cắt, cọ vẽ, văn bản, đồ thị màu và công cụ AI.

<img src="docs/images/screenshot-image-studio.webp" alt="Image Editor Studio với thanh công cụ và bảng bộ lọc phong cách" width="100%" />

## Tải xuống và cài đặt

Tải từ [trang chủ](https://hphuc193.github.io/hpx-labs/) hoặc [GitHub Releases](https://github.com/hphuc193/hpx-labs/releases/latest):

| Bản | Tệp | Phù hợp khi |
|---|---|---|
| **Bộ cài đặt** (khuyên dùng) | `HPX-labs-<phiên bản>-win-x64-setup.exe` | Dùng lâu dài, có shortcut và trình gỡ cài đặt |
| **Portable** | `HPX-labs-<phiên bản>-win-x64-portable.zip` | Giải nén rồi chạy, không cần cài đặt |

**Yêu cầu:** Windows 10 hoặc 11, 64-bit.

1. Tải một trong hai bản ở trên.
2. Nếu Windows hiện *"Windows protected your PC"*, chọn **More info → Run anyway**. Cảnh báo xuất hiện vì ứng dụng chưa có chứng thư ký số thương mại.
3. Mở **HPX labs** và nhấn <kbd>Ctrl</kbd> + <kbd>K</kbd> để tìm công cụ.

Để chắc chắn tệp tải về nguyên vẹn, hãy so sánh mã băm với `SHA256SUMS.txt` trong cùng bản phát hành:

```powershell
Get-FileHash .\HPX-labs*.exe -Algorithm SHA256
```

### Cập nhật

| Bạn đang dùng | Cách lên bản mới |
|---|---|
| Bộ cài đặt 2.0.0 trở lên | Ứng dụng tự tải. Khi nút **Khởi động lại để cập nhật** hiện ở góc trên bên phải, bấm vào là xong |
| Bộ cài đặt 1.5.1 trở về trước | Tải và cài bản 2.0.0 một lần từ trang chủ |
| Portable | Ứng dụng báo có bản mới và mở trang tải |

Có thể tắt tự động tải trong **Cài đặt → Cập nhật ứng dụng**.

## Tính năng

Danh sách đủ 107 công cụ có trong [docs/FEATURES.md](docs/FEATURES.md).

### 📝 Word, Excel, PowerPoint

- **Chuyển đổi hai chiều** giữa Word, Excel và PDF; Markdown, HTML, TXT, CSV, JSON; PDF sang PowerPoint. PowerPoint sang PDF cần Microsoft PowerPoint.
- **Trộn thư:** điền từng dòng Excel vào mẫu Word có `{{Tên cột}}` để tạo hàng loạt văn bản.
- Ghép tệp Word, tìm và thay trong nhiều tệp cùng lúc mà vẫn giữ định dạng.
- Gộp, tách, làm sạch Excel: xóa dòng trùng, dòng trống, khoảng trắng thừa.
- Dùng Microsoft Office để dựng PDF nếu máy có cài, không có thì dùng bộ dựng trang tích hợp.

### 📄 PDF

- **Sắp xếp trang trực quan**, ghép có dấu trang, tách, cắt lề, xếp nhiều trang trên một tờ.
- **Chèn chữ ký, con dấu**, chữ chìm tiếng Việt, đánh số trang.
- **Che thông tin nhạy cảm:** xóa hẳn chữ khỏi tệp, không chỉ phủ màu lên trên.
- **Đọc chữ bản scan (OCR)** thành PDF tìm kiếm được, Word hoặc TXT.
- Nén 4 mức, đặt và gỡ mật khẩu, lấy ảnh, lấy văn bản, sửa thông tin tài liệu.

### 🎨 Hình ảnh

- **Image Editor Studio:** lớp, cắt theo tỷ lệ, cọ vẽ, hình khối, văn bản, watermark, đồ thị màu và 15 bộ lọc.
- **Tách nền AI** trên máy, ảnh thẻ 3x4, 4x6, khung ảnh chụp màn hình, ghép lưới, nối ảnh dài, chia ô.
- Nén theo KB mong muốn, đọc chữ trong ảnh, tạo GIF, tạo bộ icon ứng dụng.
- Đổi định dạng, đổi kích thước, bảng màu, xem và xóa EXIF, Base64.

### 🎬 Video

- Đổi định dạng, **nén vừa dung lượng** 8, 25 hoặc 100 MB, cắt, ghép, đổi tốc độ, xoay.
- **Đổi tỷ lệ khung hình** ngang thành dọc 9:16, gắn phụ đề, đóng dấu, thêm nhạc nền.
- Tách tiếng, tạo GIF, chụp khung hình, bảng ảnh thu nhỏ, trình chiếu từ ảnh.

### 🎙️ Âm thanh và giọng nói

- **Giọng nói thành văn bản** ra `.txt`, `.srt`, `.vtt` bằng Whisper offline, Google Speech hoặc Whisper Cloud.
- **Văn bản thành giọng nói** bằng giọng Google hoặc giọng Windows ngoại tuyến; nhân bản giọng nói.
- Đổi định dạng, cắt, ghép, tách theo khoảng lặng, đổi tốc độ và cao độ, khử ồn.

> Chỉ nhân bản giọng nói của chính bạn hoặc của người đã đồng ý.

### ⚡ Xử lý hàng loạt và quy trình tự động

- **22 thao tác hàng loạt**, chạy song song, dừng, thử lại tệp lỗi và xuất báo cáo CSV.
- **8 mẫu quy trình có sẵn**, trong đó có hợp đồng Word thành PDF, báo cáo Excel, bản scan thành Word.
- Tự tạo quy trình riêng, chia sẻ bằng tệp `.hpxflow.json`. Mật khẩu không được lưu vào tệp này.

### 🏝️ Vùng tai thỏ

- Bật trong **Cài đặt**: một vùng nhỏ hiện ở mép trên giữa màn hình. Kéo tệp tới gần, vùng này mở ra, thả vào một ô là đổi định dạng xong.
- **Kệ tệp** để cất tạm và kéo ra nơi khác, kết quả cũng kéo ra hoặc dán được ngay.
- Tiện ích nhanh: điều khiển nhạc, hẹn giờ, chụp vùng màn hình, lấy màu, đọc chữ hoặc tạo QR từ bộ nhớ tạm, giữ máy thức.
- Tự chọn các ô, màu, kiểu dáng, kích thước, chuyển động và phím mở nhanh.
- Có thể ẩn khi đang ở màn hình desktop, chỉ hiện ra lúc kéo tệp tới gần.

### 🗂️ Tiện ích tệp tin và lập trình

- Đổi tên hàng loạt có hoàn tác, tìm tệp trùng lặp, mã băm, phân tích dung lượng, nén và giải nén ZIP.
- JSON, YAML, CSV, SQL, JWT, Regex, Markdown, Base64, UUID, tạo mật khẩu, tạo và đọc mã QR.

### 🧭 Tiện dụng

- Trung tâm tác vụ có tiến trình và nút hủy, thông báo Windows khi tác vụ dài hoàn tất.
- Lịch sử có tìm kiếm, bộ lọc và xuất CSV.
- Trang Cài đặt kiểm tra trực tiếp Python, FFmpeg và các thư viện đang dùng.

## Phím tắt

| Phím | Thao tác |
|---|---|
| <kbd>Ctrl</kbd> + <kbd>K</kbd> | Tìm công cụ và lệnh |
| <kbd>Ctrl</kbd> + <kbd>1</kbd> … <kbd>9</kbd> | Chuyển nhanh giữa các màn hình |
| <kbd>Ctrl</kbd> + <kbd>H</kbd> | Lịch sử tác vụ |
| <kbd>Ctrl</kbd> + <kbd>,</kbd> | Cài đặt |
| <kbd>Ctrl</kbd> + <kbd>/</kbd> | Danh sách phím tắt |
| <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Space</kbd> | Mở vùng tai thỏ từ bất kỳ đâu, đổi được trong phần tùy chỉnh |

Phím tắt của Image Editor Studio có trong [docs/SHORTCUTS.md](docs/SHORTCUTS.md).

## Quyền riêng tư và bảo mật

- Không quảng cáo, không theo dõi, không cần tài khoản.
- API key được mã hóa trên máy bằng Electron `safeStorage` (Windows DPAPI).
- Giao diện chạy trong sandbox với context isolation, tách biệt với phần xử lý tệp.

### Khi nào ứng dụng dùng mạng

| Tính năng | Dữ liệu gửi đi |
|---|---|
| Google Speech, lựa chọn **mặc định** khi chuyển giọng nói thành văn bản | Âm thanh được gửi tới Google |
| Whisper Cloud | Âm thanh được gửi tới Groq hoặc OpenAI, bằng API key của bạn |
| Giọng Google, lựa chọn **mặc định** khi chuyển văn bản thành giọng nói | Văn bản được gửi tới Google |
| Nhân bản giọng nói từ văn bản (engine tích hợp) | Văn bản được gửi tới Microsoft, hoặc Google khi dự phòng; mẫu giọng ở lại trên máy |
| ElevenLabs | Mẫu giọng và văn bản được gửi tới ElevenLabs, bằng API key của bạn |
| Kiểm tra bản mới, tự động tải bản cập nhật | Yêu cầu tới GitHub, không kèm tệp hay thông tin của bạn |
| Tách nền AI, Whisper offline | Tải mô hình về trong lần dùng đầu tiên; tệp của bạn không được gửi đi |

Muốn xử lý giọng nói hoàn toàn trên máy, hãy chọn **Whisper offline** và giọng **Windows SAPI5**.

Chi tiết có trong [docs/SECURITY.md](docs/SECURITY.md).

## Phát triển

**Công nghệ:** Electron, React 19, TypeScript, Vite, Tailwind CSS, Python 3.12, FFmpeg.

**Cần có:** Node.js 22, Python 3.12, cùng FFmpeg và FFprobe trong `PATH`.

```bash
git clone https://github.com/hphuc193/hpx-labs.git
cd hpx-labs
npm install
pip install -r requirements.txt

npm run build   # build giao diện
npm start       # mở ứng dụng
```

| Lệnh | Tác dụng |
|---|---|
| `npm run typecheck` | Kiểm tra kiểu TypeScript |
| `npm test` | Chạy unit test Python |
| `npm run test:integration` | Chạy integration test, gồm mọi công cụ với đúng tham số của giao diện |
| `npm run package:installer` | Đóng gói bộ cài và bản Portable vào `dist-release/` (cần cài thêm `pyinstaller`) |

```text
apps/desktop/main/       Tiến trình chính Electron, hàng đợi và worker pool
apps/desktop/preload/    Cầu nối an toàn giữa giao diện và hệ thống
apps/desktop/renderer/   Giao diện React
services/                Bộ xử lý Python: Office, PDF, ảnh, media, tệp tin, quy trình
tests/                   Unit test và integration test
website/                 Trang tải xuống trên GitHub Pages
```

Đẩy một tag `v*` lên GitHub sẽ tự động build và phát hành bộ cài cùng `latest.yml`, tệp mà ứng dụng dùng để biết có bản mới.

## Tài liệu

[Tính năng](docs/FEATURES.md) ·
[Kiến trúc](docs/ARCHITECTURE.md) ·
[Đóng gói](docs/BUILD.md) ·
[Kiểm thử](docs/TESTING.md) ·
[Bảo mật](docs/SECURITY.md) ·
[Lộ trình](docs/ROADMAP.md) ·
[Giấy phép thư viện](docs/LICENSING.md)

Gặp lỗi hoặc có ý tưởng? Hãy [mở một issue](https://github.com/hphuc193/hpx-labs/issues).

## Giấy phép

Phát hành theo [giấy phép MIT](LICENSE).
