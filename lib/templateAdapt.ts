/**
 * Adaptive library templates (browser only): the template's structure follows
 * the content, its look stays the template's. See lib/templateAdaptPrompt.ts
 * for the model's side.
 *
 * 1. Read the structure. Each page (frame) becomes a tree: a box holds what is
 *    drawn inside it, the frame holds the rest. Among the children of each
 *    box, runs of similar items at even spacing are LISTS:
 *    - column: items one under another (steps, cards, notes, bullet lines);
 *    - row: items side by side, wrapping into more lines when a line is full
 *      (stages, criteria, card grids);
 *    - grid: table rows of text cells (an item is a whole row).
 *    Whatever repeats with every item moves and copies with it: arrows or
 *    lines between neighbours (chain), arrows from one hub to each item (fan),
 *    and companions at the same offset (number badges, row separators).
 *    Charts and drawings whose shapes encode data have no lists (their parts
 *    differ in size), so only their text changes.
 * 2. The model plans the pages, list lengths and texts from that outline.
 * 3. Rebuild: items are removed from the end or added by copying the
 *    template's items in turn (so colours keep cycling), arrows are
 *    reconnected, numbers continue, and everything below a list that changed
 *    moves with it; boxes, panels and frames grow or shrink to fit. The texts
 *    are written, re-measured, and a second pass makes room for text that
 *    grew. Multi-page templates repeat, drop and reorder their pages and are
 *    laid out like the template's own pages.
 */
import { getCommonBounds } from '@excalidraw/excalidraw';
import type { ExcalidrawElement, ExcalidrawTextElement } from '@excalidraw/excalidraw/element/types';
import { cloneWithNewIds } from '@/lib/libraryInsert';
import { applySlots, type SlotPlan } from '@/lib/templateSlots';
import type { FillSlot } from '@/lib/templateFill';
import type { AdaptList, AdaptOutline, AdaptPage, AdaptPageType } from '@/lib/templateAdaptPrompt';

type El = ExcalidrawElement;
type Loose = Record<string, unknown>;
type Box = { x0: number; y0: number; x1: number; y1: number };
type Pt = { x: number; y: number };

const LETTER = /\p{L}/u;
const ARABIC = /[؀-ۿ]/;
const SHAPES = new Set(['rectangle', 'ellipse', 'diamond']);
const LINEAR = new Set(['arrow', 'line']);
/** A bullet, check box or number that starts a list line. */
const MARKED = /^\s*([-–•▪◦●○■□❖➢➤►▸✓✔✗☐☑*→]|\d{1,2}[.):-]|[a-zA-Z][.)])\s/;
const PURE_NUMBER = /^(\s*)(\d{1,3})([.)]?\s*)$/;
const MAX_ITEMS = 14;

/* --------------------------------- geometry -------------------------------- */

const boundsOf = (els: readonly El[]): Box => {
  const [x0, y0, x1, y1] = getCommonBounds(els as El[]);
  return { x0, y0, x1, y1 };
};
const W = (b: Box) => b.x1 - b.x0;
const H = (b: Box) => b.y1 - b.y0;
const area = (b: Box) => Math.max(0, W(b)) * Math.max(0, H(b));
const within = (o: Box, i: Box, tol = 3) => i.x0 >= o.x0 - tol && i.y0 >= o.y0 - tol && i.x1 <= o.x1 + tol && i.y1 <= o.y1 + tol;
const xOverlap = (a: Box, b: Box) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
const yOverlap = (a: Box, b: Box) => Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
const grow = (b: Box, d: number): Box => ({ x0: b.x0 - d, y0: b.y0 - d, x1: b.x1 + d, y1: b.y1 + d });
const inBox = (p: Pt, b: Box) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1;
const union = (bs: Box[]): Box => ({
  x0: Math.min(...bs.map(b => b.x0)),
  y0: Math.min(...bs.map(b => b.y0)),
  x1: Math.max(...bs.map(b => b.x1)),
  y1: Math.max(...bs.map(b => b.y1)),
});
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};
const centre = (b: Box): Pt => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });

/** The first and last point of an arrow or line, in scene coordinates. */
function ends(el: El): [Pt, Pt] {
  const pts = ((el as Loose).points as [number, number][]) ?? [[0, 0]];
  const a = pts[0] ?? [0, 0];
  const b = pts[pts.length - 1] ?? a;
  return [
    { x: el.x + a[0], y: el.y + a[1] },
    { x: el.x + b[0], y: el.y + b[1] },
  ];
}

/** A straight two-point arrow or line from a to b. */
function withEnds(el: El, a: Pt, b: Pt): El {
  return {
    ...el,
    x: a.x,
    y: a.y,
    points: [
      [0, 0],
      [b.x - a.x, b.y - a.y],
    ],
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
    elbowed: false,
    fixedSegments: null,
  } as unknown as El;
}

/* ---------------------------------- scene ---------------------------------- */

/** The elements of one page, editable in place, in their z-order. */
class Scene {
  order: string[];
  map: Map<string, El>;
  constructor(els: readonly El[]) {
    this.order = els.map(e => e.id);
    this.map = new Map(els.map(e => [e.id, e]));
  }
  get(id: string) {
    return this.map.get(id);
  }
  els(ids: Iterable<string>): El[] {
    const out: El[] = [];
    for (const id of ids) {
      const e = this.map.get(id);
      if (e) out.push(e);
    }
    return out;
  }
  set(el: El) {
    this.map.set(el.id, el);
  }
  move(ids: Iterable<string>, dx: number, dy: number) {
    if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return;
    for (const id of new Set(ids)) {
      const e = this.map.get(id);
      if (e) this.map.set(id, { ...e, x: e.x + dx, y: e.y + dy } as El);
    }
  }
  insertAfter(afterId: string | undefined, els: El[]) {
    const at = afterId ? this.order.lastIndexOf(afterId) : -1;
    const ids = els.map(e => e.id);
    if (at < 0) this.order.push(...ids);
    else this.order.splice(at + 1, 0, ...ids);
    for (const e of els) this.map.set(e.id, e);
  }
  remove(ids: Iterable<string>) {
    const gone = new Set(ids);
    if (!gone.size) return;
    this.order = this.order.filter(id => !gone.has(id));
    for (const id of gone) this.map.delete(id);
  }
  list(): El[] {
    return this.order.map(id => this.map.get(id)).filter((e): e is El => !!e);
  }
  /** Drops references to elements that no longer exist (bound arrows, bindings). */
  tidy() {
    for (const id of this.order) {
      const e = this.map.get(id) as Loose & El;
      if (!e) continue;
      let changed = false;
      const next: Loose = { ...e };
      if (Array.isArray(e.boundElements)) {
        const kept = (e.boundElements as { id: string }[]).filter(b => this.map.has(b.id));
        if (kept.length !== e.boundElements.length) {
          next.boundElements = kept;
          changed = true;
        }
      }
      for (const k of ['startBinding', 'endBinding'] as const) {
        const b = e[k] as { elementId?: string } | null | undefined;
        if (b?.elementId && !this.map.has(b.elementId)) {
          next[k] = null;
          changed = true;
        }
      }
      if (e.type === 'text' && e.containerId && !this.map.has(e.containerId as string)) {
        next.containerId = null;
        changed = true;
      }
      if (changed) this.map.set(id, next as unknown as El);
    }
  }
}

