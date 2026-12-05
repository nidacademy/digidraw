/**
 * Diagram Design: the shared look of the Diagram Design boards, adapted from the
 * design system of the MIT-licensed diagram-design skill (github.com/cathrynlavery/diagram-design,
 * credited in THIRD_PARTY_NOTICES.md): light-grey paper, dark ink hairlines, ONE
 * burnt-orange accent for the element that matters, a serif title (Instrument
 * Serif), sans names (Geist), small uppercase mono tags and details (Geist Mono)
 * and a legend strip at the bottom. The look is theirs; every board, label and
 * example drawn with it is DigiDraw's own.
 */
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import { Board, X0, Y0, nid } from '@/lib/frameworkTemplates';

/* --------------------------------- tokens -------------------------------- */

export const PAPER = '#f5f5f5';
export const PAPER_2 = '#ebebeb';
export const PAPER_3 = '#dedede';
export const INK = '#2d3142';
export const MUTED = '#4f5d75';
export const SOFT = '#5a6580';
export const RULE = '#bfc0c0';
export const HAIR = '#d4d4d4';
export const ACCENT = '#bf4520';
export const ACCENT_TINT = '#f6e6e0';
export const LINK = '#2e5aa8';
export const WHITE = '#ffffff';
/** Greys for data series that are not the focus, darkest first. */
export const GREYS = ['#4f5d75', '#7d869a', '#a3aab8', '#c4c8d1', '#dcdee3'];

/** Board font ids (lib/boardFonts.tsx): never renumber. Styles are 300 + slot × 4 + 1 bold / 2 italic. */
export const SERIF = 217;
export const SERIF_ITALIC = 300 + 13 * 4 + 2;
export const SANS = 218;
export const SANS_BOLD = 300 + 14 * 4 + 1;
export const MONO = 219;
export const MONO_BOLD = 300 + 15 * 4 + 1;

export { X0, Y0 };
/** Where content starts below the title block. */
export const TOP = Y0 + 160;

/* --------------------------------- drawing -------------------------------- */

export type Swatch = 'box' | 'focal' | 'store' | 'arrow' | 'focalArrow' | 'link' | 'dashed' | 'dot' | 'focalDot' | 'dashedBox';

export interface NodeOpts {
  tag?: string;
  sub?: string;
  focal?: boolean;
  /** Grey fill, for stores and secondary parts. */
  grey?: boolean;
  /** Dark fill with white text (a hub or a header). */
  dark?: boolean;
  dashed?: boolean;
  shape?: 'rect' | 'pill' | 'diamond';
  /** Name size (15 by default). */
  size?: number;
  opacity?: number;
}

export interface LinkOpts {
  label?: string;
  focal?: boolean;
  /** Blue: a request that crosses a boundary (HTTP, API). */
  blue?: boolean;
  dashed?: boolean;
  /** Arrowhead at the start too. */
  both?: boolean;
  /** No arrowhead (a plain connector). */
  plain?: boolean;
}

type Align = 'left' | 'center' | 'right';

export class Ed {
  bd = new Board(SANS, 0);
  /** Isometric origin (screen position of plan point 0,0,0). */
  ox = X0 + 500;
  oy = TOP + 120;

  /** Eyebrow, serif title and a one-line subtitle. */
  head(eyebrow: string, title: string, subtitle: string) {
    this.bd.text(X0, Y0, eyebrow.toUpperCase(), { font: MONO, size: 12, color: ACCENT });
    this.bd.text(X0, Y0 + 26, title, { font: SERIF, size: 52, color: INK });
    if (subtitle) this.bd.text(X0, Y0 + 100, subtitle, { size: 16, color: MUTED });
  }

