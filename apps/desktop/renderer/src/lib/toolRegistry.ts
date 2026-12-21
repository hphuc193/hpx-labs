import {
  Layers,
  Image as ImageIcon,
  FileText,
  Video,
  Mic,
  FolderSync,
  Code2,
  Zap,
  Sparkles,
  Scissors,
  Minimize2,
  Lock,
  Unlock,
  Palette,
  Hash,
  ShieldCheck,
  PieChart,
  Files,
  FileDiff,
  Film,
  Camera,
  Music,
  Volume2,
  Wand2,
  QrCode,
  KeyRound,
  Search,
  Eye,
  Database,
  FileJson,
  Stamp,
  ListOrdered,
  LayoutGrid,
  ScanLine,
  Type
} from 'lucide-react';
import type { NavItem } from '../types';

export type ToolGroup = 'studio' | 'image' | 'pdf' | 'media' | 'audio' | 'file' | 'dev' | 'automation';

export interface ToolDef {
  id: string;
  screen: NavItem;
  tab?: string;
  group: ToolGroup;
  name: { vi: string; en: string };
  desc: { vi: string; en: string };
  icon: React.ComponentType<{ className?: string }>;
  keywords?: string;
  badge?: string;
  /** file extensions this tool accepts — used by Smart Drop suggestions */
  accepts?: string[];
  isNew?: boolean;
}

const IMG = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tif', 'tiff', 'gif', 'ico'];
const PDF = ['pdf'];
const VID = ['mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v'];
const AUD = ['mp3', 'wav', 'flac', 'ogg', 'aac', 'm4a', 'opus'];

