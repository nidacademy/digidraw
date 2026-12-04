import { convertToExcalidrawElements, FONT_FAMILY, getCommonBounds } from '@excalidraw/excalidraw';
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { LibraryItem } from '@excalidraw/excalidraw/types';
import {
  DEFAULT_NID_LESSON,
  DEFAULT_NID_STRIP,
  type NidLessonContent,
  type NidStripContent,
} from '@/lib/nidContent';

/**
 * Nid Academy lesson style, taken from the hand-made course boards:
 * Arabic text right-aligned, English terms kept in Latin script and coloured
 * blue, orange for unit labels / defined terms, ink for everything else,
 * Excalidraw's default sloppy strokes, white background.
 *
 * Two layouts exist:
 *  - "lesson" (n8n courses): one tall page, very large text (title 172px).
 *  - "strip" (blog courses): slide-like sections side by side, small text,
 *    black tag chips, logos and tool screenshots.
 *
 * Everything here builds real Excalidraw elements, so it runs in the browser
 * only (text is measured with the canvas).
 */

export const NID = {
  ink: '#1e1e1e',
  blue: '#1971c2',
  orange: '#f08c00',
  green: '#2f9e44',
  red: '#e03131',
  violet: '#9c36b5',
  gray: '#868e96',
  pastel: ['#a5d8ff', '#b2f2bb', '#ffec99', '#d0bfff', '#ffc9c9'],
} as const;

const NUNITO = FONT_FAMILY.Nunito;

type El = ExcalidrawElement;
type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type Box = { x: number; y: number; w: number; h: number };
type BoxStyle = { fill?: string; stroke?: string; dashed?: boolean; strokeWidth?: number; square?: boolean };

const rid = () => Math.random().toString(36).slice(2, 12);

/**
 * Collects elements; positions text after measuring it. Sketchy strokes by
 * default; `rough = 0` gives clean ones (the Video Course Handout template).
 */
export class Sketch {
  els: El[] = [];

  constructor(private rough = 1) {}

  add(skeletons: ExcalidrawElementSkeleton[]): El[] {
    const out = convertToExcalidrawElements(skeletons, { regenerateIds: false });
    this.els.push(...out);
    return out;
  }

  private replace(updated: El[]) {
    const byId = new Map(updated.map(e => [e.id, e]));
    this.els = this.els.map(e => byId.get(e.id) ?? e);
  }

  /** One text element. `x` is the left edge, or the right edge when align is "right", or the centre for "center". */
  text(
    text: string,
    o: { x: number; y: number; size: number; color?: string; font?: number; align?: 'left' | 'right' | 'center' },
  ): El {
    const align = o.align ?? 'right';
    // Single lines are stored left-aligned once placed: they look the same, and
    // Excalidraw's SVG export misplaces right-aligned RTL text.
    const stored = align === 'right' && !text.includes('\n') ? 'left' : align;
    const [el] = this.add([
      {
        type: 'text',
        id: rid(),
        x: o.x,
        y: o.y,
        text,
        fontSize: o.size,
        fontFamily: o.font ?? NUNITO,
        strokeColor: o.color ?? NID.ink,
        textAlign: stored,
      } as ExcalidrawElementSkeleton,
    ]);
    const x = align === 'right' ? o.x - el.width : align === 'center' ? o.x - el.width / 2 : o.x;
    const moved = { ...el, x } as El;
    this.replace([moved]);
    return moved;
  }

  /**
   * Text runs on one line in different colours ("1 - ما هو " + blue "Workflow" + " ؟").
   * RTL rows start at the right edge `x` and run leftwards. The runs are grouped
   * and tagged so `realignNidRows` can re-space them once the real font has loaded.
   */
  row(
    runs: { text: string; color?: string }[],
    o: { x: number; y: number; size: number; font?: number; dir?: 'rtl' | 'ltr' },
  ): El[] {
    const dir = o.dir ?? 'rtl';
    const gap = Math.round(o.size * 0.3);
    const group = rid();
    const made = runs.map((r, i) => {
      const el = this.text(r.text, { x: 0, y: o.y, size: o.size, color: r.color, font: o.font, align: 'left' });
      return { ...el, groupIds: [group], customData: { nidRun: i, nidDir: dir, nidGap: gap } } as El;
    });
    let cursor = o.x;
    const placed = made.map(el => {
      const x = dir === 'rtl' ? cursor - el.width : cursor;
      cursor = dir === 'rtl' ? x - gap : x + el.width + gap;
      return { ...el, x } as El;
    });
    this.replace(placed);
    return placed;
  }

