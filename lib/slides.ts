import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';

/** The leading number of a frame name ("3 - Summary" → 3), if any. */
const slideNumber = (el: ExcalidrawElement) => {
  const name = 'name' in el && typeof el.name === 'string' ? el.name : '';
  const m = name.match(/^\s*(\d+)/);
  return m ? Number(m[1]) : null;
};

/**
 * Slide order: when every frame name starts with a number ("1 - مقدمة"), follow
 * the numbers, so right-to-left boards present correctly. Otherwise read like a
 * page: top-to-bottom rows, left-to-right within a row.
 */
export function orderSlides(elements: readonly ExcalidrawElement[]): ExcalidrawElement[] {
  const frames = elements.filter(el => !el.isDeleted && (el.type === 'frame' || el.type === 'magicframe'));
  if (frames.length && frames.every(f => slideNumber(f) !== null)) {
    return [...frames].sort((a, b) => slideNumber(a)! - slideNumber(b)!);
  }
  return [...frames].sort((a, b) => (Math.abs(a.y - b.y) > 120 ? a.y - b.y : a.x - b.x));
}

/** The number the next slide should get: after the highest frame number, when every frame is numbered. */
export function nextSlideNumber(elements: readonly ExcalidrawElement[]): number {
  const frames = elements.filter(el => !el.isDeleted && (el.type === 'frame' || el.type === 'magicframe'));
  const numbers = frames.map(slideNumber);
  return frames.length && numbers.every(n => n !== null) ? Math.max(...(numbers as number[])) + 1 : 1;
}

/** A frame's name, or "Slide n". */
export const slideName = (frame: ExcalidrawElement, index: number) =>
  ('name' in frame && typeof frame.name === 'string' && frame.name.trim()) || `Slide ${index + 1}`;

/* ------------------------------ speaker notes ----------------------------- */

/** Speaker notes live on the frame itself (`customData.notes`), so they are saved and backed up with the board. */
export const getNotes = (frame: ExcalidrawElement | undefined): string =>
  typeof frame?.customData?.notes === 'string' ? frame.customData.notes : '';

/** The scene with new notes on the given frames (a fresh version, so autosave picks it up). */
export function withNotes(elements: readonly ExcalidrawElement[], notes: Record<string, string>): ExcalidrawElement[] {
  return elements.map(el => {
    if (!(el.id in notes) || getNotes(el) === notes[el.id]) return el;
    return {
      ...el,
      customData: { ...el.customData, notes: notes[el.id] },
      version: el.version + 1,
      versionNonce: Math.floor(Math.random() * 2 ** 31),
      updated: Date.now(),
    } as ExcalidrawElement;
  });
}

/** The text on a slide, top to bottom: what the AI reads to write the notes. */
export function slideText(elements: readonly ExcalidrawElement[], frame: ExcalidrawElement, max = 1500): string {
  const inside = elements.filter(el => !el.isDeleted && el.type === 'text' && el.frameId === frame.id);
  // Bound labels may not carry the frame id; take them through their container.
  const containers = new Set(elements.filter(el => !el.isDeleted && el.frameId === frame.id).map(el => el.id));
  const bound = elements.filter(
    el => !el.isDeleted && el.type === 'text' && !el.frameId && 'containerId' in el && el.containerId && containers.has(el.containerId),
  );
  const texts = [...inside, ...bound]
    .sort((a, b) => (Math.abs(a.y - b.y) > 20 ? a.y - b.y : a.x - b.x))
    .map(el => ('text' in el ? String(el.text) : '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return [...new Set(texts)].join('\n').slice(0, max);
}

/** Speaking speed for the time estimate (Arabic is spoken a little slower). */
export const wordsPerSecond = (text: string) => (/[؀-ۿ]/.test(text) ? 2.1 : 2.5);
export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;
export const speakSeconds = (text: string) => Math.round(countWords(text) / wordsPerSecond(text));