export const TOOLS: ToolDef[] = [
  // Studio
  { id: 'image_studio', screen: 'image_studio', group: 'studio', icon: Layers, badge: 'Pro', accepts: IMG,
    name: { vi: 'Image Editor Studio', en: 'Image Editor Studio' },
    desc: { vi: 'Chỉnh sửa đa lớp, AI xóa vật thể, HSL, cắt, watermark', en: 'Layered editing, AI object removal, HSL, crop, watermark' },
    keywords: 'photoshop canvas layer inpaint ai edit' },

  // Image
  { id: 'img_convert', screen: 'image', tab: 'convert', group: 'image', icon: ImageIcon, accepts: IMG,
    name: { vi: 'Chuyển đổi định dạng ảnh', en: 'Convert image format' },
    desc: { vi: 'PNG, JPG, WebP, BMP, TIFF, ICO', en: 'PNG, JPG, WebP, BMP, TIFF, ICO' }, keywords: 'convert webp png jpg ico' },
  { id: 'img_compress', screen: 'image', tab: 'compress', group: 'image', icon: Minimize2, accepts: IMG,
    name: { vi: 'Nén ảnh', en: 'Compress image' },
    desc: { vi: 'Giảm dung lượng với chất lượng tùy chỉnh', en: 'Shrink file size with adjustable quality' }, keywords: 'compress optimize reduce size' },
  { id: 'img_resize', screen: 'image', tab: 'resize', group: 'image', icon: ScanLine, accepts: IMG,
    name: { vi: 'Đổi kích thước & Cắt ảnh', en: 'Resize & crop image' },
    desc: { vi: 'Theo pixel hoặc phần trăm, giữ tỷ lệ', en: 'By pixels or percent, keep aspect ratio' }, keywords: 'resize scale crop' },
  { id: 'img_edit', screen: 'image', tab: 'edit', group: 'image', icon: Stamp, accepts: IMG,
    name: { vi: 'Bộ lọc & Watermark ảnh', en: 'Filters & watermark' },
    desc: { vi: 'Sáng, tương phản, xoay, đóng dấu tiếng Việt', en: 'Brightness, contrast, rotate, Unicode watermark' }, keywords: 'filter watermark rotate flip' },
  { id: 'img_rembg', screen: 'image', tab: 'rembg', group: 'image', icon: Wand2, badge: 'AI', accepts: IMG,
    name: { vi: 'Tách nền AI', en: 'AI background removal' },
    desc: { vi: 'Xóa phông nền ngoại tuyến bằng U2-Net', en: 'Offline background removal with U2-Net' }, keywords: 'remove background rembg transparent' },
  { id: 'img_eyedropper', screen: 'image', tab: 'eyedropper', group: 'image', icon: Palette, accepts: IMG,
    name: { vi: 'Lấy màu & Bảng màu', en: 'Eyedropper & palette' },
    desc: { vi: 'HEX, RGB, HSL và màu chủ đạo', en: 'HEX, RGB, HSL and dominant colors' }, keywords: 'color picker palette' },
  { id: 'img_exif', screen: 'image', tab: 'exif', group: 'image', icon: ShieldCheck, accepts: IMG,
    name: { vi: 'Xem & Xóa EXIF', en: 'View & strip EXIF' },
    desc: { vi: 'Bảo vệ riêng tư: GPS, máy ảnh', en: 'Privacy: GPS, camera metadata' }, keywords: 'exif metadata gps privacy' },
  { id: 'img_base64', screen: 'image', tab: 'base64', group: 'image', icon: Code2, accepts: IMG,
    name: { vi: 'Ảnh ↔ Base64', en: 'Image ↔ Base64' },
    desc: { vi: 'Data URL cho lập trình', en: 'Data URLs for developers' }, keywords: 'base64 data url' },

  // PDF
  { id: 'pdf_merge', screen: 'pdf', tab: 'merge', group: 'pdf', icon: Layers, accepts: PDF,
    name: { vi: 'Ghép PDF', en: 'Merge PDF' },
    desc: { vi: 'Nối nhiều tệp theo thứ tự tùy chọn', en: 'Combine files in any order' }, keywords: 'merge combine join' },
  { id: 'pdf_organize', screen: 'pdf', tab: 'organize', group: 'pdf', icon: LayoutGrid, accepts: PDF, isNew: true,
    name: { vi: 'Sắp xếp & Xoay trang PDF', en: 'Organize & rotate pages' },
    desc: { vi: 'Xem thu nhỏ, kéo đổi thứ tự, xoay, xóa trang', en: 'Thumbnails, drag to reorder, rotate, delete' }, keywords: 'organize reorder rotate delete pages' },
  { id: 'pdf_split', screen: 'pdf', tab: 'split', group: 'pdf', icon: Scissors, accepts: PDF,
    name: { vi: 'Tách PDF', en: 'Split PDF' },
    desc: { vi: 'Theo dải trang hoặc từng trang', en: 'By page ranges or every page' }, keywords: 'split extract pages' },
  { id: 'pdf_compress', screen: 'pdf', tab: 'compress', group: 'pdf', icon: Minimize2, accepts: PDF,
    name: { vi: 'Nén PDF', en: 'Compress PDF' },
    desc: { vi: 'Nén lại ảnh nhúng, 4 mức chất lượng', en: 'Re-compress embedded images, 4 levels' }, keywords: 'compress reduce size scan' },
  { id: 'pdf_watermark', screen: 'pdf', tab: 'watermark', group: 'pdf', icon: Stamp, accepts: PDF, isNew: true,
    name: { vi: 'Đóng dấu PDF', en: 'Watermark PDF' },
    desc: { vi: 'Chữ chìm chéo trang, hỗ trợ tiếng Việt', en: 'Diagonal text watermark, Unicode' }, keywords: 'watermark stamp confidential draft' },
  { id: 'pdf_page_numbers', screen: 'pdf', tab: 'page_numbers', group: 'pdf', icon: ListOrdered, accepts: PDF, isNew: true,
    name: { vi: 'Đánh số trang PDF', en: 'Add page numbers' },
    desc: { vi: 'Vị trí, định dạng "1 / 10"', en: 'Position and "1 / 10" format' }, keywords: 'page numbers footer' },
  { id: 'pdf_img_to_pdf', screen: 'pdf', tab: 'img_to_pdf', group: 'pdf', icon: ImageIcon, accepts: IMG,
    name: { vi: 'Ảnh sang PDF', en: 'Images to PDF' },
    desc: { vi: 'Ghép ảnh thành một tài liệu', en: 'Combine images into one document' }, keywords: 'images to pdf jpg' },
  { id: 'pdf_to_img', screen: 'pdf', tab: 'pdf_to_img', group: 'pdf', icon: ImageIcon, accepts: PDF,
    name: { vi: 'PDF sang ảnh', en: 'PDF to images' },
    desc: { vi: 'Xuất trang PNG theo DPI', en: 'Export pages as PNG by DPI' }, keywords: 'pdf to png jpg' },
  { id: 'pdf_protect', screen: 'pdf', tab: 'password', group: 'pdf', icon: Lock, accepts: PDF,
    name: { vi: 'Đặt mật khẩu PDF', en: 'Protect PDF' },
    desc: { vi: 'Mã hóa chống xem trái phép', en: 'Encrypt against unauthorized access' }, keywords: 'password encrypt protect' },
  { id: 'pdf_unlock', screen: 'pdf', tab: 'unlock', group: 'pdf', icon: Unlock, accepts: PDF, isNew: true,
    name: { vi: 'Gỡ mật khẩu PDF', en: 'Unlock PDF' },
    desc: { vi: 'Bỏ bảo vệ khi bạn có mật khẩu', en: 'Remove protection with your password' }, keywords: 'unlock decrypt remove password' },
  { id: 'pdf_extract_text', screen: 'pdf', tab: 'extract_text', group: 'pdf', icon: Type, accepts: PDF,
    name: { vi: 'Trích xuất văn bản PDF', en: 'Extract PDF text' },
    desc: { vi: 'Xuất nội dung ra TXT', en: 'Export content to TXT' }, keywords: 'text extract txt' },

  // Video
  { id: 'media_convert', screen: 'media', tab: 'convert', group: 'media', icon: Video, accepts: VID,
    name: { vi: 'Chuyển đổi & Nén video', en: 'Convert & compress video' },
    desc: { vi: 'MP4, WebM, MKV, MOV, CRF, độ phân giải', en: 'MP4, WebM, MKV, MOV, CRF, resolution' }, keywords: 'convert compress mp4 webm h264' },
  { id: 'media_trim', screen: 'media', tab: 'trim', group: 'media', icon: Scissors, accepts: VID,
    name: { vi: 'Cắt video', en: 'Trim video' },
    desc: { vi: 'Chọn mốc bắt đầu & kết thúc', en: 'Pick start and end time' }, keywords: 'trim cut clip' },
  { id: 'media_audio', screen: 'media', tab: 'audio', group: 'media', icon: Music, accepts: VID,
    name: { vi: 'Tách âm thanh từ video', en: 'Extract audio' },
    desc: { vi: 'MP3, WAV, AAC, FLAC', en: 'MP3, WAV, AAC, FLAC' }, keywords: 'extract audio mp3' },
  { id: 'media_gif', screen: 'media', tab: 'gif', group: 'media', icon: Film, accepts: VID,
    name: { vi: 'Video sang GIF', en: 'Video to GIF' },
    desc: { vi: 'GIF chất lượng cao 2-pass', en: 'High-quality 2-pass GIF' }, keywords: 'gif animation' },
  { id: 'media_frame', screen: 'media', tab: 'frame', group: 'media', icon: Camera, accepts: VID,
    name: { vi: 'Chụp khung hình', en: 'Extract frame' },
    desc: { vi: 'Ảnh tại thời điểm bất kỳ', en: 'Snapshot at any timestamp' }, keywords: 'frame snapshot screenshot' },

  // Audio
  { id: 'audio_stt', screen: 'audio', tab: 'stt', group: 'audio', icon: Mic, badge: 'AI', accepts: [...AUD, ...VID],
    name: { vi: 'Giọng nói thành văn bản', en: 'Speech to text' },
    desc: { vi: 'Phụ đề SRT/VTT, Whisper, Google', en: 'SRT/VTT subtitles, Whisper, Google' }, keywords: 'transcribe subtitle whisper stt' },
  { id: 'audio_tts', screen: 'audio', tab: 'tts', group: 'audio', icon: Volume2,
    name: { vi: 'Văn bản thành giọng nói', en: 'Text to speech' },
    desc: { vi: 'Giọng đọc tự nhiên đa ngôn ngữ', en: 'Natural multilingual voices' }, keywords: 'tts voice read aloud' },
  { id: 'audio_clone', screen: 'audio', tab: 'clone', group: 'audio', icon: Sparkles, badge: 'AI', accepts: [...AUD, ...VID],
    name: { vi: 'Nhân bản giọng nói', en: 'Voice cloning' },
    desc: { vi: 'Neural cục bộ & ElevenLabs', en: 'Local neural & ElevenLabs' }, keywords: 'voice clone' },
  { id: 'audio_convert', screen: 'audio', tab: 'convert', group: 'audio', icon: Music, accepts: [...AUD, ...VID],
    name: { vi: 'Chuyển đổi âm thanh', en: 'Convert audio' },
    desc: { vi: 'MP3, WAV, FLAC, OGG, AAC, OPUS', en: 'MP3, WAV, FLAC, OGG, AAC, OPUS' }, keywords: 'convert mp3 wav' },
  { id: 'audio_trim', screen: 'audio', tab: 'trim', group: 'audio', icon: Scissors, accepts: AUD,
    name: { vi: 'Cắt âm thanh', en: 'Trim audio' },
    desc: { vi: 'Fade-in / fade-out mượt mà', en: 'Smooth fade-in / fade-out' }, keywords: 'trim cut ringtone' },
  { id: 'audio_enhance', screen: 'audio', tab: 'enhance', group: 'audio', icon: Wand2, accepts: AUD,
    name: { vi: 'Khử ồn & Chuẩn hóa', en: 'Denoise & normalize' },
    desc: { vi: 'Tăng âm lượng, EBU R128, lọc tạp âm', en: 'Boost, EBU R128, noise filter' }, keywords: 'denoise normalize louder' },

  // File
  { id: 'file_rename', screen: 'file', tab: 'rename', group: 'file', icon: FolderSync,
    name: { vi: 'Đổi tên hàng loạt', en: 'Batch rename' },
    desc: { vi: 'Đánh số, regex, xem trước, hoàn tác', en: 'Numbering, regex, preview, undo' }, keywords: 'rename batch regex' },
  { id: 'file_hash', screen: 'file', tab: 'hash', group: 'file', icon: Hash,
    name: { vi: 'Tính mã băm', en: 'File hashes' },
    desc: { vi: 'SHA-256, SHA-512, MD5, SHA-1', en: 'SHA-256, SHA-512, MD5, SHA-1' }, keywords: 'hash checksum sha256 md5' },
  { id: 'file_verifier', screen: 'file', tab: 'verifier', group: 'file', icon: ShieldCheck,
    name: { vi: 'Kiểm tra checksum', en: 'Verify checksum' },
    desc: { vi: 'So khớp mã băm tải về', en: 'Match a downloaded file hash' }, keywords: 'verify checksum' },
  { id: 'file_analyzer', screen: 'file', tab: 'analyzer', group: 'file', icon: PieChart,
    name: { vi: 'Phân tích dung lượng', en: 'Disk usage analyzer' },
    desc: { vi: 'Tìm tệp lớn chiếm chỗ', en: 'Find large files' }, keywords: 'disk usage size folder' },
  { id: 'file_duplicate', screen: 'file', tab: 'duplicate', group: 'file', icon: Files,
    name: { vi: 'Tìm tệp trùng lặp', en: 'Duplicate finder' },
    desc: { vi: 'So khớp SHA-256, chuyển vào Thùng rác', en: 'SHA-256 match, move to Recycle Bin' }, keywords: 'duplicate clean' },
  { id: 'file_diff', screen: 'file', tab: 'diff', group: 'file', icon: FileDiff,
    name: { vi: 'So sánh văn bản', en: 'Text diff' },
    desc: { vi: 'Khác biệt từng dòng', en: 'Line-by-line differences' }, keywords: 'diff compare' },

  // Dev
  { id: 'dev_json', screen: 'dev', tab: 'json', group: 'dev', icon: FileJson,
    name: { vi: 'JSON Formatter', en: 'JSON formatter' },
    desc: { vi: 'Định dạng, nén, kiểm tra lỗi', en: 'Format, minify, validate' }, keywords: 'json format' },
  { id: 'dev_yaml', screen: 'dev', tab: 'yaml', group: 'dev', icon: Code2,
    name: { vi: 'JSON ↔ YAML', en: 'JSON ↔ YAML' }, desc: { vi: 'Chuyển đổi hai chiều', en: 'Two-way conversion' }, keywords: 'yaml' },
  { id: 'dev_csv', screen: 'dev', tab: 'csv', group: 'dev', icon: Database,
    name: { vi: 'JSON ↔ CSV', en: 'JSON ↔ CSV' }, desc: { vi: 'Bảng tính từ dữ liệu', en: 'Spreadsheet from data' }, keywords: 'csv excel' },
  { id: 'dev_sql', screen: 'dev', tab: 'sql', group: 'dev', icon: Database,
    name: { vi: 'SQL Formatter', en: 'SQL formatter' }, desc: { vi: 'Làm đẹp truy vấn', en: 'Pretty-print queries' }, keywords: 'sql' },
  { id: 'dev_jwt', screen: 'dev', tab: 'jwt', group: 'dev', icon: KeyRound,
    name: { vi: 'Giải mã JWT', en: 'JWT decoder' }, desc: { vi: 'Header & payload cục bộ', en: 'Local header & payload' }, keywords: 'jwt token' },
  { id: 'dev_regex', screen: 'dev', tab: 'regex', group: 'dev', icon: Search,
    name: { vi: 'Regex Tester', en: 'Regex tester' }, desc: { vi: 'Kiểm tra mẫu & nhóm', en: 'Test patterns & groups' }, keywords: 'regex' },
  { id: 'dev_markdown', screen: 'dev', tab: 'markdown', group: 'dev', icon: Eye,
    name: { vi: 'Markdown Preview', en: 'Markdown preview' }, desc: { vi: 'Xem trước an toàn', en: 'Sanitized preview' }, keywords: 'markdown md' },
  { id: 'dev_qr', screen: 'dev', tab: 'qr', group: 'dev', icon: QrCode,
    name: { vi: 'Tạo mã QR', en: 'QR generator' }, desc: { vi: 'Màu & mức sửa lỗi', en: 'Colors & error correction' }, keywords: 'qr code' },
  { id: 'dev_uuid', screen: 'dev', tab: 'uuid', group: 'dev', icon: Hash,
    name: { vi: 'Tạo UUID', en: 'UUID generator' }, desc: { vi: 'UUID v4 hàng loạt', en: 'Bulk UUID v4' }, keywords: 'uuid guid' },
  { id: 'dev_contrast', screen: 'dev', tab: 'contrast', group: 'dev', icon: Palette,
    name: { vi: 'Tương phản WCAG', en: 'WCAG contrast' }, desc: { vi: 'Kiểm tra AA / AAA', en: 'Check AA / AAA' }, keywords: 'contrast accessibility' },

  // Automation
  { id: 'batch', screen: 'batch', group: 'automation', icon: Zap, accepts: [...IMG, ...PDF, ...VID, ...AUD],
    name: { vi: 'Xử lý hàng loạt', en: 'Batch processing' },
    desc: { vi: 'Áp dụng một thao tác cho hàng trăm tệp, song song', en: 'Apply one operation to hundreds of files, in parallel' }, keywords: 'batch bulk mass' },
  { id: 'workflow', screen: 'workflow', group: 'automation', icon: Sparkles, accepts: [...IMG, ...PDF, ...VID, ...AUD],
    name: { vi: 'Quy trình tự động', en: 'Workflows' },
    desc: { vi: 'Ghép nhiều bước thành dây chuyền tái sử dụng', en: 'Chain steps into reusable pipelines' }, keywords: 'workflow pipeline automation chain' }
];

