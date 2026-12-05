/**
 * The Visualize gallery (browser only): dozens of visual kinds drawn straight
 * from the content the AI read out of the user's text. Each kind is a small
 * draw function on a `Sheet` (a few primitives on top of Excalidraw skeletons,
 * mirrored for right-to-left text) in the colours and font of the chosen style.
 * The kinds and their drawings are DigiDraw's own; they cover the usual families
 * of explanatory visuals (process, data, comparison, metaphors, hierarchy…).
 */
import { convertToExcalidrawElements, FONT_FAMILY } from '@excalidraw/excalidraw';
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { CompNode, Composition } from '@/lib/composition';
import type { FontKey, VisualStyle } from '@/lib/visualTemplates';

type El = ExcalidrawElement;
type Sk = Record<string, unknown>;
type Pt = [number, number];

/* ------------------------------- content -------------------------------- */

export interface VItem {
  label: string;
  detail?: string;
  icon?: string;
  value?: number;
  children: VItem[];
}

/** The text's content in the shapes the kinds need: a title, a flat list, and groups with children. */
export interface VContent {
  title: string;
  /** Ideas in reading order (the groups when there are some, otherwise every idea). */
  items: VItem[];
  /** Two or more groups, each with its own ideas (sections, or the branches of a hierarchy). */
  groups: VItem[];
  /** Ideas that carry a number. */
  values: VItem[];
}

const toItem = (n: CompNode, kids: VItem[] = []): VItem => ({ label: n.label, detail: n.detail, icon: n.icon, value: n.value, children: kids });

export function toContent(c: Composition): VContent {
  const all = c.sections.flatMap(s => s.nodes);
  const childrenOf = (id: string, nodes: CompNode[]) => nodes.filter(n => n.parent === id);
  let groups: VItem[] = [];
  if (c.sections.length >= 2) {
    groups = c.sections.map(s => ({
      label: s.title || s.nodes[0]?.label || '',
      icon: s.icon,
      children: s.nodes.filter(n => n.role !== 'topic').map(n => toItem(n)),
    }));
  } else {
    const nodes = c.sections[0]?.nodes ?? [];
    const roots = nodes.filter(n => !n.parent || !nodes.some(p => p.id === n.parent));
    // One root (a topic) with branches: the branches are the groups.
    const hub = roots.length === 1 ? roots[0] : undefined;
    const top = hub ? childrenOf(hub.id, nodes) : roots;
    if (top.length >= 2 && top.some(t => childrenOf(t.id, nodes).length)) {
      groups = top.map(t => toItem(t, childrenOf(t.id, nodes).map(k => toItem(k))));
    }
  }
  const flat = all.filter(n => n.role !== 'topic' || all.length < 3).map(n => toItem(n));
  // Lists use every idea; only three or more groups are a list of their own.
  const items = groups.length >= 3 ? groups : flat;
  return { title: c.title || c.sections[0]?.title || '', items: items.slice(0, 10), groups, values: flat.filter(i => typeof i.value === 'number') };
}

/* ------------------------------ measuring ------------------------------- */

const ARABIC = /[؀-ۿ]/;
const charW = (ch: string) => (ARABIC.test(ch) ? 0.42 : 0.56);
export const textW = (t: string, size: number) => Math.max(0, ...t.split('\n').map(l => [...l].reduce((w, ch) => w + charW(ch), 0))) * size;

function wrap(text: string, maxW: number, size: number): string {
  return text
    .split('\n')
    .map(line => {
      const out: string[] = [];
      let cur = '';
      for (const word of line.split(/\s+/).filter(Boolean)) {
        if (cur && textW(`${cur} ${word}`, size) > maxW) {
          out.push(cur);
          cur = word;
        } else cur = cur ? `${cur} ${word}` : word;
      }
      if (cur) out.push(cur);
      return out.join('\n');
    })
    .join('\n');
}
const lines = (t: string) => (t ? t.split('\n').length : 0);
const lab = (it: VItem) => (it.icon ? `${it.icon} ${it.label}` : it.label);

/* -------------------------------- sheet --------------------------------- */

const FONT_IDS: Record<FontKey, number> = {
  nunito: FONT_FAMILY.Nunito,
  excalifont: FONT_FAMILY.Excalifont,
  sans: FONT_FAMILY['Liberation Sans'],
  comic: FONT_FAMILY['Comic Shanns'],
  geist: (FONT_FAMILY as Record<string, number>)['Geist'] ?? 218,
  serif: (FONT_FAMILY as Record<string, number>)['Instrument Serif'] ?? 217,
  mono: (FONT_FAMILY as Record<string, number>)['Geist Mono'] ?? 219,
};

