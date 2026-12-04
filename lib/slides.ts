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
 * a row. Frames whose name starts with a number ("1 - مقدمة") form one numbered
 * set and follow their numbers, so a right-to-left course strip presents in order
 * even next to unnumbered frames. Each walkthrough (frames tagged with the same
 * `customData.skairoDeck`) is its own set, so two walkthroughs don't interleave.
 *
 * Every unnumbered frame and every set is placed by the box around all of it:
 * groups whose boxes share height form a row, read left to right; rows go top to
 * bottom. So a diagram, the walkthrough made from it beside it and a second
 * walkthrough further right play in that order.
 */
export function orderSlides(elements: readonly ExcalidrawElement[]): ExcalidrawElement[] {
  const frames = elements.filter(el => !el.isDeleted && (el.type === 'frame' || el.type === 'magicframe'));
  const page = [...frames].sort((a, b) => (Math.abs(a.y - b.y) > 120 ? a.y - b.y : a.x - b.x));
  const groups: { frames: ExcalidrawElement[]; x1: number; y1: number; y2: number }[] = [];
  const sets = new Map<string, ExcalidrawElement[]>();
  for (const f of page) {
    if (slideNumber(f) === null) {
      groups.push({ frames: [f], x1: f.x, y1: f.y, y2: f.y + f.height });
      continue;
    }
    const key = deckOf(f) ?? '';
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key)!.push(f);
  }
  for (const set of sets.values()) {
    groups.push({
      // Stable sort: equal numbers keep their page order.
      frames: [...set].sort((a, b) => slideNumber(a)! - slideNumber(b)!),
      x1: Math.min(...set.map(f => f.x)),
      y1: Math.min(...set.map(f => f.y)),
      y2: Math.max(...set.map(f => f.y + f.height)),
    });
  }
  // Rows: taken from the top; a group joins the row when it overlaps the row's
  // height by at least half of the shorter of the two.
  groups.sort((a, b) => a.y1 - b.y1 || a.x1 - b.x1);
  const rows: { y1: number; y2: number; items: typeof groups }[] = [];
  for (const g of groups) {
    const row = rows.find(r => Math.min(r.y2, g.y2) - Math.max(r.y1, g.y1) >= Math.min(r.y2 - r.y1, g.y2 - g.y1) / 2);
    if (row) {
      row.items.push(g);
      row.y1 = Math.min(row.y1, g.y1);
      row.y2 = Math.max(row.y2, g.y2);
    } else rows.push({ y1: g.y1, y2: g.y2, items: [g] });
  }
  return rows.flatMap(r => r.items.sort((a, b) => a.x1 - b.x1).flatMap(g => g.frames));
}
