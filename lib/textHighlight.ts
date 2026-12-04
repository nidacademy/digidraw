/**
 * Text highlight (the format bar's highlighter): Excalidraw text has no
 * background, so a free text gets a borderless filled rectangle behind it,
 * grouped with it and tagged `customData.skairoHighlightFor = <text id>`.
 * `syncHighlights` (run from an `api.onChange` effect in ArchEditor) keeps the
 * box around its text as the text is typed, restyled, moved or rotated, and
 * deletes it with the text. A text inside a shape highlights the shape's fill.
 */
import { convertToExcalidrawElements } from '@excalidraw/excalidraw';
import type { ExcalidrawElement, ExcalidrawTextElement } from '@excalidraw/excalidraw/element/types';

type El = ExcalidrawElement;
type Mutable<T> = { -readonly [K in keyof T]: T[K] };

export const HIGHLIGHT_KEY = 'skairoHighlightFor';

/** Text colours stay readable on these (Excalidraw's light background tones). */
export const HIGHLIGHT_COLORS = ['#ffec99', '#ffd8a8', '#ffc9c9', '#fcc2d7', '#d0bfff', '#a5d8ff', '#96f2d7', '#b2f2bb', '#e9ecef'];

const bump = <T extends El>(el: T, patch: Partial<Mutable<T>>): T =>
  ({ ...el, ...patch, version: el.version + 1, versionNonce: Math.floor(Math.random() * 2 ** 31), updated: Date.now() }) as T;

const highlightTarget = (el: El): string | undefined => {
  const v = el.customData?.[HIGHLIGHT_KEY];
  return typeof v === 'string' ? v : undefined;
};

/** Where the highlight of `t` goes: the text box plus a little room. */
function boxFor(t: ExcalidrawTextElement) {
  const px = Math.round(t.fontSize * 0.3);
  const py = Math.round(t.fontSize * 0.12);
  return { x: t.x - px, y: t.y - py, width: t.width + 2 * px, height: t.height + 2 * py, angle: t.angle };
}

/** The highlight colour of a text (its box, or its shape's fill), or null. */
export function highlightColor(elements: readonly El[], text: ExcalidrawTextElement): string | null {
  if (text.containerId) {
    const c = elements.find(e => e.id === text.containerId);
    return c && !c.isDeleted && c.backgroundColor !== 'transparent' ? c.backgroundColor : null;
  }
  const box = elements.find(e => !e.isDeleted && highlightTarget(e) === text.id);
  return box ? box.backgroundColor : null;
}

/** Sets (color) or removes (null) the highlight of each text in `ids`. Returns the new scene. */
export function setHighlight(elements: readonly El[], ids: ReadonlySet<string>, color: string | null): El[] {
  const out: El[] = [];
  const containers = new Set(
    elements.filter(e => ids.has(e.id) && e.type === 'text' && (e as ExcalidrawTextElement).containerId).map(e => (e as ExcalidrawTextElement).containerId!),
  );
  const boxes = new Map(elements.filter(e => !e.isDeleted && highlightTarget(e)).map(e => [highlightTarget(e)!, e]));

  for (const el of elements) {
    if (containers.has(el.id)) {
      out.push(bump(el, { backgroundColor: color ?? 'transparent', fillStyle: 'solid' }));
      continue;
    }
    const target = highlightTarget(el);
    if (target && ids.has(target)) {
      // Existing box: recolour it, or remove it and its group from the text.
      out.push(color ? bump(el, { backgroundColor: color }) : bump(el, { isDeleted: true }));
      continue;
    }
    if (el.type !== 'text' || !ids.has(el.id) || el.isDeleted) {
      out.push(el);
      continue;
    }
    const t = el as ExcalidrawTextElement;
    if (t.containerId) {
      out.push(t);
      continue;
    }
    const box = boxes.get(t.id);
    if (box) {
      out.push(color ? t : bump(t, { groupIds: t.groupIds.filter(g => g !== box.groupIds[0]) }));
      continue;
    }
    if (!color) {
      out.push(t);
      continue;
    }
    // New box right behind the text, in a group of its own inside the text's groups.
    const groupId = `hl-${Math.random().toString(36).slice(2, 10)}`;
    const [rect] = convertToExcalidrawElements([
      {
        type: 'rectangle',
        ...boxFor(t),
        backgroundColor: color,
        strokeColor: 'transparent',
        fillStyle: 'solid',
        strokeWidth: 1,
        roughness: 0,
        roundness: { type: 3 },
        opacity: t.opacity,
      },
    ]);
    out.push({ ...rect, groupIds: [groupId, ...t.groupIds], frameId: t.frameId, locked: t.locked, customData: { [HIGHLIGHT_KEY]: t.id } } as El);
    out.push(bump(t, { groupIds: [groupId, ...t.groupIds] }));
  }
  return out;
}

/** Keeps every highlight box around its text; null when nothing had to change. */
export function syncHighlights(elements: readonly El[]): El[] | null {
  const byId = new Map(elements.map(e => [e.id, e]));
  let changed = false;
  const next = elements.map(el => {
    const target = highlightTarget(el);
    if (!target || el.isDeleted) return el;
    const t = byId.get(target) as ExcalidrawTextElement | undefined;
    if (!t || t.isDeleted || t.type !== 'text' || t.containerId) {
      changed = true;
      return bump(el, { isDeleted: true });
    }
    const b = boxFor(t);
    const off =
      Math.abs(el.x - b.x) > 0.5 ||
      Math.abs(el.y - b.y) > 0.5 ||
      Math.abs(el.width - b.width) > 0.5 ||
      Math.abs(el.height - b.height) > 0.5 ||
      el.angle !== b.angle ||
      el.opacity !== t.opacity;
    if (!off) return el;
    changed = true;
    return bump(el, { ...b, opacity: t.opacity });
  });
  return changed ? next : null;
}