  rect(
    b: Box,
    o: {
      label?: string;
      fill?: string;
      stroke?: string;
      textColor?: string;
      size?: number;
      dashed?: boolean;
      dotted?: boolean;
      strokeWidth?: number;
      rounded?: boolean;
      font?: number;
    } = {},
  ): El {
    const id = rid();
    const out = this.add([
      {
        type: 'rectangle',
        id,
        x: b.x,
        y: b.y,
        width: b.w,
        height: b.h,
        strokeColor: o.stroke ?? NID.ink,
        backgroundColor: o.fill ?? 'transparent',
        fillStyle: 'solid',
        strokeWidth: o.strokeWidth ?? 2,
        strokeStyle: o.dotted ? 'dotted' : o.dashed ? 'dashed' : 'solid',
        roughness: this.rough,
        roundness: o.rounded ? { type: 3 } : null,
        ...(o.label
          ? {
              label: {
                text: o.label,
                fontSize: o.size ?? 20,
                fontFamily: o.font ?? NUNITO,
                strokeColor: o.textColor ?? NID.ink,
              },
            }
          : {}),
      } as ExcalidrawElementSkeleton,
    ]);
    return out.find(e => e.id === id)!;
  }

  /** Black tag chip with white text (strip boards). */
  chip(label: string, x: number, y: number, size = 16, w = 280): El {
    return this.rect(
      { x, y, w, h: Math.round(size * 1.9) },
      { label, fill: NID.ink, stroke: NID.ink, textColor: '#ffffff', size, rounded: true },
    );
  }

  /** Arrow between two shapes, attached to both, horizontal or vertical. */
  connect(from: El, to: El, color: string = NID.ink, axis?: 'horizontal' | 'vertical') {
    const fc = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
    const tc = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
    const horizontal = axis ? axis === 'horizontal' : Math.abs(tc.x - fc.x) >= Math.abs(tc.y - fc.y);
    const pad = 8;
    let start: { x: number; y: number };
    let end: { x: number; y: number };
    if (horizontal) {
      const leftwards = tc.x < fc.x;
      start = { x: leftwards ? from.x - pad : from.x + from.width + pad, y: fc.y };
      end = { x: leftwards ? to.x + to.width + pad : to.x - pad, y: tc.y };
    } else {
      const upwards = tc.y < fc.y;
      start = { x: fc.x, y: upwards ? from.y - pad : from.y + from.height + pad };
      end = { x: tc.x, y: upwards ? to.y + to.height + pad : to.y - pad };
    }
    this.arrowXY(start, end, color, { start: from.id, end: to.id });
  }

  /** Free arrow (not attached), as in the hand-made boards. */
  arrowXY(
    a: { x: number; y: number },
    b: { x: number; y: number },
    color: string = NID.ink,
    bind?: { start: string; end: string },
  ) {
    this.add([
      {
        type: 'arrow',
        x: a.x,
        y: a.y,
        points: [
          [0, 0],
          [b.x - a.x, b.y - a.y],
        ],
        strokeColor: color,
        strokeWidth: 2,
        roughness: this.rough,
        endArrowhead: 'arrow',
        ...(bind ? { start: { id: bind.start }, end: { id: bind.end } } : {}),
      } as ExcalidrawElementSkeleton,
    ]);
  }

  /** Grey dashed placeholder for a screenshot or logo. */
  placeholder(b: Box, label = 'ضع الصورة هنا', size = 20) {
    return this.rect(b, { label, stroke: NID.gray, textColor: NID.gray, dashed: true, size });
  }

  /** Wrap everything added since `fromIndex` in a frame (a slide). */
  frame(name: string, b: Box, fromIndex: number) {
    const id = rid();
    const [frame] = convertToExcalidrawElements(
      [{ type: 'frame', id, x: b.x, y: b.y, width: b.w, height: b.h, name, children: [] } as ExcalidrawElementSkeleton],
      { regenerateIds: false },
    );
    this.els = this.els.map((e, i) => (i >= fromIndex ? ({ ...e, frameId: id } as El) : e));
    this.els.push(frame);
  }

  /** Insert a rounded box at position `index` of the element list, i.e. behind what follows it. */
  insertBox(index: number, b: Box, o: BoxStyle = {}) {
    const [rect] = convertToExcalidrawElements(
      [
        {
          type: 'rectangle',
          id: rid(),
          x: b.x,
          y: b.y,
          width: b.w,
          height: b.h,
          strokeColor: o.stroke ?? NID.ink,
          backgroundColor: o.fill ?? 'transparent',
          fillStyle: 'solid',
          strokeWidth: o.strokeWidth ?? 2,
          strokeStyle: o.dashed ? 'dashed' : 'solid',
          roughness: this.rough,
          roundness: o.square ? null : { type: 3 },
        } as ExcalidrawElementSkeleton,
      ],
      { regenerateIds: false },
    );
    this.els.splice(index, 0, rect);
  }

  /** Box around everything added since `fromIndex`, behind it, so it always fits the measured text. */
  boxBehind(fromIndex: number, o: BoxStyle & { pad?: number } = {}): Box {
    const pad = o.pad ?? 40;
    const [minX, minY, maxX, maxY] = getCommonBounds(this.els.slice(fromIndex));
    const b = { x: minX - pad, y: minY - pad, w: maxX - minX + 2 * pad, h: maxY - minY + 2 * pad };
    this.insertBox(fromIndex, b, o);
    return b;
  }

