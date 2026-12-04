/**
 * Templates Library: ready-made diagramming boards (fishbone, Venn, org chart,
 * swim lanes, flowcharts…), drawn as editable Excalidraw elements inside one
 * named frame each, so they also present as a slide.
 *
 * Each template is a few lines of data handed to a layout builder (table,
 * fishbone, venn, tree) or drawn directly with `Board`.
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
export const INK = '#1e1e1e';
export const SOFT = '#868e96';
export const LINE = '#dee2e6';
export const DARK = '#343a40';
const ADAPTIVE = 3; // ROUNDNESS.ADAPTIVE_RADIUS

const NOTE_W = 140;
const NOTE_H = 86;
export const GAP = 12;
/** Frame origin; Excalidraw treats a frame at x/y 0 as "fit to children". */
export const X0 = 100;
export const Y0 = 100;
/** Content starts under the title and subtitle. */
export const TOP = Y0 + 116;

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
  /** Label font (the board's own by default). */
  font?: number;
  /** Groups to put the shape in (moves with the rest of the group). */
  groupIds?: string[];
}

type Head = 'arrow' | 'bar' | 'dot' | 'triangle' | 'triangle_outline' | 'diamond' | 'diamond_outline' | 'circle' | 'circle_outline' | null;

interface ArrowOpts {
  label?: string;
  labelSize?: number;
  labelColor?: string;
  color?: string;
  dashed?: boolean;
  width?: number;
  /** End arrowhead (default 'arrow'; null for none). */
  head?: Head;
  startHead?: Head;
  /** Label font (the board's own by default). */
  labelFont?: number;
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
  /** Bounds of each entry in `kids`, so `section` can frame what it drew. */
  private bounds: { x: number; y: number; w: number; h: number }[] = [];
  /** Frames made by `section`, converted after their children. */
  private frames: Sk[] = [];
  private x1 = X0;
  private y1 = Y0;
  /** Geometry of every box, so arrows can start from its edge. */
  private boxes = new Map<string, { x: number; y: number; w: number; h: number }>();

