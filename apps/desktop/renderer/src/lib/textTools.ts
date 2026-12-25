export type DiffLine = { type: 'unchanged' | 'removed' | 'added'; text: string };

/** Line diff by longest common subsequence, so one inserted line does not mark everything after it. */
export function diffLines(a: string[], b: string[]): DiffLine[] {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let ea = a.length;
  let eb = b.length;
  while (ea > start && eb > start && a[ea - 1] === b[eb - 1]) {
    ea--;
    eb--;
  }
  const x = a.slice(start, ea);
  const y = b.slice(start, eb);
  const mid: DiffLine[] = [];
  if (x.length * y.length > 25_000_000) {
    // Too large for the table: show the changed block as a whole
    x.forEach((text) => mid.push({ type: 'removed', text }));
    y.forEach((text) => mid.push({ type: 'added', text }));
  } else {
    const w = y.length + 1;
    const t = new Uint32Array((x.length + 1) * w);
    for (let i = x.length - 1; i >= 0; i--)
      for (let j = y.length - 1; j >= 0; j--) t[i * w + j] = x[i] === y[j] ? t[(i + 1) * w + j + 1] + 1 : Math.max(t[(i + 1) * w + j], t[i * w + j + 1]);
    let i = 0;
    let j = 0;
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && x[i] === y[j]) {
        mid.push({ type: 'unchanged', text: x[i++] });
        j++;
      } else if (i < x.length && (j >= y.length || t[(i + 1) * w + j] >= t[i * w + j + 1])) mid.push({ type: 'removed', text: x[i++] });
      else mid.push({ type: 'added', text: y[j++] });
    }
  }
  const same = (l: string[]): DiffLine[] => l.map((text) => ({ type: 'unchanged', text }));
  return [...same(a.slice(0, start)), ...mid, ...same(a.slice(ea))];
}

export const stripDiacritics = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

export const slugify = (s: string) =>
  stripDiacritics(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Unbiased random integer from the system generator. */
function randomInt(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % max;
}

export function makePassword(length: number, sets: string[]): string {
  const all = sets.join('');
  if (!all) return '';
  const chars = sets.slice(0, length).map((s) => s[randomInt(s.length)]);
  while (chars.length < length) chars.push(all[randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}
