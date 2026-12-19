/**
 * Shared Canvas Navigation and Coordinate Utilities
 * Handles coordinate conversions, cursor-centered zooming, and pan gestures
 * for Image Studio, Diagram Studio, and Timeline views.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ViewportState {
  zoom: number;
  pan: Point;
}

/**
 * Converts screen/mouse client coordinates into canvas viewport coordinates
 */
export function screenToCanvas(
  clientX: number,
  clientY: number,
  canvasRect: DOMRect
): Point {
  return {
    x: clientX - canvasRect.left,
    y: clientY - canvasRect.top,
  };
}

/**
 * Converts screen/mouse client coordinates into document/world coordinates
 * taking current pan and zoom into account.
 */
export function screenToDocument(
  clientX: number,
  clientY: number,
  canvasRect: DOMRect,
  pan: Point,
  zoom: number
): Point {
  const canvasPos = screenToCanvas(clientX, clientY, canvasRect);
  return {
    x: (canvasPos.x - pan.x) / zoom,
    y: (canvasPos.y - pan.y) / zoom,
  };
}

/**
 * Converts document/world coordinates to screen/viewport coordinates
 */
export function documentToScreen(
  docX: number,
  docY: number,
  canvasRect: DOMRect,
  pan: Point,
  zoom: number
): Point {
  return {
    x: docX * zoom + pan.x + canvasRect.left,
    y: docY * zoom + pan.y + canvasRect.top,
  };
}

/**
 * Calculates a new zoom level and adjusted pan offset such that the document point
 * directly beneath the mouse cursor stays anchored at the exact same screen position.
 */
export function calculateZoomAtCursor(
  clientX: number,
  clientY: number,
  canvasRect: DOMRect,
  currentPan: Point,
  currentZoom: number,
  zoomDelta: number,
  minZoom = 0.1,
  maxZoom = 10.0
): ViewportState {
  const newZoom = Math.min(Math.max(currentZoom * (1 + zoomDelta), minZoom), maxZoom);
  if (Math.abs(newZoom - currentZoom) < 0.0001) {
    return { zoom: currentZoom, pan: currentPan };
  }

  // Mouse relative to canvas container
  const mouseX = clientX - canvasRect.left;
  const mouseY = clientY - canvasRect.top;

  // Document coordinate under the mouse before zooming
  const docX = (mouseX - currentPan.x) / currentZoom;
  const docY = (mouseY - currentPan.y) / currentZoom;

  // New pan ensures docX, docY remain at mouseX, mouseY
  const newPanX = mouseX - docX * newZoom;
  const newPanY = mouseY - docY * newZoom;

  return {
    zoom: newZoom,
    pan: { x: newPanX, y: newPanY },
  };
}

/**
 * Fits a document rect into container dimensions with optional padding
 */
export function fitToViewport(
  docWidth: number,
  docHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  padding = 40
): ViewportState {
  if (docWidth <= 0 || docHeight <= 0 || viewportWidth <= 0 || viewportHeight <= 0) {
    return { zoom: 1, pan: { x: 0, y: 0 } };
  }

  const availW = Math.max(viewportWidth - padding * 2, 50);
  const availH = Math.max(viewportHeight - padding * 2, 50);

  const scaleX = availW / docWidth;
  const scaleY = availH / docHeight;
  const zoom = Math.min(scaleX, scaleY, 1.0); // Don't upscale past 100% on initial fit unless requested

  const panX = (viewportWidth - docWidth * zoom) / 2;
  const panY = (viewportHeight - docHeight * zoom) / 2;

  return {
    zoom: Math.round(zoom * 100) / 100,
    pan: { x: Math.round(panX), y: Math.round(panY) },
  };
}

/**
 * Snaps a coordinate value to a grid step
 */
export function snapToGrid(val: number, step = 10): number {
  return Math.round(val / step) * step;
}

/**
 * Calculates 8 resize handle rectangles for any bounding box
 */
export function getBoundingBoxHandles(box: Rect, handleSize = 8): { [key: string]: Rect } {
  const hs = handleSize;
  const half = hs / 2;
  return {
    nw: { x: box.x - half, y: box.y - half, w: hs, h: hs },
    n: { x: box.x + box.w / 2 - half, y: box.y - half, w: hs, h: hs },
    ne: { x: box.x + box.w - half, y: box.y - half, w: hs, h: hs },
    e: { x: box.x + box.w - half, y: box.y + box.h / 2 - half, w: hs, h: hs },
    se: { x: box.x + box.w - half, y: box.y + box.h - half, w: hs, h: hs },
    s: { x: box.x + box.w / 2 - half, y: box.y + box.h - half, w: hs, h: hs },
    sw: { x: box.x - half, y: box.y + box.h - half, w: hs, h: hs },
    w: { x: box.x - half, y: box.y + box.h / 2 - half, w: hs, h: hs },
    rot: { x: box.x + box.w / 2 - half, y: box.y - 24 - half, w: hs, h: hs },
  };
}