export const TOOL_GROUPS: { id: ToolGroup; screen?: NavItem; name: { vi: string; en: string } }[] = [
  { id: 'studio', screen: 'image_studio', name: { vi: 'Studio', en: 'Studio' } },
  { id: 'image', screen: 'image', name: { vi: 'Hình ảnh', en: 'Image' } },
  { id: 'pdf', screen: 'pdf', name: { vi: 'PDF', en: 'PDF' } },
  { id: 'media', screen: 'media', name: { vi: 'Video', en: 'Video' } },
  { id: 'audio', screen: 'audio', name: { vi: 'Âm thanh', en: 'Audio' } },
  { id: 'file', screen: 'file', name: { vi: 'Tệp tin', en: 'Files' } },
  { id: 'dev', screen: 'dev', name: { vi: 'Lập trình', en: 'Developer' } },
  { id: 'automation', name: { vi: 'Tự động hóa', en: 'Automation' } }
];

export const getTool = (id: string): ToolDef | undefined => TOOLS.find((t) => t.id === id);

/** Suggest tools for dropped files (by extension of the majority of files). */
export function suggestToolsForFiles(paths: string[]): ToolDef[] {
  const exts = paths.map((p) => (p.split('.').pop() || '').toLowerCase());
  const scored = TOOLS.filter((t) => t.accepts && t.accepts.length > 0)
    .map((t) => ({ t, score: exts.filter((e) => t.accepts!.includes(e)).length }))
    .filter((x) => x.score > 0);
  // Prefer specialized tools; automation tools go last; multi-file helpers first when several files
  scored.sort((a, b) => {
    const auto = (x: ToolDef) => (x.group === 'automation' ? 1 : 0);
    if (auto(a.t) !== auto(b.t)) return auto(a.t) - auto(b.t);
    return b.score - a.score;
  });
  const list = scored.map((x) => x.t);
  if (paths.length > 1) {
    const merge = list.filter((t) => t.id === 'pdf_merge' || t.id === 'pdf_img_to_pdf');
    return [...merge, ...list.filter((t) => !merge.includes(t))].slice(0, 8);
  }
  return list.slice(0, 8);
}