let seq = 0;
const nid = () => `viz-${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

type Align = 'start' | 'center' | 'end';
interface ShapeOpts {
  fill?: string;
  stroke?: string;
  width?: number;
  dashed?: boolean;
  round?: boolean;
  opacity?: number;
  label?: string;
  size?: number;
  color?: string;
}

/**
 * Drawing surface for one visual. Coordinates are written left to right on a
 * canvas `W` wide; with `rtl` everything is mirrored (x → W − x), and text
 * aligned to the "start" reads from the right.
 */
export class Sheet {
  sk: Sk[] = [];
  readonly font: number;
  constructor(
    readonly st: VisualStyle,
    readonly W: number,
    readonly rtl: boolean,
  ) {
    this.font = FONT_IDS[st.font];
  }

  ink = () => this.st.colors.ink;
  muted = () => this.st.colors.muted;
  accent = () => this.st.colors.accent;
  fill = (i: number) => this.st.cardFills[i % this.st.cardFills.length];
  stroke = (i: number) => this.st.cardStrokes[i % this.st.cardStrokes.length];
  /** A strong colour per item even when the style has one stroke colour (Clean Minimal). */
  hue = (i: number) => {
    const s = this.st.cardStrokes;
    const strong = ['#1971c2', '#2f9e44', '#f08c00', '#6741d9', '#c2255c', '#0c8599', '#e8590c'];
    return new Set(s).size > 2 ? s[i % s.length] : strong[i % strong.length];
  };
  tint = (i: number) => {
    const f = this.st.cardFills;
    const soft = ['#e7f5ff', '#ebfbee', '#fff4e6', '#f3f0ff', '#fff0f6', '#e3fafc', '#fff9db'];
    return new Set(f).size > 2 ? f[i % f.length] : soft[i % soft.length];
  };

  private px = (x: number, w = 0) => (this.rtl ? this.W - x - w : x);

  shape(type: 'rectangle' | 'ellipse' | 'diamond', x: number, y: number, w: number, h: number, o: ShapeOpts = {}): string {
    const id = nid();
    const round = o.round ?? (type === 'rectangle' && this.st.rounded);
    this.sk.push({
      type,
      id,
      x: this.px(x, w),
      y,
      width: w,
      height: h,
      strokeColor: o.stroke ?? this.ink(),
      backgroundColor: o.fill ?? 'transparent',
      fillStyle: this.st.fillStyle,
      strokeWidth: o.width ?? this.st.strokeWidth,
      strokeStyle: o.dashed ? 'dashed' : 'solid',
      roughness: this.st.roughness,
      opacity: o.opacity ?? 100,
      roundness: round ? { type: 3 } : null,
      ...(o.label
        ? {
            label: {
              text: wrap(o.label, w - 16, o.size ?? 18),
              fontSize: o.size ?? 18,
              fontFamily: this.font,
              strokeColor: o.color ?? this.ink(),
            },
          }
        : {}),
    });
    return id;
  }
  rect = (x: number, y: number, w: number, h: number, o: ShapeOpts = {}) => this.shape('rectangle', x, y, w, h, o);
  ellipse = (x: number, y: number, w: number, h: number, o: ShapeOpts = {}) => this.shape('ellipse', x, y, w, h, o);
  diamond = (x: number, y: number, w: number, h: number, o: ShapeOpts = {}) => this.shape('diamond', x, y, w, h, o);
  circle = (cx: number, cy: number, r: number, o: ShapeOpts = {}) => this.shape('ellipse', cx - r, cy - r, 2 * r, 2 * r, o);

  /** A polyline in absolute coordinates; closed + fill draws a filled polygon; `arrow` adds a head. */
  line(points: Pt[], o: { color?: string; width?: number; dashed?: boolean; fill?: string; curved?: boolean; arrow?: boolean; opacity?: number } = {}) {
    if (points.length < 2) return;
    const pts = points.map(([x, y]) => [this.px(x), y] as Pt);
    const [x0, y0] = pts[0];
    this.sk.push({
      type: o.arrow ? 'arrow' : 'line',
      id: nid(),
      x: x0,
      y: y0,
      points: pts.map(([x, y]) => [x - x0, y - y0]),
      strokeColor: o.color ?? this.muted(),
      strokeWidth: o.width ?? 2,
      strokeStyle: o.dashed ? 'dashed' : 'solid',
      roughness: this.st.roughness,
      opacity: o.opacity ?? 100,
      roundness: o.curved ? { type: 2 } : null,
      ...(o.fill ? { backgroundColor: o.fill, fillStyle: this.st.fillStyle } : {}),
      ...(o.arrow ? { endArrowhead: this.st.connector.arrowhead ?? 'arrow', startArrowhead: null } : {}),
    });
  }
  poly = (points: Pt[], fill: string, stroke = this.ink(), width = this.st.strokeWidth) =>
    this.line([...points, points[0]], { fill, color: stroke, width });
  arrow = (a: Pt, b: Pt, color = this.st.connector.color, curved = false, mid?: Pt) =>
    this.line(mid ? [a, mid, b] : [a, b], { arrow: true, color, width: this.st.connector.width, curved });

  /**
   * Text; `x` is the anchor: the start edge ("start"), the centre, or the end edge.
   * Wrapped to `maxW` when given. Returns its estimated height.
   */
  text(x: number, y: number, t: string, o: { size?: number; color?: string; align?: Align; maxW?: number } = {}): number {
    if (!t) return 0;
    const size = o.size ?? 18;
    const body = o.maxW ? wrap(t, o.maxW, size) : t;
    const align = o.align ?? 'start';
    const physical = align === 'center' ? 'center' : (align === 'start') !== this.rtl ? 'left' : 'right';
    this.sk.push({
      type: 'text',
      id: nid(),
      x: this.px(x),
      y,
      text: body,
      fontSize: size,
      fontFamily: this.font,
      strokeColor: o.color ?? this.ink(),
      textAlign: physical,
    });
    return lines(body) * size * 1.3;
  }
  /** Height a text will take. */
  measure = (t: string | undefined, size: number, maxW: number) => (t ? lines(wrap(t, maxW, size)) * size * 1.3 : 0);

  /** Big title centred at the top. Returns where the content starts. */
  title(t: string, y = 0, size = 36): number {
    if (!t) return y;
    const h = this.text(this.W / 2, y, t, { size, align: 'center', maxW: this.W - 80 });
    return y + h + 40;
  }

  /** Label (+ detail) block at x (start-aligned) or centred. Returns its height. */
  block(x: number, y: number, it: VItem, o: { maxW: number; align?: Align; color?: string; size?: number; detail?: boolean }): number {
    const size = o.size ?? 20;
    let h = this.text(x, y, lab(it), { size, color: o.color, align: o.align, maxW: o.maxW });
    if (o.detail !== false && it.detail) h += 6 + this.text(x, y + h + 6, it.detail, { size: Math.round(size * 0.75), color: this.muted(), align: o.align, maxW: o.maxW });
    return h;
  }
  blockH = (it: VItem, maxW: number, size = 20, detail = true) =>
    this.measure(lab(it), size, maxW) + (detail && it.detail ? 6 + this.measure(it.detail, Math.round(size * 0.75), maxW) : 0);

  elements(): El[] {
    const els = convertToExcalidrawElements(this.sk as unknown as ExcalidrawElementSkeleton[], { regenerateIds: false }) as El[];
    // One group, so the visual moves as a piece (ungroup to edit parts).
    const g = nid();
    return els.map(e => ({ ...e, groupIds: [...e.groupIds, g] }) as El);
  }
}

/* -------------------------------- kinds --------------------------------- */

export type CategoryId =
  | 'mindmap'
  | 'process'
  | 'data'
  | 'timelines'
  | 'comparison'
  | 'business'
  | 'brainstorming'
  | 'parts'
  | 'problems'
  | 'metaphors'
  | 'narrative'
  | 'cause'
  | 'hierarchy';

export interface GalleryKind {
  id: string;
  label: string;
  categories: CategoryId[];
  /** Canvas width the drawing is laid out on. */
  width: number;
  /** Whether the content suits this kind (enough items, groups, numbers…). */
  fits: (c: VContent) => boolean;
  draw: (s: Sheet, c: VContent) => void;
}

const atLeast = (n: number) => (c: VContent) => c.items.length >= n;
const pair = (c: VContent): [VItem, VItem] => {
  if (c.groups.length >= 2) return [c.groups[0], c.groups[1]];
  const half = Math.ceil(c.items.length / 2);
  return [
    { label: c.items[0]?.label ?? '', icon: c.items[0]?.icon, children: c.items.slice(1, half) },
    { label: c.items[half]?.label ?? '', icon: c.items[half]?.icon, children: c.items.slice(half + 1) },
  ];
};
const cap = (c: VContent, n: number) => c.items.slice(0, n);
const bullet = (it: VItem) => `• ${it.label}`;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/* ---- process & timelines ---- */

function stairs(s: Sheet, c: VContent) {
  const items = cap(c, 6);
  const top = s.title(c.title);
  const n = items.length;
  const gap = 14;
  const w = (s.W - gap * (n - 1)) / n;
  const textH = Math.max(...items.map(it => s.blockH(it, w - 10, 19)));
  const base = top + textH + 30 + 70 + 50 * n;
  items.forEach((it, i) => {
    const h = 70 + 50 * i;
    const x = i * (w + gap);
    s.rect(x, base - h, w, h, { fill: s.tint(i), stroke: s.hue(i), label: String(i + 1), size: 28, color: s.hue(i) });
    s.block(x + w / 2, base - h - textH - 16, it, { maxW: w - 10, align: 'center', size: 19 });
  });
  s.line([[0, base], [s.W, base]], { color: s.ink(), width: 2 });
}

function snake(s: Sheet, c: VContent) {
  const items = cap(c, 9);
  const top = s.title(c.title);
  const perRow = items.length > 6 ? 3 : Math.min(4, items.length);
  const colW = s.W / perRow;
  const r = 34;
  const rowH = 210;
  const centers: Pt[] = items.map((_, i) => {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    const c2 = row % 2 ? perRow - 1 - col : col;
    return [colW * c2 + colW / 2, top + 40 + row * rowH];
  });
  // The path first, so the circles sit on top of it.
  s.line(centers, { color: s.muted(), width: 6, opacity: 40 });
  items.forEach((it, i) => {
    const [cx, cy] = centers[i];
    s.circle(cx, cy, r, { fill: s.hue(i), stroke: s.hue(i), label: String(i + 1), size: 24, color: '#ffffff' });
    s.block(cx, cy + r + 14, it, { maxW: colW - 30, align: 'center', size: 18 });
  });
}

function journey(s: Sheet, c: VContent) {
  const items = cap(c, 7);
  const top = s.title(c.title) + 150;
  const n = items.length;
  const step = s.W / n;
  const road: Pt[] = [];
  for (let i = 0; i <= n * 2; i++) road.push([(i * step) / 2, top + (i % 2 ? (i % 4 === 1 ? -50 : 50) : 0)]);
  s.line(road, { color: s.muted(), width: 14, curved: true, opacity: 35 });
  s.line(road, { color: '#ffffff', width: 2, curved: true, dashed: true });
  items.forEach((it, i) => {
    const x = step * i + step / 2;
    const y = top + (i % 2 ? 50 : -50);
    const up = i % 2 === 0;
    s.circle(x, y, 22, { fill: s.hue(i), stroke: s.hue(i), label: String(i + 1), size: 18, color: '#ffffff' });
    const h = s.blockH(it, step - 16, 18);
    s.block(x, up ? y - 40 - h : y + 40, it, { maxW: step - 16, align: 'center', size: 18 });
  });
}

function timelineH(s: Sheet, c: VContent) {
  const items = cap(c, 8);
  const top = s.title(c.title);
  const n = items.length;
  const step = s.W / n;
  const textH = Math.max(...items.map(it => s.blockH(it, step * 1.6 - 20, 17)));
  const y = top + textH + 60;
  s.line([[0, y], [s.W, y]], { color: s.ink(), width: 3, arrow: true });
  items.forEach((it, i) => {
    const x = step * i + step / 2;
    const up = i % 2 === 0;
    s.circle(x, y, 12, { fill: s.hue(i), stroke: s.hue(i) });
    s.line([[x, y + (up ? -12 : 12)], [x, y + (up ? -40 : 40)]], { color: s.hue(i), width: 2 });
    const h = s.blockH(it, step * 1.6 - 20, 17);
    s.block(x, up ? y - 46 - h : y + 46, it, { maxW: step * 1.6 - 20, align: 'center', size: 17, color: s.hue(i) });
  });
}

function timelineV(s: Sheet, c: VContent) {
  const items = cap(c, 8);
  let y = s.title(c.title);
  const mid = s.W / 2;
  const colW = mid - 60;
  const start = y;
  const rows = items.map((it, i) => {
    const h = Math.max(50, s.blockH(it, colW - 30, 19)) + 24;
    const r = { it, i, y, h };
    y += h + 20;
    return r;
  });
  s.line([[mid, start - 10], [mid, y]], { color: s.ink(), width: 3 });
  for (const { it, i, y: ry, h } of rows) {
    const left = i % 2 === 0;
    s.circle(mid, ry + 22, 11, { fill: s.hue(i), stroke: s.hue(i) });
    const x = left ? 10 : mid + 40;
    s.rect(x, ry, colW - 10, h, { fill: s.tint(i), stroke: s.hue(i), width: 1 });
    s.block(x + 15, ry + 12, it, { maxW: colW - 40, size: 19 });
  }
}

function gantt(s: Sheet, c: VContent) {
  const items = cap(c, 8);
  let y = s.title(c.title);
  const labelW = 300;
  const span = s.W - labelW;
  const vals = items.map(it => (typeof it.value === 'number' && it.value > 0 ? it.value : 1));
  const total = sum(vals);
  let cursor = 0;
  const cols = 4;
  for (let k = 0; k <= cols; k++) s.line([[labelW + (span * k) / cols, y - 8], [labelW + (span * k) / cols, y + items.length * 56 + 4]], { color: s.muted(), width: 1, dashed: true, opacity: 50 });
  items.forEach((it, i) => {
    const w = Math.max(60, (vals[i] / total) * span * (items.length > 1 ? 1.6 : 1));
    const x = Math.min(labelW + (cursor / total) * span, s.W - w);
    s.text(0, y + 12, lab(it), { size: 18, maxW: labelW - 20 });
    s.rect(x, y + 6, w, 34, { fill: s.hue(i), stroke: s.hue(i), opacity: 85 });
    cursor += vals[i];
    y += 56;
  });
}

/* ---- hierarchy & parts ---- */

function pyramid(s: Sheet, c: VContent, inverted = false) {
  const items = cap(c, 6);
  const top = s.title(c.title);
  const n = items.length;
  const pw = s.W * 0.55;
  const levelH = 78;
  const cx = pw / 2;
  items.forEach((it, i) => {
    const k = inverted ? n - i : i;
    const w0 = (pw * k) / n;
    const w1 = (pw * (k + (inverted ? -1 : 1))) / n;
    const y0 = top + i * (levelH + 6);
    const y1 = y0 + levelH;
    s.poly(
      [
        [cx - w0 / 2, y0],
        [cx + w0 / 2, y0],
        [cx + w1 / 2, y1],
        [cx - w1 / 2, y1],
      ],
      s.tint(i),
      s.hue(i),
    );
    s.text(cx, y0 + levelH / 2 - 12, String(i + 1), { size: 22, align: 'center', color: s.hue(i) });
    s.line([[cx + Math.max(w0, w1) / 2 + 12, y0 + levelH / 2], [pw + 40, y0 + levelH / 2]], { color: s.hue(i), width: 1, dashed: true });
    s.block(pw + 54, y0 + levelH / 2 - 14, it, { maxW: s.W - pw - 60, size: 19 });
  });
}

function bullseye(s: Sheet, c: VContent) {
  const items = cap(c, 5);
  const top = s.title(c.title);
  const R = 220;
  const cx = R + 10;
  const cy = top + R;
  items.forEach((_, i) => {
    const r = R - (i * R) / items.length;
    s.circle(cx, cy, r, { fill: s.tint(i), stroke: s.hue(i) });
  });
  items.forEach((it, i) => {
    const r = R - (i * R) / items.length;
    const ly = top + 30 + i * ((2 * R - 40) / Math.max(1, items.length - 1 || 1));
    s.line([[cx + r * 0.7, cy - r * 0.7], [2 * R + 60, ly + 12]], { color: s.hue(i), width: 1 });
    s.block(2 * R + 74, ly, it, { maxW: s.W - 2 * R - 80, size: 19, color: s.hue(i) });
  });
}

function iceberg(s: Sheet, c: VContent) {
  const items = cap(c, 7);
  const top = s.title(c.title);
  const water = top + 150;
  const bw = s.W * 0.42;
  const deep = water + 300 + items.length * 12;
  // One berg: a small tip above the line, the large part below it.
  s.poly(
    [
      [bw * 0.47, top + 10],
      [bw * 0.6, top + 70],
      [bw * 0.66, water],
      [bw * 0.94, water + 150],
      [bw * 0.7, deep],
      [bw * 0.22, deep - 60],
      [bw * 0.06, water + 120],
      [bw * 0.34, water],
      [bw * 0.38, top + 80],
    ],
    '#d0ebff',
    '#1971c2',
  );
  // Water over the lower part, so the hidden side reads as under water.
  s.rect(0, water, s.W, deep - water + 40, { fill: '#a5d8ff', stroke: 'transparent', round: false, opacity: 35 });
  s.line([[0, water], [s.W, water]], { color: '#1971c2', width: 2, dashed: true });
  const [tip, ...below] = items;
  if (tip) s.block(bw + 30, top + 40, tip, { maxW: s.W - bw - 40, size: 22, color: '#1971c2' });
  let y = water + 30;
  below.forEach((it, i) => {
    y += s.block(bw + 30, y, it, { maxW: s.W - bw - 40, size: 18, color: s.hue(i + 1) }) + 18;
  });
}

function listRows(s: Sheet, c: VContent) {
  const items = cap(c, 8);
  let y = s.title(c.title);
  items.forEach((it, i) => {
    const h = Math.max(64, s.blockH(it, s.W - 120, 20) + 24);
    s.rect(70, y, s.W - 70, h, { fill: s.tint(i), stroke: s.hue(i), width: 1 });
    s.circle(30, y + h / 2, 26, { fill: s.hue(i), stroke: s.hue(i), label: String(i + 1), size: 20, color: '#ffffff' });
    s.block(90, y + 12, it, { maxW: s.W - 120, size: 20 });
    y += h + 14;
  });
}

function spread(s: Sheet, c: VContent, inward: boolean) {
  const items = cap(c, 7);
  const top = s.title(c.title);
  const colW = s.W * 0.5;
  const rows = items.map(it => Math.max(56, s.blockH(it, colW - 40, 18) + 20));
  const total = sum(rows) + 16 * (items.length - 1);
  const hubX = inward ? s.W - 130 : 130;
  const hubY = top + total / 2;
  s.circle(hubX, hubY, 110, { fill: s.accent(), stroke: s.accent(), label: c.title, size: 20, color: '#ffffff' });
  let y = top;
  items.forEach((it, i) => {
    const x = inward ? 0 : s.W - colW;
    const cy = y + rows[i] / 2;
    s.rect(x, y, colW, rows[i], { fill: s.tint(i), stroke: s.hue(i), width: 1 });
    s.block(x + 18, y + 10, it, { maxW: colW - 40, size: 18 });
    if (inward) s.arrow([colW + 8, cy], [hubX - 116, hubY], s.hue(i));
    else s.arrow([hubX + 116, hubY], [x - 8, cy], s.hue(i));
    y += rows[i] + 16;
  });
}

function keyIdeas(s: Sheet, c: VContent) {
  const items = cap(c, 7);
  const top = s.title(c.title);
  const n = items.length;
  const R = 105;
  const cx = s.W / 2;
  const cy = top + 250;
  items.forEach((it, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const d = n > 1 ? 150 : 0;
    s.circle(cx + Math.cos(a) * d * 1.35, cy + Math.sin(a) * d, R, { fill: s.tint(i), stroke: s.hue(i), opacity: 90, label: lab(it), size: 18 });
  });
}

function pillars(s: Sheet, c: VContent) {
  const items = cap(c, 6);
  const top = s.title(c.title, 0, 30);
  const n = items.length;
  const roofH = 90;
  s.poly(
    [
      [0, top + roofH],
      [s.W / 2, top],
      [s.W, top + roofH],
    ],
    s.tint(0),
    s.accent(),
  );
  const gap = 24;
  const w = (s.W - 40 - gap * (n - 1)) / n;
  const colH = Math.max(...items.map(it => s.blockH(it, w - 20, 18))) + 60;
  items.forEach((it, i) => {
    const x = 20 + i * (w + gap);
    s.rect(x, top + roofH + 10, w, colH, { fill: '#ffffff', stroke: s.hue(i), round: false });
    s.block(x + w / 2, top + roofH + 30, it, { maxW: w - 20, align: 'center', size: 18, color: s.hue(i) });
  });
  s.rect(0, top + roofH + 20 + colH, s.W, 26, { fill: s.tint(1), stroke: s.accent(), round: false });
}

/* ---- comparison ---- */

function twoSides(s: Sheet, c: VContent, mode: 'versus' | 'pros') {
  const [a, b] = pair(c);
  const top = s.title(c.title);
  const colW = s.W / 2 - 50;
  const heads = mode === 'pros' ? [`✓ ${a.label}`, `✗ ${b.label}`] : [lab(a), lab(b)];
  const colors = mode === 'pros' ? ['#2f9e44', '#e03131'] : [s.hue(0), s.hue(1)];
  const tints = mode === 'pros' ? ['#ebfbee', '#fff5f5'] : [s.tint(0), s.tint(1)];
  const bodyH = (side: VItem) => Math.max(120, sum(side.children.map(k => s.blockH({ ...k, label: bullet(k) }, colW - 40, 18) + 12)) + 80);
  const h = Math.max(bodyH(a), bodyH(b));
  [a, b].forEach((side, i) => {
    const x = i === 0 ? 0 : s.W - colW;
    s.rect(x, top, colW, h, { fill: tints[i], stroke: colors[i] });
    s.text(x + colW / 2, top + 18, heads[i], { size: 24, align: 'center', color: colors[i], maxW: colW - 30 });
    let y = top + 70;
    for (const k of side.children.length ? side.children : [{ label: side.detail ?? '', children: [] }]) {
      y += s.block(x + 24, y, { ...k, label: bullet(k) }, { maxW: colW - 40, size: 18 }) + 12;
    }
  });
  if (mode === 'versus') s.circle(s.W / 2, top + h / 2, 40, { fill: s.ink(), stroke: s.ink(), label: 'VS', size: 22, color: '#ffffff' });
}

function balance(s: Sheet, c: VContent) {
  const [a, b] = pair(c);
  const top = s.title(c.title);
  const cx = s.W / 2;
  const beamY = top + 60;
  s.poly(
    [
      [cx, beamY],
      [cx + 50, beamY + 280],
      [cx - 50, beamY + 280],
    ],
    s.tint(2),
    s.ink(),
  );
  const tilt = (b.children.length - a.children.length) * 8;
  const lx = 140;
  const rx = s.W - 140;
  s.line([[lx, beamY + tilt], [rx, beamY - tilt]], { color: s.ink(), width: 5 });
  [a, b].forEach((side, i) => {
    const x = i === 0 ? lx : rx;
    const y = beamY + (i === 0 ? tilt : -tilt);
    s.line([[x - 100, y + 90], [x, y], [x + 100, y + 90]], { color: s.muted(), width: 1 });
    s.line([[x - 120, y + 90], [x + 120, y + 90]], { color: s.hue(i), width: 6 });
    s.text(x, y + 104, lab(side), { size: 22, align: 'center', color: s.hue(i), maxW: 260 });
    let ty = y + 140;
    for (const k of side.children) ty += s.text(x, ty, k.label, { size: 16, align: 'center', maxW: 260 }) + 4;
  });
}

function quadrant(s: Sheet, c: VContent) {
  const items = cap(c, 4);
  const top = s.title(c.title);
  const w = s.W / 2 - 10;
  const h = 230;
  items.forEach((it, i) => {
    const x = (i % 2) * (w + 20);
    const y = top + Math.floor(i / 2) * (h + 20);
    s.rect(x, y, w, h, { fill: s.tint(i), stroke: s.hue(i) });
    const kids = it.children.map(k => bullet(k)).join('\n');
    s.text(x + 20, y + 18, lab(it), { size: 22, color: s.hue(i), maxW: w - 40 });
    s.text(x + 20, y + 60, kids || it.detail || '', { size: 17, maxW: w - 40 });
  });
  s.arrow([s.W / 2, top + 2 * h + 40], [s.W / 2, top - 20], s.muted());
  s.arrow([-20, top + h + 10], [s.W + 20, top + h + 10], s.muted());
}

function venn(s: Sheet, c: VContent) {
  const sets = (c.groups.length >= 2 ? c.groups : c.items).slice(0, 3);
  const top = s.title(c.title);
  const R = 190;
  const cx = s.W / 2;
  const cy = top + R + 10;
  const pos: Pt[] = sets.length === 3 ? [[cx - 120, cy], [cx + 120, cy], [cx, cy + 190]] : [[cx - 130, cy], [cx + 130, cy]];
  sets.forEach((st, i) => {
    s.circle(pos[i][0], pos[i][1], R, { fill: s.tint(i), stroke: s.hue(i), opacity: 55 });
    const ox = sets.length === 3 ? (i === 0 ? -90 : i === 1 ? 90 : 0) : i === 0 ? -100 : 100;
    const oy = sets.length === 3 && i === 2 ? 90 : -40;
    s.text(pos[i][0] + ox, pos[i][1] + oy, lab(st), { size: 20, align: 'center', color: s.hue(i), maxW: 180 });
  });
  s.text(cx, (sets.length === 3 ? cy + 60 : cy) - 10, c.title, { size: 16, align: 'center', maxW: 120 });
}

function podium(s: Sheet, c: VContent) {
  const items = cap(c, 6);
  const top = s.title(c.title);
  const order = [1, 0, 2].filter(i => i < items.length);
  const w = 220;
  const x0 = s.W / 2 - (w * order.length) / 2;
  const heights = [240, 180, 130];
  const base = top + 380;
  order.forEach((idx, k) => {
    const it = items[idx];
    const h = heights[idx];
    const x = x0 + k * w;
    s.rect(x, base - h, w - 8, h, { fill: s.hue(idx), stroke: s.hue(idx), round: false, label: String(idx + 1), size: 44, color: '#ffffff' });
    const th = s.blockH(it, w - 20, 18);
    s.block(x + (w - 8) / 2, base - h - th - 12, it, { maxW: w - 20, align: 'center', size: 18 });
  });
  let y = base + 30;
  items.slice(3).forEach((it, i) => {
    y += s.text(s.W / 2, y, `${i + 4}. ${lab(it)}`, { size: 18, align: 'center', maxW: s.W - 100 }) + 8;
  });
}

function spectrum(s: Sheet, c: VContent) {
  const items = cap(c, 7);
  const top = s.title(c.title) + 20;
  const n = items.length;
  const w = s.W / n;
  items.forEach((it, i) => {
    s.rect(i * w, top, w, 50, { fill: s.hue(i), stroke: s.hue(i), round: false, opacity: 40 + Math.round((60 * i) / Math.max(1, n - 1)) });
    s.line([[i * w + w / 2, top + 50], [i * w + w / 2, top + 80]], { color: s.hue(i), width: 2 });
    s.block(i * w + w / 2, top + 90, it, { maxW: w - 12, align: 'center', size: 17 });
  });
  s.arrow([0, top - 20], [s.W, top - 20], s.muted());
}

function tableKind(s: Sheet, c: VContent) {
  let y = s.title(c.title);
  const rows = c.groups.length >= 2 ? c.groups : c.items;
  const keyW = s.W * 0.32;
  s.rect(0, y, s.W, 10, { fill: s.accent(), stroke: s.accent(), round: false });
  y += 10;
  rows.slice(0, 9).forEach((r, i) => {
    const body = r.children.length ? r.children.map(k => k.label).join(' · ') : r.detail ?? '';
    const h = Math.max(54, Math.max(s.measure(lab(r), 19, keyW - 30), s.measure(body, 17, s.W - keyW - 30)) + 22);
    s.rect(0, y, s.W, h, { fill: i % 2 ? '#ffffff' : s.tint(0), stroke: s.muted(), width: 1, round: false });
    s.line([[keyW, y], [keyW, y + h]], { color: s.muted(), width: 1 });
    s.text(15, y + 12, lab(r), { size: 19, color: s.hue(i), maxW: keyW - 30 });
    s.text(keyW + 15, y + 13, body, { size: 17, maxW: s.W - keyW - 30 });
    y += h;
  });
}

function relationship(s: Sheet, c: VContent) {
  const [a, b] = pair(c);
  const top = s.title(c.title);
  const R = 120;
  const y = top + R + 20;
  s.circle(R + 10, y, R, { fill: s.tint(0), stroke: s.hue(0), label: lab(a), size: 22, color: s.hue(0) });
  s.circle(s.W - R - 10, y, R, { fill: s.tint(1), stroke: s.hue(1), label: lab(b), size: 22, color: s.hue(1) });
  const links = [...a.children, ...b.children].slice(0, 5);
  const span = s.W - 4 * R - 60;
  links.forEach((k, i) => {
    const ly = y - 80 + (i * 160) / Math.max(1, links.length - 1 || 1);
    s.line([[2 * R + 20, y], [s.W / 2 - 4, ly], [s.W - 2 * R - 20, y]], { color: s.hue(i + 2), width: 1, curved: true });
    s.rect(s.W / 2 - span / 2, ly - 18, span, 36, { fill: '#ffffff', stroke: s.hue(i + 2), label: k.label, size: 15 });
  });
}

function decision(s: Sheet, c: VContent) {
  const options = (c.groups.length >= 2 ? c.groups : c.items).slice(0, 3);
  const top = s.title(c.title, 0, 28);
  const cx = s.W / 2;
  s.diamond(cx - 170, top, 340, 150, { fill: s.tint(2), stroke: s.hue(2), label: c.title, size: 18 });
  const n = options.length;
  const w = s.W / n - 30;
  options.forEach((o, i) => {
    const x = i * (w + 30) + 15;
    const y = top + 270;
    s.arrow([cx, top + 150], [x + w / 2, y - 8], s.hue(i), true, [x + w / 2, top + 200]);
    const kids = o.children.map(bullet).join('\n');
    const h = s.measure(lab(o), 21, w - 30) + s.measure(kids || o.detail, 16, w - 30) + 50;
    s.rect(x, y, w, h, { fill: s.tint(i), stroke: s.hue(i) });
    const th = s.text(x + w / 2, y + 16, lab(o), { size: 21, align: 'center', color: s.hue(i), maxW: w - 30 });
    s.text(x + 15, y + 26 + th, kids || o.detail || '', { size: 16, maxW: w - 30 });
  });
}

/* ---- problems & solutions, metaphors ---- */

function problemSolution(s: Sheet, c: VContent, vertical = false) {
  const items = cap(c, 7);
  const first = items[0];
  const last = items.length > 1 ? items[items.length - 1] : undefined;
  const middle = items.slice(1, -1);
  const top = s.title(c.title);
  const boxW = vertical ? s.W * 0.6 : 280;
  const boxH = (it?: VItem) => (it ? s.blockH(it, boxW - 40, 21) + 40 : 0);
  if (!vertical) {
    const h = Math.max(160, boxH(first), boxH(last));
    s.rect(0, top, boxW, h, { fill: '#fff5f5', stroke: '#e03131' });
    if (first) s.block(boxW / 2, top + 20, first, { maxW: boxW - 40, align: 'center', size: 21, color: '#e03131' });
    s.rect(s.W - boxW, top, boxW, h, { fill: '#ebfbee', stroke: '#2f9e44' });
    if (last) s.block(s.W - boxW / 2, top + 20, last, { maxW: boxW - 40, align: 'center', size: 21, color: '#2f9e44' });
    const span = s.W - 2 * boxW - 60;
    s.arrow([boxW + 20, top + h / 2], [s.W - boxW - 20, top + h / 2], s.accent());
    middle.forEach((m, i) => {
      const x = boxW + 30 + ((i + 0.5) * span) / Math.max(1, middle.length);
      s.circle(x, top + h / 2, 18, { fill: s.hue(i + 2), stroke: s.hue(i + 2), label: String(i + 1), size: 14, color: '#ffffff' });
      s.text(x, i % 2 ? top + h / 2 + 28 : top + h / 2 - 28 - s.measure(m.label, 15, span / Math.max(1, middle.length)), m.label, { size: 15, align: 'center', maxW: span / Math.max(1, middle.length) });
    });
  } else {
    let y = top;
    const x = (s.W - boxW) / 2;
    const hf = Math.max(90, boxH(first));
    s.rect(x, y, boxW, hf, { fill: s.tint(0), stroke: s.hue(0) });
    if (first) s.block(s.W / 2, y + 20, first, { maxW: boxW - 40, align: 'center', size: 21, color: s.hue(0) });
    y += hf;
    middle.forEach((m, i) => {
      s.arrow([s.W / 2, y + 6], [s.W / 2, y + 54], s.muted());
      s.text(s.W / 2 + 24, y + 18, lab(m), { size: 16, maxW: s.W / 2 - 40, color: s.hue(i + 2) });
      y += 60;
    });
    s.arrow([s.W / 2, y + 6], [s.W / 2, y + 54], s.muted());
    y += 60;
    if (last) {
      const hl = Math.max(90, boxH(last));
      s.rect(x, y, boxW, hl, { fill: s.accent(), stroke: s.accent() });
      s.block(s.W / 2, y + 20, last, { maxW: boxW - 40, align: 'center', size: 21, color: '#ffffff' });
    }
  }
}

function bridge(s: Sheet, c: VContent) {
  const items = cap(c, 7);
  const top = s.title(c.title) + 60;
  const cliffW = 220;
  const deck = top + 120;
  s.poly([[0, deck], [cliffW, deck], [cliffW - 40, deck + 220], [0, deck + 220]], s.tint(0), s.hue(0));
  s.poly([[s.W - cliffW, deck], [s.W, deck], [s.W, deck + 220], [s.W - cliffW + 40, deck + 220]], s.tint(1), s.hue(1));
  const [from, ...rest] = items;
  const to = rest.length ? rest[rest.length - 1] : undefined;
  const planks = rest.slice(0, -1);
  if (from) s.block(cliffW / 2, deck + 30, from, { maxW: cliffW - 30, align: 'center', size: 18, color: s.hue(0) });
  if (to) s.block(s.W - cliffW / 2, deck + 30, to, { maxW: cliffW - 30, align: 'center', size: 18, color: s.hue(1) });
  s.line([[cliffW, deck], [s.W / 2, deck - 120], [s.W - cliffW, deck]], { color: s.ink(), width: 3, curved: true });
  s.line([[cliffW, deck], [s.W - cliffW, deck]], { color: s.ink(), width: 6 });
  const span = s.W - 2 * cliffW;
  planks.forEach((p, i) => {
    const x = cliffW + ((i + 0.5) * span) / planks.length;
    s.line([[x, deck - 110 + Math.abs(x - s.W / 2) / 3], [x, deck]], { color: s.muted(), width: 2 });
    s.text(x, deck + 20, lab(p), { size: 16, align: 'center', maxW: span / planks.length - 10, color: s.hue(i + 2) });
  });
}

function mountain(s: Sheet, c: VContent) {
  const items = cap(c, 6);
  const top = s.title(c.title) + 20;
  const base = top + 420;
  const peak: Pt = [s.W * 0.62, top + 30];
  s.poly([[0, base], [peak[0], peak[1]], [s.W, base]], s.tint(0), s.muted());
  s.poly([[peak[0] - 60, top + 100], [peak[0], peak[1]], [peak[0] + 70, top + 110]], '#ffffff', s.muted(), 1);
  const n = items.length;
  items.forEach((it, i) => {
    const t = (i + 1) / n;
    const x = peak[0] * t;
    const y = base - (base - peak[1]) * t;
    s.line([[x, y], [x, y - 54]], { color: s.ink(), width: 2 });
    s.poly([[x, y - 54], [x + 30, y - 44], [x, y - 34]], s.hue(i), s.hue(i), 1);
    const left = i < n - 1;
    s.block(left ? x - 14 : x + 40, y - 60, it, { maxW: 230, size: 17, align: left ? 'end' : 'start', color: s.hue(i) });
  });
}

function race(s: Sheet, c: VContent) {
  const items = cap(c, 6);
  const top = s.title(c.title) + 40;
  const y = top + 80;
  s.rect(0, y - 30, s.W - 70, 60, { fill: s.tint(3), stroke: 'transparent', round: false });
  s.line([[0, y], [s.W - 70, y]], { color: '#ffffff', width: 3, dashed: true });
  // Finish flag (checkered).
  for (let r = 0; r < 4; r++) for (let k = 0; k < 2; k++) s.rect(s.W - 70 + k * 18, y - 60 + r * 18, 18, 18, { fill: (r + k) % 2 ? '#ffffff' : s.ink(), stroke: s.ink(), width: 1, round: false });
  s.line([[s.W - 70, y - 60], [s.W - 70, y + 50]], { color: s.ink(), width: 3 });
  const step = (s.W - 120) / items.length;
  items.forEach((it, i) => {
    const x = step * i + step / 2;
    const up = i % 2 === 0;
    s.circle(x, y, 18, { fill: s.hue(i), stroke: s.hue(i), label: String(i + 1), size: 14, color: '#ffffff' });
    const h = s.blockH(it, step - 10, 17);
    s.block(x, up ? y - 50 - h : y + 50, it, { maxW: step - 10, align: 'center', size: 17 });
  });
}

function lens(s: Sheet, c: VContent, prism = false) {
  const items = cap(c, 6);
  const top = s.title(c.title);
  const cy = top + 200;
  const cx = s.W / 2;
  const n = items.length;
  if (!prism) {
    s.ellipse(cx - 40, cy - 150, 80, 300, { fill: '#e7f5ff', stroke: '#1971c2', opacity: 80 });
    s.circle(s.W - 120, cy, 70, { fill: s.accent(), stroke: s.accent(), label: c.title, size: 16, color: '#ffffff' });
    items.forEach((it, i) => {
      const y = cy - 150 + (i * 300) / Math.max(1, n - 1 || 1);
      s.text(0, y - 12, lab(it), { size: 17, maxW: cx - 160, color: s.hue(i) });
      s.line([[cx - 150, y], [cx - 30, y], [s.W - 200, cy]], { color: s.hue(i), width: 2 });
    });
  } else {
    s.poly([[cx, cy - 130], [cx + 120, cy + 90], [cx - 120, cy + 90]], '#f8f9fa', s.ink());
    s.line([[0, cy + 20], [cx - 60, cy]], { color: s.ink(), width: 5 });
    s.text(0, cy - 20, c.title, { size: 18, maxW: cx - 100 });
    items.forEach((it, i) => {
      const y = cy - 140 + (i * 300) / Math.max(1, n - 1 || 1);
      s.line([[cx + 60, cy], [s.W - 260, y]], { color: s.hue(i), width: 5 });
      s.text(s.W - 250, y - 12, lab(it), { size: 17, maxW: 250, color: s.hue(i) });
    });
  }
}

function vision(s: Sheet, c: VContent) {
  const items = cap(c, 6);
  const top = s.title(c.title) + 140;
  const cx = s.W / 2;
  const cy = top + 90;
  s.line([[cx - 260, cy], [cx, cy - 110], [cx + 260, cy], [cx, cy + 110], [cx - 260, cy]], { color: s.ink(), width: 3, curved: true, fill: '#ffffff' });
  s.circle(cx, cy, 78, { fill: s.accent(), stroke: s.accent(), label: c.title, size: 15, color: '#ffffff' });
  const n = items.length;
  items.forEach((it, i) => {
    const a = Math.PI + (Math.PI * (i + 0.5)) / n;
    const x1 = cx + Math.cos(a) * 300;
    const y1 = cy + Math.sin(a) * 200;
    s.line([[cx + Math.cos(a) * 130, cy + Math.sin(a) * 120], [x1, y1]], { color: s.hue(i), width: 2, dashed: true });
    const h = s.blockH(it, 200, 16);
    s.block(x1, y1 - h - 6, it, { maxW: 200, align: 'center', size: 16, color: s.hue(i) });
  });
}

function impact(s: Sheet, c: VContent) {
  const items = cap(c, 6);
  const top = s.title(c.title);
  const cx = 170;
  const cy = top + 220;
  [1, 2, 3].forEach(k => s.circle(cx, cy, 90 + k * 60, { stroke: s.accent(), dashed: true, width: 1, opacity: 60 - k * 12 }));
  s.circle(cx, cy, 90, { fill: s.accent(), stroke: s.accent(), label: c.title, size: 17, color: '#ffffff' });
  items.forEach((it, i) => {
    const y = top + 20 + i * (400 / Math.max(1, items.length));
    s.arrow([cx + 100, cy + (y - cy) * 0.3], [s.W * 0.45, y + 14], s.hue(i));
    s.block(s.W * 0.45 + 16, y, it, { maxW: s.W * 0.55 - 20, size: 18, color: s.hue(i) });
  });
}

function bottleneck(s: Sheet, c: VContent) {
  const items = cap(c, 8);
  const top = s.title(c.title);
  const cx = s.W / 2;
  const h = 360;
  s.line(
    [
      [cx - 380, top],
      [cx - 60, top + h / 2 - 30],
      [cx + 60, top + h / 2 - 30],
      [cx + 380, top],
      [cx + 380, top + h],
      [cx + 60, top + h / 2 + 30],
      [cx - 60, top + h / 2 + 30],
      [cx - 380, top + h],
      [cx - 380, top],
    ],
    { color: s.ink(), width: 2, fill: s.tint(0) },
  );
  s.text(cx, top + h / 2 - 14, c.title, { size: 16, align: 'center', maxW: 110 });
  const half = Math.ceil(items.length / 2);
  items.forEach((it, i) => {
    const left = i < half;
    const k = left ? i : i - half;
    const cnt = left ? half : items.length - half;
    const y = top + 40 + (k * (h - 80)) / Math.max(1, cnt - 1 || 1);
    s.text(left ? cx - 250 : cx + 250, y - 10, it.label, { size: 16, align: 'center', maxW: 200, color: s.hue(i) });
  });
}

function dialogue(s: Sheet, c: VContent) {
  const items = cap(c, 6);
  let y = s.title(c.title);
  const w = s.W * 0.62;
  items.forEach((it, i) => {
    const left = i % 2 === 0;
    const h = s.blockH(it, w - 40, 19) + 30;
    const x = left ? 90 : s.W - 90 - w;
    s.circle(left ? 36 : s.W - 36, y + h / 2, 30, { fill: s.hue(i), stroke: s.hue(i), label: it.icon ?? '💬', size: 22 });
    s.rect(x, y, w, h, { fill: s.tint(i), stroke: s.hue(i) });
    s.poly(left ? [[x, y + h / 2 - 10], [x - 18, y + h / 2], [x, y + h / 2 + 10]] : [[x + w, y + h / 2 - 10], [x + w + 18, y + h / 2], [x + w, y + h / 2 + 10]], s.tint(i), s.hue(i), 1);
    s.block(x + 20, y + 15, it, { maxW: w - 40, size: 19 });
    y += h + 22;
  });
}

function rootCauses(s: Sheet, c: VContent) {
  const items = cap(c, 7);
  const top = s.title(c.title);
  const cx = s.W / 2;
  s.circle(cx, top + 90, 90, { fill: s.tint(1), stroke: s.hue(1), label: c.title, size: 18 });
  s.rect(cx - 22, top + 175, 44, 140, { fill: '#c49a6c', stroke: '#8d6e4f', round: false });
  const ground = top + 315;
  s.line([[0, ground], [s.W, ground]], { color: '#8d6e4f', width: 3 });
  const n = items.length;
  items.forEach((it, i) => {
    const x = (s.W * (i + 0.5)) / n;
    const y = ground + 130 + (i % 2) * 40;
    s.line([[cx, ground], [(cx + x) / 2, ground + 60], [x, y - 10]], { color: '#8d6e4f', width: 3, curved: true });
    s.block(x, y, it, { maxW: s.W / n - 10, align: 'center', size: 16, color: s.hue(i) });
  });
}

function trend(s: Sheet, c: VContent) {
  // The numbers when the text has them, otherwise the ideas in order (a rising line).
  const items = c.values.length >= 2 ? c.values.slice(0, 8) : cap(c, 8);
  const top = s.title(c.title);
  const h = 340;
  const base = top + h + 20;
  s.arrow([40, base], [s.W, base], s.muted());
  s.arrow([40, base], [40, top], s.muted());
  const vals = items.map((it, i) => (typeof it.value === 'number' ? it.value : i + 1));
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const step = (s.W - 120) / Math.max(1, items.length - 1);
  const pts: Pt[] = vals.map((v, i) => [80 + i * step, base - 30 - ((v - lo) / (hi - lo || 1)) * (h - 80)]);
  s.line(pts, { color: s.accent(), width: 4 });
  items.forEach((it, i) => {
    s.circle(pts[i][0], pts[i][1], 10, { fill: s.hue(i), stroke: s.hue(i) });
    s.text(pts[i][0], pts[i][1] - 44, it.label, { size: 15, align: 'center', maxW: step, color: s.hue(i) });
  });
}

function gauge(s: Sheet, c: VContent) {
  const items = cap(c, 5);
  const top = s.title(c.title);
  const cx = s.W / 2;
  const cy = top + 300;
  const R = 260;
  const n = items.length;
  items.forEach((it, i) => {
    const a0 = Math.PI + (Math.PI * i) / n;
    const a1 = Math.PI + (Math.PI * (i + 1)) / n;
    const arc: Pt[] = [];
    for (let k = 0; k <= 12; k++) {
      const a = a0 + ((a1 - a0) * k) / 12;
      arc.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]);
    }
    for (let k = 12; k >= 0; k--) {
      const a = a0 + ((a1 - a0) * k) / 12;
      arc.push([cx + Math.cos(a) * (R - 70), cy + Math.sin(a) * (R - 70)]);
    }
    s.poly(arc, s.hue(i), '#ffffff', 2);
    const am = (a0 + a1) / 2;
    s.text(cx + Math.cos(am) * (R + 70), cy + Math.sin(am) * (R + 50) - 10, it.label, { size: 16, align: 'center', maxW: 170, color: s.hue(i) });
  });
  s.line([[cx, cy], [cx + Math.cos(-Math.PI / 3) * (R - 90), cy + Math.sin(-Math.PI / 3) * (R - 90)]], { color: s.ink(), width: 6 });
  s.circle(cx, cy, 16, { fill: s.ink(), stroke: s.ink() });
}

/* ---- mind maps ---- */

function sideTree(s: Sheet, c: VContent, both: boolean) {
  const branches = c.groups.length >= 2 ? c.groups : c.items.map(i => ({ ...i, children: [] as VItem[] }));
  const top = s.title('', 0) + 10;
  const sides = both ? [branches.filter((_, i) => i % 2 === 0), branches.filter((_, i) => i % 2 === 1)] : [branches, []];
  const leafH = (b: VItem) => Math.max(60, b.children.length * 32 + 20);
  const colH = (bs: VItem[]) => sum(bs.map(leafH)) + 20 * Math.max(0, bs.length - 1);
  const H = Math.max(colH(sides[0]), colH(sides[1]), 200);
  const hubX = both ? s.W / 2 : 140;
  const hubY = top + H / 2;
  s.rect(hubX - 120, hubY - 40, 240, 80, { fill: s.accent(), stroke: s.accent(), label: c.title, size: 20, color: '#ffffff' });
  sides.forEach((bs, side) => {
    let y = top + (H - colH(bs)) / 2;
    const dir = both ? (side === 0 ? 1 : -1) : 1;
    bs.forEach((b, i) => {
      const k = side === 0 ? i * (both ? 2 : 1) : i * 2 + 1;
      const h = leafH(b);
      const by = y + h / 2;
      const bx = hubX + dir * 260;
      const bw = 210;
      s.line([[hubX + dir * 120, hubY], [hubX + dir * 180, by], [bx - (dir > 0 ? 0 : 0), by]], { color: s.hue(k), width: 3, curved: true });
      s.rect(dir > 0 ? bx : bx - bw, by - 24, bw, 48, { fill: s.tint(k), stroke: s.hue(k), label: lab(b), size: 17, color: s.hue(k) });
      b.children.slice(0, 6).forEach((kid, j) => {
        const ky = y + 10 + j * 32 + (h - 20 - b.children.slice(0, 6).length * 32) / 2 + 12;
        const kx = bx + dir * (bw + 40);
        s.line([[dir > 0 ? bx + bw : bx - bw, by], [kx, ky]], { color: s.hue(k), width: 1, curved: true });
        s.text(kx + dir * 8, ky - 10, kid.label, { size: 15, align: dir > 0 ? 'start' : 'end', maxW: 230 });
      });
      y += h + 20;
    });
  });
}

/* ---- data ---- */

const series = (c: VContent) => c.values.slice(0, 10);
const hasValues = (c: VContent) => c.values.length >= 2;

function bars(s: Sheet, c: VContent, horizontal: boolean) {
  const data = series(c);
  const top = s.title(c.title);
  const hi = Math.max(...data.map(d => d.value ?? 0), 1);
  if (!horizontal) {
    const h = 340;
    const base = top + h;
    const w = (s.W - 60) / data.length;
    s.line([[30, base], [s.W, base]], { color: s.muted(), width: 2 });
    data.forEach((d, i) => {
      const bh = ((d.value ?? 0) / hi) * (h - 40);
      const x = 40 + i * w + w * 0.15;
      s.rect(x, base - bh, w * 0.7, bh, { fill: s.hue(i), stroke: s.hue(i), round: false });
      s.text(x + w * 0.35, base - bh - 28, String(d.value), { size: 17, align: 'center' });
      s.text(x + w * 0.35, base + 10, d.label, { size: 15, align: 'center', maxW: w - 6 });
    });
  } else {
    let y = top;
    const labelW = 260;
    data.forEach((d, i) => {
      const bw = ((d.value ?? 0) / hi) * (s.W - labelW - 90);
      s.text(0, y + 8, d.label, { size: 17, maxW: labelW - 16 });
      s.rect(labelW, y, Math.max(4, bw), 38, { fill: s.hue(i), stroke: s.hue(i), round: false });
      s.text(labelW + bw + 10, y + 8, String(d.value), { size: 17 });
      y += 54;
    });
  }
}

function lineChart(s: Sheet, c: VContent, area: boolean) {
  const data = series(c);
  const top = s.title(c.title);
  const h = 320;
  const base = top + h;
  const hi = Math.max(...data.map(d => d.value ?? 0), 1);
  const lo = Math.min(0, ...data.map(d => d.value ?? 0));
  const step = (s.W - 100) / Math.max(1, data.length - 1);
  const pts: Pt[] = data.map((d, i) => [60 + i * step, base - (((d.value ?? 0) - lo) / (hi - lo || 1)) * (h - 40)]);
  s.line([[40, base], [s.W, base]], { color: s.muted(), width: 2 });
  if (area) s.poly([[pts[0][0], base], ...pts, [pts[pts.length - 1][0], base]], s.tint(0), s.accent(), 1);
  s.line(pts, { color: s.accent(), width: 4 });
  data.forEach((d, i) => {
    s.circle(pts[i][0], pts[i][1], 8, { fill: s.accent(), stroke: s.accent() });
    s.text(pts[i][0], pts[i][1] - 34, String(d.value), { size: 15, align: 'center' });
    s.text(pts[i][0], base + 10, d.label, { size: 14, align: 'center', maxW: step });
  });
}

function pie(s: Sheet, c: VContent, donut: boolean) {
  const data = series(c).filter(d => (d.value ?? 0) > 0);
  const top = s.title(c.title);
  const total = sum(data.map(d => d.value ?? 0)) || 1;
  const R = 200;
  const cx = R + 20;
  const cy = top + R;
  let a = -Math.PI / 2;
  data.forEach((d, i) => {
    const da = ((d.value ?? 0) / total) * Math.PI * 2;
    const pts: Pt[] = [[cx, cy]];
    const steps = Math.max(2, Math.ceil(da / 0.15));
    for (let k = 0; k <= steps; k++) pts.push([cx + Math.cos(a + (da * k) / steps) * R, cy + Math.sin(a + (da * k) / steps) * R]);
    s.poly(pts, s.hue(i), '#ffffff', 2);
    a += da;
  });
  if (donut) s.circle(cx, cy, R * 0.55, { fill: '#ffffff', stroke: '#ffffff', label: c.title, size: 18 });
  let y = top + 20;
  data.forEach((d, i) => {
    s.rect(2 * R + 80, y + 4, 22, 22, { fill: s.hue(i), stroke: s.hue(i), round: false });
    y += s.text(2 * R + 114, y, `${d.label} · ${Math.round(((d.value ?? 0) / total) * 100)}%`, { size: 18, maxW: s.W - 2 * R - 130 }) + 14;
  });
}

function waterfall(s: Sheet, c: VContent) {
  const data = series(c);
  const top = s.title(c.title);
  const h = 340;
  const base = top + h;
  let run = 0;
  const steps = data.map(d => {
    const from = run;
    run += d.value ?? 0;
    return { d, from, to: run };
  });
  const hi = Math.max(...steps.map(x => Math.max(x.from, x.to)), 1);
  const lo = Math.min(0, ...steps.map(x => Math.min(x.from, x.to)));
  const Y = (v: number) => base - ((v - lo) / (hi - lo || 1)) * (h - 40);
  const w = (s.W - 60) / data.length;
  s.line([[30, Y(0)], [s.W, Y(0)]], { color: s.muted(), width: 2 });
  steps.forEach(({ d, from, to }, i) => {
    const x = 40 + i * w + w * 0.15;
    const up = to >= from;
    s.rect(x, Math.min(Y(from), Y(to)), w * 0.7, Math.max(3, Math.abs(Y(from) - Y(to))), { fill: up ? '#40c057' : '#fa5252', stroke: up ? '#2f9e44' : '#e03131', round: false });
    s.text(x + w * 0.35, Math.min(Y(from), Y(to)) - 26, String(d.value), { size: 15, align: 'center' });
    s.text(x + w * 0.35, base + 10, d.label, { size: 14, align: 'center', maxW: w - 6 });
  });
}

/* ------------------------------ registry -------------------------------- */

export const GALLERY: GalleryKind[] = [
  // Mind maps
  { id: 'mind-both', label: 'Two-sided mind map', categories: ['mindmap', 'brainstorming'], width: 1400, fits: atLeast(3), draw: (s, c) => sideTree(s, c, true) },
  { id: 'mind-right', label: 'One-sided mind map', categories: ['mindmap', 'hierarchy'], width: 1100, fits: atLeast(2), draw: (s, c) => sideTree(s, c, false) },
  // Process & timelines
  { id: 'stairs', label: 'Stairs', categories: ['process', 'metaphors'], width: 1200, fits: atLeast(3), draw: stairs },
  { id: 'snake', label: 'Sequence', categories: ['process', 'timelines', 'cause'], width: 1100, fits: atLeast(3), draw: snake },
  { id: 'journey', label: 'Journey', categories: ['process', 'business', 'metaphors'], width: 1300, fits: atLeast(3), draw: journey },
  { id: 'timeline-h', label: 'Milestones', categories: ['timelines'], width: 1300, fits: atLeast(3), draw: timelineH },
  { id: 'timeline-v', label: 'Vertical timeline', categories: ['timelines', 'narrative'], width: 1000, fits: atLeast(3), draw: timelineV },
  { id: 'gantt', label: 'Gantt', categories: ['process', 'timelines', 'business'], width: 1200, fits: atLeast(2), draw: gantt },
  { id: 'race', label: 'Race to the finish', categories: ['metaphors', 'process'], width: 1300, fits: atLeast(3), draw: race },
  // Hierarchy & parts
  { id: 'pyramid', label: 'Pyramid', categories: ['hierarchy', 'business'], width: 1200, fits: atLeast(3), draw: (s, c) => pyramid(s, c) },
  { id: 'funnel', label: 'Funnel', categories: ['business', 'data', 'process'], width: 1200, fits: atLeast(3), draw: (s, c) => pyramid(s, c, true) },
  { id: 'bullseye', label: 'Bullseye', categories: ['hierarchy', 'business'], width: 1100, fits: atLeast(2), draw: bullseye },
  { id: 'iceberg', label: 'Iceberg', categories: ['hierarchy', 'parts', 'metaphors'], width: 1100, fits: atLeast(3), draw: iceberg },
  { id: 'list', label: 'Numbered list', categories: ['parts', 'brainstorming'], width: 1000, fits: atLeast(2), draw: listRows },
  { id: 'diverge', label: 'Diverge', categories: ['parts', 'cause'], width: 1200, fits: atLeast(2), draw: (s, c) => spread(s, c, false) },
  { id: 'converge', label: 'Converge', categories: ['parts', 'cause'], width: 1200, fits: atLeast(2), draw: (s, c) => spread(s, c, true) },
  { id: 'key-ideas', label: 'Key ideas', categories: ['brainstorming', 'parts'], width: 1100, fits: atLeast(3), draw: keyIdeas },
  { id: 'pillars', label: 'Pillars', categories: ['metaphors', 'parts', 'business'], width: 1200, fits: atLeast(3), draw: pillars },
  // Comparison
  { id: 'versus', label: 'Versus', categories: ['comparison'], width: 1200, fits: atLeast(2), draw: (s, c) => twoSides(s, c, 'versus') },
  { id: 'pros-cons', label: 'Pros and cons', categories: ['comparison', 'business'], width: 1200, fits: atLeast(2), draw: (s, c) => twoSides(s, c, 'pros') },
  { id: 'balance', label: 'Balance', categories: ['comparison', 'metaphors'], width: 1200, fits: atLeast(2), draw: balance },
  { id: 'quadrant', label: 'Quadrant', categories: ['comparison', 'business', 'hierarchy'], width: 1100, fits: atLeast(4), draw: quadrant },
  { id: 'venn', label: 'Venn', categories: ['comparison', 'business'], width: 1100, fits: atLeast(2), draw: venn },
  { id: 'podium', label: 'Podium', categories: ['comparison', 'metaphors'], width: 1100, fits: atLeast(3), draw: podium },
  { id: 'spectrum', label: 'Spectrum', categories: ['comparison', 'business', 'metaphors'], width: 1300, fits: atLeast(3), draw: spectrum },
  { id: 'table', label: 'Table', categories: ['comparison', 'brainstorming', 'hierarchy', 'data'], width: 1200, fits: atLeast(2), draw: tableKind },
  { id: 'relationship', label: 'Relationship', categories: ['comparison', 'cause'], width: 1300, fits: atLeast(3), draw: relationship },
  { id: 'decision', label: 'Decision', categories: ['comparison', 'brainstorming', 'narrative'], width: 1200, fits: atLeast(2), draw: decision },
  // Problems & solutions, metaphors
  { id: 'problem-solution', label: 'Problem to solution', categories: ['problems'], width: 1300, fits: atLeast(2), draw: (s, c) => problemSolution(s, c) },
  { id: 'transformation', label: 'Transformation', categories: ['problems', 'metaphors'], width: 1000, fits: atLeast(2), draw: (s, c) => problemSolution(s, c, true) },
  { id: 'bridge', label: 'Bridge', categories: ['problems', 'metaphors'], width: 1300, fits: atLeast(3), draw: bridge },
  { id: 'mountain', label: 'Challenges', categories: ['problems', 'metaphors'], width: 1200, fits: atLeast(2), draw: mountain },
  { id: 'lens', label: 'Lens', categories: ['metaphors'], width: 1200, fits: atLeast(2), draw: (s, c) => lens(s, c) },
  { id: 'prism', label: 'Prism', categories: ['metaphors', 'parts'], width: 1200, fits: atLeast(2), draw: (s, c) => lens(s, c, true) },
  { id: 'vision', label: 'Vision', categories: ['metaphors'], width: 1200, fits: atLeast(2), draw: vision },
  { id: 'impact', label: 'Impact', categories: ['metaphors', 'cause'], width: 1200, fits: atLeast(2), draw: impact },
  { id: 'bottleneck', label: 'Bottleneck', categories: ['metaphors', 'problems'], width: 1200, fits: atLeast(2), draw: bottleneck },
  { id: 'dialogue', label: 'Dialogue', categories: ['narrative', 'metaphors'], width: 1100, fits: atLeast(2), draw: dialogue },
  { id: 'root-causes', label: 'Root causes', categories: ['cause', 'problems'], width: 1200, fits: atLeast(2), draw: rootCauses },
  { id: 'trend', label: 'Trend', categories: ['metaphors', 'data'], width: 1200, fits: atLeast(3), draw: trend },
  { id: 'gauge', label: 'Performance', categories: ['metaphors', 'data'], width: 1000, fits: atLeast(2), draw: gauge },
  // Data (only when the text gives numbers)
  { id: 'bar', label: 'Bar chart', categories: ['data'], width: 1100, fits: hasValues, draw: (s, c) => bars(s, c, false) },
  { id: 'hbar', label: 'Horizontal bars', categories: ['data'], width: 1100, fits: hasValues, draw: (s, c) => bars(s, c, true) },
  { id: 'line', label: 'Line chart', categories: ['data', 'timelines'], width: 1100, fits: hasValues, draw: (s, c) => lineChart(s, c, false) },
  { id: 'area', label: 'Area chart', categories: ['data'], width: 1100, fits: hasValues, draw: (s, c) => lineChart(s, c, true) },
  { id: 'pie', label: 'Pie chart', categories: ['data', 'parts'], width: 1000, fits: hasValues, draw: (s, c) => pie(s, c, false) },
  { id: 'donut', label: 'Donut chart', categories: ['data', 'parts'], width: 1000, fits: hasValues, draw: (s, c) => pie(s, c, true) },
  { id: 'waterfall', label: 'Waterfall', categories: ['data'], width: 1100, fits: hasValues, draw: waterfall },
];

/** Draw one gallery kind in a style. */
export function drawGallery(kind: GalleryKind, content: VContent, st: VisualStyle, rtl: boolean): El[] {
  const sheet = new Sheet(st, kind.width, rtl);
  kind.draw(sheet, content);
  return sheet.elements();
}