/* ----------------------------------- tree ---------------------------------- */

interface Node {
  ids: string[];
  box: Box;
  primary: El;
  /** A box (rectangle, ellipse, diamond) that frames the node: what lies inside it is its child. */
  container: boolean;
  linear: boolean;
  textOnly: boolean;
  children: Node[];
  series: Series[];
  root?: boolean;
  /** Part of a list (as an item, a companion or a connector): the list moves it. */
  claimed?: boolean;
}

interface Item {
  ids: string[];
  /** Where the item's own shapes are (companions and connectors excluded). */
  box: Box;
  members: Node[];
}

interface Series {
  id: string;
  axis: 'column' | 'row' | 'grid';
  items: Item[];
  /** Space between neighbouring items (column and grid: vertical; row: along the line). */
  gap: number;
  /** Rows: the x of each slot of the first line in reading order, the lines' tops, and how many fit in a line. */
  anchors: number[];
  lines: number[];
  cap: number;
  /** The most items it can take: rows with stems or connectors only grow along their line. */
  max: number;
  step: number;
  rowStep: number;
  centred: boolean;
  parentBox: Box;
  /** Connector between item i and i + 1, and from a hub to item i. */
  chain: (string | null)[];
  fan: (string | null)[];
  chainEnds?: { from: Pt; to: Pt };
  fanEnd?: { member: 'start' | 'end'; frac: Pt };
  current: string[];
  box: Box;
}

const fontOf = (n: Node) => {
  const t = n.ids.length ? n.primary : undefined;
  return t && t.type === 'text' ? (t as ExcalidrawTextElement).fontSize : 0;
};

