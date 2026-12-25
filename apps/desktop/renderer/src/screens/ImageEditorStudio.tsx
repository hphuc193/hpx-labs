import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Crop,
  Type,
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Download,
  FolderOpen,
  Save,
  Trash2,
  Eye,
  EyeOff,
  Move,
  Square,
  Circle,
  ArrowUpRight,
  Paintbrush,
  Eraser,
  Copy,
  Plus,
  Check,
  SplitSquareVertical,
  Image as ImageIcon,
  Grid,
  Scaling,
  RefreshCw,
  Scissors,
  ExternalLink,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ShieldCheck,
  PanelRightClose,
  PanelRightOpen,
  ImagePlus,
  ArrowUp,
  ArrowDown,
  Bold,
  Italic,
  X,
  CopyPlus,
  Minus,
  Wand2,
  Sparkles
} from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { useNavIntent } from '../contexts/AppStateContext';
import { Button } from '../components/ui/Button';
import { Logo } from '../components/Logo';
import {
  calculateZoomAtCursor,
  fitToViewport,
  Point,
  Rect
} from '../utils/canvasNavigation';
import { HistoryManager } from '../utils/historyManager';
import {
  DiagonalCurvesState,
  DEFAULT_CURVES_STATE,
  isCurvesActive,
  applyDiagonalCurvesToImageData
} from '../utils/hslGrading';
import { HslAdjustmentGraph } from '../components/HslAdjustmentGraph';
import sampleCityImg from '../assets/sample-city.jpg';

export interface ImageLayer {
  id: string;
  name: string;
  type: 'raster' | 'watermark' | 'text' | 'shape' | 'image';
  visible: boolean;
  locked: boolean;
  opacity: number;
}

export interface Adjustments {
  brightness: number;    // 30 - 200, default 100
  contrast: number;      // 30 - 200, default 100
  exposure: number;      // -100 - 100, default 0
  highlights: number;    // -100 - 100, default 0
  shadows: number;       // -100 - 100, default 0
  saturation: number;    // 0 - 200, default 100
  vibrance: number;      // -100 - 100, default 0
  temperature: number;   // -100 - 100, default 0 (warm/cool)
  tint: number;          // -100 - 100, default 0 (green/magenta)
  sharpness: number;     // 0 - 100, default 0
  hueRotate: number;     // -180 - 180, default 0
  blur: number;          // 0 - 20, default 0
  grayscale: number;     // 0 - 100, default 0
  sepia: number;         // 0 - 100, default 0
  invert: number;        // 0 - 100, default 0
  vignette: number;      // 0 - 100, default 0
}

export const DEFAULT_ADJUSTMENTS: Adjustments = {
  brightness: 100,
  contrast: 100,
  exposure: 0,
  highlights: 0,
  shadows: 0,
  saturation: 100,
  vibrance: 0,
  temperature: 0,
  tint: 0,
  sharpness: 0,
  hueRotate: 0,
  blur: 0,
  grayscale: 0,
  sepia: 0,
  invert: 0,
  vignette: 0
};

export interface CanvasElement {
  id: string;
  type: 'pen' | 'arrow' | 'line' | 'rect' | 'circle' | 'text' | 'image';
  x: number;
  y: number;
  w: number;
  h: number;
  x2?: number;
  y2?: number;
  points?: Point[];
  color: string;
  size: number;
  opacity: number;
  fill?: boolean;
  rotation?: number;
  // Text specifics
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  isItalic?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  hasShadow?: boolean;
  hasOutline?: boolean;
  outlineColor?: string;
  hasBackground?: boolean;
  backgroundColor?: string;
  // Image specifics
  imageElement?: HTMLImageElement;
  imageSrc?: string;
  name?: string;
  adjustments?: Adjustments;
  curvesAdjustments?: DiagonalCurvesState;
}

export const STYLE_FILTERS = [
  { id: 'none', label: 'Tự nhiên', filter: 'none', adjustments: { brightness: 100, contrast: 100, saturation: 100, vibrance: 0, temperature: 0, tint: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0, vignette: 0 } },
  { id: 'cinematic', label: 'Điện ảnh', filter: 'contrast(120%) saturate(125%) brightness(95%) sepia(15%)', adjustments: { brightness: 95, contrast: 125, saturation: 110, vibrance: 15, temperature: 5, tint: -5, blur: 0, grayscale: 0, sepia: 15, invert: 0, vignette: 20 } },
  { id: 'warm', label: 'Ấm áp', filter: 'sepia(35%) saturate(140%) brightness(105%)', adjustments: { brightness: 105, contrast: 105, saturation: 120, vibrance: 15, temperature: 30, tint: 5, blur: 0, grayscale: 0, sepia: 20, invert: 0, vignette: 0 } },
  { id: 'cool', label: 'Lạnh dịu', filter: 'hue-rotate(185deg) saturate(90%) brightness(100%)', adjustments: { brightness: 100, contrast: 105, saturation: 90, vibrance: -5, temperature: -30, tint: -5, blur: 0, grayscale: 0, sepia: 0, invert: 0, vignette: 0 } },
  { id: 'vintage', label: 'Cổ điển', filter: 'sepia(50%) contrast(90%) brightness(95%)', adjustments: { brightness: 95, contrast: 90, saturation: 80, vibrance: -10, temperature: 15, tint: 10, blur: 0, grayscale: 0, sepia: 45, invert: 0, vignette: 30 } },
  { id: 'bw_contrast', label: 'Đen trắng', filter: 'grayscale(100%) contrast(150%)', adjustments: { brightness: 100, contrast: 145, saturation: 0, vibrance: 0, temperature: 0, tint: 0, blur: 0, grayscale: 100, sepia: 0, invert: 0, vignette: 15 } },
  { id: 'vivid', label: 'Rực rỡ', filter: 'saturate(180%) contrast(115%)', adjustments: { brightness: 102, contrast: 115, saturation: 150, vibrance: 30, temperature: 5, tint: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0, vignette: 0 } },
  { id: 'noir', label: 'Phim Noir', filter: 'grayscale(100%) contrast(180%) brightness(85%)', adjustments: { brightness: 85, contrast: 175, saturation: 0, vibrance: 0, temperature: 0, tint: 0, blur: 0, grayscale: 100, sepia: 0, invert: 0, vignette: 40 } },
  { id: 'cyberpunk', label: 'Cyberpunk', filter: 'contrast(130%) saturate(160%) hue-rotate(300deg)', adjustments: { brightness: 100, contrast: 135, saturation: 140, vibrance: 25, temperature: -15, tint: 25, blur: 0, grayscale: 0, sepia: 0, invert: 0, vignette: 25 } },
  { id: 'golden_sunset', label: 'Hoàng hôn', filter: 'sepia(30%) saturate(150%) brightness(105%) contrast(110%)', adjustments: { brightness: 105, contrast: 110, saturation: 135, vibrance: 20, temperature: 35, tint: 10, blur: 0, grayscale: 0, sepia: 25, invert: 0, vignette: 15 } },
  { id: 'pastel', label: 'Pastel dịu', filter: 'brightness(110%) saturate(75%) contrast(90%)', adjustments: { brightness: 110, contrast: 90, saturation: 75, vibrance: -15, temperature: 5, tint: 5, blur: 0, grayscale: 0, sepia: 5, invert: 0, vignette: 0 } },
  { id: 'hdr', label: 'HDR Sống động', filter: 'contrast(135%) saturate(140%) brightness(102%)', adjustments: { brightness: 102, contrast: 135, saturation: 130, vibrance: 20, temperature: 0, tint: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0, vignette: 10 } },
  { id: 'matte_fade', label: 'Phai màu', filter: 'contrast(85%) brightness(115%) saturate(80%)', adjustments: { brightness: 112, contrast: 85, saturation: 85, vibrance: -10, temperature: 5, tint: 0, blur: 0, grayscale: 0, sepia: 10, invert: 0, vignette: 0 } },
  { id: 'emerald', label: 'Ngọc lục bảo', filter: 'hue-rotate(60deg) saturate(135%)', adjustments: { brightness: 100, contrast: 110, saturation: 125, vibrance: 15, temperature: -10, tint: -25, blur: 0, grayscale: 0, sepia: 0, invert: 0, vignette: 10 } },
  { id: 'tropical', label: 'Nhiệt đới', filter: 'sepia(20%) saturate(155%) brightness(106%) contrast(110%)', adjustments: { brightness: 106, contrast: 112, saturation: 140, vibrance: 25, temperature: 20, tint: -5, blur: 0, grayscale: 0, sepia: 10, invert: 0, vignette: 0 } }
];

