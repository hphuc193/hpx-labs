/**
 * Shared catalogue of pipeline steps (mirrors services/automation/pipeline.py STEPS).
 * Used by the Workflow Builder and Batch Processing screens.
 */
export type MediaKind = 'image' | 'pdf' | 'word' | 'excel' | 'video' | 'audio';

export interface ParamDef {
  key: string;
  label: { vi: string; en: string };
  type: 'number' | 'select' | 'text' | 'color' | 'checkbox' | 'password';
  default: any;
  min?: number;
  max?: number;
  step?: number;
  options?: { value: string; label: { vi: string; en: string } }[];
  placeholder?: string;
}

export interface StepDef {
  type: string;
  kind: MediaKind;
  /** kind of file produced (defaults to input kind) */
  produces?: MediaKind;
  name: { vi: string; en: string };
  params: ParamDef[];
}

const L = (vi: string, en: string) => ({ vi, en });

export const KIND_EXTS: Record<MediaKind, string[]> = {
  image: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tif', 'tiff', 'gif', 'ico'],
  pdf: ['pdf'],
  word: ['docx', 'docm', 'doc', 'rtf', 'odt'],
  excel: ['xlsx', 'xlsm', 'xls', 'csv', 'tsv'],
  video: ['mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v'],
  audio: ['mp3', 'wav', 'flac', 'ogg', 'aac', 'm4a', 'opus']
};

export function kindOf(path: string): MediaKind | null {
  const ext = (path.split('.').pop() || '').toLowerCase();
  for (const k of Object.keys(KIND_EXTS) as MediaKind[]) if (KIND_EXTS[k].includes(ext)) return k;
  return null;
}

