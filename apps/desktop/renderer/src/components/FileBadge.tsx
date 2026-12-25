import React from 'react';
import { extname } from '../lib/format';

const KIND: Record<string, string> = {
  pdf: 'pdf', docx: 'word', docm: 'word', doc: 'word', rtf: 'word', odt: 'word', xlsx: 'sheet', xlsm: 'sheet', xls: 'sheet', csv: 'sheet', tsv: 'sheet',
  pptx: 'slides', ppt: 'slides', png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', gif: 'image', bmp: 'image', tif: 'image', tiff: 'image', ico: 'image',
  mp4: 'video', mkv: 'video', webm: 'video', mov: 'video', avi: 'video', m4v: 'video',
  mp3: 'audio', wav: 'audio', flac: 'audio', ogg: 'audio', aac: 'audio', m4a: 'audio', opus: 'audio', wma: 'audio'
};

/** Small coloured file-type tile; the colour always means the same kind of file. */
export const FileBadge: React.FC<{ path?: string; ext?: string; size?: number }> = ({ path, ext, size = 28 }) => {
  const e = (ext || extname(path || '') || '?').toLowerCase();
  return (
    <span
      aria-hidden
      className="file-badge shrink-0"
      style={{ width: size, height: size * 1.16, fontSize: Math.max(7, size * (e.length > 3 ? 0.25 : 0.3)), backgroundColor: `var(--kind-${KIND[e] || 'other'})` }}
    >
      {e.slice(0, 4).toUpperCase()}
    </span>
  );
};
