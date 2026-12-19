import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  DiagonalCurvesState,
  ColorPairKey,
  COLOR_PAIRS,
  DEFAULT_CURVES_STATE,
  COLOR_GRADE_PRESETS
} from '../utils/hslGrading';
import sampleCityImg from '../assets/sample-city.jpg';
import { RotateCcw } from 'lucide-react';

interface HslAdjustmentGraphProps {
  adjustments: DiagonalCurvesState;
  onChange: (adj: DiagonalCurvesState) => void;
  onCommitChange?: () => void;
}

export const HslAdjustmentGraph: React.FC<HslAdjustmentGraphProps> = ({
  adjustments,
  onChange,
  onCommitChange
}) => {
  const [activePairKey, setActivePairKey] = useState<ColorPairKey>('orangeTeal');
  const [draggedKnot, setDraggedKnot] = useState<'shadows' | 'midtones' | 'highlights' | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const activePair = COLOR_PAIRS.find((p) => p.key === activePairKey) || COLOR_PAIRS[0];
  const toneAdj = adjustments[activePairKey] || { shadows: 0, midtones: 0, highlights: 0 };

  // Calculate coordinates for the 3 tone knots along the diagonal line from (0, 256) to (256, 0)
  // Neutral diagonal: y = 256 - x
  // Perpendicular deviation based on adjustment value (-100 to +100)
  const getKnotCoords = useCallback(
    (knot: 'shadows' | 'midtones' | 'highlights') => {
      let x = 128;
      if (knot === 'shadows') x = 60;
      if (knot === 'highlights') x = 196;

      const neutralY = 256 - x;
      const val = toneAdj[knot];
      // Deviation up to 60px above or below the neutral diagonal
      const y = neutralY - (val / 100) * 60;
      return { x, y, val };
    },
    [toneAdj]
  );

  const pSh = getKnotCoords('shadows');
  const pMid = getKnotCoords('midtones');
  const pHi = getKnotCoords('highlights');

  // Generate smooth cubic Bezier curve passing through (0, 256), pSh, pMid, pHi, (256, 0)
  const generateCurvePath = () => {
    const p0 = { x: 0, y: 256 };
    const p4 = { x: 256, y: 0 };

    // Bezier control points calculation
    const cp1x = 25;
    const cp1y = p0.y - (p0.y - pSh.y) * 0.5;
    const cp2x = pSh.x - 15;
    const cp2y = pSh.y;

    const cp3x = pSh.x + 25;
    const cp3y = pSh.y;
    const cp4x = pMid.x - 25;
    const cp4y = pMid.y;

    const cp5x = pMid.x + 25;
    const cp5y = pMid.y;
    const cp6x = pHi.x - 25;
    const cp6y = pHi.y;

    const cp7x = pHi.x + 15;
    const cp7y = pHi.y;
    const cp8x = 230;
    const cp8y = p4.y + (pHi.y - p4.y) * 0.5;

    return `M ${p0.x} ${p0.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${pSh.x} ${pSh.y} C ${cp3x} ${cp3y}, ${cp4x} ${cp4y}, ${pMid.x} ${pMid.y} C ${cp5x} ${cp5y}, ${cp6x} ${cp6y}, ${pHi.x} ${pHi.y} C ${cp7x} ${cp7y}, ${cp8x} ${cp8y}, ${p4.x} ${p4.y}`;
  };

  const curvePath = generateCurvePath();

  // Mouse drag handler on SVG knots
  const handleMouseDownKnot = (e: React.MouseEvent, knot: 'shadows' | 'midtones' | 'highlights') => {
    e.preventDefault();
    e.stopPropagation();
    setDraggedKnot(knot);
  };

  useEffect(() => {
    if (!draggedKnot) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      const relativeY = ((e.clientY - rect.top) / rect.height) * 256;

      let x = 128;
      if (draggedKnot === 'shadows') x = 60;
      if (draggedKnot === 'highlights') x = 196;
      const neutralY = 256 - x;

      // Delta from neutral diagonal line
      const deltaY = neutralY - relativeY;
      const newVal = Math.max(-100, Math.min(100, Math.round((deltaY / 60) * 100)));

      onChange({
        ...adjustments,
        [activePairKey]: {
          ...adjustments[activePairKey],
          [draggedKnot]: newVal
        }
      });
    };

    const handleMouseUp = () => {
      setDraggedKnot(null);
      if (onCommitChange) onCommitChange();
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggedKnot, activePairKey, adjustments, onChange, onCommitChange]);

  const updateTone = (field: 'shadows' | 'midtones' | 'highlights', val: number) => {
    onChange({
      ...adjustments,
      [activePairKey]: {
        ...adjustments[activePairKey],
        [field]: val
      }
    });
  };

  const resetCurrentPair = () => {
    onChange({
      ...adjustments,
      [activePairKey]: { shadows: 0, midtones: 0, highlights: 0 }
    });
    if (onCommitChange) onCommitChange();
  };

  const resetAll = () => {
    onChange(JSON.parse(JSON.stringify(DEFAULT_CURVES_STATE)));
    if (onCommitChange) onCommitChange();
  };

  return (
    <div className="space-y-4 text-xs select-none">
      {/* Header without icon */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-secondary">
          ĐỒ THỊ CHỈNH MÀU HSL
        </span>
        <button
          onClick={resetAll}
          className="text-[11px] text-muted hover:text-primary transition-colors flex items-center gap-1"
          title="Đặt lại toàn bộ đồ thị về ban đầu"
        >
          <RotateCcw className="w-3 h-3" /> Đặt lại
        </button>
      </div>

      {/* 5 Color Pairs Selector Tabs */}
      <div className="grid grid-cols-5 gap-1 p-0.5 bg-subtle border border-default rounded-lg">
        {COLOR_PAIRS.map((pair) => {
          const isSelected = activePairKey === pair.key;
          return (
            <button
              key={pair.key}
              onClick={() => setActivePairKey(pair.key)}
              title={pair.label}
              className={`py-1.5 px-0.5 rounded text-center transition-all truncate text-[10px] font-medium ${
                isSelected
                  ? 'btn-primary shadow-xs'
                  : 'text-secondary hover:text-primary hover:bg-surface-hover'
              }`}
            >
              {pair.key === 'redCyan'
                ? 'Đỏ - Lam'
                : pair.key === 'greenMagenta'
                ? 'Lục - Tím'
                : pair.key === 'blueYellow'
                ? 'Lam - Vàng'
                : pair.key === 'orangeTeal'
                ? 'Cam - Teal'
                : 'Độ sáng'}
            </button>
          );
        })}
      </div>

      {/* Interactive Diagonal Curve Canvas */}
      <div className="relative h-48 bg-surface border border-default rounded-xl p-2 flex flex-col justify-between overflow-hidden shadow-xs">
        {/* Top-Left Color indicator (Positive / Upper direction) */}
        <div className="absolute top-2 left-2 flex items-center gap-1.5 text-[10px] font-semibold text-primary z-10 pointer-events-none">
          <span className="w-2.5 h-2.5 rounded-full shrink-0 shadow-xs" style={{ backgroundColor: activePair.colorA }} />
          <span>{activePair.labelA}</span>
        </div>

        {/* Bottom-Right Color indicator (Negative / Lower direction) */}
        <div className="absolute bottom-2 right-2 flex items-center gap-1.5 text-[10px] font-semibold text-secondary z-10 pointer-events-none">
          <span>{activePair.labelB}</span>
          <span className="w-2.5 h-2.5 rounded-full shrink-0 shadow-xs" style={{ backgroundColor: activePair.colorB }} />
        </div>

        {/* SVG Diagonal Curve Viewport */}
        <svg
          ref={svgRef}
          viewBox="0 0 256 256"
          className="w-full h-full cursor-crosshair overflow-visible"
        >
          <defs>
            {/* Dual gradient shading for the two color zones */}
            <linearGradient id={`gradPair_${activePair.key}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={activePair.colorA} stopOpacity="0.2" />
              <stop offset="50%" stopColor="transparent" stopOpacity="0" />
              <stop offset="100%" stopColor={activePair.colorB} stopOpacity="0.2" />
            </linearGradient>
          </defs>

          {/* Reference Grids */}
          <rect x="0" y="0" width="256" height="256" fill={`url(#gradPair_${activePair.key})`} />
          <line x1="64" y1="0" x2="64" y2="256" stroke="var(--border-subtle, #262626)" strokeDasharray="2,3" />
          <line x1="128" y1="0" x2="128" y2="256" stroke="var(--border-subtle, #262626)" strokeDasharray="2,3" />
          <line x1="192" y1="0" x2="192" y2="256" stroke="var(--border-subtle, #262626)" strokeDasharray="2,3" />
          <line x1="0" y1="64" x2="256" y2="64" stroke="var(--border-subtle, #262626)" strokeDasharray="2,3" />
          <line x1="0" y1="128" x2="256" y2="128" stroke="var(--border-subtle, #262626)" strokeDasharray="2,3" />
          <line x1="0" y1="192" x2="256" y2="192" stroke="var(--border-subtle, #262626)" strokeDasharray="2,3" />

          {/* Neutral Baseline DIAGONAL LINE (from bottom-left to top-right) */}
          <line
            x1="0"
            y1="256"
            x2="256"
            y2="0"
            stroke="var(--border-strong, #52525b)"
            strokeWidth="1.5"
            strokeDasharray="4,4"
          />

          {/* Dynamic Curved Path */}
          <path
            d={curvePath}
            fill="none"
            stroke={activePair.curveStroke}
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Draggable Knots on Diagonal */}
          {[
            { knot: 'shadows' as const, label: 'Tối', p: pSh },
            { knot: 'midtones' as const, label: 'Giữa', p: pMid },
            { knot: 'highlights' as const, label: 'Sáng', p: pHi }
          ].map(({ knot, label, p }) => {
            const isDragging = draggedKnot === knot;
            return (
              <g
                key={knot}
                transform={`translate(${p.x}, ${p.y})`}
                onMouseDown={(e) => handleMouseDownKnot(e, knot)}
                className="cursor-ns-resize"
              >
                {/* Glow ring if dragging */}
                {isDragging && (
                  <circle
                    r="11"
                    fill="none"
                    stroke={activePair.colorA}
                    strokeWidth="2"
                    strokeOpacity="0.8"
                    className="animate-ping"
                  />
                )}
                {/* Knot handle */}
                <circle
                  r={isDragging ? '7' : '5.5'}
                  fill="var(--bg-canvas, #000000)"
                  stroke={activePair.curveStroke}
                  strokeWidth="2.5"
                />
              </g>
            );
          })}
        </svg>

        {/* Live floating tooltip when dragging */}
        {draggedKnot && (
          <div className="absolute top-2 right-2 bg-surface border border-default rounded-md px-2 py-0.5 text-[10px] font-mono font-medium shadow-md">
            {draggedKnot === 'shadows' ? 'Vùng tối' : draggedKnot === 'midtones' ? 'Vùng trung' : 'Vùng sáng'}:{' '}
            {toneAdj[draggedKnot] > 0 ? `+${toneAdj[draggedKnot]}` : toneAdj[draggedKnot]}%
          </div>
        )}
      </div>

      {/* 3 Precision Sliders for Current Color Pair */}
      <div className="p-3 bg-subtle border border-default rounded-xl space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-primary">
            Thông số đường cong {activePair.label}
          </span>
          <button
            onClick={resetCurrentPair}
            className="text-[10px] text-muted hover:text-primary underline"
          >
            Đặt lại cặp này
          </button>
        </div>

        {/* 1. Shadows Slider */}
        <div>
          <div className="flex justify-between text-secondary mb-0.5 text-[11px]">
            <span>Vùng tối (Shadows)</span>
            <span className="font-mono text-primary">
              {toneAdj.shadows > 0 ? `+${toneAdj.shadows}` : toneAdj.shadows}%
            </span>
          </div>
          <input
            type="range"
            min="-100"
            max="100"
            value={toneAdj.shadows}
            onChange={(e) => updateTone('shadows', Number(e.target.value))}
            onMouseUp={onCommitChange}
            className="slider-minimal"
          />
        </div>

        {/* 2. Midtones Slider */}
        <div>
          <div className="flex justify-between text-secondary mb-0.5 text-[11px]">
            <span>Vùng trung tính (Midtones)</span>
            <span className="font-mono text-primary">
              {toneAdj.midtones > 0 ? `+${toneAdj.midtones}` : toneAdj.midtones}%
            </span>
          </div>
          <input
            type="range"
            min="-100"
            max="100"
            value={toneAdj.midtones}
            onChange={(e) => updateTone('midtones', Number(e.target.value))}
            onMouseUp={onCommitChange}
            className="slider-minimal"
          />
        </div>

        {/* 3. Highlights Slider */}
        <div>
          <div className="flex justify-between text-secondary mb-0.5 text-[11px]">
            <span>Vùng sáng (Highlights)</span>
            <span className="font-mono text-primary">
              {toneAdj.highlights > 0 ? `+${toneAdj.highlights}` : toneAdj.highlights}%
            </span>
          </div>
          <input
            type="range"
            min="-100"
            max="100"
            value={toneAdj.highlights}
            onChange={(e) => updateTone('highlights', Number(e.target.value))}
            onMouseUp={onCommitChange}
            className="slider-minimal"
          />
        </div>
      </div>

      {/* Global Master Hue & Saturation without icon in heading */}
      <div className="pt-2 border-t border-default space-y-2.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-secondary">
          TỔNG THỂ TOÀN KHUNG HÌNH (MASTER HSL)
        </span>

        <div>
          <div className="flex justify-between text-secondary mb-0.5 text-[11px]">
            <span>Master Hue Shift</span>
            <span className="font-mono text-primary">
              {adjustments.masterHue > 0 ? `+${adjustments.masterHue}` : adjustments.masterHue}°
            </span>
          </div>
          <input
            type="range"
            min="-180"
            max="180"
            value={adjustments.masterHue}
            onChange={(e) => onChange({ ...adjustments, masterHue: Number(e.target.value) })}
            onMouseUp={onCommitChange}
            className="slider-minimal"
          />
        </div>

        <div>
          <div className="flex justify-between text-secondary mb-0.5 text-[11px]">
            <span>Master Saturation</span>
            <span className="font-mono text-primary">
              {adjustments.masterSat > 0 ? `+${adjustments.masterSat}` : adjustments.masterSat}%
            </span>
          </div>
          <input
            type="range"
            min="-100"
            max="100"
            value={adjustments.masterSat}
            onChange={(e) => onChange({ ...adjustments, masterSat: Number(e.target.value) })}
            onMouseUp={onCommitChange}
            className="slider-minimal"
          />
        </div>
      </div>

      {/* TÔNG MÀU HSL MẪU (COLOR GRADES) as square preview cards without heading icon */}
      <div className="pt-2 border-t border-default space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-secondary">
            TÔNG MÀU HSL MẪU (COLOR GRADES)
          </span>
          <span className="text-[10px] text-muted font-mono">{COLOR_GRADE_PRESETS.length} mẫu</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {COLOR_GRADE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => {
                onChange(JSON.parse(JSON.stringify(preset.curves)));
                if (onCommitChange) onCommitChange();
              }}
              className="flex flex-col rounded-lg border border-default bg-surface hover:bg-subtle hover:border-strong transition-all p-1 text-center group cursor-pointer"
            >
              <div className="w-full aspect-square rounded-md overflow-hidden bg-canvas relative mb-1 border border-subtle">
                <img
                  src={sampleCityImg}
                  alt={preset.name}
                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                  style={{ filter: preset.previewFilter }}
                  loading="lazy"
                />
              </div>
              <span className="text-[10px] font-medium text-primary truncate leading-tight">
                {preset.name}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