/** The node tree of a page: who is inside which box. */
function buildTree(scene: Scene, ids: string[], rootBox: Box): Node {
  const els = scene.els(ids).filter(e => !e.isDeleted && e.type !== 'frame');
  const byId = new Map(els.map(e => [e.id, e]));
  const keyOf = (e: El): string => {
    if (e.type === 'text' && (e as ExcalidrawTextElement).containerId) {
      const c = byId.get((e as ExcalidrawTextElement).containerId!);
      if (c && c.type !== 'arrow') return keyOf(c);
    }
    return e.groupIds?.length ? `g:${e.groupIds[e.groupIds.length - 1]}` : `e:${e.id}`;
  };
  const groups = new Map<string, El[]>();
  for (const e of els) {
    const k = keyOf(e);
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  const nodes: Node[] = [...groups.values()].map(g => {
    const solid = g.filter(e => e.type !== 'text' && !LINEAR.has(e.type));
    const primary = solid.length ? solid.reduce((a, b) => (area(boundsOf([b])) > area(boundsOf([a])) ? b : a)) : g[0];
    const box = boundsOf(g);
    return {
      ids: g.map(e => e.id),
      box,
      primary,
      container: SHAPES.has(primary.type) && area(boundsOf([primary])) >= 0.75 * area(box),
      linear: g.every(e => LINEAR.has(e.type)),
      textOnly: g.every(e => e.type === 'text'),
      children: [],
      series: [],
    };
  });
  const root: Node = { ids: [], box: rootBox, primary: els[0], container: false, linear: false, textOnly: false, children: [], series: [], root: true };
  const boxes = nodes.filter(n => n.container).sort((a, b) => area(a.box) - area(b.box));
  for (const n of nodes) {
    const parent = boxes.find(c => c !== n && area(c.box) > area(n.box) * 1.05 && within(c.box, n.box));
    (parent ?? root).children.push(n);
  }
  const sortKids = (n: Node) => {
    n.children.sort((a, b) => a.box.y0 - b.box.y0 || a.box.x0 - b.box.x0);
    n.children.forEach(sortKids);
  };
  sortKids(root);
  return root;
}

const allIds = (n: Node): string[] => [...n.ids, ...n.children.filter(c => !c.claimed).flatMap(allIds), ...n.series.flatMap(s => s.current)];
const subtreeIds = (n: Node): string[] => [...n.ids, ...n.children.flatMap(subtreeIds)];
const textsIn = (scene: Scene, ids: Iterable<string>) =>
  scene.els(ids).filter((e): e is ExcalidrawTextElement => e.type === 'text' && LETTER.test((e as ExcalidrawTextElement).text));

/* ---------------------------------- lists ---------------------------------- */

/** Text items in reading order: lines top to bottom, right to left in lines that hold Arabic. */
function reading<T>(items: { v: T; box: Box; text: string; size: number }[]): T[] {
  const byY = [...items].sort((a, b) => a.box.y0 - b.box.y0);
  const lines: (typeof items)[] = [];
  for (const it of byY) {
    const line = lines[lines.length - 1];
    if (line && Math.abs(it.box.y0 - line[0].box.y0) < Math.max(10, it.size * 0.6)) line.push(it);
    else lines.push([it]);
  }
  return lines.flatMap(line => {
    const rtl = line.some(it => ARABIC.test(it.text));
    return [...line].sort((a, b) => (rtl ? b.box.x0 - a.box.x0 : a.box.x0 - b.box.x0));
  }).map(it => it.v);
}

function orderedTexts(scene: Scene, ids: Iterable<string>): ExcalidrawTextElement[] {
  const texts = textsIn(scene, ids);
  return reading(
    texts.map(t => {
      const host = t.containerId ? scene.get(t.containerId) : undefined;
      return { v: t, box: boundsOf([host ?? t]), text: t.text, size: t.fontSize };
    }),
  );
}

/** Finds the lists among the children of `parent` (and inside its boxes). */
function findSeries(scene: Scene, parent: Node, rootBox: Box, next: () => string) {
  for (const c of parent.children) if (c.container && c.children.length) findSeries(scene, c, rootBox, next);
  const pBox = parent.root ? rootBox : parent.box;
  const hasWords = (n: Node) => textsIn(scene, subtreeIds(n)).length > 0;
  const marked = (n: Node) => textsIn(scene, n.ids).some(t => MARKED.test(t.text));
  const cands = parent.children.filter(n => !n.linear && hasWords(n) && area(n.box) < 0.6 * area(pBox));
  const sig = (n: Node) => (n.textOnly ? `t:${fontOf(n)}` : n.container ? `c:${n.primary.type}` : `o:${n.primary.type}:${n.ids.length}`);
  const similar = (a: Node, b: Node) =>
    a.textOnly || (Math.abs(W(a.box) - W(b.box)) <= 0.2 * Math.max(W(a.box), W(b.box)) + 6 && Math.abs(H(a.box) - H(b.box)) <= 0.5 * Math.max(H(a.box), H(b.box)) + 6);
  const clusters: Node[][] = [];
  for (const n of cands) {
    const c = clusters.find(cl => sig(cl[0]) === sig(n) && similar(cl[0], n));
    if (c) c.push(n);
    else clusters.push([n]);
  }
  const used = new Set<Node>();
  const others = (ms: Node[]) => parent.children.filter(c => !c.linear && !ms.includes(c));
  /** No other child sits between two neighbours along the axis. */
  const clear = (a: Node, b: Node, vertical: boolean, ms: Node[]) =>
    !others(ms).some(o =>
      vertical
        ? o.box.y0 >= a.box.y1 - 2 && o.box.y1 <= b.box.y0 + 2 && xOverlap(o.box, union([a.box, b.box])) > 4
        : (o.box.x0 >= Math.min(a.box.x1, b.box.x1) - 2 && o.box.x1 <= Math.max(a.box.x0, b.box.x0) + 2 && yOverlap(o.box, union([a.box, b.box])) > 4),
    );
  const even = (gaps: number[]) => gaps.length > 0 && Math.min(...gaps) >= -2 && Math.max(...gaps) - Math.min(...gaps) <= Math.max(14, 0.5 * median(gaps));

  for (const cl of clusters) {
    if (cl.length < 2) continue;
    const textOnly = cl[0].textOnly;
    const rtl = cl.some(n => textsIn(scene, subtreeIds(n)).some(t => ARABIC.test(t.text)));
    // Lines of items: same top.
    const lines: Node[][] = [];
    for (const n of [...cl].sort((a, b) => a.box.y0 - b.box.y0)) {
      const line = lines.find(l => Math.abs(l[0].box.y0 - n.box.y0) <= 8);
      if (line) line.push(n);
      else lines.push([n]);
    }
    lines.forEach(l => l.sort((a, b) => (rtl ? b.box.x1 - a.box.x1 : a.box.x0 - b.box.x0)));
    const full = lines.filter(l => l.length >= 2);
    const edge = (n: Node) => (rtl ? n.box.x1 : n.box.x0);

    if (full.length >= 2) {
      const widest = full.reduce((a, b) => (b.length > a.length ? b : a));
      const anchors = widest.map(edge);
      const aligned = full.every(l => l.every(n => anchors.some(a => Math.abs(a - edge(n)) <= 12)));
      if (aligned && textOnly && full.every(l => l.length === widest.length)) {
        // A table: an item is a row of cells.
        const rows = full.sort((a, b) => a[0].box.y0 - b[0].box.y0);
        const boxes = rows.map(r => union(r.map(n => n.box)));
        const gaps = boxes.slice(1).map((b, i) => b.y0 - boxes[i].y1);
        if (gaps.every(g => g >= -2)) {
          // A header in another colour stays a fixed row.
          const colour = (r: Node[]) => (r[0].primary as Loose).strokeColor;
          const body = rows.length > 2 && colour(rows[0]) !== colour(rows[1]) ? rows.slice(1) : rows;
          if (add(body, 'grid', median(gaps.length ? gaps : [16]), rtl)) {
            body.flat().forEach(n => used.add(n));
            continue;
          }
        }
      }
      if (aligned && !textOnly) {
        // A card grid: items in reading order, wrapping at the template's number of columns.
        const rows = [...lines].sort((a, b) => a[0].box.y0 - b[0].box.y0);
        const items = rows.flat();
        const tops = rows.map(r => r[0].box.y0);
        const rowGaps = tops.slice(1).map((t, i) => t - tops[i]);
        if (even(rowGaps.map((g, i) => g - H(rows[i][0].box)))) {
          if (add(items.map(n => [n]), 'row', Math.abs((anchors[1] ?? anchors[0]) - anchors[0]) - W(widest[0].box), rtl, { anchors, lines: tops, cap: widest.length, rowStep: median(rowGaps) })) {
            items.forEach(n => used.add(n));
            continue;
          }
        }
      }
    }
    // One line side by side.
    for (const l of lines) {
      if (l.length < 2 || (textOnly && !l.every(marked))) continue;
      const gaps = l.slice(1).map((n, i) => (rtl ? l[i].box.x0 - n.box.x1 : n.box.x0 - l[i].box.x1));
      if (!even(gaps) || !l.slice(1).every((n, i) => clear(l[i], n, false, l))) continue;
      if (add(l.map(n => [n]), 'row', median(gaps), rtl)) l.forEach(n => used.add(n));
    }
    // Columns: one under another, same left (or right, or centre).
    const rest = cl.filter(n => !used.has(n));
    const cols: Node[][] = [];
    for (const n of rest.sort((a, b) => a.box.y0 - b.box.y0)) {
      const col = cols.find(c => {
        const a = c[0].box;
        return Math.abs(a.x0 - n.box.x0) <= 8 || Math.abs(a.x1 - n.box.x1) <= 8 || Math.abs((a.x0 + a.x1) / 2 - (n.box.x0 + n.box.x1) / 2) <= 8;
      });
      if (col) col.push(n);
      else cols.push([n]);
    }
    for (const col of cols) {
      if (col.length < 2 || (textOnly && !col.every(marked))) continue;
      // Split at anything in between that isn't part of the list.
      let run: Node[] = [col[0]];
      const runs: Node[][] = [];
      for (let i = 1; i < col.length; i++) {
        if (clear(col[i - 1], col[i], true, col)) run.push(col[i]);
        else {
          runs.push(run);
          run = [col[i]];
        }
      }
      runs.push(run);
      for (const r of runs) {
        if (r.length < 2) continue;
        const gaps = r.slice(1).map((n, i) => n.box.y0 - r[i].box.y1);
        if (!even(gaps)) continue;
        if (add(r.map(n => [n]), 'column', median(gaps), rtl)) r.forEach(n => used.add(n));
      }
    }
  }

  function add(itemsOf: Node[][], axis: Series['axis'], gap: number, rtl: boolean, row?: { anchors: number[]; lines: number[]; cap: number; rowStep: number }): boolean {
    const items: Item[] = itemsOf.map(ms => ({ members: ms, ids: ms.flatMap(subtreeIds), box: union(ms.map(m => m.box)) }));
    const before = new Set(parent.children.filter(c => c.claimed));
    for (const it of items) for (const m of it.members) m.claimed = true;
    const s: Series = {
      id: next(),
      axis,
      items,
      gap: Math.max(0, gap),
      anchors: row?.anchors ?? items.map(it => (rtl ? it.box.x1 : it.box.x0)),
      lines: row?.lines ?? [items[0].box.y0],
      cap: row?.cap ?? items.length,
      max: MAX_ITEMS,
      step: 0,
      rowStep: row?.rowStep ?? 0,
      centred: false,
      parentBox: pBox,
      chain: [],
      fan: [],
      current: [],
      box: union(items.map(i => i.box)),
    };
    if (axis === 'row') {
      const diffs = s.anchors.slice(1).map((a, i) => a - s.anchors[i]);
      const w = W(items[0].box);
      s.step = diffs.length ? median(diffs) : (rtl ? -1 : 1) * (w + s.gap);
      const maxH = Math.max(...items.map(i => H(i.box)));
      if (!s.rowStep) s.rowStep = maxH + Math.max(s.gap, 24);
      if (s.lines.length === 1) fitLine(s, parent, pBox, rtl);
    }
    attachConnectors(scene, parent, s);
    attachCompanions(scene, parent, s);
    // Every item must hold the same number of texts, so the model can write it as a row.
    const counts = new Set(s.items.map(it => textsIn(scene, it.ids).length));
    // A row (or column) lined up with a parallel one that can't follow it (headers over
    // columns, labels beside descriptions) stays as it is: they must keep the same length.
    const lineUp = (o: Node, it: Item) =>
      axis === 'column'
        ? Math.abs(o.box.y0 - it.box.y0) <= 10 && Math.abs(o.box.y1 - it.box.y1) <= 10 && xOverlap(o.box, it.box) <= 0
        : Math.abs(o.box.x0 - it.box.x0) <= 10 && Math.abs(o.box.x1 - it.box.x1) <= 10 && yOverlap(o.box, it.box) <= 0;
    const mine = new Set(s.items.flatMap(it => it.ids));
    // Partners in the same box (whole page for the page's own lists); boxes are independent.
    const inner = parent.root ? [] : parent.children.filter(c => c.container).map(c => c.box);
    const others = scene
      .list()
      .filter(e => !mine.has(e.id) && !LINEAR.has(e.type) && e.type !== 'frame')
      .map(e => ({ box: boundsOf([e]) }) as Node)
      // Rows: anywhere on the page (lanes of a blueprint share their columns); columns: in the same box.
      .filter(o => axis === 'row' || (within(pBox, o.box) && (parent.root || !inner.some(b => b !== o.box && within(b, o.box) && area(b) > area(o.box) * 1.05))));
    const partners = axis === 'grid' || (row && row.lines.length >= 2) ? 0 : new Set(s.items.flatMap((it, i) => (others.some(o => lineUp(o, it)) ? [i] : []))).size;
    // Tiles that touch (treemap cells, packet fields): their sizes carry meaning.
    // (A full grid of several lines is a table: its cells may touch.)
    const tiled = axis !== 'grid' && !itemsOf[0][0].textOnly && gap < 10 && !(row && row.lines.length >= 2);
    // An arrow or line that ends on an item but isn't one of the list's own (a bone, a
    // branch to elsewhere) ties the item to the drawing: the list can't grow or shrink.
    const own = new Set([...s.items.flatMap(it => it.ids), ...(s.chain.filter(Boolean) as string[]), ...(s.fan.filter(Boolean) as string[])]);
    const parts = scene.els(s.items.flatMap(it => it.ids)).map(e => grow(boundsOf([e]), e.type === 'text' ? 4 : 24));
    const tied = scene.list().some(el => LINEAR.has(el.type) && !own.has(el.id) && ends(el).some(p => parts.some(b => inBox(p, b))));
    const strung = s.chain.some(Boolean) || s.fan.some(Boolean) || s.items.some(it => scene.els(it.ids).some(e => LINEAR.has(e.type) && !within(it.box, boundsOf([e]))));
    if (axis === 'row' && s.lines.length === 1 && strung) s.max = s.cap;
    if (tied || tiled || counts.size !== 1 || s.items.length > MAX_ITEMS - 2 || partners >= Math.max(2, s.items.length - 1)) {
      for (const c of parent.children) if (!before.has(c)) c.claimed = false;
      return false;
    }
    s.current = [...new Set([...s.items.flatMap(i => i.ids), ...(s.chain.filter(Boolean) as string[]), ...(s.fan.filter(Boolean) as string[])])];
    s.box = union(scene.els(s.current).map(e => boundsOf([e])));
    parent.series.push(s);
    return true;
  }
}

/** How many items fit on the line: room to the side (free of other things), or the parent's width when centred. */
function fitLine(s: Series, parent: Node, pBox: Box, rtl: boolean) {
  const line = s.box;
  const w = W(s.items[0].box);
  const pitch = Math.abs(s.step) || w + s.gap;
  const mStart = rtl ? pBox.x1 - line.x1 : line.x0 - pBox.x0;
  const mEnd = rtl ? line.x0 - pBox.x0 : pBox.x1 - line.x1;
  const pad = Math.min(parent.root ? 60 : 30, Math.max(0, Math.min(mStart, mEnd)));
  const others = parent.children.filter(c => !c.claimed && !c.linear && yOverlap(c.box, line) > 4);
  s.centred = Math.abs(mStart - mEnd) <= 20;
  if (s.centred) {
    if (others.some(o => xOverlap(o.box, line) <= 0)) return;
    s.cap = Math.max(s.items.length, Math.floor((W(pBox) - 2 * pad + s.gap) / pitch));
    return;
  }
  let room = mEnd - pad;
  for (const o of others) {
    const d = rtl ? line.x0 - o.box.x1 : o.box.x0 - line.x1;
    if (d >= 0) room = Math.min(room, d - s.gap);
  }
  s.cap = Math.max(s.items.length, s.items.length + Math.floor(Math.max(0, room) / pitch));
}

/** Arrows and lines that join neighbours (chain) or a hub to every item (fan). */
function attachConnectors(scene: Scene, parent: Node, s: Series) {
  const links = parent.children.filter(c => c.linear && !c.claimed && c.ids.length === 1);
  const dist = (p: Pt, b: Box) => Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x1), Math.max(b.y0 - p.y, 0, p.y - b.y1));
  const itemAt = (p: Pt) => {
    let best = -1;
    s.items.forEach((it, i) => {
      if (dist(p, it.box) <= 24 && (best < 0 || dist(p, it.box) < dist(p, s.items[best].box))) best = i;
    });
    return best;
  };
  const chain: (string | null)[] = Array(Math.max(0, s.items.length - 1)).fill(null);
  const fans: { node: Node; i: number; member: 'start' | 'end'; other: Pt }[] = [];
  for (const l of links) {
    const el = scene.get(l.ids[0]);
    if (!el) continue;
    const [a, b] = ends(el);
    const ia = itemAt(a);
    const ib = itemAt(b);
    if (ia >= 0 && ib >= 0 && Math.abs(ia - ib) === 1) {
      const i = Math.min(ia, ib);
      if (!chain[i]) {
        chain[i] = el.id;
        l.claimed = true;
        if (!s.chainEnds) {
          const [from, to] = ia < ib ? [a, b] : [b, a];
          const fa = s.items[i].box;
          const fb = s.items[i + 1].box;
          s.chainEnds = { from: { x: (from.x - fa.x0) / (W(fa) || 1), y: (from.y - fa.y0) / (H(fa) || 1) }, to: { x: (to.x - fb.x0) / (W(fb) || 1), y: (to.y - fb.y0) / (H(fb) || 1) } };
        }
      }
    } else if ((ia >= 0) !== (ib >= 0)) {
      fans.push({ node: l, i: ia >= 0 ? ia : ib, member: ia >= 0 ? 'start' : 'end', other: ia >= 0 ? b : a });
    }
  }
  if (chain.filter(Boolean).length >= Math.max(1, Math.ceil((s.items.length - 1) / 2))) s.chain = chain;
  else {
    chain.forEach(id => {
      const n = id && links.find(l => l.ids[0] === id);
      if (n) n.claimed = false;
    });
    s.chainEnds = undefined;
  }
  // A fan: most items have one connector whose other end meets the others' at one hub.
  if (fans.length >= Math.max(2, s.items.length - 1)) {
    const hub = fans[0].other;
    const same = fans.filter(f => Math.hypot(f.other.x - hub.x, f.other.y - hub.y) <= 40);
    const per = new Set(same.map(f => f.i));
    if (per.size >= Math.max(2, s.items.length - 1) && per.size === same.length) {
      s.fan = s.items.map((_, i) => same.find(f => f.i === i)?.node.ids[0] ?? null);
      same.forEach(f => (f.node.claimed = true));
      const f0 = same[0];
      const el = scene.get(f0.node.ids[0])!;
      const p = ends(el)[f0.member === 'start' ? 0 : 1];
      const b = s.items[f0.i].box;
      s.fanEnd = { member: f0.member, frac: { x: (p.x - b.x0) / (W(b) || 1), y: (p.y - b.y0) / (H(b) || 1) } };
    }
  }
}