  private push(sk: Record<string, unknown>, x: number, y: number, w: number, h: number) {
    this.items.push(sk as unknown as Sk);
    this.kids.push(sk.id as string);
    this.bounds.push({ x, y, w, h });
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
        ...(o.groupIds ? { groupIds: o.groupIds } : {}),
        ...(o.label
          ? {
              label: {
                text: o.label,
                fontSize: o.size ?? 16,
                fontFamily: o.font ?? this.font,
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

  text(
    x: number,
    y: number,
    text: string,
    o: { size?: number; color?: string; align?: 'left' | 'center' | 'right'; font?: number; groupIds?: string[]; opacity?: number } = {},
  ) {
    const size = o.size ?? 16;
    const lines = text.split('\n');
    const w = Math.max(...lines.map(l => l.length)) * size * 0.55;
    const h = lines.length * size * 1.25;
    this.push(
      {
        type: 'text',
        id: nid(),
        x,
        y,
        text,
        fontSize: size,
        fontFamily: o.font ?? this.font,
        strokeColor: o.color ?? INK,
        textAlign: o.align ?? 'left',
        ...(o.groupIds ? { groupIds: o.groupIds } : {}),
        ...(o.opacity ? { opacity: o.opacity } : {}),
      },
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
    o: { color?: string; width?: number; dashed?: boolean; fill?: string; curved?: boolean; opacity?: number; groupIds?: string[] } = {},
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
        ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
        ...(o.groupIds ? { groupIds: o.groupIds } : {}),
      },
      x + Math.min(...xs),
      y + Math.min(...ys),
      Math.max(...xs) - Math.min(...xs),
      Math.max(...ys) - Math.min(...ys),
    );
  }

  /** An arrow bound to two boxes drawn on this board (it follows them when moved). */
  arrow(from: string, to: string, o: ArrowOpts = {}) {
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
        // Explicit points: a straight vertical or horizontal arrow has a 0 width or
        // height, which the converter replaces with its default length.
        points: [
          [0, 0],
          [ex - sx, ey - sy],
        ],
        strokeColor: o.color ?? '#868e96',
        strokeWidth: o.width ?? 2,
        strokeStyle: o.dashed ? 'dashed' : 'solid',
        roughness: this.rough,
        startArrowhead: o.startHead ?? null,
        endArrowhead: o.head === undefined ? 'arrow' : o.head,
        start: { id: from },
        end: { id: to },
        ...(o.label ? { label: { text: o.label, fontSize: o.labelSize ?? 14, fontFamily: o.labelFont ?? this.font, strokeColor: o.labelColor ?? SOFT } } : {}),
      },
      Math.min(sx, ex),
      Math.min(sy, ey),
      Math.abs(ex - sx),
      Math.abs(ey - sy),
    );
  }

  /** An arrow between two points, bound to nothing (sequence messages, axes, chart pointers). */
  pointer(x: number, y: number, dx: number, dy: number, o: ArrowOpts = {}) {
    this.push(
      {
        type: 'arrow',
        id: nid(),
        x,
        y,
        width: dx,
        height: dy,
        points: [[0, 0], [dx, dy]],
        strokeColor: o.color ?? '#868e96',
        strokeWidth: o.width ?? 2,
        strokeStyle: o.dashed ? 'dashed' : 'solid',
        roughness: this.rough,
        startArrowhead: o.startHead ?? null,
        endArrowhead: o.head === undefined ? 'arrow' : o.head,
        ...(o.label ? { label: { text: o.label, fontSize: o.labelSize ?? 14, fontFamily: o.labelFont ?? this.font, strokeColor: o.labelColor ?? SOFT } } : {}),
      },
      Math.min(x, x + dx),
      Math.min(y, y + dy),
      Math.abs(dx),
      Math.abs(dy),
    );
  }

  /**
   * Draws with `draw`, then wraps what it drew in its own frame named `name`
   * (boards with several slides). Convert with `elements()`, not `build()`.
   */
  section(name: string, draw: () => void, pad = 48) {
    const start = this.kids.length;
    draw();
    const own = this.bounds.slice(start);
    if (!own.length) return;
    const x = Math.min(...own.map(r => r.x)) - pad;
    const y = Math.min(...own.map(r => r.y)) - pad;
    const w = Math.max(...own.map(r => r.x + r.w)) + pad - x;
    const h = Math.max(...own.map(r => r.y + r.h)) + pad - y;
    this.frames.push({ type: 'frame', id: nid(), name, x, y, width: w, height: h, children: this.kids.slice(start) } as unknown as Sk);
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

  /** A borderless background under everything drawn so far, `pad` beyond it on every side. */
  underlay(fill: string, pad = 40) {
    const id = nid();
    const x = X0 - pad;
    const y = Y0 - pad;
    const sk = { type: 'rectangle', id, x, y, width: this.x1 - x + pad, height: this.y1 - y + pad, strokeColor: 'transparent', backgroundColor: fill, fillStyle: 'solid', strokeWidth: 1, roughness: 0, roundness: null, locked: false };
    this.items.unshift(sk as unknown as Sk);
    this.kids.unshift(id);
    this.bounds.unshift({ x, y, w: sk.width, h: sk.height });
  }

  /** The converted elements without a wrapping frame (library pieces, boards made of `section`s). */
  elements(): ExcalidrawElement[] {
    return convertToExcalidrawElements([...this.items, ...this.frames]) as ExcalidrawElement[];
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

export interface TableSpec {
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
export function table(b: Board, ox: number, oy: number, t: TableSpec) {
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

export interface TreeNode {
  label: string;
  tone?: Tone;
  children?: TreeNode[];
}

/** Top-down tree with elbow connectors (org chart). */
export function tree(b: Board, ox: number, oy: number, root: TreeNode) {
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
];

/* ------------------------ second batch (more frameworks) ------------------------ */


const MORE_DEFS: Def[] = [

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
];

/* ------------------------ third batch ------------------------ */






const THIRD_DEFS: Def[] = [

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
];

const TONE_CLASS: Record<string, string> = {
  Diagramming: 'bg-indigo-500/10 text-indigo-500',
};

export const FRAMEWORK_TEMPLATES: BoardTemplate[] = [...DEFS, ...MORE_DEFS, ...THIRD_DEFS].map(d => ({
  title: d.title,
  category: d.category,
  description: d.description,
  thumbnailColor: TONE_CLASS[d.category] ?? 'bg-brand-500/10 text-brand-600',
  sizeLabel: d.sizeLabel,
  build: board(d.title, d.subtitle, d.draw),
}));
