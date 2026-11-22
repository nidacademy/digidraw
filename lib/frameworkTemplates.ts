/**
 * Templates Library: ready-made framework boards (SWOT, Kanban, startup plan,
 * journey map, fishbone…), drawn as editable Excalidraw elements inside one
 * named frame each, so they also present as a slide.
 *
 * Each template is a few lines of data handed to a layout builder:
 *   areas    coloured cells on a grid, with spans (canvases, 2×2 matrices)
 *   columns  coloured headers over tall lanes (Kanban, PESTLE, retros)
 *   table    column headers × row headers (journey map, RACI, roadmaps)
 *   timeline, fishbone, venn, tree (org chart)
 * Everything goes through one `convertToExcalidrawElements` call per board, so
 * labels stay bound to their boxes and frame children are attached.
 * Colours are Excalidraw's own palette (open-color), like the rest of the board.
 */
import { convertToExcalidrawElements, FONT_FAMILY } from '@excalidraw/excalidraw';
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { BoardTemplate } from '@/lib/templates';

type Sk = ExcalidrawElementSkeleton;

/* --------------------------------- style --------------------------------- */

export const TONES = {
  blue: { tint: '#e7f0ff', solid: '#4263eb', note: '#bac8ff' },
  violet: { tint: '#f3edff', solid: '#7048e8', note: '#d0bfff' },
  green: { tint: '#e6f8ec', solid: '#2f9e44', note: '#b2f2bb' },
  yellow: { tint: '#fff8db', solid: '#e67700', note: '#ffec99' },
  orange: { tint: '#fff0e3', solid: '#e8590c', note: '#ffd8a8' },
  red: { tint: '#fff0f0', solid: '#e03131', note: '#ffc9c9' },
  pink: { tint: '#fff0f6', solid: '#c2255c', note: '#fcc2d7' },
  teal: { tint: '#e3fafc', solid: '#0c8599', note: '#99e9f2' },
  gray: { tint: '#f1f3f5', solid: '#495057', note: '#dee2e6' },
  slate: { tint: '#e9ecef', solid: '#212529', note: '#ced4da' },
} as const;
export type Tone = keyof typeof TONES;

const FONT = FONT_FAMILY.Nunito;
const INK = '#1e1e1e';
const SOFT = '#868e96';
const LINE = '#dee2e6';
const DARK = '#343a40';
const ADAPTIVE = 3; // ROUNDNESS.ADAPTIVE_RADIUS

const NOTE_W = 140;
const NOTE_H = 86;
const GAP = 12;
/** Frame origin; Excalidraw treats a frame at x/y 0 as "fit to children". */
export const X0 = 100;
export const Y0 = 100;
/** Content starts under the title and subtitle. */
const TOP = Y0 + 116;