/** Things repeated next to every item at the same offset (badges, separators, icons): they belong to the item. */
function attachCompanions(scene: Scene, parent: Node, s: Series) {
  const pool = parent.children.filter(c => !c.claimed && area(c.box) < 0.5 * area(s.parentBox));
  const idx = (c: Node) => {
    const p = centre(c.box);
    const hits = s.items.map((it, i) => ({ i, b: grow(it.box, s.gap / 2 + 6) })).filter(h => inBox(p, h.b));
    if (!hits.length) return -1;
    return hits[0].i;
  };
  const offset = (c: Node, it: Item) => {
    const cc = centre(c.box);
    const ic = centre(it.box);
    return { sy: cc.y > ic.y ? 1 : 0, dy: cc.y > ic.y ? c.box.y0 - it.box.y1 : c.box.y0 - it.box.y0, sx: cc.x > ic.x ? 1 : 0, dx: cc.x > ic.x ? c.box.x0 - it.box.x1 : c.box.x0 - it.box.x0 };
  };
  const sig = (c: Node) => (c.linear ? `l:${c.primary.type}` : `${c.primary.type}:${Math.round(W(c.box) / 8)}:${Math.round(H(c.box) / 8)}`);
  const groups: { sig: string; off: ReturnType<typeof offset>; hits: { c: Node; i: number }[] }[] = [];
  for (const c of pool) {
    const i = idx(c);
    if (i < 0) continue;
    const off = offset(c, s.items[i]);
    const g = groups.find(g => g.sig === sig(c) && g.off.sx === off.sx && g.off.sy === off.sy && Math.abs(g.off.dx - off.dx) <= 10 && Math.abs(g.off.dy - off.dy) <= 10);
    if (g) g.hits.push({ c, i });
    else groups.push({ sig: sig(c), off, hits: [{ c, i }] });
  }
  for (const g of groups) {
    const per = new Set(g.hits.map(h => h.i));
    if (per.size !== g.hits.length || per.size < Math.max(2, s.items.length - 1)) continue;
    for (const h of g.hits) {
      h.c.claimed = true;
      const it = s.items[h.i];
      it.ids.push(...subtreeIds(h.c));
    }
  }
}

