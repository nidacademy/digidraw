/**
 * Draws a Composition (lib/composition.ts) with a visual template
 * (lib/visualTemplates.ts) as native, editable Excalidraw elements.
 *
 *  1. Every node is measured with the template's font and sized to its text.
 *  2. Each section is laid out with its own layout (lib/diagramLayouts.ts).
 *  3. Sections are placed on the template's canvas format: a board, a tall
 *     page or a row of slide frames.
 *  4. Everything is converted in ONE batch, so arrows bind to their shapes
 *     (Excalidraw only binds to elements converted in the same call).
 *
 * Browser only: text is measured with the canvas.
 */
import { convertToExcalidrawElements, FONT_FAMILY, ROUNDNESS } from '@excalidraw/excalidraw';
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { CompNode, CompSection, Composition, LayoutId } from '@/lib/composition';
import { layoutSection, type Pt } from '@/lib/diagramLayouts';
import {
  resolveStyle,
  type Component,
  type FontKey,
  type ShapeKind,
  type VisualStyle,
  type VisualTemplate,
} from '@/lib/visualTemplates';

type El = ExcalidrawElement;
type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type Align = 'left' | 'right' | 'center';

const FONT_IDS: Record<FontKey, number> = {
  nunito: FONT_FAMILY.Nunito,
  excalifont: FONT_FAMILY.Excalifont,
  sans: FONT_FAMILY['Liberation Sans'],
  comic: FONT_FAMILY['Comic Shanns'],
  // DigiDraw's board fonts (lib/boardFonts.tsx), added to FONT_FAMILY by name.
  geist: (FONT_FAMILY as Record<string, number>)['Geist'] ?? 218,
  serif: (FONT_FAMILY as Record<string, number>)['Instrument Serif'] ?? 217,
  mono: (FONT_FAMILY as Record<string, number>)['Geist Mono'] ?? 219,
};
const FONT_NAMES: Record<FontKey, string> = {
  nunito: 'Nunito',
  excalifont: 'Excalifont',
  sans: 'Liberation Sans',
  comic: 'Comic Shanns',
  geist: 'Geist',
  serif: 'Instrument Serif',
  mono: 'Geist Mono',
};

/**
 * Load the template's font before measuring, so boxes fit the real glyphs.
 * Excalidraw registers its font faces when the editor loads; this only waits for them.
 */
export async function loadTemplateFonts(t: VisualTemplate, sample = 'Aa ب'): Promise<void> {
  try {
    const s = resolveStyle(t);
    const names = [...new Set([s.font, s.display ?? s.font].map(k => FONT_NAMES[k]))];
    await Promise.race([
      Promise.all(names.map(name => document.fonts.load(`20px "${name}"`, sample))),
      new Promise(r => setTimeout(r, 2500)),
    ]);
  } catch {
    /* measuring with the fallback font is still close */
  }
}

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