export const STEP_DEFS: StepDef[] = [
  {
    type: 'image.resize',
    kind: 'image',
    name: L('Đổi kích thước ảnh', 'Resize image'),
    params: [
      {
        key: 'mode',
        label: L('Chế độ', 'Mode'),
        type: 'select',
        default: 'fit',
        options: [
          { value: 'fit', label: L('Vừa khung (giữ tỷ lệ)', 'Fit inside box') },
          { value: 'exact', label: L('Chính xác (kéo giãn)', 'Exact (stretch)') },
          { value: 'percent', label: L('Theo phần trăm', 'By percent') }
        ]
      },
      { key: 'width', label: L('Rộng tối đa (px)', 'Max width (px)'), type: 'number', default: 1920, min: 1, max: 20000 },
      { key: 'height', label: L('Cao tối đa (px)', 'Max height (px)'), type: 'number', default: 1920, min: 1, max: 20000 },
      { key: 'percent', label: L('Phần trăm (%)', 'Percent (%)'), type: 'number', default: 50, min: 1, max: 400 }
    ]
  },
  {
    type: 'image.convert',
    kind: 'image',
    name: L('Chuyển định dạng ảnh', 'Convert image format'),
    params: [
      {
        key: 'format',
        label: L('Định dạng', 'Format'),
        type: 'select',
        default: 'WEBP',
        options: [
          { value: 'WEBP', label: L('WebP', 'WebP') },
          { value: 'JPEG', label: L('JPEG', 'JPEG') },
          { value: 'PNG', label: L('PNG', 'PNG') },
          { value: 'BMP', label: L('BMP', 'BMP') },
          { value: 'TIFF', label: L('TIFF', 'TIFF') },
          { value: 'ICO', label: L('ICO (favicon)', 'ICO (favicon)') }
        ]
      },
      { key: 'quality', label: L('Chất lượng', 'Quality'), type: 'number', default: 82, min: 1, max: 100 }
    ]
  },
  {
    type: 'image.adjust',
    kind: 'image',
    name: L('Chỉnh màu & độ nét', 'Adjust colors & sharpness'),
    params: [
      { key: 'brightness', label: L('Độ sáng (1 = gốc)', 'Brightness (1 = original)'), type: 'number', default: 1, min: 0, max: 3, step: 0.05 },
      { key: 'contrast', label: L('Tương phản', 'Contrast'), type: 'number', default: 1, min: 0, max: 3, step: 0.05 },
      { key: 'saturation', label: L('Bão hòa', 'Saturation'), type: 'number', default: 1, min: 0, max: 3, step: 0.05 },
      { key: 'sharpen', label: L('Làm nét', 'Sharpen'), type: 'checkbox', default: false },
      { key: 'grayscale', label: L('Đen trắng', 'Grayscale'), type: 'checkbox', default: false }
    ]
  },
  {
    type: 'image.rotate',
    kind: 'image',
    name: L('Xoay / Lật ảnh', 'Rotate / flip image'),
    params: [
      {
        key: 'angle',
        label: L('Góc xoay', 'Angle'),
        type: 'select',
        default: '90',
        options: [
          { value: '0', label: L('0°', '0°') },
          { value: '90', label: L('90° phải', '90° right') },
          { value: '180', label: L('180°', '180°') },
          { value: '270', label: L('90° trái', '90° left') }
        ]
      },
      { key: 'flip_horizontal', label: L('Lật ngang', 'Flip horizontal'), type: 'checkbox', default: false },
      { key: 'flip_vertical', label: L('Lật dọc', 'Flip vertical'), type: 'checkbox', default: false }
    ]
  },
  {
    type: 'image.watermark',
    kind: 'image',
    name: L('Đóng dấu chữ lên ảnh', 'Text watermark'),
    params: [
      { key: 'text', label: L('Nội dung', 'Text'), type: 'text', default: '© HPX labs', placeholder: '© Your Brand' },
      {
        key: 'position',
        label: L('Vị trí', 'Position'),
        type: 'select',
        default: 'bottom-right',
        options: [
          { value: 'bottom-right', label: L('Dưới phải', 'Bottom right') },
          { value: 'bottom-left', label: L('Dưới trái', 'Bottom left') },
          { value: 'top-right', label: L('Trên phải', 'Top right') },
          { value: 'top-left', label: L('Trên trái', 'Top left') },
          { value: 'center', label: L('Giữa', 'Center') }
        ]
      },
      { key: 'opacity', label: L('Độ đậm (0-255)', 'Opacity (0-255)'), type: 'number', default: 150, min: 10, max: 255 },
      { key: 'color', label: L('Màu chữ', 'Color'), type: 'color', default: '#FFFFFF' },
      { key: 'tiled', label: L('Lặp lưới toàn ảnh', 'Tiled pattern'), type: 'checkbox', default: false }
    ]
  },
  {
    type: 'image.remove_bg',
    kind: 'image',
    name: L('Tách nền AI', 'AI background removal'),
    params: [{ key: 'bg_color', label: L('Màu nền thay thế (trống = trong suốt)', 'Replacement color (empty = transparent)'), type: 'text', default: '', placeholder: '#FFFFFF' }]
  },
  { type: 'image.strip_metadata', kind: 'image', name: L('Xóa EXIF / GPS', 'Strip EXIF / GPS'), params: [] },
  {
    type: 'pdf.compress',
    kind: 'pdf',
    name: L('Nén PDF', 'Compress PDF'),
    params: [
      {
        key: 'level',
        label: L('Mức nén', 'Level'),
        type: 'select',
        default: 'balanced',
        options: [
          { value: 'lossless', label: L('Không mất dữ liệu', 'Lossless') },
          { value: 'light', label: L('Nhẹ (200 DPI)', 'Light (200 DPI)') },
          { value: 'balanced', label: L('Cân bằng (150 DPI)', 'Balanced (150 DPI)') },
          { value: 'strong', label: L('Mạnh (100 DPI)', 'Strong (100 DPI)') }
        ]
      }
    ]
  },
  {
    type: 'pdf.watermark',
    kind: 'pdf',
    name: L('Đóng dấu PDF', 'Watermark PDF'),
    params: [
      { key: 'text', label: L('Nội dung', 'Text'), type: 'text', default: 'BẢN NHÁP', placeholder: 'CONFIDENTIAL' },
      { key: 'opacity', label: L('Độ mờ (0-1)', 'Opacity (0-1)'), type: 'number', default: 0.18, min: 0.02, max: 1, step: 0.02 }
    ]
  },
  {
    type: 'pdf.page_numbers',
    kind: 'pdf',
    name: L('Đánh số trang PDF', 'Add page numbers'),
    params: [
      {
        key: 'position',
        label: L('Vị trí', 'Position'),
        type: 'select',
        default: 'bottom-center',
        options: [
          { value: 'bottom-center', label: L('Dưới giữa', 'Bottom center') },
          { value: 'bottom-right', label: L('Dưới phải', 'Bottom right') },
          { value: 'bottom-left', label: L('Dưới trái', 'Bottom left') },
          { value: 'top-center', label: L('Trên giữa', 'Top center') },
          { value: 'top-right', label: L('Trên phải', 'Top right') }
        ]
      },
      { key: 'format', label: L('Định dạng ({n}, {total})', 'Format ({n}, {total})'), type: 'text', default: '{n} / {total}' }
    ]
  },
  {
    type: 'pdf.protect',
    kind: 'pdf',
    name: L('Đặt mật khẩu PDF', 'Protect PDF'),
    params: [{ key: 'password', label: L('Mật khẩu', 'Password'), type: 'password', default: '' }]
  },
  {
    type: 'image.to_pdf',
    kind: 'image',
    produces: 'pdf',
    name: L('Ảnh sang PDF', 'Image to PDF'),
    params: [
      {
        key: 'page_size',
        label: L('Khổ giấy', 'Page size'),
        type: 'select',
        default: 'a4',
        options: [
          { value: 'a4', label: L('A4', 'A4') },
          { value: 'a5', label: L('A5', 'A5') },
          { value: 'letter', label: L('Letter', 'Letter') }
        ]
      },
      { key: 'margin_mm', label: L('Lề (mm)', 'Margin (mm)'), type: 'number', default: 10, min: 0, max: 50 }
    ]
  },
  {
    type: 'pdf.ocr',
    kind: 'pdf',
    name: L('Đọc chữ bản scan (OCR)', 'OCR scanned PDF'),
    params: [
      {
        key: 'language',
        label: L('Ngôn ngữ', 'Language'),
        type: 'select',
        default: 'vi',
        options: [
          { value: 'vi', label: L('Tiếng Việt', 'Vietnamese') },
          { value: 'en-US', label: L('Tiếng Anh', 'English') }
        ]
      }
    ]
  },
  {
    type: 'pdf.redact',
    kind: 'pdf',
    name: L('Che thông tin nhạy cảm', 'Redact text'),
    params: [{ key: 'terms', label: L('Nội dung cần che', 'Text to redact'), type: 'text', default: '', placeholder: 'Nguyễn Văn A; 0901234567' }]
  },
  { type: 'pdf.to_word', kind: 'pdf', produces: 'word', name: L('PDF sang Word', 'PDF to Word'), params: [] },
  {
    type: 'pdf.to_excel',
    kind: 'pdf',
    produces: 'excel',
    name: L('PDF sang Excel', 'PDF to Excel'),
    params: [
      {
        key: 'layout',
        label: L('Bố cục', 'Layout'),
        type: 'select',
        default: 'per_page',
        options: [
          { value: 'per_page', label: L('Mỗi trang một sheet', 'One sheet per page') },
          { value: 'single', label: L('Gộp một sheet', 'Single sheet') }
        ]
      }
    ]
  },
  { type: 'word.to_pdf', kind: 'word', produces: 'pdf', name: L('Word sang PDF', 'Word to PDF'), params: [] },
  {
    type: 'word.replace',
    kind: 'word',
    name: L('Tìm và thay trong Word', 'Find and replace in Word'),
    params: [
      { key: 'find', label: L('Tìm', 'Find'), type: 'text', default: '' },
      { key: 'replace', label: L('Thay bằng', 'Replace with'), type: 'text', default: '' },
      { key: 'match_case', label: L('Phân biệt hoa thường', 'Match case'), type: 'checkbox', default: false }
    ]
  },
  {
    type: 'excel.to_pdf',
    kind: 'excel',
    produces: 'pdf',
    name: L('Excel sang PDF', 'Excel to PDF'),
    params: [
      {
        key: 'orientation',
        label: L('Hướng giấy', 'Orientation'),
        type: 'select',
        default: 'auto',
        options: [
          { value: 'auto', label: L('Tự động', 'Auto') },
          { value: 'portrait', label: L('Dọc', 'Portrait') },
          { value: 'landscape', label: L('Ngang', 'Landscape') }
        ]
      }
    ]
  },
  {
    type: 'excel.clean',
    kind: 'excel',
    name: L('Làm sạch dữ liệu Excel', 'Clean Excel data'),
    params: [{ key: 'dedupe', label: L('Xóa dòng trùng lặp', 'Remove duplicate rows'), type: 'checkbox', default: true }]
  },
  {
    type: 'video.compress',
    kind: 'video',
    name: L('Nén / Chuyển video', 'Compress / convert video'),
    params: [
      {
        key: 'container',
        label: L('Định dạng', 'Container'),
        type: 'select',
        default: 'mp4',
        options: [
          { value: 'mp4', label: L('MP4 (H.264)', 'MP4 (H.264)') },
          { value: 'webm', label: L('WebM (VP9)', 'WebM (VP9)') },
          { value: 'mkv', label: L('MKV (H.264)', 'MKV (H.264)') }
        ]
      },
      { key: 'crf', label: L('CRF (thấp = đẹp hơn)', 'CRF (lower = better)'), type: 'number', default: 26, min: 14, max: 40 },
      {
        key: 'resolution',
        label: L('Độ phân giải', 'Resolution'),
        type: 'select',
        default: '',
        options: [
          { value: '', label: L('Giữ nguyên', 'Keep original') },
          { value: '1920:-2', label: L('1080p', '1080p') },
          { value: '1280:-2', label: L('720p', '720p') },
          { value: '854:-2', label: L('480p', '480p') }
        ]
      },
      {
        key: 'preset',
        label: L('Tốc độ mã hóa', 'Encoder speed'),
        type: 'select',
        default: 'medium',
        options: [
          { value: 'veryfast', label: L('Rất nhanh', 'Very fast') },
          { value: 'medium', label: L('Cân bằng', 'Balanced') },
          { value: 'slow', label: L('Chậm (nhỏ hơn)', 'Slow (smaller)') }
        ]
      },
      { key: 'remove_audio', label: L('Bỏ âm thanh', 'Remove audio'), type: 'checkbox', default: false }
    ]
  },
  {
    type: 'video.extract_audio',
    kind: 'video',
    produces: 'audio',
    name: L('Tách âm thanh từ video', 'Extract audio from video'),
    params: [
      {
        key: 'format',
        label: L('Định dạng', 'Format'),
        type: 'select',
        default: 'mp3',
        options: ['mp3', 'aac', 'wav', 'flac'].map((f) => ({ value: f, label: L(f.toUpperCase(), f.toUpperCase()) }))
      },
      {
        key: 'bitrate',
        label: L('Bitrate', 'Bitrate'),
        type: 'select',
        default: '192k',
        options: ['128k', '192k', '256k', '320k'].map((f) => ({ value: f, label: L(f, f) }))
      }
    ]
  },
  {
    type: 'audio.convert',
    kind: 'audio',
    name: L('Chuyển đổi âm thanh', 'Convert audio'),
    params: [
      {
        key: 'format',
        label: L('Định dạng', 'Format'),
        type: 'select',
        default: 'mp3',
        options: ['mp3', 'wav', 'flac', 'ogg', 'aac', 'opus'].map((f) => ({ value: f, label: L(f.toUpperCase(), f.toUpperCase()) }))
      },
      {
        key: 'bitrate',
        label: L('Bitrate', 'Bitrate'),
        type: 'select',
        default: '192k',
        options: ['96k', '128k', '192k', '256k', '320k'].map((f) => ({ value: f, label: L(f, f) }))
      }
    ]
  },
  {
    type: 'audio.normalize',
    kind: 'audio',
    name: L('Chuẩn hóa âm lượng', 'Normalize loudness'),
    params: [{ key: 'gain_db', label: L('Tăng thêm (dB)', 'Extra gain (dB)'), type: 'number', default: 0, min: -12, max: 20 }]
  }
];

