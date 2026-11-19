/**
 * Fit-to-content width for wrapped text boxes.
 *
 * Excalidraw has two kinds of free text:
 * - auto-resize text (typed with the Text tool): one line per line break, the
 *   box always fits. Nothing to do.
 * - fixed-width text (after a horizontal resize, and the AI Pen's paragraphs):
 *   wraps at the box width and keeps that width, so short lines leave empty
 *   space (on the left for right-aligned Arabic, on the right for English).
 *
 * For fixed-width text we keep the width the user chose as the WRAP width
 * (`customData.fitMaxW`) and shrink the visible box to the longest wrapped line
 * (`customData.fitW`). A manual resize changes the box away from `fitW`, which
 * becomes the new wrap width. While a box is being edited it is widened back to
 * its wrap width, so typing wraps where the user expects.
 *
 * Wrapping and measuring go through Excalidraw's own code (restoreElements with
 * refreshDimensions), so the result matches what the editor draws for Arabic,
 * English and mixed text.
 */
import { restoreElements } from '@excalidraw/excalidraw';
import type { ExcalidrawElement, ExcalidrawTextElement } from '@excalidraw/excalidraw/element/types';

type El = ExcalidrawElement;
type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** Below this much empty space a box is left alone (avoids 1px jitter). */
const SLACK = 1;

const bump = <T extends El>(el: T, patch: Partial<Mutable<T>>): T =>
  ({ ...el, ...patch, version: el.version + 1, versionNonce: Math.floor(Math.random() * 2 ** 31), updated: Date.now() }) as T;

export const isFittable = (el: El): el is ExcalidrawTextElement =>
  el.type === 'text' && !el.isDeleted && !el.containerId && el.autoResize === false && el.angle === 0;

/** x that keeps the box's anchor edge (left, right or centre, from textAlign) when its width changes. */
function anchoredX(el: ExcalidrawTextElement, nextWidth: number) {
  if (el.textAlign === 'right') return el.x + el.width - nextWidth;
  if (el.textAlign === 'center') return el.x + (el.width - nextWidth) / 2;
  return el.x;
}

/**
 * Wrap `el`'s text at `maxW` and measure it: returns the wrapped text, the
 * longest line's width and the height, all as Excalidraw computes them.
 */
export function measureWrapped(el: ExcalidrawTextElement, maxW: number): { text: string; width: number; height: number } {
  const source = el.originalText || el.text;
  const [wrapped] = restoreElements(
    [{ ...el, text: source, originalText: source, autoResize: false, width: maxW, containerId: null } as El],
    null,
    // refreshDimensions only runs together with repairBindings (restoreElements returns early otherwise).
    { refreshDimensions: true, repairBindings: true },
  ) as ExcalidrawTextElement[];
  // The same wrapped lines, measured as auto-resize text: width = longest line.
  const [probe] = restoreElements([{ ...wrapped, autoResize: true } as El], null, { refreshDimensions: true, repairBindings: true }) as ExcalidrawTextElement[];
  return { text: wrapped.text, width: Math.min(maxW, Math.ceil(probe.width) + 1), height: wrapped.height };
}

/** A fixed-width text element wrapped at `maxW` and shrunk to its content (new element, not yet in the scene). */
export function fitTextElement(el: ExcalidrawTextElement, maxW: number): ExcalidrawTextElement {
  const m = measureWrapped(el, maxW);
  return {
    ...el,
    autoResize: false,
    text: m.text,
    width: m.width,
    height: m.height,
    x: anchoredX(el, m.width),
    customData: { ...(el.customData ?? {}), fitMaxW: maxW, fitW: m.width },
  } as ExcalidrawTextElement;
}

/** The wrap width of a fitted box: the user's chosen width, or its current width if it was resized since. */
function wrapWidth(el: ExcalidrawTextElement): number {
  const maxW = Number(el.customData?.fitMaxW);
  const fitW = Number(el.customData?.fitW);
  if (!maxW || !fitW || Math.abs(el.width - fitW) > 0.5) return el.width; // new, or resized by hand
  return maxW;
}

/**
 * One fitting pass over the scene. `editingId` is the text being edited: it is
 * widened to its wrap width instead of fitted. `skip` holds element ids whose
 * current version was already handled. Returns the changed elements, or null.
 */
export function fitScene(elements: readonly El[], editingId: string | null, seen: Map<string, number>): El[] | null {
  const changed = new Map<string, El>();
  for (const el of elements) {
    if (!isFittable(el)) continue;

    if (el.id === editingId) {
      const maxW = Number(el.customData?.fitMaxW);
      if (maxW && el.width < maxW - 0.5 && Math.abs(el.width - Number(el.customData?.fitW)) <= 0.5) {
        changed.set(el.id, bump(el, { x: anchoredX(el, maxW), width: maxW, customData: { ...el.customData, fitW: maxW } }));
      }
      continue;
    }
    if (seen.get(el.id) === el.version) continue;

    const maxW = wrapWidth(el);
    const fitted = fitTextElement(el, maxW);
    const same =
      Math.abs(fitted.width - el.width) <= SLACK &&
      Math.abs(fitted.height - el.height) <= SLACK &&
      fitted.text === el.text &&
      el.customData?.fitMaxW === maxW;
    if (same) {
      seen.set(el.id, el.version);
      continue;
    }
    changed.set(el.id, bump(el, fitted));
  }
  if (!changed.size) return null;
  for (const el of changed.values()) seen.set(el.id, el.version);
  return elements.map(el => changed.get(el.id) ?? el);
}
