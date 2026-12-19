import React, { useState, useRef, useEffect } from 'react';
import {
  Pipette,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Copy,
  Check,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText
} from 'lucide-react';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { useI18n } from '../contexts/I18nContext';

interface ColorInfo {
  hex: string;
  rgb: [number, number, number];
  hsl: [number, number, number];
  coords?: { x: number; y: number };
}

interface InteractiveEyedropperProps {
  imagePath: string;
  dominantPalette?: { hex: string; rgb: number[] }[];
}

export const InteractiveEyedropper: React.FC<InteractiveEyedropperProps> = ({
  imagePath,
  dominantPalette = []
}) => {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [zoom, setZoom] = useState<number>(1);
  const [currentColor, setCurrentColor] = useState<ColorInfo | null>(null);
  const [selectedColor, setSelectedColor] = useState<ColorInfo | null>(null);
  const [sampledColors, setSampledColors] = useState<ColorInfo[]>([]);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);
  const [imgDimensions, setImgDimensions] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  const imageObjRef = useRef<HTMLImageElement | null>(null);

  // RGB to HSL helper
  const rgbToHsl = (r: number, g: number, b: number): [number, number, number] => {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
  };

  // Convert RGB to HEX
  const rgbToHex = (r: number, g: number, b: number) => {
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase()}`;
  };

  // Load image into canvas
  useEffect(() => {
    if (!imagePath) return;

    const img = new Image();
    // Support file:// or standard path
    img.src = imagePath.startsWith('http') || imagePath.startsWith('data:') ? imagePath : `file:///${imagePath.replace(/\\/g, '/')}`;
    img.crossOrigin = 'Anonymous';

    img.onload = () => {
      imageObjRef.current = img;
      setImgDimensions({ width: img.naturalWidth, height: img.naturalHeight });
      setImageLoaded(true);

      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
        }
      }
    };
  }, [imagePath]);

  // Handle Mouse Move over Canvas (Sampling exact pixel)
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !imageLoaded) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;

    setCursorPos({ x, y });

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    try {
      const pixel = ctx.getImageData(x, y, 1, 1).data;
      const r = pixel[0];
      const g = pixel[1];
      const b = pixel[2];
      const hex = rgbToHex(r, g, b);
      const hsl = rgbToHsl(r, g, b);

      setCurrentColor({ hex, rgb: [r, g, b], hsl, coords: { x, y } });
    } catch (err) {}
  };

  // Handle Click (Save sampled color)
  const handleClick = () => {
    if (currentColor) {
      setSelectedColor(currentColor);
      // Avoid duplicate hex in list
      if (!sampledColors.some(c => c.hex === currentColor.hex)) {
        setSampledColors([currentColor, ...sampledColors.slice(0, 19)]);
      }
    }
  };

  const copyValue = (val: string, key: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1500);
  };

  // Export palette
  const exportPalette = (format: 'json' | 'csv' | 'txt') => {
    const all = [
      ...sampledColors.map(c => ({ hex: c.hex, rgb: c.rgb, hsl: c.hsl, type: 'Sampled' })),
      ...dominantPalette.map(c => ({ hex: c.hex, rgb: c.rgb, hsl: rgbToHsl(c.rgb[0], c.rgb[1], c.rgb[2]), type: 'Dominant' }))
    ];

    let content = '';
    let filename = `palette_${Date.now()}.${format}`;

    if (format === 'json') {
      content = JSON.stringify(all, null, 2);
    } else if (format === 'csv') {
      content = 'Hex,R,G,B,H,S,L,Type\n' + all.map(c => `"${c.hex}",${c.rgb[0]},${c.rgb[1]},${c.rgb[2]},${c.hsl[0]},${c.hsl[1]},${c.hsl[2]},"${c.type}"`).join('\n');
    } else {
      content = all.map(c => `${c.hex} - rgb(${c.rgb.join(',')})`).join('\n');
    }

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const activeColor = selectedColor || currentColor;

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-subtle border border-default rounded-xl">
        <div className="flex items-center gap-2 text-xs">
          <Pipette className="w-4 h-4 text-primary" />
          <span className="font-semibold text-primary">Eyedropper & Color Studio</span>
          {imgDimensions.width > 0 && (
            <span className="text-muted text-[11px] font-mono">
              ({imgDimensions.width} × {imgDimensions.height} px)
            </span>
          )}
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}
            icon={<ZoomOut className="w-3.5 h-3.5" />}
          />
          <span className="text-xs font-mono text-secondary px-1.5 min-w-[45px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setZoom(Math.min(4, zoom + 0.25))}
            icon={<ZoomIn className="w-3.5 h-3.5" />}
          />
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setZoom(1)}
            icon={<RotateCcw className="w-3.5 h-3.5" />}
          >
            100%
          </Button>

          {/* Export palette dropdown buttons */}
          <div className="flex items-center gap-1 ml-2 pl-2 border-l border-default">
            <Button size="sm" variant="outline" onClick={() => exportPalette('json')} icon={<FileJson className="w-3 h-3" />}>
              JSON
            </Button>
            <Button size="sm" variant="outline" onClick={() => exportPalette('csv')} icon={<FileSpreadsheet className="w-3 h-3" />}>
              CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => exportPalette('txt')} icon={<FileText className="w-3 h-3" />}>
              TXT
            </Button>
          </div>
        </div>
      </div>

      {/* Main Interactive Workspace (Canvas + Active Color Card) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left 2 Cols: Zoomable Canvas Viewport */}
        <div
          ref={containerRef}
          className="lg:col-span-2 relative min-h-[380px] max-h-[500px] overflow-auto bg-black border border-default rounded-xl flex items-center justify-center p-4 cursor-crosshair select-none"
        >
          <canvas
            ref={canvasRef}
            onMouseMove={handleMouseMove}
            onClick={handleClick}
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'center center',
              imageRendering: zoom > 1 ? 'pixelated' : 'auto'
            }}
            className="transition-transform duration-75 max-w-full shadow-lg"
          />

          {/* Pixel Coordinates pill */}
          {cursorPos && (
            <div className="absolute bottom-3 left-3 px-2 py-1 bg-black/80 backdrop-blur-xs border border-white/10 rounded text-[10px] font-mono text-white/80 pointer-events-none">
              X: {cursorPos.x}, Y: {cursorPos.y}
            </div>
          )}
        </div>

        {/* Right Col: Color Inspector & Swatches */}
        <div className="space-y-4">
          {/* Inspected Color Swatch Card */}
          <div className="p-4 bg-surface rounded-xl border border-default space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-primary">Pixel Sample</span>
              {activeColor && (
                <Badge variant="accent">
                  {cursorPos ? `X:${cursorPos.x} Y:${cursorPos.y}` : 'Sampled'}
                </Badge>
              )}
            </div>

            {/* Big Swatch Box */}
            <div className="flex items-center gap-3">
              <div
                className="w-14 h-14 rounded-lg border border-default shadow-inner shrink-0"
                style={{ backgroundColor: activeColor ? activeColor.hex : '#000000' }}
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-mono text-sm font-bold text-primary truncate">
                  {activeColor ? activeColor.hex : 'Hover over image'}
                </p>
                <p className="text-[11px] text-muted truncate">
                  {activeColor ? `rgb(${activeColor.rgb.join(', ')})` : 'Click to save pixel'}
                </p>
              </div>
            </div>

            {/* Color Value Rows with One-Click Copy */}
            {activeColor && (
              <div className="space-y-1.5 pt-2 border-t border-subtle text-xs">
                {/* HEX */}
                <div className="flex items-center justify-between p-1.5 rounded bg-subtle">
                  <span className="text-muted font-mono text-[11px]">HEX</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-medium text-primary">{activeColor.hex}</span>
                    <button
                      onClick={() => copyValue(activeColor.hex, 'hex')}
                      className="p-1 rounded hover:bg-surface text-muted hover:text-primary transition-colors"
                    >
                      {copiedKey === 'hex' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                {/* RGB */}
                <div className="flex items-center justify-between p-1.5 rounded bg-subtle">
                  <span className="text-muted font-mono text-[11px]">RGB</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-medium text-primary">rgb({activeColor.rgb.join(', ')})</span>
                    <button
                      onClick={() => copyValue(`rgb(${activeColor.rgb.join(', ')})`, 'rgb')}
                      className="p-1 rounded hover:bg-surface text-muted hover:text-primary transition-colors"
                    >
                      {copiedKey === 'rgb' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                {/* HSL */}
                <div className="flex items-center justify-between p-1.5 rounded bg-subtle">
                  <span className="text-muted font-mono text-[11px]">HSL</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-medium text-primary">hsl({activeColor.hsl[0]}, {activeColor.hsl[1]}%, {activeColor.hsl[2]}%)</span>
                    <button
                      onClick={() => copyValue(`hsl(${activeColor.hsl[0]}, ${activeColor.hsl[1]}%, ${activeColor.hsl[2]}%)`, 'hsl')}
                      className="p-1 rounded hover:bg-surface text-muted hover:text-primary transition-colors"
                    >
                      {copiedKey === 'hsl' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sampled history swatches */}
          {sampledColors.length > 0 && (
            <div className="p-3 bg-surface rounded-xl border border-default space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-secondary font-medium">Sampled Colors ({sampledColors.length})</span>
                <button
                  onClick={() => setSampledColors([])}
                  className="text-[10px] text-muted hover:text-primary"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sampledColors.map((col, idx) => (
                  <button
                    key={idx}
                    title={`${col.hex} - Click to select`}
                    onClick={() => setSelectedColor(col)}
                    className="w-7 h-7 rounded border border-default/80 hover:scale-110 transition-transform shadow-xs"
                    style={{ backgroundColor: col.hex }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Dominant Palette Swatches */}
          {dominantPalette.length > 0 && (
            <div className="p-3 bg-surface rounded-xl border border-default space-y-2">
              <span className="text-xs text-secondary font-medium block">Dominant Palette</span>
              <div className="grid grid-cols-3 gap-2">
                {dominantPalette.map((col, idx) => (
                  <div
                    key={idx}
                    onClick={() => copyValue(col.hex, `dom_${idx}`)}
                    className="p-1.5 rounded-lg bg-subtle border border-default flex items-center gap-2 cursor-pointer hover:border-hover group"
                  >
                    <div className="w-5 h-5 rounded shrink-0 shadow-xs" style={{ backgroundColor: col.hex }} />
                    <span className="font-mono text-[10px] text-secondary group-hover:text-primary truncate">
                      {copiedKey === `dom_${idx}` ? 'Copied' : col.hex}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