  /** A named box with an optional mono tag (top left) and mono detail line, grouped. Returns the shape id. */
  node(x: number, y: number, w: number, h: number, name: string, o: NodeOpts = {}) {
    const g = [nid()];
    const fill = o.focal ? ACCENT_TINT : o.dark ? INK : o.grey ? PAPER_2 : WHITE;
    const stroke = o.focal ? ACCENT : INK;
    const box = { fill, stroke, strokeWidth: 1, dashed: o.dashed, groupIds: g, opacity: o.opacity };
    const id =
      o.shape === 'diamond'
        ? this.bd.diamond(x, y, w, h, box)
        : o.shape === 'pill'
          ? this.bd.ellipse(x, y, w, h, box)
          : this.bd.rect(x, y, w, h, box);
    const op = o.opacity;
    if (o.tag && o.shape !== 'diamond')
      this.bd.text(x + 10, y + 8, o.tag.toUpperCase(), { font: MONO, size: 10, color: o.focal ? ACCENT : o.dark ? '#c4c8d1' : SOFT, groupIds: g, opacity: op });
    const shift = o.tag && o.shape !== 'diamond' ? 6 : 0;
    const lines = name.split('\n').length;
    const size = o.size ?? 15;
    const cy = y + h / 2 + shift - (o.sub ? 17 : 9) - (lines - 1) * 9;
    this.bd.text(x + w / 2, cy, name, { font: SANS_BOLD, size, color: o.dark ? WHITE : INK, align: 'center', groupIds: g, opacity: op });
    if (o.sub)
      this.bd.text(x + w / 2, cy + 20 + (lines - 1) * 18, o.sub, {
        font: MONO,
        size: 11,
        color: o.focal ? ACCENT : o.dark ? '#c4c8d1' : SOFT,
        align: 'center',
        groupIds: g,
        opacity: op,
      });
    return id;
  }

  /** An arrow bound to two boxes, labelled in small uppercase mono. */
  link(from: string, to: string, o: LinkOpts = {}) {
    const color = o.focal ? ACCENT : o.blue ? LINK : MUTED;
    this.bd.arrow(from, to, {
      color,
      width: o.focal ? 2 : 1,
      head: o.plain ? null : 'triangle',
      startHead: o.both ? 'triangle' : null,
      dashed: o.dashed,
      label: o.label?.toUpperCase(),
      labelSize: 10,
      labelFont: MONO,
      labelColor: o.focal ? ACCENT : o.blue ? LINK : SOFT,
    });
  }

  /** A free arrow (sequence messages, axes). */
  pointer(x: number, y: number, dx: number, dy: number, o: LinkOpts = {}) {
    const color = o.focal ? ACCENT : o.blue ? LINK : MUTED;
    this.bd.pointer(x, y, dx, dy, {
      color,
      width: o.focal ? 2 : 1,
      head: o.plain ? null : 'triangle',
      startHead: o.both ? 'triangle' : null,
      dashed: o.dashed,
      label: o.label?.toUpperCase(),
      labelSize: 10,
      labelFont: MONO,
      labelColor: o.focal ? ACCENT : o.blue ? LINK : SOFT,
    });
  }

  /** An elbow connector through absolute points, with an arrowhead at the end. */
  route(pts: [number, number][], o: LinkOpts = {}) {
    const [x0, y0] = pts[0];
    const color = o.focal ? ACCENT : o.blue ? LINK : MUTED;
    const rel = pts.map(([x, y]) => [x - x0, y - y0] as [number, number]);
    // All segments but the last are plain lines; the last one carries the head.
    if (rel.length > 2) this.bd.line(x0, y0, rel.slice(0, -1), { color, width: o.focal ? 2 : 1, dashed: o.dashed });
    const [ax, ay] = pts[pts.length - 2];
    const [bx, by] = pts[pts.length - 1];
    this.bd.pointer(ax, ay, bx - ax, by - ay, { color, width: o.focal ? 2 : 1, head: o.plain ? null : 'triangle', dashed: o.dashed });
    if (o.label) {
      const [mx, my] = pts[Math.floor((pts.length - 1) / 2)];
      const [nx, ny] = pts[Math.floor((pts.length - 1) / 2) + 1];
      this.mono((mx + nx) / 2 + 6, (my + ny) / 2 - 16, o.label, o.focal ? ACCENT : o.blue ? LINK : SOFT, 'left', 10);
    }
  }