  /** Straight line (accent under headings). */
  line(a: { x: number; y: number }, b: { x: number; y: number }, color: string = NID.orange, width = 4) {
    this.add([
      {
        type: 'line',
        x: a.x,
        y: a.y,
        points: [
          [0, 0],
          [b.x - a.x, b.y - a.y],
        ],
        strokeColor: color,
        strokeWidth: width,
        roughness: this.rough,
      } as ExcalidrawElementSkeleton,
    ]);
  }

  /** Group everything added since `fromIndex` so it moves as one piece. */
  group(fromIndex: number) {
    const g = rid();
    this.els = this.els.map((e, i) =>
      i >= fromIndex ? ({ ...e, groupIds: [...e.groupIds, g] } as El) : e,
    );
  }
}

const bottom = (els: El[]) => {
  const [, , , maxY] = getCommonBounds(els);
  return maxY;
};

/* ------------------------------------------------------------------ */
/* Re-spacing rows after the font loads                                */
/* ------------------------------------------------------------------ */

/**
 * Excalidraw re-measures text around its centre when a font finishes loading,
 * so runs placed side by side (`Sketch.row`) can end up overlapping or apart.
 * Re-space them from their first run. Returns null when nothing moved.
 */
export function realignNidRows(elements: readonly El[]): El[] | null {
  const rows = new Map<string, El[]>();
  for (const el of elements) {
    if (el.isDeleted || el.type !== 'text' || typeof el.customData?.nidRun !== 'number' || !el.groupIds.length) continue;
    const key = el.groupIds[0];
    rows.set(key, [...(rows.get(key) ?? []), el]);
  }
  const moved = new Map<string, El>();
  for (const runs of rows.values()) {
    if (runs.length < 2) continue;
    runs.sort((a, b) => a.customData!.nidRun - b.customData!.nidRun);
    const first = runs[0];
    const rtl = first.customData!.nidDir !== 'ltr';
    const gap = Number(first.customData!.nidGap) || 12;
    let cursor = rtl ? first.x - gap : first.x + first.width + gap;
    for (const el of runs.slice(1)) {
      const x = rtl ? cursor - el.width : cursor;
      cursor = rtl ? x - gap : x + el.width + gap;
      if (Math.abs(el.x - x) > 0.5 || Math.abs(el.y - first.y) > 0.5) {
        const next = { ...el, x, y: first.y } as Mutable<El>;
        next.version = el.version + 1;
        next.versionNonce = Math.floor(Math.random() * 2 ** 31);
        moved.set(el.id, next as El);
      }
    }
  }
  if (!moved.size) return null;
  return elements.map(e => moved.get(e.id) ?? e);
}

/* ------------------------------------------------------------------ */
/* Library pieces                                                      */
/* ------------------------------------------------------------------ */