/* --------------------------------- rebuild --------------------------------- */

/** The item's biggest shape: where a connector binds. */
const anchorOf = (scene: Scene, ids: string[]) =>
  scene
    .els(ids)
    .filter(e => e.type !== 'text' && !LINEAR.has(e.type))
    .sort((a, b) => area(boundsOf([b])) - area(boundsOf([a])))[0];

function bindTo(scene: Scene, conn: El, side: 'startBinding' | 'endBinding', target: El | undefined): El {
  const out = { ...conn } as Loose;
  const prev = (conn as Loose)[side] as Loose | null;
  if (!target || conn.type !== 'arrow') {
    out[side] = null;
    return out as unknown as El;
  }
  out[side] = { focus: 0, gap: 4, ...(prev ?? {}), elementId: target.id };
  const t = scene.get(target.id) as Loose & El;
  const bound = ((t.boundElements as { id: string; type: string }[] | null) ?? []).filter(b => b.id !== conn.id);
  scene.set({ ...t, boundElements: [...bound, { id: conn.id, type: 'arrow' }] } as unknown as El);
  return out as unknown as El;
}

const at = (b: Box, f: Pt): Pt => ({ x: b.x0 + f.x * W(b), y: b.y0 + f.y * H(b) });

/** Numbers that count the items ("1", "02", "3.") go on counting in copies. */
function renumber(scene: Scene, ids: string[], by: number) {
  if (!by) return;
  for (const t of scene.els(ids)) {
    if (t.type !== 'text') continue;
    const tx = t as ExcalidrawTextElement;
    const m = PURE_NUMBER.exec(tx.text);
    if (!m) continue;
    const n = Number(m[2]) + by;
    if (n < 0) continue;
    const text = `${m[1]}${String(n).padStart(m[2].length, '0')}${m[3]}`;
    scene.set({ ...tx, text, originalText: text } as El);
  }
}