  /** A grey container behind a group of nodes, labelled in mono. Draw it before the nodes. */
  container(x: number, y: number, w: number, h: number, label: string, o: { dashed?: boolean; fill?: string; focal?: boolean } = {}) {
    this.bd.rect(x, y, w, h, { fill: o.fill ?? PAPER_2, stroke: o.focal ? ACCENT : HAIR, strokeWidth: 1, dashed: o.dashed });
    if (label) this.bd.text(x + 14, y + 10, label.toUpperCase(), { font: MONO, size: 10, color: o.focal ? ACCENT : SOFT });
  }

  mono(x: number, y: number, text: string, color = SOFT, align: Align = 'left', size = 11, opacity?: number) {
    this.bd.text(x, y, text.toUpperCase(), { font: MONO, size, color, align, opacity });
  }

  /** Mono text as written (code, ids, numbers), not uppercased. */
  code(x: number, y: number, text: string, o: { size?: number; color?: string; align?: Align; bold?: boolean; opacity?: number } = {}) {
    this.bd.text(x, y, text, { font: o.bold ? MONO_BOLD : MONO, size: o.size ?? 12, color: o.color ?? INK, align: o.align, opacity: o.opacity });
  }

  sans(x: number, y: number, text: string, o: { size?: number; color?: string; bold?: boolean; align?: Align; opacity?: number } = {}) {
    this.bd.text(x, y, text, { font: o.bold ? SANS_BOLD : SANS, size: o.size ?? 14, color: o.color ?? INK, align: o.align, opacity: o.opacity });
  }

  serif(x: number, y: number, text: string, o: { size?: number; color?: string; align?: Align; italic?: boolean } = {}) {
    this.bd.text(x, y, text, { font: o.italic ? SERIF_ITALIC : SERIF, size: o.size ?? 28, color: o.color ?? INK, align: o.align });
  }

  /** An editorial aside in italic serif. */
  callout(x: number, y: number, text: string, align: Align = 'left') {
    this.bd.text(x, y, text, { font: SERIF_ITALIC, size: 20, color: MUTED, align });
  }

  hair(x: number, y: number, dx: number, dy: number, color = RULE, dashed = false, width = 1) {
    this.bd.line(x, y, [[0, 0], [dx, dy]], { color, width, dashed });
  }

  dot(cx: number, cy: number, focal = false, r = 7, o: { fill?: string; stroke?: string; opacity?: number } = {}) {
    return this.bd.ellipse(cx - r, cy - r, r * 2, r * 2, {
      fill: o.fill ?? (focal ? ACCENT : INK),
      stroke: o.stroke ?? (focal ? ACCENT : INK),
      opacity: o.opacity,
    });
  }

  /** A plain rectangle (cells, bars, bands). */
  rect(x: number, y: number, w: number, h: number, o: { fill?: string; stroke?: string; dashed?: boolean; opacity?: number; square?: boolean; width?: number } = {}) {
    return this.bd.rect(x, y, w, h, {
      fill: o.fill ?? WHITE,
      stroke: o.stroke ?? INK,
      strokeWidth: o.width ?? 1,
      dashed: o.dashed,
      opacity: o.opacity,
      square: o.square ?? true,
    });
  }

  circle(cx: number, cy: number, r: number, o: { fill?: string; stroke?: string; dashed?: boolean; opacity?: number; width?: number } = {}) {
    return this.bd.ellipse(cx - r, cy - r, r * 2, r * 2, {
      fill: o.fill ?? 'transparent',
      stroke: o.stroke ?? INK,
      strokeWidth: o.width ?? 1,
      dashed: o.dashed,
      opacity: o.opacity,
    });
  }

  /** A table cell: a box with centred (or left) text, optional mono sub line. */
  cell(
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    o: { fill?: string; stroke?: string; color?: string; bold?: boolean; mono?: boolean; align?: Align; sub?: string; size?: number; dashed?: boolean } = {},
  ) {
    this.rect(x, y, w, h, { fill: o.fill ?? WHITE, stroke: o.stroke ?? HAIR, dashed: o.dashed });
    const size = o.size ?? (o.mono ? 11 : 13);
    const lines = text.split('\n').length;
    const ty = y + h / 2 - (o.sub ? 16 : 8) - (lines - 1) * 8;
    const tx = o.align === 'left' ? x + 12 : x + w / 2;
    const align = o.align === 'left' ? 'left' : 'center';
    if (o.mono) this.code(tx, ty, text, { size, color: o.color ?? INK, align, bold: o.bold });
    else this.sans(tx, ty, text, { size, color: o.color ?? INK, bold: o.bold, align });
    if (o.sub) this.code(tx, ty + 20 + (lines - 1) * 16, o.sub, { size: 10, color: o.color === WHITE ? '#c4c8d1' : SOFT, align });
  }