let seq = 0;
export const nid = () => `tpl-${(++seq).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

interface BoxOpts {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  dashed?: boolean;
  square?: boolean;
  opacity?: number;
  label?: string;
  size?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
}

/** A piece of a multi-colour line of text. */
export interface Run {
  t: string;
  c?: string;
}

/** Collects skeletons for one framed board and converts them in one batch. */
export class Board {
  /** Clean (Nunito, straight lines) by default; explainer sheets use Excalifont and sketchy strokes. */
  constructor(
    private font: number = FONT,
    private rough = 0,
  ) {}

  private items: Sk[] = [];
  private kids: string[] = [];
  private x1 = X0;
  private y1 = Y0;
  /** Geometry of every box, so arrows can start from its edge. */
  private boxes = new Map<string, { x: number; y: number; w: number; h: number }>();

  private push(sk: Record<string, unknown>, x: number, y: number, w: number, h: number) {
    this.items.push(sk as unknown as Sk);
    this.kids.push(sk.id as string);
    this.x1 = Math.max(this.x1, x + w);
    this.y1 = Math.max(this.y1, y + h);
  }

  private shape(type: 'rectangle' | 'ellipse' | 'diamond', x: number, y: number, w: number, h: number, o: BoxOpts) {
    const id = nid();
    this.push(
      {
        type,
        id,
        x,
        y,
        width: w,
        height: h,
        strokeColor: o.stroke ?? 'transparent',
        backgroundColor: o.fill ?? 'transparent',
        fillStyle: 'solid',
        strokeWidth: o.strokeWidth ?? 1,
        strokeStyle: o.dashed ? 'dashed' : 'solid',
        roughness: this.rough,
        roundness: o.square || type !== 'rectangle' ? null : { type: ADAPTIVE },
        opacity: o.opacity ?? 100,
        ...(o.label
          ? {
              label: {
                text: o.label,
                fontSize: o.size ?? 16,
                fontFamily: this.font,
                strokeColor: o.color ?? INK,
                textAlign: o.align ?? 'center',
                verticalAlign: o.valign ?? 'middle',
              },
            }
          : {}),
      },
      x,
      y,
      w,
      h,
    );
    this.boxes.set(id, { x, y, w, h });
    return id;
  }

  rect(x: number, y: number, w: number, h: number, o: BoxOpts = {}) {
    return this.shape('rectangle', x, y, w, h, o);
  }

  ellipse(x: number, y: number, w: number, h: number, o: BoxOpts = {}) {
    return this.shape('ellipse', x, y, w, h, o);
  }

  diamond(x: number, y: number, w: number, h: number, o: BoxOpts = {}) {
    return this.shape('diamond', x, y, w, h, o);
  }

  text(x: number, y: number, text: string, o: { size?: number; color?: string; align?: 'left' | 'center' | 'right' } = {}) {
    const size = o.size ?? 16;
    const lines = text.split('\n');
    const w = Math.max(...lines.map(l => l.length)) * size * 0.55;
    const h = lines.length * size * 1.25;
    this.push(
      { type: 'text', id: nid(), x, y, text, fontSize: size, fontFamily: this.font, strokeColor: o.color ?? INK, textAlign: o.align ?? 'left' },
      // Centre- and right-aligned text is anchored at x (Excalidraw offsets it by the width).
      o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x,
      y,
      w,
      h,
    );
  }

  line(
    x: number,
    y: number,
    points: [number, number][],
    o: { color?: string; width?: number; dashed?: boolean; fill?: string; curved?: boolean } = {},
  ) {
    const xs = points.map(p => p[0]);
    const ys = points.map(p => p[1]);
    this.push(
      {
        type: 'line',
        id: nid(),
        x,
        y,
        points,
        strokeColor: o.color ?? LINE,
        strokeWidth: o.width ?? 2,
        strokeStyle: o.dashed ? 'dashed' : 'solid',
        roughness: this.rough,
        // A closed polygon (first point = last point) with a fill is drawn filled.
        ...(o.fill ? { backgroundColor: o.fill, fillStyle: 'solid' } : {}),
        roundness: o.curved ? { type: 2 } : null,
      },
      x + Math.min(...xs),
      y + Math.min(...ys),
      Math.max(...xs) - Math.min(...xs),
      Math.max(...ys) - Math.min(...ys),
    );
  }

  /** An arrow bound to two boxes drawn on this board (it follows them when moved). */
  arrow(from: string, to: string, o: { label?: string; color?: string; dashed?: boolean } = {}) {
    const a = this.boxes.get(from);
    const b = this.boxes.get(to);
    if (!a || !b) return;
    // Leave and enter on the facing edges (with a small gap), not the centres.
    const dx = b.x + b.w / 2 - (a.x + a.w / 2);
    const dy = b.y + b.h / 2 - (a.y + a.h / 2);
    const across = Math.abs(dx) >= Math.abs(dy);
    const g = 6;
    const sx = across ? (dx > 0 ? a.x + a.w + g : a.x - g) : a.x + a.w / 2;
    const sy = across ? a.y + a.h / 2 : dy > 0 ? a.y + a.h + g : a.y - g;
    const ex = across ? (dx > 0 ? b.x - g : b.x + b.w + g) : b.x + b.w / 2;
    const ey = across ? b.y + b.h / 2 : dy > 0 ? b.y - g : b.y + b.h + g;
    this.push(
      {
        type: 'arrow',
        id: nid(),
        x: sx,
        y: sy,
        width: ex - sx,
        height: ey - sy,
        strokeColor: o.color ?? '#868e96',
        strokeWidth: 2,
        strokeStyle: o.dashed ? 'dashed' : 'solid',
        roughness: this.rough,
        endArrowhead: 'arrow',
        start: { id: from },
        end: { id: to },
        ...(o.label ? { label: { text: o.label, fontSize: 14, fontFamily: this.font, strokeColor: SOFT } } : {}),
      },
      Math.min(sx, ex),
      Math.min(sy, ey),
      Math.abs(ex - sx),
      Math.abs(ey - sy),
    );
  }

  /** A sticky note. */
  note(x: number, y: number, text: string, tone: Tone, w = NOTE_W, h = NOTE_H) {
    return this.rect(x, y, w, h, { fill: TONES[tone].note, square: true, label: text, size: 15 });
  }

  /** Notes in rows inside a box of width `w`, starting at (x, y). Returns the bottom edge. */
  notes(x: number, y: number, w: number, texts: string[], tone: Tone, nw = NOTE_W, nh = NOTE_H) {
    const perRow = Math.max(1, Math.floor((w + GAP) / (nw + GAP)));
    texts.forEach((t, i) => this.note(x + (i % perRow) * (nw + GAP), y + Math.floor(i / perRow) * (nh + GAP), t, tone, nw, nh));
    return y + Math.ceil(texts.length / perRow) * (nh + GAP);
  }

  /** Title and subtitle at the top of the frame. */
  header(title: string, subtitle: string) {
    this.text(X0, Y0, title, { size: 40 });
    this.text(X0, Y0 + 58, subtitle, { size: 18, color: SOFT });
  }

  /**
   * One line made of differently coloured runs, left to right from (x, y).
   * The runs are grouped and tagged like the Nid rows (`customData.nidRun`),
   * so `realignNidRows` re-spaces them once the real font has loaded.
   * Returns the estimated width.
   */
  row(x: number, y: number, runs: Run[], size: number, widthPerChar = 0.55) {
    const group = nid();
    const gap = Math.round(size * 0.3);
    let cx = x;
    runs.forEach((run, i) => {
      const w = run.t.length * size * widthPerChar;
      this.push(
        {
          type: 'text',
          id: nid(),
          x: cx,
          y,
          text: run.t,
          fontSize: size,
          fontFamily: this.font,
          strokeColor: run.c ?? INK,
          groupIds: [group],
          customData: { nidRun: i, nidDir: 'ltr', nidGap: gap },
        },
        cx,
        y,
        w,
        size * 1.25,
      );
      cx += w + gap;
    });
    return cx - gap - x;
  }

  /** The converted elements without a frame (library pieces). */
  elements(): ExcalidrawElement[] {
    return convertToExcalidrawElements(this.items) as ExcalidrawElement[];
  }

  /** Wraps everything drawn so far in one frame named `name`. */
  build(name: string): ExcalidrawElement[] {
    const pad = 56;
    const frame = {
      type: 'frame',
      id: nid(),
      name,
      x: X0 - pad,
      y: Y0 - pad,
      width: this.x1 - X0 + pad * 2,
      height: this.y1 - Y0 + pad * 2,
      children: this.kids,
    };
    return convertToExcalidrawElements([...this.items, frame as unknown as Sk]) as ExcalidrawElement[];
  }
}

/* -------------------------------- layouts -------------------------------- */

interface Cell {
  c: number;
  r: number;
  cs?: number;
  rs?: number;
  title?: string;
  hint?: string;
  tone: Tone;
  notes?: string[];
  /** A big faint letter in the corner (SWOT). */
  letter?: string;
  /** Centred text instead of a title (bingo squares). */
  center?: string;
  /** White cell with a border instead of a tinted fill. */
  outline?: boolean;
}

interface AreasSpec {
  colW: number | number[];
  rowH: number | number[];
  gap?: number;
  cells: Cell[];
}

/** Coloured cells on a grid, with column/row spans. */
function areas(b: Board, ox: number, oy: number, spec: AreasSpec) {
  const gap = spec.gap ?? GAP;
  const cols = (i: number) => (Array.isArray(spec.colW) ? spec.colW[i] ?? spec.colW[0] : spec.colW);
  const rows = (i: number) => (Array.isArray(spec.rowH) ? spec.rowH[i] ?? spec.rowH[0] : spec.rowH);
  const colX = (i: number) => ox + Array.from({ length: i }, (_, k) => cols(k) + gap).reduce((a, v) => a + v, 0);
  const rowY = (i: number) => oy + Array.from({ length: i }, (_, k) => rows(k) + gap).reduce((a, v) => a + v, 0);
  const span = (start: number, n: number, size: (i: number) => number) =>
    Array.from({ length: n }, (_, k) => size(start + k)).reduce((a, v) => a + v, 0) + (n - 1) * gap;

  for (const cell of spec.cells) {
    const x = colX(cell.c);
    const y = rowY(cell.r);
    const w = span(cell.c, cell.cs ?? 1, cols);
    const h = span(cell.r, cell.rs ?? 1, rows);
    const tone = TONES[cell.tone];
    if (cell.center) {
      b.rect(x, y, w, h, { fill: tone.tint, stroke: cell.outline ? LINE : undefined, label: cell.center, size: 17 });
      continue;
    }
    b.rect(x, y, w, h, cell.outline ? { fill: '#ffffff', stroke: LINE } : { fill: tone.tint });
    if (cell.letter) {
      const size = Math.round(Math.min(w, h) * 0.5);
      // Widest capital (W) is about 0.95 em in Nunito; keep it inside the cell.
      b.text(x + w - size * 0.95 - 20, y + h - size * 1.25 - 6, cell.letter, { size, color: tone.note });
    }
    if (cell.title) b.text(x + 20, y + 16, cell.title, { size: 20, color: tone.solid });
    if (cell.hint) b.text(x + 20, y + 46, cell.hint, { size: 14, color: SOFT });
    if (cell.notes?.length) b.notes(x + 20, y + (cell.hint ? 84 : 58), w - 40, cell.notes, cell.tone);
  }
}

interface Column {
  title: string;
  tone: Tone;
  hint?: string;
  notes?: string[];
}

/** Coloured headers over tall lanes, notes stacked in each lane. */
function columns(b: Board, ox: number, oy: number, cols: Column[], o: { colW?: number; bodyH?: number } = {}) {
  const colW = o.colW ?? 260;
  const bodyH = o.bodyH ?? 520;
  cols.forEach((col, i) => {
    const x = ox + i * (colW + GAP);
    const tone = TONES[col.tone];
    b.rect(x, oy, colW, 52, { fill: tone.solid, label: col.title, size: 18, color: '#ffffff' });
    b.rect(x, oy + 60, colW, bodyH, { fill: tone.tint });
    let y = oy + 76;
    if (col.hint) {
      b.text(x + 16, y, col.hint, { size: 14, color: SOFT });
      y += 36;
    }
    (col.notes ?? []).forEach((t, k) => b.note(x + 16, y + k * (78 + GAP), t, col.tone, colW - 32, 78));
  });
}

interface TableSpec {
  cols: { title: string; tone: Tone }[];
  rows: { title: string; hint?: string }[];
  /** cells[row][col]: notes in that cell. */
  cells: (string[] | string | null)[][];
  rowHeadW?: number;
  colW?: number;
  rowH?: number;
  noteH?: number;
}

/** Column headers × row headers, a light cell at each crossing. */
function table(b: Board, ox: number, oy: number, t: TableSpec) {
  const rowHeadW = t.rowHeadW ?? 170;
  const colW = t.colW ?? 220;
  const rowH = t.rowH ?? 130;
  const noteH = t.noteH ?? 64;
  t.cols.forEach((col, c) =>
    b.rect(ox + rowHeadW + GAP + c * (colW + GAP), oy, colW, 52, { fill: TONES[col.tone].solid, label: col.title, size: 17, color: '#ffffff' }),
  );
  t.rows.forEach((row, r) => {
    const y = oy + 52 + GAP + r * (rowH + GAP);
    b.rect(ox, y, rowHeadW, rowH, {
      fill: DARK,
      label: row.hint ? `${row.title}\n${row.hint}` : row.title,
      size: 16,
      color: '#ffffff',
    });
    t.cols.forEach((col, c) => {
      const x = ox + rowHeadW + GAP + c * (colW + GAP);
      b.rect(x, y, colW, rowH, { fill: '#f8f9fa', stroke: LINE });
      const raw = t.cells[r]?.[c];
      const list = raw == null ? [] : Array.isArray(raw) ? raw : [raw];
      list.forEach((txt, k) => b.note(x + 12, y + 12 + k * (noteH + 8), txt, col.tone, colW - 24, noteH));
    });
  });
}

interface Milestone {
  date: string;
  title: string;
  text: string;
  tone: Tone;
}

/** A horizontal line with milestone cards alternating above and below. */
function timeline(b: Board, ox: number, oy: number, items: Milestone[], step = 250) {
  const lineY = oy + 230;
  const end = ox + step * items.length;
  b.line(ox, lineY, [[0, 0], [end - ox, 0]], { color: DARK, width: 4 });
  items.forEach((m, i) => {
    const cx = ox + step * i + step / 2;
    const tone = TONES[m.tone];
    const above = i % 2 === 0;
    const cardY = above ? lineY - 210 : lineY + 50;
    b.line(cx, above ? cardY + 150 : lineY + 12, [[0, 0], [0, 38]], { color: tone.solid, width: 2 });
    b.ellipse(cx - 12, lineY - 12, 24, 24, { fill: tone.solid });
    b.rect(cx - 105, cardY, 210, 150, { fill: tone.tint });
    b.text(cx - 89, cardY + 14, m.date, { size: 14, color: tone.solid });
    b.text(cx - 89, cardY + 38, m.title, { size: 19 });
    b.text(cx - 89, cardY + 70, m.text, { size: 14, color: SOFT });
  });
}

/** Ishikawa diagram: a spine to the problem, three causes above and three below. */
function fishbone(b: Board, ox: number, oy: number, problem: string, bones: { title: string; tone: Tone; causes: string[] }[]) {
  const spineY = oy + 300;
  const headX = ox + 1150;
  b.line(ox, spineY, [[0, 0], [headX - ox, 0]], { color: DARK, width: 4 });
  b.rect(headX, spineY - 70, 260, 140, { fill: DARK, label: problem, size: 20, color: '#ffffff' });
  bones.forEach((bone, i) => {
    const top = i < 3;
    const bx = ox + 120 + (i % 3) * 340;
    const tipY = top ? spineY - 230 : spineY + 230;
    const tone = TONES[bone.tone];
    // Bone from its tip down (or up) to the spine.
    b.line(bx, tipY, [[0, 0], [190, spineY - tipY]], { color: tone.solid, width: 3 });
    b.rect(bx - 90, top ? tipY - 58 : tipY + 14, 180, 44, { fill: tone.solid, label: bone.title, size: 16, color: '#ffffff' });
    bone.causes.forEach((cause, k) => {
      const t = (k + 1) / (bone.causes.length + 1);
      const px = bx + 190 * t;
      const py = tipY + (spineY - tipY) * t;
      b.line(px - 150, py, [[0, 0], [150, 0]], { color: tone.solid, width: 1 });
      b.text(px - 150, py - 22, cause, { size: 14, color: INK });
    });
  });
}

/** Three overlapping circles. */
function venn(b: Board, ox: number, oy: number, sets: { title: string; tone: Tone; notes: string[] }[], middle: string) {
  const d = 440;
  const pos = [
    [ox, oy],
    [ox + 270, oy],
    [ox + 135, oy + 230],
  ];
  sets.forEach((s, i) => {
    const [x, y] = pos[i];
    b.ellipse(x, y, d, d, { fill: TONES[s.tone].tint, stroke: TONES[s.tone].solid, strokeWidth: 2, opacity: 75 });
  });
  // Titles and notes in each circle's own part.
  const spots = [
    [ox + 60, oy + 110],
    [ox + 520, oy + 110],
    [ox + 300, oy + 520],
  ];
  sets.forEach((s, i) => {
    const [x, y] = spots[i];
    b.text(x, y, s.title, { size: 22, color: TONES[s.tone].solid });
    s.notes.forEach((n, k) => b.text(x, y + 38 + k * 24, `• ${n}`, { size: 15 }));
  });
  b.text(ox + 300, oy + 330, middle, { size: 16, color: DARK });
}

interface TreeNode {
  label: string;
  tone?: Tone;
  children?: TreeNode[];
}

/** Top-down tree with elbow connectors (org chart). */
function tree(b: Board, ox: number, oy: number, root: TreeNode) {
  const leafW = 200;
  const nodeW = 176;
  const nodeH = 72;
  const levelH = 150;
  const leaves = (n: TreeNode): number => (n.children?.length ? n.children.reduce((a, c) => a + leaves(c), 0) : 1);
  const place = (n: TreeNode, left: number, depth: number, parent?: { cx: number; bottom: number }, tone: Tone = 'blue') => {
    const width = leaves(n) * leafW;
    const cx = left + width / 2;
    const y = oy + depth * levelH;
    const t = n.tone ?? tone;
    if (parent) {
      const midY = parent.bottom + (y - parent.bottom) / 2;
      b.line(parent.cx, parent.bottom, [[0, 0], [0, midY - parent.bottom], [cx - parent.cx, midY - parent.bottom], [cx - parent.cx, y - parent.bottom]], {
        color: '#adb5bd',
        width: 2,
      });
    }
    b.rect(cx - nodeW / 2, y, nodeW, nodeH, depth === 0
      ? { fill: TONES[t].solid, label: n.label, size: 17, color: '#ffffff' }
      : { fill: TONES[t].tint, stroke: TONES[t].solid, label: n.label, size: 15 });
    let x = left;
    for (const c of n.children ?? []) {
      place(c, x, depth + 1, { cx, bottom: y + nodeH }, c.tone ?? t);
      x += leaves(c) * leafW;
    }
  };
  place(root, ox, 0);
}

/** Concentric circles, innermost last in the list drawn on top. `rings[0]` is the outer ring. */
function rings(b: Board, cx: number, cy: number, list: { label: string; tone: Tone; r: number }[]) {
  list.forEach(ring => b.ellipse(cx - ring.r, cy - ring.r, ring.r * 2, ring.r * 2, { fill: TONES[ring.tone].tint, stroke: TONES[ring.tone].solid, strokeWidth: 2 }));
  list.forEach((ring, i) => {
    const next = list[i + 1]?.r ?? 0;
    const y = i === list.length - 1 ? cy - 14 : cy - ring.r + (ring.r - next) / 2 - 14;
    b.text(cx - ring.label.length * 5.5, y, ring.label, { size: 20, color: TONES[ring.tone].solid });
  });
}

/** A titled list of checkboxes. */
function checklist(b: Board, x: number, y: number, w: number, title: string, tone: Tone, items: string[], done = 0) {
  const h = 70 + items.length * 46;
  b.rect(x, y, w, h, { fill: TONES[tone].tint });
  b.text(x + 20, y + 18, title, { size: 20, color: TONES[tone].solid });
  items.forEach((item, i) => {
    const iy = y + 64 + i * 46;
    b.rect(x + 20, iy, 24, 24, { fill: i < done ? TONES[tone].solid : '#ffffff', stroke: TONES[tone].solid, strokeWidth: 2, label: i < done ? '✓' : undefined, size: 14, color: '#ffffff' });
    b.text(x + 58, iy + 1, item, { size: 16, color: i < done ? SOFT : INK });
  });
  return h;
}

/** Dashed zone with a title and notes (retro scenes). */
function zone(b: Board, x: number, y: number, w: number, h: number, title: string, hint: string, tone: Tone, notes: string[]) {
  b.rect(x, y, w, h, { fill: TONES[tone].tint, stroke: TONES[tone].solid, dashed: true, strokeWidth: 2 });
  b.text(x + 20, y + 16, title, { size: 22, color: TONES[tone].solid });
  b.text(x + 20, y + 50, hint, { size: 14, color: SOFT });
  b.notes(x + 20, y + 84, w - 40, notes, tone);
}

/* ------------------------------- templates ------------------------------- */

/** Builds one board: header + layout, wrapped in a frame named after the template. */
const board = (title: string, subtitle: string, draw: (b: Board) => void) => () => {
  const b = new Board();
  b.header(title, subtitle);
  draw(b);
  return b.build(title);
};

interface Def {
  title: string;
  category: string;
  description: string;
  sizeLabel: string;
  subtitle: string;
  draw: (b: Board) => void;
}

const DEFS: Def[] = [
  /* -------------------------- Research & Analysis -------------------------- */
  {
    title: 'SWOT Analysis',
    category: 'Research & Analysis',
    description: 'Weigh strengths and weaknesses against the opportunities and threats around you.',
    sizeLabel: '2×2 grid',
    subtitle: 'Internal factors on top, external factors below.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 460,
        rowH: 330,
        cells: [
          { c: 0, r: 0, title: 'Strengths', hint: 'What do we do well?', tone: 'blue', letter: 'S', notes: ['Loyal customers', 'Strong brand'] },
          { c: 1, r: 0, title: 'Weaknesses', hint: 'Where can we improve?', tone: 'violet', letter: 'W', notes: ['Small team', 'Slow onboarding'] },
          { c: 0, r: 1, title: 'Opportunities', hint: 'What could we take advantage of?', tone: 'green', letter: 'O', notes: ['New markets', 'Partnerships'] },
          { c: 1, r: 1, title: 'Threats', hint: 'What could hurt us?', tone: 'yellow', letter: 'T', notes: ['New competitors', 'Rising costs'] },
        ],
      }),
  },
  {
    title: 'PESTLE Analysis',
    category: 'Research & Analysis',
    description: 'Scan the political, economic, social, technological, legal and environmental forces.',
    sizeLabel: '6 columns',
    subtitle: 'One column per outside force. Add a note for each factor.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: 'Political', tone: 'blue', hint: 'Policy, regulation', notes: ['New trade rules'] },
        { title: 'Economic', tone: 'green', hint: 'Growth, inflation', notes: ['Interest rates rising'] },
        { title: 'Social', tone: 'violet', hint: 'Habits, demographics', notes: ['Remote work trend'] },
        { title: 'Technological', tone: 'orange', hint: 'Innovation, tools', notes: ['AI assistants'] },
        { title: 'Legal', tone: 'red', hint: 'Laws, compliance', notes: ['Data privacy law'] },
        { title: 'Environmental', tone: 'teal', hint: 'Climate, resources', notes: ['Carbon reporting'] },
      ], { colW: 220, bodyH: 460 }),
  },
  {
    title: 'Empathy Map',
    category: 'Research & Analysis',
    description: 'Capture what a user says, thinks, does and feels, plus their pains and gains.',
    sizeLabel: '4 quadrants',
    subtitle: 'Fill it in from interviews and observation, not guesses.',
    draw: b => {
      areas(b, X0, TOP, {
        colW: 440,
        rowH: [290, 290, 190],
        cells: [
          { c: 0, r: 0, title: 'Says', hint: 'Quotes from interviews', tone: 'blue', notes: ['"I never find the file"'] },
          { c: 1, r: 0, title: 'Thinks', hint: 'Worries and hopes', tone: 'violet', notes: ['Is this worth it?'] },
          { c: 0, r: 1, title: 'Does', hint: 'Actions and habits', tone: 'green', notes: ['Exports to Excel'] },
          { c: 1, r: 1, title: 'Feels', hint: 'Emotions', tone: 'pink', notes: ['Frustrated'] },
          { c: 0, r: 2, title: 'Pains', hint: 'Fears, obstacles', tone: 'red', notes: ['Too many steps'] },
          { c: 1, r: 2, title: 'Gains', hint: 'Wants, success', tone: 'teal', notes: ['Saves an hour a day'] },
        ],
      });
      b.ellipse(X0 + 440 + GAP / 2 - 100, TOP + 290 + GAP / 2 - 60, 200, 120, { fill: '#ffffff', stroke: DARK, strokeWidth: 2, label: '👤 Persona', size: 18 });
    },
  },
  {
    title: 'Customer Journey Map',
    category: 'Research & Analysis',
    description: 'Follow a customer stage by stage: goals, actions, touchpoints, feelings and pain points.',
    sizeLabel: '5 stages × 5 rows',
    subtitle: 'Read left to right. Use the last row to plan improvements.',
    draw: b =>
      table(b, X0, TOP, {
        cols: [
          { title: 'Awareness', tone: 'violet' },
          { title: 'Consideration', tone: 'blue' },
          { title: 'Purchase', tone: 'teal' },
          { title: 'Retention', tone: 'green' },
          { title: 'Advocacy', tone: 'yellow' },
        ],
        rows: [{ title: 'Goals' }, { title: 'Actions' }, { title: 'Touchpoints' }, { title: 'Feelings' }, { title: 'Opportunities' }],
        cells: [
          ['Solve a problem', 'Compare options', 'Buy quickly', 'Get value', 'Share it'],
          ['Searches online', 'Reads reviews', 'Checks out', 'Uses weekly', 'Refers a friend'],
          ['Ads, social', 'Website', 'Checkout page', 'App, email', 'Referral link'],
          ['🙂 Curious', '🤔 Unsure', '😬 Anxious', '😀 Happy', '🤩 Proud'],
          ['Clear message', 'Comparison page', 'Fewer steps', 'Tips in app', 'Reward referrals'],
        ],
      }),
  },
  {
    title: 'Affinity Diagram',
    category: 'Research & Analysis',
    description: 'Dump raw ideas or findings, then sort them into groups and name each theme.',
    sizeLabel: 'Pool + 3 groups',
    subtitle: '1. Add notes to the pool  2. Move related notes together  3. Name each group.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 340,
        rowH: 500,
        cells: [
          { c: 0, r: 0, title: 'Idea pool', hint: 'Everything, unsorted', tone: 'gray', notes: ['Slow search', 'Love the templates', 'Need offline', 'Export is hidden'] },
          { c: 1, r: 0, title: 'Speed', hint: 'Name the theme', tone: 'blue', notes: ['Slow search', 'Long load time'] },
          { c: 2, r: 0, title: 'Discoverability', hint: 'Name the theme', tone: 'violet', notes: ['Export is hidden'] },
          { c: 3, r: 0, title: 'Delight', hint: 'Name the theme', tone: 'green', notes: ['Love the templates'] },
        ],
      }),
  },
  {
    title: 'Competitor Analysis',
    category: 'Research & Analysis',
    description: 'Compare your product with competitors on customers, features, pricing, strengths and weaknesses.',
    sizeLabel: '4 products × 5 rows',
    subtitle: 'One column per product. Keep each cell to a short fact.',
    draw: b =>
      table(b, X0, TOP, {
        cols: [
          { title: 'Our product', tone: 'blue' },
          { title: 'Competitor A', tone: 'violet' },
          { title: 'Competitor B', tone: 'orange' },
          { title: 'Competitor C', tone: 'teal' },
        ],
        rows: [{ title: 'Customers' }, { title: 'Key features' }, { title: 'Pricing' }, { title: 'Strengths' }, { title: 'Weaknesses' }],
        cells: [
          ['Small teams', 'Enterprises', 'Students', 'Freelancers'],
          ['AI diagrams', 'Integrations', 'Templates', 'Simple UI'],
          ['Free + Pro', '$$$', 'Free', '$'],
          ['Fast', 'Trusted', 'Cheap', 'Easy'],
          ['New brand', 'Complex', 'Few features', 'No teams'],
        ],
      }),
  },

  /* -------------------------- Strategy & Planning -------------------------- */
  {
    title: 'Startup Plan on a Page',
    category: 'Strategy & Planning',
    description: 'Plan a new product on one page: who it is for, their problem, your promise, and how it will make money.',
    sizeLabel: '9 blocks',
    subtitle: 'Work top to bottom: people and problem first, money last.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 330,
        rowH: [230, 210, 190],
        cells: [
          { c: 0, r: 0, title: '👥 Who it is for', hint: 'The people who feel the problem most', tone: 'green', notes: ['First users'] },
          { c: 1, r: 0, title: '😣 Their problem', hint: 'What hurts today, and how they cope', tone: 'red', notes: ['Problem'] },
          { c: 2, r: 0, title: '💬 Our promise', hint: 'One sentence a customer would repeat', tone: 'violet', notes: ['Promise'] },
          { c: 0, r: 1, title: '🛠 What we build', hint: 'The smallest thing that keeps the promise', tone: 'blue' },
          { c: 1, r: 1, title: '📣 How they find us', hint: 'Where these people already are', tone: 'yellow' },
          { c: 2, r: 1, title: '🛡 Hard to copy', hint: 'What others can\u2019t simply buy or clone', tone: 'orange' },
          { c: 0, r: 2, title: '📈 Signs of progress', hint: 'The few numbers we will watch', tone: 'teal' },
          { c: 1, r: 2, title: '💸 Costs', hint: 'People, tools, marketing', tone: 'gray' },
          { c: 2, r: 2, title: '💰 Income', hint: 'Who pays, how much, how often', tone: 'gray' },
        ],
      }),
  },
  {
    title: 'Business Model Overview',
    category: 'Strategy & Planning',
    description: 'Answer nine plain questions about how the business works, from customers and offer to costs and income.',
    sizeLabel: '3 × 3 questions',
    subtitle: 'Customers and offer in the middle row; what it takes on top; money at the bottom.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 380,
        rowH: [200, 220, 190],
        cells: [
          { c: 0, r: 0, title: 'Who helps us?', hint: 'Partners and suppliers', tone: 'blue' },
          { c: 1, r: 0, title: 'What must we do well?', hint: 'Main activities', tone: 'teal' },
          { c: 2, r: 0, title: 'What do we need?', hint: 'People, tech, brand, money', tone: 'teal' },
          { c: 0, r: 1, title: 'Who do we serve?', hint: 'Customer groups', tone: 'green', notes: ['Customer group'] },
          { c: 1, r: 1, title: 'What do we offer them?', hint: 'The value they get', tone: 'violet', notes: ['Offer'] },
          { c: 2, r: 1, title: 'How do we reach and keep them?', hint: 'Channels and relationship', tone: 'pink' },
          { c: 0, r: 2, cs: 2, title: 'What does it cost?', hint: 'Biggest costs', tone: 'orange' },
          { c: 2, r: 2, title: 'How do we earn?', hint: 'Prices and income', tone: 'yellow' },
        ],
      }),
  },
  {
    title: 'Offer & Customer Fit',
    category: 'Strategy & Planning',
    description: 'Line up what customers want against what you offer, row by row, to see where they fit and where they don\u2019t.',
    sizeLabel: '3 rows × 2 sides',
    subtitle: 'Fill the customer side first. Each row on the right should answer the row on the left.',
    draw: b => {
      table(b, X0, TOP, {
        rowHeadW: 190,
        colW: 420,
        rowH: 170,
        noteH: 64,
        cols: [
          { title: '👤 What the customer wants', tone: 'green' },
          { title: '🎁 What we offer', tone: 'violet' },
        ],
        rows: [
          { title: 'Tasks', hint: 'what they try to get done' },
          { title: 'Frustrations', hint: 'what gets in the way' },
          { title: 'Hopes', hint: 'what would delight them' },
        ],
        cells: [
          ['Plan the week', 'Shared planner'],
          ['Too many tools', 'Everything on one board'],
          ['Look organised', 'Ready-made templates'],
        ],
      });
      b.text(X0 + 190 + GAP, TOP + 52 + 3 * (170 + GAP) + 16, 'Fit check: does every frustration have an answer? Cross out offers nobody asked for.', { size: 16, color: SOFT });
    },
  },
  {
    title: 'Eisenhower Matrix',
    category: 'Strategy & Planning',
    description: 'Sort tasks by urgency and importance: do, schedule, delegate or drop.',
    sizeLabel: '2×2 grid',
    subtitle: 'Move every task into one box. Be honest about "important".',
    draw: b => {
      const ox = X0 + 60;
      const oy = TOP + 40;
      b.text(ox + 170, TOP, 'Urgent', { size: 18, color: SOFT });
      b.text(ox + 420 + GAP + 150, TOP, 'Not urgent', { size: 18, color: SOFT });
      b.text(X0, oy + 140, 'Important', { size: 16, color: SOFT });
      b.text(X0, oy + 300 + GAP + 130, 'Not\nimportant', { size: 16, color: SOFT });
      areas(b, ox + 40, oy, {
        colW: 420,
        rowH: 300,
        cells: [
          { c: 0, r: 0, title: 'Do first', hint: 'Deadlines, crises', tone: 'red', notes: ['Fix the outage'] },
          { c: 1, r: 0, title: 'Schedule', hint: 'Plans, growth', tone: 'blue', notes: ['Write roadmap'] },
          { c: 0, r: 1, title: 'Delegate', hint: 'Interruptions', tone: 'yellow', notes: ['Book travel'] },
          { c: 1, r: 1, title: 'Delete', hint: 'Time wasters', tone: 'gray', notes: ['Old reports'] },
        ],
      });
    },
  },
  {
    title: 'Growth-Share Matrix',
    category: 'Strategy & Planning',
    description: 'Place products by market growth and market share: stars, question marks, cash cows and dogs.',
    sizeLabel: '2×2 grid',
    subtitle: 'Growth goes up, market share goes left.',
    draw: b => {
      const ox = X0 + 60;
      b.text(X0, TOP + 120, 'High\ngrowth', { size: 16, color: SOFT });
      b.text(X0, TOP + 420, 'Low\ngrowth', { size: 16, color: SOFT });
      b.text(ox + 170, TOP + 2 * 290 + GAP + 14, 'High share', { size: 16, color: SOFT });
      b.text(ox + 420 + GAP + 170, TOP + 2 * 290 + GAP + 14, 'Low share', { size: 16, color: SOFT });
      areas(b, ox + 30, TOP, {
        colW: 420,
        rowH: 290,
        cells: [
          { c: 0, r: 0, title: '⭐ Stars', hint: 'Invest to grow', tone: 'yellow', notes: ['Product A'] },
          { c: 1, r: 0, title: '❓ Question marks', hint: 'Decide: build or drop', tone: 'violet', notes: ['Product B'] },
          { c: 0, r: 1, title: '🐄 Cash cows', hint: 'Keep, collect profit', tone: 'green', notes: ['Product C'] },
          { c: 1, r: 1, title: '🐕 Dogs', hint: 'Fix or retire', tone: 'gray', notes: ['Product D'] },
        ],
      });
    },
  },
  {
    title: 'Ansoff Matrix',
    category: 'Strategy & Planning',
    description: 'Choose a growth strategy from existing or new products in existing or new markets.',
    sizeLabel: '2×2 grid',
    subtitle: 'Risk grows as you move away from the top-left box.',
    draw: b => {
      const ox = X0 + 70;
      b.text(ox + 150, TOP, 'Existing products', { size: 17, color: SOFT });
      b.text(ox + 420 + GAP + 170, TOP, 'New products', { size: 17, color: SOFT });
      b.text(X0, TOP + 160, 'Existing\nmarkets', { size: 16, color: SOFT });
      b.text(X0, TOP + 460, 'New\nmarkets', { size: 16, color: SOFT });
      areas(b, ox + 20, TOP + 40, {
        colW: 420,
        rowH: 290,
        cells: [
          { c: 0, r: 0, title: 'Market penetration', hint: 'Sell more to current customers', tone: 'green' },
          { c: 1, r: 0, title: 'Product development', hint: 'New products, same customers', tone: 'blue' },
          { c: 0, r: 1, title: 'Market development', hint: 'Same products, new customers', tone: 'yellow' },
          { c: 1, r: 1, title: 'Diversification', hint: 'New products, new markets', tone: 'red' },
        ],
      });
    },
  },
  {
    title: 'OKR Planning',
    category: 'Strategy & Planning',
    description: 'Set objectives and the measurable key results and initiatives that move them.',
    sizeLabel: '3 objectives',
    subtitle: 'An objective says where to go; key results say how you will know.',
    draw: b =>
      table(b, X0, TOP, {
        rowHeadW: 220,
        cols: [
          { title: 'Key result 1', tone: 'blue' },
          { title: 'Key result 2', tone: 'blue' },
          { title: 'Key result 3', tone: 'blue' },
          { title: 'Initiatives', tone: 'green' },
        ],
        rows: [
          { title: 'Objective 1', hint: 'Delight new users' },
          { title: 'Objective 2', hint: 'Grow revenue' },
          { title: 'Objective 3', hint: 'Ship faster' },
        ],
        cells: [
          ['Activation 40% → 60%', 'NPS above 50', 'Onboarding < 5 min', 'New welcome tour'],
          ['MRR +20%', 'Churn < 3%', '100 Pro teams', 'Annual plan'],
          ['Weekly releases', 'Lead time < 2 days', 'Zero P1 bugs', 'CI speed-up'],
        ],
      }),
  },
  {
    title: 'Technology Roadmap',
    category: 'Strategy & Planning',
    description: 'Plan technology work by quarter across infrastructure, platform, product and security.',
    sizeLabel: '4 quarters × 4 lanes',
    subtitle: 'One lane per area. Move notes as plans change.',
    draw: b =>
      table(b, X0, TOP, {
        cols: [
          { title: 'Q1', tone: 'blue' },
          { title: 'Q2', tone: 'violet' },
          { title: 'Q3', tone: 'teal' },
          { title: 'Q4', tone: 'green' },
        ],
        rows: [{ title: 'Infrastructure' }, { title: 'Platform' }, { title: 'Product' }, { title: 'Security' }],
        cells: [
          ['Move to cloud', 'Autoscaling', null, 'Multi-region'],
          ['Public API v1', null, 'Webhooks', 'API v2'],
          ['Mobile app', 'Templates', 'AI assistant', null],
          ['SSO', 'Audit log', null, 'SOC 2'],
        ],
      }),
  },
  {
    title: 'Project Timeline',
    category: 'Strategy & Planning',
    description: 'Lay out milestones from kick-off to launch on one line.',
    sizeLabel: '6 milestones',
    subtitle: 'Edit the dates and add milestones by copying a card.',
    draw: b =>
      timeline(b, X0, TOP, [
        { date: 'Week 1', title: 'Kick-off', text: 'Goals, team, scope', tone: 'violet' },
        { date: 'Week 2', title: 'Research', text: 'Interviews, data', tone: 'blue' },
        { date: 'Week 4', title: 'Design', text: 'Prototypes, review', tone: 'teal' },
        { date: 'Week 7', title: 'Build', text: 'Sprints 1–3', tone: 'green' },
        { date: 'Week 9', title: 'Test', text: 'QA, beta users', tone: 'yellow' },
        { date: 'Week 10', title: 'Launch', text: 'Release, announce', tone: 'red' },
      ]),
  },

  /* ---------------------------- Agile Workflows ---------------------------- */
  {
    title: 'Kanban Board',
    category: 'Agile Workflows',
    description: 'Visualise work from backlog to done and limit what is in progress.',
    sizeLabel: '5 columns',
    subtitle: 'Move cards right as work progresses. Keep "In progress" small.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: 'Backlog', tone: 'gray', notes: ['Dark mode', 'Export to PDF', 'Search filters'] },
        { title: 'To do', tone: 'blue', notes: ['Login page', 'Email alerts'] },
        { title: 'In progress', tone: 'yellow', hint: 'Limit: 3', notes: ['Payment flow'] },
        { title: 'Review', tone: 'violet', notes: ['Onboarding copy'] },
        { title: 'Done', tone: 'green', notes: ['Sign-up form', 'Landing page'] },
      ]),
  },
  {
    title: 'Scrum Board',
    category: 'Agile Workflows',
    description: 'Track each user story of the sprint through to do, in progress, testing and done.',
    sizeLabel: '3 stories × 4 columns',
    subtitle: 'One row per story; its tasks move across the columns.',
    draw: b =>
      table(b, X0, TOP, {
        rowHeadW: 220,
        rowH: 160,
        cols: [
          { title: 'To do', tone: 'blue' },
          { title: 'In progress', tone: 'yellow' },
          { title: 'Testing', tone: 'violet' },
          { title: 'Done', tone: 'green' },
        ],
        rows: [
          { title: 'Story 1', hint: 'As a user I can log in' },
          { title: 'Story 2', hint: 'As a user I can pay' },
          { title: 'Story 3', hint: 'As an admin I see reports' },
        ],
        cells: [
          [['Reset password'], ['Login form'], null, ['DB schema']],
          [['Receipts'], ['Card form'], ['Stripe webhook'], null],
          [['Charts', 'CSV export'], null, null, null],
        ],
      }),
  },
  {
    title: 'Sprint Retrospective',
    category: 'Agile Workflows',
    description: 'Look back on a sprint: what went well, what did not, ideas and action items.',
    sizeLabel: '4 columns',
    subtitle: 'Add notes silently for 5 minutes, then discuss and vote.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: '😀 Went well', tone: 'green', notes: ['Great teamwork'] },
        { title: '😕 To improve', tone: 'red', notes: ['Too many meetings'] },
        { title: '💡 Ideas', tone: 'yellow', notes: ['Pair on reviews'] },
        { title: '✅ Action items', tone: 'blue', notes: ['Owner + date'] },
      ], { colW: 290 }),
  },
  {
    title: 'Daily Stand-up',
    category: 'Agile Workflows',
    description: 'Each person shares yesterday, today and blockers in a few minutes.',
    sizeLabel: '4 people × 3 columns',
    subtitle: 'Keep it under 15 minutes. Take blockers offline.',
    draw: b =>
      table(b, X0, TOP, {
        colW: 260,
        rowH: 100,
        cols: [
          { title: 'Yesterday', tone: 'blue' },
          { title: 'Today', tone: 'green' },
          { title: 'Blockers', tone: 'red' },
        ],
        rows: [{ title: '👩 Alex' }, { title: '🧑 Sam' }, { title: '👩 Priya' }, { title: '🧑 Jordan' }],
        cells: [
          ['Fixed login bug', 'Payment tests', null],
          ['API docs', 'Webhooks', 'Waiting on keys'],
          ['Design review', 'New icons', null],
          ['Release 1.2', 'Monitoring', null],
        ],
        noteH: 76,
      }),
  },
  {
    title: 'User Story Map',
    category: 'Agile Workflows',
    description: 'Lay out the user journey as activities, then slice stories into releases.',
    sizeLabel: '4 activities × 3 releases',
    subtitle: 'Backbone across the top; each row below is a release.',
    draw: b =>
      table(b, X0, TOP, {
        cols: [
          { title: 'Sign up', tone: 'violet' },
          { title: 'Browse', tone: 'blue' },
          { title: 'Buy', tone: 'teal' },
          { title: 'Track order', tone: 'green' },
        ],
        rows: [{ title: 'MVP' }, { title: 'Release 2' }, { title: 'Later' }],
        rowH: 160,
        cells: [
          [['Email sign-up'], ['List products'], ['Card payment'], ['Order status']],
          [['Google login'], ['Search', 'Filters'], ['Saved cards'], ['Email updates']],
          [['Team accounts'], ['Recommendations'], ['Wallets'], ['Live map']],
        ],
      }),
  },

  /* ------------------------- Meetings & Workshops -------------------------- */
  {
    title: 'Meeting Agenda & Minutes',
    category: 'Meetings & Workshops',
    description: 'Plan the agenda, take notes, record decisions and assign action items.',
    sizeLabel: '5 blocks',
    subtitle: 'Share it before the meeting; fill in decisions and actions during it.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 440,
        rowH: [190, 300, 230],
        cells: [
          { c: 0, r: 0, title: 'Details', hint: 'Date · Time · Attendees', tone: 'gray', outline: true },
          { c: 0, r: 1, title: 'Agenda', hint: 'Topic · Owner · Minutes', tone: 'blue', notes: ['1. Updates', '2. Budget'] },
          { c: 1, r: 0, rs: 2, title: 'Notes', hint: 'Key points discussed', tone: 'violet' },
          { c: 0, r: 2, title: 'Decisions', tone: 'green', notes: ['Approved Q3 plan'] },
          { c: 1, r: 2, title: 'Action items', hint: 'Task · Owner · Due', tone: 'orange', notes: ['Send recap — Sam'] },
        ],
      }),
  },
  {
    title: 'Project Kick-off',
    category: 'Meetings & Workshops',
    description: 'Align a new project on goals, scope, roles, timeline, risks and next steps.',
    sizeLabel: '6 blocks',
    subtitle: 'Walk through each block together at the first meeting.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 380,
        rowH: 280,
        cells: [
          { c: 0, r: 0, title: '🎯 Goals', hint: 'Why are we doing this?', tone: 'blue', notes: ['Launch by June'] },
          { c: 1, r: 0, title: '📦 Scope', hint: "In and out of scope", tone: 'violet' },
          { c: 2, r: 0, title: '👥 Team & roles', hint: 'Who does what', tone: 'teal' },
          { c: 0, r: 1, title: '🗓 Timeline', hint: 'Key dates', tone: 'green' },
          { c: 1, r: 1, title: '⚠️ Risks', hint: 'What could go wrong', tone: 'red' },
          { c: 2, r: 1, title: '➡️ Next steps', hint: 'First actions', tone: 'yellow' },
        ],
      }),
  },
  {
    title: 'RACI Matrix',
    category: 'Meetings & Workshops',
    description: 'Make clear who is Responsible, Accountable, Consulted and Informed for each task.',
    sizeLabel: '5 tasks × 4 people',
    subtitle: 'R = does it · A = owns it · C = consulted · I = informed. One A per task.',
    draw: b =>
      table(b, X0, TOP, {
        rowHeadW: 220,
        colW: 170,
        rowH: 84,
        noteH: 60,
        cols: [
          { title: 'Product lead', tone: 'blue' },
          { title: 'Designer', tone: 'violet' },
          { title: 'Engineer', tone: 'teal' },
          { title: 'Marketing', tone: 'orange' },
        ],
        rows: [{ title: 'Requirements' }, { title: 'Design' }, { title: 'Build' }, { title: 'Launch plan' }, { title: 'Announcement' }],
        cells: [
          ['A', 'C', 'C', 'I'],
          ['A', 'R', 'C', 'I'],
          ['A', 'C', 'R', 'I'],
          ['A', 'I', 'C', 'R'],
          ['C', 'I', 'I', 'A'],
        ],
      }),
  },
  {
    title: 'What? So What? Now What?',
    category: 'Meetings & Workshops',
    description: 'Reflect on an event: what happened, why it matters and what to do next.',
    sizeLabel: '3 columns',
    subtitle: 'Fill the columns in order; each one builds on the last.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: 'What?', tone: 'blue', hint: 'Facts: what happened?', notes: ['Launch slipped 1 week'] },
        { title: 'So what?', tone: 'violet', hint: 'Why does it matter?', notes: ['Missed the campaign'] },
        { title: 'Now what?', tone: 'green', hint: 'What will we do?', notes: ['Add a buffer week'] },
      ], { colW: 360 }),
  },

  /* ----------------------------- Brainstorming ----------------------------- */
  {
    title: 'How Might We',
    category: 'Brainstorming',
    description: 'Turn a problem into "How might we…" questions, then vote on the best ones.',
    sizeLabel: 'Problem + 3 themes',
    subtitle: 'Phrase each note as a question starting with "How might we…".',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 380,
        rowH: [150, 380, 180],
        cells: [
          { c: 0, r: 0, cs: 3, title: 'Problem', hint: 'New users drop off before they create their first board.', tone: 'gray', outline: true },
          { c: 0, r: 1, title: 'Theme 1', tone: 'blue', notes: ['HMW make the first step obvious?'] },
          { c: 1, r: 1, title: 'Theme 2', tone: 'violet', notes: ['HMW show value in 1 minute?'] },
          { c: 2, r: 1, title: 'Theme 3', tone: 'teal', notes: ['HMW make it fun?'] },
          { c: 0, r: 2, cs: 3, title: '🗳 Top votes', hint: 'Move the winning questions here', tone: 'yellow' },
        ],
      }),
  },
  {
    title: 'Brainwriting',
    category: 'Brainstorming',
    description: 'Everyone writes ideas silently, then builds on the previous round.',
    sizeLabel: '4 people × 3 rounds',
    subtitle: 'Round 1: write 1 idea each. Rounds 2–3: build on the idea above yours.',
    draw: b =>
      table(b, X0, TOP, {
        cols: [
          { title: 'Person 1', tone: 'blue' },
          { title: 'Person 2', tone: 'violet' },
          { title: 'Person 3', tone: 'teal' },
          { title: 'Person 4', tone: 'orange' },
        ],
        rows: [{ title: 'Round 1' }, { title: 'Round 2' }, { title: 'Round 3' }],
        cells: [
          ['Idea', 'Idea', 'Idea', 'Idea'],
          [null, null, null, null],
          [null, null, null, null],
        ],
      }),
  },
  {
    title: 'Reverse Brainstorming',
    category: 'Brainstorming',
    description: 'Ask how to make the problem worse, then flip each answer into a solution.',
    sizeLabel: '3 columns',
    subtitle: 'Bad ideas are welcome on the left. Flip them on the right.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: 'The problem', tone: 'gray', notes: ['Customers wait too long for support'] },
        { title: '😈 How to make it worse?', tone: 'red', notes: ['Hide the contact form', 'Never reply on weekends'] },
        { title: '😇 Flip it: solutions', tone: 'green', notes: ['Contact button on every page', 'Weekend rota'] },
      ], { colW: 340 }),
  },
  {
    title: 'Pros & Cons',
    category: 'Brainstorming',
    description: 'List the pros and cons of an option and write down the decision.',
    sizeLabel: '2 columns + decision',
    subtitle: 'Give each point a weight from 1 to 3 if some matter more.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 440,
        rowH: [110, 380, 150],
        cells: [
          { c: 0, r: 0, cs: 2, title: 'Option', hint: 'Should we move to a 4-day week?', tone: 'gray', outline: true },
          { c: 0, r: 1, title: '👍 Pros', tone: 'green', notes: ['Happier team', 'Easier hiring'] },
          { c: 1, r: 1, title: '👎 Cons', tone: 'red', notes: ['Less overlap with clients'] },
          { c: 0, r: 2, cs: 2, title: '✅ Decision', hint: 'What did we decide, and why?', tone: 'blue' },
        ],
      }),
  },

  /* ------------------------------ Diagramming ------------------------------ */
  {
    title: 'Fishbone Diagram',
    category: 'Diagramming',
    description: 'Find the root causes of a problem, grouped into six categories.',
    sizeLabel: '6 cause groups',
    subtitle: 'Write the problem in the head, then ask "why?" along each bone.',
    draw: b =>
      fishbone(b, X0, TOP, 'Late deliveries', [
        { title: 'People', tone: 'blue', causes: ['Not enough drivers', 'No training'] },
        { title: 'Process', tone: 'violet', causes: ['Manual routing', 'Late approvals'] },
        { title: 'Tools', tone: 'teal', causes: ['Old scanners'] },
        { title: 'Materials', tone: 'green', causes: ['Stock-outs'] },
        { title: 'Environment', tone: 'yellow', causes: ['Traffic', 'Weather'] },
        { title: 'Measurement', tone: 'red', causes: ['No tracking data'] },
      ]),
  },
  {
    title: 'Venn Diagram',
    category: 'Diagramming',
    description: 'Compare three things and find what they share.',
    sizeLabel: '3 circles',
    subtitle: 'Unique points in each circle; shared points where circles overlap.',
    draw: b =>
      venn(
        b,
        X0 + 40,
        TOP,
        [
          { title: 'Product A', tone: 'blue', notes: ['Cheap', 'Simple'] },
          { title: 'Product B', tone: 'violet', notes: ['Powerful', 'Integrations'] },
          { title: 'Product C', tone: 'green', notes: ['Mobile first', 'Offline'] },
        ],
        'All three:\nTemplates',
      ),
  },
  {
    title: 'Org Chart',
    category: 'Diagramming',
    description: 'Show who reports to whom, from leadership down to teams.',
    sizeLabel: '3 levels',
    subtitle: 'Copy a box to add a person; lines are free to move.',
    draw: b =>
      tree(b, X0, TOP, {
        label: 'CEO',
        tone: 'blue',
        children: [
          { label: 'CTO', tone: 'violet', children: [{ label: 'Engineering' }, { label: 'Data' }] },
          { label: 'COO', tone: 'teal', children: [{ label: 'Operations' }, { label: 'Support' }] },
          { label: 'CMO', tone: 'orange', children: [{ label: 'Marketing' }, { label: 'Sales' }] },
        ],
      }),
  },

  /* ------------------------------- Education ------------------------------- */
  {
    title: 'Frayer Model',
    category: 'Education',
    description: 'Learn a word or concept through its definition, characteristics, examples and non-examples.',
    sizeLabel: '4 boxes + word',
    subtitle: 'Write the word in the middle, then fill each corner.',
    draw: b => {
      areas(b, X0, TOP, {
        colW: 420,
        rowH: 280,
        cells: [
          { c: 0, r: 0, title: 'Definition', tone: 'blue', notes: ['In your own words'] },
          { c: 1, r: 0, title: 'Characteristics', tone: 'violet', notes: ['Key facts'] },
          { c: 0, r: 1, title: 'Examples', tone: 'green', notes: ['Example'] },
          { c: 1, r: 1, title: 'Non-examples', tone: 'red', notes: ['Not this'] },
        ],
      });
      b.ellipse(X0 + 420 + GAP / 2 - 120, TOP + 280 + GAP / 2 - 55, 240, 110, { fill: '#ffffff', stroke: DARK, strokeWidth: 2, label: 'Word', size: 24 });
    },
  },
  {
    title: 'Cornell Notes',
    category: 'Education',
    description: 'Take notes on the right, write cue questions on the left and a summary at the bottom.',
    sizeLabel: 'Cues · notes · summary',
    subtitle: 'After class, cover the notes and answer the cues to review.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: [300, 640],
        rowH: [90, 460, 180],
        cells: [
          { c: 0, r: 0, cs: 2, title: 'Topic · Date', tone: 'gray', outline: true },
          { c: 0, r: 1, title: 'Cues', hint: 'Questions, keywords', tone: 'violet', notes: ['What is…?'] },
          { c: 1, r: 1, title: 'Notes', hint: 'Main ideas during class', tone: 'blue' },
          { c: 0, r: 2, cs: 2, title: 'Summary', hint: 'The lesson in 2–3 sentences', tone: 'green' },
        ],
      }),
  },
  {
    title: 'KWL Chart',
    category: 'Education',
    description: 'What I Know, what I Want to know, and what I Learned about a topic.',
    sizeLabel: '3 columns',
    subtitle: 'Fill K and W before the lesson, L after it.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: 'K — What I know', tone: 'blue', notes: ['Fact I already know'] },
        { title: 'W — What I want to know', tone: 'yellow', notes: ['Question'] },
        { title: 'L — What I learned', tone: 'green', notes: ['New idea'] },
      ], { colW: 340 }),
  },

  /* -------------------------- Icebreakers & Games -------------------------- */
  {
    title: 'Team Bingo',
    category: 'Icebreakers & Games',
    description: 'Find a teammate for each square. Five in a row wins.',
    sizeLabel: '5×5 card',
    subtitle: 'Write a name in each square that fits someone on the team.',
    draw: b => {
      const items = [
        'Speaks 3 languages', 'Has a pet', 'Ran a marathon', 'Plays an instrument', 'Was born abroad',
        'Loves cooking', 'Hates coffee', 'Has 3+ siblings', 'Can juggle', 'Reads every day',
        'Early bird', 'Night owl', '⭐ FREE', 'Has been on TV', 'Bikes to work',
        'Knows sign language', 'Collects something', 'Climbed a mountain', 'Grows plants', 'Has a twin',
        'Writes code', 'Paints or draws', 'Never seen snow', 'Plays chess', 'Loves horror films',
      ];
      const tones: Tone[] = ['blue', 'violet', 'teal', 'green', 'yellow'];
      areas(b, X0, TOP, {
        colW: 170,
        rowH: 130,
        gap: 8,
        cells: items.map((t, i) => ({ c: i % 5, r: Math.floor(i / 5), tone: i === 12 ? 'orange' : tones[(i + Math.floor(i / 5)) % 5], center: t })),
      });
    },
  },
  {
    title: 'Two Truths and a Lie',
    category: 'Icebreakers & Games',
    description: 'Each player shares three statements; the team guesses which one is the lie.',
    sizeLabel: '4 players',
    subtitle: 'Write three statements, then everyone votes on the lie.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: 'Player 1', tone: 'blue', notes: ['Statement 1', 'Statement 2', 'Statement 3', '🗳 Guess: _'] },
        { title: 'Player 2', tone: 'violet', notes: ['Statement 1', 'Statement 2', 'Statement 3', '🗳 Guess: _'] },
        { title: 'Player 3', tone: 'teal', notes: ['Statement 1', 'Statement 2', 'Statement 3', '🗳 Guess: _'] },
        { title: 'Player 4', tone: 'orange', notes: ['Statement 1', 'Statement 2', 'Statement 3', '🗳 Guess: _'] },
      ], { bodyH: 430 }),
  },
];

/* ------------------------ second batch (more frameworks) ------------------------ */

/** Axis labels around a 2×2 grid drawn with `areas` at (gx, gy) with cells cw × ch. */
function axes2x2(b: Board, gx: number, gy: number, cw: number, ch: number, top: [string, string], left: [string, string]) {
  b.text(gx + cw / 2 - top[0].length * 4.5, gy - 32, top[0], { size: 17, color: SOFT });
  b.text(gx + cw + GAP + cw / 2 - top[1].length * 4.5, gy - 32, top[1], { size: 17, color: SOFT });
  b.text(gx - 130, gy + ch / 2 - 20, left[0], { size: 16, color: SOFT });
  b.text(gx - 130, gy + ch + GAP + ch / 2 - 20, left[1], { size: 16, color: SOFT });
}

const MORE_DEFS: Def[] = [
  /* ---------------------------- Agile Workflows ---------------------------- */
  {
    title: 'Sailboat Retrospective',
    category: 'Agile Workflows',
    description: 'A visual retro: wind that pushes the team forward, anchors that hold it back, rocks ahead and the island it is sailing to.',
    sizeLabel: '4 zones',
    subtitle: 'Add notes to each zone, then discuss from anchors to island.',
    draw: b => {
      const ox = X0;
      const oy = TOP;
      const cx = ox + 700;
      b.rect(ox, oy + 400, 1400, 380, { fill: '#d0ebff', square: true });
      b.line(ox, oy + 400, Array.from({ length: 15 }, (_, i) => [i * 100, i % 2 ? -14 : 0] as [number, number]), { color: '#74c0fc', width: 3, curved: true });
      // Boat
      b.line(cx - 150, oy + 360, [[0, 0], [300, 0], [250, 70], [50, 70], [0, 0]], { color: DARK, width: 2, fill: '#e8590c' });
      b.line(cx, oy + 90, [[0, 0], [0, 270]], { color: DARK, width: 4 });
      b.line(cx + 6, oy + 100, [[0, 0], [0, 240], [150, 240], [0, 0]], { color: DARK, width: 2, fill: '#ffffff' });
      b.line(cx - 6, oy + 140, [[0, 0], [0, 200], [-110, 200], [0, 0]], { color: DARK, width: 2, fill: '#fff3bf' });
      // Wind and anchor rope
      b.line(ox + 440, oy + 130, [[0, 0], [90, -24], [180, 0]], { color: TONES.teal.solid, width: 3, curved: true });
      b.line(ox + 440, oy + 190, [[0, 0], [90, -24], [180, 0]], { color: TONES.teal.solid, width: 3, curved: true });
      b.line(cx - 110, oy + 430, [[0, 0], [-170, 130]], { color: SOFT, width: 2, dashed: true });
      zone(b, ox + 20, oy, 400, 300, '💨 Wind', 'What pushes us forward?', 'teal', ['Clear goals', 'Good pairing']);
      zone(b, ox + 980, oy, 400, 300, '🏝 Island', 'Where do we want to go?', 'green', ['Ship v2 in May']);
      zone(b, ox + 20, oy + 460, 400, 300, '⚓ Anchors', 'What slows us down?', 'red', ['Flaky tests', 'Unclear specs']);
      zone(b, ox + 980, oy + 460, 400, 300, '🪨 Rocks', 'What risks are ahead?', 'orange', ['Holiday season']);
    },
  },
  {
    title: 'Hot Air Balloon Retrospective',
    category: 'Agile Workflows',
    description: 'A retro around a balloon: hot air lifts the team, sandbags hold it down, storms are risks and sunshine is what went well.',
    sizeLabel: '4 zones',
    subtitle: 'Fill each zone, then agree on which sandbag to drop first.',
    draw: b => {
      const ox = X0;
      const oy = TOP;
      const cx = ox + 700;
      b.ellipse(cx - 230, oy + 40, 120, 50, { fill: '#ffffff', stroke: LINE });
      b.ellipse(cx + 120, oy + 90, 140, 56, { fill: '#ffffff', stroke: LINE });
      b.ellipse(cx - 140, oy + 20, 280, 320, { fill: TONES.red.tint, stroke: TONES.red.solid, strokeWidth: 3 });
      b.line(cx - 70, oy + 40, [[0, 0], [-40, 140], [0, 280]], { color: TONES.red.solid, width: 2, curved: true });
      b.line(cx + 70, oy + 40, [[0, 0], [40, 140], [0, 280]], { color: TONES.red.solid, width: 2, curved: true });
      b.line(cx - 90, oy + 310, [[0, 0], [45, 110]], { color: DARK, width: 2 });
      b.line(cx + 90, oy + 310, [[0, 0], [-45, 110]], { color: DARK, width: 2 });
      b.rect(cx - 55, oy + 420, 110, 80, { fill: '#ffd8a8', stroke: TONES.orange.solid, strokeWidth: 2 });
      b.line(cx - 40, oy + 500, [[0, 0], [0, 40]], { color: DARK, width: 1 });
      b.rect(cx - 56, oy + 540, 32, 40, { fill: '#ced4da', stroke: DARK, label: 'kg', size: 12 });
      b.line(cx + 40, oy + 500, [[0, 0], [0, 40]], { color: DARK, width: 1 });
      b.rect(cx + 24, oy + 540, 32, 40, { fill: '#ced4da', stroke: DARK, label: 'kg', size: 12 });
      zone(b, ox + 20, oy, 420, 320, '🔥 Hot air', 'What lifts us up?', 'orange', ['Supportive team', 'Fast feedback']);
      zone(b, ox + 960, oy, 420, 320, '⛈ Storms', 'What risks are ahead?', 'violet', ['New regulation']);
      zone(b, ox + 20, oy + 380, 420, 320, '🎒 Sandbags', 'What holds us down?', 'gray', ['Too many meetings']);
      zone(b, ox + 960, oy + 380, 420, 320, '☀️ Sunshine', 'What went well?', 'yellow', ['Launch on time']);
    },
  },
  {
    title: 'Start, Stop, Continue',
    category: 'Agile Workflows',
    description: 'A quick retro: what the team should start doing, stop doing and keep doing.',
    sizeLabel: '3 columns',
    subtitle: 'Turn the top-voted notes into actions with an owner.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: '▶️ Start', tone: 'green', hint: 'What should we begin?', notes: ['Demo every Friday'] },
        { title: '⏹ Stop', tone: 'red', hint: 'What is not helping?', notes: ['Late-night deploys'] },
        { title: '🔁 Continue', tone: 'blue', hint: 'What works well?', notes: ['Pair programming'] },
      ], { colW: 360 }),
  },
  {
    title: 'Starfish Retrospective',
    category: 'Agile Workflows',
    description: 'A finer-grained retro: keep doing, more of, less of, stop doing and start doing.',
    sizeLabel: '5 columns',
    subtitle: 'Five arms of the starfish, one column each.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: 'Keep doing', tone: 'green', notes: ['Code reviews'] },
        { title: 'More of', tone: 'blue', notes: ['User testing'] },
        { title: 'Less of', tone: 'yellow', notes: ['Status meetings'] },
        { title: 'Stop doing', tone: 'red', notes: ['Scope creep'] },
        { title: 'Start doing', tone: 'violet', notes: ['Tech-debt Fridays'] },
      ], { colW: 250 }),
  },
  {
    title: '4L Retrospective',
    category: 'Agile Workflows',
    description: 'Reflect on what the team Liked, Learned, Lacked and Longed for.',
    sizeLabel: '2×2 grid',
    subtitle: 'Everyone adds notes to all four boxes, then the team groups them.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 460,
        rowH: 300,
        cells: [
          { c: 0, r: 0, title: '💚 Liked', hint: 'What did you enjoy?', tone: 'green', notes: ['Team spirit'] },
          { c: 1, r: 0, title: '📘 Learned', hint: 'What did you discover?', tone: 'blue', notes: ['New test tool'] },
          { c: 0, r: 1, title: '🕳 Lacked', hint: 'What was missing?', tone: 'red', notes: ['Clear priorities'] },
          { c: 1, r: 1, title: '✨ Longed for', hint: 'What do you wish for?', tone: 'violet', notes: ['More focus time'] },
        ],
      }),
  },
  {
    title: 'Estimation Cards',
    category: 'Agile Workflows',
    description: 'Estimate a story together: everyone picks a card, reveal at once, discuss the outliers and vote again.',
    sizeLabel: 'Cards + votes',
    subtitle: 'Read the story, pick a card each, reveal together.',
    draw: b => {
      areas(b, X0, TOP, { colW: 1210, rowH: 110, cells: [{ c: 0, r: 0, title: 'Story', hint: 'As a user I want to reset my password so that I can get back in.', tone: 'gray', outline: true }] });
      ['0', '1', '2', '3', '5', '8', '13', '21', '?', '☕'].forEach((v, i) =>
        b.rect(X0 + i * 122, TOP + 140, 110, 150, { fill: '#ffffff', stroke: TONES.blue.solid, strokeWidth: 2, label: v, size: 40, color: TONES.blue.solid }),
      );
      table(b, X0, TOP + 330, {
        colW: 200,
        rowH: 80,
        noteH: 56,
        cols: [
          { title: 'Round 1', tone: 'blue' },
          { title: 'Round 2', tone: 'violet' },
          { title: 'Final', tone: 'green' },
        ],
        rows: [{ title: '👩 Alex' }, { title: '🧑 Sam' }, { title: '👩 Priya' }, { title: '🧑 Jordan' }],
        cells: [['3', '5', '5'], ['8', '5', null], ['5', '5', null], ['2', '3', null]],
      });
    },
  },
  {
    title: 'Magic Estimation',
    category: 'Agile Workflows',
    description: 'Estimate a whole backlog fast: the team silently moves stories into story-point columns.',
    sizeLabel: 'Backlog + 7 sizes',
    subtitle: 'Move stories from the backlog into a column. Discuss only the ones that keep moving.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: 'Backlog', tone: 'gray', notes: ['Search', 'Dark mode', 'Export', 'SSO'] },
        { title: '1', tone: 'teal', notes: ['Fix typo'] },
        { title: '2', tone: 'teal' },
        { title: '3', tone: 'blue', notes: ['Filters'] },
        { title: '5', tone: 'blue' },
        { title: '8', tone: 'violet', notes: ['Payments'] },
        { title: '13', tone: 'orange' },
        { title: '?', tone: 'red' },
      ], { colW: 160, bodyH: 460 }),
  },
  {
    title: 'Social Media Pipeline',
    category: 'Agile Workflows',
    description: 'Move posts from idea to published: drafting, design, review and scheduling.',
    sizeLabel: '6 columns',
    subtitle: 'One card per post. Add the channel and date on the card.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: '💡 Ideas', tone: 'gray', notes: ['Customer story', 'Behind the scenes'] },
        { title: '✍️ Drafting', tone: 'blue', notes: ['Launch thread'] },
        { title: '🎨 Design', tone: 'violet', notes: ['Product GIF'] },
        { title: '👀 Review', tone: 'yellow' },
        { title: '🗓 Scheduled', tone: 'teal', notes: ['Tips #4 · Tue'] },
        { title: '✅ Published', tone: 'green', notes: ['Tips #3'] },
      ], { colW: 220 }),
  },

  /* -------------------------- Strategy & Planning -------------------------- */
  {
    title: 'Effort / Impact Matrix',
    category: 'Strategy & Planning',
    description: 'Prioritise ideas by the impact they bring and the effort they take.',
    sizeLabel: '2×2 grid',
    subtitle: 'Start with the quick wins; question the thankless tasks.',
    draw: b => {
      const gx = X0 + 140;
      const gy = TOP + 40;
      axes2x2(b, gx, gy, 420, 290, ['Low effort', 'High effort'], ['High\nimpact', 'Low\nimpact']);
      areas(b, gx, gy, {
        colW: 420,
        rowH: 290,
        cells: [
          { c: 0, r: 0, title: '⚡ Quick wins', hint: 'Do these now', tone: 'green', notes: ['Better onboarding email'] },
          { c: 1, r: 0, title: '🏗 Major projects', hint: 'Plan them carefully', tone: 'blue', notes: ['New mobile app'] },
          { c: 0, r: 1, title: '🧩 Fill-ins', hint: 'When there is time', tone: 'yellow', notes: ['Update FAQ'] },
          { c: 1, r: 1, title: '🚫 Thankless tasks', hint: 'Avoid or rethink', tone: 'red', notes: ['Rebuild old reports'] },
        ],
      });
    },
  },
  {
    title: 'Stakeholder Map',
    category: 'Strategy & Planning',
    description: 'Place stakeholders by their power and interest, and decide how to engage each group.',
    sizeLabel: '2×2 grid',
    subtitle: 'Put a note for each person or group in the box that fits.',
    draw: b => {
      const gx = X0 + 140;
      const gy = TOP + 40;
      axes2x2(b, gx, gy, 420, 290, ['Low interest', 'High interest'], ['High\npower', 'Low\npower']);
      areas(b, gx, gy, {
        colW: 420,
        rowH: 290,
        cells: [
          { c: 0, r: 0, title: 'Keep satisfied', hint: 'Consult on big decisions', tone: 'yellow', notes: ['CFO'] },
          { c: 1, r: 0, title: 'Manage closely', hint: 'Involve and update often', tone: 'red', notes: ['Sponsor', 'Head of sales'] },
          { c: 0, r: 1, title: 'Monitor', hint: 'Light touch', tone: 'gray', notes: ['Vendors'] },
          { c: 1, r: 1, title: 'Keep informed', hint: 'Regular updates', tone: 'blue', notes: ['Support team'] },
        ],
      });
    },
  },
  {
    title: 'Risk Assessment Matrix',
    category: 'Strategy & Planning',
    description: 'Score each risk by likelihood and impact to see which ones need action first.',
    sizeLabel: '5×5 grid',
    subtitle: 'Score = likelihood × impact. Move each risk note onto its square.',
    draw: b => {
      const gx = X0 + 170;
      const cw = 150;
      const ch = 100;
      const gap = 6;
      const likelihood = ['5 Almost certain', '4 Likely', '3 Possible', '2 Unlikely', '1 Rare'];
      const impact = ['1 Minor', '2 Moderate', '3 Major', '4 Severe', '5 Critical'];
      const cells: Cell[] = [];
      likelihood.forEach((_, r) =>
        impact.forEach((__, c) => {
          const score = (5 - r) * (c + 1);
          const tone: Tone = score <= 4 ? 'green' : score <= 9 ? 'yellow' : score <= 14 ? 'orange' : 'red';
          cells.push({ c, r, tone, center: String(score) });
        }),
      );
      areas(b, gx, TOP, { colW: cw, rowH: ch, gap, cells });
      likelihood.forEach((l, r) => b.text(X0, TOP + r * (ch + gap) + ch / 2 - 10, l, { size: 15, color: SOFT }));
      impact.forEach((l, c) => b.text(gx + c * (cw + gap) + 20, TOP + 5 * (ch + gap) + 8, l, { size: 15, color: SOFT }));
      b.text(gx + 290, TOP + 5 * (ch + gap) + 40, 'Impact →', { size: 17, color: DARK });
      const rx = gx + 5 * (cw + gap) + 40;
      b.rect(rx, TOP, 320, 5 * (ch + gap) - gap, { fill: TONES.gray.tint });
      b.text(rx + 20, TOP + 16, 'Risks', { size: 20, color: DARK });
      b.notes(rx + 20, TOP + 58, 280, ['Key supplier fails', 'Data breach', 'Budget cut'], 'gray', 280, 64);
    },
  },
  {
    title: 'Strategy Diamond',
    category: 'Strategy & Planning',
    description: 'Shape a strategy around five questions: arenas, vehicles, differentiators, staging and economic logic.',
    sizeLabel: '5 facets',
    subtitle: 'Answer each facet; they must fit together into one strategy.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 340,
        rowH: 230,
        cells: [
          { c: 1, r: 0, title: '🗺 Arenas', hint: 'Where will we be active?', tone: 'blue', notes: ['SMB market, EU'] },
          { c: 0, r: 1, title: '🚚 Vehicles', hint: 'How will we get there?', tone: 'teal', notes: ['Partnerships'] },
          { c: 1, r: 1, title: '💶 Economic logic', hint: 'How will we make money?', tone: 'violet', notes: ['Subscriptions'] },
          { c: 2, r: 1, title: '🏆 Differentiators', hint: 'How will we win?', tone: 'orange', notes: ['Best onboarding'] },
          { c: 1, r: 2, title: '⏱ Staging', hint: 'Speed and order of moves', tone: 'green', notes: ['DE first, then FR'] },
        ],
      }),
  },
  {
    title: 'Purpose Circles',
    category: 'Strategy & Planning',
    description: 'Put your purpose at the centre, then the way you work around it and what you offer on the outside.',
    sizeLabel: '3 rings',
    subtitle: 'Start in the middle: purpose → approach → offer.',
    draw: b => {
      rings(b, X0 + 330, TOP + 330, [
        { label: 'Offer', tone: 'teal', r: 320 },
        { label: 'Approach', tone: 'blue', r: 215 },
        { label: 'Purpose', tone: 'yellow', r: 110 },
      ]);
      areas(b, X0 + 720, TOP + 20, {
        colW: 520,
        rowH: 200,
        cells: [
          { c: 0, r: 0, title: 'Purpose', hint: 'Why does this matter to us?', tone: 'yellow', notes: ['Ideas deserve a canvas'] },
          { c: 0, r: 1, title: 'Approach', hint: 'What do we do differently?', tone: 'blue', notes: ['Simple, visual, AI-assisted'] },
          { c: 0, r: 2, title: 'Offer', hint: 'What people actually get', tone: 'teal', notes: ['Whiteboard app'] },
        ],
      });
    },
  },
  {
    title: 'Objectives & Action Plan',
    category: 'Strategy & Planning',
    description: 'Break each objective into actions with an owner, a deadline and a status.',
    sizeLabel: '3 objectives',
    subtitle: 'One row per objective. Update the status column every week.',
    draw: b =>
      table(b, X0, TOP, {
        rowHeadW: 220,
        cols: [
          { title: 'Actions', tone: 'blue' },
          { title: 'Owner', tone: 'violet' },
          { title: 'Deadline', tone: 'teal' },
          { title: 'Status', tone: 'green' },
        ],
        rows: [
          { title: 'Objective 1', hint: 'Grow sign-ups' },
          { title: 'Objective 2', hint: 'Cut support time' },
          { title: 'Objective 3', hint: 'Launch in France' },
        ],
        cells: [
          ['Referral program', 'Maya', 'Mar 31', '🟢 On track'],
          ['Help-center search', 'Leo', 'Apr 15', '🟡 At risk'],
          ['Translate app', 'Inès', 'Jun 1', '⚪ Not started'],
        ],
      }),
  },
  {
    title: 'Product Hypothesis Board',
    category: 'Strategy & Planning',
    description: 'Turn a product problem into testable bets: the problem, who it is for, the change you want, and the quickest test.',
    sizeLabel: '3 stages',
    subtitle: 'Left to right: understand, bet, test.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 400,
        rowH: [230, 230],
        cells: [
          { c: 0, r: 0, title: '🔍 The problem', hint: 'What is going wrong, and since when?', tone: 'red' },
          { c: 0, r: 1, title: '👥 Who is affected', hint: 'The people we design for', tone: 'violet' },
          { c: 1, r: 0, title: '🎯 Change we want', hint: 'What will people do differently?', tone: 'green' },
          { c: 1, r: 1, title: '💡 Our bets', hint: 'If we build…, then… because…', tone: 'yellow', notes: ['Bet 1'] },
          { c: 2, r: 0, title: '⚠️ Biggest unknown', hint: 'Which bet could sink us?', tone: 'orange' },
          { c: 2, r: 1, title: '🧪 Quickest test', hint: 'Smallest experiment that tells us', tone: 'teal' },
        ],
      }),
  },

  /* ------------------------- Planners & Productivity ------------------------ */
  {
    title: 'Weekly Planner',
    category: 'Planners & Productivity',
    description: 'Plan the week day by day, with tasks and appointments as notes.',
    sizeLabel: '7 days',
    subtitle: 'Drag notes between days as plans change.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: 'Monday', tone: 'blue', notes: ['Team sync 10:00'] },
        { title: 'Tuesday', tone: 'violet', notes: ['Write report'] },
        { title: 'Wednesday', tone: 'teal' },
        { title: 'Thursday', tone: 'green', notes: ['Client call'] },
        { title: 'Friday', tone: 'yellow', notes: ['Demo'] },
        { title: 'Saturday', tone: 'orange' },
        { title: 'Sunday', tone: 'pink' },
      ], { colW: 190, bodyH: 480 }),
  },
  {
    title: 'Monthly Planner',
    category: 'Planners & Productivity',
    description: 'A month on one page: deadlines, events and reminders on a calendar grid.',
    sizeLabel: '5-week calendar',
    subtitle: 'Edit the day numbers to match the month.',
    draw: b => {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const cw = 180;
      const ch = 120;
      const gap = 6;
      const events: Record<number, [string, Tone]> = { 3: ['Team sync', 'blue'], 9: ['Sprint review', 'violet'], 14: ['Launch 🚀', 'red'], 21: ['Workshop', 'green'], 28: ['Report due', 'yellow'] };
      days.forEach((d, i) => b.text(X0 + i * (cw + gap) + 12, TOP, d, { size: 17, color: i >= 5 ? TONES.blue.solid : SOFT }));
      for (let i = 0; i < 35; i++) {
        const x = X0 + (i % 7) * (cw + gap);
        const y = TOP + 34 + Math.floor(i / 7) * (ch + gap);
        const day = i + 1;
        b.rect(x, y, cw, ch, i % 7 >= 5 ? { fill: TONES.blue.tint } : { fill: '#ffffff', stroke: LINE });
        if (day <= 31) b.text(x + 12, y + 8, String(day), { size: 16, color: SOFT });
        const ev = events[day];
        if (ev) b.note(x + 12, y + 40, ev[0], ev[1], cw - 24, 64);
      }
    },
  },
  {
    title: 'Yearly Planner',
    category: 'Planners & Productivity',
    description: 'Twelve months at a glance for goals, holidays and big milestones.',
    sizeLabel: '12 months',
    subtitle: 'One box per month. Keep it to the big things.',
    draw: b => {
      const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      const tones: Tone[] = ['blue', 'blue', 'green', 'green', 'green', 'yellow', 'yellow', 'yellow', 'orange', 'orange', 'orange', 'blue'];
      const notes: Record<number, string[]> = { 0: ['Kick-off'], 2: ['Q1 review'], 5: ['Summer launch'], 8: ['Offsite'], 11: ['Plan next year'] };
      areas(b, X0, TOP, {
        colW: 300,
        rowH: 210,
        cells: months.map((m, i) => ({ c: i % 4, r: Math.floor(i / 4), title: m, tone: tones[i], notes: notes[i] })),
      });
    },
  },
  {
    title: 'To-Do List',
    category: 'Planners & Productivity',
    description: 'Checklists for today, this week and later. Tick items off as you go.',
    sizeLabel: '3 lists',
    subtitle: 'Fill a box to tick an item; move items between lists.',
    draw: b => {
      checklist(b, X0, TOP, 380, '☀️ Today', 'blue', ['Reply to emails', 'Review the design', 'Call the printer', 'Prepare slides', 'Gym at 18:00'], 2);
      checklist(b, X0 + 400, TOP, 380, '📅 This week', 'violet', ['Finish the report', 'Book flights', 'Team lunch', 'Update roadmap'], 1);
      checklist(b, X0 + 800, TOP, 380, '🗂 Later', 'gray', ['Clean up the drive', 'Read the new book', 'Plan the offsite']);
    },
  },

  /* ------------------------------ Diagramming ------------------------------ */
  {
    title: 'Swim Lane Diagram',
    category: 'Diagramming',
    description: 'Show a process across people or teams, one lane each, with hand-offs between lanes.',
    sizeLabel: '4 lanes',
    subtitle: 'Each lane is one role. Arrows follow the boxes when you move them.',
    draw: b => {
      const lanes: { name: string; tone: Tone }[] = [
        { name: 'Customer', tone: 'blue' },
        { name: 'Sales', tone: 'violet' },
        { name: 'Warehouse', tone: 'teal' },
        { name: 'Finance', tone: 'green' },
      ];
      const laneH = 150;
      const bodyX = X0 + 170 + GAP;
      lanes.forEach((l, i) => {
        const y = TOP + i * (laneH + GAP);
        b.rect(X0, y, 170, laneH, { fill: DARK, label: l.name, size: 17, color: '#ffffff' });
        b.rect(bodyX, y, 1290, laneH, { fill: TONES[l.tone].tint });
      });
      const step = (lane: number, col: number, label: string) =>
        b.rect(bodyX + 30 + col * 210, TOP + lane * (laneH + GAP) + 40, 170, 70, { fill: '#ffffff', stroke: TONES[lanes[lane].tone].solid, strokeWidth: 2, label, size: 15 });
      const s1 = step(0, 0, 'Place order');
      const s2 = step(1, 1, 'Check order');
      const s3 = step(2, 2, 'Pick items');
      const s4 = step(2, 3, 'Ship parcel');
      const s5 = step(3, 4, 'Send invoice');
      const s6 = step(0, 5, 'Pay invoice');
      [[s1, s2], [s2, s3], [s3, s4], [s4, s5], [s5, s6]].forEach(([a, c]) => b.arrow(a, c));
    },
  },
  {
    title: 'Site Map',
    category: 'Diagramming',
    description: 'Plan the pages of a website or app and how they nest.',
    sizeLabel: '3 levels',
    subtitle: 'Add a box per page; keep the main menu to the second row.',
    draw: b =>
      tree(b, X0, TOP, {
        label: '🏠 Home',
        tone: 'blue',
        children: [
          { label: 'About', tone: 'violet', children: [{ label: 'Team' }, { label: 'Careers' }] },
          { label: 'Products', tone: 'teal', children: [{ label: 'Product A' }, { label: 'Product B' }, { label: 'Pricing' }] },
          { label: 'Blog', tone: 'orange', children: [{ label: 'Articles' }, { label: 'Guides' }] },
          { label: 'Contact', tone: 'green' },
        ],
      }),
  },
  {
    title: 'Service Blueprint',
    category: 'Diagramming',
    description: 'Map a service end to end: what customers see and do, and the backstage work and systems behind it.',
    sizeLabel: '5 steps × 5 layers',
    subtitle: 'Top rows are visible to the customer; lower rows happen behind the scenes.',
    draw: b =>
      table(b, X0, TOP, {
        rowHeadW: 200,
        rowH: 104,
        noteH: 72,
        cols: [
          { title: 'Discover', tone: 'violet' },
          { title: 'Book', tone: 'blue' },
          { title: 'Arrive', tone: 'teal' },
          { title: 'Stay', tone: 'green' },
          { title: 'Check out', tone: 'yellow' },
        ],
        rows: [
          { title: 'Evidence', hint: 'What they see' },
          { title: 'Customer actions' },
          { title: 'Frontstage', hint: 'Staff they meet' },
          { title: 'Backstage', hint: 'Unseen staff work' },
          { title: 'Support', hint: 'Systems' },
        ],
        cells: [
          ['Website', 'Confirmation email', 'Lobby, key card', 'Room', 'Receipt'],
          ['Searches hotels', 'Books a room', 'Checks in', 'Orders room service', 'Pays, leaves'],
          [null, 'Chat agent', 'Receptionist', 'Room service', 'Receptionist'],
          ['Updates prices', 'Assigns room', 'Prepares room', 'Cooks order', 'Cleans room'],
          ['CMS', 'Booking system', 'Key system', 'POS', 'Payments'],
        ],
      }),
  },

  /* ------------------------- Meetings & Workshops -------------------------- */
  {
    title: 'Johari Window',
    category: 'Meetings & Workshops',
    description: 'Build self-awareness and trust: what is known to you and to others, and what is hidden or blind.',
    sizeLabel: '2×2 grid',
    subtitle: 'Pick adjectives for yourself; teammates pick for you. Place each in its window.',
    draw: b => {
      const gx = X0 + 140;
      const gy = TOP + 40;
      axes2x2(b, gx, gy, 420, 290, ['Known to self', 'Not known to self'], ['Known to\nothers', 'Not known\nto others']);
      areas(b, gx, gy, {
        colW: 420,
        rowH: 290,
        cells: [
          { c: 0, r: 0, title: 'Open', hint: 'Both of us see it', tone: 'green', notes: ['Reliable'] },
          { c: 1, r: 0, title: 'Blind spot', hint: 'Others see it, you don’t', tone: 'yellow', notes: ['Interrupts'] },
          { c: 0, r: 1, title: 'Hidden', hint: 'You know, others don’t', tone: 'violet', notes: ['Nervous presenting'] },
          { c: 1, r: 1, title: 'Unknown', hint: 'Nobody knows yet', tone: 'gray' },
        ],
      });
    },
  },
  {
    title: 'Six Viewpoints',
    category: 'Meetings & Workshops',
    description: 'Look at one decision from six angles in turn: facts, feelings, risks, benefits, new ideas and next steps.',
    sizeLabel: '6 columns',
    subtitle: 'The whole group takes the same viewpoint at the same time, left to right.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: '📊 Facts', tone: 'blue', hint: 'What do we know?', notes: ['40% use mobile'] },
        { title: '❤️ Feelings', tone: 'pink', hint: 'Gut reactions', notes: ['Exciting!'] },
        { title: '⚠️ Risks', tone: 'orange', hint: 'What could go wrong?', notes: ['Needs 2 devs'] },
        { title: '👍 Benefits', tone: 'green', hint: 'What do we gain?', notes: ['More sign-ups'] },
        { title: '💡 New ideas', tone: 'violet', hint: 'Other options', notes: ['Start with PWA'] },
        { title: '➡️ Next steps', tone: 'teal', hint: 'Decide and plan', notes: ['Decide Friday'] },
      ], { colW: 220, bodyH: 440 }),
  },
  {
    title: '5 Whys',
    category: 'Meetings & Workshops',
    description: 'Get to the root cause by asking "why?" five times, then plan a countermeasure.',
    sizeLabel: '5 steps',
    subtitle: 'Each answer becomes the next question. Stop when the cause is something you can fix.',
    draw: b => {
      const w = 190;
      const h = 120;
      const step = 226;
      const y = TOP + 20;
      const ids = [
        b.rect(X0, y, w, h, { fill: DARK, label: 'Problem\nThe site went down', size: 16, color: '#ffffff' }),
        ...['Why? Server ran out of memory', 'Why? A job leaked memory', 'Why? No limit on job size', 'Why? Limits were never set', 'Why? No review checklist'].map((t, i) =>
          b.rect(X0 + (i + 1) * step, y, w, h, { fill: TONES.blue.tint, stroke: TONES.blue.solid, label: `${i + 1}. ${t}`, size: 15 }),
        ),
        b.rect(X0 + 6 * step, y, w, h, { fill: TONES.red.solid, label: 'Root cause\nMissing checklist', size: 16, color: '#ffffff' }),
      ];
      ids.slice(1).forEach((id, i) => b.arrow(ids[i], id));
      areas(b, X0, y + h + 50, { colW: 6 * step + w, rowH: 200, cells: [{ c: 0, r: 0, title: '🛠 Countermeasure', hint: 'What will stop it happening again? Who and by when?', tone: 'green', notes: ['Add limits to the review checklist'] }] });
    },
  },
  {
    title: 'Likert Scale',
    category: 'Meetings & Workshops',
    description: 'Collect a quick opinion on a statement, from strongly disagree to strongly agree.',
    sizeLabel: '5 points',
    subtitle: 'Everyone places one dot or note on the scale.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 240,
        rowH: [110, 360],
        cells: [
          { c: 0, r: 0, cs: 5, title: 'Statement', hint: 'Our meetings are a good use of time.', tone: 'gray', outline: true },
          { c: 0, r: 1, title: '😠 Strongly\ndisagree', tone: 'red' },
          { c: 1, r: 1, title: '🙁 Disagree', tone: 'orange', notes: ['Too long'] },
          { c: 2, r: 1, title: '😐 Neutral', tone: 'yellow' },
          { c: 3, r: 1, title: '🙂 Agree', tone: 'teal', notes: ['Good agenda'] },
          { c: 4, r: 1, title: '😀 Strongly\nagree', tone: 'green' },
        ],
      }),
  },
  {
    title: "Bull's Eye Diagram",
    category: 'Meetings & Workshops',
    description: 'Prioritise by placing items in rings: must have in the centre, should and could have further out.',
    sizeLabel: '3 rings',
    subtitle: 'The closer to the centre, the more important.',
    draw: b => {
      const cx = X0 + 340;
      const cy = TOP + 340;
      rings(b, cx, cy, [
        { label: 'Could have', tone: 'gray', r: 330 },
        { label: 'Should have', tone: 'blue', r: 220 },
        { label: 'Must have', tone: 'red', r: 110 },
      ]);
      b.note(cx - 60, cy + 18, 'Login', 'red', 120, 56);
      b.note(cx - 190, cy + 120, 'Search', 'blue', 120, 56);
      b.note(cx + 70, cy + 120, 'Filters', 'blue', 120, 56);
      b.note(cx - 60, cy + 240, 'Themes', 'gray', 120, 56);
      b.note(cx + 170, cy - 160, 'Emoji', 'gray', 120, 56);
      areas(b, X0 + 740, TOP + 40, {
        colW: 440,
        rowH: 180,
        cells: [
          { c: 0, r: 0, title: '🎯 Must have', hint: 'Without these we fail', tone: 'red' },
          { c: 0, r: 1, title: 'Should have', hint: 'Important, not vital', tone: 'blue' },
          { c: 0, r: 2, title: 'Could have', hint: 'Nice extras', tone: 'gray' },
        ],
      });
    },
  },
  {
    title: 'Workshop Day Plan',
    category: 'Meetings & Workshops',
    description: 'Plan a workshop by time slot: session, goal, owner and materials.',
    sizeLabel: '6 time slots',
    subtitle: 'Leave breaks in the plan; sessions always run over.',
    draw: b =>
      table(b, X0, TOP, {
        rowHeadW: 140,
        colW: 240,
        rowH: 84,
        noteH: 60,
        cols: [
          { title: 'Session', tone: 'blue' },
          { title: 'Goal', tone: 'violet' },
          { title: 'Owner', tone: 'teal' },
          { title: 'Materials', tone: 'orange' },
        ],
        rows: [{ title: '09:00' }, { title: '10:30' }, { title: '12:00' }, { title: '13:00' }, { title: '15:00' }, { title: '16:30' }],
        cells: [
          ['Welcome & icebreaker', 'Get to know each other', 'Maya', 'Name tags'],
          ['Problem framing', 'Agree the challenge', 'Leo', 'HMW template'],
          ['🍽 Lunch', null, null, null],
          ['Ideation', '30+ ideas', 'Inès', 'Sticky notes'],
          ['Prioritise', 'Pick top 3', 'Maya', 'Dot votes'],
          ['Wrap-up', 'Owners and dates', 'Leo', 'Action list'],
        ],
      }),
  },

  /* ----------------------------- Brainstorming ----------------------------- */
  {
    title: 'SCAMPER',
    category: 'Brainstorming',
    description: 'Improve a product or idea with seven prompts: substitute, combine, adapt, modify, put to other uses, eliminate, reverse.',
    sizeLabel: '7 columns',
    subtitle: 'Go through each prompt for a few minutes; quantity first.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: 'Substitute', tone: 'blue', hint: 'What can we replace?', notes: ['Paper → app'] },
        { title: 'Combine', tone: 'violet', hint: 'What can we merge?', notes: ['Chat + board'] },
        { title: 'Adapt', tone: 'teal', hint: 'What can we borrow?' },
        { title: 'Modify', tone: 'green', hint: 'Bigger, smaller?', notes: ['Mini version'] },
        { title: 'Put to use', tone: 'yellow', hint: 'Other uses?' },
        { title: 'Eliminate', tone: 'orange', hint: 'What can go?', notes: ['Sign-up step'] },
        { title: 'Reverse', tone: 'red', hint: 'Flip the order?' },
      ], { colW: 190, bodyH: 440 }),
  },

  /* -------------------------- Research & Analysis -------------------------- */
  {
    title: 'User Persona',
    category: 'Research & Analysis',
    description: 'Describe a typical user: who they are, their goals, frustrations, motivations and tools.',
    sizeLabel: '7 blocks',
    subtitle: 'Base it on real research, and give the persona a name and a face.',
    draw: b => {
      areas(b, X0, TOP, {
        colW: 380,
        rowH: [210, 210, 220],
        cells: [
          { c: 0, r: 0, rs: 2, title: 'Profile', tone: 'blue' },
          { c: 1, r: 0, cs: 2, title: 'About', hint: 'A short story: background, day-to-day, context', tone: 'gray', outline: true },
          { c: 1, r: 1, title: '🎯 Goals', tone: 'green', notes: ['Plan sprints faster'] },
          { c: 2, r: 1, title: '😤 Frustrations', tone: 'red', notes: ['Too many tools'] },
          { c: 0, r: 2, title: '🧠 Personality', tone: 'violet', notes: ['Organised'] },
          { c: 1, r: 2, title: '🔥 Motivations', tone: 'orange', notes: ['Recognition'] },
          { c: 2, r: 2, title: '🧰 Tools & channels', tone: 'teal', notes: ['Slack, Jira'] },
        ],
      });
      b.ellipse(X0 + 120, TOP + 60, 140, 140, { fill: '#ffffff', stroke: TONES.blue.solid, strokeWidth: 2, label: '👩‍💻', size: 56 });
      b.text(X0 + 40, TOP + 230, 'Maya, 32\nProduct manager\nBerlin', { size: 20 });
    },
  },

  /* -------------------------- Icebreakers & Games -------------------------- */
  {
    title: 'This or That',
    category: 'Icebreakers & Games',
    description: 'A quick warm-up: everyone puts a dot on their pick for each pair.',
    sizeLabel: '5 pairs',
    subtitle: 'Add a dot (a small circle) next to your choice. Then add your own pairs.',
    draw: b => {
      const pairs: [string, string][] = [
        ['☕ Coffee', '🍵 Tea'],
        ['🌅 Early bird', '🌙 Night owl'],
        ['🏖 Beach', '🏔 Mountains'],
        ['🐶 Dogs', '🐱 Cats'],
        ['📚 Books', '🎬 Movies'],
      ];
      areas(b, X0, TOP, {
        colW: [340, 80, 340],
        rowH: 92,
        cells: pairs.flatMap(([a, c], r) => [
          { c: 0, r, tone: 'blue' as Tone, center: a },
          { c: 2, r, tone: 'orange' as Tone, center: c },
        ]),
      });
      pairs.forEach((_, r) => b.text(X0 + 340 + GAP + 26, TOP + r * (92 + GAP) + 32, 'or', { size: 20, color: SOFT }));
      b.ellipse(X0 + 300, TOP + 30, 18, 18, { fill: TONES.violet.solid });
      b.ellipse(X0 + 340 + 80 + 2 * GAP + 300, TOP + 30, 18, 18, { fill: TONES.green.solid });
    },
  },
  {
    title: 'Triangle of Commonalities',
    category: 'Icebreakers & Games',
    description: 'Groups of three find what each pair has in common, and what all three share.',
    sizeLabel: '3 people',
    subtitle: 'Write your names in the corners, then fill each side and the middle.',
    draw: b => {
      const cx = X0 + 520;
      const top = TOP + 40;
      b.line(cx, top, [[0, 0], [-440, 600], [440, 600], [0, 0]], { color: TONES.violet.solid, width: 3, fill: TONES.violet.tint });
      b.ellipse(cx - 70, top - 70, 140, 140, { fill: TONES.blue.solid, label: 'Person 1', size: 18, color: '#ffffff' });
      b.ellipse(cx - 510, top + 530, 140, 140, { fill: TONES.teal.solid, label: 'Person 2', size: 18, color: '#ffffff' });
      b.ellipse(cx + 370, top + 530, 140, 140, { fill: TONES.orange.solid, label: 'Person 3', size: 18, color: '#ffffff' });
      b.note(cx - 470, top + 230, '1 & 2 share…', 'blue', 160, 90);
      b.note(cx + 310, top + 230, '1 & 3 share…', 'orange', 160, 90);
      b.note(cx - 80, top + 640, '2 & 3 share…', 'teal', 160, 90);
      b.note(cx - 80, top + 340, 'All three share…', 'violet', 160, 90);
    },
  },
];

/* ------------------------ third batch (wireframes, planning, meetings) ------------------------ */

const WIRE = '#dee2e6';
const WIRE_DARK = '#adb5bd';

/** A grey placeholder line of text. */
function bar(b: Board, x: number, y: number, w: number, h = 12) {
  b.rect(x, y, w, h, { fill: WIRE });
}

/** An image placeholder: a box with a cross. */
function imgBox(b: Board, x: number, y: number, w: number, h: number) {
  b.rect(x, y, w, h, { fill: '#f1f3f5', stroke: WIRE_DARK, square: true });
  b.line(x, y, [[0, 0], [w, h]], { color: WIRE_DARK, width: 1 });
  b.line(x, y + h, [[0, 0], [w, -h]], { color: WIRE_DARK, width: 1 });
}

/** A wireframe button. */
function wireButton(b: Board, x: number, y: number, w: number, label: string, primary = true) {
  b.rect(x, y, w, 40, primary ? { fill: '#495057', label, size: 14, color: '#ffffff' } : { fill: '#ffffff', stroke: '#495057', label, size: 14 });
}

/** A titled story card with acceptance criteria. */
function storyCard(b: Board, x: number, y: number, id: string, points: string, tone: Tone, story: string, criteria: string[]) {
  const w = 380;
  const h = 360;
  b.rect(x, y, w, h, { fill: '#ffffff', stroke: TONES[tone].solid, strokeWidth: 2 });
  b.rect(x, y, w, 50, { fill: TONES[tone].solid, square: true });
  b.text(x + 18, y + 14, id, { size: 18, color: '#ffffff' });
  b.ellipse(x + w - 58, y + 6, 38, 38, { fill: '#ffffff', label: points, size: 16, color: TONES[tone].solid });
  b.text(x + 18, y + 70, story, { size: 17 });
  b.text(x + 18, y + 176, 'Acceptance criteria', { size: 15, color: TONES[tone].solid });
  criteria.forEach((c, i) => {
    b.rect(x + 18, y + 208 + i * 36, 20, 20, { fill: '#ffffff', stroke: TONES[tone].solid });
    b.text(x + 50, y + 208 + i * 36, c, { size: 15 });
  });
}

const THIRD_DEFS: Def[] = [
  /* ------------------------------- Wireframes ------------------------------- */
  {
    title: 'Website Wireframe',
    category: 'Wireframes',
    description: 'Sketch a landing page in grey boxes: navigation, hero, feature cards and footer, before any design work.',
    sizeLabel: 'Desktop page',
    subtitle: 'Grey boxes only. Agree on structure before colours and fonts.',
    draw: b => {
      const x = X0;
      const y = TOP;
      const W = 1200;
      b.rect(x, y, W, 820, { fill: '#ffffff', stroke: '#495057', strokeWidth: 2 });
      b.rect(x, y, W, 40, { fill: '#f1f3f5', square: true });
      [0, 1, 2].forEach(i => b.ellipse(x + 18 + i * 22, y + 13, 14, 14, { fill: WIRE_DARK }));
      b.rect(x + 120, y + 10, 520, 20, { fill: '#ffffff', stroke: WIRE, label: 'www.yoursite.com', size: 12, color: SOFT });
      // Navigation
      b.rect(x + 40, y + 70, 110, 36, { fill: WIRE_DARK, label: 'LOGO', size: 14, color: '#ffffff' });
      ['Product', 'Pricing', 'About', 'Blog'].forEach((m, i) => b.text(x + 520 + i * 110, y + 78, m, { size: 16, color: SOFT }));
      wireButton(b, x + 1010, y + 68, 150, 'Sign up');
      // Hero
      b.text(x + 40, y + 160, 'A clear headline\nabout the main benefit', { size: 40 });
      bar(b, x + 40, y + 280, 460);
      bar(b, x + 40, y + 304, 400);
      bar(b, x + 40, y + 328, 300);
      wireButton(b, x + 40, y + 370, 170, 'Get started');
      wireButton(b, x + 226, y + 370, 150, 'Watch demo', false);
      imgBox(b, x + 620, y + 140, 540, 300);
      // Feature cards
      [0, 1, 2].forEach(i => {
        const cx = x + 40 + i * 380;
        b.rect(cx, y + 480, 360, 240, { fill: '#ffffff', stroke: WIRE });
        imgBox(b, cx + 20, y + 500, 60, 60);
        b.text(cx + 20, y + 580, `Feature ${i + 1}`, { size: 20 });
        bar(b, cx + 20, y + 620, 300);
        bar(b, cx + 20, y + 644, 260);
        bar(b, cx + 20, y + 668, 200);
      });
      b.rect(x, y + 760, W, 60, { fill: '#f1f3f5', square: true });
      bar(b, x + 40, y + 784, 160);
      bar(b, x + 960, y + 784, 200);
    },
  },
  {
    title: 'Mobile App Wireframe',
    category: 'Wireframes',
    description: 'Three phone screens (sign in, home and detail) with arrows for the path between them.',
    sizeLabel: '3 screens',
    subtitle: 'Duplicate a phone to add screens; arrows stay attached when you move them.',
    draw: b => {
      const pw = 300;
      const ph = 600;
      const phone = (i: number, title: string) => {
        const x = X0 + i * (pw + 140);
        const y = TOP + 30;
        const id = b.rect(x, y, pw, ph, { fill: '#ffffff', stroke: '#495057', strokeWidth: 3 });
        b.rect(x + 110, y + 14, 80, 10, { fill: WIRE_DARK });
        b.text(x, y - 34, title, { size: 18, color: SOFT });
        return { id, x, y };
      };
      const a = phone(0, '1 · Sign in');
      b.ellipse(a.x + 110, a.y + 80, 80, 80, { fill: WIRE });
      b.text(a.x + 96, a.y + 180, 'Welcome back', { size: 20 });
      b.rect(a.x + 30, a.y + 240, 240, 44, { fill: '#ffffff', stroke: WIRE_DARK, label: 'Email', size: 14, color: SOFT, align: 'left' });
      b.rect(a.x + 30, a.y + 300, 240, 44, { fill: '#ffffff', stroke: WIRE_DARK, label: 'Password', size: 14, color: SOFT, align: 'left' });
      wireButton(b, a.x + 30, a.y + 370, 240, 'Sign in');
      bar(b, a.x + 90, a.y + 440, 120);
      const h = phone(1, '2 · Home');
      b.text(h.x + 24, h.y + 44, 'Hello, Sam', { size: 22 });
      b.rect(h.x + 24, h.y + 90, 252, 36, { fill: '#f1f3f5', label: '🔍 Search', size: 14, color: SOFT, align: 'left' });
      [0, 1, 2].forEach(k => {
        const cy = h.y + 146 + k * 120;
        imgBox(b, h.x + 24, cy, 90, 100);
        bar(b, h.x + 130, cy + 14, 130);
        bar(b, h.x + 130, cy + 38, 100);
        bar(b, h.x + 130, cy + 62, 70);
      });
      b.rect(h.x, h.y + ph - 60, pw, 60, { fill: '#f1f3f5', square: true });
      ['🏠', '🔍', '❤️', '👤'].forEach((ic, k) => b.text(h.x + 30 + k * 70, h.y + ph - 44, ic, { size: 22 }));
      const d = phone(2, '3 · Detail');
      imgBox(b, d.x + 3, d.y + 40, pw - 6, 220);
      b.text(d.x + 24, d.y + 280, 'Item title', { size: 24 });
      bar(b, d.x + 24, d.y + 326, 250);
      bar(b, d.x + 24, d.y + 350, 230);
      bar(b, d.x + 24, d.y + 374, 180);
      wireButton(b, d.x + 24, d.y + ph - 80, 252, 'Add to cart');
      b.arrow(a.id, h.id, { label: 'sign in' });
      b.arrow(h.id, d.id, { label: 'tap item' });
    },
  },
  {
    title: 'Dashboard Wireframe',
    category: 'Wireframes',
    description: 'Lay out an analytics dashboard: side menu, key numbers, a trend chart, a bar chart and a table.',
    sizeLabel: 'Desktop app',
    subtitle: 'Put the most important number top left; people read from there.',
    draw: b => {
      const x = X0;
      const y = TOP;
      b.rect(x, y, 1240, 760, { fill: '#ffffff', stroke: '#495057', strokeWidth: 2 });
      b.rect(x, y, 210, 760, { fill: '#f1f3f5', square: true });
      b.rect(x + 24, y + 24, 110, 32, { fill: WIRE_DARK, label: 'LOGO', size: 13, color: '#ffffff' });
      ['Overview', 'Reports', 'Customers', 'Products', 'Settings'].forEach((m, i) =>
        b.rect(x + 16, y + 90 + i * 50, 178, 38, i === 0 ? { fill: '#495057', label: m, size: 14, color: '#ffffff', align: 'left' } : { fill: 'transparent', label: m, size: 14, color: SOFT, align: 'left' }),
      );
      const cx = x + 240;
      b.text(cx, y + 28, 'Overview', { size: 28 });
      b.rect(cx + 600, y + 26, 300, 36, { fill: '#f1f3f5', label: '🔍 Search', size: 14, color: SOFT, align: 'left' });
      b.ellipse(cx + 930, y + 24, 40, 40, { fill: WIRE });
      [['Revenue', '$48.2k'], ['New users', '1,284'], ['Orders', '3,910'], ['Churn', '2.1%']].forEach(([k, v], i) => {
        const kx = cx + i * 245;
        b.rect(kx, y + 90, 230, 120, { fill: '#ffffff', stroke: WIRE });
        b.text(kx + 18, y + 106, k, { size: 15, color: SOFT });
        b.text(kx + 18, y + 136, v, { size: 32 });
      });
      // Trend chart
      b.rect(cx, y + 230, 600, 290, { fill: '#ffffff', stroke: WIRE });
      b.text(cx + 18, y + 246, 'Trend', { size: 17 });
      b.line(cx + 30, y + 470, [[0, 0], [80, -40], [160, -20], [240, -90], [320, -70], [400, -150], [480, -120], [540, -180]], { color: '#495057', width: 3 });
      b.line(cx + 30, y + 490, [[0, 0], [550, 0]], { color: WIRE, width: 1 });
      // Bar chart
      b.rect(cx + 620, y + 230, 360, 290, { fill: '#ffffff', stroke: WIRE });
      b.text(cx + 638, y + 246, 'By channel', { size: 17 });
      [150, 110, 190, 80, 130].forEach((hh, i) => b.rect(cx + 650 + i * 62, y + 490 - hh, 40, hh, { fill: i === 2 ? '#495057' : WIRE_DARK, square: true }));
      // Table
      b.rect(cx, y + 540, 980, 200, { fill: '#ffffff', stroke: WIRE });
      b.text(cx + 18, y + 556, 'Recent orders', { size: 17 });
      [0, 1, 2, 3].forEach(r => {
        const ry = y + 600 + r * 34;
        bar(b, cx + 18, ry, 160);
        bar(b, cx + 300, ry, 120);
        bar(b, cx + 560, ry, 90);
        b.rect(cx + 840, ry - 4, 90, 20, { fill: r === 1 ? '#ffe8cc' : '#d3f9d8', label: r === 1 ? 'Pending' : 'Paid', size: 12 });
      });
    },
  },

  /* ------------------------------ Diagramming ------------------------------ */
  {
    title: 'System Context Diagram',
    category: 'Diagramming',
    description: 'Show one software system in the middle, the people who use it and the outside systems it talks to.',
    sizeLabel: '1 system + 5 neighbours',
    subtitle: 'Label every arrow with what flows along it.',
    draw: b => {
      const sys = b.rect(X0 + 470, TOP + 230, 320, 170, { fill: TONES.blue.solid, label: 'Online Store\n[the system]', size: 22, color: '#ffffff' });
      const cust = b.ellipse(X0, TOP + 40, 230, 120, { fill: TONES.violet.tint, stroke: TONES.violet.solid, strokeWidth: 2, label: '🧑 Customer\nbuys products', size: 16 });
      const staff = b.ellipse(X0, TOP + 460, 230, 120, { fill: TONES.violet.tint, stroke: TONES.violet.solid, strokeWidth: 2, label: '👩‍💼 Staff\nmanage orders', size: 16 });
      const pay = b.rect(X0 + 1030, TOP + 20, 260, 110, { fill: TONES.gray.tint, stroke: TONES.gray.solid, label: 'Payment provider\n[external]', size: 16 });
      const mail = b.rect(X0 + 1030, TOP + 260, 260, 110, { fill: TONES.gray.tint, stroke: TONES.gray.solid, label: 'Email service\n[external]', size: 16 });
      const wh = b.rect(X0 + 1030, TOP + 500, 260, 110, { fill: TONES.gray.tint, stroke: TONES.gray.solid, label: 'Warehouse system\n[external]', size: 16 });
      b.arrow(cust, sys, { label: 'browses, orders' });
      b.arrow(staff, sys, { label: 'updates stock' });
      b.arrow(sys, pay, { label: 'charges cards' });
      b.arrow(sys, mail, { label: 'sends receipts' });
      b.arrow(sys, wh, { label: 'ships orders' });
    },
  },
  {
    title: 'Process Flowchart',
    category: 'Diagramming',
    description: 'A start-to-end process with steps, a yes/no decision and two paths. Shapes stay connected when moved.',
    sizeLabel: '7 shapes',
    subtitle: 'Ovals start and end, boxes are steps, diamonds are questions.',
    draw: b => {
      const cy = TOP + 160;
      const start = b.ellipse(X0, cy - 40, 170, 80, { fill: TONES.green.tint, stroke: TONES.green.solid, strokeWidth: 2, label: 'Start', size: 18 });
      const s1 = b.rect(X0 + 240, cy - 45, 200, 90, { fill: TONES.blue.tint, stroke: TONES.blue.solid, strokeWidth: 2, label: 'Receive request', size: 16 });
      const s2 = b.rect(X0 + 510, cy - 45, 200, 90, { fill: TONES.blue.tint, stroke: TONES.blue.solid, strokeWidth: 2, label: 'Check details', size: 16 });
      const q = b.diamond(X0 + 780, cy - 80, 220, 160, { fill: TONES.yellow.tint, stroke: TONES.orange.solid, strokeWidth: 2, label: 'Approved?', size: 17 });
      const yes = b.rect(X0 + 1080, cy - 45, 200, 90, { fill: TONES.blue.tint, stroke: TONES.blue.solid, strokeWidth: 2, label: 'Process request', size: 16 });
      const no = b.rect(X0 + 790, cy + 200, 200, 90, { fill: TONES.red.tint, stroke: TONES.red.solid, strokeWidth: 2, label: 'Tell requester why', size: 16 });
      const end = b.ellipse(X0 + 1095, cy + 205, 170, 80, { fill: TONES.gray.tint, stroke: TONES.gray.solid, strokeWidth: 2, label: 'End', size: 18 });
      b.arrow(start, s1);
      b.arrow(s1, s2);
      b.arrow(s2, q);
      b.arrow(q, yes, { label: 'Yes' });
      b.arrow(q, no, { label: 'No' });
      b.arrow(yes, end);
      b.arrow(no, end);
    },
  },
  {
    title: 'User Flow',
    category: 'Diagramming',
    description: 'Follow a visitor through the pages of a website or app, including the choice between signing up and logging in.',
    sizeLabel: '7 steps',
    subtitle: 'One box per page or screen; diamonds where the visitor chooses.',
    draw: b => {
      const page = (x: number, y: number, label: string, tone: Tone) =>
        b.rect(x, y, 200, 90, { fill: '#ffffff', stroke: TONES[tone].solid, strokeWidth: 2, label, size: 16 });
      const land = page(X0, TOP + 170, '🏠 Landing page', 'blue');
      const q = b.diamond(X0 + 270, TOP + 140, 200, 150, { fill: TONES.yellow.tint, stroke: TONES.orange.solid, strokeWidth: 2, label: 'Has an\naccount?', size: 16 });
      const login = page(X0 + 560, TOP + 20, '🔑 Log in', 'violet');
      const signup = page(X0 + 560, TOP + 320, '📝 Sign up', 'teal');
      const onboard = page(X0 + 840, TOP + 320, '👋 Onboarding', 'teal');
      const dash = page(X0 + 1120, TOP + 170, '📊 Dashboard', 'green');
      b.arrow(land, q);
      b.arrow(q, login, { label: 'Yes' });
      b.arrow(q, signup, { label: 'No' });
      b.arrow(signup, onboard);
      b.arrow(login, dash);
      b.arrow(onboard, dash);
    },
  },

  /* -------------------------- Strategy & Planning -------------------------- */
  {
    title: 'SOAR Analysis',
    category: 'Strategy & Planning',
    description: 'A positive take on strategy: strengths, opportunities, aspirations and the results that show you got there.',
    sizeLabel: '2×2 grid',
    subtitle: 'Build on what works instead of fixing what doesn’t.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 560,
        rowH: 300,
        cells: [
          { c: 0, r: 0, title: 'Strengths', hint: 'What are we best at?', tone: 'green', letter: 'S', notes: ['Loyal users'] },
          { c: 1, r: 0, title: 'Opportunities', hint: 'What could we seize?', tone: 'blue', letter: 'O', notes: ['New markets'] },
          { c: 0, r: 1, title: 'Aspirations', hint: 'What do we want to become?', tone: 'violet', letter: 'A', notes: ['Top 3 in EU'] },
          { c: 1, r: 1, title: 'Results', hint: 'How will we know?', tone: 'orange', letter: 'R', notes: ['+30% revenue'] },
        ],
      }),
  },
  {
    title: 'Perceptual Map',
    category: 'Strategy & Planning',
    description: 'Plot brands or products on two axes that customers care about, to find gaps in the market.',
    sizeLabel: '2 axes',
    subtitle: 'Pick two qualities customers care about. Move each dot to where customers see it.',
    draw: b => {
      const cx = X0 + 540;
      const cy = TOP + 340;
      b.rect(X0 + 40, TOP, 1000, 680, { fill: '#f8f9fa', stroke: LINE });
      b.line(X0 + 60, cy, [[0, 0], [960, 0]], { color: DARK, width: 2 });
      b.line(cx, TOP + 20, [[0, 0], [0, 640]], { color: DARK, width: 2 });
      b.text(X0 + 60, cy + 10, 'Low price', { size: 16, color: SOFT });
      b.text(X0 + 930, cy + 10, 'Premium', { size: 16, color: SOFT });
      b.text(cx + 12, TOP + 24, 'Modern', { size: 16, color: SOFT });
      b.text(cx + 12, TOP + 640, 'Classic', { size: 16, color: SOFT });
      const dots: [number, number, string, Tone][] = [
        [cx + 260, cy - 200, 'Our brand', 'blue'],
        [cx - 300, cy - 120, 'Brand A', 'orange'],
        [cx + 340, cy + 170, 'Brand B', 'violet'],
        [cx - 220, cy + 210, 'Brand C', 'teal'],
        [cx + 90, cy + 60, 'Brand D', 'pink'],
      ];
      dots.forEach(([x, y, label, tone]) => {
        b.ellipse(x - 14, y - 14, 28, 28, { fill: TONES[tone].solid });
        b.text(x + 22, y - 12, label, { size: 17, color: TONES[tone].solid });
      });
      b.rect(cx - 380, cy - 280, 200, 110, { fill: TONES.green.tint, stroke: TONES.green.solid, dashed: true, label: 'Gap?\nmodern and affordable', size: 15 });
    },
  },
  {
    title: 'Scenario Planning',
    category: 'Strategy & Planning',
    description: 'Cross two big uncertainties to get four possible futures, then plan how you would act in each.',
    sizeLabel: '2×2 futures',
    subtitle: 'Name each future, describe it, then add the first thing you would do.',
    draw: b => {
      const gx = X0 + 140;
      const gy = TOP + 40;
      axes2x2(b, gx, gy, 440, 290, ['Slow adoption', 'Fast adoption'], ['Strict\nrules', 'Loose\nrules']);
      areas(b, gx, gy, {
        colW: 440,
        rowH: 290,
        cells: [
          { c: 0, r: 0, title: '🐢 Careful steps', hint: 'Slow change, tight rules', tone: 'gray', notes: ['Focus on compliance'] },
          { c: 1, r: 0, title: '🏛 Regulated boom', hint: 'Fast change, tight rules', tone: 'blue', notes: ['Partner with banks'] },
          { c: 0, r: 1, title: '🌱 Quiet niche', hint: 'Slow change, loose rules', tone: 'green', notes: ['Serve experts'] },
          { c: 1, r: 1, title: '🚀 Wild west', hint: 'Fast change, loose rules', tone: 'orange', notes: ['Move fast, scale'] },
        ],
      });
    },
  },
  {
    title: 'Product-Market Fit',
    category: 'Strategy & Planning',
    description: 'Check whether a product really matches its market: customers and needs on one side, product and price on the other, evidence below.',
    sizeLabel: '2 sides + evidence',
    subtitle: 'Every need on the left should have an answer on the right.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 560,
        rowH: [170, 170, 170, 190],
        cells: [
          { c: 0, r: 0, title: '👥 Target customers', hint: 'Who exactly?', tone: 'green', notes: ['Small agencies'] },
          { c: 0, r: 1, title: '🎯 Their needs', hint: 'What must be true for them?', tone: 'green', notes: ['Fast client reviews'] },
          { c: 0, r: 2, title: '🔁 What they use today', hint: 'Alternatives and workarounds', tone: 'green' },
          { c: 1, r: 0, title: '💎 Our value', hint: 'Why choose us', tone: 'violet', notes: ['Review in one link'] },
          { c: 1, r: 1, title: '🧩 Key features', hint: 'What delivers that value', tone: 'violet' },
          { c: 1, r: 2, title: '🏷 Pricing', hint: 'What they pay', tone: 'violet' },
          { c: 0, r: 3, cs: 2, title: '📈 Evidence of fit', hint: 'Retention, referrals, "very disappointed" if it disappeared…', tone: 'yellow', notes: ['40% weekly active', '12 referrals'] },
        ],
      }),
  },
  {
    title: 'Marketing Plan',
    category: 'Strategy & Planning',
    description: 'A campaign on one board: goals, audience, message, channels, budget, timeline and how you’ll measure it.',
    sizeLabel: '7 blocks',
    subtitle: 'One goal, one audience, one message. Then the details.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 300,
        rowH: [280, 220],
        cells: [
          { c: 0, r: 0, title: '🎯 Goal', hint: 'One measurable goal', tone: 'red', notes: ['500 sign-ups'] },
          { c: 1, r: 0, title: '👥 Audience', hint: 'Who exactly?', tone: 'violet', notes: ['Team leads'] },
          { c: 2, r: 0, title: '💬 Message', hint: 'What should they remember?', tone: 'blue' },
          { c: 3, r: 0, title: '📣 Channels', hint: 'Where will they see it?', tone: 'teal', notes: ['LinkedIn', 'Newsletter'] },
          { c: 0, r: 1, title: '💶 Budget', hint: 'Total and split', tone: 'yellow' },
          { c: 1, r: 1, cs: 2, title: '🗓 Timeline', hint: 'Prepare → launch → follow up', tone: 'orange' },
          { c: 3, r: 1, title: '📊 Measures', hint: 'What we track weekly', tone: 'green' },
        ],
      }),
  },
  {
    title: 'Now / Next / Later Roadmap',
    category: 'Strategy & Planning',
    description: 'A product roadmap without dates: what the team works on now, next and later, grouped by theme.',
    sizeLabel: '3 horizons × 3 themes',
    subtitle: 'Less certain the further right. Review it every month.',
    draw: b =>
      table(b, X0, TOP, {
        colW: 340,
        cols: [
          { title: 'Now', tone: 'green' },
          { title: 'Next', tone: 'blue' },
          { title: 'Later', tone: 'gray' },
        ],
        rows: [{ title: 'Growth' }, { title: 'Experience' }, { title: 'Platform' }],
        cells: [
          ['Referral program', 'Team plans', 'Marketplace'],
          ['Faster onboarding', 'Dark mode', 'Offline mode'],
          ['Usage metrics', 'Public API', 'Self-hosting'],
        ],
      }),
  },

  /* ------------------------- Projects & stakeholders ------------------------- */
  {
    title: 'Stakeholder Engagement Matrix',
    category: 'Meetings & Workshops',
    description: 'For each stakeholder, mark how engaged they are now and where you need them to be.',
    sizeLabel: '5 levels',
    subtitle: 'Move the "Now" and "Goal" notes; the gap tells you who needs attention.',
    draw: b =>
      table(b, X0, TOP, {
        rowHeadW: 190,
        colW: 190,
        rowH: 104,
        noteH: 38,
        cols: [
          { title: 'Unaware', tone: 'gray' },
          { title: 'Resistant', tone: 'red' },
          { title: 'Neutral', tone: 'yellow' },
          { title: 'Supportive', tone: 'teal' },
          { title: 'Leading', tone: 'green' },
        ],
        rows: [{ title: 'Sponsor' }, { title: 'Finance' }, { title: 'Sales team' }, { title: 'Customers' }],
        cells: [
          [null, null, null, 'Now', 'Goal'],
          [null, 'Now', null, 'Goal', null],
          [null, null, 'Now', null, 'Goal'],
          ['Now', null, null, 'Goal', null],
        ],
      }),
  },
  {
    title: 'Communication Plan',
    category: 'Meetings & Workshops',
    description: 'Decide who hears what, through which channel, how often and from whom.',
    sizeLabel: '4 audiences',
    subtitle: 'One row per audience. Keep it to channels you will actually use.',
    draw: b =>
      table(b, X0, TOP, {
        rowHeadW: 180,
        colW: 240,
        rowH: 100,
        cols: [
          { title: 'What they need', tone: 'blue' },
          { title: 'Channel', tone: 'violet' },
          { title: 'How often', tone: 'teal' },
          { title: 'Owner', tone: 'orange' },
        ],
        rows: [{ title: 'Sponsor' }, { title: 'Project team' }, { title: 'Customers' }, { title: 'Support' }],
        cells: [
          ['Progress, risks', 'Short report', 'Every 2 weeks', 'Project lead'],
          ['Tasks, changes', 'Stand-up, chat', 'Daily', 'Team lead'],
          ['What’s new', 'Email, blog', 'Monthly', 'Marketing'],
          ['Known issues', 'Wiki page', 'Each release', 'QA lead'],
        ],
      }),
  },
  {
    title: 'Project Status Report',
    category: 'Meetings & Workshops',
    description: 'A one-glance project update: status lights, what got done, what’s next, risks and decisions needed.',
    sizeLabel: '4 lights + 4 blocks',
    subtitle: 'Green = on track, yellow = at risk, red = needs help.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 290,
        rowH: [80, 250, 220],
        cells: [
          { c: 0, r: 0, tone: 'green', center: '🟢 Overall: on track' },
          { c: 1, r: 0, tone: 'green', center: '🟢 Scope' },
          { c: 2, r: 0, tone: 'yellow', center: '🟡 Schedule' },
          { c: 3, r: 0, tone: 'green', center: '🟢 Budget' },
          { c: 0, r: 1, cs: 2, title: '✅ Done this period', tone: 'green', notes: ['Design approved', 'Beta live'] },
          { c: 2, r: 1, cs: 2, title: '➡️ Next period', tone: 'blue', notes: ['Load testing', 'Pricing page'] },
          { c: 0, r: 2, cs: 2, title: '⚠️ Risks & issues', tone: 'orange', notes: ['Vendor delay'] },
          { c: 2, r: 2, cs: 2, title: '🙋 Decisions needed', tone: 'violet', notes: ['Launch date'] },
        ],
      }),
  },
  {
    title: 'Event Plan',
    category: 'Planners & Productivity',
    description: 'Plan an event backwards from the day: what to do two months, one month and one week before, on the day and after.',
    sizeLabel: '5 stages',
    subtitle: 'Move notes right as they get done; add an owner to each.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: '8 weeks before', tone: 'violet', notes: ['Set budget', 'Book venue', 'Pick date'] },
        { title: '4 weeks before', tone: 'blue', notes: ['Send invites', 'Book catering'] },
        { title: '1 week before', tone: 'teal', notes: ['Confirm numbers', 'Print badges'] },
        { title: 'Event day', tone: 'orange', notes: ['Set up at 8:00', 'Welcome desk'] },
        { title: 'After', tone: 'green', notes: ['Thank-you email', 'Feedback survey'] },
      ], { colW: 250, bodyH: 440 }),
  },
  {
    title: 'Content Calendar',
    category: 'Planners & Productivity',
    description: 'Plan a week of posts across channels, one row per channel and one column per day.',
    sizeLabel: '4 channels × 5 days',
    subtitle: 'Duplicate the board for each week. Colour = channel.',
    draw: b =>
      table(b, X0, TOP, {
        rowHeadW: 160,
        colW: 200,
        rowH: 110,
        noteH: 70,
        cols: [
          { title: 'Mon', tone: 'blue' },
          { title: 'Tue', tone: 'violet' },
          { title: 'Wed', tone: 'teal' },
          { title: 'Thu', tone: 'green' },
          { title: 'Fri', tone: 'orange' },
        ],
        rows: [{ title: '📸 Instagram' }, { title: '💼 LinkedIn' }, { title: '✍️ Blog' }, { title: '✉️ Newsletter' }],
        cells: [
          ['Team photo', null, 'Reel: tip #5', null, 'Customer quote'],
          [null, 'Case study', null, 'Hiring post', null],
          [null, null, 'How-to guide', null, null],
          [null, null, null, null, 'Weekly digest'],
        ],
      }),
  },

  /* ------------------------- Meetings & Workshops -------------------------- */
  {
    title: 'One-on-One Meeting',
    category: 'Meetings & Workshops',
    description: 'A regular manager–report check-in: how things are going, wins, blockers, growth, feedback both ways and actions.',
    sizeLabel: '6 blocks',
    subtitle: 'The report owns the agenda. Add notes before the meeting.',
    draw: b =>
      areas(b, X0, TOP, {
        colW: 380,
        rowH: [220, 220],
        cells: [
          { c: 0, r: 0, title: '👋 Check-in', hint: 'How are you, really?', tone: 'blue' },
          { c: 1, r: 0, title: '🏆 Wins', hint: 'What went well?', tone: 'green', notes: ['Shipped search'] },
          { c: 2, r: 0, title: '🧱 Blockers', hint: 'What is in the way?', tone: 'red' },
          { c: 0, r: 1, title: '🌱 Growth', hint: 'Skills, goals, career', tone: 'violet' },
          { c: 1, r: 1, title: '🔄 Feedback', hint: 'Both directions', tone: 'yellow' },
          { c: 2, r: 1, title: '✅ Actions', hint: 'Who does what by when', tone: 'teal', notes: ['Book a course'] },
        ],
      }),
  },
  {
    title: 'Weekly Team Meeting',
    category: 'Meetings & Workshops',
    description: 'Run the weekly team meeting: a timed agenda, quick updates, decisions and action items.',
    sizeLabel: 'Agenda + 3 blocks',
    subtitle: 'Tick agenda items as you go; finish with owners for every action.',
    draw: b => {
      checklist(b, X0, TOP, 400, '🗓 Agenda (45 min)', 'blue', ['5′  Wins of the week', '15′ Updates', '15′ Topic: Q3 hiring', '5′  Decisions', '5′  Actions & close']);
      areas(b, X0 + 420, TOP, {
        colW: 380,
        rowH: [200, 200],
        cells: [
          { c: 0, r: 0, cs: 2, title: '📣 Updates', hint: 'One note per person', tone: 'violet', notes: ['Alex: API done', 'Sam: on leave Fri', 'Priya: demo ready'] },
          { c: 0, r: 1, title: '⚖️ Decisions', tone: 'yellow', notes: ['Hire 2 devs'] },
          { c: 1, r: 1, title: '✅ Action items', tone: 'green', notes: ['Post job ad · Sam'] },
        ],
      });
    },
  },
  {
    title: 'Team Working Agreement',
    category: 'Meetings & Workshops',
    description: 'Agree as a team how you communicate, meet, decide and handle problems, then sign it together.',
    sizeLabel: '6 topics',
    subtitle: 'Write it together; revisit it at every retro.',
    draw: b => {
      areas(b, X0, TOP, {
        colW: 380,
        rowH: [220, 220],
        cells: [
          { c: 0, r: 0, title: '💬 Communication', hint: 'Channels, response times', tone: 'blue', notes: ['Reply within a day'] },
          { c: 1, r: 0, title: '📅 Meetings', hint: 'When and how', tone: 'violet', notes: ['No meetings Wed'] },
          { c: 2, r: 0, title: '⚖️ Decisions', hint: 'Who decides, how', tone: 'yellow' },
          { c: 0, r: 1, title: '✨ Quality', hint: 'What "done" means', tone: 'green', notes: ['Every change reviewed'] },
          { c: 1, r: 1, title: '🕘 Availability', hint: 'Core hours, time off', tone: 'teal' },
          { c: 2, r: 1, title: '🧯 When it goes wrong', hint: 'Conflicts, escalation', tone: 'red' },
        ],
      });
      b.text(X0, TOP + 470, 'Signed by', { size: 18, color: SOFT });
      ['Alex', 'Sam', 'Priya', 'Jordan', '+'].forEach((n, i) =>
        b.ellipse(X0 + 110 + i * 100, TOP + 456, 80, 80, { fill: i === 4 ? '#ffffff' : TONES.gray.tint, stroke: TONES.gray.solid, dashed: i === 4, label: n, size: 15 }),
      );
    },
  },

  /* ----------------------------- Brainstorming ----------------------------- */
  {
    title: 'Stepladder Brainstorming',
    category: 'Brainstorming',
    description: 'Members join one at a time and share their ideas before hearing the group’s, so quieter voices aren’t drowned out.',
    sizeLabel: '5 steps',
    subtitle: 'Each new member presents first, then the group discusses. Decide only at the end.',
    draw: b =>
      columns(b, X0, TOP, [
        { title: '1 · First two', tone: 'blue', hint: 'Two people start', notes: ['Idea A', 'Idea B'] },
        { title: '2 · + Third', tone: 'violet', hint: 'Shares, then joins', notes: ['Idea C'] },
        { title: '3 · + Fourth', tone: 'teal', hint: 'Shares, then joins', notes: ['Idea D'] },
        { title: '4 · + Fifth', tone: 'orange', hint: 'Shares, then joins' },
        { title: '✅ Decision', tone: 'green', hint: 'Whole group agrees', notes: ['Go with C + D'] },
      ], { colW: 250, bodyH: 440 }),
  },

  /* ------------------------------- Education ------------------------------- */
  {
    title: 'Skills Matrix',
    category: 'Education',
    description: 'See who can do what across the team, and where a single expert is a risk.',
    sizeLabel: '5 people × 5 skills',
    subtitle: '●○○○ learning · ●●○○ can help · ●●●○ independent · ●●●● can teach',
    draw: b =>
      table(b, X0, TOP, {
        rowHeadW: 170,
        colW: 180,
        rowH: 90,
        noteH: 60,
        cols: [
          { title: 'Design', tone: 'pink' },
          { title: 'Frontend', tone: 'blue' },
          { title: 'Backend', tone: 'violet' },
          { title: 'Testing', tone: 'teal' },
          { title: 'Writing', tone: 'orange' },
        ],
        rows: [{ title: 'Alex' }, { title: 'Sam' }, { title: 'Priya' }, { title: 'Jordan' }, { title: 'Lee' }],
        cells: [
          ['●●●●', '●●○○', '●○○○', '●●○○', '●●●○'],
          ['●○○○', '●●●●', '●●●○', '●●○○', '●○○○'],
          ['●●○○', '●●●○', '●●●●', '●●●○', '●●○○'],
          ['●○○○', '●○○○', '●●○○', '●●●●', '●●○○'],
          ['●●●○', '●●○○', '●○○○', '●○○○', '●●●●'],
        ],
      }),
  },
  {
    title: 'Training Needs Analysis',
    category: 'Education',
    description: 'Compare the skills each role needs with the level people have today, and plan training for the biggest gaps.',
    sizeLabel: '4 roles',
    subtitle: 'Gap = target − current. Start with the largest gaps that matter most.',
    draw: b =>
      table(b, X0, TOP, {
        rowHeadW: 190,
        colW: 210,
        rowH: 100,
        cols: [
          { title: 'Skill needed', tone: 'blue' },
          { title: 'Current level', tone: 'gray' },
          { title: 'Target level', tone: 'green' },
          { title: 'Gap', tone: 'red' },
          { title: 'Training plan', tone: 'violet' },
        ],
        rows: [{ title: 'Support agent' }, { title: 'Sales rep' }, { title: 'Team lead' }, { title: 'Developer' }],
        cells: [
          ['Product knowledge', '2 / 5', '4 / 5', '2', 'Weekly demos'],
          ['Negotiation', '3 / 5', '4 / 5', '1', 'Role-play workshop'],
          ['Coaching', '1 / 5', '4 / 5', '3', 'Leadership course'],
          ['Security basics', '2 / 5', '4 / 5', '2', 'Online course'],
        ],
      }),
  },

  /* ---------------------------- Agile Workflows ---------------------------- */
  {
    title: 'User Story Cards',
    category: 'Agile Workflows',
    description: 'Write user stories as cards: who, what and why, with acceptance criteria and an estimate.',
    sizeLabel: '3 cards',
    subtitle: 'Duplicate a card for each story. The number in the circle is the estimate.',
    draw: b => {
      storyCard(b, X0, TOP, 'Story #12', '3', 'blue', 'As a new user\nI want to sign in with Google\nso that I don’t need a password.', ['Google button on sign-in', 'New account is created', 'Error shown if denied']);
      storyCard(b, X0 + 410, TOP, 'Story #13', '5', 'violet', 'As a team lead\nI want to invite teammates\nso that we share boards.', ['Invite by email', 'Link expires in 7 days', 'Lead can remove members']);
      storyCard(b, X0 + 820, TOP, 'Story #14', '2', 'teal', 'As a reader\nI want dark mode\nso that it’s easier at night.', ['Follows system setting', 'Toggle in settings', 'Choice is remembered']);
    },
  },
];

const TONE_CLASS: Record<string, string> = {
  'Research & Analysis': 'bg-violet-500/10 text-violet-500',
  'Strategy & Planning': 'bg-blue-500/10 text-blue-500',
  'Agile Workflows': 'bg-amber-500/10 text-amber-500',
  'Meetings & Workshops': 'bg-teal-500/10 text-teal-500',
  Brainstorming: 'bg-yellow-500/10 text-yellow-600',
  Diagramming: 'bg-indigo-500/10 text-indigo-500',
  Education: 'bg-emerald-500/10 text-emerald-500',
  'Icebreakers & Games': 'bg-pink-500/10 text-pink-500',
  'Planners & Productivity': 'bg-sky-500/10 text-sky-500',
  Wireframes: 'bg-slate-500/10 text-slate-500',
};

export const FRAMEWORK_TEMPLATES: BoardTemplate[] = [...DEFS, ...MORE_DEFS, ...THIRD_DEFS].map(d => ({
  title: d.title,
  category: d.category,
  description: d.description,
  thumbnailColor: TONE_CLASS[d.category] ?? 'bg-brand-500/10 text-brand-600',
  sizeLabel: d.sizeLabel,
  build: board(d.title, d.subtitle, d.draw),
}));