/** Puts the list to `m` items and returns how much its bottom moved. */
function resize(scene: Scene, s: Series, m: number): number {
  const n = s.items.length;
  m = Math.max(1, Math.min(s.max, MAX_ITEMS, m));
  if (m === n) return 0;
  const oldBottom = s.box.y1;
  // New items copy the template's in turn; in a grid of several lines, its last line's (a header line stays one).
  const lastLine = s.axis === 'row' && n > s.cap ? Math.floor((n - 1) / s.cap) * s.cap : 0;
  const src = (k: number) => {
    if (k < n) return k;
    if (!lastLine) return k % n;
    const i = lastLine + (k % s.cap);
    return i < n ? i : i - s.cap;
  };
  const size = (k: number) => s.items[src(k)].box;

  // Where each item goes (its top-left).
  const pos: Pt[] = [];
  if (s.axis === 'row') {
    const rtl = s.step < 0;
    for (let k = 0; k < m; k++) {
      const col = k % s.cap;
      const line = Math.floor(k / s.cap);
      const anchor = col < s.anchors.length ? s.anchors[col] : s.anchors[s.anchors.length - 1] + (col - s.anchors.length + 1) * s.step;
      const top = line < s.lines.length ? s.lines[line] : s.lines[s.lines.length - 1] + (line - s.lines.length + 1) * s.rowStep;
      pos.push({ x: rtl ? anchor - W(size(k)) : anchor, y: top });
    }
    if (s.lines.length === 1 && (s.centred || m > s.cap)) {
      // Each line centred: in its parent when the template's line was, else under the template's line.
      const first = union(s.items.map(it => it.box));
      const mid = s.centred ? (s.parentBox.x0 + s.parentBox.x1) / 2 : (first.x0 + first.x1) / 2;
      for (let start = s.centred ? 0 : s.cap; start < m; start += s.cap) {
        const idx = [...Array(Math.min(s.cap, m - start)).keys()].map(i => start + i);
        const lo = Math.min(...idx.map(k => pos[k].x));
        const hi = Math.max(...idx.map(k => pos[k].x + W(size(k))));
        const dx = mid - (lo + hi) / 2;
        idx.forEach(k => (pos[k].x += dx));
      }
    }
  } else {
    let y = s.items[0].box.y0;
    for (let k = 0; k < m; k++) {
      if (k < n) {
        pos.push({ x: s.items[k].box.x0, y: s.items[k].box.y0 });
        y = s.items[k].box.y1 + s.gap;
      } else {
        pos.push({ x: size(k).x0, y });
        y += H(size(k)) + s.gap;
      }
    }
  }

  // Remove the items past the new end, with their connectors.
  const gone: string[] = [];
  for (let k = m; k < n; k++) gone.push(...s.items[k].ids, ...(s.fan[k] ? [s.fan[k]!] : []));
  for (let i = m - 1; i < s.chain.length; i++) if (s.chain[i]) gone.push(s.chain[i]!);
  const chainTemplate = s.chain.find(Boolean) ?? null;
  const fanSource = (k: number) => s.fan[src(k)] ?? s.fan.find(Boolean) ?? null;
  const chainEl = chainTemplate ? scene.get(chainTemplate) : undefined;
  const fanEls = s.fan.map(id => (id ? scene.get(id) : undefined));
  scene.remove(gone);

  const items: Item[] = [];
  const lastId = s.items[n - 1].ids[s.items[n - 1].ids.length - 1];
  let insertAfter = lastId;
  for (let k = 0; k < m; k++) {
    const b = size(k);
    if (k < n) {
      const it = s.items[k];
      const dx = pos[k].x - it.box.x0;
      const dy = pos[k].y - it.box.y0;
      scene.move(it.ids, dx, dy);
      items.push({ ...it, box: { x0: it.box.x0 + dx, y0: it.box.y0 + dy, x1: it.box.x1 + dx, y1: it.box.y1 + dy } });
      continue;
    }
    const source = s.items[src(k)];
    const els = scene.els(source.ids);
    const dx = pos[k].x - b.x0;
    const dy = pos[k].y - b.y0;
    const copies = cloneWithNewIds(els, dx, dy).map((c, i) => ({ ...c, frameId: els[i].frameId }) as El);
    scene.insertAfter(insertAfter, copies);
    insertAfter = copies[copies.length - 1]?.id ?? insertAfter;
    renumber(scene, copies.map(c => c.id), k - src(k));
    items.push({ ids: copies.map(c => c.id), members: [], box: { x0: b.x0 + dx, y0: b.y0 + dy, x1: b.x1 + dx, y1: b.y1 + dy } });
  }

  // Connectors: chain between neighbours, fan from the hub.
  const chain: (string | null)[] = [];
  for (let i = 0; i < m - 1; i++) {
    const existing = i < n - 1 && s.chain[i] ? scene.get(s.chain[i]!) : undefined;
    const moved = i >= n - 1 || items[i].box.x0 !== s.items[i]?.box.x0 || items[i].box.y0 !== s.items[i]?.box.y0 || items[i + 1].box.x0 !== s.items[i + 1]?.box.x0 || items[i + 1].box.y0 !== s.items[i + 1]?.box.y0;
    if (existing && !moved) {
      chain.push(existing.id);
      continue;
    }
    const base = existing ?? (chainEl ? cloneWithNewIds([chainEl], 0, 0)[0] : undefined);
    if (!base || !s.chainEnds) {
      chain.push(null);
      continue;
    }
    let conn = withEnds({ ...base, frameId: chainEl?.frameId ?? base.frameId } as El, at(items[i].box, s.chainEnds.from), at(items[i + 1].box, s.chainEnds.to));
    if (!existing) scene.insertAfter(insertAfter, [conn]);
    conn = bindTo(scene, conn, 'startBinding', anchorOf(scene, items[i].ids));
    conn = bindTo(scene, conn, 'endBinding', anchorOf(scene, items[i + 1].ids));
    scene.set(conn);
    chain.push(conn.id);
  }
  const fan: (string | null)[] = [];
  if (s.fanEnd) {
    for (let k = 0; k < m; k++) {
      const existing = k < n && s.fan[k] ? scene.get(s.fan[k]!) : undefined;
      const moved = k >= n || items[k].box.x0 !== s.items[k].box.x0 || items[k].box.y0 !== s.items[k].box.y0;
      if (existing && !moved) {
        fan.push(existing.id);
        continue;
      }
      const srcId = fanSource(k);
      const srcEl = existing ?? (srcId ? fanEls[s.fan.indexOf(srcId)] ?? scene.get(srcId) : undefined);
      if (!srcEl) {
        fan.push(null);
        continue;
      }
      const base = existing ?? ({ ...cloneWithNewIds([srcEl], 0, 0)[0], frameId: srcEl.frameId } as El);
      const [a, b] = ends(srcEl);
      const memberPt = at(items[k].box, s.fanEnd.frac);
      let conn = s.fanEnd.member === 'start' ? withEnds(base, memberPt, b) : withEnds(base, a, memberPt);
      if (!existing) scene.insertAfter(insertAfter, [conn]);
      conn = bindTo(scene, conn, s.fanEnd.member === 'start' ? 'startBinding' : 'endBinding', anchorOf(scene, items[k].ids));
      scene.set(conn);
      fan.push(conn.id);
    }
  }

  s.items = items;
  s.chain = chain;
  s.fan = fan;
  s.current = [...new Set([...items.flatMap(i => i.ids), ...(chain.filter(Boolean) as string[]), ...(fan.filter(Boolean) as string[])])];
  const box = union(scene.els(s.current).map(e => boundsOf([e])));
  s.box = box;
  return box.y1 - oldBottom;
}

/* ---------------------------------- layout --------------------------------- */

interface Block {
  box: Box;
  dy: number;
  shift: number;
  ids: () => string[];
}

/**
 * Lays out a node's children after some of them changed height (`dyOf`) or a
 * list changed length (`resizeOf`): everything below a change moves by it,
 * and the node's box grows or shrinks by what its content gained. Returns how
 * much the node's content bottom moved.
 */