  /** A filled or open path through absolute points (closed when `fill` is given). */
  path(pts: [number, number][], o: { color?: string; width?: number; dashed?: boolean; curved?: boolean; fill?: string; opacity?: number } = {}) {
    const [x0, y0] = pts[0];
    const all = o.fill ? [...pts, pts[0]] : pts;
    this.bd.line(
      x0,
      y0,
      all.map(([x, y]) => [x - x0, y - y0] as [number, number]),
      { color: o.color ?? INK, width: o.width ?? 1, dashed: o.dashed, curved: o.curved, fill: o.fill, opacity: o.opacity },
    );
  }

  /** A closed filled polygon from absolute points. */
  poly(pts: [number, number][], fill: string, stroke: string, opacity?: number) {
    this.path(pts, { fill, color: stroke, opacity });
  }

  /**
   * Chart axes: hairline gridlines at the given fractions with mono labels, plus
   * axis titles. Returns `at(fx, fy)`, the page point of a fraction of the plot.
   */
  axes(
    x: number,
    y: number,
    w: number,
    h: number,
    o: { x?: [string, number][]; y?: [string, number][]; xTitle?: string; yTitle?: string; grid?: boolean; frame?: boolean } = {},
  ) {
    for (const [label, f] of o.y ?? []) {
      const gy = y + h - f * h;
      if (o.grid !== false) this.hair(x, gy, w, 0, HAIR);
      this.code(x - 10, gy - 7, label, { size: 10, color: SOFT, align: 'right' });
    }
    for (const [label, f] of o.x ?? []) {
      const gx = x + f * w;
      if (o.grid) this.hair(gx, y, 0, h, HAIR);
      this.code(gx, y + h + 10, label, { size: 10, color: SOFT, align: 'center' });
    }
    this.hair(x, y + h, w, 0, MUTED);
    if (o.frame) this.hair(x, y, 0, h, MUTED);
    if (o.xTitle) this.mono(x + w / 2, y + h + 34, o.xTitle, SOFT, 'center', 10);
    if (o.yTitle) this.mono(x - 10, y - 26, o.yTitle, SOFT, 'left', 10);
    return (fx: number, fy: number): [number, number] => [x + fx * w, y + h - fy * h];
  }

  /* ---------------------------- isometric (3D) ---------------------------- */

  /** Screen point of a plan point (px right-back, py left-back, pz up). */
  iso(px: number, py: number, pz = 0): [number, number] {
    const c = 0.866;
    return [this.ox + (px - py) * c, this.oy + (px + py) * 0.5 - pz];
  }

  /**
   * A box standing on the plan: top, left and right faces. `focal` tints it in the
   * accent; `top` sets the top colour (e.g. a dark screen). Returns the screen point
   * of the top face's centre, for labels.
   */
  isoBox(px: number, py: number, w: number, d: number, h: number, o: { focal?: boolean; top?: string; side?: string; stroke?: string; opacity?: number; z?: number } = {}) {
    const z0 = o.z ?? 0;
    const z1 = z0 + h;
    const stroke = o.stroke ?? (o.focal ? ACCENT : INK);
    const top = o.top ?? (o.focal ? ACCENT_TINT : WHITE);
    const side = o.side ?? (o.focal ? '#ecc9bb' : PAPER_2);
    const sideR = o.focal ? '#e2b6a5' : PAPER_3;
    const P = (a: number, b: number, c: number) => this.iso(a, b, c);
    // The two faces toward the viewer: y = py + d (lower left) and x = px + w (lower right).
    if (h > 0) {
      this.poly([P(px, py + d, z0), P(px + w, py + d, z0), P(px + w, py + d, z1), P(px, py + d, z1)], side, stroke, o.opacity);
      this.poly([P(px + w, py, z0), P(px + w, py + d, z0), P(px + w, py + d, z1), P(px + w, py, z1)], sideR, stroke, o.opacity);
    }
    this.poly([P(px, py, z1), P(px + w, py, z1), P(px + w, py + d, z1), P(px, py + d, z1)], top, stroke, o.opacity);
    return P(px + w / 2, py + d / 2, z1);
  }

