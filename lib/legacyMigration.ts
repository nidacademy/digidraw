import { convertToExcalidrawElements, ROUNDNESS } from '@excalidraw/excalidraw';
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { LegacyWhiteboardElement, LegacyWhiteboardProject, WhiteboardProject } from '@/types/whiteboard';

const STROKE_WIDTH = { thin: 1, bold: 2, 'extra-bold': 4 } as const;

function toSkeleton(el: LegacyWhiteboardElement): ExcalidrawElementSkeleton | null {
  const common = {
    x: el.x,
    y: el.y,
    angle: el.angle || 0,
    strokeColor: el.strokeColor || '#1e1e1e',
    backgroundColor: el.fillStyle === 'transparent' ? 'transparent' : el.backgroundColor || 'transparent',
    fillStyle: el.fillStyle === 'transparent' ? 'solid' : el.fillStyle,
    strokeWidth: STROKE_WIDTH[el.strokeWidth] ?? 2,
    strokeStyle: el.strokeStyle || 'solid',
    roughness: el.roughness ?? 1,
    opacity: el.opacity ?? 100,
  };
  const label = el.text ? { label: { text: el.text, fontSize: el.fontSize || 16 } } : {};

  switch (el.type) {
    case 'rectangle':
    case 'sticky':
    case 'server':
    case 'api':
    case 'client':
      return { type: 'rectangle', ...common, width: el.width, height: el.height,
        roundness: { type: ROUNDNESS.ADAPTIVE_RADIUS }, ...label } as ExcalidrawElementSkeleton;
    case 'ellipse':
    case 'db':
    case 'cloud':
      return { type: 'ellipse', ...common, width: el.width, height: el.height, ...label } as ExcalidrawElementSkeleton;
    case 'diamond':
      return { type: 'diamond', ...common, width: el.width, height: el.height, ...label } as ExcalidrawElementSkeleton;
    case 'text':
      return { type: 'text', x: el.x, y: el.y, text: el.text || '', fontSize: el.fontSize || 20,
        strokeColor: common.strokeColor } as ExcalidrawElementSkeleton;
    case 'arrow':
    case 'line':
    case 'pencil': {
      const pts = el.points && el.points.length > 1 ? el.points : [{ x: 0, y: 0 }, { x: el.width, y: el.height }];
      return {
        type: el.type === 'arrow' ? 'arrow' : 'line',
        ...common,
        backgroundColor: 'transparent',
        points: pts.map(p => [p.x, p.y]),
        ...(el.type === 'arrow' ? label : {}),
      } as unknown as ExcalidrawElementSkeleton;
    }
    default:
      return null; // selection / hand / eraser / laser are tools, not content
  }
}

export function migrateLegacyElements(elements: LegacyWhiteboardElement[]): ExcalidrawElement[] {
  const skeletons = elements.map(toSkeleton).filter((s): s is ExcalidrawElementSkeleton => s !== null);
  return convertToExcalidrawElements(skeletons);
}

/** True when a stored project still uses the pre-Excalidraw element format. */
export function isLegacyProject(p: unknown): p is LegacyWhiteboardProject {
  const proj = p as { viewState?: unknown; elements?: { type?: string; version?: number }[] };
  if (!proj || !Array.isArray(proj.elements)) return false;
  if (proj.elements.length === 0) return 'viewState' in (proj as object);
  // Excalidraw elements always carry a numeric `version`.
  return proj.elements.some(el => typeof el.version !== 'number');
}

export function migrateLegacyProject(p: LegacyWhiteboardProject): WhiteboardProject {
  const { viewState: _viewState, elements, ...rest } = p;
  return { ...rest, elements: migrateLegacyElements(elements) };
}

/** Accepts current or legacy project arrays (e.g. from a backup file). */
export function normalizeProjects(projects: unknown[]): WhiteboardProject[] {
  return projects
    .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object' && 'id' in p)
    .map(p => (isLegacyProject(p) ? migrateLegacyProject(p) : (p as unknown as WhiteboardProject)));
}