/** Human-friendly names for worker actions (history, task center). */
const ACTION_LABELS: Record<string, { vi: string; en: string }> = {
  'image:convert': { vi: 'Chuyển đổi ảnh', en: 'Convert image' },
  'image:compress': { vi: 'Nén ảnh', en: 'Compress image' },
  'image:edit': { vi: 'Chỉnh sửa ảnh', en: 'Edit image' },
  'image:remove_bg': { vi: 'Tách nền AI', en: 'AI background removal' },
  'image:remove_meta': { vi: 'Xóa EXIF', en: 'Strip EXIF' },
  'image:from_base64': { vi: 'Base64 sang ảnh', en: 'Base64 to image' },
  'image:ai_inpaint': { vi: 'AI xóa vật thể', en: 'AI inpaint' },
  'image:ai_edit': { vi: 'Chỉnh sửa AI', en: 'AI edit' },
  'pdf:merge': { vi: 'Ghép PDF', en: 'Merge PDF' },
  'pdf:split': { vi: 'Tách PDF', en: 'Split PDF' },
  'pdf:organize': { vi: 'Sắp xếp trang PDF', en: 'Organize PDF' },
  'pdf:compress': { vi: 'Nén PDF', en: 'Compress PDF' },
  'pdf:watermark': { vi: 'Đóng dấu PDF', en: 'Watermark PDF' },
  'pdf:page_numbers': { vi: 'Đánh số trang PDF', en: 'PDF page numbers' },
  'pdf:images_to_pdf': { vi: 'Ảnh sang PDF', en: 'Images to PDF' },
  'pdf:pdf_to_images': { vi: 'PDF sang ảnh', en: 'PDF to images' },
  'pdf:protect': { vi: 'Đặt mật khẩu PDF', en: 'Protect PDF' },
  'pdf:unlock': { vi: 'Gỡ mật khẩu PDF', en: 'Unlock PDF' },
  'pdf:extract_text': { vi: 'Trích xuất văn bản', en: 'Extract text' },
  'media:convert': { vi: 'Chuyển đổi video', en: 'Convert video' },
  'media:trim': { vi: 'Cắt video', en: 'Trim video' },
  'media:extract_audio': { vi: 'Tách âm thanh', en: 'Extract audio' },
  'media:extract_frame': { vi: 'Chụp khung hình', en: 'Extract frame' },
  'media:video_to_gif': { vi: 'Video sang GIF', en: 'Video to GIF' },
  'media:contact_sheet': { vi: 'Contact sheet', en: 'Contact sheet' },
  'audio:transcribe': { vi: 'Phiên âm', en: 'Transcribe' },
  'audio:tts': { vi: 'Đọc văn bản', en: 'Text to speech' },
  'audio:convert': { vi: 'Chuyển đổi âm thanh', en: 'Convert audio' },
  'audio:trim': { vi: 'Cắt âm thanh', en: 'Trim audio' },
  'audio:tempo': { vi: 'Đổi tốc độ', en: 'Change tempo' },
  'audio:boost': { vi: 'Tăng âm lượng', en: 'Boost audio' },
  'audio:denoise': { vi: 'Khử ồn', en: 'Denoise' },
  'audio:voice_clone': { vi: 'Nhân bản giọng', en: 'Voice clone' },
  'audio:voice_convert': { vi: 'Biến đổi giọng', en: 'Voice convert' },
  'file:hashes': { vi: 'Tính mã băm', en: 'File hashes' },
  'file:zip_create': { vi: 'Nén ZIP', en: 'Create ZIP' },
  'file:zip_extract': { vi: 'Giải nén ZIP', en: 'Extract ZIP' },
  'file:analyze_folder': { vi: 'Phân tích thư mục', en: 'Analyze folder' },
  'file:find_duplicates': { vi: 'Tìm tệp trùng', en: 'Find duplicates' },
  'dev:qr': { vi: 'Tạo mã QR', en: 'QR code' },
  'pipeline:run': { vi: 'Quy trình tự động', en: 'Workflow' }
};

export function actionLabel(action: string, lang: 'vi' | 'en' = 'vi'): string {
  return ACTION_LABELS[action]?.[lang] || action;
}

export function actionGroup(action: string): string {
  return (action || '').split(':')[0];
}