  /** A label with a leader line from a screen point to the right. */
  leader(from: [number, number], x: number, name: string, sub = '', focal = false) {
    const [fx, fy] = from;
    this.hair(fx, fy, x - fx - 8, 0, focal ? ACCENT : RULE);
    this.sans(x, fy - 12, name, { bold: true, size: 14, color: INK });
    if (sub) this.code(x, fy + 8, sub, { size: 10, color: focal ? ACCENT : SOFT });
  }

  /* -------------------------------- legend -------------------------------- */

  /** The legend strip: a hairline, "LEGEND" and one swatch per entry. */
  legend(y: number, width: number, items: [Swatch, string][]) {
    this.hair(X0, y, width, 0);
    this.mono(X0, y + 16, 'Legend', SOFT, 'left', 10);
    let x = X0;
    const sy = y + 46;
    for (const [kind, label] of items) {
      if (kind === 'box' || kind === 'focal' || kind === 'store' || kind === 'dashedBox') {
        this.bd.rect(x, sy - 8, 26, 16, {
          fill: kind === 'focal' ? ACCENT_TINT : kind === 'store' ? PAPER_2 : WHITE,
          stroke: kind === 'focal' ? ACCENT : INK,
          strokeWidth: 1,
          dashed: kind === 'dashedBox',
        });
      } else if (kind === 'dot' || kind === 'focalDot') {
        this.dot(x + 8, sy, kind === 'focalDot', 6);
      } else {
        this.bd.pointer(x, sy, 28, 0, {
          color: kind === 'focalArrow' ? ACCENT : kind === 'link' ? LINK : MUTED,
          width: kind === 'focalArrow' ? 2 : 1,
          dashed: kind === 'dashed',
          head: 'triangle',
        });
      }
      const lx = x + (kind === 'dot' || kind === 'focalDot' ? 22 : 38);
      this.sans(lx, sy - 8, label, { size: 12, color: MUTED });
      x = lx + label.length * 6.6 + 34;
    }
  }

  done(name: string): ExcalidrawElement[] {
    this.bd.underlay(PAPER, 44);
    return this.bd.build(name);
  }
}

/** Breaks a sentence into lines of about `max` characters. */
export function wrap(text: string, max: number) {
  const out: string[] = [];
  let cur = '';
  for (const w of text.split(' ')) {
    if (cur && (cur + ' ' + w).length > max) {
      out.push(cur);
      cur = w;
    } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) out.push(cur);
  return out.join('\n');
}

/**
 * A step-by-step set: one finished board per step (each built by `step(k)`, k from
 * 1, named "k · …" by the builder), laid out three per row and tagged as one
 * walkthrough deck, so Present plays them in order and the slide show swaps them
 * in place.
 */
export function steps(count: number, step: (k: number) => ExcalidrawElement[]): ExcalidrawElement[] {
  const deck = `dd-${nid()}`;
  const out: ExcalidrawElement[] = [];
  let w = 0;
  let h = 0;
  const boards = Array.from({ length: count }, (_, i) => step(i + 1));
  for (const b of boards) {
    const f = b.find(e => e.type === 'frame');
    if (f) {
      w = Math.max(w, f.width);
      h = Math.max(h, f.height);
    }
  }
  const gx = Math.max(400, w * 0.5);
  const gy = Math.max(300, h * 0.5);
  boards.forEach((b, i) => {
    const dx = (i % 3) * (w + gx);
    const dy = Math.floor(i / 3) * (h + gy);
    for (const e of b) {
      const moved = { ...e, x: e.x + dx, y: e.y + dy } as ExcalidrawElement;
      out.push(e.type === 'frame' ? ({ ...moved, customData: { ...(e.customData ?? {}), skairoDeck: deck } } as ExcalidrawElement) : moved);
    }
  });
  return out;
}