const PIECES: { id: string; name: string; build: (s: Sketch) => void }[] = [
  {
    id: 'unit-title',
    name: 'Unit title',
    build: s => s.row([{ text: 'الوحدة الأولى :', color: NID.orange }, { text: 'Topic Name' }], { x: 900, y: 0, size: 72 }),
  },
  {
    id: 'agenda',
    name: 'Agenda (numbered questions)',
    build: s =>
      s.text('1 - ما هو الـ Topic ؟\n\n2 - مكونات Topic بالتفصيل ؟\n\n3 - مثال تطبيقي خطوة بخطوة', {
        x: 700,
        y: 0,
        size: 28,
      }),
  },
  {
    id: 'question-heading',
    name: 'Question heading',
    build: s =>
      s.row([{ text: '1 - ما هو' }, { text: 'Workflow', color: NID.blue }, { text: '؟' }], { x: 600, y: 0, size: 40 }),
  },
  {
    id: 'term-definition',
    name: 'Term + definition',
    build: s => {
      s.text('المسبب - Trigger', { x: 800, y: 0, size: 32, color: NID.orange });
      s.text('المسبب هو الحدث الذي يبدأ الـ Workflow تلقائياً،\nأي أنه الشرط الذي عند حدوثه يتم تفعيل سير العمل.', {
        x: 800,
        y: 56,
        size: 24,
      });
    },
  },
  {
    id: 'simply',
    name: '"Simply put" line',
    build: s =>
      s.row([{ text: 'ببساطة :', color: NID.orange }, { text: 'شرح الفكرة في جملة واحدة واضحة.' }], {
        x: 700,
        y: 0,
        size: 26,
      }),
  },
  {
    id: 'screenshot-callout',
    name: 'Screenshot with labels',
    build: s => {
      s.placeholder({ x: 0, y: 120, w: 720, h: 380 }, 'ضع لقطة الشاشة هنا', 24);
      const labels = [
        { t: 'node ( Trigger )', c: NID.orange, x: 120 },
        { t: 'nodes ( Action )', c: NID.blue, x: 360 },
        { t: 'output : Results', c: NID.green, x: 600 },
      ];
      for (const l of labels) {
        s.text(l.t, { x: l.x, y: 0, size: 20, color: l.c, align: 'center' });
        s.arrowXY({ x: l.x, y: 36 }, { x: l.x, y: 150 }, l.c);
      }
    },
  },
  {
    id: 'recap-formula',
    name: 'Recap formula',
    build: s => s.text('Workflow : Trigger  +  Nodes  =  Output', { x: 400, y: 0, size: 48, align: 'center' }),
  },
  {
    id: 'strip-heading',
    name: 'Section heading (strip)',
    build: s =>
      s.row([{ text: 'Content Potential', color: NID.orange }, { text: '–  Pinterest & Reddit Method' }], {
        x: 0,
        y: 0,
        size: 30,
        dir: 'ltr',
      }),
  },
  {
    id: 'tag-chip',
    name: 'Tag chip',
    build: s => s.chip('السفر والسياحة (Travel)', 0, 0),
  },
  {
    id: 'chip-column',
    name: 'Category + chips',
    build: s => {
      s.text('السفر ونمط الحياة', { x: 110, y: 0, size: 20, color: NID.blue, align: 'center' });
      ['السفر والسياحة (Travel)', 'الرحالة الرقميون (Nomad)', 'العمل عن بُعد (Remote)', 'الرياضة (Sports)'].forEach(
        (t, i) => s.chip(t, 0, 44 + i * 44),
      );
    },
  },
  {
    id: 'step-flow',
    name: 'Step flow (right to left)',
    build: s => {
      const labels = ['1 - Trigger', '2 - Action', '3 - Output'];
      const boxes = labels.map((label, i) =>
        s.rect({ x: 560 - i * 280, y: 0, w: 200, h: 90 }, { label, fill: NID.pastel[i], rounded: true, size: 22 }),
      );
      boxes.slice(1).forEach((b, i) => s.connect(boxes[i], b));
    },
  },
  {
    id: 'funnel',
    name: 'Funnel',
    build: s => {
      const bars = [
        { label: 'الزوار', w: 420, fill: NID.blue },
        { label: 'المهتمون', w: 320, fill: NID.orange },
        { label: 'العملاء', w: 220, fill: NID.green },
      ];
      bars.forEach((b, i) =>
        s.rect(
          { x: (420 - b.w) / 2, y: i * 70, w: b.w, h: 56 },
          { label: b.label, fill: b.fill, stroke: b.fill, textColor: '#ffffff', size: 22 },
        ),
      );
    },
  },
  {
    id: 'tool-row',
    name: 'Tool + description',
    build: s => {
      s.placeholder({ x: 640, y: 0, w: 70, h: 70 }, 'logo', 14);
      s.row([{ text: ': Trends -', color: NID.blue }, { text: 'يساعدكم على معرفة ما إذا كان الجمهور مهتمًا بالمجال.' }], {
        x: 620,
        y: 20,
        size: 20,
      });
    },
  },
  {
    id: 'slide-frame',
    name: 'Slide frame (numbered)',
    build: s => s.frame('1 - عنوان الشريحة', { x: 0, y: 0, w: 1600, h: 900 }, s.els.length),
  },
];

export const NID_PACK_ID = 'nid-academy';
export const NID_ITEM_IDS = PIECES.map(p => `nid-${p.id}`);

