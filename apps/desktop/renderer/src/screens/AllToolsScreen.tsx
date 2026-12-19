import React, { useState } from 'react';
import {
  Grid,
  Search,
  Image as ImageIcon,
  FileText,
  Video,
  FolderSync,
  Code2,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { NavItem, ToolItem } from '../types';
import { useI18n } from '../contexts/I18nContext';
import { Badge } from '../components/ui/Badge';

interface AllToolsScreenProps {
  onNavigate: (screen: NavItem) => void;
}

export const AllToolsScreen: React.FC<AllToolsScreenProps> = ({ onNavigate }) => {
  const { t } = useI18n();
  const [search, setSearch] = useState<string>('');
  const [filterCat, setFilterCat] = useState<string>('all');

  const tools: ToolItem[] = [
    // Creative Studios
    { id: 'image_studio', name: 'Image Editor Studio', category: 'image_studio', description: 'Không gian chỉnh sửa ảnh chuyên nghiệp: Xóa vật thể AI (Inpaint), Chỉnh sửa theo câu lệnh AI, Canvas zoom/pan, Layers, Crop, Watermark, Đồ thị HSL', iconName: 'layers', badge: 'AI Studio' },

    // Image Tools
    { id: 'img_convert', name: 'Chuyển đổi định dạng ảnh', category: 'image', description: 'Chuyển đổi giữa PNG, JPG, WebP, BMP, TIFF, ICO', iconName: 'image' },
    { id: 'img_compress', name: 'Nén tối ưu dung lượng ảnh', category: 'image', description: 'Giảm dung lượng JPEG, PNG, WebP với chất lượng tùy biến', iconName: 'image' },
    { id: 'img_edit', name: 'Chỉnh sửa, Resize & Cắt xén', category: 'image', description: 'Đổi kích thước ảnh, xoay, lật và đóng dấu bản quyền watermark', iconName: 'image' },
    { id: 'img_rembg', name: 'Tách nền thông minh AI (rembg)', category: 'image', description: 'Tách nền vật thể/chân dung ngoại tuyến với mô hình AI U2-Net', iconName: 'sparkles', badge: 'AI' },
    { id: 'img_eyedropper', name: 'Bộ đo màu & Bảng màu (Palette)', category: 'image', description: 'Phóng to pixel 1x–8x để lấy màu HEX, RGB, HSL và xuất bảng màu', iconName: 'palette' },
    { id: 'img_exif', name: 'Soi & Xóa Metadata EXIF', category: 'image', description: 'Xem chi tiết máy ảnh, GPS và xóa sạch metadata bảo vệ riêng tư', iconName: 'image' },
    { id: 'img_base64', name: 'Ảnh sang Base64 & Ngược lại', category: 'image', description: 'Chuyển đổi hình ảnh sang chuỗi Data URL Base64 cho lập trình', iconName: 'code' },

    // PDF Tools
    { id: 'pdf_merge', name: 'Ghép nối tệp PDF (Merge)', category: 'pdf', description: 'Hợp nhất nhiều tài liệu PDF có thể kéo thả sắp xếp lại trang', iconName: 'file' },
    { id: 'pdf_split', name: 'Chia tách trang PDF (Split)', category: 'pdf', description: 'Tách từng trang riêng hoặc xuất theo dải trang chỉ định', iconName: 'scissors' },
    { id: 'pdf_img_to_pdf', name: 'Chuyển đổi Ảnh sang PDF', category: 'pdf', description: 'Ghép tập hình ảnh PNG/JPG thành 1 tệp tài liệu PDF chuẩn', iconName: 'file' },
    { id: 'pdf_to_images', name: 'Xuất trang PDF sang Hình ảnh', category: 'pdf', description: 'Trích xuất toàn bộ các trang PDF thành các tệp ảnh PNG', iconName: 'image' },
    { id: 'pdf_compress', name: 'Nén tối ưu tài liệu PDF', category: 'pdf', description: 'Tối ưu luồng stream giúp giảm dung lượng tệp PDF lưu trữ', iconName: 'minimize' },
    { id: 'pdf_protect', name: 'Bảo vệ tài liệu bằng Mật khẩu', category: 'pdf', description: 'Mã hóa tài liệu PDF bảo mật chống xem trái phép', iconName: 'lock' },
    { id: 'pdf_extract_text', name: 'Trích xuất văn bản từ PDF', category: 'pdf', description: 'Trích xuất toàn bộ nội dung text sạch ra tệp TXT', iconName: 'file' },

    // Media Tools
    { id: 'media_convert', name: 'Chuyển đổi định dạng Video', category: 'media', description: 'Chuyển đổi giữa MP4, WebM, MKV, MOV, AVI với H.264/VP9', iconName: 'video' },
    { id: 'media_trim', name: 'Cắt đoạn Video & Audio', category: 'media', description: 'Cắt chính xác đoạn video clip theo mốc thời gian với trình phát xem trước', iconName: 'scissors' },
    { id: 'media_audio', name: 'Trích xuất Âm thanh từ Video', category: 'media', description: 'Tách âm thanh ra định dạng MP3, WAV, AAC, FLAC, OGG', iconName: 'music' },
    { id: 'media_gif', name: 'Tạo ảnh động GIF từ Video', category: 'media', description: 'Tạo ảnh GIF động chất lượng cao 2-pass palettegen từ clip', iconName: 'film' },
    { id: 'media_frame', name: 'Chụp khung hình video (Snapshot)', category: 'media', description: 'Trích xuất frame hình ảnh sắc nét tại giây bất kỳ trong video', iconName: 'camera' },

    // Audio & Speech Tools
    { id: 'audio_clone', name: 'Nhân bản giọng nói AI (Voice Cloning)', category: 'audio', description: 'Clone giọng nói từ tệp Audio hoặc Video mẫu (5s - 30s), tạo giọng đọc bất kỳ hoặc biến đổi giọng nói với mô hình Neural & ElevenLabs', iconName: 'sparkles', badge: 'AI Clone' },
    { id: 'audio_stt', name: 'Chuyển âm thanh thành văn bản (Speech to Text)', category: 'audio', description: 'Nhận diện giọng nói từ tệp âm thanh hoặc ghi âm trực tiếp micro, xuất phụ đề SRT/VTT', iconName: 'mic', badge: 'AI STT' },
    { id: 'audio_tts', name: 'Chuyển văn bản thành giọng nói (Text to Speech)', category: 'audio', description: 'Tạo giọng đọc tự nhiên đa ngôn ngữ (Việt, Anh, Nhật...) với tùy biến tốc độ đọc', iconName: 'volume', badge: 'TTS' },
    { id: 'audio_convert', name: 'Chuyển đổi & Trích xuất Âm thanh', category: 'audio', description: 'Chuyển đổi giữa MP3, WAV, AAC, M4A, FLAC, OGG, OPUS chuẩn 320kbps/Lossless', iconName: 'music' },
    { id: 'audio_trim', name: 'Cắt & Tỉa đoạn âm thanh', category: 'audio', description: 'Cắt chính xác từng giây với hiệu ứng Fade-in và Fade-out mượt mà', iconName: 'scissors' },
    { id: 'audio_enhance', name: 'Tăng âm lượng & Khử ồn (Denoiser)', category: 'audio', description: 'Khuếch đại âm thanh +15dB, chuẩn hóa EBU R128 và lọc tiếng ồn micro/quạt gió', iconName: 'sliders' },

    // File Utilities
    { id: 'file_rename', name: 'Đổi tên tệp hàng loạt (Batch Rename)', category: 'file', description: 'Đánh số thứ tự, tìm & thay thế, xem trước thời gian thực', iconName: 'folder' },
    { id: 'file_hash', name: 'Tính mã băm toàn vẹn (Hashes)', category: 'file', description: 'Tính toán SHA-256, SHA-512, MD5, SHA-1 theo luồng dữ liệu lớn', iconName: 'hash' },
    { id: 'file_verifier', name: 'Kiểm tra Checksum (Verifier)', category: 'file', description: 'So khớp mã băm tệp tải về với mã tác giả phát hành (Match/Mismatch)', iconName: 'hash' },
    { id: 'file_analyzer', name: 'Phân tích dung lượng thư mục', category: 'file', description: 'Quét thư mục và liệt kê các tệp chiếm nhiều dung lượng nhất', iconName: 'pie' },
    { id: 'file_duplicate', name: 'Tìm tệp tin trùng lặp (Duplicate Finder)', category: 'file', description: 'Tìm các tệp trùng lặp 100% bằng thuật toán so khớp SHA-256', iconName: 'copy' },
    { id: 'file_diff', name: 'So sánh nội dung văn bản (Text Diff)', category: 'file', description: 'Xem sự khác biệt từng dòng giữa 2 tệp văn bản', iconName: 'diff' },

    // Developer Tools
    { id: 'dev_json', name: 'Format & Minify JSON', category: 'dev', description: 'Định dạng, làm gọn và kiểm tra lỗi cú pháp JSON', iconName: 'code' },
    { id: 'dev_yaml', name: 'Chuyển đổi JSON <-> YAML', category: 'dev', description: 'Chuyển đổi hai chiều giữa JSON và YAML', iconName: 'code' },
    { id: 'dev_csv', name: 'Chuyển đổi JSON <-> CSV', category: 'dev', description: 'Xuất mảng dữ liệu JSON thành bảng tính CSV và ngược lại', iconName: 'table' },
    { id: 'dev_sql', name: 'Định dạng câu lệnh SQL', category: 'dev', description: 'Làm đẹp và thụt dòng câu truy vấn SQL chuẩn', iconName: 'database' },
    { id: 'dev_jwt', name: 'Giải mã JWT Token cục bộ', category: 'dev', description: 'Phân tích Header & Payload của JWT an toàn ngoại tuyến', iconName: 'key' },
    { id: 'dev_regex', name: 'Kiểm tra biểu thức chính quy (Regex)', category: 'dev', description: 'Sandbox kiểm tra mẫu regex và phân tách capture groups', iconName: 'search' },
    { id: 'dev_markdown', name: 'Trình xem trước Markdown thời gian thực', category: 'dev', description: 'Soạn thảo Markdown với khung render HTML song song', iconName: 'eye' },
    { id: 'dev_svg', name: 'Dọn dẹp & Xem trước SVG', category: 'dev', description: 'Làm sạch doctype/comment và hiển thị hình ảnh SVG trực tiếp', iconName: 'sparkles' },
    { id: 'dev_qr', name: 'Tạo mã QR tùy chỉnh', category: 'dev', description: 'Tạo mã QR từ URL hoặc text với màu sắc và mức sửa lỗi', iconName: 'qr' },
    { id: 'dev_uuid', name: 'Tạo mã định danh UUID v4', category: 'dev', description: 'Sinh danh sách UUID ngẫu nhiên hàng loạt', iconName: 'hash' }
  ];

  const filtered = tools.filter((t) => {
    const matchCat =
      filterCat === 'all' ||
      t.category === filterCat ||
      (filterCat === 'studio' && t.category.includes('studio'));
    const matchSearch =
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.description.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary flex items-center gap-2">
            <Grid className="w-5 h-5 text-accent" />
            <span>Tất cả Công cụ ({tools.length})</span>
          </h1>
          <p className="text-secondary text-xs mt-1">
            Tra cứu nhanh và khởi động bất kỳ công cụ xử lý tệp nào trong bộ ứng dụng.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Tìm kiếm công cụ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-subtle border border-default rounded pl-9 pr-3 py-1.5 text-xs text-primary focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap gap-1.5 border-b border-default pb-3">
        {[
          { id: 'all', label: 'Tất cả' },
          { id: 'studio', label: 'Creative Studios' },
          { id: 'image', label: t('nav.image') },
          { id: 'pdf', label: t('nav.pdf') },
          { id: 'media', label: t('nav.media') },
          { id: 'audio', label: t('nav.audio') },
          { id: 'file', label: t('nav.file') },
          { id: 'dev', label: t('nav.dev') }
        ].map((c) => (
          <button
            key={c.id}
            onClick={() => setFilterCat(c.id)}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
              filterCat === c.id
                ? 'btn-primary shadow-xs'
                : 'bg-subtle text-secondary hover:text-primary border border-default hover:bg-surface-hover'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map((tool) => (
          <div
            key={tool.id}
            onClick={() => onNavigate(tool.category)}
            className="group p-4 rounded-lg bg-surface hover:bg-subtle border border-default hover:border-strong transition-all cursor-pointer flex flex-col justify-between space-y-3"
          >
            <div>
              <div className="flex justify-between items-start">
                <div className="w-8 h-8 rounded bg-subtle text-accent flex items-center justify-center border border-default">
                  <Grid className="w-4 h-4" />
                </div>
                {tool.badge && (
                  <Badge variant="success">{tool.badge}</Badge>
                )}
              </div>
              <h3 className="font-medium text-primary text-xs mt-3">
                {tool.name}
              </h3>
              <p className="text-[11px] text-muted mt-1 line-clamp-2 leading-relaxed">
                {tool.description}
              </p>
            </div>

            <div className="flex items-center gap-1 text-[11px] font-medium text-accent pt-2 border-t border-default">
              <span>{t('home.open_tool')}</span>
              <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-1" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
