import { extname } from './format';

/** Declarative tool definitions: one entry drives the form, the live preview and the run. */
export type Txt = { vi: string; en: string };
export type Values = Record<string, any>;

export interface Field {
  key: string;
  type: 'text' | 'textarea' | 'password' | 'number' | 'range' | 'select' | 'segment' | 'check' | 'color' | 'file' | 'time';
  label: Txt;
  def?: any;
  options?: { v: any; label: Txt }[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  hint?: Txt;
  placeholder?: Txt;
  exts?: string[];
  required?: boolean;
  show?: (v: Values) => boolean;
}

export interface ToolSpec {
  action: string;
  accepts: string[];
  /** One run receives all files (merge, collage) through this parameter */
  multiKey?: string;
  minFiles?: number;
  /** Order of the files matters */
  sortable?: boolean;
  inputKey?: string;
  fields: Field[];
  presets?: { label: Txt; values: Values }[];
  suffix: string;
  /** Output extension; 'same' keeps the source one. Omit when the tool writes a folder. */
  ext?: string | ((v: Values, file: string) => string);
  /** Tool writes several files into a new folder */
  dir?: boolean;
  /** Final parameter mapping */
  build?: (v: Values) => Values;
  /** auto: refresh while editing options; manual: button; none */
  preview: 'auto' | 'manual' | 'none';
  previewValues?: Values;
  /** Run files one at a time (shared Office instance, heavy models) */
  serial?: boolean;
  note?: Txt;
  /** Text result with a copy button */
  textResult?: boolean;
}

const L = (vi: string, en: string): Txt => ({ vi, en });
const same = (_: Values, f: string) => extname(f) || 'png';

const sel = (key: string, label: Txt, def: any, options: [any, string, string?][], x: Partial<Field> = {}): Field => ({
  key, type: 'select', label, def, options: options.map(([v, vi, en]) => ({ v, label: L(vi, en ?? vi) })), ...x
});
const seg = (key: string, label: Txt, def: any, options: [any, string, string?][], x: Partial<Field> = {}): Field => ({ ...sel(key, label, def, options, x), type: 'segment' });
const rng = (key: string, label: Txt, def: number, min: number, max: number, step = 1, unit = '', x: Partial<Field> = {}): Field => ({ key, type: 'range', label, def, min, max, step, unit, ...x });
const num = (key: string, label: Txt, def: number, min: number, max: number, x: Partial<Field> = {}): Field => ({ key, type: 'number', label, def, min, max, ...x });
const chk = (key: string, label: Txt, def = false, x: Partial<Field> = {}): Field => ({ key, type: 'check', label, def, ...x });
const txt = (key: string, label: Txt, def = '', x: Partial<Field> = {}): Field => ({ key, type: 'text', label, def, ...x });
const col = (key: string, label: Txt, def: string, x: Partial<Field> = {}): Field => ({ key, type: 'color', label, def, ...x });
const fil = (key: string, label: Txt, exts: string[], x: Partial<Field> = {}): Field => ({ key, type: 'file', label, exts, def: '', required: true, ...x });
const time = (key: string, label: Txt, def: string, x: Partial<Field> = {}): Field => ({ key, type: 'time', label, def, ...x });

export const EXT = {
  img: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tif', 'tiff', 'gif', 'ico'],
  pdf: ['pdf'],
  vid: ['mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v'],
  aud: ['mp3', 'wav', 'flac', 'ogg', 'aac', 'm4a', 'opus', 'wma'],
  word: ['docx', 'docm', 'doc', 'rtf', 'odt'],
  docx: ['docx', 'docm'],
  sheet: ['xlsx', 'xlsm', 'xls', 'csv', 'tsv'],
  ppt: ['pptx', 'ppt']
};

/** "1:02:03", "02:03" or "12.5" to seconds; null when not a time */
export function toSeconds(v: any): number | null {
  const s = String(v ?? '').trim();
  if (!s || !/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(s)) return null;
  return s.split(':').reduce((a, p) => a * 60 + Number(p), 0);
}

export function fromSeconds(sec: number): string {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = (s % 60).toFixed(1).padStart(4, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

/** start/end fields to the start_time/duration pair FFmpeg wants */
function range(v: Values): Values {
  const { start, end, ...rest } = v;
  const a = toSeconds(start) ?? 0;
  const b = toSeconds(end);
  if (b === null) throw new Error('Mốc thời gian không hợp lệ. Ví dụ đúng: 1:23.5');
  if (b <= a) throw new Error('Mốc kết thúc phải sau mốc bắt đầu.');
  return { ...rest, start_time: String(a), duration: String(Math.round((b - a) * 1000) / 1000) };
}

const POS: [string, string, string][] = [
  ['bottom-right', 'Dưới phải', 'Bottom right'], ['bottom-left', 'Dưới trái', 'Bottom left'], ['bottom-center', 'Dưới giữa', 'Bottom center'],
  ['top-right', 'Trên phải', 'Top right'], ['top-left', 'Trên trái', 'Top left'], ['top-center', 'Trên giữa', 'Top center'], ['center-center', 'Chính giữa', 'Center']
];
const pages = txt('pages', L('Trang áp dụng', 'Pages'), '', { placeholder: L('Tất cả, hoặc 1-3, 5', 'All, or 1-3, 5') });
const engine = sel('engine', L('Bộ dựng trang', 'Rendering engine'), 'auto', [
  ['auto', 'Tự động (ưu tiên Microsoft Office nếu có)', 'Automatic (Microsoft Office when installed)'],
  ['builtin', 'Tích hợp sẵn (nhanh, không cần Office)', 'Built in (fast, no Office needed)']
]);
const numbers = sel('numbers', L('Kiểu số trong tài liệu', 'Number style in the document'), 'en', [
  ['en', '1,234.56'], ['vi', '1.234,56'], ['text', 'Giữ nguyên dạng chữ', 'Keep as text']
]);
const lang = sel('language', L('Ngôn ngữ nhận dạng', 'Recognition language'), 'vi', [['vi', 'Tiếng Việt', 'Vietnamese'], ['en-US', 'Tiếng Anh', 'English'], ['ja', 'Tiếng Nhật', 'Japanese'], ['ko', 'Tiếng Hàn', 'Korean'], ['zh-Hans', 'Tiếng Trung', 'Chinese'], ['fr', 'Tiếng Pháp', 'French'], ['de', 'Tiếng Đức', 'German']], {
  hint: L('Dùng bộ OCR có sẵn của Windows, không gửi tệp đi đâu. Ngôn ngữ phải được cài trong Windows Settings.', 'Uses the OCR built into Windows, nothing leaves this PC. The language must be installed in Windows Settings.')
});

const audioFields: Field[] = [
  sel('format', L('Định dạng', 'Format'), 'mp3', [['mp3', 'MP3'], ['wav', 'WAV'], ['aac', 'AAC'], ['m4a', 'M4A'], ['flac', 'FLAC'], ['ogg', 'OGG'], ['opus', 'OPUS']]),
  sel('bitrate', L('Bitrate', 'Bitrate'), '192k', [['128k', '128 kbps'], ['192k', '192 kbps'], ['256k', '256 kbps'], ['320k', '320 kbps']], { show: (v) => !['wav', 'flac'].includes(v.format) })
];

/** Keyed by tool id in toolRegistry */
export const SPECS: Record<string, ToolSpec> = {
  // ------------------------------------------------------------------ Image
  img_convert: {
    action: 'image:convert', accepts: EXT.img, suffix: '_converted', preview: 'auto',
    fields: [
      seg('format', L('Định dạng đích', 'Target format'), 'WEBP', [['WEBP', 'WebP'], ['PNG', 'PNG'], ['JPG', 'JPG'], ['ICO', 'ICO'], ['BMP', 'BMP'], ['TIFF', 'TIFF']]),
      rng('quality', L('Chất lượng', 'Quality'), 85, 10, 100, 1, '%', { show: (v) => ['WEBP', 'JPG'].includes(v.format) })
    ],
    ext: (v) => String(v.format).toLowerCase()
  },
  img_compress: {
    action: 'image:compress', accepts: EXT.img, suffix: '_compressed', preview: 'auto',
    presets: [
      { label: L('Web', 'Web'), values: { quality: 75 } },
      { label: L('Cân bằng', 'Balanced'), values: { quality: 85 } },
      { label: L('Nhỏ nhất', 'Smallest'), values: { quality: 45 } }
    ],
    fields: [rng('quality', L('Chất lượng', 'Quality'), 80, 10, 95, 1, '%', { hint: L('PNG dưới 90% được giảm về 256 màu. Kéo thanh so sánh bên phải để kiểm tra độ nét.', 'PNG below 90% is reduced to 256 colors. Drag the slider on the right to check sharpness.') })],
    ext: (_, f) => (['png', 'webp', 'jpg', 'jpeg'].includes(extname(f)) ? extname(f) : 'jpg')
  },
  img_target: {
    action: 'image:target_size', accepts: EXT.img, suffix: '_small', preview: 'auto',
    presets: [100, 200, 500, 1000].map((n) => ({ label: L(`${n} KB`, `${n} KB`), values: { target_kb: n } })),
    fields: [
      num('target_kb', L('Dung lượng tối đa (KB)', 'Maximum size (KB)'), 200, 5, 50000),
      seg('format', L('Định dạng', 'Format'), 'jpg', [['jpg', 'JPG'], ['webp', 'WebP']])
    ],
    ext: (v) => v.format, build: ({ format, ...v }) => v
  },
  img_resize: {
    action: 'image:edit', accepts: EXT.img, suffix: '_resized', preview: 'auto',
    presets: [
      { label: L('Full HD', 'Full HD'), values: { mode: 'pixels', width: 1920, height: 1080, preserve: true } },
      { label: L('Vuông 1080', 'Square 1080'), values: { mode: 'pixels', width: 1080, height: 1080, preserve: true, crop_ratio: '1:1' } },
      { label: L('Story 9:16', 'Story 9:16'), values: { mode: 'pixels', width: 1080, height: 1920, preserve: true, crop_ratio: '9:16' } },
      { label: L('Giảm một nửa', 'Half size'), values: { mode: 'percentage', percent: 50 } }
    ],
    fields: [
      seg('mode', L('Đổi cỡ theo', 'Resize by'), 'pixels', [['pixels', 'Pixel', 'Pixels'], ['percentage', 'Phần trăm', 'Percent'], ['none', 'Chỉ cắt tỷ lệ', 'Crop only']]),
      num('width', L('Rộng tối đa (px)', 'Max width (px)'), 1280, 1, 20000, { show: (v) => v.mode === 'pixels' }),
      num('height', L('Cao tối đa (px)', 'Max height (px)'), 1280, 1, 20000, { show: (v) => v.mode === 'pixels' }),
      chk('preserve', L('Giữ tỷ lệ, không làm méo ảnh', 'Keep proportions, never stretch'), true, { show: (v) => v.mode === 'pixels' }),
      rng('percent', L('Tỷ lệ', 'Scale'), 50, 5, 300, 5, '%', { show: (v) => v.mode === 'percentage' }),
      sel('crop_ratio', L('Cắt theo tỷ lệ', 'Crop to ratio'), 'none', [['none', 'Không cắt', 'No crop'], ['1:1', '1:1'], ['4:3', '4:3'], ['3:2', '3:2'], ['16:9', '16:9'], ['9:16', '9:16'], ['4:5', '4:5'], ['3:4', '3:4']]),
      rng('crop_x', L('Vị trí cắt ngang', 'Horizontal position'), 50, 0, 100, 1, '%', { show: (v) => v.crop_ratio !== 'none' }),
      rng('crop_y', L('Vị trí cắt dọc', 'Vertical position'), 50, 0, 100, 1, '%', { show: (v) => v.crop_ratio !== 'none' })
    ],
    ext: same,
    build: (v) => ({
      options: {
        resize: v.mode === 'none' ? undefined : { mode: v.mode, width: v.width, height: v.height, percent: v.percent, preserve_aspect: v.preserve },
        crop_ratio: v.crop_ratio, crop_x: v.crop_x, crop_y: v.crop_y
      }
    })
  },
  img_edit: {
    action: 'image:edit', accepts: EXT.img, suffix: '_edited', preview: 'auto',
    presets: [
      { label: L('Rực rỡ', 'Vivid'), values: { brightness: 104, contrast: 112, saturation: 128, sharpen: true, grayscale: false } },
      { label: L('Phim cũ', 'Faded film'), values: { brightness: 106, contrast: 88, saturation: 72, sharpen: false, grayscale: false } },
      { label: L('Đen trắng', 'Black and white'), values: { contrast: 115, grayscale: true } }
    ],
    fields: [
      rng('brightness', L('Độ sáng', 'Brightness'), 100, 20, 200, 1, '%'),
      rng('contrast', L('Tương phản', 'Contrast'), 100, 20, 200, 1, '%'),
      rng('saturation', L('Bão hòa màu', 'Saturation'), 100, 0, 250, 1, '%'),
      seg('rotate', L('Xoay', 'Rotate'), 0, [[0, '0°'], [90, '90°'], [180, '180°'], [270, '270°']]),
      chk('flip_horizontal', L('Lật ngang', 'Flip horizontally')),
      chk('flip_vertical', L('Lật dọc', 'Flip vertically')),
      chk('grayscale', L('Đen trắng', 'Grayscale')),
      chk('sharpen', L('Tăng nét', 'Sharpen')),
      txt('watermark_text', L('Chữ đóng dấu', 'Watermark text'), '', { placeholder: L('Để trống nếu không cần', 'Leave empty for none') }),
      sel('watermark_position', L('Vị trí chữ', 'Watermark position'), 'bottom-right', [['bottom-right', 'Dưới phải', 'Bottom right'], ['bottom-left', 'Dưới trái', 'Bottom left'], ['top-right', 'Trên phải', 'Top right'], ['top-left', 'Trên trái', 'Top left'], ['center', 'Chính giữa', 'Center']], { show: (v) => !!v.watermark_text && !v.watermark_tiled }),
      chk('watermark_tiled', L('Lặp chữ kín ảnh', 'Repeat across the image'), false, { show: (v) => !!v.watermark_text }),
      rng('watermark_opacity', L('Độ đậm chữ', 'Watermark opacity'), 60, 5, 100, 1, '%', { show: (v) => !!v.watermark_text }),
      col('watermark_color', L('Màu chữ', 'Watermark color'), '#FFFFFF', { show: (v) => !!v.watermark_text })
    ],
    ext: same,
    build: (v) => ({ options: { ...v, brightness: v.brightness / 100, contrast: v.contrast / 100, saturation: v.saturation / 100, watermark_opacity: Math.round(v.watermark_opacity * 2.55), watermark_text: v.watermark_text || undefined } })
  },
  img_rembg: {
    action: 'image:remove_bg', accepts: EXT.img, suffix: '_nobg', preview: 'manual', serial: true, ext: 'png',
    fields: [
      seg('bg', L('Nền mới', 'New background'), 'none', [['none', 'Trong suốt', 'Transparent'], ['color', 'Màu đơn sắc', 'Solid color']]),
      col('bg_color', L('Màu nền', 'Background color'), '#FFFFFF', { show: (v) => v.bg === 'color' })
    ],
    build: (v) => ({ bg_color: v.bg === 'color' ? v.bg_color : undefined }),
    note: L('Mô hình chạy trên máy bạn. Lần đầu cần Internet để tải mô hình khoảng 170 MB.', 'The model runs on your PC. The first run needs Internet to download it (about 170 MB).')
  },
  img_id_photo: {
    action: 'image:id_photo', accepts: EXT.img, suffix: '_id', preview: 'auto', ext: 'jpg',
    fields: [
      seg('size', L('Khổ ảnh (cm)', 'Photo size (cm)'), '3x4', [['2x3', '2x3'], ['3x4', '3x4'], ['4x6', '4x6'], ['3.5x4.5', '3.5x4.5'], ['5x5', '5x5']]),
      sel('background', L('Phông nền', 'Backdrop'), 'keep', [['keep', 'Giữ nguyên', 'Keep'], ['#FFFFFF', 'Trắng', 'White'], ['#2A6FDB', 'Xanh dương', 'Blue'], ['#8EC5F0', 'Xanh nhạt', 'Light blue'], ['#C8102E', 'Đỏ', 'Red']], { hint: L('Đổi phông dùng mô hình tách nền, mất vài giây.', 'Changing the backdrop uses the cutout model and takes a few seconds.') }),
      rng('zoom', L('Phóng to', 'Zoom'), 100, 100, 300, 5, '%'),
      rng('offset_y', L('Vị trí dọc', 'Vertical position'), 35, 0, 100, 1, '%'),
      seg('sheet', L('Bố cục in', 'Print layout'), 'none', [['none', 'Một ảnh', 'Single'], ['10x15', 'Giấy 10x15', '10x15 paper'], ['a4', 'Giấy A4', 'A4 paper']])
    ]
  },
  img_beautify: {
    action: 'image:beautify', accepts: EXT.img, suffix: '_framed', preview: 'auto', ext: 'png',
    presets: [
      { label: L('Giấy sáng', 'Paper'), values: { bg_color: '#E8E6E1', padding: 8, radius: 14, shadow: 60 } },
      { label: L('Xanh rừng', 'Forest'), values: { bg_color: '#1F4D3A', padding: 9, radius: 16, shadow: 80 } },
      { label: L('Cam đất', 'Clay'), values: { bg_color: '#C65D3B', padding: 9, radius: 16, shadow: 70 } }
    ],
    fields: [
      col('bg_color', L('Màu nền', 'Backdrop color'), '#E8E6E1'),
      rng('padding', L('Lề', 'Padding'), 8, 0, 30, 1, '%'),
      rng('radius', L('Bo góc', 'Corner radius'), 14, 0, 50, 1, '%'),
      rng('shadow', L('Đổ bóng', 'Shadow'), 60, 0, 100, 1, '%'),
      sel('ratio', L('Tỷ lệ khung', 'Canvas ratio'), 'auto', [['auto', 'Theo ảnh', 'Match image'], ['16:9', '16:9'], ['1:1', '1:1'], ['4:5', '4:5'], ['9:16', '9:16']])
    ]
  },
  img_collage: {
    action: 'image:collage', accepts: EXT.img, multiKey: 'input_paths', minFiles: 2, sortable: true, suffix: '_collage', preview: 'auto', ext: (v) => v.format,
    fields: [
      rng('columns', L('Số cột (0 = tự động)', 'Columns (0 = automatic)'), 0, 0, 8),
      seg('cell_ratio', L('Tỷ lệ ô', 'Cell ratio'), '1:1', [['1:1', '1:1'], ['4:3', '4:3'], ['3:4', '3:4'], ['16:9', '16:9']]),
      rng('gap', L('Khoảng cách', 'Gap'), 16, 0, 80, 2, 'px'),
      rng('radius', L('Bo góc', 'Corner radius'), 0, 0, 120, 4, 'px'),
      col('bg_color', L('Màu nền', 'Background'), '#FFFFFF'),
      num('width', L('Chiều rộng ảnh ghép (px)', 'Collage width (px)'), 2000, 200, 10000),
      seg('format', L('Định dạng', 'Format'), 'jpg', [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']])
    ],
    build: ({ format, ...v }) => v
  },
  img_stitch: {
    action: 'image:stitch', accepts: EXT.img, multiKey: 'input_paths', minFiles: 2, sortable: true, suffix: '_stitched', preview: 'auto', ext: (v) => v.format,
    fields: [
      seg('direction', L('Hướng nối', 'Direction'), 'vertical', [['vertical', 'Dọc', 'Vertical'], ['horizontal', 'Ngang', 'Horizontal']]),
      rng('gap', L('Khoảng cách', 'Gap'), 0, 0, 100, 2, 'px'),
      col('bg_color', L('Màu khoảng cách', 'Gap color'), '#FFFFFF', { show: (v) => v.gap > 0 }),
      seg('format', L('Định dạng', 'Format'), 'png', [['png', 'PNG'], ['jpg', 'JPG']])
    ],
    build: ({ format, ...v }) => v
  },
  img_split_grid: {
    action: 'image:split_grid', accepts: EXT.img, suffix: '_grid', preview: 'auto', dir: true,
    presets: [{ label: L('Instagram 3x3', 'Instagram 3x3'), values: { rows: 3, columns: 3, square: true } }, { label: L('Ba ảnh ngang', 'Three across'), values: { rows: 1, columns: 3, square: true } }],
    fields: [num('rows', L('Số hàng', 'Rows'), 3, 1, 20), num('columns', L('Số cột', 'Columns'), 3, 1, 20), chk('square', L('Cắt thành ô vuông', 'Crop to square tiles'), true)]
  },
  img_icon_pack: {
    action: 'image:icon_pack', accepts: EXT.img, suffix: '_icons', preview: 'auto', dir: true,
    fields: [
      txt('app_name', L('Tên ứng dụng hoặc website', 'App or site name'), 'App'),
      chk('solid', L('Tô nền', 'Fill background')),
      col('bg_color', L('Màu nền', 'Background'), '#FFFFFF', { show: (v) => v.solid })
    ],
    build: (v) => ({ app_name: v.app_name, bg_color: v.solid ? v.bg_color : '' }),
    note: L('Tạo favicon.ico, icon cho iOS, Android, manifest và đoạn mã HTML để dán vào website.', 'Creates favicon.ico, iOS and Android icons, a manifest and the HTML snippet for your site.')
  },
  img_gif: {
    action: 'image:gif', accepts: EXT.img, multiKey: 'input_paths', minFiles: 2, sortable: true, suffix: '_animated', preview: 'auto', ext: 'gif',
    fields: [
      rng('duration_ms', L('Thời gian mỗi ảnh', 'Time per image'), 600, 50, 3000, 50, 'ms'),
      num('width', L('Chiều rộng (px)', 'Width (px)'), 640, 16, 1920),
      chk('loop', L('Lặp vô hạn', 'Loop forever'), true)
    ]
  },
  img_ocr: {
    action: 'image:ocr', accepts: EXT.img, multiKey: 'input_paths', minFiles: 1, sortable: true, suffix: '_text', preview: 'manual', ext: (v) => v.fmt, textResult: true,
    fields: [lang, seg('fmt', L('Xuất ra', 'Save as'), 'txt', [['txt', 'TXT'], ['docx', 'Word']])]
  },
  img_exif: { action: 'image:remove_meta', accepts: EXT.img, suffix: '_clean', preview: 'none', ext: same, fields: [] },

  // ------------------------------------------------------------------ PDF
  pdf_merge: {
    action: 'pdf:merge', accepts: EXT.pdf, multiKey: 'file_list', minFiles: 2, sortable: true, suffix: '_merged', preview: 'auto', ext: 'pdf',
    fields: [chk('bookmarks', L('Thêm dấu trang theo tên từng tệp', 'Add a bookmark for each file'), true)]
  },
  pdf_split: {
    action: 'pdf:split', accepts: EXT.pdf, suffix: '_split', preview: 'auto', dir: true,
    fields: [txt('page_ranges', L('Dải trang', 'Page ranges'), '', { placeholder: L('Ví dụ: 1-3, 5, 7-10', 'Example: 1-3, 5, 7-10'), hint: L('Để trống để tách mỗi trang thành một tệp. Mỗi dải tạo một tệp.', 'Leave empty for one file per page. Each range becomes one file.') })],
    build: (v) => ({ page_ranges: v.page_ranges || undefined })
  },
  pdf_nup: {
    action: 'pdf:nup', accepts: EXT.pdf, suffix: '_nup', preview: 'auto', ext: 'pdf',
    fields: [
      seg('per_sheet', L('Số trang mỗi tờ A4', 'Pages per A4 sheet'), 2, [[2, '2'], [4, '4'], [6, '6'], [9, '9']]),
      rng('gap', L('Khoảng cách', 'Gap'), 10, 0, 40, 2, 'pt'),
      chk('border', L('Kẻ khung từng trang', 'Draw page borders'), true)
    ]
  },
  pdf_crop: {
    action: 'pdf:crop', accepts: EXT.pdf, suffix: '_cropped', preview: 'auto', ext: 'pdf',
    fields: [
      seg('mode', L('Cách cắt', 'Method'), 'auto', [['auto', 'Tự bỏ lề trắng', 'Trim white margins'], ['fixed', 'Cắt đều bốn cạnh', 'Cut every edge']]),
      rng('margin_mm', L('Lề (mm)', 'Margin (mm)'), 5, 0, 60, 1, 'mm', { hint: L('Tự động: lề chừa lại. Cắt đều: phần bị cắt mỗi cạnh.', 'Trim: margin to keep. Cut: amount removed per edge.') }),
      pages
    ]
  },
  pdf_compress: {
    action: 'pdf:compress', accepts: EXT.pdf, suffix: '_compressed', preview: 'auto', ext: 'pdf',
    fields: [sel('level', L('Mức nén', 'Compression level'), 'balanced', [
      ['lossless', 'Không mất chất lượng', 'Lossless'], ['light', 'Nhẹ, ảnh 200 DPI', 'Light, 200 DPI images'],
      ['balanced', 'Cân bằng, ảnh 150 DPI', 'Balanced, 150 DPI images'], ['strong', 'Mạnh, ảnh 100 DPI', 'Strong, 100 DPI images']])]
  },
  pdf_watermark: {
    action: 'pdf:watermark', accepts: EXT.pdf, suffix: '_watermarked', preview: 'auto', ext: 'pdf',
    presets: [L('BẢN NHÁP', 'DRAFT'), L('TUYỆT MẬT', 'CONFIDENTIAL'), L('BẢN SAO', 'COPY')].map((x) => ({ label: x, values: { text: x } })),
    fields: [
      txt('text', L('Nội dung', 'Text'), 'BẢN NHÁP', { required: true }),
      rng('font_size', L('Cỡ chữ', 'Font size'), 56, 12, 140, 1, 'pt'),
      rng('opacity', L('Độ đậm', 'Opacity'), 18, 3, 100, 1, '%'),
      rng('rotate', L('Góc nghiêng', 'Angle'), 45, 0, 90, 5, '°'),
      col('color', L('Màu chữ', 'Color'), '#808080')
    ],
    build: (v) => ({ ...v, opacity: v.opacity / 100 })
  },
  pdf_stamp: {
    action: 'pdf:stamp', accepts: EXT.pdf, suffix: '_signed', preview: 'auto', ext: 'pdf',
    fields: [
      fil('image_path', L('Ảnh chữ ký, con dấu hoặc logo', 'Signature, stamp or logo image'), EXT.img),
      chk('remove_white', L('Xóa nền trắng của ảnh', 'Remove the white background'), true),
      sel('position', L('Vị trí', 'Position'), 'bottom-right', POS),
      rng('width_percent', L('Kích thước', 'Size'), 25, 3, 100, 1, '%'),
      rng('margin', L('Cách mép trang', 'Distance from edge'), 36, 0, 200, 2, 'pt'),
      rng('opacity', L('Độ đậm', 'Opacity'), 100, 5, 100, 5, '%'),
      pages
    ],
    build: (v) => ({ ...v, opacity: v.opacity / 100 }),
    note: L('Đây là ảnh chữ ký, không phải chữ ký số có giá trị chứng thực.', 'This places a picture of a signature. It is not a certified digital signature.')
  },
  pdf_page_numbers: {
    action: 'pdf:page_numbers', accepts: EXT.pdf, suffix: '_numbered', preview: 'auto', ext: 'pdf',
    fields: [
      sel('position', L('Vị trí', 'Position'), 'bottom-center', POS.slice(0, 6)),
      sel('format', L('Kiểu số', 'Format'), '{n} / {total}', [['{n} / {total}', '1 / 10'], ['{n}', '1'], ['Trang {n}', 'Trang 1'], ['Trang {n} / {total}', 'Trang 1 / 10'], ['Page {n} of {total}', 'Page 1 of 10'], ['- {n} -', '- 1 -']]),
      num('start_number', L('Bắt đầu từ', 'Start at'), 1, 0, 99999),
      rng('font_size', L('Cỡ chữ', 'Font size'), 10, 6, 28, 1, 'pt')
    ]
  },
  pdf_redact: {
    action: 'pdf:redact', accepts: EXT.pdf, suffix: '_redacted', preview: 'auto', ext: 'pdf',
    fields: [
      { key: 'terms', type: 'textarea', label: L('Từ hoặc cụm từ cần che, mỗi dòng một mục', 'Words or phrases to remove, one per line'), def: '', required: true, placeholder: L('Nguyễn Văn A\n0912345678', 'John Smith\n555-0123') },
      col('color', L('Màu che', 'Cover color'), '#000000')
    ],
    note: L('Chữ bị xóa thật khỏi tệp, không chỉ phủ màu. Hãy tự đọc lại tệp kết quả trước khi gửi đi.', 'The text is really removed from the file, not just covered. Read the result yourself before sharing it.')
  },
  pdf_metadata: {
    action: 'pdf:metadata', accepts: EXT.pdf, suffix: '_info', preview: 'none', ext: 'pdf',
    fields: [
      seg('mode', L('Thao tác', 'Action'), 'edit', [['edit', 'Sửa thông tin', 'Edit details'], ['strip', 'Xóa toàn bộ', 'Remove all']]),
      ...(['title', 'author', 'subject', 'keywords'] as const).map((k, i) =>
        txt(k, [L('Tiêu đề', 'Title'), L('Tác giả', 'Author'), L('Chủ đề', 'Subject'), L('Từ khóa', 'Keywords')][i], '', { show: (v) => v.mode === 'edit', placeholder: L('Để trống nếu giữ nguyên', 'Leave empty to keep') }))
    ],
    build: ({ mode, ...v }) => ({ ...v, strip: mode === 'strip' })
  },
  pdf_ocr: {
    action: 'pdf:ocr', accepts: EXT.pdf, suffix: '_ocr', preview: 'none', serial: true, ext: (v) => v.fmt, textResult: true,
    fields: [
      seg('fmt', L('Xuất ra', 'Save as'), 'pdf', [['pdf', 'PDF tìm kiếm được', 'Searchable PDF'], ['docx', 'Word'], ['txt', 'TXT']]),
      lang, pages,
      sel('dpi', L('Độ nét khi đọc', 'Reading resolution'), 200, [[150, '150 DPI'], [200, '200 DPI'], [300, '300 DPI']])
    ]
  },
  pdf_img_to_pdf: {
    action: 'pdf:images_to_pdf', accepts: EXT.img, multiKey: 'image_paths', minFiles: 1, sortable: true, suffix: '_document', preview: 'auto', ext: 'pdf',
    fields: [
      seg('page_size', L('Khổ trang', 'Page size'), 'image', [['image', 'Theo ảnh', 'Match image'], ['a4', 'A4'], ['a5', 'A5'], ['letter', 'Letter']]),
      rng('margin_mm', L('Lề', 'Margin'), 10, 0, 40, 1, 'mm', { show: (v) => v.page_size !== 'image' })
    ]
  },
  pdf_to_img: {
    action: 'pdf:pdf_to_images', accepts: EXT.pdf, suffix: '_images', preview: 'auto', dir: true,
    fields: [
      sel('dpi', L('Độ phân giải', 'Resolution'), 150, [[96, '96 DPI (web)'], [150, '150 DPI'], [200, '200 DPI'], [300, '300 DPI (in ấn)', '300 DPI (print)']]),
      seg('format', L('Định dạng', 'Format'), 'PNG', [['PNG', 'PNG'], ['JPG', 'JPG']])
    ]
  },
  pdf_extract_images: {
    action: 'pdf:extract_images', accepts: EXT.pdf, suffix: '_pictures', preview: 'auto', dir: true,
    fields: [rng('min_size', L('Bỏ qua ảnh nhỏ hơn', 'Skip images smaller than'), 64, 0, 600, 8, 'px')]
  },
  pdf_protect: {
    action: 'pdf:protect', accepts: EXT.pdf, suffix: '_protected', preview: 'none', ext: 'pdf',
    fields: [
      { key: 'password', type: 'password', label: L('Mật khẩu', 'Password'), def: '', required: true },
      { key: 'confirm', type: 'password', label: L('Nhập lại mật khẩu', 'Confirm password'), def: '', required: true }
    ],
    build: ({ confirm, ...v }) => {
      if (confirm !== v.password) throw new Error('Hai lần nhập mật khẩu không khớp.');
      return v;
    }
  },
  pdf_unlock: {
    action: 'pdf:unlock', accepts: EXT.pdf, suffix: '_unlocked', preview: 'none', ext: 'pdf',
    fields: [{ key: 'password', type: 'password', label: L('Mật khẩu hiện tại', 'Current password'), def: '', required: true }],
    note: L('Bạn cần biết mật khẩu của tệp. Công cụ không dò mật khẩu.', 'You need to know the password. This tool does not guess it.')
  },
  pdf_extract_text: { action: 'pdf:extract_text', accepts: EXT.pdf, suffix: '_text', preview: 'auto', ext: 'txt', fields: [] },

  // ------------------------------------------------------------------ Office
  office_word_pdf: { action: 'office:word_to_pdf', accepts: EXT.word, suffix: '', preview: 'auto', previewValues: { engine: 'builtin' }, serial: true, ext: 'pdf', fields: [engine] },
  office_excel_pdf: {
    action: 'office:excel_to_pdf', accepts: EXT.sheet, suffix: '', preview: 'auto', previewValues: { engine: 'builtin' }, serial: true, ext: 'pdf',
    fields: [
      engine,
      seg('orientation', L('Hướng giấy', 'Orientation'), 'auto', [['auto', 'Tự động', 'Automatic'], ['portrait', 'Dọc', 'Portrait'], ['landscape', 'Ngang', 'Landscape']], { hint: L('Chọn Dọc hoặc Ngang sẽ dùng bộ dựng tích hợp, tự co bảng vừa trang.', 'Portrait or Landscape uses the built-in engine and fits the table to the page.') }),
      chk('grid', L('Kẻ lưới ô', 'Draw gridlines'), true)
    ]
  },
  office_ppt_pdf: { action: 'office:ppt_to_pdf', accepts: EXT.ppt, suffix: '', preview: 'manual', serial: true, ext: 'pdf', fields: [], note: L('Cần Microsoft PowerPoint trên máy.', 'Requires Microsoft PowerPoint on this PC.') },
  office_pdf_word: {
    action: 'office:pdf_to_word', accepts: EXT.pdf, suffix: '', preview: 'auto', ext: 'docx',
    fields: [
      seg('mode', L('Cách chuyển', 'Method'), 'layout', [['layout', 'Giữ bố cục', 'Keep layout'], ['text', 'Chỉ lấy chữ', 'Text only']]),
      pages
    ]
  },
  office_pdf_excel: {
    action: 'office:pdf_to_excel', accepts: EXT.pdf, suffix: '', preview: 'auto', ext: 'xlsx',
    fields: [
      seg('layout', L('Sắp xếp', 'Arrangement'), 'per_page', [['per_page', 'Mỗi trang một sheet', 'One sheet per page'], ['single', 'Gộp một sheet', 'Single sheet']]),
      numbers, pages
    ]
  },
  office_pdf_ppt: {
    action: 'office:pdf_to_ppt', accepts: EXT.pdf, suffix: '', preview: 'none', ext: 'pptx',
    fields: [sel('dpi', L('Độ nét slide', 'Slide sharpness'), 150, [[110, '110 DPI'], [150, '150 DPI'], [220, '220 DPI']]), pages],
    note: L('Mỗi trang thành một slide dạng ảnh, chữ được chép vào ghi chú.', 'Each page becomes a picture slide, with its text copied to the notes.')
  },
  office_word_excel: {
    action: 'office:word_to_excel', accepts: EXT.word, suffix: '', preview: 'auto', ext: 'xlsx', serial: true,
    fields: [numbers, chk('include_text', L('Thêm sheet chứa các đoạn văn', 'Add a sheet with the paragraphs'))]
  },
  office_excel_word: {
    action: 'office:excel_to_word', accepts: EXT.sheet, suffix: '', preview: 'auto', ext: 'docx',
    fields: [
      seg('orientation', L('Hướng giấy', 'Orientation'), 'auto', [['auto', 'Tự động', 'Automatic'], ['portrait', 'Dọc', 'Portrait'], ['landscape', 'Ngang', 'Landscape']]),
      chk('header', L('Tô đậm dòng đầu', 'Highlight the first row'), true)
    ]
  },
  office_word_export: {
    action: 'office:word_export', accepts: EXT.word, suffix: '', preview: 'auto', ext: (v) => v.fmt, serial: true,
    fields: [seg('fmt', L('Xuất ra', 'Export as'), 'md', [['md', 'Markdown'], ['html', 'HTML'], ['txt', 'TXT']])]
  },
  office_text_doc: {
    action: 'office:text_to_document', accepts: ['md', 'markdown', 'txt'], suffix: '', preview: 'auto', ext: (v) => v.fmt,
    fields: [seg('fmt', L('Xuất ra', 'Save as'), 'docx', [['docx', 'Word'], ['pdf', 'PDF']])]
  },
  office_merge_word: {
    action: 'office:merge_word', accepts: EXT.word, multiKey: 'file_list', minFiles: 2, sortable: true, suffix: '_merged', preview: 'auto', ext: 'docx',
    fields: [chk('page_break', L('Mỗi tài liệu bắt đầu ở trang mới', 'Start each document on a new page'), true)]
  },
  office_replace: {
    action: 'office:word_replace', accepts: EXT.word, suffix: '_edited', preview: 'auto', ext: 'docx', serial: true,
    fields: [
      txt('find', L('Tìm', 'Find'), '', { required: true }), txt('replace', L('Thay bằng', 'Replace with')),
      chk('match_case', L('Phân biệt hoa thường', 'Match case')), chk('whole_word', L('Chỉ khớp cả từ', 'Whole words only'))
    ]
  },
  office_mail_merge: {
    action: 'office:mail_merge', accepts: EXT.docx, inputKey: 'template_path', suffix: '_merged', preview: 'auto', previewValues: { limit: 1, fmt: 'docx' }, dir: true, serial: true,
    fields: [
      fil('data_path', L('Bảng dữ liệu (Excel, CSV)', 'Data sheet (Excel, CSV)'), EXT.sheet),
      txt('name_field', L('Đặt tên tệp theo cột', 'Name files by column'), '', { placeholder: L('Ví dụ: Họ tên', 'Example: Full name') }),
      seg('fmt', L('Xuất ra', 'Save as'), 'docx', [['docx', 'Word'], ['pdf', 'PDF']])
    ],
    note: L('Trong tệp Word mẫu, viết {{Tên cột}} ở chỗ cần điền. Mỗi dòng dữ liệu tạo ra một văn bản.', 'In the Word template, write {{Column name}} where a value belongs. Every data row produces one document.')
  },
  office_merge_excel: {
    action: 'office:merge_excel', accepts: EXT.sheet, multiKey: 'file_list', minFiles: 2, sortable: true, suffix: '_merged', preview: 'auto', ext: 'xlsx',
    fields: [
      seg('mode', L('Cách gộp', 'Method'), 'sheets', [['sheets', 'Mỗi tệp một sheet', 'One sheet per file'], ['stack', 'Nối dữ liệu theo cột', 'Append rows by column']]),
      chk('add_source', L('Thêm cột ghi tên tệp nguồn', 'Add a source file column'), true, { show: (v) => v.mode === 'stack' })
    ]
  },
  office_split_excel: {
    action: 'office:split_excel', accepts: EXT.sheet, suffix: '_split', preview: 'auto', dir: true,
    fields: [
      seg('mode', L('Tách theo', 'Split by'), 'sheet', [['sheet', 'Từng sheet', 'Sheet'], ['column', 'Giá trị cột', 'Column value'], ['rows', 'Số dòng', 'Row count']]),
      txt('column', L('Tên cột hoặc chữ cái cột', 'Column name or letter'), '', { required: true, show: (v) => v.mode === 'column', placeholder: L('Ví dụ: Phòng ban, hoặc C', 'Example: Department, or C') }),
      num('rows_per_file', L('Số dòng mỗi tệp', 'Rows per file'), 1000, 1, 1000000, { show: (v) => v.mode === 'rows' })
    ]
  },
  office_convert_sheet: {
    action: 'office:convert_sheet', accepts: [...EXT.sheet, 'json'], suffix: '', preview: 'auto', ext: (v) => v.fmt,
    fields: [
      seg('fmt', L('Chuyển sang', 'Convert to'), 'csv', [['csv', 'CSV'], ['xlsx', 'XLSX'], ['json', 'JSON'], ['tsv', 'TSV']]),
      seg('delimiter', L('Dấu phân cách', 'Delimiter'), ',', [[',', ','], [';', ';'], ['|', '|']], { show: (v) => v.fmt === 'csv' }),
      txt('sheet', L('Tên sheet', 'Sheet name'), '', { show: (v) => v.fmt !== 'xlsx', placeholder: L('Để trống để lấy sheet đầu tiên', 'Leave empty for the first sheet') })
    ]
  },
  office_clean_excel: {
    action: 'office:clean_excel', accepts: EXT.sheet, suffix: '_clean', preview: 'auto', ext: 'xlsx',
    fields: [
      chk('dedupe', L('Xóa dòng trùng lặp', 'Remove duplicate rows'), true), chk('drop_empty', L('Xóa dòng và cột trống', 'Remove blank rows and columns'), true),
      chk('trim', L('Cắt khoảng trắng thừa', 'Trim extra spaces'), true),
      sel('normalize_case', L('Chữ hoa, chữ thường', 'Letter case'), 'none', [['none', 'Giữ nguyên', 'Keep'], ['upper', 'IN HOA', 'UPPERCASE'], ['lower', 'chữ thường', 'lowercase'], ['title', 'Hoa Đầu Từ', 'Title Case']])
    ],
    note: L('Tệp kết quả chứa giá trị, không giữ công thức. Tệp gốc không bị thay đổi.', 'The result holds values, not formulas. Your original file is untouched.')
  },
  office_extract_media: { action: 'office:extract_media', accepts: ['docx', 'xlsx', 'pptx', 'docm', 'xlsm'], suffix: '_media', preview: 'auto', dir: true, fields: [] },

  // ------------------------------------------------------------------ Video
  media_convert: {
    action: 'media:convert', accepts: EXT.vid, suffix: '_converted', preview: 'manual', ext: (v) => v.format,
    presets: [
      { label: L('Chất lượng cao', 'High quality'), values: { crf: 18, resolution: '' } },
      { label: L('Chia sẻ', 'Sharing'), values: { crf: 24, resolution: '1920x1080' } },
      { label: L('Nhẹ nhất', 'Smallest'), values: { crf: 30, resolution: '1280x720' } }
    ],
    fields: [
      seg('format', L('Định dạng', 'Format'), 'mp4', [['mp4', 'MP4'], ['webm', 'WebM'], ['mkv', 'MKV'], ['mov', 'MOV'], ['avi', 'AVI']]),
      sel('resolution', L('Độ phân giải tối đa', 'Maximum resolution'), '', [['', 'Giữ nguyên', 'Original'], ['3840x2160', '4K'], ['1920x1080', '1080p'], ['1280x720', '720p'], ['854x480', '480p']]),
      sel('fps', L('Tốc độ khung hình', 'Frame rate'), 0, [[0, 'Giữ nguyên', 'Original'], [60, '60 fps'], [30, '30 fps'], [24, '24 fps']]),
      rng('crf', L('Mức nén (thấp là nét hơn)', 'Compression (lower is sharper)'), 23, 16, 36),
      chk('remove_audio', L('Tắt tiếng', 'Remove audio'))
    ],
    build: ({ format, ...v }) => ({ ...v, resolution: v.resolution || undefined })
  },
  media_target: {
    action: 'media:target_size', accepts: EXT.vid, suffix: '_small', preview: 'none', ext: 'mp4', serial: true,
    presets: [8, 16, 25, 50, 100].map((n) => ({ label: L(`${n} MB`, `${n} MB`), values: { target_mb: n } })),
    fields: [num('target_mb', L('Dung lượng tối đa (MB)', 'Maximum size (MB)'), 25, 1, 10000)],
    note: L('Nén hai lượt để vừa đúng dung lượng, tự giảm độ phân giải khi cần.', 'Two-pass encoding to hit the size, lowering resolution only when needed.')
  },
  media_trim: {
    action: 'media:trim', accepts: EXT.vid, suffix: '_trimmed', preview: 'manual', ext: same,
    fields: [time('start', L('Bắt đầu', 'Start'), '0:00'), time('end', L('Kết thúc', 'End'), '0:10'), chk('precise', L('Cắt chính xác từng khung hình (mã hóa lại, chậm hơn)', 'Frame accurate (re-encodes, slower)'), true)],
    build: range
  },
  media_merge: {
    action: 'media:merge', accepts: EXT.vid, multiKey: 'input_paths', minFiles: 2, sortable: true, suffix: '_merged', preview: 'none', ext: 'mp4', serial: true,
    fields: [
      sel('size', L('Khung hình', 'Frame size'), 'first', [['first', 'Theo video đầu tiên', 'Match the first video'], ['1920x1080', '1920x1080'], ['1280x720', '1280x720'], ['1080x1920', '1080x1920 (dọc)', '1080x1920 (vertical)']]),
      sel('fps', L('Tốc độ khung hình', 'Frame rate'), 30, [[24, '24 fps'], [30, '30 fps'], [60, '60 fps']])
    ]
  },
  media_speed: {
    action: 'media:speed', accepts: EXT.vid, suffix: '_speed', preview: 'manual', ext: 'mp4',
    presets: [0.5, 1.25, 1.5, 2, 4].map((n) => ({ label: L(`${n}x`, `${n}x`), values: { speed: n } })),
    fields: [rng('speed', L('Tốc độ', 'Speed'), 1.5, 0.25, 8, 0.05, 'x'), chk('keep_audio', L('Giữ âm thanh, không méo giọng', 'Keep audio at natural pitch'), true)]
  },
  media_rotate: {
    action: 'media:rotate', accepts: EXT.vid, suffix: '_rotated', preview: 'manual', ext: 'mp4',
    fields: [seg('transform', L('Kiểu xoay', 'Transform'), '90', [['90', 'Phải 90°', 'Right 90°'], ['270', 'Trái 90°', 'Left 90°'], ['180', '180°'], ['hflip', 'Lật ngang', 'Mirror'], ['vflip', 'Lật dọc', 'Flip']])]
  },
  media_reframe: {
    action: 'media:reframe', accepts: EXT.vid, suffix: '_reframed', preview: 'manual', ext: 'mp4',
    fields: [
      seg('ratio', L('Tỷ lệ mới', 'New ratio'), '9:16', [['9:16', '9:16'], ['1:1', '1:1'], ['4:5', '4:5'], ['16:9', '16:9']]),
      seg('mode', L('Cách lấp khung', 'Fill'), 'blur', [['blur', 'Nền mờ', 'Blurred'], ['crop', 'Cắt giữa', 'Crop'], ['bars', 'Viền đen', 'Bars']]),
      sel('height', L('Cạnh ngắn', 'Short side'), 1080, [[1080, '1080 px'], [720, '720 px'], [480, '480 px']])
    ]
  },
  media_watermark: {
    action: 'media:watermark', accepts: EXT.vid, suffix: '_watermarked', preview: 'manual', ext: 'mp4',
    fields: [
      seg('kind', L('Loại dấu', 'Type'), 'text', [['text', 'Chữ', 'Text'], ['image', 'Ảnh logo', 'Logo image']]),
      txt('text', L('Nội dung chữ', 'Text'), 'HPX labs', { required: true, show: (v) => v.kind === 'text' }),
      fil('image_path', L('Ảnh logo', 'Logo image'), EXT.img, { show: (v) => v.kind === 'image' }),
      sel('position', L('Vị trí', 'Position'), 'bottom-right', POS),
      rng('size_percent', L('Kích thước', 'Size'), 18, 3, 100, 1, '%'),
      rng('opacity', L('Độ đậm', 'Opacity'), 80, 5, 100, 5, '%'),
      col('color', L('Màu chữ', 'Text color'), '#FFFFFF', { show: (v) => v.kind === 'text' })
    ],
    build: ({ kind, ...v }) => ({ ...v, opacity: v.opacity / 100, text: kind === 'text' ? v.text : '', image_path: kind === 'image' ? v.image_path : '' })
  },
  media_subtitles: {
    action: 'media:subtitles', accepts: EXT.vid, suffix: '_sub', preview: 'manual', ext: (v, f) => (v.mode === 'soft' && extname(f) === 'mkv' ? 'mkv' : 'mp4'),
    fields: [
      fil('subtitle_path', L('Tệp phụ đề', 'Subtitle file'), ['srt', 'vtt', 'ass']),
      seg('mode', L('Cách gắn', 'Method'), 'burn', [['burn', 'In lên hình', 'Burn in'], ['soft', 'Phụ đề bật tắt được', 'Selectable track']]),
      rng('font_size', L('Cỡ chữ', 'Font size'), 22, 10, 48, 1, '', { show: (v) => v.mode === 'burn' })
    ]
  },
  media_music: {
    action: 'media:music', accepts: EXT.vid, suffix: '_music', preview: 'manual', ext: (_, f) => (['mkv', 'webm', 'mov'].includes(extname(f)) ? extname(f) : 'mp4'),
    fields: [
      fil('audio_path', L('Tệp nhạc', 'Music file'), EXT.aud),
      seg('mode', L('Cách ghép', 'Method'), 'mix', [['mix', 'Trộn với tiếng gốc', 'Mix with original'], ['replace', 'Thay tiếng gốc', 'Replace original']]),
      rng('music_volume', L('Âm lượng nhạc', 'Music volume'), 30, 0, 200, 5, '%')
    ]
  },
  media_slideshow: {
    action: 'media:slideshow', accepts: EXT.img, multiKey: 'input_paths', minFiles: 1, sortable: true, suffix: '_slideshow', preview: 'none', ext: 'mp4', serial: true,
    fields: [
      rng('seconds', L('Thời gian mỗi ảnh', 'Time per photo'), 3, 0.5, 15, 0.5, 's'),
      sel('size', L('Khung hình', 'Frame size'), '1920x1080', [['1920x1080', '1920x1080'], ['1280x720', '1280x720'], ['1080x1920', '1080x1920 (dọc)', '1080x1920 (vertical)'], ['1080x1080', '1080x1080']]),
      chk('fade', L('Chuyển cảnh mờ dần', 'Crossfade between photos'), true),
      fil('audio_path', L('Nhạc nền (không bắt buộc)', 'Background music (optional)'), EXT.aud, { required: false })
    ]
  },
  media_contact: {
    action: 'media:contact_sheet', accepts: EXT.vid, suffix: '_sheet', preview: 'auto', ext: 'jpg',
    fields: [
      rng('num_frames', L('Số khung hình', 'Frames'), 16, 4, 60), rng('columns', L('Số cột', 'Columns'), 4, 1, 10),
      chk('show_labels', L('Ghi mốc thời gian', 'Show timestamps'), true), col('bg_color', L('Màu nền', 'Background'), '#111111')
    ]
  },
  media_audio: { action: 'media:extract_audio', accepts: EXT.vid, suffix: '_audio', preview: 'manual', ext: (v) => v.format, fields: [
    seg('format', L('Định dạng', 'Format'), 'mp3', [['mp3', 'MP3'], ['wav', 'WAV'], ['aac', 'AAC'], ['flac', 'FLAC'], ['ogg', 'OGG']]), audioFields[1]] },
  media_gif: {
    action: 'media:video_to_gif', accepts: EXT.vid, suffix: '', preview: 'manual', ext: 'gif',
    fields: [
      time('start', L('Bắt đầu', 'Start'), '0:00'), time('end', L('Kết thúc', 'End'), '0:05'),
      rng('width', L('Chiều rộng', 'Width'), 480, 160, 1280, 20, 'px'), rng('fps', L('Khung hình mỗi giây', 'Frames per second'), 15, 5, 30)
    ],
    build: range
  },
  media_frame: {
    action: 'media:extract_frame', accepts: EXT.vid, suffix: '_frame', preview: 'auto', ext: (v) => v.format,
    fields: [time('at', L('Thời điểm', 'Time'), '0:01'), seg('format', L('Định dạng', 'Format'), 'jpg', [['jpg', 'JPG'], ['png', 'PNG']])],
    build: (v) => {
      const s = toSeconds(v.at);
      if (s === null) throw new Error('Mốc thời gian không hợp lệ. Ví dụ đúng: 1:23.5');
      return { timestamp: String(s) };
    }
  },

  // ------------------------------------------------------------------ Audio
  audio_convert: {
    action: 'audio:convert', accepts: [...EXT.aud, ...EXT.vid], suffix: '_converted', preview: 'none', ext: (v) => v.format,
    fields: [
      ...audioFields,
      sel('sample_rate', L('Tần số mẫu', 'Sample rate'), 44100, [[44100, '44.1 kHz'], [48000, '48 kHz'], [22050, '22.05 kHz'], [16000, '16 kHz']]),
      seg('channels', L('Kênh', 'Channels'), 2, [[2, 'Stereo'], [1, 'Mono']])
    ]
  },
  audio_trim: {
    action: 'audio:trim', accepts: EXT.aud, suffix: '_trimmed', preview: 'manual', ext: same,
    fields: [
      time('start', L('Bắt đầu', 'Start'), '0:00'), time('end', L('Kết thúc', 'End'), '0:30'),
      rng('fade_in', L('Nhỏ dần vào', 'Fade in'), 0, 0, 10, 0.5, 's'), rng('fade_out', L('Nhỏ dần ra', 'Fade out'), 0, 0, 10, 0.5, 's')
    ],
    build: range
  },
  audio_enhance: {
    action: 'audio:boost', accepts: EXT.aud, suffix: '_enhanced', preview: 'manual', ext: same,
    fields: [rng('gain_db', L('Tăng âm lượng', 'Volume boost'), 6, 0, 20, 1, 'dB'), chk('normalize', L('Cân bằng âm lượng chuẩn EBU R128', 'Normalize loudness (EBU R128)'), true)]
  },
  audio_denoise: {
    action: 'audio:denoise', accepts: EXT.aud, suffix: '_denoised', preview: 'manual', ext: same,
    fields: [
      rng('noise_reduction_db', L('Mức khử ồn', 'Noise reduction'), 12, 3, 30, 1, 'dB'),
      rng('high_pass_hz', L('Cắt tiếng ù dưới', 'Cut rumble below'), 80, 0, 300, 10, 'Hz')
    ]
  },
  audio_merge: {
    action: 'audio:merge', accepts: EXT.aud, multiKey: 'input_paths', minFiles: 2, sortable: true, suffix: '_merged', preview: 'none', ext: (v) => v.format,
    fields: [rng('crossfade', L('Chồng mờ giữa hai đoạn', 'Crossfade'), 0, 0, 10, 0.5, 's'), seg('format', L('Định dạng', 'Format'), 'mp3', [['mp3', 'MP3'], ['wav', 'WAV'], ['m4a', 'M4A'], ['flac', 'FLAC']])],
    build: ({ format, ...v }) => v
  },
  audio_pitch: {
    action: 'audio:pitch', accepts: EXT.aud, suffix: '_tuned', preview: 'manual', ext: same,
    fields: [rng('speed', L('Tốc độ', 'Speed'), 1, 0.5, 2, 0.05, 'x'), rng('semitones', L('Cao độ (nửa cung)', 'Pitch (semitones)'), 0, -12, 12)]
  },
  audio_split: {
    action: 'audio:split_silence', accepts: EXT.aud, suffix: '_parts', preview: 'none', dir: true,
    fields: [
      rng('threshold_db', L('Ngưỡng im lặng', 'Silence threshold'), -35, -60, -15, 1, 'dB'),
      rng('min_silence', L('Khoảng lặng tối thiểu', 'Minimum silence'), 0.7, 0.2, 5, 0.1, 's'),
      rng('min_part', L('Bỏ đoạn ngắn hơn', 'Drop parts shorter than'), 1, 0.2, 30, 0.2, 's')
    ]
  },

  // ------------------------------------------------------------------ Files & developer
  file_zip: { action: 'file:zip_create', accepts: [], multiKey: 'items', minFiles: 1, suffix: '', preview: 'none', ext: 'zip', fields: [] },
  file_unzip: { action: 'file:zip_extract', accepts: ['zip'], inputKey: 'zip_path', suffix: '', preview: 'none', dir: true, fields: [] },
  dev_qr_read: { action: 'image:read_qr', accepts: EXT.img, suffix: '', preview: 'none', fields: [], textResult: true }
};

export function defaults(spec: ToolSpec): Values {
  return Object.fromEntries(spec.fields.map((f) => [f.key, f.def]));
}

/** Only values of visible fields, mapped to worker parameters. Throws a readable error. */
export function buildParams(spec: ToolSpec, values: Values, lang: 'vi' | 'en'): Values {
  const out: Values = {};
  for (const f of spec.fields) {
    const visible = !f.show || f.show(values);
    if (visible && f.required && !String(values[f.key] ?? '').trim()) {
      throw new Error(lang === 'vi' ? `Cần điền: ${f.label.vi}` : `Required: ${f.label.en}`);
    }
    out[f.key] = visible ? values[f.key] : f.def;
  }
  return spec.build ? spec.build(out) : out;
}

export function outputExt(spec: ToolSpec, values: Values, file: string): string {
  return typeof spec.ext === 'function' ? spec.ext(values, file) : spec.ext || '';
}
