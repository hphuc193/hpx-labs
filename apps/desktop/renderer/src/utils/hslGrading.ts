/**
 * HPX Labs - High-Performance Diagonal Color Curves & Grading Engine
 * Provides interactive diagonal curves for complementary color pairs:
 * Red-Cyan, Green-Magenta, Blue-Yellow, Orange-Teal, and Luminance.
 */

export type ColorPairKey = 'redCyan' | 'greenMagenta' | 'blueYellow' | 'orangeTeal' | 'luma';

export interface CurveToneAdjustment {
  shadows: number;    // -100 to +100
  midtones: number;   // -100 to +100
  highlights: number; // -100 to +100
}

export interface DiagonalCurvesState {
  redCyan: CurveToneAdjustment;
  greenMagenta: CurveToneAdjustment;
  blueYellow: CurveToneAdjustment;
  orangeTeal: CurveToneAdjustment;
  luma: CurveToneAdjustment;
  masterHue: number;  // -180 to +180
  masterSat: number;  // -100 to +100
}

export interface ColorPairMeta {
  key: ColorPairKey;
  label: string;
  colorA: string;      // Top-Left color swatch
  colorB: string;      // Bottom-Right color swatch
  labelA: string;
  labelB: string;
  curveStroke: string;
}

export const COLOR_PAIRS: ColorPairMeta[] = [
  {
    key: 'redCyan',
    label: 'Đỏ - Lam ngọc',
    colorA: '#EF4444',
    colorB: '#06B6D4',
    labelA: 'Đỏ (+)',
    labelB: 'Lam ngọc (-)',
    curveStroke: '#EF4444'
  },
  {
    key: 'greenMagenta',
    label: 'Lục - Hồng tím',
    colorA: '#22C55E',
    colorB: '#EC4899',
    labelA: 'Lục (+)',
    labelB: 'Hồng tím (-)',
    curveStroke: '#22C55E'
  },
  {
    key: 'blueYellow',
    label: 'Lam - Vàng',
    colorA: '#3B82F6',
    colorB: '#EAB308',
    labelA: 'Lam (+)',
    labelB: 'Vàng (-)',
    curveStroke: '#3B82F6'
  },
  {
    key: 'orangeTeal',
    label: 'Cam - Lam đậm (Teal)',
    colorA: '#F97316',
    colorB: '#0D9488',
    labelA: 'Cam (+)',
    labelB: 'Teal (-)',
    curveStroke: '#F97316'
  },
  {
    key: 'luma',
    label: 'Độ sáng (Luma)',
    colorA: '#FFFFFF',
    colorB: '#52525B',
    labelA: 'Sáng (+)',
    labelB: 'Tối (-)',
    curveStroke: 'var(--text-primary, #ffffff)'
  }
];

export const DEFAULT_CURVES_STATE: DiagonalCurvesState = {
  redCyan: { shadows: 0, midtones: 0, highlights: 0 },
  greenMagenta: { shadows: 0, midtones: 0, highlights: 0 },
  blueYellow: { shadows: 0, midtones: 0, highlights: 0 },
  orangeTeal: { shadows: 0, midtones: 0, highlights: 0 },
  luma: { shadows: 0, midtones: 0, highlights: 0 },
  masterHue: 0,
  masterSat: 0
};

/**
 * Checks whether any curve parameter is modified from defaults.
 */
export function isCurvesActive(curves?: DiagonalCurvesState | null): boolean {
  if (!curves) return false;
  if (curves.masterHue !== 0 || curves.masterSat !== 0) return true;
  for (const pair of COLOR_PAIRS) {
    const adj = curves[pair.key];
    if (adj && (adj.shadows !== 0 || adj.midtones !== 0 || adj.highlights !== 0)) {
      return true;
    }
  }
  return false;
}

/**
 * Applies the diagonal curve grading to raw Canvas ImageData.
 */
