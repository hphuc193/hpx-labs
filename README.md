<div align="center">

<img src="docs/images/banner.webp" alt="HPX labs: Image Editor Studio, Quy trình Tự động và Công cụ Video" width="100%" />

# HPX labs

**Mọi công cụ xử lý tệp. Chạy ngay trên máy bạn.**

Ảnh, PDF, video, âm thanh, xử lý hàng loạt và quy trình tự động trong một ứng dụng Windows.<br />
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

HPX labs gom **49 công cụ** xử lý tệp hằng ngày vào một ứng dụng, thay cho việc tải tệp lên nhiều trang web khác nhau.

- **Xử lý cục bộ mặc định.** Ảnh, PDF, video và tệp tin được xử lý trên máy bạn. Các dịch vụ giọng nói trực tuyến là [ngoại lệ được liệt kê rõ](#khi-nào-ứng-dụng-dùng-mạng).
- **Không ghi đè tệp gốc.** Kết quả luôn là tệp mới. Nếu trùng tên với một kết quả cũ, ứng dụng tự đổi tên, hỏi bạn hoặc ghi đè kết quả cũ, tùy cài đặt.
- **Không phải cài thêm gì.** Bộ cài đã kèm bộ xử lý Python và FFmpeg.
- **Tiếng Việt và tiếng Anh**, giao diện sáng, tối hoặc theo hệ thống.

## Ảnh chụp ứng dụng

### Tổng quan

Thả một tệp bất kỳ vào **Thả tệp thông minh** để nhận gợi ý công cụ phù hợp. Trang này cũng có thống kê, công cụ yêu thích và các tác vụ gần đây.

<img src="docs/images/screenshot-home.webp" alt="Trang Tổng quan với Thả tệp thông minh, thống kê và công cụ yêu thích" width="100%" />

### Quy trình Tự động

Ghép nhiều bước thành một quy trình rồi chạy cho nhiều tệp cùng lúc, ví dụ *Tách nền → Đổi kích thước → WebP*.

<img src="docs/images/screenshot-workflows.webp" alt="Trình tạo Quy trình Tự động với các mẫu có sẵn và danh sách bước xử lý" width="100%" />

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

> [!IMPORTANT]
> Bộ cài v1.4.1 và v1.5.0 bị lỗi màn hình trắng khi mở. Hãy dùng **v1.5.1 trở lên**.

## Tính năng

### 🎨 Hình ảnh

- **Image Editor Studio:** lớp, cắt theo tỷ lệ, cọ vẽ, hình khối, văn bản, watermark kéo thả, đồ thị màu và 15 bộ lọc phong cách.
- **AI Studio:** xóa vật thể khỏi ảnh và chỉnh sửa theo câu lệnh.
- **Tách nền AI** cục bộ bằng `rembg`.
- Chuyển đổi PNG, JPG, WebP, BMP, TIFF, ICO; nén, đổi kích thước, xoay và lật.
- Bộ đo màu, trích xuất bảng màu, xem và xóa EXIF, chuyển đổi Image ↔ Base64.

### 📄 PDF và tài liệu

- **Sắp xếp trang trực quan:** kéo thả ảnh thu nhỏ để đổi thứ tự, xoay hoặc xóa trang.
- Ghép, tách, chuyển đổi Ảnh ↔ PDF và trích xuất văn bản.
- **Đóng dấu chữ chìm** hỗ trợ tiếng Việt, **đánh số trang** với 6 vị trí.
- **Nén 4 mức**, từ không mất chất lượng đến nén mạnh.
- Đặt mật khẩu, hoặc gỡ mật khẩu khi bạn biết mật khẩu hiện tại.

### 🎬 Video

- Chuyển đổi MP4, WebM, MKV, MOV, AVI; nén và đổi độ phân giải.
- Cắt đoạn, tách âm thanh, tạo GIF, trích xuất khung hình.

### 🎙️ Âm thanh và giọng nói

- **Giọng nói thành văn bản**, xuất `.txt`, `.srt`, `.vtt` bằng Whisper offline, Google Speech hoặc Whisper Cloud (Groq/OpenAI).
- **Văn bản thành giọng nói** bằng giọng Google hoặc giọng Windows ngoại tuyến.
- **Nhân bản giọng nói** bằng engine tích hợp hoặc ElevenLabs.
- Chuyển đổi, cắt, lọc nhiễu và tăng âm lượng.

> Chỉ nhân bản giọng nói của chính bạn hoặc của người đã đồng ý.

### ⚡ Xử lý hàng loạt và quy trình tự động

- **14 thao tác hàng loạt** cho ảnh, PDF, video, âm thanh và mã băm. Có thể chạy song song, dừng, thử lại tệp lỗi và xuất báo cáo CSV.
- **5 mẫu quy trình có sẵn:** ảnh sản phẩm TMĐT, chia sẻ mạng xã hội, tối ưu ảnh cho website, chuẩn bị PDF gửi đi, video thành podcast.
- Tự tạo quy trình riêng, chia sẻ bằng tệp `.hpxflow.json`. Mật khẩu không được lưu vào tệp này.

### 🗂️ Tiện ích tệp tin

- Đổi tên hàng loạt có xem trước và hoàn tác.
- Tìm tệp trùng lặp, chuyển bản thừa vào Thùng rác và luôn giữ lại ít nhất một bản.
- Tính và đối chiếu mã băm, phân tích dung lượng thư mục, so sánh văn bản.

### 🧑‍💻 Công cụ lập trình

- JSON, YAML, CSV, SQL; giải mã JWT; thử Regex; xem trước Markdown và SVG.
- Base64/URL, UUID, mã QR, màu sắc, thời gian, độ tương phản WCAG và biểu đồ từ dữ liệu.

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
| `npm run test:integration` | Chạy integration test |
| `npm run package:installer` | Đóng gói bộ cài và bản Portable vào `dist-release/` (cần cài thêm `pyinstaller`) |

```text
apps/desktop/main/       Tiến trình chính Electron, hàng đợi và worker pool
apps/desktop/preload/    Cầu nối an toàn giữa giao diện và hệ thống
apps/desktop/renderer/   Giao diện React
services/                Bộ xử lý Python: ảnh, PDF, media, tệp tin, quy trình
tests/                   Unit test và integration test
website/                 Trang tải xuống trên GitHub Pages
```

Đẩy một tag `v*` lên GitHub sẽ tự động build và phát hành bộ cài.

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