let seq = 0;
const rid = () => `ai-${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

type ShapeItem = {
  k: 'shape';
  id: string;
  shape: ShapeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  stroke: string;
  dashed?: boolean;
  label?: { text: string; size: number; color: string };
  group?: string;
  /** Node id of a `visual` placeholder: stored as customData so a picture can be put in later. */
  visual?: string;
};
type TextItem = {
  k: 'text';
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  size: number;
  color: string;
  align: Align;
  group?: string;
  custom?: Record<string, unknown>;
};
type ArrowItem = {
  k: 'arrow';
  id: string;
  /** Node ids: the arrow binds to their shapes. */
  from?: string;
  to?: string;
  /** Fixed end points; otherwise computed from the shapes. */
  a?: Pt;
  b?: Pt;
  label?: string;
  dashed?: boolean;
  head: boolean;
  /** Offset sideways (two-way links). */
  shift?: number;
  /** Bind to any element (section box, heading) instead of a node. */
  startId?: string;
  endId?: string;
};
type LineItem = { k: 'line'; id: string; a: Pt; b: Pt; color: string; width: number; arrow?: boolean };
type DotItem = { k: 'dot'; id: string; c: Pt; r: number; color: string };
type BoxItem = { k: 'box'; id: string; x: number; y: number; w: number; h: number; fill: string; stroke: string; dashed: boolean; width?: number };
type Item = ShapeItem | TextItem | ArrowItem | LineItem | DotItem | BoxItem;

interface Block {
  items: Item[];
  w: number;
  h: number;
  /** Element to attach section-level arrows to (container box or heading). */
  anchor?: string;
}

function translate(items: Item[], dx: number, dy: number) {
  const mv = (p?: Pt) => p && ((p.x += dx), (p.y += dy));
  for (const it of items) {
    if (it.k === 'shape' || it.k === 'text' || it.k === 'box') {
      it.x += dx;
      it.y += dy;
    } else if (it.k === 'arrow') {
      mv(it.a);
      mv(it.b);
    } else if (it.k === 'line') {
      mv(it.a);
      mv(it.b);
    } else mv(it.c);
  }
}

function bounds(items: Item[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const add = (x: number, y: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  for (const it of items) {
    if (it.k === 'shape' || it.k === 'text' || it.k === 'box') {
      add(it.x, it.y);
      add(it.x + it.w, it.y + it.h);
    } else if (it.k === 'line') {
      add(it.a.x, it.a.y);
      add(it.b.x, it.b.y);
    } else if (it.k === 'dot') {
      add(it.c.x - it.r, it.c.y - it.r);
      add(it.c.x + it.r, it.c.y + it.r);
    }
  }
  return minX === Infinity ? { x: 0, y: 0, w: 0, h: 0 } : { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/** Move items so their bounds start at (0, 0) and wrap them in a block. */
function toBlock(items: Item[], anchor?: string): Block {
  const b = bounds(items);
  translate(items, -b.x, -b.y);
  return { items, w: b.w, h: b.h, anchor };
}

const luminance = (hex: string) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 1;
  const n = parseInt(m[1], 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};

/** Ink, greys and slates: no hue to borrow for a label. */
const isGrey = (hex: string) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return true;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return Math.max(...ch) - Math.min(...ch) < 40;
};

/* ------------------------------------------------------------------ */
/* Composer                                                            */
/* ------------------------------------------------------------------ */

interface NodeVisual {
  node: CompNode;
  comp: Component;
  fill: string;
  stroke: string;
  /** Footprint used by the layout (shape + caption). */
  w: number;
  h: number;
  /** Label inside the shape (Excalidraw bound text) or drawn as separate texts (cards with a detail). */
  card: boolean;
  label: string;
  labelSize: number;
  labelColor: string;
  detail?: string;
  /** Diamonds and ellipses show the detail as a caption under the shape. */
  caption?: string;
  shapeH: number;
}

class Composer {
  private s: VisualStyle;
  private font: number;
  private fontName: string;
  private displayKey: FontKey;
  private ctx: CanvasRenderingContext2D | null;
  /** Node id -> its shape item (positions update as blocks move). */
  private shapes = new Map<string, ShapeItem>();
  /** Node id -> caption under an ellipse or diamond (arrows going down start below it). */
  private captions = new Map<string, TextItem>();
  private frames: { id: string; name: string; x: number; y: number; w: number; h: number; items: Item[] }[] = [];

  constructor(
    private c: Composition,
    private t: VisualTemplate,
    private rtl: boolean,
  ) {
    this.s = resolveStyle(t);
    this.font = FONT_IDS[this.s.font];
    this.fontName = FONT_NAMES[this.s.font];
    this.displayKey = this.s.display ?? this.s.font;
    this.ctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
  }

  private get start(): Align {
    return this.rtl ? 'right' : 'left';
  }

  /* ----------------------------- Text ------------------------------ */

  /** Title and headings use the display font; everything else the body font. */
  private isDisplay(size: number) {
    return this.displayKey !== this.s.font && size >= this.s.sizes.heading * 0.9;
  }
  private fontId(size: number) {
    return this.isDisplay(size) ? FONT_IDS[this.displayKey] : this.font;
  }

  private lineWidth(line: string, size: number) {
    if (!this.ctx) return line.length * size * 0.55;
    this.ctx.font = `${size}px ${this.isDisplay(size) ? FONT_NAMES[this.displayKey] : this.fontName}, Xiaolai, Segoe UI Emoji`;
    return this.ctx.measureText(line).width;
  }

  /** Greedy word wrap with real glyph widths. */
  private wrap(text: string, size: number, maxW: number): string {
    return text
      .split('\n')
      .map(par => {
        const out: string[] = [];
        let cur = '';
        for (const word of par.split(/\s+/).filter(Boolean)) {
          const next = cur ? `${cur} ${word}` : word;
          if (cur && this.lineWidth(next, size) > maxW) {
            out.push(cur);
            cur = word;
          } else cur = next;
        }
        if (cur) out.push(cur);
        return out.join('\n');
      })
      .join('\n');
  }

  /** Width and height Excalidraw gives this text. */
  private measure(text: string, size: number) {
    const [el] = convertToExcalidrawElements(
      [{ type: 'text', x: 0, y: 0, text, fontSize: size, fontFamily: this.fontId(size) } as ExcalidrawElementSkeleton],
      { regenerateIds: false },
    );
    return { w: el.width, h: el.height };
  }

  /** A text item whose `x` is the left edge, right edge or centre depending on `align`. */
  private text(text: string, x: number, y: number, size: number, color: string, align: Align, maxW?: number): TextItem {
    const t = maxW ? this.wrap(text, size, maxW) : text;
    const m = this.measure(t, size);
    const left = align === 'right' ? x - m.w : align === 'center' ? x - m.w / 2 : x;
    return { k: 'text', id: rid(), x: left, y, w: m.w, h: m.h, text: t, size, color, align };
  }

  /**
   * One line in several colours (heading with a highlighted term). Grouped and
   * tagged like Nid rows, so ArchEditor re-spaces them once the font has loaded.
   */
  private runs(parts: { text: string; color: string }[], x: number, y: number, size: number): TextItem[] {
    const gap = Math.round(size * 0.3);
    const group = rid();
    let cursor = x;
    return parts
      .filter(p => p.text)
      .map((p, i) => {
        const m = this.measure(p.text, size);
        const left = this.rtl ? cursor - m.w : cursor;
        cursor = this.rtl ? left - gap : left + m.w + gap;
        return {
          k: 'text',
          id: rid(),
          x: left,
          y,
          w: m.w,
          h: m.h,
          text: p.text,
          size,
          color: p.color,
          align: 'left',
          group,
          custom: { nidRun: i, nidDir: this.rtl ? 'rtl' : 'ltr', nidGap: gap },
        };
      });
  }

  /** Heading with its term in the highlight colour; wraps to plain text when too long for one line. */
  private heading(title: string, term: string | undefined, x: number, y: number, size: number, maxW: number): TextItem[] {
    const color = this.s.colors.accent;
    if (this.lineWidth(title, size) > maxW) return [this.text(title, x, y, size, color, this.start, maxW)];
    const found = term ? title.indexOf(term) : -1;
    if (!term || found < 0) return [this.text(title, x, y, size, color, this.start)];
    // Widen the match to whole words: a term inside a word ("و" + "الأخلاقيات")
    // would otherwise leave the prefix as a separate run, with a gap in the word.
    let start = found;
    let end = found + term.length;
    while (start > 0 && !/\s/.test(title[start - 1])) start--;
    while (end < title.length && !/\s/.test(title[end])) end++;
    let after = title.slice(end).trim();
    let word = title.slice(start, end);
    // Lone punctuation after the term ("… ؟") stays attached to it.
    if (/^[؟?!.:،,؛;]+$/.test(after)) {
      word += after;
      after = '';
    }
    return this.runs(
      [
        { text: title.slice(0, start).trim(), color },
        { text: word, color: this.s.colors.highlight },
        { text: after, color },
      ],
      x,
      y,
      size,
    );
  }

  /* ----------------------------- Nodes ----------------------------- */

  private component(role: CompNode['role']): Component {
    return this.s.components[role] ?? this.s.components.concept;
  }

  /** Measure a node with the shape's label wrapping, as Excalidraw will draw it. */
  private shapeHeight(shape: ShapeKind, w: number, minH: number, label: string, size: number) {
    const [el] = convertToExcalidrawElements(
      [
        {
          type: shape,
          id: 'm',
          x: 0,
          y: 0,
          width: w,
          height: minH,
          label: { text: label, fontSize: size, fontFamily: this.font },
        } as ExcalidrawElementSkeleton,
      ],
      { regenerateIds: false },
    );
    return el.height;
  }

  private visual(node: CompNode, branch: number, cardsLayout: boolean, width?: number): NodeVisual {
    const s = this.s;
    const comp = this.component(node.role);
    const fill = comp.branchColor && branch >= 0 ? s.cardFills[branch % s.cardFills.length] : comp.fill;
    const stroke = comp.branchColor && branch >= 0 ? s.cardStrokes[branch % s.cardStrokes.length] : comp.stroke;
    const labelSize = Math.round(s.sizes.label * (comp.scale ?? 1));
    const pad = s.spacing.pad;
    // Excalidraw draws text containing Arabic right to left, so a leading emoji sits on the reading start in both directions.
    const name = node.icon ? `${node.icon} ${node.label}` : node.label;
    // "Arabic - English" too long for one line: break at the dash (a wrapped dash dangles in RTL text).
    const termBreak = (text: string, size: number, maxW: number) =>
      !text.includes('\n') && / - /.test(text) && this.lineWidth(text, size) > maxW ? text.replace(' - ', '\n') : text;
    const base = { node, comp, fill, stroke, labelSize, label: name, labelColor: comp.text };

    if (node.role === 'visual') {
      const w = width ?? s.sizes.label * s.cardWidth * 1.1;
      const label = node.detail ? `${name}\n${node.detail}` : name;
      const h = Math.max(w * 0.56, this.shapeHeight('rectangle', w, w * 0.56, label, s.sizes.detail));
      return { ...base, label, labelSize: s.sizes.detail, card: false, w, h, shapeH: h };
    }

    if (node.detail && comp.shape === 'rectangle') {
      // Card: label and detail as separate texts inside a box.
      const w = width ?? Math.round(s.sizes.label * s.cardWidth * Math.max(1, comp.scale ?? 1));
      const inner = w - 2 * pad;
      const label = this.wrap(termBreak(name, labelSize, inner), labelSize, inner);
      const detail = this.wrap(node.detail, s.sizes.detail, inner);
      const h = pad + this.measure(label, labelSize).h + labelSize * 0.35 + this.measure(detail, s.sizes.detail).h + pad;
      // On light cards the label takes the card's colour (or the accent), like the hand-made boards.
      const dark = luminance(fill) < 0.5;
      const strong = !isGrey(stroke) && luminance(stroke) < 0.8;
      const labelColor = dark ? comp.text : strong ? stroke : s.colors.accent;
      return { ...base, card: true, label, detail, labelColor, w, h: Math.ceil(h), shapeH: Math.ceil(h) };
    }

    // Label inside the shape; ellipses and diamonds need more room for the same text.
    const factor = comp.shape === 'diamond' ? 1.75 : comp.shape === 'ellipse' ? 1.35 : 1;
    const minW = labelSize * (cardsLayout ? 9 : 6.5);
    const maxW = labelSize * (cardsLayout ? 14 : 11.5);
    const shaped = termBreak(name, labelSize, maxW - pad * 2.6);
    const natural = Math.max(...shaped.split('\n').map(l => this.lineWidth(l, labelSize)));
    const w = width ?? Math.round(Math.min(maxW, Math.max(minW, natural + pad * 2.6)) * factor);
    const minH = labelSize * (comp.shape === 'diamond' ? 4.4 : comp.shape === 'ellipse' ? 3.2 : 2.9);
    const shapeH = Math.ceil(this.shapeHeight(comp.shape, w, minH, shaped, labelSize));
    if (node.detail) {
      const caption = this.wrap(node.detail, s.sizes.detail, Math.max(w, labelSize * 10));
      const ch = this.measure(caption, s.sizes.detail).h;
      return { ...base, label: shaped, card: false, caption, w: Math.max(w, this.measure(caption, s.sizes.detail).w), h: shapeH + labelSize * 0.4 + ch, shapeH };
    }
    return { ...base, label: shaped, card: false, w, h: shapeH, shapeH };
  }

  /** Draw a node into a footprint of (w, h) at (x, y). */
  private drawNode(v: NodeVisual, x: number, y: number, w: number, h: number, align: Align): Item[] {
    const s = this.s;
    const items: Item[] = [];
    const group = v.card || v.caption ? rid() : undefined;
    const shapeW = v.card || v.comp.shape === 'rectangle' || v.node.role === 'visual' ? w : Math.min(w, v.w);
    const shapeH = v.caption ? v.shapeH : h;
    const shape: ShapeItem = {
      k: 'shape',
      id: rid(),
      shape: v.node.role === 'visual' ? 'rectangle' : v.comp.shape,
      x: x + (w - shapeW) / 2,
      y,
      w: shapeW,
      h: shapeH,
      fill: v.fill,
      stroke: v.stroke,
      dashed: v.comp.dashed,
      group,
      ...(v.card ? {} : { label: { text: v.label, size: v.labelSize, color: v.labelColor } }),
      ...(v.node.role === 'visual' ? { visual: v.node.id } : {}),
    };
    items.push(shape);
    this.shapes.set(v.node.id, shape);

    if (v.card) {
      const pad = s.spacing.pad;
      const ax = align === 'right' ? x + w - pad : align === 'center' ? x + w / 2 : x + pad;
      const content = v.h - 2 * pad;
      const top = y + pad + (align === 'center' ? Math.max(0, (h - 2 * pad - content) / 2) : 0);
      const l = this.text(v.label, ax, top, v.labelSize, v.labelColor, align);
      const d = this.text(v.detail!, ax, l.y + l.h + v.labelSize * 0.35, s.sizes.detail, luminance(v.fill) < 0.5 ? v.comp.text : s.colors.ink, align);
      items.push({ ...l, group }, { ...d, group });
    } else if (v.caption) {
      const t: TextItem = { ...this.text(v.caption, x + w / 2, y + v.shapeH + v.labelSize * 0.4, s.sizes.detail, s.colors.ink, 'center'), group };
      items.push(t);
      this.captions.set(v.node.id, t);
    }
    return items;
  }

  /* ---------------------------- Sections --------------------------- */

  /**
   * Colour index per node: one colour per top-level branch of a tree, per
   * column when there are several roots (compare), per node otherwise. -1 = role colour.
   */
  private branches(sec: CompSection, hub?: string) {
    const byId = new Map(sec.nodes.map(n => [n.id, n]));
    const out = new Map<string, number>();
    if (!sec.nodes.some(n => n.parent)) {
      sec.nodes.filter(n => n.id !== hub).forEach((n, i) => out.set(n.id, i));
      return out;
    }
    const roots = sec.nodes.filter(n => !n.parent);
    for (const n of sec.nodes) {
      const path = [n];
      while (path[path.length - 1].parent && path.length <= sec.nodes.length) path.push(byId.get(path[path.length - 1].parent!)!);
      const root = path[path.length - 1];
      if (roots.length > 1) out.set(n.id, roots.indexOf(root));
      else if (path.length === 1) out.set(n.id, -1);
      else out.set(n.id, sec.nodes.filter(m => m.parent === root.id).indexOf(path[path.length - 2]));
    }
    return out;
  }

  /**
   * Lay out and draw the nodes of a section; returns the diagram block.
   * `scale` enlarges nodes, text and gaps (slides fill their frame with it).
   */
  private diagram(sec: CompSection, maxWidth: number, scale = 1): Block | null {
    if (!sec.nodes.length) return null;
    if (scale === 1) return this.diagramAt(sec, maxWidth);
    const base = this.s;
    const k = (v: number) => Math.round(v * scale);
    this.s = {
      ...base,
      sizes: { ...base.sizes, label: k(base.sizes.label), detail: k(base.sizes.detail), small: k(base.sizes.small) },
      spacing: { ...base.spacing, gap: k(base.spacing.gap), pad: k(base.spacing.pad) },
    };
    try {
      return this.diagramAt(sec, maxWidth);
    } finally {
      this.s = base;
    }
  }

  private diagramAt(sec: CompSection, maxWidth: number): Block | null {
    const s = this.s;
    const ids = new Set(sec.nodes.map(n => n.id));
    const roots = sec.nodes.filter(n => !n.parent);
    const topic = roots.find(n => n.role === 'topic');
    const hubLayouts: LayoutId[] = ['mindmap', 'radial', 'cycle'];
    const hub = hubLayouts.includes(sec.layout) ? topic?.id : undefined;
    const branch = this.branches(sec, hub);
    const cardsLayout = sec.layout === 'cards' || sec.layout === 'compare';
    const align: Align = cardsLayout || this.t.format === 'page' ? this.start : 'center';

    // Natural sizes, then one width for the plain boxes of the section so rows line up.
    let visuals = sec.nodes.map(n => this.visual(n, branch.get(n.id) ?? -1, cardsLayout));
    const uniform = visuals.filter(v => (v.comp.shape === 'rectangle' || v.card) && v.node.role !== 'topic' && v.node.role !== 'visual');
    if (uniform.length > 1) {
      const w = Math.max(...uniform.map(v => v.w));
      visuals = visuals.map(v => (uniform.includes(v) && v.w !== w ? this.visual(v.node, branch.get(v.node.id) ?? -1, cardsLayout, w) : v));
    }
    const byId = new Map(visuals.map(v => [v.node.id, v]));

    const internal = this.c.edges.filter(e => ids.has(e.from) && ids.has(e.to));
    const result = layoutSection({
      layout: sec.layout,
      direction: sec.direction,
      boxes: visuals.map(v => ({ id: v.node.id, w: v.w, h: v.h })),
      parents: new Map(sec.nodes.filter(n => n.parent).map(n => [n.id, n.parent!])),
      edges: internal.map(e => ({ from: e.from, to: e.to, labelW: e.label ? this.lineWidth(e.label, s.sizes.small) : 0 })),
      hubId: hub,
      rtl: this.rtl,
      maxWidth,
      gap: s.spacing.gap,
    });

    const items: Item[] = [];
    // Decorations (timeline axis) go first, behind the nodes.
    for (const d of result.decos) {
      if (d.type === 'line') items.push({ k: 'line', id: rid(), a: { ...d.a }, b: { ...d.b }, color: s.connector.color, width: d.arrow ? 2 : 1, arrow: d.arrow });
      else items.push({ k: 'dot', id: rid(), c: { ...d.c }, r: d.r, color: s.colors.accent });
    }
    const drawn = new Set<string>();
    for (const l of result.links) {
      drawn.add(`${l.from}>${l.to}`);
      items.push({ k: 'arrow', id: rid(), from: l.from, to: l.to, a: l.fromPt && { ...l.fromPt }, b: l.toPt && { ...l.toPt }, head: l.arrow });
    }
    const pairs = new Set(internal.map(e => `${e.from}>${e.to}`));
    for (const e of internal) {
      if (drawn.has(`${e.from}>${e.to}`)) continue;
      items.push({ k: 'arrow', id: rid(), from: e.from, to: e.to, label: e.label, dashed: e.dashed, head: true, shift: pairs.has(`${e.to}>${e.from}`) ? 14 : 0 });
    }
    for (const [id, p] of result.pos) {
      const size = result.size.get(id)!;
      items.push(...this.drawNode(byId.get(id)!, p.x, p.y, size.w, size.h, align));
    }
    return toBlock(items);
  }

  /** Heading, intro text and diagram of one section, optionally in a container box. */
  private section(
    sec: CompSection,
    index: number,
    o: { maxWidth: number; numbered: boolean; minWidth?: number; heading?: boolean; fitHeight?: number },
  ): Block {
    const s = this.s;
    let diag = this.diagram(sec, o.maxWidth);
    const boxed = this.t.format === 'board' && s.section.container === 'box';
    const items: Item[] = [];
    const showHeading = o.heading !== false && !!sec.title;
    const textW = Math.min(o.maxWidth, Math.max(diag?.w ?? 0, o.minWidth ?? 0, s.sizes.text * 24));
    const width = Math.max(diag?.w ?? 0, o.minWidth ?? 0, sec.text ? textW : 0);
    const ax = this.rtl ? width : 0;
    let y = 0;
    let anchor: string | undefined;

    if (showHeading) {
      const numbered = o.numbered && !/^\s*\d/.test(sec.title!) ? `${index + 1} - ${sec.title}` : sec.title!;
      const title = sec.icon ? `${sec.icon} ${numbered}` : numbered;
      const head = this.heading(title, sec.term, ax, y, s.sizes.heading, Math.max(width, o.maxWidth));
      items.push(...head);
      anchor = head[0].id;
      y = Math.max(...head.map(t => t.y + t.h));
      if (s.section.underline) {
        const len = Math.min(s.sizes.heading * 4, Math.max(...head.map(t => t.w)));
        y += s.sizes.heading * 0.25;
        items.push({ k: 'line', id: rid(), a: { x: ax, y }, b: { x: this.rtl ? ax - len : ax + len, y }, color: s.colors.accent, width: s.sizes.heading > 60 ? 4 : 2 });
      }
      y += s.sizes.heading * 0.6;
    }
    if (sec.text) {
      const t = this.text(sec.text, ax, y, s.sizes.text, s.colors.ink, this.start, Math.max(textW, width));
      items.push(t);
      y = t.y + t.h + s.sizes.text * 1.2;
    }
    if (diag && o.fitHeight) {
      // A small diagram on a slide is redrawn larger to use the free area (headings keep their size).
      const factor = Math.min(o.maxWidth / diag.w, (o.fitHeight - y - s.spacing.gap) / diag.h, 1.8) * 0.94;
      if (factor > 1.12) diag = this.diagram(sec, o.maxWidth / factor, factor) ?? diag;
    }
    if (diag) {
      translate(diag.items, (width - diag.w) / 2, y + (items.length ? s.spacing.gap * 0.2 : 0));
      items.push(...diag.items);
    }
    const block = toBlock(items, anchor);
    if (boxed && (showHeading || this.c.sections.length > 1)) {
      const pad = s.spacing.gap * 0.5;
      const box: BoxItem = { k: 'box', id: rid(), x: -pad, y: -pad, w: block.w + 2 * pad, h: block.h + 2 * pad, fill: s.section.fill, stroke: s.section.stroke, dashed: s.section.dashed };
      return toBlock([box, ...block.items], box.id);
    }
    return block;
  }

  /* ---------------------------- Canvas ----------------------------- */

  private titleBlock(maxW: number, align: Align): Block {
    const s = this.s;
    const items: Item[] = [];
    const x = align === 'center' ? 0 : align === 'right' ? maxW : 0;
    let y = 0;
    if (this.c.kicker && this.lineWidth(`${this.c.kicker} ${this.c.title}`, s.sizes.title) <= maxW) {
      items.push(...this.runs([{ text: this.c.kicker, color: s.colors.accent }, { text: this.c.title, color: s.colors.ink }], align === 'center' ? 0 : x, y, s.sizes.title));
      if (align === 'center') {
        const b = bounds(items);
        translate(items, -b.x - b.w / 2, 0);
      }
    } else {
      if (this.c.kicker) {
        const k = this.text(this.c.kicker, x, y, s.sizes.heading, s.colors.accent, align);
        items.push(k);
        y = k.y + k.h + s.sizes.heading * 0.3;
      }
      items.push(this.text(this.c.title, x, y, s.sizes.title, s.colors.ink, align, maxW));
    }
    y = bounds(items).y + bounds(items).h;
    if (this.c.subtitle) {
      items.push(this.text(this.c.subtitle, x, y + s.sizes.text * 0.6, s.sizes.text * 1.15, s.colors.muted, align, maxW));
    }
    return toBlock(items);
  }

  private takeawayBlock(maxW: number): Block | null {
    if (!this.c.takeaway) return null;
    const s = this.s;
    const size = Math.round(s.sizes.heading * (this.t.format === 'page' ? 1.4 : 0.9));
    const t = this.text(this.c.takeaway, 0, 0, size, s.colors.ink, 'center', maxW * 0.8);
    const pad = size * 0.9;
    const fill = s.cardFills.every(f => luminance(f) > 0.97) ? '#f8f9fa' : '#fff9db';
    const box: BoxItem = { k: 'box', id: rid(), x: t.x - pad, y: -pad, w: t.w + 2 * pad, h: t.h + 2 * pad, fill, stroke: s.colors.accent, dashed: false, width: 4 };
    return toBlock([box, t]);
  }

  /** Board: sections arranged by the composition's arrangement, title above. */
  private board(): Item[] {
    const s = this.s;
    const c = this.c;
    const gap = s.spacing.section;
    const single = c.sections.length === 1;
    const maxWidth = single ? s.canvas.width : s.canvas.width * 0.62;
    const sameAsTitle = (t?: string) => !!t && norm(t) === norm(c.title);
    const blocks = c.sections.map((sec, i) =>
      this.section(sec, i, { maxWidth, numbered: false, heading: !(single && sameAsTitle(sec.title)) }),
    );
    const items: Item[] = [];

    if (c.arrangement === 'hub' && blocks.length > 1) {
      // The title is the hub; sections hang off it on both sides.
      const hubV = this.visual({ id: '__hub', role: 'topic', label: c.title, detail: c.subtitle }, -1, false);
      const hubItems = this.drawNode(hubV, -hubV.w / 2, -hubV.h / 2, hubV.w, hubV.h, 'center');
      items.push(...hubItems);
      const sides: Block[][] = [[], []];
      const load = [0, 0];
      for (const b of blocks) {
        const side = load[0] <= load[1] ? 0 : 1;
        sides[side].push(b);
        load[side] += b.h + gap * 0.5;
      }
      sides.forEach((list, si) => {
        const total = list.reduce((sum, b) => sum + b.h, 0) + gap * 0.5 * (list.length - 1);
        let y = -total / 2;
        const right = si === 0;
        for (const b of list) {
          const x = right ? hubV.w / 2 + gap : -hubV.w / 2 - gap - b.w;
          translate(b.items, x, y);
          items.push(...b.items);
          const target = { x: right ? x : x + b.w, y: y + Math.min(b.h / 2, s.sizes.heading * 1.5) };
          items.push({
            k: 'arrow',
            id: rid(),
            from: '__hub',
            a: { x: right ? hubV.w / 2 + 8 : -hubV.w / 2 - 8, y: 0 },
            b: { x: target.x + (right ? -10 : 10), y: target.y },
            head: true,
            endId: b.anchor,
          });
          y += b.h + gap * 0.5;
        }
      });
      const tk = this.takeawayBlock(s.canvas.width);
      if (tk) {
        const b = bounds(items);
        translate(tk.items, b.x + b.w / 2 - tk.w / 2, b.y + b.h + gap * 0.6);
        items.push(...tk.items);
      }
      return items;
    }

    // Rows: one row, one column, or a grid packed to a landscape shape. A stack
    // much taller than wide wastes the canvas, so it is packed as a grid (same reading order).
    let rows: Block[][];
    const stackH = blocks.reduce((sum, b) => sum + b.h + gap, 0);
    const tallStack = c.arrangement === 'stack' && blocks.length >= 3 && stackH > 1.5 * Math.max(...blocks.map(b => b.w));
    if (c.arrangement === 'row') rows = [blocks];
    else if (c.arrangement === 'stack' && !tallStack) rows = blocks.map(b => [b]);
    else {
      const area = blocks.reduce((sum, b) => sum + (b.w + gap) * (b.h + gap), 0);
      const target = Math.max(Math.max(...blocks.map(b => b.w)), Math.sqrt(area * 1.7));
      rows = [];
      let row: Block[] = [];
      let w = 0;
      for (const b of blocks) {
        if (row.length && w + b.w > target) {
          rows.push(row);
          row = [];
          w = 0;
        }
        row.push(b);
        w += b.w + gap;
      }
      if (row.length) rows.push(row);
    }
    const flow = c.arrangement === 'flow';
    const rowWidths = rows.map(r => r.reduce((sum, b) => sum + b.w, 0) + gap * (r.length - 1));
    const width = Math.max(...rowWidths);
    let y = 0;
    const ordered: Block[] = [];
    rows.forEach((row, ri) => {
      const h = Math.max(...row.map(b => b.h));
      // Reading order: right to left in RTL; a flow snakes so each arrow stays short.
      const backwards = this.rtl !== (flow && ri % 2 === 1);
      let x = (width - rowWidths[ri]) / 2;
      const seqRow = backwards ? [...row].reverse() : row;
      for (const b of seqRow) {
        translate(b.items, x, y + (c.arrangement === 'row' || flow ? (h - b.h) / 2 : 0));
        x += b.w + gap;
      }
      ordered.push(...row);
      y += h + gap;
    });
    for (const b of blocks) items.push(...b.items);
    if (flow) {
      for (let i = 1; i < ordered.length; i++) {
        const a = bounds(ordered[i - 1].items);
        const b = bounds(ordered[i].items);
        const p1 = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
        const p2 = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
        items.push({
          k: 'arrow',
          id: rid(),
          a: edgeOfRect(a, p2, 14),
          b: edgeOfRect(b, p1, 14),
          head: true,
          startId: ordered[i - 1].anchor,
          endId: ordered[i].anchor,
        });
      }
    }

    // Title above, takeaway below.
    const content = bounds(items);
    const skipTitle = single && (sameAsTitle(c.sections[0].title) || c.sections[0].nodes.some(n => n.role === 'topic' && norm(n.label) === norm(c.title)));
    if (!skipTitle || c.subtitle || c.kicker) {
      const tb = this.titleBlock(Math.max(content.w, 900), 'center');
      translate(tb.items, content.x + content.w / 2 - tb.w / 2, content.y - tb.h - gap * 0.6);
      items.push(...tb.items);
    }
    const tk = this.takeawayBlock(Math.max(content.w, 900));
    if (tk) {
      translate(tk.items, content.x + content.w / 2 - tk.w / 2, content.y + content.h + gap * 0.6);
      items.push(...tk.items);
    }
    return items;
  }

  /** Page: title, agenda, then the sections read top to bottom. */
  private page(): Item[] {
    const s = this.s;
    const W = s.canvas.width;
    const items: Item[] = [];
    const ax = this.rtl ? W : 0;
    const title = this.titleBlock(W, this.start);
    translate(title.items, this.rtl ? W - title.w : 0, 0);
    items.push(...title.items);
    let y = title.h + s.sizes.title * 0.9;
    if (this.t.agenda && this.c.sections.length > 1) {
      const list = this.c.sections.map((sec, i) => numbered(sec.title ?? `${i + 1}`, i)).join('\n\n');
      const t = this.text(list, ax, y, Math.round(s.sizes.text * 1.2), s.colors.ink, this.start, W);
      items.push(t);
      y = t.y + t.h + s.spacing.section;
    }
    this.c.sections.forEach((sec, i) => {
      const b = this.section(sec, i, { maxWidth: W, numbered: true, minWidth: W });
      translate(b.items, this.rtl ? W - b.w : 0, y);
      items.push(...b.items);
      y += b.h + s.spacing.section;
    });
    const tk = this.takeawayBlock(W);
    if (tk) {
      translate(tk.items, W / 2 - tk.w / 2, y);
      items.push(...tk.items);
    }
    return items;
  }

  /** Slides: an intro frame with the agenda, one frame per section, then the takeaway. */
  private slides(): Item[] {
    const s = this.s;
    const SW = s.canvas.width;
    const SH = s.canvas.height || Math.round((SW * 9) / 16);
    const pad = Math.round(SW * 0.055);
    const inner = SW - 2 * pad;
    const all: Item[] = [];
    let cursor = 0;
    const frame = (n: number, name: string, content: Item[], centreY = false) => {
      const b = bounds(content);
      let w = Math.max(SW, b.w + 2 * pad);
      let h = Math.max(SH, b.h + 2 * pad);
      // Keep 16:9 so presenting fits every slide the same way.
      if (w / h > SW / SH) h = (w * SH) / SW;
      else w = (h * SW) / SH;
      const x0 = this.rtl ? -cursor - w : cursor;
      translate(content, x0 + (w - b.w) / 2 - b.x, (centreY ? (h - b.h) / 2 : pad) - b.y);
      this.frames.push({ id: rid(), name: `${n} - ${name}`.slice(0, 40), x: x0, y: 0, w, h, items: content });
      all.push(...content);
      cursor += w + s.spacing.section;
    };

    // Intro: title, subtitle, accent line, agenda.
    const intro: Item[] = [];
    const t = this.text(this.c.title, 0, 0, s.sizes.title, s.colors.highlight, 'center', inner);
    intro.push(t);
    let y = t.y + t.h + s.sizes.text * 0.5;
    if (this.c.subtitle) {
      const st = this.text(this.c.subtitle, 0, y, Math.round(s.sizes.text * 1.3), s.colors.ink, 'center', inner);
      intro.push(st);
      y = st.y + st.h;
    }
    y += s.sizes.text;
    intro.push({ k: 'line', id: rid(), a: { x: -90, y }, b: { x: 90, y }, color: s.colors.accent, width: 4 });
    y += s.sizes.text * 2;
    if (this.c.kicker) {
      const k = this.text(this.c.kicker, this.rtl ? inner / 2 : -inner / 2, y, Math.round(s.sizes.text * 1.4), s.colors.accent, this.start, inner);
      intro.push(k);
      y = k.y + k.h + s.sizes.text * 0.6;
    }
    if (this.t.agenda && this.c.sections.length) {
      const sep = this.c.sections.length > 5 ? '\n' : '\n\n';
      const list = this.c.sections.map((sec, i) => numbered(sec.title ?? '', i)).join(sep);
      intro.push(this.text(list, this.rtl ? inner / 2 : -inner / 2, y, Math.round(s.sizes.text * 1.1), s.colors.ink, this.start, inner));
    }
    frame(1, this.rtl ? 'مقدمة' : 'Intro', intro, true);

    this.c.sections.forEach((sec, i) => {
      const b = this.section(sec, i, { maxWidth: inner, numbered: false, minWidth: inner, fitHeight: SH - 2 * pad });
      frame(i + 2, sec.title ?? `${i + 1}`, b.items);
    });
    const tk = this.takeawayBlock(inner);
    if (tk) frame(this.c.sections.length + 2, this.rtl ? 'الخلاصة' : 'Summary', tk.items, true);
    return all;
  }

  /* ----------------------------- Emit ------------------------------ */

  /** Point where a connector leaves a node's shape towards (tx, ty). */
  private border(nodeId: string, toward: Pt, shift: Pt = { x: 0, y: 0 }): Pt {
    const sh = this.shapes.get(nodeId)!;
    const cx = sh.x + sh.w / 2 + shift.x;
    const cy = sh.y + sh.h / 2 + shift.y;
    const dx = toward.x - cx;
    const dy = toward.y - cy;
    if (!dx && !dy) return { x: cx, y: cy };
    // Mostly downwards from a node with a caption: leave from under the caption, not through it.
    const cap = this.captions.get(nodeId);
    if (cap && dy > 0 && Math.abs(dx) < dy * 1.2 && toward.y > cap.y + cap.h + 16) {
      const y = cap.y + cap.h + 8;
      return { x: cx + dx * ((y - cy) / dy), y };
    }
    const a = sh.w / 2;
    const b = sh.h / 2;
    const t =
      sh.shape === 'ellipse'
        ? 1 / Math.sqrt((dx / a) ** 2 + (dy / b) ** 2)
        : sh.shape === 'diamond'
          ? 1 / (Math.abs(dx) / a + Math.abs(dy) / b)
          : Math.min(dx ? a / Math.abs(dx) : Infinity, dy ? b / Math.abs(dy) : Infinity);
    const pull = 8 / Math.hypot(dx, dy);
    return { x: cx + dx * (t + pull), y: cy + dy * (t + pull) };
  }

  private centre(nodeId: string): Pt {
    const sh = this.shapes.get(nodeId)!;
    return { x: sh.x + sh.w / 2, y: sh.y + sh.h / 2 };
  }

  private emit(items: Item[]): El[] {
    const s = this.s;
    const font = this.font;
    const conn = s.connector;
    const skeletons: ExcalidrawElementSkeleton[] = [];
    const order: Item['k'][] = ['box', 'line', 'dot', 'arrow', 'shape', 'text'];
    const sorted = order.flatMap(k => items.filter(i => i.k === k));
    const groupOf = (g?: string) => (g ? [g] : []);

    for (const it of sorted) {
      switch (it.k) {
        case 'box':
          skeletons.push({
            type: 'rectangle', id: it.id, x: it.x, y: it.y, width: it.w, height: it.h,
            strokeColor: it.stroke, backgroundColor: it.fill, fillStyle: 'solid',
            strokeWidth: it.width ?? 1, strokeStyle: it.dashed ? 'dashed' : 'solid', roughness: s.roughness,
            roundness: { type: ROUNDNESS.ADAPTIVE_RADIUS },
          } as ExcalidrawElementSkeleton);
          break;
        case 'line':
          skeletons.push({
            type: it.arrow ? 'arrow' : 'line', id: it.id, x: it.a.x, y: it.a.y,
            points: [[0, 0], [it.b.x - it.a.x, it.b.y - it.a.y]],
            strokeColor: it.color, strokeWidth: it.width, roughness: s.roughness,
            ...(it.arrow ? { endArrowhead: conn.arrowhead ?? 'arrow', startArrowhead: null } : {}),
          } as ExcalidrawElementSkeleton);
          break;
        case 'dot':
          skeletons.push({
            type: 'ellipse', id: it.id, x: it.c.x - it.r, y: it.c.y - it.r, width: it.r * 2, height: it.r * 2,
            strokeColor: it.color, backgroundColor: it.color, fillStyle: 'solid', strokeWidth: 1, roughness: 0,
          } as ExcalidrawElementSkeleton);
          break;
        case 'arrow': {
          const hasFrom = !!it.from && this.shapes.has(it.from);
          const hasTo = !!it.to && this.shapes.has(it.to);
          if ((!it.a && !hasFrom) || (!it.b && !hasTo)) break;
          // Two-way links get a sideways offset so the arrows don't overlap.
          let shift = { x: 0, y: 0 };
          if (it.shift && hasFrom && hasTo) {
            const f = this.centre(it.from!);
            const t = this.centre(it.to!);
            const len = Math.hypot(t.x - f.x, t.y - f.y) || 1;
            shift = { x: (-(t.y - f.y) / len) * it.shift, y: ((t.x - f.x) / len) * it.shift };
          }
          const a = it.a ?? this.border(it.from!, hasTo ? addPt(this.centre(it.to!), shift) : it.b!, shift);
          const b = it.b ?? this.border(it.to!, hasFrom ? addPt(this.centre(it.from!), shift) : a, shift);
          if (Math.hypot(b.x - a.x, b.y - a.y) < 4) break;
          skeletons.push({
            type: 'arrow', id: it.id, x: a.x, y: a.y,
            points: [[0, 0], [b.x - a.x, b.y - a.y]],
            strokeColor: conn.color, strokeWidth: conn.width, roughness: s.roughness,
            strokeStyle: it.dashed ? 'dashed' : 'solid',
            endArrowhead: it.head ? (conn.arrowhead ?? null) : null,
            startArrowhead: null,
            ...(hasFrom ? { start: { id: this.shapes.get(it.from!)!.id } } : it.startId ? { start: { id: it.startId } } : {}),
            ...(hasTo ? { end: { id: this.shapes.get(it.to!)!.id } } : it.endId ? { end: { id: it.endId } } : {}),
            ...(it.label ? { label: { text: it.label, fontSize: s.sizes.small, fontFamily: font, strokeColor: s.colors.ink } } : {}),
          } as ExcalidrawElementSkeleton);
          break;
        }
        case 'shape':
          skeletons.push({
            type: it.shape, id: it.id, x: it.x, y: it.y, width: it.w, height: it.h,
            strokeColor: it.stroke, backgroundColor: it.fill, fillStyle: s.fillStyle,
            strokeWidth: s.strokeWidth, strokeStyle: it.dashed ? 'dashed' : 'solid', roughness: s.roughness,
            roundness: it.shape === 'rectangle' && s.rounded ? { type: ROUNDNESS.ADAPTIVE_RADIUS } : null,
            groupIds: groupOf(it.group),
            ...(it.visual ? { customData: { aiVisual: it.visual } } : {}),
            ...(it.label ? { label: { text: it.label.text, fontSize: it.label.size, fontFamily: font, strokeColor: it.label.color } } : {}),
          } as ExcalidrawElementSkeleton);
          break;
        case 'text': {
          // Single lines are stored left-aligned (same look; Excalidraw's SVG export misplaces right-aligned RTL text).
          const stored = it.align === 'right' && !it.text.includes('\n') ? 'left' : it.align;
          skeletons.push({
            type: 'text', id: it.id, x: it.x, y: it.y, text: it.text, fontSize: it.size, fontFamily: this.fontId(it.size),
            strokeColor: it.color, textAlign: stored, groupIds: groupOf(it.group),
            ...(it.custom ? { customData: it.custom } : {}),
          } as ExcalidrawElementSkeleton);
          break;
        }
      }
    }

    let els: El[] = convertToExcalidrawElements(skeletons, { regenerateIds: false });
    // Converted texts keep the position we measured for, whatever alignment they store.
    const texts = new Map(items.filter((i): i is TextItem => i.k === 'text').map(t => [t.id, t]));
    els = els.map(e => {
      const t = texts.get(e.id);
      return t && e.type === 'text' ? ({ ...e, x: t.x, y: t.y } as El) : e;
    });

    // Slide frames: everything inside belongs to the frame (bound labels follow their container).
    if (this.frames.length) {
      const frameOf = new Map<string, string>();
      for (const f of this.frames) for (const it of f.items) frameOf.set(it.id, f.id);
      els = els.map(e => {
        const owner = frameOf.get(e.id) ?? ('containerId' in e && e.containerId ? frameOf.get(e.containerId) : undefined);
        return owner ? ({ ...e, frameId: owner } as El) : e;
      });
      const frames = convertToExcalidrawElements(
        this.frames.map(f => ({ type: 'frame', id: f.id, x: f.x, y: f.y, width: f.w, height: f.h, name: f.name, children: [] }) as ExcalidrawElementSkeleton),
        { regenerateIds: false },
      );
      els = [...els, ...frames];
    }
    return validate(els);
  }

  build(): El[] {
    const items = this.t.format === 'page' ? this.page() : this.t.format === 'slides' ? this.slides() : this.board();
    return this.emit(items);
  }
}

const addPt = (a: Pt, b: Pt) => ({ x: a.x + b.x, y: a.y + b.y });
const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const numbered = (title: string, i: number) => (/^\s*\d/.test(title) ? title : `${i + 1} - ${title}`);

/** Point on a rectangle's border towards `p`, pushed out by `pad`. */
function edgeOfRect(r: { x: number; y: number; w: number; h: number }, p: Pt, pad: number): Pt {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const dx = p.x - cx;
  const dy = p.y - cy;
  const t = Math.min(dx ? r.w / 2 / Math.abs(dx) : Infinity, dy ? r.h / 2 / Math.abs(dy) : Infinity);
  const d = Math.hypot(dx, dy) || 1;
  return { x: cx + dx * (t + pad / d), y: cy + dy * (t + pad / d) };
}

/**
 * Last line of defence before the elements reach the canvas: drop anything
 * with broken geometry and unbind arrows whose shapes are missing.
 */
export function validate(els: El[]): El[] {
  const ok = els.filter(e => [e.x, e.y, e.width, e.height].every(Number.isFinite) && e.width >= 0 && e.height >= 0);
  const ids = new Set<string>();
  const unique = ok.filter(e => (ids.has(e.id) ? false : (ids.add(e.id), true)));
  return unique.map(e => {
    if (e.type !== 'arrow') return e;
    const start = e.startBinding && !ids.has(e.startBinding.elementId) ? null : e.startBinding;
    const end = e.endBinding && !ids.has(e.endBinding.elementId) ? null : e.endBinding;
    if (start === e.startBinding && end === e.endBinding) return e;
    const next = { ...e } as Mutable<typeof e>;
    next.startBinding = start;
    next.endBinding = end;
    return next as El;
  });
}

/** Draw a composition with a visual template. */
export function composeDiagram(c: Composition, t: VisualTemplate, rtl: boolean): El[] {
  return new Composer(c, t, rtl).build();
}
