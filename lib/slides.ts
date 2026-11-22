import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';

/** The leading number of a frame name ("3 - Summary" → 3), if any. */
const slideNumber = (el: ExcalidrawElement) => {
  const name = 'name' in el && typeof el.name === 'string' ? el.name : '';
  const m = name.match(/^\s*(\d+)/);
  return m ? Number(m[1]) : null;
};

/**
 * Slide order. Frames read like a page: top-to-bottom rows, left-to-right within
 * a row. Frames whose name starts with a number ("1 - مقدمة") follow their numbers
 * instead, as one block where the first of them sits, so a right-to-left course
 * strip presents in order even next to unnumbered frames.
 */
export function orderSlides(elements: readonly ExcalidrawElement[]): ExcalidrawElement[] {
  const frames = elements.filter(el => !el.isDeleted && (el.type === 'frame' || el.type === 'magicframe'));
  const page = [...frames].sort((a, b) => (Math.abs(a.y - b.y) > 120 ? a.y - b.y : a.x - b.x));
  const numbered = page.filter(f => slideNumber(f) !== null);
  if (!numbered.length) return page;
  // Stable sort: equal numbers keep their page order.
  const block = [...numbered].sort((a, b) => slideNumber(a)! - slideNumber(b)!);
  const out: ExcalidrawElement[] = [];
  for (const f of page) {
    if (slideNumber(f) === null) out.push(f);
    else if (f === numbered[0]) out.push(...block);
  }
  return out;
}
