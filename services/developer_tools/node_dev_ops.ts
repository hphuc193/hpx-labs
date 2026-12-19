export function formatJson(input: string, indent: number = 2): { success: boolean; result?: string; error?: string } {
  try {
    const parsed = JSON.parse(input);
    return { success: true, result: JSON.stringify(parsed, null, indent) };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export function minifyJson(input: string): { success: boolean; result?: string; error?: string } {
  try {
    const parsed = JSON.parse(input);
    return { success: true, result: JSON.stringify(parsed) };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export function jsonToCsv(jsonStr: string): { success: boolean; result?: string; error?: string } {
  try {
    const parsed = JSON.parse(jsonStr);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return { success: false, error: 'Dữ liệu JSON phải là mảng các đối tượng (Array of objects).' };
    }
    const headers = Array.from(new Set(parsed.flatMap(obj => Object.keys(obj))));
    const csvRows = [headers.join(',')];

    for (const obj of parsed) {
      const values = headers.map(h => {
        const val = obj[h] === undefined || obj[h] === null ? '' : String(obj[h]);
        return `"${val.replace(/"/g, '""')}"`;
      });
      csvRows.push(values.join(','));
    }
    return { success: true, result: csvRows.join('\n') };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export function csvToJson(csvStr: string): { success: boolean; result?: string; error?: string } {
  try {
    const lines = csvStr.trim().split(/\r?\n/).filter(l => l.trim().length > 0);
    if (lines.length < 2) {
      return { success: false, error: 'CSV cần ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu.' };
    }
    const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));
    const result = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map(c => c.trim().replace(/^["']|["']$/g, ''));
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] !== undefined ? cols[idx] : '';
      });
      result.push(obj);
    }
    return { success: true, result: JSON.stringify(result, null, 2) };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export function decodeJwt(token: string): {
  success: boolean;
  header?: any;
  payload?: any;
  warning?: string;
  error?: string;
} {
  try {
    const parts = token.trim().split('.');
    if (parts.length < 2) {
      return { success: false, error: 'JWT không hợp lệ. Phải bao gồm ít nhất 2 phần phân cách bởi dấu chấm.' };
    }
    const b64Decode = (str: string) => {
      let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
      while (base64.length % 4) {
        base64 += '=';
      }
      return atob(base64);
    };

    const header = JSON.parse(b64Decode(parts[0]));
    const payload = JSON.parse(b64Decode(parts[1]));

    return {
      success: true,
      header,
      payload,
      warning: 'LƯU Ý: Thao tác giải mã được thực hiện cục bộ và KHÔNG thay thế cho việc xác thực chữ ký số (Signature Verification).'
    };
  } catch (e: any) {
    return { success: false, error: `Lỗi giải mã JWT: ${e.message}` };
  }
}

export function base64Encode(text: string): string {
  try {
    return btoa(unescape(encodeURIComponent(text)));
  } catch (e) {
    return btoa(text);
  }
}

export function base64Decode(b64: string): { success: boolean; result?: string; error?: string } {
  try {
    return { success: true, result: decodeURIComponent(escape(atob(b64))) };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export function urlEncode(text: string): string {
  return encodeURIComponent(text);
}

export function urlDecode(text: string): { success: boolean; result?: string; error?: string } {
  try {
    return { success: true, result: decodeURIComponent(text) };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export function generateUuids(count: number = 5): string[] {
  const result: string[] = [];
  const safeCount = Math.max(1, Math.min(100, count));
  for (let i = 0; i < safeCount; i++) {
    const uuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
    result.push(uuid);
  }
  return result;
}

export function convertColors(input: string): {
  hex: string;
  rgb: string;
  hsl: string;
} | null {
  let hex = input.trim().replace(/^#/, '');
  if (hex.length === 3) {
    hex = hex.split('').map(c => c + c).join('');
  }
  if (!/^[0-9A-Fa-f]{6}$/.test(hex)) {
    return null;
  }
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);

  const rNorm = r / 255;
  const gNorm = g / 255;
  const bNorm = b / 255;
  const max = Math.max(rNorm, gNorm, bNorm);
  const min = Math.min(rNorm, gNorm, bNorm);
  let h = 0, s = 0, l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rNorm: h = (gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0); break;
      case gNorm: h = (bNorm - rNorm) / d + 2; break;
      case bNorm: h = (rNorm - gNorm) / d + 4; break;
    }
    h /= 6;
  }

  return {
    hex: `#${hex.toUpperCase()}`,
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`
  };
}

export interface DiffLine {
  type: 'added' | 'removed' | 'unchanged';
  text: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

export function computeTextDiff(originalText: string, modifiedText: string): DiffLine[] {
  const origLines = originalText.split(/\r?\n/);
  const modLines = modifiedText.split(/\r?\n/);
  const result: DiffLine[] = [];

  let oIdx = 0;
  let mIdx = 0;

  while (oIdx < origLines.length || mIdx < modLines.length) {
    if (oIdx < origLines.length && mIdx < modLines.length) {
      if (origLines[oIdx] === modLines[mIdx]) {
        result.push({
          type: 'unchanged',
          text: origLines[oIdx],
          oldLineNumber: oIdx + 1,
          newLineNumber: mIdx + 1
        });
        oIdx++;
        mIdx++;
      } else {
        result.push({
          type: 'removed',
          text: origLines[oIdx],
          oldLineNumber: oIdx + 1
        });
        result.push({
          type: 'added',
          text: modLines[mIdx],
          newLineNumber: mIdx + 1
        });
        oIdx++;
        mIdx++;
      }
    } else if (oIdx < origLines.length) {
      result.push({
        type: 'removed',
        text: origLines[oIdx],
        oldLineNumber: oIdx + 1
      });
      oIdx++;
    } else if (mIdx < modLines.length) {
      result.push({
        type: 'added',
        text: modLines[mIdx],
        newLineNumber: mIdx + 1
      });
      mIdx++;
    }
  }

  return result;
}

export interface RegexMatchItem {
  index: number;
  match: string;
  groups: string[];
}

export function testRegex(
  pattern: string,
  flags: string,
  text: string
): { success: boolean; matches?: RegexMatchItem[]; error?: string; count?: number } {
  try {
    const reg = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g');
    const matches: RegexMatchItem[] = [];
    let m;
    let limit = 500;

    while ((m = reg.exec(text)) !== null && limit-- > 0) {
      matches.push({
        index: m.index,
        match: m[0],
        groups: m.slice(1)
      });
      if (m.index === reg.lastIndex) reg.lastIndex++;
    }

    return { success: true, matches, count: matches.length };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export function renderMarkdownToHtml(md: string): string {
  let html = md
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Code blocks
  html = html.replace(/```([a-z0-9_-]*)\n([\s\S]*?)```/g, '<pre class="bg-surface-active p-3 rounded-lg border border-default my-2 overflow-x-auto font-mono text-xs"><code>$2</code></pre>');
  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-surface-active font-mono text-[11px] text-accent">$1</code>');
  // Headers
  html = html.replace(/^### (.*$)/gim, '<h3 class="text-sm font-semibold text-primary mt-3 mb-1">$1</h3>');
  html = html.replace(/^## (.*$)/gim, '<h2 class="text-base font-bold text-primary mt-4 mb-1.5">$1</h2>');
  html = html.replace(/^# (.*$)/gim, '<h1 class="text-lg font-extrabold text-primary mt-5 mb-2">$1</h1>');
  // Bold & Italic
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-primary">$1</strong>');
  html = html.replace(/\*([^*]+)\*/g, '<em class="italic">$1</em>');
  // Unordered list
  html = html.replace(/^\s*[-*]\s+(.*$)/gim, '<li class="ml-4 list-disc text-secondary text-xs my-0.5">$1</li>');
  // Linebreaks
  html = html.replace(/\n\n/g, '<br/><br/>');

  return html;
}

export function sanitizeSvg(svg: string): string {
  try {
    let safe = svg || '';
    // Strip active script, foreignObject, iframe, embed, object blocks
    safe = safe.replace(/<script[\s\S]*?<\/script>/gi, '');
    safe = safe.replace(/<script[^>]*\/?>/gi, '');
    safe = safe.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');
    safe = safe.replace(/<(iframe|object|embed|applet|meta|link|base)[^>]*>([\s\S]*?<\/\1>)?/gi, '');
    // Strip inline event handlers (onload, onerror, onclick, etc.)
    safe = safe.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    // Neutralize javascript: and vbscript: and data:text/html URLs in href/xlink:href/src
    safe = safe.replace(/(href|xlink:href|src)\s*=\s*(["'])\s*(?:javascript:|vbscript:|data:text\/html)[^"']*\2/gi, '$1="#"');
    return safe;
  } catch {
    return '';
  }
}

export function cleanSvg(svg: string): { success: boolean; result?: string; error?: string } {
  try {
    let cleaned = sanitizeSvg(svg).trim();
    cleaned = cleaned.replace(/<\?xml[\s\S]*?\?>/gi, '');
    cleaned = cleaned.replace(/<!DOCTYPE[\s\S]*?>/gi, '');
    cleaned = cleaned.replace(/<!--[\s\S]*?-->/g, '');
    cleaned = cleaned.replace(/\s+/g, ' ');
    return { success: true, result: cleaned.trim() };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export function convertTimestamp(input: string | number): {
  unixSec: number;
  unixMs: number;
  iso: string;
  utc: string;
  local: string;
} | null {
  try {
    let date: Date;
    if (typeof input === 'number' || /^\d+$/.test(String(input).trim())) {
      const num = Number(input);
      date = num < 10000000000 ? new Date(num * 1000) : new Date(num);
    } else {
      date = new Date(input);
    }

    if (isNaN(date.getTime())) return null;

    return {
      unixSec: Math.floor(date.getTime() / 1000),
      unixMs: date.getTime(),
      iso: date.toISOString(),
      utc: date.toUTCString(),
      local: date.toLocaleString()
    };
  } catch (e) {
    return null;
  }
}

export function calculateContrastRatio(fgHex: string, bgHex: string): {
  ratio: number;
  normalAa: boolean;
  normalAaa: boolean;
  largeAa: boolean;
  largeAaa: boolean;
  uiAa: boolean;
} | null {
  const parseHex = (hexStr: string) => {
    let clean = hexStr.trim().replace(/^#/, '');
    if (clean.length === 3) clean = clean.split('').map(c => c + c).join('');
    if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return null;
    return {
      r: parseInt(clean.substring(0, 2), 16),
      g: parseInt(clean.substring(2, 4), 16),
      b: parseInt(clean.substring(4, 6), 16)
    };
  };

  const getLuminance = (rgb: { r: number; g: number; b: number }) => {
    const a = [rgb.r, rgb.g, rgb.b].map(v => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
  };

  const c1 = parseHex(fgHex);
  const c2 = parseHex(bgHex);
  if (!c1 || !c2) return null;

  const l1 = getLuminance(c1);
  const l2 = getLuminance(c2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  const ratio = Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;

  return {
    ratio,
    normalAa: ratio >= 4.5,
    normalAaa: ratio >= 7.0,
    largeAa: ratio >= 3.0,
    largeAaa: ratio >= 4.5,
    uiAa: ratio >= 3.0
  };
}
