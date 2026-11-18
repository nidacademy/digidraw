import { WhiteboardElement, Point } from '@/types/whiteboard';

export function getElementBounds(element: WhiteboardElement) {
  let minX = element.x;
  let minY = element.y;
  let maxX = element.x + element.width;
  let maxY = element.y + element.height;

  if (element.points && element.points.length > 0) {
    let ptsMinX = Infinity;
    let ptsMinY = Infinity;
    let ptsMaxX = -Infinity;
    let ptsMaxY = -Infinity;
    for (const p of element.points) {
      ptsMinX = Math.min(ptsMinX, p.x);
      ptsMinY = Math.min(ptsMinY, p.y);
      ptsMaxX = Math.max(ptsMaxX, p.x);
      ptsMaxY = Math.max(ptsMaxY, p.y);
    }
    minX = element.x + ptsMinX;
    minY = element.y + ptsMinY;
    maxX = element.x + ptsMaxX;
    maxY = element.y + ptsMaxY;
  }

  return {
    minX: Math.min(minX, maxX),
    minY: Math.min(minY, maxY),
    maxX: Math.max(minX, maxX),
    maxY: Math.max(minY, maxY),
    width: Math.abs(maxX - minX),
    height: Math.abs(maxY - minY),
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

export function hitTestElement(x: number, y: number, element: WhiteboardElement): boolean {
  const bounds = getElementBounds(element);
  const padding = 8;
  return (
    x >= bounds.minX - padding &&
    x <= bounds.maxX + padding &&
    y >= bounds.minY - padding &&
    y <= bounds.maxY + padding
  );
}

export function getSelectionBoundingBox(elements: WhiteboardElement[]) {
  if (elements.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    const b = getElementBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}
