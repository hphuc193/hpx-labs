/** Remove Vietnamese diacritics and lowercase, for accent-insensitive search. */
export function normalizeText(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

/** Every whitespace-separated token of the query must appear in the haystack. */
export function fuzzyMatch(haystack: string, query: string): boolean {
  const h = normalizeText(haystack);
  return normalizeText(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((tok) => h.includes(tok));
}

export function formatBytes(bytes?: number | null, digits = 1): string {
  if (bytes === undefined || bytes === null || isNaN(bytes)) return '-';
  const abs = Math.abs(bytes);
  if (abs < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = abs / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${bytes < 0 ? '-' : ''}${v.toFixed(v >= 100 ? 0 : digits)} ${units[i]}`;
}

export function formatDuration(ms?: number | null): string {
  if (ms === undefined || ms === null) return '-';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(s < 10 ? 1 : 0)} s`;
  const m = Math.floor(s / 60);
  const rs = Math.round(s % 60);
  if (m < 60) return `${m}m ${rs}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function basename(p: string): string {
  return (p || '').split(/[\\/]/).pop() || p;
}

export function dirname(p: string): string {
  const i = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/'));
  return i > 0 ? p.substring(0, i) : '';
}

export function extname(p: string): string {
  const b = basename(p);
  const i = b.lastIndexOf('.');
  return i > 0 ? b.substring(i + 1).toLowerCase() : '';
}

export function stem(p: string): string {
  const b = basename(p);
  const i = b.lastIndexOf('.');
  return i > 0 ? b.substring(0, i) : b;
}

export function joinPath(dir: string, name: string): string {
  if (!dir) return name;
  const sep = dir.includes('/') && !dir.includes('\\') ? '/' : '\\';
  return dir.replace(/[\\/]+$/, '') + sep + name;
}

export function relativeTime(ts: number, lang: 'vi' | 'en' = 'vi'): string {
  const diff = Date.now() - ts;
  const rtf = new Intl.RelativeTimeFormat(lang === 'vi' ? 'vi-VN' : 'en-US', { numeric: 'auto' });
  const sec = Math.round(diff / 1000);
  if (sec < 45) return rtf.format(-sec, 'second');
  const min = Math.round(sec / 60);
  if (min < 45) return rtf.format(-min, 'minute');
  const hr = Math.round(min / 60);
  if (hr < 22) return rtf.format(-hr, 'hour');
  const day = Math.round(hr / 24);
  if (day < 30) return rtf.format(-day, 'day');
  return new Date(ts).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US');
}
