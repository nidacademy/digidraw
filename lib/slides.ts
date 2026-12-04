import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';

/** The leading number of a frame name ("3 - Summary" → 3), if any. */
const slideNumber = (el: ExcalidrawElement) => {
  const name = 'name' in el && typeof el.name === 'string' ? el.name : '';
  const m = name.match(/^\s*(\d+)/);
  return m ? Number(m[1]) : null;
};

/** The walkthrough a frame belongs to (`customData.skairoDeck`), if any. */
const deckOf = (el: ExcalidrawElement) => {
  const d = (el.customData as { skairoDeck?: unknown } | undefined)?.skairoDeck;
  return typeof d === 'string' ? d : null;
};

/**
 * Slide order. Frames read like a page: top-to-bottom rows, left-to-right within
 * a row. Frames whose name starts with a number ("1 - مقدمة") follow their numbers
 * instead, as one block where the first of them sits, so a right-to-left course
 * strip presents in order even next to unnumbered frames. Each walkthrough
 * (frames tagged with the same `customData.skairoDeck`) is its own numbered block,
 * so two walkthroughs on one board don't interleave.
 */
export function orderSlides(elements: readonly ExcalidrawElement[]): ExcalidrawElement[] {
  const frames = elements.filter(el => !el.isDeleted && (el.type === 'frame' || el.type === 'magicframe'));
  const page = [...frames].sort((a, b) => (Math.abs(a.y - b.y) > 120 ? a.y - b.y : a.x - b.x));
  const blockOf = (f: ExcalidrawElement) => (slideNumber(f) === null ? null : (deckOf(f) ?? ''));
  const blocks = new Map<string, ExcalidrawElement[]>();
  for (const f of page) {
    const key = blockOf(f);
    if (key === null) continue;
    if (!blocks.has(key)) blocks.set(key, []);
    blocks.get(key)!.push(f);
  }
  if (!blocks.size) return page;
  const out: ExcalidrawElement[] = [];
  for (const f of page) {
    const key = blockOf(f);
    if (key === null) out.push(f);
    else if (blocks.get(key)![0] === f) {
      // Stable sort: equal numbers keep their page order.
      out.push(...[...blocks.get(key)!].sort((a, b) => slideNumber(a)! - slideNumber(b)!));
    }
  }
  return out;
}
