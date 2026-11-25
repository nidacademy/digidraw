import { CaptureUpdateAction, getCommonBounds, restoreElements, viewportCoordsToSceneCoords } from '@excalidraw/excalidraw';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { ExcalidrawImperativeAPI, LibraryItem } from '@excalidraw/excalidraw/types';
import { realignNidRows } from '@/lib/nidStyle';

const randomId = () => Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8);
const randomInt = () => Math.floor(Math.random() * 2 ** 31);

/**
 * Copy library elements with fresh ids, keeping every internal reference
 * (groups, bound text, arrow bindings, frames) pointing at the copies.
 */
export function cloneWithNewIds(elements: readonly ExcalidrawElement[], dx: number, dy: number): ExcalidrawElement[] {
  const ids = new Map<string, string>();
  const groups = new Map<string, string>();
  const newId = (id: string) => {
    if (!ids.has(id)) ids.set(id, randomId());
    return ids.get(id)!;
  };
  const newGroup = (id: string) => {
    if (!groups.has(id)) groups.set(id, randomId());
    return groups.get(id)!;
  };
  elements.forEach(el => newId(el.id));
  const remap = (id: string | null | undefined) => (id && ids.has(id) ? ids.get(id)! : null);

  return elements.map(el => {
    // Element unions are readonly and vary per type; build the copy loosely.
    const copy = { ...el } as Record<string, unknown> & { [k: string]: unknown };
    copy.id = newId(el.id);
    copy.x = el.x + dx;
    copy.y = el.y + dy;
    copy.seed = randomInt();
    copy.version = 1;
    copy.versionNonce = randomInt();
    copy.updated = Date.now();
    copy.groupIds = el.groupIds.map(newGroup);
    copy.frameId = remap(el.frameId);
    copy.boundElements = el.boundElements
      ? el.boundElements.filter(b => ids.has(b.id)).map(b => ({ ...b, id: ids.get(b.id)! }))
      : null;
    if ('containerId' in el) copy.containerId = remap(el.containerId);
    if ('startBinding' in el && el.startBinding) {
      const target = remap(el.startBinding.elementId);
      copy.startBinding = target ? { ...el.startBinding, elementId: target } : null;
    }
    if ('endBinding' in el && el.endBinding) {
      const target = remap(el.endBinding.elementId);
      copy.endBinding = target ? { ...el.endBinding, elementId: target } : null;
    }
    return copy as unknown as ExcalidrawElement;
  });
}

/** Insert a library item at the centre of the current view and select it. Undoable. */
export function insertLibraryItem(api: ExcalidrawImperativeAPI, item: LibraryItem) {
  const elements = item.elements.filter(el => !el.isDeleted);
  if (!elements.length) return;
  const appState = api.getAppState();
  const center = viewportCoordsToSceneCoords(
    { clientX: appState.offsetLeft + appState.width / 2, clientY: appState.offsetTop + appState.height / 2 },
    appState,
  );
  const [minX, minY, maxX, maxY] = getCommonBounds(elements);
  const cloned = cloneWithNewIds(elements, center.x - (minX + maxX) / 2, center.y - (minY + maxY) / 2);
  // Library items were measured when they were made, maybe before the font loaded:
  // measure the text again and re-space multi-colour rows (`realignNidRows`).
  const measured = restoreElements(cloned, null, { refreshDimensions: true, repairBindings: true });
  const created = realignNidRows(measured) ?? measured;

  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), ...created],
    appState: {
      selectedElementIds: Object.fromEntries(created.map(el => [el.id, true])) as Record<string, true>,
    },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}