function settle(scene: Scene, node: Node, dyOf: (n: Node) => number, resizeOf: (s: Series) => number): number {
  const blocks: Block[] = [];
  const links: Node[] = [];
  for (const c of node.children) {
    if (c.claimed) continue;
    if (c.linear) {
      links.push(c);
      continue;
    }
    let dy = dyOf(c);
    if (c.container && (c.children.length || c.series.length)) {
      const inner = settle(scene, c, dyOf, resizeOf);
      dy = Math.abs(inner) > 0.5 ? inner : dy;
    }
    blocks.push({ box: c.box, dy, shift: 0, ids: () => allIds(c) });
  }
  for (const s of node.series) {
    const box = s.box;
    const dy = resizeOf(s);
    blocks.push({ box, dy, shift: 0, ids: () => s.current });
  }
  blocks.sort((a, b) => a.box.y0 - b.box.y0);
  for (const b of blocks) {
    const above = blocks.filter(x => x !== b && x.box.y1 <= b.box.y0 + 4 && xOverlap(x.box, b.box) > 2);
    const near = above.filter(x => !above.some(z => z !== x && z.box.y0 >= x.box.y1 - 4 && xOverlap(z.box, b.box) > 2));
    b.shift = near.length ? Math.max(...near.map(x => x.shift + x.dy)) : 0;
  }
  for (const b of blocks) if (b.shift) scene.move(b.ids(), 0, b.shift);
  // Arrows and lines follow the blocks their ends touch.
  const shiftAt = (p: Pt) => {
    const hit = blocks.filter(b => inBox(p, grow(b.box, 12))).sort((a, b) => area(a.box) - area(b.box))[0];
    return hit ? hit.shift + (p.y > hit.box.y1 - 2 ? hit.dy : 0) : undefined;
  };
  for (const l of links) {
    for (const id of l.ids) {
      const el = scene.get(id);
      if (!el) continue;
      const [a, b] = ends(el);
      const sa = shiftAt(a);
      const sb = shiftAt(b);
      if (sa === undefined && sb === undefined) {
        const below = blocks.filter(x => x.box.y1 <= l.box.y0 + 4 && xOverlap(x.box, l.box) > 2);
        const s = below.length ? Math.max(...below.map(x => x.shift + x.dy)) : 0;
        scene.move([id], 0, s);
      } else if ((sa ?? sb) === (sb ?? sa)) {
        scene.move([id], 0, sa ?? sb ?? 0);
      } else if (((el as Loose).points as unknown[]).length === 2) {
        scene.set(withEnds(el, { x: a.x, y: a.y + (sa ?? 0) }, { x: b.x, y: b.y + (sb ?? 0) }));
      } else {
        scene.move([id], 0, sa ?? 0);
      }
    }
  }
  if (!blocks.length) return 0;
  const oldBottom = Math.max(...blocks.map(b => b.box.y1));
  const newBottom = Math.max(...blocks.map(b => b.box.y1 + b.shift + b.dy));
  const growth = newBottom - oldBottom;
  if (!node.root && node.container && Math.abs(growth) > 0.5) {
    const shape = scene.get(node.primary.id);
    if (!shape) return growth;
    // A box keeps its bottom padding; one with room to spare (a kanban column) keeps its
    // height and only grows when its content no longer fits.
    const pad = node.box.y1 - oldBottom;
    const height = pad > 60 ? Math.max(shape.height, newBottom + 40 - shape.y) : Math.max(20, shape.height + growth);
    scene.set({ ...shape, height } as El);
    return height - shape.height;
  }
  return growth;
}

/* ---------------------------------- pages ---------------------------------- */

interface PageModel {
  scene: Scene;
  frame: El | null;
  root: Node;
  series: Series[];
  fixed: ExcalidrawTextElement[];
  base: number;
}

function slotKind(t: ExcalidrawTextElement, base: number): FillSlot['kind'] {
  if (t.containerId) return 'label';
  if (t.fontSize >= base * 2) return 'title';
  if (t.fontSize >= base * 1.25) return 'heading';
  return t.text.includes('\n') ? 'text' : 'line';
}
function slotMax(t: ExcalidrawTextElement, kind: FillSlot['kind']) {
  const len = (t.originalText || t.text).replace(/\n/g, ' ').length;
  return kind === 'text' ? Math.round(len * 1.2) + 10 : kind === 'label' ? Math.round(len * 1.4) + 8 : Math.round(len * 1.5) + 10;
}

/** Reads one page (a frame and its contents, or a board without frames). */
function readPage(els: El[]): PageModel {
  const scene = new Scene(els);
  const frame = els.find(e => e.type === 'frame') ?? null;
  const ids = els.filter(e => e.type !== 'frame').map(e => e.id);
  const rootBox = frame ? boundsOf([frame]) : boundsOf(els);
  const root = buildTree(scene, ids, rootBox);
  let n = 0;
  findSeries(scene, root, rootBox, () => `L${++n}`);
  const series: Series[] = [];
  // Lists inside an item of another list are copied with it, not planned on their own.
  const walk = (node: Node) => {
    node.children.filter(c => !c.claimed).forEach(walk);
    series.push(...node.series);
  };
  walk(root);
  series.sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
  const inLists = new Set(series.flatMap(s => s.current));
  const fixed = orderedTexts(scene, ids.filter(id => !inLists.has(id)));
  const free = textsIn(scene, ids).filter(t => !t.containerId).map(t => t.fontSize);
  const base = median(free.length ? free : textsIn(scene, ids).map(t => t.fontSize)) || 20;
  return { scene, frame, root, series, fixed, base };
}

function outlineOf(page: PageModel, type: string): AdaptPageType {
  const slots: FillSlot[] = page.fixed.map((t, i) => {
    const kind = slotKind(t, page.base);
    return { id: `s${i + 1}`, kind, text: t.originalText || t.text, max: slotMax(t, kind) };
  });
  const name = (page.frame as { name?: string | null } | null)?.name ?? '';
  if (page.frame && name && LETTER.test(name)) slots.unshift({ id: 'f', kind: 'frame', text: name, max: Math.max(40, name.length + 20) });
  const lists: AdaptList[] = page.series.map(s => {
    const texts = s.items.map(it => orderedTexts(page.scene, it.ids));
    return {
      id: s.id,
      axis: s.axis,
      item: texts[0].map(t => slotKind(t, page.base)),
      examples: texts.slice(0, 3).map(ts => ts.map(t => t.originalText || t.text)),
      count: s.items.length,
      max: Math.min(s.max, MAX_ITEMS, Math.max(s.items.length + 5, 8)),
    };
  });
  return { type, frame: name, slots, lists };
}