export const getStepDef = (type: string) => STEP_DEFS.find((s) => s.type === type);

export interface PipelineStep {
  uid: string;
  type: string;
  params: Record<string, any>;
}

export function defaultParams(type: string): Record<string, any> {
  const def = getStepDef(type);
  const p: Record<string, any> = {};
  def?.params.forEach((x) => (p[x.key] = x.default));
  return p;
}

let uidCounter = 0;
export const newStep = (type: string, params?: Record<string, any>): PipelineStep => ({
  uid: `st_${Date.now().toString(36)}_${++uidCounter}`,
  type,
  params: { ...defaultParams(type), ...(params || {}) }
});

/** Kind of file at the input of each step (null = unknown / mixed). */
export function kindAfter(steps: PipelineStep[], start: MediaKind | null): MediaKind | null {
  let k = start;
  for (const s of steps) {
    const d = getStepDef(s.type);
    if (!d) continue;
    k = d.produces || d.kind;
  }
  return k;
}

/** Validate a pipeline against an input kind; returns a list of human messages. */
export function validatePipeline(steps: PipelineStep[], lang: 'vi' | 'en'): string[] {
  const errs: string[] = [];
  if (steps.length === 0) errs.push(lang === 'vi' ? 'Quy trình chưa có bước nào.' : 'Workflow has no steps.');
  let kind: MediaKind | null = null;
  steps.forEach((s, i) => {
    const d = getStepDef(s.type);
    if (!d) {
      errs.push(`#${i + 1}: unknown step ${s.type}`);
      return;
    }
    if (kind && d.kind !== kind) {
      errs.push(
        lang === 'vi'
          ? `Bước ${i + 1} (${d.name.vi}) cần tệp ${d.kind} nhưng bước trước tạo ra ${kind}.`
          : `Step ${i + 1} (${d.name.en}) needs ${d.kind} input but receives ${kind}.`
      );
    }
    if (s.type === 'image.watermark' || s.type === 'pdf.watermark') {
      if (!String(s.params.text || '').trim()) errs.push(lang === 'vi' ? `Bước ${i + 1}: thiếu nội dung đóng dấu.` : `Step ${i + 1}: watermark text is empty.`);
    }
    if ((s.type === 'pdf.redact' && !String(s.params.terms || '').trim()) || (s.type === 'word.replace' && !s.params.find)) {
      errs.push(lang === 'vi' ? `Bước ${i + 1}: thiếu nội dung cần tìm.` : `Step ${i + 1}: search text is empty.`);
    }
    if (s.type === 'pdf.protect' && !s.params.password) {
      errs.push(lang === 'vi' ? `Bước ${i + 1}: thiếu mật khẩu.` : `Step ${i + 1}: password is empty.`);
    }
    kind = d.produces || d.kind;
  });
  return errs;
}

/** Serializable shape sent to the Python worker. */
export function toWorkerSteps(steps: PipelineStep[]) {
  return steps.map((s) => {
    const params = { ...s.params };
    if (s.type === 'image.rotate') params.angle = Number(params.angle || 0);
    return { type: s.type, label: getStepDef(s.type)?.name.vi, params };
  });
}