/** Nid Academy pieces for the shape library. Each piece is grouped so it moves as one. */
export function buildNidLibrary(): LibraryItem[] {
  return PIECES.map(p => {
    const s = new Sketch();
    p.build(s);
    if (p.id !== 'slide-frame' && s.els.length > 1) s.group(0);
    return {
      id: `nid-${p.id}`,
      status: 'published' as const,
      name: p.name,
      created: 1700000000000,
      elements: s.els,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

type Run = { text: string; color?: string };
type Align = 'left' | 'right';
type Dir = 'rtl' | 'ltr';

/** Rough word wrap: Nunito averages about half the font size per character. */
function wrap(text: string, maxWidth: number, size: number): string {
  const perLine = Math.max(8, Math.floor(maxWidth / (size * 0.5)));
  return text
    .split('\n')
    .map(line => {
      const out: string[] = [];
      let cur = '';
      for (const word of line.split(/\s+/).filter(Boolean)) {
        if (cur && `${cur} ${word}`.length > perLine) {
          out.push(cur);
          cur = word;
        } else cur = cur ? `${cur} ${word}` : word;
      }
      if (cur) out.push(cur);
      return out.join('\n');
    })
    .join('\n');
}

/** Split a line so `term` gets its own colour ("1 - ما هو الـ" + blue "Workflow" + "؟"). */
function highlight(text: string, term: string | undefined, color: string): Run[] {
  const i = term ? text.indexOf(term) : -1;
  if (!term || i < 0) return [{ text }];
  return [
    { text: text.slice(0, i).trim() },
    { text: term, color },
    { text: text.slice(i + term.length).trim() },
  ].filter(r => r.text);
}

/** Positions of 1–3 screenshot callouts, as fractions of the screenshot width. */
const CALLOUT_AT = [[0.5], [0.3, 0.7], [0.18, 0.5, 0.82]];
const CALLOUT_COLORS = [NID.orange, NID.blue, NID.green];

/** Light fills for cards (Excalidraw's palette, lighter than NID.pastel). */
const CARD_FILLS = ['#e7f5ff', '#ebfbee', '#fff9db', '#f3f0ff', '#fff0f6', '#fff4e6'];
const CARD_STROKES = [NID.blue, NID.green, NID.orange, NID.violet, NID.red, NID.orange];

type Card = { fill: string; stroke?: string; dashed?: boolean; draw: (ax: number, y: number, w: number) => void };

/**
 * Lay cards out in rows of `cols`, in reading order (right to left when rtl).
 * Each card draws its content at (ax = text anchor edge, y, inner width); boxes
 * are then drawn behind with equal heights per row. Returns the bottom.
 */
function cardGrid(
  s: Sketch,
  cards: Card[],
  o: { L: number; R: number; y: number; rtl: boolean; cols: number; gap: number; pad: number },
): number {
  const colW = (o.R - o.L - (o.cols - 1) * o.gap) / o.cols;
  let y = o.y;
  for (let r = 0; r < cards.length; r += o.cols) {
    const row = cards.slice(r, r + o.cols).map((card, i) => {
      const x = o.rtl ? o.R - colW - i * (colW + o.gap) : o.L + i * (colW + o.gap);
      const start = s.els.length;
      card.draw(o.rtl ? x + colW - o.pad : x + o.pad, y + o.pad, colW - 2 * o.pad);
      const end = s.els.length > start ? bottom(s.els.slice(start)) : y;
      return { card, x, start, end };
    });
    const h = Math.max(...row.map(m => m.end)) - y + o.pad;
    // Insert from the last card back, so earlier indices stay valid.
    for (const m of [...row].reverse()) {
      s.insertBox(m.start, { x: m.x, y, w: colW, h }, { fill: m.card.fill, stroke: m.card.stroke, dashed: m.card.dashed });
    }
    y += h + o.gap * 0.6;
  }
  return y - o.gap * 0.6;
}

/**
 * Style A: one tall lesson page at n8n-course scale (title 172px, body 50px).
 * `rtl` anchors everything on the right edge, as in the Arabic boards.
 */
export function buildNidLessonFrom(c: NidLessonContent, rtl = true): El[] {
  const s = new Sketch();
  const L = 0;
  const R = 2600;
  const W = R - L;
  const ax = rtl ? R : L;
  const align: Align = rtl ? 'right' : 'left';
  const dir: Dir = rtl ? 'rtl' : 'ltr';
  const grid = (cards: Card[], y: number, cols: number) => cardGrid(s, cards, { L, R, y, rtl, cols, gap: 100, pad: 60 });
  let y = 0;

  s.row([...(c.unitLabel ? [{ text: c.unitLabel, color: NID.orange }] : []), { text: c.title }], {
    x: ax,
    y,
    size: 172,
    dir,
  });
  y += 420;
  if (c.sections.length) {
    const agenda = s.text(c.sections.map(sec => sec.heading).join('\n\n'), { x: ax, y, size: 61, align });
    y = bottom([agenda]) + 400;
  }

  for (const sec of c.sections) {
    s.row(highlight(sec.heading, sec.term, NID.blue), { x: ax, y, size: 72, dir });
    s.line({ x: ax, y: y + 125 }, { x: rtl ? ax - 260 : ax + 260, y: y + 125 }, NID.orange, 6);
    y += 220;

    if (sec.text) {
      const p = s.text(wrap(sec.text, W, 50), { x: ax, y, size: 50, align });
      y = bottom([p]) + 80;
    }

    if (sec.simply) {
      if (`${c.simplyLabel} ${sec.simply}`.length <= 80) {
        s.row([{ text: c.simplyLabel, color: NID.orange }, { text: sec.simply }], { x: ax, y, size: 50, dir });
        y += 160;
      } else {
        s.text(c.simplyLabel, { x: ax, y, size: 50, color: NID.orange, align });
        const p = s.text(wrap(sec.simply, W, 50), { x: ax, y: y + 90, size: 50, align });
        y = bottom([p]) + 100;
      }
    }

    if (sec.callouts?.length) {
      y += 60;
      const shotW = 2000;
      const shotX = rtl ? R - shotW - 300 : L + 300;
      const at = CALLOUT_AT[Math.min(sec.callouts.length, 3) - 1];
      sec.callouts.slice(0, 3).forEach((label, i) => {
        const cx = shotX + shotW * at[i];
        s.text(label, { x: cx, y, size: 40, color: CALLOUT_COLORS[i], align: 'center' });
        s.arrowXY({ x: cx, y: y + 70 }, { x: cx, y: y + 230 }, CALLOUT_COLORS[i]);
      });
      s.placeholder({ x: shotX, y: y + 190, w: shotW, h: 950 }, c.screenshotLabel, 48);
      y += 190 + 950 + 140;
    }

    if (sec.points?.length) {
      // Defined terms as cards, two per row.
      y = grid(
        sec.points.map((pt, i) => ({
          fill: CARD_FILLS[i % CARD_FILLS.length],
          stroke: CARD_STROKES[i % CARD_STROKES.length],
          draw: (x, cy, w) => {
            const t = s.text(wrap(pt.term, w, 56), { x, y: cy, size: 56, color: NID.orange, align });
            s.text(wrap(pt.text, w, 42), { x, y: bottom([t]) + 30, size: 42, align });
          },
        })),
        y,
        sec.points.length === 1 ? 1 : 2,
      ) + 140;
    }

    if (sec.compare) {
      const cols = [sec.compare.left, sec.compare.right];
      y = grid(
        cols.map((col, i) => ({
          fill: CARD_FILLS[i === 0 ? 0 : 5],
          stroke: i === 0 ? NID.blue : NID.orange,
          draw: (x, cy, w) => {
            const t = s.text(wrap(col.title, w, 58), { x, y: cy, size: 58, color: i === 0 ? NID.blue : NID.orange, align });
            s.text(col.items.map(it => wrap(`• ${it}`, w, 42)).join('\n'), { x, y: bottom([t]) + 40, size: 42, align });
          },
        })),
        y,
        2,
      ) + 140;
    }

    if (sec.steps?.length) {
      y += 40;
      const n = sec.steps.length;
      const gap = n > 4 ? 140 : 220;
      const w = Math.min(560, (W - (n - 1) * gap) / n);
      const size = w < 450 ? 40 : 52;
      // Number the steps unless the AI already did ("1 - …").
      const labels = sec.steps.map((st, i) => wrap(/^\d/.test(st.label) ? st.label : `${i + 1} - ${st.label}`, w - 40, size));
      // Boxes grow to fit the longest label.
      const h = Math.max(200, Math.max(...labels.map(l => l.split('\n').length)) * size * 1.3 + 70);
      let below = y + h;
      const boxes = labels.map((label, i) => {
        const bx = rtl ? R - w - i * (w + gap) : L + i * (w + gap);
        const text = sec.steps![i].text;
        if (text) {
          const t = s.text(wrap(text, w, 34), { x: bx + w / 2, y: y + h + 40, size: 34, align: 'center' });
          below = Math.max(below, bottom([t]));
        }
        return s.rect({ x: bx, y, w, h }, { label, fill: NID.pastel[i % NID.pastel.length], rounded: true, size });
      });
      boxes.slice(1).forEach((b, i) => s.connect(boxes[i], b));
      y = below + 140;
    }

    if (sec.example) {
      y = grid(
        [
          {
            fill: '#fff9db',
            stroke: NID.orange,
            draw: (x, cy, w) => {
              s.text(c.exampleLabel, { x, y: cy, size: 50, color: NID.orange, align });
              s.text(wrap(sec.example!, w, 46), { x, y: cy + 90, size: 46, align });
            },
          },
        ],
        y,
        1,
      ) + 120;
    }

    if (sec.tip) {
      y = grid(
        [
          {
            fill: '#e7f5ff',
            stroke: NID.blue,
            dashed: true,
            draw: (x, cy, w) => {
              s.text(c.tipLabel, { x, y: cy, size: 50, color: NID.blue, align });
              s.text(wrap(sec.tip!, w, 46), { x, y: cy + 90, size: 46, align });
            },
          },
        ],
        y,
        1,
      ) + 120;
    }

    y += 260;
  }

  if (c.formula) {
    const start = s.els.length;
    s.text(c.formula, { x: L + W / 2, y: y + 80, size: c.formula.length > 40 ? 96 : 143, align: 'center' });
    s.boxBehind(start, { pad: 90, stroke: NID.orange, strokeWidth: 4, fill: '#fff9db' });
  }
  return s.els;
}

/** Style A with placeholder content (Templates screen). */
export const buildNidLesson = () => buildNidLessonFrom(DEFAULT_NID_LESSON, true);

const CHIP_COLORS = [NID.green, NID.violet, NID.blue, NID.red, NID.orange];
const FUNNEL_COLORS = [NID.blue, NID.orange, NID.green, NID.violet, NID.red];

/**
 * Style B: slide-like frames side by side (right to left when `rtl`), each a
 * numbered frame, so they present in order. Slide 1 is the intro + agenda.
 * A frame grows taller when its content does not fit.
 */
export function buildNidStripFrom(c: NidStripContent, rtl = true): El[] {
  const s = new Sketch();
  const W = 1600;
  const H = 900;
  const GAP = 240;
  const pad = 90;
  const inner = W - 2 * pad;
  const align: Align = rtl ? 'right' : 'left';
  const dir: Dir = rtl ? 'rtl' : 'ltr';
  const slideX = (n: number) => (rtl ? -1 : 1) * (n - 1) * (W + GAP);

  const slide = (n: number, name: string, draw: (x0: number, L: number, R: number, ax: number) => void) => {
    const start = s.els.length;
    const x0 = slideX(n);
    const L = x0 + pad;
    const R = x0 + W - pad;
    draw(x0, L, R, rtl ? R : L);
    const contentBottom = s.els.length > start ? bottom(s.els.slice(start)) : 0;
    s.frame(`${n} - ${name}`, { x: x0, y: 0, w: W, h: Math.max(H, contentBottom + 70) }, start);
  };

  slide(1, rtl ? 'مقدمة' : 'Intro', (x0, _L, _R, ax) => {
    s.text(wrap(c.title, inner, 56), { x: x0 + W / 2, y: 150, size: 56, color: NID.blue, align: 'center' });
    if (c.subtitle) s.text(c.subtitle, { x: x0 + W / 2, y: 250, size: 34, align: 'center' });
    s.line({ x: x0 + W / 2 - 90, y: 320 }, { x: x0 + W / 2 + 90, y: 320 }, NID.orange, 5);
    if (c.intro) s.text(c.intro, { x: ax, y: 400, size: 36, color: NID.orange, align });
    const sep = c.slides.length > 5 ? '\n' : '\n\n';
    s.text(c.slides.map((sl, i) => `${i + 1} - ${sl.heading}`).join(sep), { x: ax, y: 480, size: 26, align });
  });

  c.slides.forEach((sl, idx) => {
    slide(idx + 2, sl.name, (x0, L, R, ax) => {
      s.row(
        [
          { text: sl.heading, color: NID.orange },
          ...(sl.subheading ? [{ text: rtl ? `${sl.subheading}  –` : `–  ${sl.subheading}` }] : []),
        ],
        { x: ax, y: 80, size: 34, dir },
      );
      s.line({ x: ax, y: 140 }, { x: rtl ? ax - 120 : ax + 120, y: 140 }, NID.orange, 4);
      let top = 175;
      if (sl.text && sl.layout !== 'definition') {
        const t = s.text(wrap(sl.text, inner, 24), { x: ax, y: 180, size: 24, align });
        top = bottom([t]) + 50;
      }
      const items = sl.items;
      const n = items.length;
      const grid = (cards: Card[], y: number, cols: number, cardPad = 28) =>
        cardGrid(s, cards, { L, R, y, rtl, cols, gap: 50, pad: cardPad });

      if (sl.layout === 'tree') {
        const root = s.rect({ x: x0 + W / 2 - 170, y: top + 30, w: 340, h: 72 }, {
          label: wrap(sl.root ?? sl.heading, 300, 24),
          fill: NID.ink,
          stroke: NID.ink,
          textColor: '#ffffff',
          size: 24,
          rounded: true,
        });
        const gap = 50;
        const w = Math.min(300, (inner - (n - 1) * gap) / n);
        const total = n * w + (n - 1) * gap;
        const start = x0 + W / 2 - total / 2;
        const cy = top + 250;
        items.forEach((it, i) => {
          const bx = rtl ? start + total - w - i * (w + gap) : start + i * (w + gap);
          const child = s.rect({ x: bx, y: cy, w, h: 84 }, {
            label: wrap(it.label, w - 30, 22),
            fill: NID.pastel[i % NID.pastel.length],
            rounded: true,
            size: 22,
          });
          s.connect(root, child, NID.ink, 'vertical');
          if (it.text) s.text(wrap(it.text, w, 18), { x: bx + w / 2, y: cy + 104, size: 18, align: 'center' });
        });
      } else if (sl.layout === 'cards') {
        grid(
          items.map((it, i) => ({
            fill: CARD_FILLS[i % CARD_FILLS.length],
            stroke: CARD_STROKES[i % CARD_STROKES.length],
            draw: (x, y, w) => {
              const t = s.text(wrap(`${i + 1} - ${it.label}`, w, 26), { x, y, size: 26, color: CARD_STROKES[i % CARD_STROKES.length], align });
              if (it.text) s.text(wrap(it.text, w, 20), { x, y: bottom([t]) + 14, size: 20, align });
            },
          })),
          top + 10,
          n <= 2 ? n : n === 3 ? 3 : 2,
        );
      } else if (sl.layout === 'tools') {
        const rowH = Math.min(150, (H - 30 - top) / n);
        const logo = Math.min(84, rowH - 16);
        const labelOf = (it: (typeof items)[number]) => (rtl ? `: ${it.label} -` : `${it.label} :`);
        // One style for the whole slide: every row on one line only when all of them fit.
        const oneLine = items.every(it => !it.text || `${labelOf(it)} ${it.text}`.length <= 70);
        items.forEach((it, i) => {
          const y = top + 10 + i * rowH;
          s.placeholder({ x: rtl ? R - logo : L, y, w: logo, h: logo }, 'logo', 14);
          const tx = rtl ? R - logo - 30 : L + logo + 30;
          const label = labelOf(it);
          if (!it.text || oneLine) {
            s.row([{ text: label, color: NID.blue }, ...(it.text ? [{ text: it.text }] : [])], { x: tx, y: y + logo / 2 - 16, size: 24, dir });
          } else {
            s.text(it.label, { x: tx, y, size: 24, color: NID.blue, align });
            s.text(wrap(it.text, inner - logo - 40, 20), { x: tx, y: y + 36, size: 20, align });
          }
        });
      } else if (sl.layout === 'chips') {
        const colW = Math.min(350, inner / n);
        items.forEach((it, i) => {
          const cx = rtl ? R - colW / 2 - i * colW : L + colW / 2 + i * colW;
          const color = CHIP_COLORS[i % CHIP_COLORS.length];
          s.text(wrap(it.label, colW - 30, 24), { x: cx, y: top + 20, size: 24, color, align: 'center' });
          (it.chips ?? []).forEach((chip, j) => s.chip(chip, cx - (colW - 50) / 2, top + 80 + j * 62, 16, colW - 50));
        });
      } else if (sl.layout === 'compare') {
        grid(
          items.slice(0, 2).map((it, i) => ({
            fill: CARD_FILLS[i === 0 ? 0 : 5],
            stroke: i === 0 ? NID.blue : NID.orange,
            draw: (x, y, w) => {
              const t = s.text(wrap(it.label, w, 28), { x, y, size: 28, color: i === 0 ? NID.blue : NID.orange, align });
              const points = it.chips?.length ? it.chips : it.text ? [it.text] : [];
              if (points.length) s.text(points.map(pt => wrap(`• ${pt}`, w, 21)).join('\n'), { x, y: bottom([t]) + 20, size: 21, align });
            },
          })),
          top + 10,
          2,
          36,
        );
      } else if (sl.layout === 'funnel') {
        const cx = rtl ? R - 330 : L + 330;
        const barH = Math.min(78, (H - 60 - top) / n - 14);
        items.forEach((it, i) => {
          const w = 660 - i * (360 / Math.max(1, n - 1));
          const y = top + 20 + i * (barH + 14);
          const color = FUNNEL_COLORS[i % FUNNEL_COLORS.length];
          s.rect({ x: cx - w / 2, y, w, h: barH }, { label: wrap(it.label, w - 30, 22), fill: color, stroke: color, textColor: '#ffffff', size: 22 });
          if (it.text) {
            const tx = rtl ? cx - 360 : cx + 360;
            s.text(wrap(it.text, inner - 720, 19), { x: tx, y: y + 8, size: 19, align });
          }
        });
      } else if (sl.layout === 'definition') {
        const bottomOfCard = grid(
          [
            {
              fill: '#fff9db',
              stroke: NID.orange,
              draw: (x, y, w) => {
                const t = s.text(wrap(sl.root ?? sl.heading, w, 40), { x, y, size: 40, color: NID.blue, align });
                if (sl.text) s.text(wrap(sl.text, w, 24), { x, y: bottom([t]) + 24, size: 24, align });
              },
            },
          ],
          top + 10,
          1,
          44,
        );
        if (n) {
          grid(
            items.map((it, i) => ({
              fill: CARD_FILLS[i % CARD_FILLS.length],
              stroke: CARD_STROKES[i % CARD_STROKES.length],
              draw: (x, y, w) => {
                const t = s.text(wrap(it.label, w, 22), { x, y, size: 22, color: CARD_STROKES[i % CARD_STROKES.length], align });
                if (it.text) s.text(wrap(it.text, w, 18), { x, y: bottom([t]) + 10, size: 18, align });
              },
            })),
            bottomOfCard + 50,
            Math.min(n, 3),
            22,
          );
        }
      } else {
        // steps
        const gap = 70;
        const w = Math.min(280, (inner - (n - 1) * gap) / n);
        const y = top + 30;
        const labels = items.map((it, i) => wrap(`${i + 1} - ${it.label}`, w - 30, 24));
        const h = Math.max(90, Math.max(...labels.map(l => l.split('\n').length)) * 24 * 1.3 + 40);
        const boxes = items.map((it, i) => {
          const bx = rtl ? R - w - i * (w + gap) : L + i * (w + gap);
          if (it.text) s.text(wrap(it.text, w, 18), { x: bx + w / 2, y: y + h + 20, size: 18, align: 'center' });
          return s.rect({ x: bx, y, w, h }, {
            label: labels[i],
            fill: NID.pastel[i % NID.pastel.length],
            rounded: true,
            size: 24,
          });
        });
        boxes.slice(1).forEach((b, i) => s.connect(boxes[i], b));
      }
    });
  });

  return s.els;
}

/** Style B with placeholder content (Templates screen). */
export const buildNidStrip = () => buildNidStripFrom(DEFAULT_NID_STRIP, true);