/** Builds one page from its model and the model's answer. */
function buildPage(page: PageModel, answer: AdaptPage | undefined, outline: AdaptPageType): El[] {
  const { scene } = page;
  const listed = new Set(outline.lists.map(l => l.id));
  const wanted = (s: Series) => (listed.has(s.id) ? answer?.lists[s.id]?.length ?? s.items.length : s.items.length);

  // 1. Structure: list lengths, with everything below moving along.
  const growth = settle(scene, page.root, () => 0, s => resize(scene, s, wanted(s)));
  scene.tidy();

  // 2. Texts.
  const targets: SlotPlan['targets'] = new Map();
  const texts: Record<string, string> = {};
  const put = (el: { id: string } | undefined, text: string | undefined, frame = false) => {
    if (!el || !text) return;
    targets.set(el.id, { id: el.id, frame });
    texts[el.id] = text;
  };
  if (page.frame) put(page.frame, answer?.slots.f, true);
  page.fixed.forEach((t, i) => put(t, answer?.slots[`s${i + 1}`]));
  for (const s of page.series) {
    if (!listed.has(s.id)) continue;
    const rows = answer?.lists[s.id] ?? [];
    s.items.forEach((it, k) => {
      const ts = orderedTexts(scene, it.ids);
      rows[k]?.forEach((text, j) => put(ts[j], text));
    });
  }
  if (page.frame) {
    const f = scene.get(page.frame.id)!;
    scene.set({ ...f, height: Math.max(200, f.height + growth) } as El);
  }
  const before = scene.list();
  const after = applySlots(before, { groups: [], targets }, texts);

  // 3. Make room for text that grew: boxes grow, what's below moves down.
  const measured = new Scene(after);
  const old = new Scene(before);
  const ids = before.filter(e => e.type !== 'frame').map(e => e.id);
  const rootBox = page.frame ? boundsOf([old.get(page.frame.id)!]) : boundsOf(before);
  const tree = buildTree(old, ids, rootBox);
  const own = (n: Node) => {
    const a = measured.els(n.ids);
    return a.length ? Math.max(0, boundsOf(a).y1 - n.box.y1) : 0;
  };
  const extra = settle(measured, tree, own, () => 0);
  if (page.frame && extra > 0.5) {
    const f = measured.get(page.frame.id)!;
    measured.set({ ...f, height: f.height + extra } as El);
  }
  return measured.list();
}

/* ------------------------------------ api ---------------------------------- */

const orderFrames = (frames: El[]) => {
  const num = (f: El) => {
    const m = /^\s*(\d+)/.exec((f as { name?: string | null }).name ?? '');
    return m ? Number(m[1]) : Infinity;
  };
  return [...frames].sort((a, b) => num(a) - num(b) || a.y - b.y || a.x - b.x);
};

export interface AdaptiveTemplate {
  outline: AdaptOutline;
  build: (pages: AdaptPage[]) => El[];
}

/**
 * Reads a library template for adaptive writing. Null for templates it can't
 * reshape (step-by-step walkthrough decks, whose slides must stay copies of
 * one diagram): those keep the slot-by-slot fill.
 */
export function prepareAdaptive(base: El[]): AdaptiveTemplate | null {
  const live = base.filter(e => !e.isDeleted);
  const frames = orderFrames(live.filter(e => e.type === 'frame'));
  if (frames.some(f => (f.customData as { skairoDeck?: unknown } | undefined)?.skairoDeck)) return null;
  const frameIds = new Set(frames.map(f => f.id));
  const inFrame = (e: El) => {
    const host = e.type === 'text' && (e as ExcalidrawTextElement).containerId ? live.find(x => x.id === (e as ExcalidrawTextElement).containerId) : undefined;
    return (host ?? e).frameId && frameIds.has((host ?? e).frameId!) ? (host ?? e).frameId! : null;
  };
  // Each frame is a page type; a board without frames is one page.
  const typeEls: El[][] = frames.length ? frames.map(f => [f, ...live.filter(e => e.type !== 'frame' && inFrame(e) === f.id)]) : [live];
  const loose = frames.length ? live.filter(e => e.type !== 'frame' && !inFrame(e)) : [];
  const types = typeEls.map((els, i) => outlineOf(readPage(cloneWithNewIds(els, 0, 0)), `p${i + 1}`));
  const outline: AdaptOutline = { multiPage: frames.length > 1, pageCount: Math.max(1, frames.length), pages: types };
  if (!types.some(t => t.slots.length || t.lists.length)) return null;

  const build = (answers: AdaptPage[]): El[] => {
    // Single page: the template's own page. Several: the pages the model chose, in its order.
    const plan = outline.multiPage
      ? (answers.length ? answers : types.map(t => ({ type: t.type, slots: {}, lists: {} })))
      : [answers[0] ?? { type: 'p1', slots: {}, lists: {} }];
    const built = plan.map(a => {
      const i = Math.max(0, types.findIndex(t => t.type === a.type));
      const copy = cloneWithNewIds(typeEls[i], 0, 0);
      return { els: buildPage(readPage(copy), a, types[i]), type: i };
    });
    if (!outline.multiPage) return [...built[0].els, ...cloneWithNewIds(loose, 0, 0)];
    return [...arrangePages(built.map(b => b.els), frames), ...cloneWithNewIds(loose, 0, 0)];
  };
  return { outline, build };
}

/**
 * Lays the pages out like the template's: the same number per row, the same
 * gaps and the same direction (right to left when its page 1 is on the right),
 * and numbers the frames in order when the template's names were numbered.
 */
function arrangePages(pages: El[][], frames: El[]): El[] {
  const first = frames[0];
  const sameRow = frames.filter(f => Math.abs(f.y - first.y) <= 40);
  const cols = Math.max(1, sameRow.length);
  const rtl = sameRow.length > 1 && sameRow[1].x < first.x;
  const gapX = sameRow.length > 1 ? Math.max(80, rtl ? first.x - (sameRow[1].x + sameRow[1].width) : sameRow[1].x - (first.x + first.width)) : 200;
  const nextRow = frames.find(f => f.y > first.y + first.height - 1);
  const gapY = nextRow ? Math.max(80, nextRow.y - (first.y + Math.max(...sameRow.map(f => f.height)))) : 200;
  const numbered = frames.every(f => /^\s*\d+/.test((f as { name?: string | null }).name ?? ''));
  const sep = /^\s*\d+(\s*[-–.:·]\s*|\s+)/.exec((first as { name?: string | null }).name ?? '')?.[1] ?? ' - ';

  const frameOf = (els: El[]) => els.find(e => e.type === 'frame');
  const cellW = Math.max(...pages.map(p => frameOf(p)?.width ?? boundsOf(p).x1 - boundsOf(p).x0));
  const out: El[] = [];
  let top = first.y;
  for (let r = 0; r * cols < pages.length; r++) {
    const row = pages.slice(r * cols, r * cols + cols);
    const rowH = Math.max(...row.map(p => frameOf(p)?.height ?? H(boundsOf(p))));
    row.forEach((p, c) => {
      const f = frameOf(p);
      const b = f ? { x: f.x, y: f.y } : { x: boundsOf(p).x0, y: boundsOf(p).y0 };
      const x = rtl ? first.x + first.width - cellW - c * (cellW + gapX) + (cellW - (f?.width ?? cellW)) : first.x + c * (cellW + gapX);
      const dx = x - b.x;
      const dy = top - b.y;
      const i = r * cols + c;
      for (const e of p) {
        let moved = { ...e, x: e.x + dx, y: e.y + dy } as El;
        if (e.type === 'frame' && numbered) {
          const name = ((e as { name?: string | null }).name ?? '').replace(/^\s*\d+\s*[-–.:·]?\s*/, '');
          moved = { ...moved, name: `${i + 1}${sep}${name}` } as El;
        }
        out.push(moved);
      }
    });
    top += rowH + gapY;
  }
  return out;
}