export const ImageEditorStudio: React.FC = () => {
  const { t } = useI18n();

  // Canvas Refs & Viewport
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const addPhotoInputRef = useRef<HTMLInputElement | null>(null);

  // Source Image & Canvas State (Starts completely empty)
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [imageFileName, setImageFileName] = useState<string>('');
  const [origDimensions, setOrigDimensions] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  // Pan & Zoom
  const [zoom, setZoom] = useState<number>(1.0);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const panStart = useRef<Point>({ x: 0, y: 0 });
  const [isSpacePressed, setIsSpacePressed] = useState<boolean>(false);

  // Popout / Full Workspace state
  const [isPopoutWorkspace, setIsPopoutWorkspace] = useState<boolean>(false);

  // Toggle Right Inspector Panel
  const [showInspector, setShowInspector] = useState<boolean>(true);

  // Interactive Tools
  type StudioTool = 'select' | 'crop' | 'brush' | 'eraser' | 'text' | 'shape' | 'eyedropper' | 'hand' | 'inpaint';
  const [activeTool, setActiveTool] = useState<StudioTool>('select');

  // Inpainting & AI Object Removal states
  const inpaintMaskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inpaintBrushSize, setInpaintBrushSize] = useState<number>(24);
  const [inpaintMode, setInpaintMode] = useState<'paint' | 'erase'>('paint');
  const [inpaintDilate, setInpaintDilate] = useState<number>(4);
  const [inpaintAlgo, setInpaintAlgo] = useState<'telea' | 'ns' | 'hybrid'>('telea');
  const [maskHasContent, setMaskHasContent] = useState<boolean>(false);
  const [isPaintingMask, setIsPaintingMask] = useState<boolean>(false);
  const [isApplyingInpaint, setIsApplyingInpaint] = useState<boolean>(false);
  const [isHoveringCanvas, setIsHoveringCanvas] = useState<boolean>(false);
  const lastMaskPoint = useRef<Point | null>(null);

  // AI Prompt & Generative Edit states
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [aiEditMode, setAiEditMode] = useState<string>('auto_enhance');
  const [aiApplyToMaskOnly, setAiApplyToMaskOnly] = useState<boolean>(false);
  const [isApplyingAiEdit, setIsApplyingAiEdit] = useState<boolean>(false);

  // Brush / Shape parameters
  const [brushColor, setBrushColor] = useState<string>('#FFFFFF');
  const [brushSize, setBrushSize] = useState<number>(5);
  const [brushOpacity, setBrushOpacity] = useState<number>(100);
  const [drawShape, setDrawShape] = useState<'pen' | 'line' | 'arrow' | 'rect' | 'circle'>('rect');
  const [drawFill, setDrawFill] = useState<boolean>(false);

  // Multi-Element Selection, Vector Shapes, and Image Layers
  const [elements, setElements] = useState<CanvasElement[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [clipboardElements, setClipboardElements] = useState<CanvasElement[]>([]);

  // Element moving & resizing
  const [isBatchMoving, setIsBatchMoving] = useState<boolean>(false);
  const [batchDragStart, setBatchDragStart] = useState<Point | null>(null);
  const [isResizingElement, setIsResizingElement] = useState<boolean>(false);
  const [resizeElementHandle, setResizeElementHandle] = useState<string | null>(null);
  const elementResizeStart = useRef<{ mouse: Point; box: Rect }>({ mouse: { x: 0, y: 0 }, box: { x: 0, y: 0, w: 0, h: 0 } });

  // Base Image Adjustments & Curves
  const [adjustments, setAdjustments] = useState<Adjustments>(DEFAULT_ADJUSTMENTS);
  const [activePreset, setActivePreset] = useState<string>('none');
  const [isHoldingOriginal, setIsHoldingOriginal] = useState<boolean>(false);
  const [showBeforeAfterToggle, setShowBeforeAfterToggle] = useState<boolean>(false);
  const [curvesAdjustments, setCurvesAdjustments] = useState<DiagonalCurvesState>(DEFAULT_CURVES_STATE);

  // Layers State
  const [layers, setLayers] = useState<ImageLayer[]>([
    { id: 'raster-base', name: 'Nền ảnh gốc (Base)', type: 'raster', visible: true, locked: false, opacity: 100 },
    { id: 'annotations-layer', name: 'Đồ họa & Lớp ghép', type: 'shape', visible: true, locked: false, opacity: 100 },
    { id: 'watermark-layer', name: 'Chữ ký & Bản quyền', type: 'watermark', visible: true, locked: false, opacity: 100 }
  ]);
  const [selectedLayerId, setSelectedLayerId] = useState<string>('annotations-layer');

  // Crop State (8 Handles: 4 Corners + 4 Edge Midpoints)
  const [cropBox, setCropBox] = useState<Rect | null>(null);
  const [cropAspect, setCropAspect] = useState<'free' | '1:1' | '4:3' | '16:9' | '9:16' | '3:2'>('free');
  const [cropHandle, setCropHandle] = useState<string | null>(null);
  const [cropHoverHandle, setCropHoverHandle] = useState<string | null>(null);
  const [isDraggingCrop, setIsDraggingCrop] = useState<boolean>(false);
  const cropDragStart = useRef<{ mouse: Point; box: Rect }>({ mouse: { x: 0, y: 0 }, box: { x: 0, y: 0, w: 0, h: 0 } });

  const getCropHandleAtPoint = (pt: Point, box: Rect, currentZoom: number): string | null => {
    const hs = Math.max(8, 14 / Math.max(0.1, currentZoom));
    // 4 Corners: nw, ne, se, sw
    if (Math.abs(pt.x - box.x) <= hs && Math.abs(pt.y - box.y) <= hs) return 'nw';
    if (Math.abs(pt.x - (box.x + box.w)) <= hs && Math.abs(pt.y - box.y) <= hs) return 'ne';
    if (Math.abs(pt.x - (box.x + box.w)) <= hs && Math.abs(pt.y - (box.y + box.h)) <= hs) return 'se';
    if (Math.abs(pt.x - box.x) <= hs && Math.abs(pt.y - (box.y + box.h)) <= hs) return 'sw';
    // 4 Edge Midpoints: n, s, w, e
    if (Math.abs(pt.x - (box.x + box.w / 2)) <= hs && Math.abs(pt.y - box.y) <= hs) return 'n';
    if (Math.abs(pt.x - (box.x + box.w / 2)) <= hs && Math.abs(pt.y - (box.y + box.h)) <= hs) return 's';
    if (Math.abs(pt.x - box.x) <= hs && Math.abs(pt.y - (box.y + box.h / 2)) <= hs) return 'w';
    if (Math.abs(pt.x - (box.x + box.w)) <= hs && Math.abs(pt.y - (box.y + box.h / 2)) <= hs) return 'e';
    // Inside box body
    if (pt.x > box.x && pt.x < box.x + box.w && pt.y > box.y && pt.y < box.y + box.h) return 'move';
    return null;
  };

  const getCropCursorClass = (handle: string | null): string => {
    switch (handle) {
      case 'n':
      case 's':
        return 'cursor-ns-resize';
      case 'w':
      case 'e':
        return 'cursor-ew-resize';
      case 'nw':
      case 'se':
        return 'cursor-nwse-resize';
      case 'ne':
      case 'sw':
        return 'cursor-nesw-resize';
      case 'move':
        return 'cursor-move';
      default:
        return 'cursor-crosshair';
    }
  };

  // Overarching Project Watermark
  const [watermark, setWatermark] = useState({
    enabled: false,
    text: 'Bản quyền © 2026 HPX Labs',
    fontSize: 32,
    opacity: 35,
    color: '#FFFFFF',
    isTiled: false
  });

  // Color Inspector / Eyedropper State
  const [sampledColor, setSampledColor] = useState<{ hex: string; rgb: string; hsl: string; x: number; y: number } | null>(null);
  const [extractedPalette, setExtractedPalette] = useState<string[]>(['#FFFFFF', '#000000', '#EF4444', '#F97316', '#EAB308', '#22C55E', '#06B6D4', '#3B82F6']);
  const [cursorPos, setCursorPos] = useState<Point>({ x: 0, y: 0 });
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Resize Dimensions Modal State
  const [showResizeModal, setShowResizeModal] = useState<boolean>(false);
  const [resizeTargetW, setResizeTargetW] = useState<number>(0);
  const [resizeTargetH, setResizeTargetH] = useState<number>(0);
  const [lockAspect, setLockAspect] = useState<boolean>(true);

  // New Blank Canvas Modal State
  const [showNewCanvasModal, setShowNewCanvasModal] = useState<boolean>(false);
  const [newCanvasW, setNewCanvasW] = useState<number>(1920);
  const [newCanvasH, setNewCanvasH] = useState<number>(1080);
  const [newCanvasBg, setNewCanvasBg] = useState<'transparent' | 'white' | 'dark'>('white');

  // History & Undo/Redo
  const historyMgr = useRef<HistoryManager<any>>(new HistoryManager({
    adjustments: DEFAULT_ADJUSTMENTS,
    curvesAdjustments: DEFAULT_CURVES_STATE,
    elements: [],
    watermark: watermark,
    cropBox: null,
    origDimensions: { w: 0, h: 0 }
  }));
  const [canUndo, setCanUndo] = useState<boolean>(false);
  const [canRedo, setCanRedo] = useState<boolean>(false);
  const [historyList, setHistoryList] = useState<string[]>(['Khởi tạo Studio']);

  // Export Dialog State
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [exportQuality, setExportQuality] = useState<number>(92);
  const [exportScale, setExportScale] = useState<number>(100);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');

  // Right Inspector Active Tab
  type RightTab = 'adjust' | 'hsl' | 'text' | 'layers' | 'palette' | 'history' | 'ai';
  const [activeRightTab, setActiveRightTab] = useState<RightTab>('adjust');

  // Inspector Resizing State (default width: 330px, min: 260px, max: 480px)
  const [inspectorWidth, setInspectorWidth] = useState<number>(() => {
    const saved = localStorage.getItem('hpt_inspector_w');
    return saved ? Number(saved) : 330;
  });
  const [isResizingInspector, setIsResizingInspector] = useState<boolean>(false);
  const resizeStartInspectorX = useRef<number>(0);
  const startInspectorWidth = useRef<number>(330);

  // Drawing state
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [currentStroke, setCurrentStroke] = useState<Point[]>([]);
  const [shapeStart, setShapeStart] = useState<Point | null>(null);
  const [shapeCurrent, setShapeCurrent] = useState<Point | null>(null);

  // Rubberband rectangle selection
  const [isRubberbanding, setIsRubberbanding] = useState<boolean>(false);
  const [rubberbandStart, setRubberbandStart] = useState<Point | null>(null);
  const [rubberbandRect, setRubberbandRect] = useState<Rect | null>(null);

  // Identify currently selected image element (if any)
  const selectedImageElement = elements.find(
    (el) => selectedIds.includes(el.id) && el.type === 'image'
  );

  // Identify currently selected text element (if any)
  const selectedTextEl = elements.find(
    (el) => selectedIds.includes(el.id) && el.type === 'text'
  );

  // Active adjustments & curves (binds to selected image element if selected, or base image)
  const activeTargetAdjustments = selectedImageElement?.adjustments || adjustments;
  const activeTargetCurves = selectedImageElement?.curvesAdjustments || curvesAdjustments;

  const updateActiveAdjustments = (updater: (prev: Adjustments) => Adjustments) => {
    if (selectedImageElement) {
      const updated = updater(selectedImageElement.adjustments || DEFAULT_ADJUSTMENTS);
      setElements((prev) =>
        prev.map((el) => (el.id === selectedImageElement.id ? { ...el, adjustments: updated } : el))
      );
    } else {
      setAdjustments(updater);
    }
  };

  const updateActiveCurves = (newCurves: DiagonalCurvesState) => {
    if (selectedImageElement) {
      setElements((prev) =>
        prev.map((el) => (el.id === selectedImageElement.id ? { ...el, curvesAdjustments: newCurves } : el))
      );
    } else {
      setCurvesAdjustments(newCurves);
    }
  };

  // Coordinates Conversion
  const getCanvasCoords = (e: React.MouseEvent<HTMLDivElement> | MouseEvent): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    return { x, y };
  };

  const getElementBox = useCallback((el: CanvasElement): Rect => {
    if (el.type === 'image') {
      return { x: el.x, y: el.y, w: el.w, h: el.h };
    }
    if (el.type === 'pen') {
      if (!el.points || el.points.length === 0) {
        return { x: el.x || 0, y: el.y || 0, w: el.w || 20, h: el.h || 20 };
      }
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of el.points) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const pad = Math.max(el.size, 10);
      return {
        x: minX - pad / 2,
        y: minY - pad / 2,
        w: Math.max(16, maxX - minX + pad),
        h: Math.max(16, maxY - minY + pad)
      };
    }
    if (el.type === 'line' || el.type === 'arrow') {
      const x1 = el.x;
      const y1 = el.y;
      const x2 = el.x2 !== undefined ? el.x2 : el.x;
      const y2 = el.y2 !== undefined ? el.y2 : el.y;
      const minX = Math.min(x1, x2);
      const minY = Math.min(y1, y2);
      const pad = Math.max(el.size * 2, 14);
      return {
        x: minX - pad / 2,
        y: minY - pad / 2,
        w: Math.max(16, Math.abs(x2 - x1) + pad),
        h: Math.max(16, Math.abs(y2 - y1) + pad)
      };
    }
    if (el.type === 'text') {
      const fontSize = el.fontSize || 32;
      const textLen = el.text ? el.text.length : 5;
      const estimatedW = el.w || Math.max(80, textLen * fontSize * 0.6 + 20);
      const estimatedH = el.h || Math.max(36, fontSize * 1.3);
      return {
        x: el.x - 4,
        y: el.y - fontSize,
        w: estimatedW,
        h: estimatedH
      };
    }
    return {
      x: el.x,
      y: el.y,
      w: Math.max(16, el.w),
      h: Math.max(16, el.h)
    };
  }, []);

  const hitTestElement = useCallback(
    (pt: Point, el: CanvasElement): boolean => {
      const box = getElementBox(el);
      return pt.x >= box.x && pt.x <= box.x + box.w && pt.y >= box.y && pt.y <= box.y + box.h;
    },
    [getElementBox]
  );

  // Subscribe to history
  useEffect(() => {
    return historyMgr.current.subscribe((u, r) => {
      setCanUndo(u);
      setCanRedo(r);
    });
  }, []);

  const pushUndo = useCallback((actionName?: string) => {
    historyMgr.current.pushState({
      adjustments,
      curvesAdjustments,
      elements,
      watermark,
      cropBox,
      origDimensions,
      sourceImageSrc: sourceImage?.src
    }, actionName);
    if (actionName) {
      setHistoryList((prev) => [...prev.slice(-25), actionName]);
    }
  }, [adjustments, curvesAdjustments, elements, watermark, cropBox, origDimensions, sourceImage]);

  const handleUndo = () => {
    const prev = historyMgr.current.undo();
    if (prev) {
      if (prev.sourceImageSrc && sourceImage?.src !== prev.sourceImageSrc) {
        const revertImg = new Image();
        revertImg.onload = () => setSourceImage(revertImg);
        revertImg.src = prev.sourceImageSrc;
      }
      setAdjustments(prev.adjustments);
      if (prev.curvesAdjustments) setCurvesAdjustments(prev.curvesAdjustments);
      setElements(prev.elements || []);
      setWatermark(prev.watermark);
      setCropBox(prev.cropBox);
      setOrigDimensions(prev.origDimensions);
      setSelectedIds([]);
    }
  };

  const handleRedo = () => {
    const next = historyMgr.current.redo();
    if (next) {
      if (next.sourceImageSrc && sourceImage?.src !== next.sourceImageSrc) {
        const forwardImg = new Image();
        forwardImg.onload = () => setSourceImage(forwardImg);
        forwardImg.src = next.sourceImageSrc;
      }
      setAdjustments(next.adjustments);
      if (next.curvesAdjustments) setCurvesAdjustments(next.curvesAdjustments);
      setElements(next.elements || []);
      setWatermark(next.watermark);
      setCropBox(next.cropBox);
      setOrigDimensions(next.origDimensions);
      setSelectedIds([]);
    }
  };

  // Fit image fully into the visible workspace without cutting off edges
  const fitImageToWorkspace = useCallback((imgW: number, imgH: number) => {
    if (!canvasContainerRef.current || imgW <= 0 || imgH <= 0) return;
    const rect = canvasContainerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const padding = 36;
    const availW = Math.max(50, rect.width - padding * 2);
    const availH = Math.max(50, rect.height - padding * 2);

    const scaleX = availW / imgW;
    const scaleY = availH / imgH;
    const fitZoom = Math.min(scaleX, scaleY, 1.0);

    const panX = Math.round((rect.width - imgW * fitZoom) / 2);
    const panY = Math.round((rect.height - imgH * fitZoom) / 2);

    setZoom(Math.max(0.05, Math.round(fitZoom * 100) / 100));
    setPan({ x: panX, y: panY });
  }, []);

  // Synchronize Inpaint Mask Canvas Dimensions
  useEffect(() => {
    const mCanvas = inpaintMaskCanvasRef.current;
    if (mCanvas && origDimensions.w > 0 && origDimensions.h > 0) {
      if (mCanvas.width !== origDimensions.w || mCanvas.height !== origDimensions.h) {
        mCanvas.width = origDimensions.w;
        mCanvas.height = origDimensions.h;
      }
    }
  }, [origDimensions]);

  const paintMaskStroke = useCallback((pt: Point, isStart: boolean) => {
    const mCanvas = inpaintMaskCanvasRef.current;
    if (!mCanvas) return;
    const mCtx = mCanvas.getContext('2d');
    if (!mCtx) return;

    mCtx.save();
    if (inpaintMode === 'erase') {
      mCtx.globalCompositeOperation = 'destination-out';
    } else {
      mCtx.globalCompositeOperation = 'source-over';
      mCtx.fillStyle = 'rgba(168, 85, 247, 0.7)';
      mCtx.strokeStyle = 'rgba(168, 85, 247, 0.7)';
    }
    mCtx.lineWidth = inpaintBrushSize;
    mCtx.lineCap = 'round';
    mCtx.lineJoin = 'round';

    if (isStart || !lastMaskPoint.current) {
      mCtx.beginPath();
      mCtx.arc(pt.x, pt.y, inpaintBrushSize / 2, 0, Math.PI * 2);
      mCtx.fill();
    } else {
      mCtx.beginPath();
      mCtx.moveTo(lastMaskPoint.current.x, lastMaskPoint.current.y);
      mCtx.lineTo(pt.x, pt.y);
      mCtx.stroke();
    }
    mCtx.restore();
    lastMaskPoint.current = pt;
    setMaskHasContent(true);
  }, [inpaintMode, inpaintBrushSize]);

  const handleClearMask = useCallback(() => {
    const mCanvas = inpaintMaskCanvasRef.current;
    if (!mCanvas) return;
    const mCtx = mCanvas.getContext('2d');
    if (!mCtx) return;
    mCtx.clearRect(0, 0, mCanvas.width, mCanvas.height);
    setMaskHasContent(false);
  }, []);

  const handleExecuteInpaint = useCallback(async () => {
    if (!sourceImage || !canvasRef.current || !inpaintMaskCanvasRef.current) return;
    if (!maskHasContent) {
      alert('Vui lòng quét chọn vùng vật thể bạn muốn xóa trên ảnh trước.');
      return;
    }

    setIsApplyingInpaint(true);
    try {
      const mainCanvas = canvasRef.current;
      const maskCanvas = inpaintMaskCanvasRef.current;

      const imgDataUrl = mainCanvas.toDataURL('image/png');

      const binCanvas = document.createElement('canvas');
      binCanvas.width = origDimensions.w;
      binCanvas.height = origDimensions.h;
      const bCtx = binCanvas.getContext('2d');
      if (!bCtx) return;
      bCtx.fillStyle = '#000000';
      bCtx.fillRect(0, 0, binCanvas.width, binCanvas.height);
      bCtx.drawImage(maskCanvas, 0, 0, binCanvas.width, binCanvas.height);

      const maskPixels = bCtx.getImageData(0, 0, binCanvas.width, binCanvas.height);
      const d = maskPixels.data;
      let whiteCount = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 10 && (d[i] > 10 || d[i + 1] > 10 || d[i + 2] > 10)) {
          d[i] = 255;
          d[i + 1] = 255;
          d[i + 2] = 255;
          d[i + 3] = 255;
          whiteCount++;
        } else {
          d[i] = 0;
          d[i + 1] = 0;
          d[i + 2] = 0;
          d[i + 3] = 255;
        }
      }
      bCtx.putImageData(maskPixels, 0, 0);

      if (whiteCount === 0) {
        alert('Không tìm thấy vùng chọn nào trên ảnh. Vui lòng quét chọn vùng cần xóa.');
        return;
      }
      const maskDataUrl = binCanvas.toDataURL('image/png');

      const res = await (window as any).api.executeTask({
        action: 'image:ai_inpaint',
        params: {
          image_data: imgDataUrl,
          mask_data: maskDataUrl,
          algorithm: inpaintAlgo,
          radius: 5,
          dilate_pixels: inpaintDilate
        }
      });

      if (res.success && res.data?.data_url) {
        const newImg = new Image();
        newImg.onload = () => {
          setSourceImage(newImg);
          setOrigDimensions({ w: newImg.naturalWidth, h: newImg.naturalHeight });
          setAdjustments(DEFAULT_ADJUSTMENTS);
          setCurvesAdjustments(DEFAULT_CURVES_STATE);
          handleClearMask();
          pushUndo('Xóa vật thể AI');
        };
        newImg.src = res.data.data_url;
      } else {
        alert(`Lỗi xóa vật thể AI: ${res.error || 'Không thể xử lý'}`);
      }
    } catch (err: any) {
      alert(`Lỗi khi gọi AI Inpainting: ${err.message || 'Lỗi không xác định'}`);
    } finally {
      setIsApplyingInpaint(false);
    }
  }, [sourceImage, origDimensions, maskHasContent, inpaintAlgo, inpaintDilate, handleClearMask, pushUndo]);

  const handleExecuteAiEdit = useCallback(async (customMode?: string) => {
    if (!sourceImage || !canvasRef.current) return;
    const targetMode = customMode || aiEditMode;

    setIsApplyingAiEdit(true);
    try {
      const mainCanvas = canvasRef.current;
      const imgDataUrl = mainCanvas.toDataURL('image/png');

      let maskDataUrl: string | undefined = undefined;
      if (aiApplyToMaskOnly && maskHasContent && inpaintMaskCanvasRef.current) {
        const maskCanvas = inpaintMaskCanvasRef.current;
        const binCanvas = document.createElement('canvas');
        binCanvas.width = origDimensions.w;
        binCanvas.height = origDimensions.h;
        const bCtx = binCanvas.getContext('2d');
        if (bCtx) {
          bCtx.fillStyle = '#000000';
          bCtx.fillRect(0, 0, binCanvas.width, binCanvas.height);
          bCtx.drawImage(maskCanvas, 0, 0, binCanvas.width, binCanvas.height);
          const maskPixels = bCtx.getImageData(0, 0, binCanvas.width, binCanvas.height);
          const d = maskPixels.data;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] > 10 && (d[i] > 10 || d[i + 1] > 10 || d[i + 2] > 10)) {
              d[i] = 255;
              d[i + 1] = 255;
              d[i + 2] = 255;
              d[i + 3] = 255;
            } else {
              d[i] = 0;
              d[i + 1] = 0;
              d[i + 2] = 0;
              d[i + 3] = 255;
            }
          }
          bCtx.putImageData(maskPixels, 0, 0);
          maskDataUrl = binCanvas.toDataURL('image/png');
        }
      }

      const res = await (window as any).api.executeTask({
        action: 'image:ai_edit',
        params: {
          image_data: imgDataUrl,
          mode: targetMode,
          prompt: aiPrompt,
          mask_data: maskDataUrl
        }
      });

      if (res.success && res.data?.data_url) {
        const newImg = new Image();
        newImg.onload = () => {
          setSourceImage(newImg);
          setOrigDimensions({ w: newImg.naturalWidth, h: newImg.naturalHeight });
          setAdjustments(DEFAULT_ADJUSTMENTS);
          setCurvesAdjustments(DEFAULT_CURVES_STATE);
          if (maskDataUrl) handleClearMask();
          pushUndo(`Chỉnh sửa AI: ${targetMode}`);
        };
        newImg.src = res.data.data_url;
      } else {
        alert(`Lỗi chỉnh sửa AI: ${res.error || 'Không thể xử lý'}`);
      }
    } catch (err: any) {
      alert(`Lỗi khi gọi AI Edit: ${err.message || 'Lỗi không xác định'}`);
    } finally {
      setIsApplyingAiEdit(false);
    }
  }, [sourceImage, origDimensions, aiEditMode, aiPrompt, aiApplyToMaskOnly, maskHasContent, handleClearMask, pushUndo]);

  // Mouse Wheel Zoom & Pan Listener
  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const rect = container.getBoundingClientRect();
        const zoomDelta = e.deltaY < 0 ? 0.15 : -0.15;
        const result = calculateZoomAtCursor(e.clientX, e.clientY, rect, pan, zoom, zoomDelta);
        setZoom(result.zoom);
        setPan(result.pan);
      } else {
        setPan((prev) => ({
          x: prev.x - (e.shiftKey ? e.deltaY : e.deltaX),
          y: prev.y - (e.shiftKey ? 0 : e.deltaY)
        }));
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [pan, zoom]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if (e.code === 'Space' && !e.repeat) {
        setIsSpacePressed(true);
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleBatchCopy();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        handleBatchCut();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleBatchDuplicate();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        // Leave the event alone when nothing was copied here, so the paste listener can take a screenshot
        if (clipboardElements.length > 0) {
          e.preventDefault();
          handleBatchPaste();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileActions.current.open(e.shiftKey);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setShowNewCanvasModal(true);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        fileActions.current.save();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleBatchDelete();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setSelectedIds([]);
        if (activeTool === 'crop' || activeTool === 'inpaint') setActiveTool('select');
      } else if (e.key === '1' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        setZoom(1);
      } else if (e.key === '0') {
        e.preventDefault();
        if (origDimensions.w > 0) fitImageToWorkspace(origDimensions.w, origDimensions.h);
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'v') setActiveTool('select');
        else if (k === 'c') setActiveTool('crop');
        else if (k === 'm') { setActiveTool('inpaint'); setActiveRightTab('ai'); }
        else if (k === 'b') setActiveTool('brush');
        else if (k === 'e') setActiveTool('eraser');
        else if (k === 't') { setActiveTool('text'); setActiveRightTab('text'); }
        else if (k === 'u') setActiveTool('shape');
        else if (k === 'i') setActiveTool('eyedropper');
        else if (k === 'h') setActiveTool('hand');
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [selectedIds, clipboardElements, elements, origDimensions, canUndo, canRedo, activeTool]);

  const fileActions = useRef<{ open: (asLayer: boolean) => void; save: () => void }>({ open: () => {}, save: () => {} });

  // Global Paste for OS Clipboard Images (Screenshots)
  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (!blob) continue;
          const reader = new FileReader();
          reader.onload = (re) => {
            const img = new Image();
            img.src = re.target?.result as string;
            img.onload = () => {
              if (!sourceImage) {
                loadNewImage(img, `pasted_${Date.now()}.png`);
              } else {
                // Add as new image layer
                const canvasW = origDimensions.w || 800;
                const canvasH = origDimensions.h || 600;
                const scale = Math.min(1, (canvasW * 0.4) / img.naturalWidth);
                const w = Math.round(img.naturalWidth * scale);
                const h = Math.round(img.naturalHeight * scale);

                const newLayer: CanvasElement = {
                  id: `img_${Date.now()}`,
                  type: 'image',
                  name: `Ảnh dán ${elements.length + 1}`,
                  imageElement: img,
                  imageSrc: img.src,
                  x: Math.round((canvasW - w) / 2),
                  y: Math.round((canvasH - h) / 2),
                  w,
                  h,
                  color: '#ffffff',
                  size: 1,
                  opacity: 100,
                  adjustments: DEFAULT_ADJUSTMENTS,
                  curvesAdjustments: DEFAULT_CURVES_STATE
                };
                setElements((prev) => [...prev, newLayer]);
                setSelectedIds([newLayer.id]);
                setActiveRightTab('adjust');
                setStatusMessage('Đã dán ảnh từ Clipboard làm lớp mới');
                pushUndo('Dán ảnh từ Clipboard');
              }
            };
          };
          reader.readAsDataURL(blob);
          break;
        }
      }
    };

    window.addEventListener('paste', handleGlobalPaste);
    return () => window.removeEventListener('paste', handleGlobalPaste);
  }, [sourceImage, origDimensions, elements]);

  // Drag-to-resize listener for Right Inspector
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizingInspector) return;
      const deltaX = resizeStartInspectorX.current - e.clientX;
      const newWidth = Math.max(260, Math.min(480, startInspectorWidth.current + deltaX));
      setInspectorWidth(newWidth);
    };

    const handleMouseUp = () => {
      if (isResizingInspector) {
        setIsResizingInspector(false);
        localStorage.setItem('hpt_inspector_w', String(inspectorWidth));
      }
    };

    if (isResizingInspector) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizingInspector, inspectorWidth]);

  // Main Canvas Rendering Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceImage) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = origDimensions.w;
    canvas.height = origDimensions.h;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const isShowingOriginal = isHoldingOriginal || showBeforeAfterToggle;

    // 1. Render Base Raster Layer
    const baseLayer = layers.find((l) => l.id === 'raster-base');
    if (baseLayer && baseLayer.visible) {
      ctx.save();
      ctx.globalAlpha = baseLayer.opacity / 100;

      if (!isShowingOriginal) {
        const filterParts = [
          `brightness(${adjustments.brightness}%)`,
          `contrast(${adjustments.contrast}%)`,
          `saturate(${Math.max(0, adjustments.saturation + adjustments.vibrance)}%)`,
          `hue-rotate(${adjustments.hueRotate}deg)`,
          `blur(${adjustments.blur}px)`,
          `grayscale(${adjustments.grayscale}%)`,
          `sepia(${adjustments.sepia}%)`,
          `invert(${adjustments.invert}%)`
        ];
        ctx.filter = filterParts.join(' ');
      } else {
        ctx.filter = 'none';
      }

      ctx.drawImage(sourceImage, 0, 0, origDimensions.w, origDimensions.h);
      ctx.restore();

      // Apply Interactive Diagonal Curves to Base Image
      if (!isShowingOriginal && isCurvesActive(curvesAdjustments)) {
        try {
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          applyDiagonalCurvesToImageData(imgData.data, curvesAdjustments);
          ctx.putImageData(imgData, 0, 0);
        } catch (err) {
          console.warn('Base curves error:', err);
        }
      }

      // Temperature & Tint Blending Overlays
      if (!isShowingOriginal) {
        if (adjustments.temperature !== 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'soft-light';
          ctx.fillStyle =
            adjustments.temperature > 0
              ? `rgba(255, 140, 0, ${Math.min(0.6, (adjustments.temperature / 100) * 0.45)})`
              : `rgba(0, 150, 255, ${Math.min(0.6, (-adjustments.temperature / 100) * 0.45)})`;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.restore();
        }

        if (adjustments.tint !== 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'soft-light';
          ctx.fillStyle =
            adjustments.tint > 0
              ? `rgba(255, 0, 128, ${Math.min(0.5, (adjustments.tint / 100) * 0.35)})`
              : `rgba(0, 255, 64, ${Math.min(0.5, (-adjustments.tint / 100) * 0.35)})`;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.restore();
        }

        if (adjustments.vignette > 0) {
          ctx.save();
          const vigGrad = ctx.createRadialGradient(
            canvas.width / 2,
            canvas.height / 2,
            Math.min(canvas.width, canvas.height) * 0.25,
            canvas.width / 2,
            canvas.height / 2,
            Math.max(canvas.width, canvas.height) * 0.72
          );
          vigGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
          vigGrad.addColorStop(1, `rgba(0, 0, 0, ${(adjustments.vignette / 100) * 0.88})`);
          ctx.fillStyle = vigGrad;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.restore();
        }
      }
    }

    // 2. Render Interactive Canvas Elements Layer (Shapes, Images, Texts, Pens)
    const annotLayer = layers.find((l) => l.id === 'annotations-layer');
    if (annotLayer && annotLayer.visible) {
      ctx.save();
      ctx.globalAlpha = annotLayer.opacity / 100;

      elements.forEach((item) => {
        ctx.save();
        ctx.strokeStyle = item.color;
        ctx.lineWidth = item.size;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = (item.opacity / 100) * (annotLayer.opacity / 100);

        // A. Image / Sticker Layer (with its own adjustments & curves)
        if (item.type === 'image' && item.imageElement) {
          const adj = item.adjustments || DEFAULT_ADJUSTMENTS;
          const curves = item.curvesAdjustments || DEFAULT_CURVES_STATE;
          const hasAdj =
            adj.brightness !== 100 ||
            adj.contrast !== 100 ||
            adj.saturation !== 100 ||
            adj.hueRotate !== 0 ||
            adj.blur !== 0 ||
            adj.grayscale !== 0 ||
            adj.sepia !== 0 ||
            adj.invert !== 0 ||
            isCurvesActive(curves);

          if (hasAdj) {
            const off = document.createElement('canvas');
            off.width = item.imageElement.naturalWidth || item.w;
            off.height = item.imageElement.naturalHeight || item.h;
            const offCtx = off.getContext('2d');
            if (offCtx) {
              const filterParts = [
                `brightness(${adj.brightness}%)`,
                `contrast(${adj.contrast}%)`,
                `saturate(${Math.max(0, adj.saturation + adj.vibrance)}%)`,
                `hue-rotate(${adj.hueRotate}deg)`,
                `blur(${adj.blur}px)`,
                `grayscale(${adj.grayscale}%)`,
                `sepia(${adj.sepia}%)`,
                `invert(${adj.invert}%)`
              ];
              offCtx.filter = filterParts.join(' ');
              offCtx.drawImage(item.imageElement, 0, 0, off.width, off.height);

              if (isCurvesActive(curves)) {
                try {
                  const idat = offCtx.getImageData(0, 0, off.width, off.height);
                  applyDiagonalCurvesToImageData(idat.data, curves);
                  offCtx.putImageData(idat, 0, 0);
                } catch (e) {}
              }
              ctx.drawImage(off, item.x, item.y, item.w, item.h);
            }
          } else {
            ctx.drawImage(item.imageElement, item.x, item.y, item.w, item.h);
          }
        }

        // B. Freeform Pen Stroke
        if (item.type === 'pen' && item.points && item.points.length > 1) {
          ctx.beginPath();
          ctx.moveTo(item.points[0].x, item.points[0].y);
          for (let i = 1; i < item.points.length; i++) {
            ctx.lineTo(item.points[i].x, item.points[i].y);
          }
          ctx.stroke();
        }

        // C. Straight Line
        if (item.type === 'line' && item.x2 !== undefined && item.y2 !== undefined) {
          ctx.beginPath();
          ctx.moveTo(item.x, item.y);
          ctx.lineTo(item.x2, item.y2);
          ctx.stroke();
        }

        // D. Arrow
        if (item.type === 'arrow' && item.x2 !== undefined && item.y2 !== undefined) {
          const fromX = item.x;
          const fromY = item.y;
          const toX = item.x2;
          const toY = item.y2;
          const headlen = Math.max(12, item.size * 3.5);
          const angle = Math.atan2(toY - fromY, toX - fromX);

          ctx.beginPath();
          ctx.moveTo(fromX, fromY);
          ctx.lineTo(toX, toY);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(toX, toY);
          ctx.lineTo(toX - headlen * Math.cos(angle - Math.PI / 6), toY - headlen * Math.sin(angle - Math.PI / 6));
          ctx.lineTo(toX - headlen * Math.cos(angle + Math.PI / 6), toY - headlen * Math.sin(angle + Math.PI / 6));
          ctx.closePath();
          ctx.fillStyle = item.color;
          ctx.fill();
        }

        // E. Rectangle
        if (item.type === 'rect') {
          if (item.fill) {
            ctx.fillStyle = item.color;
            ctx.fillRect(item.x, item.y, item.w, item.h);
          } else {
            ctx.strokeRect(item.x, item.y, item.w, item.h);
          }
        }

        // F. Circle / Ellipse
        if (item.type === 'circle') {
          ctx.beginPath();
          const rx = Math.abs(item.w / 2);
          const ry = Math.abs(item.h / 2);
          const cx = item.x + rx;
          const cy = item.y + ry;
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          if (item.fill) {
            ctx.fillStyle = item.color;
            ctx.fill();
          } else {
            ctx.stroke();
          }
        }

        // G. Text Element
        if (item.type === 'text' && item.text) {
          const fontSize = item.fontSize || 32;
          const fontFamily = item.fontFamily || 'Inter, sans-serif';
          const weight = item.fontWeight || 'normal';
          const style = item.isItalic ? 'italic' : 'normal';
          ctx.font = `${style} ${weight} ${fontSize}px ${fontFamily}`;
          ctx.textAlign = item.textAlign || 'left';
          ctx.textBaseline = 'alphabetic';

          if (item.hasBackground) {
            ctx.fillStyle = item.backgroundColor || 'rgba(0, 0, 0, 0.6)';
            const metrics = ctx.measureText(item.text);
            ctx.fillRect(item.x - 6, item.y - fontSize + 2, metrics.width + 12, fontSize * 1.3);
          }
          if (item.hasShadow) {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
            ctx.shadowBlur = 4;
            ctx.shadowOffsetX = 2;
            ctx.shadowOffsetY = 2;
          }
          ctx.fillStyle = item.color;
          ctx.fillText(item.text, item.x, item.y);
          ctx.shadowBlur = 0;
        }

        // Selection Frame with 8 Resize Handles
        if (selectedIds.includes(item.id)) {
          const box = getElementBox(item);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(box.x, box.y, box.w, box.h);
          ctx.setLineDash([]);

          // 8 Handles
          const hs = 7;
          ctx.fillStyle = '#000000';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5;

          const handles = [
            { x: box.x, y: box.y }, // nw
            { x: box.x + box.w / 2, y: box.y }, // n
            { x: box.x + box.w, y: box.y }, // ne
            { x: box.x + box.w, y: box.y + box.h / 2 }, // e
            { x: box.x + box.w, y: box.y + box.h }, // se
            { x: box.x + box.w / 2, y: box.y + box.h }, // s
            { x: box.x, y: box.y + box.h }, // sw
            { x: box.x, y: box.y + box.h / 2 } // w
          ];

          handles.forEach((c) => {
            ctx.fillRect(c.x - hs / 2, c.y - hs / 2, hs, hs);
            ctx.strokeRect(c.x - hs / 2, c.y - hs / 2, hs, hs);
          });
        }

        ctx.restore();
      });

      // Live brush stroke in progress
      if (currentStroke.length > 1) {
        ctx.strokeStyle = activeTool === 'eraser' ? '#FFFFFF' : brushColor;
        ctx.lineWidth = brushSize;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(currentStroke[0].x, currentStroke[0].y);
        for (let i = 1; i < currentStroke.length; i++) {
          ctx.lineTo(currentStroke[i].x, currentStroke[i].y);
        }
        ctx.stroke();
      }

      // Live shape drawing preview while dragging
      if (isDrawing && activeTool === 'shape' && shapeStart && shapeCurrent) {
        ctx.save();
        ctx.strokeStyle = brushColor;
        ctx.lineWidth = brushSize;
        ctx.fillStyle = brushColor;

        const sw = shapeCurrent.x - shapeStart.x;
        const sh = shapeCurrent.y - shapeStart.y;

        if (drawShape === 'line') {
          ctx.beginPath();
          ctx.moveTo(shapeStart.x, shapeStart.y);
          ctx.lineTo(shapeCurrent.x, shapeCurrent.y);
          ctx.stroke();
        } else if (drawShape === 'arrow') {
          const fromX = shapeStart.x;
          const fromY = shapeStart.y;
          const toX = shapeCurrent.x;
          const toY = shapeCurrent.y;
          const headlen = Math.max(12, brushSize * 3.5);
          const angle = Math.atan2(toY - fromY, toX - fromX);

          ctx.beginPath();
          ctx.moveTo(fromX, fromY);
          ctx.lineTo(toX, toY);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(toX, toY);
          ctx.lineTo(toX - headlen * Math.cos(angle - Math.PI / 6), toY - headlen * Math.sin(angle - Math.PI / 6));
          ctx.lineTo(toX - headlen * Math.cos(angle + Math.PI / 6), toY - headlen * Math.sin(angle + Math.PI / 6));
          ctx.closePath();
          ctx.fill();
        } else if (drawShape === 'rect') {
          if (drawFill) {
            ctx.fillRect(Math.min(shapeStart.x, shapeCurrent.x), Math.min(shapeStart.y, shapeCurrent.y), Math.abs(sw), Math.abs(sh));
          } else {
            ctx.strokeRect(Math.min(shapeStart.x, shapeCurrent.x), Math.min(shapeStart.y, shapeCurrent.y), Math.abs(sw), Math.abs(sh));
          }
        } else if (drawShape === 'circle') {
          ctx.beginPath();
          const rx = Math.abs(sw / 2);
          const ry = Math.abs(sh / 2);
          const cx = Math.min(shapeStart.x, shapeCurrent.x) + rx;
          const cy = Math.min(shapeStart.y, shapeCurrent.y) + ry;
          ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          if (drawFill) ctx.fill();
          else ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore();
    }

    // 3. Render Overarching Watermark Layer
    const wmLayer = layers.find((l) => l.id === 'watermark-layer');
    if (wmLayer && wmLayer.visible && watermark.enabled && watermark.text) {
      ctx.save();
      ctx.globalAlpha = (watermark.opacity / 100) * (wmLayer.opacity / 100);
      ctx.fillStyle = watermark.color;
      ctx.font = `bold ${watermark.fontSize}px sans-serif`;

      if (watermark.isTiled) {
        ctx.rotate((-25 * Math.PI) / 180);
        const stepX = watermark.fontSize * 10;
        const stepY = watermark.fontSize * 5;
        for (let x = -canvas.width; x < canvas.width * 2; x += stepX) {
          for (let y = -canvas.height; y < canvas.height * 2; y += stepY) {
            ctx.fillText(watermark.text, x, y);
          }
        }
      } else {
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(watermark.text, canvas.width - 24, canvas.height - 24);
      }
      ctx.restore();
    }

    // 5. Render Rubberband Multi-Selection Box
    if (isRubberbanding && rubberbandRect) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.strokeStyle = 'var(--text-primary, #ffffff)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.fillRect(rubberbandRect.x, rubberbandRect.y, rubberbandRect.w, rubberbandRect.h);
      ctx.strokeRect(rubberbandRect.x, rubberbandRect.y, rubberbandRect.w, rubberbandRect.h);
      ctx.restore();
    }
  }, [
    sourceImage,
    origDimensions,
    layers,
    adjustments,
    curvesAdjustments,
    watermark,
    elements,
    selectedIds,
    cropBox,
    activeTool,
    brushColor,
    brushSize,
    currentStroke,
    isHoldingOriginal,
    showBeforeAfterToggle,
    isDrawing,
    shapeStart,
    shapeCurrent,
    drawShape,
    drawFill,
    isRubberbanding,
    rubberbandRect
  ]);

  // Load new base image helper
  const loadNewImage = (img: HTMLImageElement, name: string) => {
    setSourceImage(img);
    setImageFileName(name);
    setOrigDimensions({ w: img.naturalWidth, h: img.naturalHeight });
    setResizeTargetW(img.naturalWidth);
    setResizeTargetH(img.naturalHeight);
    setCropBox({ x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight });
    setElements([]);
    setSelectedIds([]);
    setAdjustments(DEFAULT_ADJUSTMENTS);
    setCurvesAdjustments(DEFAULT_CURVES_STATE);

    // Initial fit to visible workspace with delay to allow layout
    setTimeout(() => {
      fitImageToWorkspace(img.naturalWidth, img.naturalHeight);
    }, 40);

    setStatusMessage(`Đã mở ảnh "${name}" thành công.`);
  };

  // Files handed over by Smart Drop, another tool or a drop on this window
  useNavIntent('image_studio', async (intent) => {
    const path = intent.files?.[0];
    if (!path) return;
    const name = path.split(/[\\/]/).pop() || path;
    const res = await (window as any).api?.executeTask({ action: 'image:to_base64', params: { input_path: path }, silent: true });
    if (!res?.success || !res.data?.data_url) {
      setStatusMessage(`Không mở được "${name}"`);
      return;
    }
    const img = new Image();
    img.onload = () => loadNewImage(img, name);
    img.onerror = () => setStatusMessage(`Không đọc được "${name}". Hãy đổi sang PNG hoặc JPG trước.`);
    img.src = res.data.data_url;
  });

  const handleOpenImage = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.name.endsWith('.hptimg')) {
      const reader = new FileReader();
      reader.onload = (re) => {
        try {
          const project = JSON.parse(re.target?.result as string);
          if (project.sourceImageBase64) {
            const img = new Image();
            img.src = project.sourceImageBase64;
            img.onload = () => {
              loadNewImage(img, project.imageFileName || file.name);
              if (project.adjustments) setAdjustments(project.adjustments);
              if (project.curvesAdjustments) setCurvesAdjustments(project.curvesAdjustments);
              if (project.elements) setElements(project.elements);
              if (project.watermark) setWatermark(project.watermark);
              setStatusMessage('Đã phục hồi dự án .hptimg');
            };
          }
        } catch (err) {
          alert('Không thể mở tệp dự án .hptimg!');
        }
      };
      reader.readAsText(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (re) => {
      const img = new Image();
      img.src = re.target?.result as string;
      img.onload = () => {
        loadNewImage(img, file.name);
      };
    };
    reader.readAsDataURL(file);
  };

  // Add Extra Image Layer
  const handleAddPhoto = () => {
    if (addPhotoInputRef.current) {
      addPhotoInputRef.current.value = '';
      addPhotoInputRef.current.click();
    }
  };

  const handleAddPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (re) => {
      const img = new Image();
      img.src = re.target?.result as string;
      img.onload = () => {
        const canvasW = origDimensions.w || 800;
        const canvasH = origDimensions.h || 600;

        const maxStickerW = canvasW * 0.45;
        const scale = Math.min(1, maxStickerW / img.naturalWidth);
        const w = Math.round(img.naturalWidth * scale);
        const h = Math.round(img.naturalHeight * scale);

        const newImgItem: CanvasElement = {
          id: `img_layer_${Date.now()}`,
          type: 'image',
          name: file.name.replace(/\.[^.]+$/, ''),
          imageElement: img,
          imageSrc: img.src,
          x: Math.round((canvasW - w) / 2),
          y: Math.round((canvasH - h) / 2),
          w,
          h,
          color: '#ffffff',
          size: 1,
          opacity: 100,
          adjustments: { ...DEFAULT_ADJUSTMENTS },
          curvesAdjustments: JSON.parse(JSON.stringify(DEFAULT_CURVES_STATE))
        };

        setElements((prev) => [...prev, newImgItem]);
        setSelectedIds([newImgItem.id]);
        setActiveTool('select');
        setActiveRightTab('adjust');
        setStatusMessage(`Đã thêm ảnh "${file.name}" làm lớp mới`);
        pushUndo(`Thêm ảnh ${file.name}`);
      };
    };
    reader.readAsDataURL(file);
  };

  // Mouse Down: Selection, Dragging, Drawing, Text, Resize Handles
  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!sourceImage) return;
    const docPt = getCanvasCoords(e);

    // Pan (Space bar or Middle click or Hand tool)
    if (isSpacePressed || activeTool === 'hand' || e.button === 1) {
      setIsPanning(true);
      panStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
      return;
    }

    // Eyedropper
    if (activeTool === 'eyedropper') {
      sampleColorAtPoint(Math.round(docPt.x), Math.round(docPt.y));
      return;
    }

    // Select Tool: check resize handles of currently selected element first
    if (activeTool === 'select' && selectedIds.length === 1) {
      const targetEl = elements.find((el) => el.id === selectedIds[0]);
      if (targetEl) {
        const box = getElementBox(targetEl);
        const hs = 10;
        const handles = [
          { id: 'nw', x: box.x, y: box.y },
          { id: 'n', x: box.x + box.w / 2, y: box.y },
          { id: 'ne', x: box.x + box.w, y: box.y },
          { id: 'e', x: box.x + box.w, y: box.y + box.h / 2 },
          { id: 'se', x: box.x + box.w, y: box.y + box.h },
          { id: 's', x: box.x + box.w / 2, y: box.y + box.h },
          { id: 'sw', x: box.x, y: box.y + box.h },
          { id: 'w', x: box.x, y: box.y + box.h / 2 }
        ];
        const hitHandle = handles.find(
          (h) => docPt.x >= h.x - hs && docPt.x <= h.x + hs && docPt.y >= h.y - hs && docPt.y <= h.y + hs
        );
        if (hitHandle) {
          setIsResizingElement(true);
          setResizeElementHandle(hitHandle.id);
          elementResizeStart.current = { mouse: docPt, box: { ...box } };
          return;
        }
      }
    }

    // Select Tool: Click elements or Drag Rubberband
    if (activeTool === 'select') {
      let hitItem: CanvasElement | null = null;
      for (let i = elements.length - 1; i >= 0; i--) {
        if (hitTestElement(docPt, elements[i])) {
          hitItem = elements[i];
          break;
        }
      }

      if (hitItem) {
        if (e.shiftKey) {
          setSelectedIds((prev) =>
            prev.includes(hitItem!.id) ? prev.filter((id) => id !== hitItem!.id) : [...prev, hitItem!.id]
          );
        } else {
          if (!selectedIds.includes(hitItem.id)) {
            setSelectedIds([hitItem.id]);
          }
        }
        if (hitItem.type === 'text') {
          setActiveRightTab('text');
        } else if (hitItem.type === 'image') {
          setActiveRightTab('adjust');
        }

        setIsBatchMoving(true);
        setBatchDragStart(docPt);
        return;
      } else {
        if (!e.shiftKey) {
          setSelectedIds([]);
        }
        setIsRubberbanding(true);
        setRubberbandStart(docPt);
        setRubberbandRect({ x: docPt.x, y: docPt.y, w: 0, h: 0 });
        return;
      }
    }

    // Crop Tool: Handle Dragging & Box Moving
    if (activeTool === 'crop') {
      if (!cropBox) {
        setCropBox({ x: 0, y: 0, w: origDimensions.w, h: origDimensions.h });
        return;
      }
      const handle = getCropHandleAtPoint(docPt, cropBox, zoom);
      if (handle) {
        setIsDraggingCrop(true);
        setCropHandle(handle);
        cropDragStart.current = { mouse: docPt, box: { ...cropBox } };
        return;
      }
    }

    // Text tool: click to add new text element
    if (activeTool === 'text') {
      const newTextItem: CanvasElement = {
        id: `text_${Date.now()}`,
        type: 'text',
        x: Math.round(docPt.x),
        y: Math.round(docPt.y),
        w: 180,
        h: 40,
        text: 'Nội dung chữ...',
        fontSize: 32,
        fontFamily: 'Inter',
        fontWeight: 'bold',
        color: '#FFFFFF',
        size: 2,
        opacity: 100,
        hasShadow: true,
        hasBackground: false
      };
      setElements((prev) => [...prev, newTextItem]);
      setSelectedIds([newTextItem.id]);
      setActiveTool('select');
      setActiveRightTab('text');
      pushUndo('Thêm đoạn văn bản mới');
      return;
    }

    // Inpaint Mask Tool (AI Object Removal)
    if (activeTool === 'inpaint') {
      setIsPaintingMask(true);
      paintMaskStroke(docPt, true);
      return;
    }

    // Drawing & Shapes
    if (activeTool === 'brush' || activeTool === 'eraser' || activeTool === 'shape') {
      setIsDrawing(true);
      setCurrentStroke([docPt]);
      setShapeStart(docPt);
      setShapeCurrent(docPt);
    }
  };

  // Mouse Move: Dragging, Resizing, Panning
  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!sourceImage) return;
    const docPt = getCanvasCoords(e);
    setCursorPos({ x: Math.round(docPt.x), y: Math.round(docPt.y) });

    if (isPanning) {
      setPan({ x: e.clientX - panStart.current.x, y: e.clientY - panStart.current.y });
      return;
    }

    // Resizing single element
    if (isResizingElement && resizeElementHandle && selectedIds.length === 1) {
      const dx = docPt.x - elementResizeStart.current.mouse.x;
      const dy = docPt.y - elementResizeStart.current.mouse.y;
      const orig = elementResizeStart.current.box;
      let nw = orig.w;
      let nh = orig.h;
      let nx = orig.x;
      let ny = orig.y;

      if (resizeElementHandle.includes('e')) nw = Math.max(20, orig.w + dx);
      if (resizeElementHandle.includes('s')) nh = Math.max(20, orig.h + dy);
      if (resizeElementHandle.includes('w')) {
        nw = Math.max(20, orig.w - dx);
        nx = orig.x + (orig.w - nw);
      }
      if (resizeElementHandle.includes('n')) {
        nh = Math.max(20, orig.h - dy);
        ny = orig.y + (orig.h - nh);
      }

      setElements((prev) =>
        prev.map((el) => (el.id === selectedIds[0] ? { ...el, x: nx, y: ny, w: nw, h: nh } : el))
      );
      return;
    }

    // Batch moving selected elements
    if (isBatchMoving && batchDragStart && selectedIds.length > 0) {
      const dx = docPt.x - batchDragStart.x;
      const dy = docPt.y - batchDragStart.y;

      setElements((prev) =>
        prev.map((el) => {
          if (!selectedIds.includes(el.id)) return el;
          if (el.type === 'pen' && el.points) {
            return {
              ...el,
              x: el.x + dx,
              y: el.y + dy,
              points: el.points.map((p) => ({ x: p.x + dx, y: p.y + dy }))
            };
          }
          if (el.type === 'line' || el.type === 'arrow') {
            return {
              ...el,
              x: el.x + dx,
              y: el.y + dy,
              x2: (el.x2 !== undefined ? el.x2 : el.x) + dx,
              y2: (el.y2 !== undefined ? el.y2 : el.y) + dy
            };
          }
          return {
            ...el,
            x: el.x + dx,
            y: el.y + dy
          };
        })
      );
      setBatchDragStart(docPt);
      return;
    }

    // Rubberband multi-selection box
    if (isRubberbanding && rubberbandStart) {
      const rx = Math.min(rubberbandStart.x, docPt.x);
      const ry = Math.min(rubberbandStart.y, docPt.y);
      const rw = Math.abs(docPt.x - rubberbandStart.x);
      const rh = Math.abs(docPt.y - rubberbandStart.y);
      setRubberbandRect({ x: rx, y: ry, w: rw, h: rh });

      const hits = elements.filter((el) => {
        const box = getElementBox(el);
        return !(box.x + box.w < rx || box.x > rx + rw || box.y + box.h < ry || box.y > ry + rh);
      });
      setSelectedIds(hits.map((h) => h.id));
      return;
    }

    // Crop Hover Handle Detection
    if (activeTool === 'crop' && cropBox && !isDraggingCrop) {
      const h = getCropHandleAtPoint(docPt, cropBox, zoom);
      setCropHoverHandle(h);
    }

    // Crop dragging with strict image boundary clamping
    if (isDraggingCrop && cropHandle && cropBox) {
      const dx = docPt.x - cropDragStart.current.mouse.x;
      const dy = docPt.y - cropDragStart.current.mouse.y;
      const orig = cropDragStart.current.box;
      const maxW = origDimensions.w;
      const maxH = origDimensions.h;
      const minS = 30; // minimum crop dimension

      let nb = { ...orig };

      if (cropHandle === 'move') {
        // Dragging the entire crop box inside the image boundaries
        let nx = Math.round(orig.x + dx);
        let ny = Math.round(orig.y + dy);
        nx = Math.max(0, Math.min(Math.max(0, maxW - orig.w), nx));
        ny = Math.max(0, Math.min(Math.max(0, maxH - orig.h), ny));
        nb = { x: nx, y: ny, w: orig.w, h: orig.h };
      } else if (cropAspect === 'free') {
        // Free-form resizing strictly clamped to image edges
        if (cropHandle.includes('e')) {
          nb.w = Math.max(minS, Math.min(maxW - orig.x, Math.round(orig.w + dx)));
        }
        if (cropHandle.includes('s')) {
          nb.h = Math.max(minS, Math.min(maxH - orig.y, Math.round(orig.h + dy)));
        }
        if (cropHandle.includes('w')) {
          const rawX = Math.round(orig.x + dx);
          const clampedX = Math.max(0, Math.min(orig.x + orig.w - minS, rawX));
          nb.x = clampedX;
          nb.w = (orig.x + orig.w) - clampedX;
        }
        if (cropHandle.includes('n')) {
          const rawY = Math.round(orig.y + dy);
          const clampedY = Math.max(0, Math.min(orig.y + orig.h - minS, rawY));
          nb.y = clampedY;
          nb.h = (orig.y + orig.h) - clampedY;
        }
      } else {
        // Locked aspect ratio resizing
        const ratioMap: Record<string, number> = {
          '1:1': 1,
          '4:3': 4 / 3,
          '16:9': 16 / 9,
          '9:16': 9 / 16,
          '3:2': 3 / 2
        };
        const targetRatio = ratioMap[cropAspect] || (orig.w / orig.h);

        if (cropHandle === 'e' || cropHandle === 'w') {
          let nw = orig.w + (cropHandle === 'e' ? dx : -dx);
          nw = Math.max(minS, Math.min(maxW - (cropHandle === 'e' ? orig.x : 0), nw));
          let nh = nw / targetRatio;
          if (orig.y + nh > maxH) {
            nh = maxH - orig.y;
            nw = nh * targetRatio;
          }
          if (cropHandle === 'e') {
            nb.w = Math.round(nw);
            nb.h = Math.round(nh);
          } else {
            const nx = Math.max(0, (orig.x + orig.w) - nw);
            nb.x = Math.round(nx);
            nb.w = Math.round((orig.x + orig.w) - nx);
            nb.h = Math.round(nb.w / targetRatio);
          }
        } else if (cropHandle === 's' || cropHandle === 'n') {
          let nh = orig.h + (cropHandle === 's' ? dy : -dy);
          nh = Math.max(minS, Math.min(maxH - (cropHandle === 's' ? orig.y : 0), nh));
          let nw = nh * targetRatio;
          if (orig.x + nw > maxW) {
            nw = maxW - orig.x;
            nh = nw / targetRatio;
          }
          if (cropHandle === 's') {
            nb.h = Math.round(nh);
            nb.w = Math.round(nw);
          } else {
            const ny = Math.max(0, (orig.y + orig.h) - nh);
            nb.y = Math.round(ny);
            nb.h = Math.round((orig.y + orig.h) - ny);
            nb.w = Math.round(nb.h * targetRatio);
          }
        } else {
          // Corners: nw, ne, sw, se
          let nw = orig.w + (cropHandle.includes('e') ? dx : -dx);
          let nh = nw / targetRatio;
          if (cropHandle.includes('e') && orig.x + nw > maxW) {
            nw = maxW - orig.x;
            nh = nw / targetRatio;
          }
          if (cropHandle.includes('w') && (orig.x + orig.w) - nw < 0) {
            nw = orig.x + orig.w;
            nh = nw / targetRatio;
          }
          if (cropHandle.includes('s') && orig.y + nh > maxH) {
            nh = maxH - orig.y;
            nw = nh * targetRatio;
          }
          if (cropHandle.includes('n') && (orig.y + orig.h) - nh < 0) {
            nh = orig.y + orig.h;
            nw = nh * targetRatio;
          }

          nw = Math.max(minS, nw);
          nh = Math.max(minS, nh);

          if (cropHandle === 'se') {
            nb.w = Math.round(nw);
            nb.h = Math.round(nh);
          } else if (cropHandle === 'sw') {
            const nx = Math.max(0, (orig.x + orig.w) - nw);
            nb.x = Math.round(nx);
            nb.w = Math.round((orig.x + orig.w) - nx);
            nb.h = Math.round(nh);
          } else if (cropHandle === 'ne') {
            const ny = Math.max(0, (orig.y + orig.h) - nh);
            nb.y = Math.round(ny);
            nb.w = Math.round(nw);
            nb.h = Math.round((orig.y + orig.h) - ny);
          } else if (cropHandle === 'nw') {
            const nx = Math.max(0, (orig.x + orig.w) - nw);
            const ny = Math.max(0, (orig.y + orig.h) - nh);
            nb.x = Math.round(nx);
            nb.y = Math.round(ny);
            nb.w = Math.round((orig.x + orig.w) - nx);
            nb.h = Math.round((orig.y + orig.h) - ny);
          }
        }
      }

      // Final strict clamp against boundary
      nb.x = Math.max(0, Math.min(maxW - minS, nb.x));
      nb.y = Math.max(0, Math.min(maxH - minS, nb.y));
      nb.w = Math.max(minS, Math.min(maxW - nb.x, nb.w));
      nb.h = Math.max(minS, Math.min(maxH - nb.y, nb.h));

      setCropBox(nb);
      return;
    }

    // Inpaint mask drawing
    if (activeTool === 'inpaint' && isPaintingMask) {
      paintMaskStroke(docPt, false);
      return;
    }

    // Live brush & shapes
    if (isDrawing) {
      if (activeTool === 'brush' || activeTool === 'eraser') {
        setCurrentStroke((prev) => [...prev, docPt]);
      } else if (activeTool === 'shape') {
        setShapeCurrent(docPt);
      }
    }
  };

  const handleCanvasMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPanning) setIsPanning(false);

    if (activeTool === 'inpaint') {
      if (isPaintingMask) {
        setIsPaintingMask(false);
        lastMaskPoint.current = null;
      }
      return;
    }

    if (isResizingElement) {
      setIsResizingElement(false);
      setResizeElementHandle(null);
      pushUndo('Đổi kích thước đối tượng');
    }

    if (isRubberbanding) {
      setIsRubberbanding(false);
      setRubberbandStart(null);
      setRubberbandRect(null);
    }

    if (isBatchMoving) {
      setIsBatchMoving(false);
      setBatchDragStart(null);
      pushUndo('Di chuyển các đối tượng');
    }

    if (isDraggingCrop) {
      setIsDraggingCrop(false);
      setCropHandle(null);
      pushUndo('Điều chỉnh khung cắt');
    }

    if (isDrawing) {
      setIsDrawing(false);
      const docPt = getCanvasCoords(e);

      if (activeTool === 'brush' && currentStroke.length > 1) {
        const item: CanvasElement = {
          id: `draw_${Date.now()}`,
          type: 'pen',
          points: currentStroke,
          color: brushColor,
          size: brushSize,
          opacity: brushOpacity,
          x: currentStroke[0].x,
          y: currentStroke[0].y,
          w: 0,
          h: 0
        };
        setElements((prev) => [...prev, item]);
        pushUndo('Nét vẽ cọ mới');
      } else if (activeTool === 'eraser' && currentStroke.length > 1) {
        setElements((prev) => prev.slice(0, Math.max(0, prev.length - 1)));
        pushUndo('Tẩy xóa nét vẽ');
      } else if (activeTool === 'shape' && shapeStart) {
        const sw = docPt.x - shapeStart.x;
        const sh = docPt.y - shapeStart.y;
        const item: CanvasElement = {
          id: `shape_${Date.now()}`,
          type: drawShape,
          color: brushColor,
          size: brushSize,
          opacity: brushOpacity,
          fill: drawFill,
          x: Math.min(shapeStart.x, docPt.x),
          y: Math.min(shapeStart.y, docPt.y),
          x2: docPt.x,
          y2: docPt.y,
          w: Math.abs(sw),
          h: Math.abs(sh)
        };
        setElements((prev) => [...prev, item]);
        pushUndo(`Vẽ hình ${drawShape}`);
      }
      setCurrentStroke([]);
      setShapeStart(null);
      setShapeCurrent(null);
    }
  };

  // Batch Operations on Selected Elements
  const handleBatchDelete = () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    setElements((prev) => prev.filter((el) => !selectedIds.includes(el.id)));
    setSelectedIds([]);
    setStatusMessage(`Đã xóa ${count} đối tượng`);
    pushUndo('Xóa đối tượng đã chọn');
  };

  const handleBatchCopy = () => {
    if (selectedIds.length === 0) return;
    const targets = elements.filter((el) => selectedIds.includes(el.id));
    setClipboardElements(JSON.parse(JSON.stringify(targets)));
    setStatusMessage(`Đã sao chép ${targets.length} đối tượng`);
  };

  const handleBatchCut = () => {
    handleBatchCopy();
    handleBatchDelete();
  };

  const handleBatchPaste = () => {
    if (clipboardElements.length === 0) return;
    const pasted = clipboardElements.map((el) => ({
      ...JSON.parse(JSON.stringify(el)),
      id: `${el.type}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      x: el.x + 25,
      y: el.y + 25,
      points: el.points ? el.points.map((p) => ({ x: p.x + 25, y: p.y + 25 })) : undefined
    }));
    setElements((prev) => [...prev, ...pasted]);
    setSelectedIds(pasted.map((p) => p.id));
    setStatusMessage(`Đã dán ${pasted.length} đối tượng`);
    pushUndo('Dán đối tượng');
  };

  const handleBatchDuplicate = () => {
    if (selectedIds.length === 0) return;
    const copies = elements
      .filter((el) => selectedIds.includes(el.id))
      .map((el) => ({
        ...JSON.parse(JSON.stringify(el)),
        id: `${el.type}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        x: el.x + 20,
        y: el.y + 20,
        points: el.points ? el.points.map((p) => ({ x: p.x + 20, y: p.y + 20 })) : undefined
      }));

    setElements((prev) => [...prev, ...copies]);
    setSelectedIds(copies.map((c) => c.id));
    setStatusMessage(`Đã nhân đôi ${copies.length} đối tượng`);
    pushUndo('Nhân đôi đối tượng');
  };

  const handleAlignSelected = (type: 'centerH') => {
    if (selectedIds.length === 0) return;
    setElements((prev) =>
      prev.map((el) => {
        if (!selectedIds.includes(el.id)) return el;
        const box = getElementBox(el);
        const newX = Math.round((origDimensions.w - box.w) / 2);
        const dx = newX - box.x;
        return {
          ...el,
          x: el.x + dx,
          points: el.points ? el.points.map((p) => ({ x: p.x + dx, y: p.y })) : undefined
        };
      })
    );
    pushUndo('Căn giữa canvas');
  };

  const moveElementOrder = (id: string, direction: 'up' | 'down') => {
    setElements((prev) => {
      const idx = prev.findIndex((el) => el.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const updated = [...prev];
      const temp = updated[idx];
      updated[idx] = updated[targetIdx];
      updated[targetIdx] = temp;
      return updated;
    });
    pushUndo('Thay đổi thứ tự lớp');
  };

  const updateSelectedElement = (partial: Partial<CanvasElement>) => {
    if (selectedIds.length === 0) return;
    setElements((prev) =>
      prev.map((el) => (selectedIds.includes(el.id) ? { ...el, ...partial } : el))
    );
  };

  const sampleColorAtPoint = (px: number, py: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pixel = ctx.getImageData(px, py, 1, 1).data;
    const hex = `#${((1 << 24) + (pixel[0] << 16) + (pixel[1] << 8) + pixel[2]).toString(16).slice(1).toUpperCase()}`;
    const rgb = `rgb(${pixel[0]}, ${pixel[1]}, ${pixel[2]})`;
    setSampledColor({ hex, rgb, hsl: '', x: px, y: py });
    setBrushColor(hex);
    setExtractedPalette((prev) => (prev.includes(hex) ? prev : [hex, ...prev.slice(0, 15)]));
    setStatusMessage(`Đã lấy mẫu màu: ${hex} (${rgb}) tại (${px}, ${py}) và gán làm màu cọ vẽ!`);
  };

  const handleExtractPalette = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const samplePts = [
      { x: Math.round(canvas.width * 0.2), y: Math.round(canvas.height * 0.2) },
      { x: Math.round(canvas.width * 0.5), y: Math.round(canvas.height * 0.3) },
      { x: Math.round(canvas.width * 0.8), y: Math.round(canvas.height * 0.4) },
      { x: Math.round(canvas.width * 0.3), y: Math.round(canvas.height * 0.7) },
      { x: Math.round(canvas.width * 0.7), y: Math.round(canvas.height * 0.8) },
      { x: Math.round(canvas.width * 0.5), y: Math.round(canvas.height * 0.5) }
    ];

    const colors: string[] = [];
    samplePts.forEach((pt) => {
      const p = ctx.getImageData(pt.x, pt.y, 1, 1).data;
      const hex = `#${((1 << 24) + (p[0] << 16) + (p[1] << 8) + p[2]).toString(16).slice(1).toUpperCase()}`;
      if (!colors.includes(hex)) colors.push(hex);
    });

    if (colors.length > 0) {
      setExtractedPalette(colors);
      setStatusMessage('Đã trích xuất bảng màu từ ảnh thành công.');
    }
  };

  const copyColorCode = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  // Transformations
  const handleRotate90CW = () => {
    if (!sourceImage) return;
    const canvas = document.createElement('canvas');
    canvas.width = origDimensions.h;
    canvas.height = origDimensions.w;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((90 * Math.PI) / 180);
    ctx.drawImage(sourceImage, -origDimensions.w / 2, -origDimensions.h / 2);

    const img = new Image();
    img.src = canvas.toDataURL();
    img.onload = () => {
      setSourceImage(img);
      setOrigDimensions({ w: canvas.width, h: canvas.height });
      setCropBox({ x: 0, y: 0, w: canvas.width, h: canvas.height });
      pushUndo('Xoay phải 90°');
    };
  };

  const handleRotate90CCW = () => {
    if (!sourceImage) return;
    const canvas = document.createElement('canvas');
    canvas.width = origDimensions.h;
    canvas.height = origDimensions.w;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((-90 * Math.PI) / 180);
    ctx.drawImage(sourceImage, -origDimensions.w / 2, -origDimensions.h / 2);

    const img = new Image();
    img.src = canvas.toDataURL();
    img.onload = () => {
      setSourceImage(img);
      setOrigDimensions({ w: canvas.width, h: canvas.height });
      setCropBox({ x: 0, y: 0, w: canvas.width, h: canvas.height });
      pushUndo('Xoay trái 90°');
    };
  };

  const handleFlipHorizontal = () => {
    if (!sourceImage) return;
    const canvas = document.createElement('canvas');
    canvas.width = origDimensions.w;
    canvas.height = origDimensions.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(sourceImage, 0, 0);

    const img = new Image();
    img.src = canvas.toDataURL();
    img.onload = () => {
      setSourceImage(img);
      pushUndo('Lật ngang ảnh');
    };
  };

  const handleFlipVertical = () => {
    if (!sourceImage) return;
    const canvas = document.createElement('canvas');
    canvas.width = origDimensions.w;
    canvas.height = origDimensions.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.translate(0, canvas.height);
    ctx.scale(1, -1);
    ctx.drawImage(sourceImage, 0, 0);

    const img = new Image();
    img.src = canvas.toDataURL();
    img.onload = () => {
      setSourceImage(img);
      pushUndo('Lật dọc ảnh');
    };
  };

  const handleApplyCrop = () => {
    const canvas = canvasRef.current;
    if (!canvas || !cropBox || !sourceImage) return;

    // Strict integer safety clamping against source canvas bounds
    const safeX = Math.max(0, Math.min(origDimensions.w - 1, Math.round(cropBox.x)));
    const safeY = Math.max(0, Math.min(origDimensions.h - 1, Math.round(cropBox.y)));
    const safeW = Math.max(1, Math.min(origDimensions.w - safeX, Math.round(cropBox.w)));
    const safeH = Math.max(1, Math.min(origDimensions.h - safeY, Math.round(cropBox.h)));

    const croppedCanvas = document.createElement('canvas');
    croppedCanvas.width = safeW;
    croppedCanvas.height = safeH;
    const cCtx = croppedCanvas.getContext('2d');
    if (!cCtx) return;

    // 1:1 pixel extraction: source rect equals destination rect exactly, preventing any stretch/squish
    cCtx.drawImage(
      canvas,
      safeX,
      safeY,
      safeW,
      safeH,
      0,
      0,
      safeW,
      safeH
    );

    const croppedImg = new Image();
    croppedImg.src = croppedCanvas.toDataURL();
    croppedImg.onload = () => {
      setSourceImage(croppedImg);
      setOrigDimensions({ w: safeW, h: safeH });
      setCropBox({ x: 0, y: 0, w: safeW, h: safeH });

      // Shift remaining canvas elements (text, stickers, shapes, drawings) by (-safeX, -safeY)
      setElements((prev) =>
        prev
          .map((el) => {
            if (el.type === 'pen' && el.points) {
              return {
                ...el,
                x: el.x - safeX,
                y: el.y - safeY,
                points: el.points.map((p) => ({ x: p.x - safeX, y: p.y - safeY }))
              };
            }
            if (el.type === 'line' || el.type === 'arrow') {
              return {
                ...el,
                x: el.x - safeX,
                y: el.y - safeY,
                x2: (el.x2 !== undefined ? el.x2 : el.x) - safeX,
                y2: (el.y2 !== undefined ? el.y2 : el.y) - safeY
              };
            }
            return {
              ...el,
              x: el.x - safeX,
              y: el.y - safeY
            };
          })
          .filter((el) => {
            const eb = getElementBox(el);
            return !(eb.x + eb.w < 0 || eb.x > safeW || eb.y + eb.h < 0 || eb.y > safeH);
          })
      );

      // Reset base adjustment filters to avoid double-application on already rendered pixels
      setAdjustments(DEFAULT_ADJUSTMENTS);
      setCurvesAdjustments(DEFAULT_CURVES_STATE);

      setActiveTool('select');
      pushUndo('Cắt xén ảnh');
      setStatusMessage(`Đã cắt ảnh về kích thước ${safeW} × ${safeH} px (tỷ lệ chuẩn 1:1 không biến dạng)`);
    };
  };

  const handleCreateNewCanvas = () => {
    const cvs = document.createElement('canvas');
    cvs.width = newCanvasW;
    cvs.height = newCanvasH;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    if (newCanvasBg === 'white') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, newCanvasW, newCanvasH);
    } else if (newCanvasBg === 'dark') {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, newCanvasW, newCanvasH);
    }

    const img = new Image();
    img.src = cvs.toDataURL();
    img.onload = () => {
      loadNewImage(img, `new_canvas_${newCanvasW}x${newCanvasH}.png`);
      setShowNewCanvasModal(false);
      pushUndo('Khởi tạo canvas mới');
    };
  };

  const handleApplyResize = () => {
    if (!sourceImage || resizeTargetW <= 0 || resizeTargetH <= 0) return;
    const cvs = document.createElement('canvas');
    cvs.width = resizeTargetW;
    cvs.height = resizeTargetH;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceImage, 0, 0, resizeTargetW, resizeTargetH);

    const img = new Image();
    img.src = cvs.toDataURL();
    img.onload = () => {
      setSourceImage(img);
      setOrigDimensions({ w: resizeTargetW, h: resizeTargetH });
      setCropBox({ x: 0, y: 0, w: resizeTargetW, h: resizeTargetH });
      setShowResizeModal(false);
      pushUndo(`Đổi kích thước ${resizeTargetW}x${resizeTargetH}`);
      setStatusMessage(`Đã đổi cỡ ảnh sang ${resizeTargetW} × ${resizeTargetH} px`);
    };
  };

  const applyPreset = (presetId: string) => {
    setActivePreset(presetId);
    const p = STYLE_FILTERS.find((item) => item.id === presetId);
    if (p) {
      updateActiveAdjustments((prev) => ({ ...prev, ...p.adjustments }));
      pushUndo(`Áp dụng bộ lọc ${p.label}`);
    }
  };

  const handleSaveProject = () => {
    if (!sourceImage) return;
    const project = {
      imageFileName,
      origDimensions,
      adjustments,
      curvesAdjustments,
      elements,
      watermark,
      sourceImageBase64: sourceImage.src
    };
    const jsonStr = JSON.stringify(project, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${imageFileName ? imageFileName.replace(/\.[^.]+$/, '') : 'project'}.hptimg`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Đã lưu tệp dự án .hptimg thành công.');
  };
  fileActions.current = {
    open: (asLayer) => (asLayer && sourceImage ? handleAddPhoto() : handleOpenImage()),
    save: () => sourceImage && handleSaveProject()
  };

  const handleExport = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let mimeType = 'image/png';
    let ext = 'png';
    if (exportFormat === 'jpeg') {
      mimeType = 'image/jpeg';
      ext = 'jpg';
    } else if (exportFormat === 'webp') {
      mimeType = 'image/webp';
      ext = 'webp';
    }

    let exportCanvas = canvas;
    if (exportScale !== 100) {
      const scaledCanvas = document.createElement('canvas');
      scaledCanvas.width = Math.round((canvas.width * exportScale) / 100);
      scaledCanvas.height = Math.round((canvas.height * exportScale) / 100);
      const sCtx = scaledCanvas.getContext('2d');
      if (sCtx) {
        sCtx.imageSmoothingEnabled = true;
        sCtx.imageSmoothingQuality = 'high';
        sCtx.drawImage(canvas, 0, 0, scaledCanvas.width, scaledCanvas.height);
        exportCanvas = scaledCanvas;
      }
    }

    const dataUrl = exportCanvas.toDataURL(mimeType, exportQuality / 100);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `edited_${imageFileName ? imageFileName.replace(/\.[^.]+$/, '') : 'canvas'}.${ext}`;
    a.click();
    setShowExportModal(false);
    setStatusMessage(`Đã xuất ảnh định dạng .${ext.toUpperCase()}`);
  };

  return (
    <div className={`flex flex-col h-full bg-canvas text-primary select-none ${isPopoutWorkspace ? 'fixed inset-0 z-50' : ''}`}>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileInputChange}
        accept="image/*,.hptimg"
        className="hidden"
      />
      <input
        type="file"
        ref={addPhotoInputRef}
        onChange={handleAddPhotoChange}
        accept="image/*"
        className="hidden"
      />

      {/* Top Application Bar - Clean Icon-Only with Tooltips */}
      <div className="h-11 border-b border-default bg-surface px-3 flex items-center justify-between gap-2 shrink-0 overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-1 shrink-0">
          <div className="flex items-center gap-2 font-semibold text-xs text-primary mr-2 shrink-0">
            <Logo size={18} />
            <span className="hidden sm:inline">HPX Image Studio</span>
          </div>

          <div className="h-4 w-px bg-border-default mx-1 shrink-0" />

          {/* Mở ảnh */}
          <button
            onClick={handleOpenImage}
            title="Mở ảnh hoặc dự án (Ctrl+O)"
            className="p-1.5 rounded-md text-secondary hover:text-primary hover:bg-surface-hover transition-colors shrink-0"
          >
            <FolderOpen className="w-4 h-4" />
          </button>

          {/* Tạo mới Canvas */}
          <button
            onClick={() => setShowNewCanvasModal(true)}
            title="Tạo Canvas mới (Ctrl+N)"
            className="p-1.5 rounded-md text-secondary hover:text-primary hover:bg-surface-hover transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>

          {/* Thêm ảnh / Lớp mới */}
          {sourceImage && (
            <button
              onClick={handleAddPhoto}
              title="Thêm ảnh hoặc nhãn dán vào Canvas (Ctrl+Shift+O)"
              className="p-1.5 rounded-md text-secondary hover:text-primary hover:bg-surface-hover transition-colors shrink-0"
            >
              <ImagePlus className="w-4 h-4" />
            </button>
          )}

          {/* Lưu dự án */}
          {sourceImage && (
            <button
              onClick={handleSaveProject}
              title="Lưu dự án .hptimg (Ctrl+S)"
              className="p-1.5 rounded-md text-secondary hover:text-primary hover:bg-surface-hover transition-colors shrink-0"
            >
              <Save className="w-4 h-4" />
            </button>
          )}

          {sourceImage && (
            <>
              <div className="h-4 w-px bg-border-default mx-1 shrink-0" />

              <button
                onClick={handleRotate90CCW}
                title="Xoay trái 90°"
                className="p-1.5 rounded-md text-secondary hover:text-primary hover:bg-surface-hover transition-colors shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={handleRotate90CW}
                title="Xoay phải 90°"
                className="p-1.5 rounded-md text-secondary hover:text-primary hover:bg-surface-hover transition-colors shrink-0"
              >
                <RotateCw className="w-4 h-4" />
              </button>
              <button
                onClick={handleFlipHorizontal}
                title="Lật ngang (Flip H)"
                className="p-1.5 rounded-md text-secondary hover:text-primary hover:bg-surface-hover transition-colors shrink-0"
              >
                <FlipHorizontal className="w-4 h-4" />
              </button>
              <button
                onClick={handleFlipVertical}
                title="Lật dọc (Flip V)"
                className="p-1.5 rounded-md text-secondary hover:text-primary hover:bg-surface-hover transition-colors shrink-0"
              >
                <FlipVertical className="w-4 h-4" />
              </button>

              <button
                onClick={() => setShowResizeModal(true)}
                title="Đổi kích thước ảnh (Resize)"
                className="p-1.5 rounded-md text-secondary hover:text-primary hover:bg-surface-hover transition-colors shrink-0"
              >
                <Scaling className="w-4 h-4" />
              </button>
            </>
          )}

          <div className="h-4 w-px bg-border-default mx-1 shrink-0" />

          {/* Undo / Redo */}
          <button
            onClick={handleUndo}
            disabled={!canUndo}
            title="Hoàn tác (Ctrl+Z)"
            className={`p-1.5 rounded-md transition-colors shrink-0 ${
              !canUndo ? 'opacity-30 cursor-not-allowed' : 'text-secondary hover:text-primary hover:bg-surface-hover'
            }`}
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={!canRedo}
            title="Làm lại (Ctrl+Y)"
            className={`p-1.5 rounded-md transition-colors shrink-0 ${
              !canRedo ? 'opacity-30 cursor-not-allowed' : 'text-secondary hover:text-primary hover:bg-surface-hover'
            }`}
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        {/* Viewport & Workspace Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {sourceImage && (
            <button
              onMouseDown={() => setIsHoldingOriginal(true)}
              onMouseUp={() => setIsHoldingOriginal(false)}
              onMouseLeave={() => setIsHoldingOriginal(false)}
              className={`p-1.5 rounded-md border transition-all cursor-pointer shrink-0 ${
                isHoldingOriginal
                  ? 'btn-primary font-medium'
                  : 'btn-secondary text-secondary hover:text-primary'
              }`}
              title="Nhấn giữ chuột để đối chiếu ảnh gốc"
            >
              <SplitSquareVertical className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={() => setShowGrid(!showGrid)}
            className={`p-1.5 rounded-md border border-transparent transition-colors shrink-0 ${
              showGrid ? 'bg-surface text-primary border-default' : 'text-secondary hover:text-primary hover:bg-surface-hover'
            }`}
            title="Bật/tắt lưới pixel"
          >
            <Grid className="w-4 h-4" />
          </button>

          {sourceImage && (
            <div className="flex items-center bg-subtle rounded-md border border-default px-1 py-0.5 text-secondary">
              <button
                onClick={() => setZoom((z) => Math.max(0.05, z - 0.15))}
                className="p-1 hover:text-primary rounded"
                title="Thu nhỏ"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] px-1 font-mono text-primary w-10 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                onClick={() => setZoom((z) => Math.min(8.0, z + 0.15))}
                className="p-1 hover:text-primary rounded"
                title="Phóng to"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => fitImageToWorkspace(origDimensions.w, origDimensions.h)}
                className="p-1 hover:text-primary rounded ml-0.5 border-l border-default"
                title="Vừa màn hình (Phím 0)"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Tách cửa sổ */}
          <button
            onClick={() => setIsPopoutWorkspace(!isPopoutWorkspace)}
            className={`p-1.5 rounded-md transition-colors shrink-0 ${
              isPopoutWorkspace ? 'btn-primary' : 'text-secondary hover:text-primary hover:bg-surface-hover'
            }`}
            title={isPopoutWorkspace ? 'Thu gọn về cửa sổ chính' : 'Tách không gian làm việc rộng (Pop-out)'}
          >
            {isPopoutWorkspace ? <Minimize2 className="w-4 h-4" /> : <ExternalLink className="w-4 h-4" />}
          </button>

          {/* Đóng / Mở bảng tùy chỉnh thông số */}
          <button
            onClick={() => setShowInspector(!showInspector)}
            className={`p-1.5 rounded-md transition-colors shrink-0 ${
              !showInspector ? 'bg-subtle border border-default text-primary' : 'text-secondary hover:text-primary hover:bg-surface-hover'
            }`}
            title={showInspector ? 'Đóng bảng điều chỉnh thông số' : 'Mở bảng điều chỉnh thông số'}
          >
            {showInspector ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
          </button>

          {/* Xuất ảnh */}
          {sourceImage && (
            <button
              onClick={() => setShowExportModal(true)}
              className="p-1.5 rounded-md btn-primary shrink-0 transition-colors shadow-xs"
              title="Xuất tệp hình ảnh (Ctrl+E)"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Studio Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Vertical Tool Palette */}
        <div className="w-12 border-r border-default bg-surface flex flex-col items-center py-2 gap-1.5 shrink-0 z-10">
          <button
            onClick={() => setActiveTool('select')}
            className={`p-2 rounded-lg transition-colors ${
              activeTool === 'select' ? 'btn-primary shadow-xs' : 'text-secondary hover:bg-surface-hover hover:text-primary'
            }`}
            title="Công cụ Chọn đa đối tượng (V)"
          >
            <Move className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              setActiveTool('crop');
              if (!cropBox || cropBox.w <= 0 || cropBox.h <= 0) {
                setCropBox({ x: 0, y: 0, w: origDimensions.w, h: origDimensions.h });
              }
            }}
            disabled={!sourceImage}
            className={`p-2 rounded-lg transition-colors ${
              !sourceImage ? 'opacity-30 cursor-not-allowed' : activeTool === 'crop' ? 'btn-primary shadow-xs' : 'text-secondary hover:bg-surface-hover hover:text-primary'
            }`}
            title="Cắt xén khung hình (C)"
          >
            <Crop className="w-4 h-4" />
          </button>

          <button
            onClick={() => setActiveTool('brush')}
            disabled={!sourceImage}
            className={`p-2 rounded-lg transition-colors ${
              !sourceImage ? 'opacity-30 cursor-not-allowed' : activeTool === 'brush' ? 'btn-primary shadow-xs' : 'text-secondary hover:bg-surface-hover hover:text-primary'
            }`}
            title="Bút cọ vẽ tự do (B)"
          >
            <Paintbrush className="w-4 h-4" />
          </button>

          <button
            onClick={() => setActiveTool('eraser')}
            disabled={!sourceImage}
            className={`p-2 rounded-lg transition-colors ${
              !sourceImage ? 'opacity-30 cursor-not-allowed' : activeTool === 'eraser' ? 'btn-primary shadow-xs' : 'text-secondary hover:bg-surface-hover hover:text-primary'
            }`}
            title="Tẩy xóa nét vẽ (E)"
          >
            <Eraser className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              setActiveTool('text');
              setActiveRightTab('text');
            }}
            disabled={!sourceImage}
            className={`p-2 rounded-lg transition-colors ${
              !sourceImage ? 'opacity-30 cursor-not-allowed' : activeTool === 'text' ? 'btn-primary shadow-xs' : 'text-secondary hover:bg-surface-hover hover:text-primary'
            }`}
            title="Chèn văn bản (T)"
          >
            <Type className="w-4 h-4" />
          </button>

          <button
            onClick={() => setActiveTool('shape')}
            disabled={!sourceImage}
            className={`p-2 rounded-lg transition-colors ${
              !sourceImage ? 'opacity-30 cursor-not-allowed' : activeTool === 'shape' ? 'btn-primary shadow-xs' : 'text-secondary hover:bg-surface-hover hover:text-primary'
            }`}
            title="Hình khối & Mũi tên (U)"
          >
            {drawShape === 'rect' ? <Square className="w-4 h-4" /> : drawShape === 'circle' ? <Circle className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
          </button>

          {/* Quick Add Photo Sticker Button */}
          <button
            onClick={handleAddPhoto}
            disabled={!sourceImage}
            className={`p-2 rounded-lg transition-colors ${
              !sourceImage ? 'opacity-30 cursor-not-allowed' : 'text-secondary hover:bg-surface-hover hover:text-primary'
            }`}
            title="Thêm ảnh hoặc nhãn dán làm lớp mới"
          >
            <ImagePlus className="w-4 h-4" />
          </button>

          <div className="w-6 h-px bg-border-default my-0.5" />

          {/* AI Object Eraser (Inpaint) Tool */}
          <button
            onClick={() => {
              setActiveTool('inpaint');
              setActiveRightTab('ai');
            }}
            disabled={!sourceImage}
            className={`p-2 rounded-lg transition-colors ${
              !sourceImage
                ? 'opacity-30 cursor-not-allowed'
                : activeTool === 'inpaint'
                ? 'btn-primary shadow-xs'
                : 'text-secondary hover:bg-surface-hover hover:text-primary'
            }`}
            title="Xóa vật thể bằng AI (M)"
          >
            <Wand2 className="w-4 h-4 text-primary" />
          </button>

          {/* AI Studio & Generative Edit Tab */}
          <button
            onClick={() => setActiveRightTab('ai')}
            disabled={!sourceImage}
            className={`p-2 rounded-lg transition-colors ${
              !sourceImage
                ? 'opacity-30 cursor-not-allowed'
                : activeRightTab === 'ai'
                ? 'btn-primary shadow-xs'
                : 'text-secondary hover:bg-surface-hover hover:text-primary'
            }`}
            title="Chỉnh sửa hình ảnh bằng AI (AI Studio)"
          >
            <Sparkles className="w-4 h-4 text-accent" />
          </button>
        </div>

        {/* Canvas Interactive Workspace */}
        <div
          ref={canvasContainerRef}
          onMouseDown={handleCanvasMouseDown}
          onMouseMove={handleCanvasMouseMove}
          onMouseUp={handleCanvasMouseUp}
          onMouseEnter={() => setIsHoveringCanvas(true)}
          onMouseLeave={() => {
            setIsHoveringCanvas(false);
            if (isPaintingMask) {
              setIsPaintingMask(false);
              lastMaskPoint.current = null;
            }
          }}
          className={`flex-1 relative overflow-hidden bg-subtle flex items-center justify-center ${
            isSpacePressed || activeTool === 'hand'
              ? isPanning ? 'cursor-grabbing' : 'cursor-grab'
              : activeTool === 'crop'
              ? getCropCursorClass(cropHandle || cropHoverHandle)
              : activeTool === 'inpaint'
              ? 'cursor-none'
              : activeTool === 'brush' || activeTool === 'shape'
              ? 'cursor-crosshair'
              : activeTool === 'text'
              ? 'cursor-text'
              : 'cursor-default'
          }`}
        >
          {/* EMPTY STATE IF NO IMAGE LOADED */}
          {!sourceImage ? (
            <div className="flex flex-col items-center justify-center p-8 max-w-sm text-center bg-surface border border-dashed border-default rounded-2xl shadow-xl backdrop-blur-md">
              <h2 className="text-base font-semibold text-primary mb-1.5">Chưa có hình ảnh nào được mở</h2>
              <p className="text-xs text-secondary mb-6 leading-relaxed">
                Kéo thả tệp ảnh vào đây hoặc nhấn các nút bên dưới để bắt đầu:
              </p>
              <div className="flex items-center justify-center gap-4 w-full">
                <button
                  onClick={handleOpenImage}
                  title="Mở ảnh từ máy tính (Ctrl+O)"
                  className="w-12 h-12 rounded-xl btn-primary flex items-center justify-center shadow-md cursor-pointer hover:scale-105 transition-all"
                >
                  <FolderOpen className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setShowNewCanvasModal(true)}
                  title="Tạo Canvas mới (Ctrl+N)"
                  className="w-12 h-12 rounded-xl btn-secondary flex items-center justify-center shadow-sm cursor-pointer hover:scale-105 transition-all"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
              <div className="mt-6 pt-4 border-t border-default w-full text-[11px] text-muted font-mono text-center">
                Mẹo: Bạn có thể nhấn <strong>Ctrl+V</strong> để dán ảnh chụp màn hình
              </div>
            </div>
          ) : (
            /* Virtual Canvas Surface */
            <div
              className="absolute left-0 top-0 shadow-2xl transition-transform duration-75 origin-top-left"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                width: origDimensions.w,
                height: origDimensions.h
              }}
            >
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: `linear-gradient(45deg, var(--bg-surface-active) 25%, transparent 25%), linear-gradient(-45deg, var(--bg-surface-active) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--bg-surface-active) 75%), linear-gradient(-45deg, transparent 75%, var(--bg-surface-active) 75%)`,
                  backgroundSize: '16px 16px',
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  backgroundColor: 'var(--bg-canvas)'
                }}
              />

              <canvas
                ref={canvasRef}
                className="relative block"
                style={{ width: origDimensions.w, height: origDimensions.h }}
              />

              {/* Interactive Inpaint Mask Overlay */}
              <canvas
                ref={inpaintMaskCanvasRef}
                width={origDimensions.w}
                height={origDimensions.h}
                className={`absolute inset-0 z-10 ${
                  activeTool === 'inpaint' || (activeRightTab === 'ai' && maskHasContent)
                    ? 'pointer-events-none'
                    : 'hidden pointer-events-none'
                }`}
                style={{ width: origDimensions.w, height: origDimensions.h, opacity: 0.85 }}
              />

              {/* Inpaint Brush Cursor Indicator */}
              {activeTool === 'inpaint' && isHoveringCanvas && (
                <div
                  className="absolute pointer-events-none rounded-full border-2 border-white bg-white/25 shadow-[0_0_0_1px_rgba(0,0,0,.6)] z-30 transition-none"
                  style={{
                    left: cursorPos.x - inpaintBrushSize / 2,
                    top: cursorPos.y - inpaintBrushSize / 2,
                    width: inpaintBrushSize,
                    height: inpaintBrushSize,
                    boxShadow: '0 0 10px rgba(168, 85, 247, 0.6)'
                  }}
                />
              )}

              {/* Interactive DOM Crop Overlay (Always clamped within image bounds, 1:1 ratio preserved) */}
              {activeTool === 'crop' && cropBox && (
                <div
                  className="absolute inset-0 pointer-events-none z-10"
                  style={{ width: origDimensions.w, height: origDimensions.h }}
                >
                  {/* Darkened Outer Regions */}
                  <div
                    className="absolute top-0 left-0 right-0 bg-black/65"
                    style={{ height: Math.max(0, cropBox.y) }}
                  />
                  <div
                    className="absolute left-0 right-0 bottom-0 bg-black/65"
                    style={{ top: Math.min(origDimensions.h, cropBox.y + cropBox.h) }}
                  />
                  <div
                    className="absolute bg-black/65"
                    style={{
                      top: Math.max(0, cropBox.y),
                      left: 0,
                      width: Math.max(0, cropBox.x),
                      height: Math.min(origDimensions.h - Math.max(0, cropBox.y), cropBox.h)
                    }}
                  />
                  <div
                    className="absolute bg-black/65"
                    style={{
                      top: Math.max(0, cropBox.y),
                      left: Math.min(origDimensions.w, cropBox.x + cropBox.w),
                      right: 0,
                      height: Math.min(origDimensions.h - Math.max(0, cropBox.y), cropBox.h)
                    }}
                  />

                  {/* Crop Bounding Box Outline */}
                  <div
                    className="absolute border border-white shadow-[0_0_0_1px_rgba(0,0,0,0.6)] pointer-events-none"
                    style={{
                      left: cropBox.x,
                      top: cropBox.y,
                      width: cropBox.w,
                      height: cropBox.h
                    }}
                  >
                    {/* 3x3 Rule-of-Thirds Grid */}
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                      <div className="border-r border-b border-white/40 border-dashed" />
                      <div className="border-r border-b border-white/40 border-dashed" />
                      <div className="border-b border-white/40 border-dashed" />
                      <div className="border-r border-b border-white/40 border-dashed" />
                      <div className="border-r border-b border-white/40 border-dashed" />
                      <div className="border-b border-white/40 border-dashed" />
                      <div className="border-r border-b border-white/40 border-dashed" />
                      <div className="border-r border-b border-white/40 border-dashed" />
                      <div />
                    </div>

                    {/* Corner Handles (Mũi tên 2 chiều chéo) */}
                    <div
                      className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-white border border-black shadow-xs pointer-events-auto cursor-nwse-resize hover:scale-125 transition-transform"
                      title="Kéo góc trên-trái"
                    />
                    <div
                      className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-white border border-black shadow-xs pointer-events-auto cursor-nesw-resize hover:scale-125 transition-transform"
                      title="Kéo góc trên-phải"
                    />
                    <div
                      className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-white border border-black shadow-xs pointer-events-auto cursor-nwse-resize hover:scale-125 transition-transform"
                      title="Kéo góc dưới-phải"
                    />
                    <div
                      className="absolute -bottom-1.5 -left-1.5 w-3 h-3 bg-white border border-black shadow-xs pointer-events-auto cursor-nesw-resize hover:scale-125 transition-transform"
                      title="Kéo góc dưới-trái"
                    />

                    {/* Edge Midpoint Handles (Mũi tên 2 chiều trên-dưới & trái-phải) */}
                    <div
                      className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border border-black shadow-xs pointer-events-auto cursor-ns-resize hover:scale-125 transition-transform"
                      title="Kéo viền trên (Trên-Dưới)"
                    />
                    <div
                      className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border border-black shadow-xs pointer-events-auto cursor-ns-resize hover:scale-125 transition-transform"
                      title="Kéo viền dưới (Trên-Dưới)"
                    />
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -left-1.5 w-3 h-3 bg-white border border-black shadow-xs pointer-events-auto cursor-ew-resize hover:scale-125 transition-transform"
                      title="Kéo viền trái (Trái-Phải)"
                    />
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -right-1.5 w-3 h-3 bg-white border border-black shadow-xs pointer-events-auto cursor-ew-resize hover:scale-125 transition-transform"
                      title="Kéo viền phải (Trái-Phải)"
                    />
                  </div>
                </div>
              )}

              {showGrid && (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    backgroundImage: `linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px)`,
                    backgroundSize: '20px 20px'
                  }}
                />
              )}
            </div>
          )}

          {/* Floating Tool Options for Brush & Shapes & Eraser */}
          {(activeTool === 'brush' || activeTool === 'shape' || activeTool === 'eraser') && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-surface/95 border border-default rounded-xl px-3 py-1.5 shadow-xl flex items-center gap-2.5 backdrop-blur z-30 text-xs text-primary">
              {activeTool === 'shape' && (
                <div className="flex items-center gap-1 mr-1">
                  {[
                    { id: 'pen', icon: Paintbrush, label: 'Nét vẽ' },
                    { id: 'line', icon: Minus, label: 'Thẳng' },
                    { id: 'arrow', icon: ArrowUpRight, label: 'Mũi tên' },
                    { id: 'rect', icon: Square, label: 'Chữ nhật' },
                    { id: 'circle', icon: Circle, label: 'Tròn' }
                  ].map((sh) => {
                    const ShIcon = sh.icon;
                    return (
                      <button
                        key={sh.id}
                        onClick={() => setDrawShape(sh.id as any)}
                        title={sh.label}
                        className={`p-1.5 rounded-lg transition-colors ${
                          drawShape === sh.id ? 'btn-primary' : 'bg-subtle text-secondary hover:text-primary'
                        }`}
                      >
                        <ShIcon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                  <label className="flex items-center gap-1 text-[11px] text-secondary ml-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={drawFill}
                      onChange={(e) => setDrawFill(e.target.checked)}
                      className="rounded"
                    />
                    Tô
                  </label>
                </div>
              )}

              {/* Stroke / Eraser Size */}
              <div className="flex items-center gap-1.5">
                <span className="text-secondary text-[11px] whitespace-nowrap">
                  {activeTool === 'eraser' ? 'Cỡ tẩy:' : 'Nét:'}
                </span>
                <input
                  type="range"
                  min="1"
                  max="60"
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-16 slider-minimal"
                />
                <span className="font-mono text-primary text-[11px] w-6 text-right">{brushSize}px</span>
              </div>

              {/* Color Picker for Brush / Shape */}
              {activeTool !== 'eraser' && (
                <div className="flex items-center gap-1.5 border-l border-default pl-2">
                  <input
                    type="color"
                    value={brushColor}
                    onChange={(e) => setBrushColor(e.target.value)}
                    className="w-5 h-5 rounded-md border border-default bg-transparent cursor-pointer"
                  />
                  <div className="flex items-center gap-1">
                    {['#FFFFFF', '#000000', '#EF4444', '#F97316', '#EAB308', '#22C55E', '#3B82F6'].map((c) => (
                      <button
                        key={c}
                        onClick={() => setBrushColor(c)}
                        style={{ backgroundColor: c }}
                        className="w-3.5 h-3.5 rounded border border-default shadow-xs"
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Floating Contextual Bar for Selected Elements */}
          {selectedIds.length > 0 && activeTool === 'select' && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-surface/95 border border-default rounded-xl px-2.5 py-1.5 shadow-xl flex items-center gap-1.5 backdrop-blur z-30 text-xs text-primary">
              <span className="font-mono text-[11px] text-secondary px-1">
                {selectedIds.length} đã chọn
              </span>
              <div className="h-4 w-px bg-border-default" />
              <button
                onClick={handleBatchCopy}
                title="Sao chép các đối tượng đã chọn (Ctrl+C)"
                className="p-1.5 rounded-lg hover:bg-surface-hover text-secondary hover:text-primary"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleBatchCut}
                title="Cắt các đối tượng đã chọn (Ctrl+X)"
                className="p-1.5 rounded-lg hover:bg-surface-hover text-secondary hover:text-primary"
              >
                <Scissors className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleBatchDuplicate}
                title="Nhân đôi các đối tượng (Ctrl+D)"
                className="p-1.5 rounded-lg hover:bg-surface-hover text-secondary hover:text-primary"
              >
                <CopyPlus className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleAlignSelected('centerH')}
                title="Căn giữa Canvas theo chiều ngang"
                className="p-1.5 rounded-lg hover:bg-surface-hover text-secondary hover:text-primary"
              >
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleBatchDelete}
                title="Xóa các đối tượng đã chọn (Delete / Backspace)"
                className="p-1.5 rounded-lg bg-red-600/80 hover:bg-red-500 text-white"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setSelectedIds([])}
                title="Bỏ chọn (Esc)"
                className="p-1.5 rounded-lg text-secondary hover:text-primary"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Floating Contextual Bar for Crop Mode */}
          {activeTool === 'crop' && cropBox && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-surface/95 border border-default rounded-xl px-3 py-1.5 shadow-xl flex items-center gap-1.5 backdrop-blur z-20 text-xs">
              <span className="text-[11px] font-medium text-secondary">Tỷ lệ:</span>
              {(['free', '1:1', '4:3', '16:9', '9:16', '3:2'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    setCropAspect(r);
                    if (!cropBox) return;
                    if (r === 'free') return;
                    const ratioMap: Record<string, number> = {
                      '1:1': 1,
                      '4:3': 4 / 3,
                      '16:9': 16 / 9,
                      '9:16': 9 / 16,
                      '3:2': 3 / 2
                    };
                    const targetRatio = ratioMap[r] || 1;
                    const maxW = origDimensions.w;
                    const maxH = origDimensions.h;
                    let nw = cropBox.w;
                    let nh = nw / targetRatio;
                    if (cropBox.y + nh > maxH) {
                      nh = maxH - cropBox.y;
                      nw = nh * targetRatio;
                    }
                    if (cropBox.x + nw > maxW) {
                      nw = maxW - cropBox.x;
                      nh = nw / targetRatio;
                    }
                    setCropBox({
                      ...cropBox,
                      w: Math.max(30, Math.round(nw)),
                      h: Math.max(30, Math.round(nh))
                    });
                  }}
                  className={`px-2 py-0.5 text-xs rounded font-mono shrink-0 ${
                    cropAspect === r ? 'btn-primary font-semibold' : 'bg-subtle text-secondary hover:text-primary'
                  }`}
                >
                  {r.toUpperCase()}
                </button>
              ))}
              <div className="h-4 w-px bg-border-default mx-1" />
              <button
                onClick={handleApplyCrop}
                title="Áp dụng cắt xén (Enter)"
                className="p-1.5 rounded-lg btn-primary shadow-xs"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                onClick={() => setActiveTool('select')}
                title="Hủy cắt xén (Esc)"
                className="p-1.5 rounded-lg btn-secondary text-secondary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Floating Contextual Bar for Inpaint Mode */}
          {activeTool === 'inpaint' && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-surface/95 border border-default rounded-xl px-3 py-1.5 shadow-xl flex items-center gap-2.5 backdrop-blur z-20 text-xs animate-fade-in">
              <div className="flex items-center gap-1.5 font-semibold text-primary">
                <Wand2 className="w-3.5 h-3.5 text-primary" />
                <span>Xóa vật thể AI</span>
              </div>

              <div className="h-4 w-px bg-border-default" />

              <div className="flex items-center gap-1 bg-subtle p-0.5 rounded-lg border border-default">
                <button
                  type="button"
                  onClick={() => setInpaintMode('paint')}
                  className={`p-1 rounded transition-colors ${
                    inpaintMode === 'paint' ? 'btn-primary shadow-xs' : 'text-secondary hover:text-primary'
                  }`}
                  title="Cọ tô chọn vùng cần xóa"
                >
                  <Paintbrush className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setInpaintMode('erase')}
                  className={`p-1 rounded transition-colors ${
                    inpaintMode === 'erase' ? 'btn-primary shadow-xs' : 'text-secondary hover:text-primary'
                  }`}
                  title="Tẩy bớt vùng chọn"
                >
                  <Eraser className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-muted">Cỡ cọ:</span>
                <input
                  type="range"
                  min="6"
                  max="80"
                  value={inpaintBrushSize}
                  onChange={(e) => setInpaintBrushSize(Number(e.target.value))}
                  className="w-16 accent-primary cursor-pointer"
                />
                <span className="font-mono text-[10px] text-secondary w-5 text-right">{inpaintBrushSize}</span>
              </div>

              <div className="flex items-center gap-1">
                <span className="text-[11px] text-muted">Viền:</span>
                <select
                  value={inpaintDilate}
                  onChange={(e) => setInpaintDilate(Number(e.target.value))}
                  className="px-1 py-0.5 bg-subtle border border-default rounded text-[10px] text-primary focus:outline-hidden cursor-pointer"
                  title="Mở rộng biên mask xóa sạch bóng đổ"
                >
                  <option value={0}>0px</option>
                  <option value={2}>+2px</option>
                  <option value={4}>+4px</option>
                  <option value={8}>+8px</option>
                </select>
              </div>

              {maskHasContent && (
                <button
                  type="button"
                  onClick={handleClearMask}
                  title="Xóa trắng toàn bộ nét cọ đã vẽ"
                  className="px-2 py-1 text-[11px] rounded-lg bg-subtle hover:bg-surface border border-default text-secondary hover:text-red-400 transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <Trash2 className="w-3 h-3 shrink-0" />
                  <span className="whitespace-nowrap">Xóa cọ</span>
                </button>
              )}

              <div className="h-4 w-px bg-border-default" />

              <button
                type="button"
                onClick={handleExecuteInpaint}
                disabled={isApplyingInpaint || !maskHasContent}
                title="Xóa vật thể trong vùng chọn và tái tạo nền"
                className="py-1 px-2.5 text-xs font-medium rounded-lg cursor-pointer shadow-md btn-primary flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed transition-all shrink-0"
              >
                {isApplyingInpaint ? (
                  <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="whitespace-nowrap font-medium">Xóa ngay</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleClearMask();
                  setActiveTool('select');
                }}
                title="Đóng công cụ (Esc)"
                className="p-1 rounded-lg text-secondary hover:text-primary hover:bg-surface-hover"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Resizable Divider Handle (only if inspector visible) */}
        {showInspector && (
          <div
            onMouseDown={(e) => {
              setIsResizingInspector(true);
              resizeStartInspectorX.current = e.clientX;
              startInspectorWidth.current = inspectorWidth;
            }}
            className={`w-1.5 hover:w-2 bg-border-default hover:bg-border-strong cursor-col-resize transition-all z-20 shrink-0 ${
              isResizingInspector ? 'bg-border-strong w-2' : ''
            }`}
            title="Kéo để thay đổi độ rộng bảng điều khiển"
          />
        )}

        {/* Right Inspector & Properties Panel */}
        {showInspector && (
          <div
            style={{ width: `${inspectorWidth}px` }}
            className="border-l border-default bg-surface flex flex-col shrink-0 min-w-[240px]"
          >
            {/* Top Tabs */}
            <div className="flex flex-wrap border-b border-default text-[11px] p-1 gap-0.5 bg-subtle">
              <button
                onClick={() => setActiveRightTab('adjust')}
                className={`shrink-0 py-1.5 px-2 rounded-md text-center transition-all whitespace-nowrap text-[11px] ${
                  activeRightTab === 'adjust' ? 'btn-primary font-medium shadow-xs' : 'text-secondary hover:text-primary hover:bg-surface-hover'
                }`}
                title="Chỉnh sửa Ánh sáng & Màu sắc"
              >
                Ánh sáng
              </button>
              <button
                onClick={() => setActiveRightTab('hsl')}
                className={`shrink-0 py-1.5 px-2 rounded-md text-center transition-all whitespace-nowrap text-[11px] ${
                  activeRightTab === 'hsl' ? 'btn-primary font-medium shadow-xs' : 'text-secondary hover:text-primary hover:bg-surface-hover'
                }`}
                title="Đồ thị chỉnh màu HSL đường chéo"
              >
                Đồ thị HSL
              </button>
              <button
                onClick={() => setActiveRightTab('text')}
                className={`shrink-0 py-1.5 px-2 rounded-md text-center transition-all whitespace-nowrap text-[11px] ${
                  activeRightTab === 'text' ? 'btn-primary font-medium shadow-xs' : 'text-secondary hover:text-primary hover:bg-surface-hover'
                }`}
                title="Văn bản & Đóng dấu Watermark"
              >
                Văn bản
              </button>
              <button
                onClick={() => setActiveRightTab('layers')}
                className={`shrink-0 py-1.5 px-2 rounded-md text-center transition-all whitespace-nowrap text-[11px] ${
                  activeRightTab === 'layers' ? 'btn-primary font-medium shadow-xs' : 'text-secondary hover:text-primary hover:bg-surface-hover'
                }`}
                title="Quản lý Lớp"
              >
                Lớp
              </button>
              <button
                onClick={() => setActiveRightTab('palette')}
                className={`shrink-0 py-1.5 px-2 rounded-md text-center transition-all whitespace-nowrap text-[11px] ${
                  activeRightTab === 'palette' ? 'btn-primary font-medium shadow-xs' : 'text-secondary hover:text-primary hover:bg-surface-hover'
                }`}
                title="Bảng màu & Hút màu"
              >
                Màu sắc
              </button>
              <button
                onClick={() => setActiveRightTab('history')}
                className={`shrink-0 py-1.5 px-2 rounded-md text-center transition-all whitespace-nowrap text-[11px] ${
                  activeRightTab === 'history' ? 'btn-primary font-medium shadow-xs' : 'text-secondary hover:text-primary hover:bg-surface-hover'
                }`}
                title="Lịch sử thao tác"
              >
                Lịch sử
              </button>
              <button
                onClick={() => setActiveRightTab('ai')}
                className={`shrink-0 py-1.5 px-2 rounded-md text-center transition-all whitespace-nowrap text-[11px] flex items-center justify-center gap-1 font-semibold ${
                  activeRightTab === 'ai' ? 'btn-primary font-medium shadow-xs' : 'text-secondary hover:text-primary hover:bg-surface-hover'
                }`}
                title="Chỉnh sửa & Xóa vật thể bằng AI"
              >
                <Sparkles className="w-3 h-3" />
                <span>AI Studio</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
              {/* Tab 1: Adjustments & Style Filter Cards */}
              {activeRightTab === 'adjust' && (
                <div className="space-y-4 text-xs">
                  {/* BỘ LỌC PHONG CÁCH */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-secondary">
                        BỘ LỌC PHONG CÁCH
                      </span>
                      <button
                        onClick={() => applyPreset('none')}
                        className="text-[11px] text-muted hover:text-primary underline whitespace-nowrap"
                      >
                        Đặt lại
                      </button>
                    </div>

                    {/* Notice if adjusting selected image element */}
                    {selectedImageElement && (
                      <div className="mb-2 p-1.5 bg-subtle border border-default rounded-md text-[10px] text-secondary flex items-center justify-between">
                        <span>Đang chỉnh: <strong>{selectedImageElement.name || 'Ảnh lớp đã chọn'}</strong></span>
                        <button onClick={() => setSelectedIds([])} className="text-primary hover:underline">Về ảnh gốc</button>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2">
                      {STYLE_FILTERS.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => applyPreset(p.id)}
                          className={`flex flex-col rounded-lg border transition-all p-1 text-center group cursor-pointer ${
                            activePreset === p.id
                              ? 'border-strong bg-subtle shadow-xs'
                              : 'border-default bg-surface hover:bg-subtle'
                          }`}
                        >
                          <div className="w-full aspect-square rounded-md overflow-hidden bg-canvas relative mb-1 border border-subtle">
                            <img
                              src={sampleCityImg}
                              alt={p.label}
                              className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                              style={{ filter: p.filter }}
                              loading="lazy"
                            />
                          </div>
                          <span className="text-[10px] font-medium text-primary truncate leading-tight">
                            {p.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* ÁNH SÁNG & ĐỘ TƯƠNG PHẢN */}
                  <div className="space-y-3 pt-2 border-t border-default">
                    <span className="text-xs font-semibold uppercase tracking-wider text-secondary">
                      ÁNH SÁNG & ĐỘ TƯƠNG PHẢN
                    </span>

                    <div>
                      <div className="flex justify-between text-secondary mb-0.5 text-[11px]">
                        <span>Độ sáng (Brightness)</span>
                        <span className="font-mono text-primary">{activeTargetAdjustments.brightness}%</span>
                      </div>
                      <input
                        type="range"
                        min="30"
                        max="200"
                        value={activeTargetAdjustments.brightness}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          updateActiveAdjustments((a) => ({ ...a, brightness: v }));
                        }}
                        className="slider-minimal"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-secondary mb-0.5 text-[11px]">
                        <span>Tương phản (Contrast)</span>
                        <span className="font-mono text-primary">{activeTargetAdjustments.contrast}%</span>
                      </div>
                      <input
                        type="range"
                        min="30"
                        max="200"
                        value={activeTargetAdjustments.contrast}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          updateActiveAdjustments((a) => ({ ...a, contrast: v }));
                        }}
                        className="slider-minimal"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-secondary mb-0.5 text-[11px]">
                        <span>Độ bão hòa (Saturation)</span>
                        <span className="font-mono text-primary">{activeTargetAdjustments.saturation}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="200"
                        value={activeTargetAdjustments.saturation}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          updateActiveAdjustments((a) => ({ ...a, saturation: v }));
                        }}
                        className="slider-minimal"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-secondary mb-0.5 text-[11px]">
                        <span>Độ rực màu (Vibrance)</span>
                        <span className="font-mono text-primary">{activeTargetAdjustments.vibrance > 0 ? `+${activeTargetAdjustments.vibrance}` : activeTargetAdjustments.vibrance}</span>
                      </div>
                      <input
                        type="range"
                        min="-100"
                        max="100"
                        value={activeTargetAdjustments.vibrance}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          updateActiveAdjustments((a) => ({ ...a, vibrance: v }));
                        }}
                        className="slider-minimal"
                      />
                    </div>
                  </div>

                  {/* CÂN BẰNG TRẮNG (COLOR TEMP) */}
                  <div className="space-y-3 pt-2 border-t border-default">
                    <span className="text-xs font-semibold uppercase tracking-wider text-secondary">
                      CÂN BẰNG TRẮNG (COLOR TEMP)
                    </span>

                    <div>
                      <div className="flex justify-between text-secondary mb-0.5 text-[11px]">
                        <span>Nhiệt độ màu (Ấm/Lạnh)</span>
                        <span className="font-mono text-primary">{activeTargetAdjustments.temperature > 0 ? `+${activeTargetAdjustments.temperature}` : activeTargetAdjustments.temperature}</span>
                      </div>
                      <input
                        type="range"
                        min="-100"
                        max="100"
                        value={activeTargetAdjustments.temperature}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          updateActiveAdjustments((a) => ({ ...a, temperature: v }));
                        }}
                        className="slider-minimal"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-secondary mb-0.5 text-[11px]">
                        <span>Sắc thái (Tint Xanh/Hồng)</span>
                        <span className="font-mono text-primary">{activeTargetAdjustments.tint > 0 ? `+${activeTargetAdjustments.tint}` : activeTargetAdjustments.tint}</span>
                      </div>
                      <input
                        type="range"
                        min="-100"
                        max="100"
                        value={activeTargetAdjustments.tint}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          updateActiveAdjustments((a) => ({ ...a, tint: v }));
                        }}
                        className="slider-minimal"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-secondary mb-0.5 text-[11px]">
                        <span>Góc tối (Vignette)</span>
                        <span className="font-mono text-primary">{activeTargetAdjustments.vignette}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={activeTargetAdjustments.vignette}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          updateActiveAdjustments((a) => ({ ...a, vignette: v }));
                        }}
                        className="slider-minimal"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-secondary mb-0.5 text-[11px]">
                        <span>Độ mờ quang học (Blur)</span>
                        <span className="font-mono text-primary">{activeTargetAdjustments.blur}px</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="20"
                        step="0.5"
                        value={activeTargetAdjustments.blur}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          updateActiveAdjustments((a) => ({ ...a, blur: v }));
                        }}
                        className="slider-minimal"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Interactive Diagonal Curves Color Grading */}
              {activeRightTab === 'hsl' && (
                <div className="space-y-2">
                  {selectedImageElement && (
                    <div className="p-1.5 bg-subtle border border-default rounded-md text-[10px] text-secondary flex items-center justify-between">
                      <span>Đang chỉnh đường cong: <strong>{selectedImageElement.name || 'Ảnh đã chọn'}</strong></span>
                      <button onClick={() => setSelectedIds([])} className="text-primary hover:underline">Về ảnh gốc</button>
                    </div>
                  )}
                  <HslAdjustmentGraph
                    adjustments={activeTargetCurves}
                    onChange={updateActiveCurves}
                    onCommitChange={() => pushUndo('Chỉnh màu HSL đường chéo')}
                  />
                </div>
              )}

              {/* Tab 3: Text Editing & Watermark */}
              {activeRightTab === 'text' && (
                <div className="space-y-4 text-xs">
                  {selectedTextEl ? (
                    <div className="p-3 bg-subtle border border-default rounded-xl space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-primary">Tùy chỉnh đoạn chữ</span>
                        <button
                          onClick={handleBatchDelete}
                          className="text-[10px] text-red-500 hover:underline"
                        >
                          Xóa chữ này
                        </button>
                      </div>

                      <div>
                        <label className="text-[10px] text-secondary mb-1 block">Nội dung chữ:</label>
                        <textarea
                          value={selectedTextEl.text || ''}
                          onChange={(e) => updateSelectedElement({ text: e.target.value })}
                          rows={2}
                          className="w-full bg-surface border border-default rounded-lg p-2 text-xs text-primary focus:outline-none"
                          placeholder="Nhập nội dung..."
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-secondary mb-0.5 text-[10px]">
                          <span>Cỡ chữ:</span>
                          <span className="font-mono text-primary">{selectedTextEl.fontSize || 32}px</span>
                        </div>
                        <input
                          type="range"
                          min="12"
                          max="120"
                          value={selectedTextEl.fontSize || 32}
                          onChange={(e) => updateSelectedElement({ fontSize: Number(e.target.value) })}
                          className="slider-minimal"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] text-secondary mb-1 block">Phông chữ:</label>
                        <select
                          value={selectedTextEl.fontFamily || 'Inter'}
                          onChange={(e) => updateSelectedElement({ fontFamily: e.target.value })}
                          className="w-full bg-surface border border-default rounded-lg p-1.5 text-xs text-primary focus:outline-none"
                        >
                          <option value="Inter">Inter</option>
                          <option value="Roboto">Roboto</option>
                          <option value="Arial">Arial</option>
                          <option value="Times New Roman">Times New Roman</option>
                          <option value="Courier New">Courier New</option>
                          <option value="Georgia">Georgia</option>
                          <option value="Impact">Impact</option>
                          <option value="Montserrat">Montserrat</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] text-secondary mb-1 block">Màu chữ:</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={selectedTextEl.color || '#FFFFFF'}
                            onChange={(e) => updateSelectedElement({ color: e.target.value })}
                            className="w-7 h-7 rounded-lg border border-default bg-transparent cursor-pointer"
                          />
                          <div className="flex gap-1 flex-wrap">
                            {['#FFFFFF', '#000000', '#EF4444', '#F97316', '#EAB308', '#22C55E', '#06B6D4', '#3B82F6'].map((c) => (
                              <button
                                key={c}
                                onClick={() => updateSelectedElement({ color: c })}
                                style={{ backgroundColor: c }}
                                className="w-5 h-5 rounded border border-default shadow-xs"
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 pt-1 border-t border-default">
                        <button
                          onClick={() => updateSelectedElement({ fontWeight: selectedTextEl.fontWeight === 'bold' ? 'normal' : 'bold' })}
                          className={`p-1.5 rounded border border-default ${selectedTextEl.fontWeight === 'bold' ? 'btn-primary' : 'bg-surface text-secondary'}`}
                          title="Đậm (Bold)"
                        >
                          <Bold className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => updateSelectedElement({ isItalic: !selectedTextEl.isItalic })}
                          className={`p-1.5 rounded border border-default ${selectedTextEl.isItalic ? 'btn-primary' : 'bg-surface text-secondary'}`}
                          title="Nghiêng (Italic)"
                        >
                          <Italic className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => updateSelectedElement({ textAlign: 'left' })}
                          className={`p-1.5 rounded border border-default ${selectedTextEl.textAlign === 'left' ? 'btn-primary' : 'bg-surface text-secondary'}`}
                          title="Căn trái"
                        >
                          <AlignLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => updateSelectedElement({ textAlign: 'center' })}
                          className={`p-1.5 rounded border border-default ${selectedTextEl.textAlign === 'center' ? 'btn-primary' : 'bg-surface text-secondary'}`}
                          title="Căn giữa"
                        >
                          <AlignCenter className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => updateSelectedElement({ textAlign: 'right' })}
                          className={`p-1.5 rounded border border-default ${selectedTextEl.textAlign === 'right' ? 'btn-primary' : 'bg-surface text-secondary'}`}
                          title="Căn phải"
                        >
                          <AlignRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => updateSelectedElement({ hasShadow: !selectedTextEl.hasShadow })}
                          className={`px-2 py-1 rounded border border-default text-[10px] font-medium ${selectedTextEl.hasShadow ? 'btn-primary' : 'bg-surface text-secondary'}`}
                          title="Đổ bóng chữ"
                        >
                          Bóng
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-subtle border border-default rounded-xl text-center space-y-2">
                      <p className="text-secondary text-[11px]">Chưa chọn đoạn chữ nào trên hình</p>
                      <button
                        onClick={() => {
                          setActiveTool('text');
                          setStatusMessage('Nhấp lên ảnh để đặt đoạn chữ mới');
                        }}
                        className="btn-primary text-xs py-1.5 px-3 rounded-lg shadow-xs inline-flex items-center gap-1.5"
                      >
                        <Type className="w-3.5 h-3.5" /> Thêm chữ mới (T)
                      </button>
                    </div>
                  )}

                  {/* Overarching Watermark Section */}
                  <div className="bg-subtle p-3 rounded-xl border border-default space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-secondary flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-primary" /> Bản quyền toàn ảnh (Watermark)
                      </span>
                      <input
                        type="checkbox"
                        checked={watermark.enabled}
                        onChange={(e) => setWatermark((w) => ({ ...w, enabled: e.target.checked }))}
                        className="rounded cursor-pointer"
                      />
                    </div>

                    {watermark.enabled && (
                      <div className="space-y-2.5 pt-1">
                        <div>
                          <label className="text-[11px] text-secondary mb-1 block">Nội dung đóng dấu:</label>
                          <input
                            type="text"
                            value={watermark.text}
                            onChange={(e) => setWatermark((w) => ({ ...w, text: e.target.value }))}
                            className="w-full bg-surface border border-default rounded px-2.5 py-1 text-xs text-primary"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] text-secondary block mb-0.5">Cỡ chữ (px):</label>
                            <input
                              type="number"
                              min="10"
                              max="120"
                              value={watermark.fontSize}
                              onChange={(e) => setWatermark((w) => ({ ...w, fontSize: Number(e.target.value) }))}
                              className="w-full bg-surface border border-default rounded px-2 py-1 text-xs"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] text-secondary block mb-0.5">Độ mờ (%):</label>
                            <input
                              type="number"
                              min="10"
                              max="100"
                              value={watermark.opacity}
                              onChange={(e) => setWatermark((w) => ({ ...w, opacity: Number(e.target.value) }))}
                              className="w-full bg-surface border border-default rounded px-2 py-1 text-xs"
                            />
                          </div>
                        </div>

                        <label className="flex items-center justify-between text-secondary cursor-pointer pt-1">
                          <span>Lặp dấu chéo toàn ảnh (Tiled Pattern)</span>
                          <input
                            type="checkbox"
                            checked={watermark.isTiled}
                            onChange={(e) => setWatermark((w) => ({ ...w, isTiled: e.target.checked }))}
                            className="rounded"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 4: Layers Management & Multi-Image Reordering */}
              {activeRightTab === 'layers' && (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-secondary">Danh sách các lớp</span>
                    <button
                      onClick={handleAddPhoto}
                      className="p-1 px-2 rounded btn-secondary text-primary text-[11px] flex items-center gap-1"
                      title="Thêm ảnh hoặc nhãn dán làm lớp mới"
                    >
                      <ImagePlus className="w-3.5 h-3.5" /> Thêm ảnh
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {/* Base Raster Image */}
                    <div
                      onClick={() => setSelectedIds([])}
                      className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer border transition-all ${
                        selectedIds.length === 0 ? 'bg-subtle border-strong shadow-xs' : 'bg-surface border-default hover:bg-subtle'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <ImageIcon className="w-3.5 h-3.5 text-muted shrink-0" />
                        <span className="truncate font-medium text-primary">Nền ảnh gốc (Base)</span>
                      </div>
                      <span className="text-[10px] text-muted font-mono">Gốc</span>
                    </div>

                    {/* Added Image Layers and Elements with Reordering */}
                    {elements.slice().reverse().map((el, revIdx) => {
                      const origIdx = elements.length - 1 - revIdx;
                      const isSelected = selectedIds.includes(el.id);

                      return (
                        <div
                          key={el.id}
                          onClick={() => {
                            setSelectedIds([el.id]);
                            if (el.type === 'text') setActiveRightTab('text');
                            else if (el.type === 'image') setActiveRightTab('adjust');
                          }}
                          className={`flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer border transition-all ${
                            isSelected
                              ? 'bg-subtle border-strong shadow-xs'
                              : 'bg-surface border-default hover:bg-subtle'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            {el.type === 'image' ? (
                              <ImagePlus className="w-3.5 h-3.5 text-primary shrink-0" />
                            ) : el.type === 'text' ? (
                              <Type className="w-3.5 h-3.5 text-primary shrink-0" />
                            ) : (
                              <Square className="w-3.5 h-3.5 text-muted shrink-0" />
                            )}
                            <span className="truncate text-primary">
                              {el.name || (el.type === 'text' ? el.text || 'Đoạn chữ' : `Lớp ${el.type}`)}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                moveElementOrder(el.id, 'up');
                              }}
                              disabled={origIdx === elements.length - 1}
                              title="Đưa lên trên (Ra trước)"
                              className="p-1 rounded hover:bg-surface-hover text-secondary hover:text-primary disabled:opacity-20"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                moveElementOrder(el.id, 'down');
                              }}
                              disabled={origIdx === 0}
                              title="Đưa xuống dưới (Ra sau)"
                              className="p-1 rounded hover:bg-surface-hover text-secondary hover:text-primary disabled:opacity-20"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setElements((prev) => prev.filter((item) => item.id !== el.id));
                                setSelectedIds((prev) => prev.filter((id) => id !== el.id));
                                pushUndo('Xóa lớp');
                              }}
                              className="p-1 rounded hover:bg-surface-hover text-muted hover:text-red-500"
                              title="Xóa lớp này"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tab 5: Palette & Color Sampling */}
              {activeRightTab === 'palette' && (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-secondary">Bảng màu trích xuất</span>
                    <button
                      onClick={handleExtractPalette}
                      className="text-[11px] text-primary hover:underline flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> Trích xuất từ ảnh
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {extractedPalette.map((color, idx) => (
                      <div
                        key={idx}
                        onClick={() => {
                          copyColorCode(color, `pal_${idx}`);
                          setBrushColor(color);
                        }}
                        className="p-1.5 rounded-lg bg-surface border border-default hover:border-strong cursor-pointer flex items-center justify-between group"
                        title="Nhấp để sao chép mã màu"
                      >
                        <div className="w-4 h-4 rounded shadow shrink-0" style={{ backgroundColor: color }} />
                        <span className="font-mono text-[9px] text-secondary truncate ml-1">{color}</span>
                      </div>
                    ))}
                  </div>

                  {sampledColor && (
                    <div className="pt-2 border-t border-default space-y-2">
                      <span className="text-xs font-semibold text-secondary">Điểm lấy mẫu gần nhất:</span>
                      <div className="bg-subtle p-2.5 rounded-xl border border-default flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-8 h-8 rounded-lg border border-default shadow-xs shrink-0"
                            style={{ backgroundColor: sampledColor.hex }}
                          />
                          <div className="text-xs space-y-0.5 min-w-0">
                            <div className="font-mono font-semibold text-primary flex items-center gap-1.5">
                              <span>{sampledColor.hex}</span>
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(sampledColor.hex);
                                  setCopiedKey('sampled-hex');
                                  setTimeout(() => setCopiedKey(null), 1500);
                                  setStatusMessage(`Đã chép mã màu ${sampledColor.hex} vào clipboard!`);
                                }}
                                title="Sao chép mã màu Hex"
                                className="p-1 hover:bg-surface-hover rounded text-secondary hover:text-primary transition-colors cursor-pointer"
                              >
                                {copiedKey === 'sampled-hex' ? (
                                  <Check className="w-3.5 h-3.5 text-green-500" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                            <div className="font-mono text-[10px] text-secondary">{sampledColor.rgb}</div>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setBrushColor(sampledColor.hex);
                            setStatusMessage(`Đã chọn mã ${sampledColor.hex} làm màu cọ vẽ & hình khối!`);
                          }}
                          className="btn-secondary px-2.5 py-1 rounded-md text-[11px] font-medium shrink-0 cursor-pointer hover:bg-surface-hover transition-colors"
                          title="Tái sử dụng màu này cho cọ vẽ & hình khối"
                        >
                          Dùng vẽ
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 6: History Panel */}
              {activeRightTab === 'history' && (
                <div className="space-y-2 text-xs">
                  <span className="text-xs font-semibold uppercase tracking-wider text-secondary">Lịch sử các bước thao tác</span>
                  <div className="space-y-1 max-h-64 overflow-y-auto">
                    {historyList.map((step, idx) => (
                      <div
                        key={idx}
                        className="px-2.5 py-1.5 rounded-lg text-xs bg-subtle border border-default flex items-center gap-2 text-secondary"
                      >
                        <span className="w-4 font-mono text-[10px] text-muted">{idx + 1}</span>
                        <span className="truncate">{step}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 7: AI Studio (Object Removal & Prompt-based Generative Editing) */}
              {activeRightTab === 'ai' && (
                <div className="space-y-4 text-xs animate-fade-in">
                  {/* SECTION 1: XÓA VẬT THỂ BẰNG AI */}
                  <div className="p-3 bg-subtle/50 rounded-xl border border-default space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-primary flex items-center gap-1.5 text-xs">
                        <Wand2 className="w-4 h-4 text-primary" /> Xóa vật thể AI (Inpaint)
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-active text-secondary border border-default font-mono">
                        Magic Eraser
                      </span>
                    </div>
                    <p className="text-[11px] text-muted leading-relaxed">
                      Quét trực tiếp lên người, vật thể hoặc chi tiết muốn xóa trên ảnh. AI sẽ tự động tái tạo nền tự nhiên không để lại dấu vết.
                    </p>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTool('inpaint')}
                        title={activeTool === 'inpaint' ? 'Đang bật cọ chọn vùng xóa (M)' : 'Bật cọ quét chọn vùng cần xóa (M)'}
                        className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center justify-center gap-1.5 border ${
                          activeTool === 'inpaint'
                            ? 'btn-primary border-primary shadow-xs'
                            : 'bg-surface hover:bg-subtle border-default text-primary'
                        }`}
                      >
                        <Paintbrush className="w-3.5 h-3.5 shrink-0" />
                        <span className="whitespace-nowrap">{activeTool === 'inpaint' ? 'Đang chọn vùng' : 'Cọ chọn vùng'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleClearMask}
                        disabled={!maskHasContent}
                        title="Xóa toàn bộ nét cọ đã vẽ trên ảnh"
                        className="py-1.5 px-3 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center justify-center gap-1.5 border border-default bg-surface hover:bg-subtle text-secondary hover:text-red-400 disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="whitespace-nowrap">Xóa cọ</span>
                      </button>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-default">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-secondary">Cỡ nét cọ:</span>
                        <span className="font-mono text-[11px] text-muted">{inpaintBrushSize}px</span>
                      </div>
                      <input
                        type="range"
                        min="6"
                        max="80"
                        value={inpaintBrushSize}
                        onChange={(e) => setInpaintBrushSize(Number(e.target.value))}
                        className="w-full accent-primary cursor-pointer"
                      />

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-secondary">Mở rộng viền bóng:</span>
                        <select
                          value={inpaintDilate}
                          onChange={(e) => setInpaintDilate(Number(e.target.value))}
                          className="px-2 py-1 bg-surface border border-default rounded text-[11px] text-primary focus:outline-hidden cursor-pointer"
                        >
                          <option value={0}>0px (Chuẩn)</option>
                          <option value={2}>+2px (Mềm mại)</option>
                          <option value={4}>+4px (Khuyên dùng)</option>
                          <option value={8}>+8px (Bao quát)</option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-secondary">Thuật toán:</span>
                        <select
                          value={inpaintAlgo}
                          onChange={(e) => setInpaintAlgo(e.target.value as any)}
                          className="px-2 py-1 bg-surface border border-default rounded text-[11px] text-primary focus:outline-hidden cursor-pointer"
                        >
                          <option value="telea">Telea (Mượt mà)</option>
                          <option value="ns">Navier-Stokes (Sắc nét)</option>
                          <option value="hybrid">Hybrid (Chi tiết cao)</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={handleExecuteInpaint}
                        disabled={isApplyingInpaint || !maskHasContent}
                        title="Thực hiện xóa vật thể và tự động tái tạo nền"
                        className="w-full py-2 mt-2 font-medium rounded-lg cursor-pointer shadow-md btn-primary flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-xs"
                      >
                        {isApplyingInpaint ? (
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="whitespace-nowrap font-medium">
                          {maskHasContent ? 'Thực hiện xóa vật thể AI' : 'Hãy quét chọn vùng trên ảnh'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* SECTION 2: CHỈNH SỬA BẰNG CÂU LỆNH AI (PROMPT-BASED EDIT) */}
                  <div className="p-3 bg-subtle/50 rounded-xl border border-default space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-primary flex items-center gap-1.5 text-xs">
                        <Sparkles className="w-4 h-4 text-accent" /> Chỉnh sửa AI theo Câu lệnh
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/10 text-accent border border-accent/20 font-mono">
                        Prompt Edit
                      </span>
                    </div>
                    <p className="text-[11px] text-muted leading-relaxed">
                      Nhập mô tả bằng tiếng Việt hoặc tiếng Anh để AI chuyển đổi phong cách hoặc tái tạo hình ảnh.
                    </p>

                    <textarea
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      rows={3}
                      placeholder="VD: Chuyển thành phong cách anime hoạt hình, hoặc biến thành tranh sơn dầu..."
                      className="w-full text-xs p-2.5 bg-surface border border-default rounded-lg text-primary focus:outline-hidden focus:border-strong resize-y leading-relaxed"
                    />

                    {/* Quick Prompt chips */}
                    <div className="space-y-1.5">
                      <span className="text-[10px] text-muted block">Gợi ý phong cách nhanh:</span>
                      <div className="flex flex-wrap gap-1">
                        {[
                          { label: '🌸 Anime Nhật Bản', prompt: 'Chuyển ảnh thành phong cách anime hoạt hình Makoto Shinkai' },
                          { label: '🎨 Tranh sơn dầu', prompt: 'Biến ảnh thành tranh sơn dầu nghệ thuật ấn tượng' },
                          { label: '✏️ Phác họa chì', prompt: 'Chuyển thành tranh phác họa chì nghệ thuật sắc nét' },
                          { label: '🌆 Cyberpunk Neon', prompt: 'Hiệu ứng ánh sáng Cyberpunk Neon tương lai rực rỡ' },
                          { label: '🎞️ Cổ điển Vintage', prompt: 'Phong cách ảnh chụp màu phim vintage cổ điển thập niên 90' },
                          { label: '☀️ Hoàng hôn ấm áp', prompt: 'Tăng cường ánh sáng hoàng hôn ấm áp và rực rỡ' }
                        ].map((item, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setAiPrompt(item.prompt)}
                            className="text-[10px] px-2 py-0.5 rounded bg-surface hover:bg-subtle border border-default text-secondary hover:text-primary transition-colors cursor-pointer"
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Target scope toggle */}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-secondary">Phạm vi áp dụng:</span>
                      <div className="flex items-center gap-1 bg-subtle p-0.5 rounded-lg border border-default text-[10px]">
                        <button
                          type="button"
                          onClick={() => setAiApplyToMaskOnly(false)}
                          className={`px-2 py-0.5 rounded transition-colors ${
                            !aiApplyToMaskOnly ? 'btn-primary font-semibold' : 'text-secondary hover:text-primary'
                          }`}
                        >
                          Toàn bộ ảnh
                        </button>
                        <button
                          type="button"
                          onClick={() => setAiApplyToMaskOnly(true)}
                          className={`px-2 py-0.5 rounded transition-colors ${
                            aiApplyToMaskOnly ? 'btn-primary font-semibold' : 'text-secondary hover:text-primary'
                          }`}
                          title="Chỉ áp dụng trong vùng cọ vẽ"
                        >
                          Vùng chọn mask
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleExecuteAiEdit('prompt_edit')}
                      disabled={isApplyingAiEdit || !aiPrompt.trim()}
                      title="Chuyển đổi phong cách hình ảnh theo câu lệnh AI"
                      className="w-full py-2 rounded-lg font-medium cursor-pointer shadow-md btn-primary flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-xs"
                    >
                      {isApplyingAiEdit ? (
                        <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="whitespace-nowrap font-medium">Áp dụng chỉnh sửa bằng AI</span>
                    </button>
                  </div>

                  {/* SECTION 3: BỘ CÔNG CỤ AI 1-CLICK (RETOUCH & AUTO ENHANCE) */}
                  <div className="p-3 bg-subtle/50 rounded-xl border border-default space-y-2.5">
                    <span className="font-semibold text-primary block text-xs">
                      Bộ công cụ AI 1-Click (Tối ưu & Nghệ thuật)
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => handleExecuteAiEdit('auto_enhance')}
                        disabled={isApplyingAiEdit}
                        title="Tự động tối ưu AI: Cân bằng sáng tối, phục hồi chi tiết LAB CLAHE"
                        className="py-2 px-2.5 rounded-lg bg-surface hover:bg-subtle border border-default hover:border-strong transition-all flex items-center gap-2 cursor-pointer text-left disabled:opacity-50"
                      >
                        <Sparkles className="w-4 h-4 text-accent shrink-0" />
                        <span className="text-[11px] font-medium text-primary truncate whitespace-nowrap">Tự động tối ưu</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleExecuteAiEdit('smart_sharp')}
                        disabled={isApplyingAiEdit}
                        title="Làm nét thông minh: Phục hồi độ sắc nét viền không làm vỡ hạt"
                        className="py-2 px-2.5 rounded-lg bg-surface hover:bg-subtle border border-default hover:border-strong transition-all flex items-center gap-2 cursor-pointer text-left disabled:opacity-50"
                      >
                        <Maximize2 className="w-4 h-4 text-blue-400 shrink-0" />
                        <span className="text-[11px] font-medium text-primary truncate whitespace-nowrap">Làm nét nét ảnh</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleExecuteAiEdit('denoise')}
                        disabled={isApplyingAiEdit}
                        title="Khử nhiễu ảnh AI: Làm sạch nhiễu hạt ISO cao, mịn màng tự nhiên"
                        className="py-2 px-2.5 rounded-lg bg-surface hover:bg-subtle border border-default hover:border-strong transition-all flex items-center gap-2 cursor-pointer text-left disabled:opacity-50"
                      >
                        <Eraser className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="text-[11px] font-medium text-primary truncate whitespace-nowrap">Khử nhiễu AI</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleExecuteAiEdit('remove_bg')}
                        disabled={isApplyingAiEdit}
                        title="Tách nền thông minh: Tách nền trong suốt bằng mô hình AI rembg"
                        className="py-2 px-2.5 rounded-lg bg-surface hover:bg-subtle border border-default hover:border-strong transition-all flex items-center gap-2 cursor-pointer text-left disabled:opacity-50"
                      >
                        <Scissors className="w-4 h-4 text-pink-400 shrink-0" />
                        <span className="text-[11px] font-medium text-primary truncate whitespace-nowrap">Tách nền AI</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleExecuteAiEdit('style_anime')}
                        disabled={isApplyingAiEdit}
                        title="Phong cách Anime: Cel-shading và viền vẽ hoạt hình rực rỡ"
                        className="py-2 px-2.5 rounded-lg bg-surface hover:bg-subtle border border-default hover:border-strong transition-all flex items-center gap-2 cursor-pointer text-left disabled:opacity-50"
                      >
                        <Paintbrush className="w-4 h-4 text-primary shrink-0" />
                        <span className="text-[11px] font-medium text-primary truncate whitespace-nowrap">Ảnh Anime</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleExecuteAiEdit('style_oil')}
                        disabled={isApplyingAiEdit}
                        title="Tranh sơn dầu: Mô phỏng nét cọ vẽ sơn dầu ấn tượng"
                        className="py-2 px-2.5 rounded-lg bg-surface hover:bg-subtle border border-default hover:border-strong transition-all flex items-center gap-2 cursor-pointer text-left disabled:opacity-50"
                      >
                        <Circle className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="text-[11px] font-medium text-primary truncate whitespace-nowrap">Tranh sơn dầu</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Status Bar */}
      <div className="h-7 border-t border-default bg-surface px-3 flex items-center justify-between text-[11px] text-secondary shrink-0 font-mono overflow-hidden">
        <div className="flex items-center gap-4 truncate">
          <span>Kích thước: {origDimensions.w > 0 ? `${origDimensions.w} × ${origDimensions.h} px` : 'Chưa có ảnh'}</span>
          <span>Con trỏ: X: {cursorPos.x}, Y: {cursorPos.y}</span>
          {statusMessage && <span className="text-emerald-500 font-sans truncate">{statusMessage}</span>}
        </div>
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <span>V (Chọn), C (Cắt), M (Xóa vật thể AI), B (Cọ vẽ), T (Chữ), Cuộn chuột / Ctrl+Cuộn (Thu phóng), Space+Kéo (Span)</span>
        </div>
      </div>

      {/* New Blank Canvas Modal with Icon on Top, Text Below */}
      {showNewCanvasModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-surface border border-default rounded-2xl p-5 w-full max-w-md shadow-2xl space-y-4 text-primary">
            <h3 className="text-base font-semibold text-primary flex items-center gap-2">
              <Plus className="w-5 h-5 text-primary" /> Tạo Canvas trống mới
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-secondary block mb-1.5">Khung hình tiêu chuẩn (Presets):</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'FHD (1920 × 1080)', w: 1920, h: 1080 },
                    { label: 'HD (1280 × 720)', w: 1280, h: 720 },
                    { label: 'Vuông (1080 × 1080)', w: 1080, h: 1080 },
                    { label: 'TikTok/Reels (1080 × 1920)', w: 1080, h: 1920 },
                    { label: 'Facebook (1200 × 630)', w: 1200, h: 630 },
                    { label: 'Tiêu chuẩn (800 × 600)', w: 800, h: 600 }
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      onClick={() => {
                        setNewCanvasW(preset.w);
                        setNewCanvasH(preset.h);
                      }}
                      className={`p-2 rounded-lg text-left border font-mono text-[11px] transition-all ${
                        newCanvasW === preset.w && newCanvasH === preset.h
                          ? 'btn-primary font-semibold'
                          : 'bg-subtle border-default text-secondary hover:bg-surface-hover'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-secondary block mb-1">Chiều rộng (px):</label>
                  <input
                    type="number"
                    value={newCanvasW}
                    onChange={(e) => setNewCanvasW(Number(e.target.value))}
                    className="w-full bg-subtle border border-default rounded-lg px-2.5 py-1.5 text-primary text-xs"
                  />
                </div>
                <div>
                  <label className="text-secondary block mb-1">Chiều cao (px):</label>
                  <input
                    type="number"
                    value={newCanvasH}
                    onChange={(e) => setNewCanvasH(Number(e.target.value))}
                    className="w-full bg-subtle border border-default rounded-lg px-2.5 py-1.5 text-primary text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-secondary block mb-1">Màu nền khởi tạo:</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'white', label: 'Nền trắng' },
                    { id: 'dark', label: 'Nền tối' },
                    { id: 'transparent', label: 'Trong suốt' }
                  ].map((bg) => (
                    <button
                      key={bg.id}
                      onClick={() => setNewCanvasBg(bg.id as any)}
                      className={`py-1.5 rounded-lg text-center text-xs border ${
                        newCanvasBg === bg.id
                          ? 'btn-primary font-semibold'
                          : 'bg-subtle border-default text-secondary hover:bg-surface-hover'
                      }`}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Confirmation buttons: Icon on top, text below for Create Canvas button */}
            <div className="flex justify-end items-center gap-3 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setShowNewCanvasModal(false)}>
                Hủy
              </Button>
              <button
                onClick={handleCreateNewCanvas}
                className="btn-primary flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-medium shadow-md hover:scale-105 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo Canvas</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resize Modal */}
      {showResizeModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-surface border border-default rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4 text-primary">
            <h3 className="text-base font-semibold text-primary flex items-center gap-2">
              <Scaling className="w-5 h-5 text-primary" /> Đổi kích thước ảnh
            </h3>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-secondary block mb-1">Chiều rộng (Width px):</label>
                  <input
                    type="number"
                    value={resizeTargetW}
                    onChange={(e) => {
                      const nw = Number(e.target.value);
                      setResizeTargetW(nw);
                      if (lockAspect && origDimensions.w > 0) {
                        setResizeTargetH(Math.round((nw * origDimensions.h) / origDimensions.w));
                      }
                    }}
                    className="w-full bg-subtle border border-default rounded-lg px-2.5 py-1.5 text-primary text-xs"
                  />
                </div>
                <div>
                  <label className="text-secondary block mb-1">Chiều cao (Height px):</label>
                  <input
                    type="number"
                    value={resizeTargetH}
                    onChange={(e) => {
                      const nh = Number(e.target.value);
                      setResizeTargetH(nh);
                      if (lockAspect && origDimensions.h > 0) {
                        setResizeTargetW(Math.round((nh * origDimensions.w) / origDimensions.h));
                      }
                    }}
                    className="w-full bg-subtle border border-default rounded-lg px-2.5 py-1.5 text-primary text-xs"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-secondary cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={lockAspect}
                  onChange={(e) => setLockAspect(e.target.checked)}
                  className="rounded"
                />
                Khóa tỷ lệ khung hình (Keep Aspect Ratio)
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setShowResizeModal(false)}>
                Hủy
              </Button>
              <Button size="sm" onClick={handleApplyResize} className="btn-primary">
                <Check className="w-4 h-4 mr-1.5" /> Áp dụng đổi cỡ
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Export Modal with Icon on Top, Text Below for Confirm Button */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-surface border border-default rounded-2xl p-5 w-full max-w-md shadow-2xl space-y-4 text-primary">
            <h3 className="text-base font-semibold text-primary flex items-center gap-2">
              <Download className="w-5 h-5 text-primary" /> Xuất tệp hình ảnh
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-secondary block mb-1">Định dạng xuất:</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['png', 'jpeg', 'webp'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      onClick={() => setExportFormat(fmt)}
                      className={`py-2 rounded-lg font-semibold uppercase ${
                        exportFormat === fmt
                          ? 'btn-primary shadow-xs'
                          : 'bg-subtle border border-default text-secondary hover:bg-surface-hover'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              {exportFormat !== 'png' && (
                <div>
                  <div className="flex justify-between text-secondary mb-1">
                    <span>Chất lượng nén:</span>
                    <span className="font-mono text-primary">{exportQuality}%</span>
                  </div>
                  <input
                    type="range"
                    min="20"
                    max="100"
                    value={exportQuality}
                    onChange={(e) => setExportQuality(Number(e.target.value))}
                    className="slider-minimal"
                  />
                </div>
              )}

              <div>
                <div className="flex justify-between text-secondary mb-1">
                  <span>Tỷ lệ xuất (Scale):</span>
                  <span className="font-mono text-primary">{exportScale}% ({Math.round((origDimensions.w * exportScale) / 100)} × {Math.round((origDimensions.h * exportScale) / 100)} px)</span>
                </div>
                <input
                  type="range"
                  min="25"
                  max="200"
                  step="25"
                  value={exportScale}
                  onChange={(e) => setExportScale(Number(e.target.value))}
                  className="slider-minimal"
                />
              </div>
            </div>

            {/* Icon on Top, Text Below for Confirm Export Button */}
            <div className="flex justify-end items-center gap-3 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setShowExportModal(false)}>
                Hủy
              </Button>
              <button
                onClick={handleExport}
                className="btn-primary flex flex-col items-center justify-center px-4 py-2 rounded-xl text-xs font-medium shadow-md hover:scale-105 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4 mb-0.5" />
                <span>Xác nhận xuất</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