export function applyDiagonalCurvesToImageData(
  data: Uint8ClampedArray,
  curves: DiagonalCurvesState
) {
  const len = data.length;

  const rc = curves.redCyan;
  const gm = curves.greenMagenta;
  const by = curves.blueYellow;
  const ot = curves.orangeTeal;
  const lm = curves.luma;

  const satMult = 1 + curves.masterSat / 100;

  for (let i = 0; i < len; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // Compute normalized luminance L in [0, 1]
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Smooth 3-way weights
    const wSh = (1 - luma) * (1 - luma);
    const wMid = 4 * luma * (1 - luma);
    const wHi = luma * luma;

    // Deltas for each pair
    const dRC = (rc.shadows * wSh + rc.midtones * wMid + rc.highlights * wHi) * 0.75;
    const dGM = (gm.shadows * wSh + gm.midtones * wMid + gm.highlights * wHi) * 0.75;
    const dBY = (by.shadows * wSh + by.midtones * wMid + by.highlights * wHi) * 0.75;
    const dOT = (ot.shadows * wSh + ot.midtones * wMid + ot.highlights * wHi) * 0.75;
    const dLM = (lm.shadows * wSh + lm.midtones * wMid + lm.highlights * wHi) * 0.75;

    // Apply Red-Cyan: Red adds dRC, Cyan adds Green/Blue (-dRC * 0.5)
    r += dRC;
    g -= dRC * 0.45;
    b -= dRC * 0.45;

    // Apply Green-Magenta: Green adds dGM, Red/Blue (-dGM * 0.5)
    g += dGM;
    r -= dGM * 0.45;
    b -= dGM * 0.45;

    // Apply Blue-Yellow: Blue adds dBY, Red/Green (-dBY * 0.5)
    b += dBY;
    r -= dBY * 0.45;
    g -= dBY * 0.45;

    // Apply Orange-Teal: Orange adds Red (+1.0) & Green (+0.4) & cuts Blue (-0.7)
    // Teal cuts Red (-0.8) and adds Green/Blue (+0.5)
    if (dOT !== 0) {
      if (dOT > 0) {
        r += dOT * 0.9;
        g += dOT * 0.4;
        b -= dOT * 0.6;
      } else {
        r += dOT * 0.8;
        g -= dOT * 0.35;
        b -= dOT * 0.65;
      }
    }

    // Apply Luminance
    if (dLM !== 0) {
      r += dLM;
      g += dLM;
      b += dLM;
    }

    // Apply Master Saturation if changed
    if (curves.masterSat !== 0) {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = gray + (r - gray) * satMult;
      g = gray + (g - gray) * satMult;
      b = gray + (b - gray) * satMult;
    }

    data[i] = Math.max(0, Math.min(255, Math.round(r)));
    data[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
    data[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
  }
}

/**
 * 14 Rich Color Grading Presets with CSS preview filters for thumbnail cards.
 */
export interface ColorGradePreset {
  id: string;
  name: string;
  previewFilter: string;
  curves: DiagonalCurvesState;
}

export const COLOR_GRADE_PRESETS: ColorGradePreset[] = [
  {
    id: 'neutral',
    name: 'Mặc định',
    previewFilter: 'none',
    curves: JSON.parse(JSON.stringify(DEFAULT_CURVES_STATE))
  },
  {
    id: 'teal_orange',
    name: 'Teal & Orange',
    previewFilter: 'contrast(125%) saturate(135%) sepia(15%) hue-rotate(-12deg)',
    curves: {
      redCyan: { shadows: -15, midtones: 5, highlights: 15 },
      greenMagenta: { shadows: -5, midtones: 0, highlights: -5 },
      blueYellow: { shadows: 20, midtones: -10, highlights: -25 },
      orangeTeal: { shadows: -35, midtones: 10, highlights: 40 },
      luma: { shadows: -8, midtones: 0, highlights: 8 },
      masterHue: 0,
      masterSat: 15
    }
  },
  {
    id: 'golden_hour',
    name: 'Hoàng hôn ấm',
    previewFilter: 'sepia(35%) saturate(150%) brightness(105%) contrast(110%)',
    curves: {
      redCyan: { shadows: 10, midtones: 25, highlights: 30 },
      greenMagenta: { shadows: -5, midtones: 0, highlights: -5 },
      blueYellow: { shadows: -15, midtones: -30, highlights: -35 },
      orangeTeal: { shadows: 15, midtones: 35, highlights: 45 },
      luma: { shadows: 0, midtones: 5, highlights: 12 },
      masterHue: 0,
      masterSat: 20
    }
  },
  {
    id: 'deep_azure',
    name: 'Bầu trời thẳm',
    previewFilter: 'contrast(125%) saturate(140%) hue-rotate(10deg)',
    curves: {
      redCyan: { shadows: -20, midtones: -10, highlights: 0 },
      greenMagenta: { shadows: 0, midtones: -5, highlights: 0 },
      blueYellow: { shadows: 35, midtones: 25, highlights: 15 },
      orangeTeal: { shadows: -30, midtones: -15, highlights: 0 },
      luma: { shadows: -15, midtones: -5, highlights: 5 },
      masterHue: 0,
      masterSat: 25
    }
  },
  {
    id: 'lush_forest',
    name: 'Xanh thiên nhiên',
    previewFilter: 'hue-rotate(30deg) saturate(145%) contrast(115%)',
    curves: {
      redCyan: { shadows: -15, midtones: -20, highlights: -10 },
      greenMagenta: { shadows: 25, midtones: 35, highlights: 20 },
      blueYellow: { shadows: -10, midtones: -15, highlights: -5 },
      orangeTeal: { shadows: -10, midtones: 0, highlights: 15 },
      luma: { shadows: -5, midtones: 5, highlights: 5 },
      masterHue: 0,
      masterSat: 20
    }
  },
  {
    id: 'vintage_pastel',
    name: 'Hoài niệm Pastel',
    previewFilter: 'saturate(70%) brightness(110%) contrast(90%) sepia(12%)',
    curves: {
      redCyan: { shadows: 8, midtones: 12, highlights: 5 },
      greenMagenta: { shadows: -5, midtones: 0, highlights: 5 },
      blueYellow: { shadows: -10, midtones: -15, highlights: -8 },
      orangeTeal: { shadows: 10, midtones: 15, highlights: 10 },
      luma: { shadows: 20, midtones: 10, highlights: -8 },
      masterHue: 0,
      masterSat: -25
    }
  },
  {
    id: 'tokyo_neon',
    name: 'Tokyo Neon',
    previewFilter: 'contrast(140%) saturate(170%) hue-rotate(295deg)',
    curves: {
      redCyan: { shadows: -30, midtones: 10, highlights: 25 },
      greenMagenta: { shadows: -25, midtones: -35, highlights: -20 },
      blueYellow: { shadows: 40, midtones: 30, highlights: 20 },
      orangeTeal: { shadows: -40, midtones: 20, highlights: 35 },
      luma: { shadows: -10, midtones: 0, highlights: 15 },
      masterHue: 0,
      masterSat: 35
    }
  },
  {
    id: 'kodak_warm',
    name: 'Kodak Cổ điển',
    previewFilter: 'sepia(28%) saturate(130%) contrast(115%) brightness(98%)',
    curves: {
      redCyan: { shadows: 15, midtones: 20, highlights: 15 },
      greenMagenta: { shadows: -8, midtones: -5, highlights: 0 },
      blueYellow: { shadows: -20, midtones: -25, highlights: -15 },
      orangeTeal: { shadows: 20, midtones: 25, highlights: 20 },
      luma: { shadows: -5, midtones: 0, highlights: 8 },
      masterHue: 0,
      masterSat: 15
    }
  },
  {
    id: 'arctic_cold',
    name: 'Băng giá Bắc Cực',
    previewFilter: 'hue-rotate(185deg) saturate(95%) contrast(110%) brightness(98%)',
    curves: {
      redCyan: { shadows: -30, midtones: -25, highlights: -10 },
      greenMagenta: { shadows: 5, midtones: 0, highlights: -5 },
      blueYellow: { shadows: 45, midtones: 35, highlights: 20 },
      orangeTeal: { shadows: -45, midtones: -30, highlights: -10 },
      luma: { shadows: -5, midtones: 2, highlights: 8 },
      masterHue: 0,
      masterSat: 5
    }
  },
  {
    id: 'ruby_warmth',
    name: 'Đỏ ngọc rực rỡ',
    previewFilter: 'saturate(160%) contrast(125%) hue-rotate(-15deg)',
    curves: {
      redCyan: { shadows: 35, midtones: 40, highlights: 35 },
      greenMagenta: { shadows: -15, midtones: -20, highlights: -10 },
      blueYellow: { shadows: 5, midtones: -10, highlights: -15 },
      orangeTeal: { shadows: 25, midtones: 30, highlights: 25 },
      luma: { shadows: -8, midtones: 5, highlights: 10 },
      masterHue: 0,
      masterSat: 25
    }
  },
  {
    id: 'sahara_sand',
    name: 'Sa mạc Sahara',
    previewFilter: 'sepia(45%) saturate(125%) brightness(106%) contrast(105%)',
    curves: {
      redCyan: { shadows: 20, midtones: 25, highlights: 20 },
      greenMagenta: { shadows: 5, midtones: 10, highlights: 5 },
      blueYellow: { shadows: -30, midtones: -40, highlights: -30 },
      orangeTeal: { shadows: 30, midtones: 35, highlights: 30 },
      luma: { shadows: 5, midtones: 8, highlights: 10 },
      masterHue: 0,
      masterSat: 10
    }
  },
  {
    id: 'deep_bw',
    name: 'Đen trắng điện ảnh',
    previewFilter: 'grayscale(100%) contrast(165%) brightness(95%)',
    curves: {
      redCyan: { shadows: 0, midtones: 0, highlights: 0 },
      greenMagenta: { shadows: 0, midtones: 0, highlights: 0 },
      blueYellow: { shadows: 0, midtones: 0, highlights: 0 },
      orangeTeal: { shadows: 0, midtones: 0, highlights: 0 },
      luma: { shadows: -25, midtones: 0, highlights: 25 },
      masterHue: 0,
      masterSat: -100
    }
  },
  {
    id: 'matte_fade',
    name: 'Phai màu Matte',
    previewFilter: 'contrast(85%) brightness(112%) saturate(85%)',
    curves: {
      redCyan: { shadows: 5, midtones: 5, highlights: 0 },
      greenMagenta: { shadows: 0, midtones: 0, highlights: 0 },
      blueYellow: { shadows: 5, midtones: -5, highlights: -5 },
      orangeTeal: { shadows: 5, midtones: 5, highlights: 5 },
      luma: { shadows: 30, midtones: 5, highlights: -15 },
      masterHue: 0,
      masterSat: -15
    }
  },
  {
    id: 'aqua_marine',
    name: 'Xanh ngọc biển',
    previewFilter: 'hue-rotate(150deg) saturate(140%) contrast(110%)',
    curves: {
      redCyan: { shadows: -35, midtones: -40, highlights: -25 },
      greenMagenta: { shadows: 15, midtones: 20, highlights: 15 },
      blueYellow: { shadows: 20, midtones: 15, highlights: 10 },
      orangeTeal: { shadows: -40, midtones: -35, highlights: -20 },
      luma: { shadows: -5, midtones: 0, highlights: 8 },
      masterHue: 0,
      masterSat: 20
    }
  }
];

// Compatibility alias for previous imports
export type HslAdjustments = DiagonalCurvesState;
export const DEFAULT_HSL_ADJUSTMENTS = DEFAULT_CURVES_STATE;
export const isHslActive = isCurvesActive;
export const buildHslLUT = () => ({ lutHue: new Float32Array(0), lutSat: new Float32Array(0), lutLight: new Float32Array(0) });
export const applyHslToImageData = (data: Uint8ClampedArray, lut: any) => {};
