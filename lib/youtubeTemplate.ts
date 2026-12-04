import { getCommonBounds } from '@excalidraw/excalidraw';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import { Sketch } from '@/lib/nidStyle';
import type { HandoutBlock, HandoutContent, HandoutRun } from '@/lib/courseContent';

/**
 * "Video Course Handout": the user's Arabic course handouts for their videos
 * (my-templates/Presentation .pdf), rebuilt as a board. A clean document look,
 * not hand-drawn: right-aligned Arabic, every term written "Arabic - English",
 * with the English part kept in Latin script.
 *  - copper label boxes with white text for the main sections ("محتوى الدورة :")
 *  - navy term headings ("ذاكرة الأداة - Memory :") followed by a paragraph
 *  - dark red for brand and key names inside sentences, the "مثال" markers
 *    and the sub-level headings, and the XML tags of the prompt example
 *  - a table of contents with ❖ ➢ ■ levels, a pricing table, a screenshot
 *    with red dotted callouts, a pastel tree, and a bad/good prompt pair
 *
 * It is drawn from content (`HandoutContent`, lib/courseContent.ts): a cover
 * with a contents list made from the pages, then one numbered frame per page,
 * each a list of blocks. The Templates screen draws `DEFAULT_HANDOUT`; the AI
 * writes its own content with as many pages and blocks as the subject needs,
 * so the course follows the subject while the look stays the handout's.
 * `rtl: false` lays it out left to right for other languages.
 */

type El = ExcalidrawElement;
type Run = { text: string; color?: string };

const C = {
  ink: '#1e1e1e',
  soft: '#495057',
  copper: '#ad6a2c',
  navy: '#1f3f8a',
  red: '#9a1b10',
  callout: '#e03131',
  rule: '#ced4da',
  faint: '#e9ecef',
  gray: '#868e96',
  // Tree tones, sampled from the handout's diagram.
  root: { fill: '#f1f1fd', stroke: '#9693d1', text: '#3c3a8c' },
  simple: { fill: '#e9f6f1', stroke: '#7ca99c', text: '#245a4c' },
  advanced: { fill: '#f9f0ec', stroke: '#bf8d79', text: '#7c3f22' },
} as const;
const TREE_TONES = [C.simple, C.advanced, C.root];

/** Page column; frames get PAD around it, so L - PAD must stay above 0. */
const L = 200;
const R = 1700;
const W = R - L;
const PAD = 90;

const SIZE = { label: 34, term: 32, body: 27, toc: 26, small: 22 };

const bottom = (els: El[]) => getCommonBounds(els)[3];
const last = (s: Sketch, from: number) => bottom(s.els.slice(from));
const runColor = (c?: 'red' | 'navy') => (c === 'red' ? C.red : c === 'navy' ? C.navy : undefined);

/** Estimated width: Arabic glyphs average about 0.36 of the font size and Latin ones about 0.52; a margin is added. */
const textW = (text: string, size: number) =>
  [...text].reduce((w, ch) => w + (/[؀-ۿ]/.test(ch) ? 0.4 : 0.58), 0) * size;

/** Word wrap by estimated width. */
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

/** "Arabic - English :" → the Arabic part and the Latin part (shown in navy in the contents). */
function splitTerm(text: string): [string, string | undefined] {
  const m = /^(.*\S)\s+[-–]\s+([A-Za-z][^؀-ۿ]*?)\s*:?\s*$/.exec(text.trim());
  return m ? [`${m[1]} -`, m[2].trim()] : [text.replace(/\s*:\s*$/, ''), undefined];
}

/* --------------------------------- drawing -------------------------------- */

/** Draws one handout in a direction. `x(indent)` is the reading edge moved inwards by `indent`. */
class Handout {
  s = new Sketch(0);
  constructor(private rtl: boolean, private exampleWord: string) {}
  private get align(): 'left' | 'right' {
    return this.rtl ? 'right' : 'left';
  }
  private x(indent = 0) {
    return this.rtl ? R - indent : L + indent;
  }
  /** The usable width from an indent to the far edge. */
  private w(indent = 0) {
    return W - indent;
  }

  /** Copper box with white text. Returns the y below it. */
  label(y: number, text: string): number {
    const start = this.s.els.length;
    this.s.text(text, { x: this.x(16), y: y + 10, size: SIZE.label, color: '#ffffff', align: this.align });
    this.s.boxBehind(start, { pad: 12, fill: C.copper, stroke: C.copper, strokeWidth: 1, square: true });
    return last(this.s, start) + 50;
  }

  /** One line or block in a single colour. Returns the y below it. */
  line(y: number, text: string, o: { size?: number; color?: string; indent?: number; gap?: number } = {}): number {
    const start = this.s.els.length;
    this.s.text(text, { x: this.x(o.indent), y, size: o.size ?? SIZE.body, color: o.color ?? C.ink, align: this.align });
    return last(this.s, start) + (o.gap ?? 22);
  }

  para(y: number, text: string, o: { indent?: number; size?: number; gap?: number } = {}): number {
    const size = o.size ?? SIZE.body;
    return this.line(y, wrap(text, this.w(o.indent), size), { indent: o.indent, size, gap: o.gap ?? 44 });
  }

  /** One line with coloured words; too long for one line, it becomes a plain paragraph. */
  runs(y: number, parts: Run[], o: { indent?: number; size?: number; gap?: number } = {}): number {
    const size = o.size ?? SIZE.body;
    const all = parts.map(p => p.text).join(' ');
    if (textW(all, size) > this.w(o.indent)) return this.para(y, all, { indent: o.indent, size, gap: o.gap });
    const made = this.s.row(parts, { x: this.x(o.indent), y, size, dir: this.rtl ? 'rtl' : 'ltr' });
    return bottom(made) + (o.gap ?? 22);
  }

  dash(y: number, indent: number, color: string = C.ink) {
    this.s.text('-', { x: this.x(indent), y, size: SIZE.term, color, align: this.align });
  }

  /** Term heading and its definition. */
  term(y: number, heading: string, text: string, o: { indent?: number; color?: string } = {}): number {
    const indent = o.indent ?? 0;
    y = this.line(y, wrap(heading, this.w(indent), SIZE.term), { indent, size: SIZE.term, color: o.color ?? C.navy, gap: 18 });
    return text ? this.para(y, text, { indent }) : y + 26;
  }

  /** A bulleted use case: "-" + navy term, its text, and a red example marker. */
  caseItem(y: number, heading: string, text: string, example?: string): number {
    this.dash(y, 0);
    y = this.line(y, wrap(heading, this.w(40), SIZE.term), { indent: 40, size: SIZE.term, color: C.navy, gap: 16 });
    if (text) y = this.para(y, text, { indent: 40, gap: 10 });
    if (!example) return this.line(y, this.exampleWord, { indent: 40, size: SIZE.body, color: C.red, gap: 44 });
    return this.runs(y, [{ text: `${this.exampleWord} :`, color: C.red }, { text: example }], { indent: 40, gap: 44 });
  }

  list(y: number, items: string[]): number {
    for (const it of items) {
      this.s.text('•', { x: this.x(0), y, size: SIZE.body, align: this.align });
      y = this.para(y, it, { indent: 36, gap: 12 });
    }
    return y + 30;
  }

  table(y: number, rows: string[][]): number {
    const cols = rows[0].length;
    // Column widths follow the longest text in each column.
    const need = Array.from({ length: cols }, (_, c) => Math.max(...rows.map(r => textW(r[c] ?? '', SIZE.small))) + 40);
    const scale = W / need.reduce((a, b) => a + b, 0);
    const widths = need.map(n => Math.max(160, n * scale));
    const fix = W / widths.reduce((a, b) => a + b, 0);
    const ws = widths.map(w => w * fix);
    const edges: number[] = [];
    ws.reduce((off, w) => (edges.push(off), off + w), 0);
    rows.forEach((cells, r) => {
      const start = this.s.els.length;
      cells.forEach((cell, c) => {
        const size = r === 0 ? SIZE.small : c === 0 ? 25 : SIZE.small;
        if (!cell) return;
        this.s.text(wrap(cell, ws[c] - 40, size), { x: this.x(edges[c] + 10), y, size, color: r === 0 ? C.soft : C.ink, align: this.align });
      });
      const drawn = this.s.els.length > start ? last(this.s, start) : y;
      y = Math.max(drawn, y + (r === 0 ? SIZE.small : 25)) + 26;
      this.s.line({ x: L, y }, { x: R, y }, r === 0 ? C.rule : C.faint, r === 0 ? 2 : 1);
      y += 28;
    });
    return y + 16;
  }

  /** A screenshot placeholder with labels above it, each pointing at a red dotted box. */
  screenshot(y: number, label: string, callouts: string[]): number {
    const shot = { x: L + 100, y: y + (callouts.length ? 150 : 0), w: W - 200, h: 640 };
    this.s.placeholder(shot, label, 30);
    const n = callouts.length;
    const slot = (shot.w - 60) / Math.max(1, n);
    callouts.forEach((name, i) => {
      const k = this.rtl ? n - 1 - i : i;
      const b = { x: shot.x + 30 + k * slot + 15, y: shot.y + 30 + (i % 2) * 60, w: slot - 30, h: i % 2 ? 220 : 160 };
      this.s.rect(b, { stroke: C.callout, dotted: true, strokeWidth: 2 });
      const cx = b.x + b.w / 2;
      this.s.text(wrap(name, slot - 20, SIZE.term), { x: cx, y, size: SIZE.term, align: 'center' });
      this.s.arrowXY({ x: cx, y: y + 54 }, { x: cx, y: b.y - 10 }, C.callout);
    });
    return shot.y + shot.h + 90;
  }

  /** A pastel tree: root, its groups and their leaves, centred. */
  tree(y: number, root: string, groups: { label: string; leaves: string[] }[]): number {
    type Tone = { fill: string; stroke: string; text: string };
    const node = (cx: number, top: number, w: number, text: string, tone: Tone) => {
      this.s.rect({ x: cx - w / 2, y: top, w, h: 96 }, { label: wrap(text, w - 30, 23), fill: tone.fill, stroke: tone.stroke, textColor: tone.text, rounded: true, size: 23, strokeWidth: 1 });
      return { cx, top, bottom: top + 96, w };
    };
    const link = (from: { cx: number; bottom: number; w: number }, to: { cx: number; top: number }, i: number, n: number) => {
      const spread = n > 1 ? (i / (n - 1) - 0.5) * from.w * 0.6 : 0;
      this.s.line({ x: from.cx + spread, y: from.bottom }, { x: to.cx, y: to.top }, '#adb5bd', 1);
    };
    const gap = 26;
    const groupGap = 80;
    const total = groups.reduce((n, g) => n + Math.max(1, g.leaves.length), 0);
    const leafW = Math.min(250, (W - (total - groups.length) * gap - (groups.length - 1) * groupGap) / total);
    const ordered = this.rtl ? [...groups].reverse() : groups;
    const r = node(L + W / 2, y, Math.min(440, W * 0.4), root, C.root);
    // Centre the whole row of leaves under the page.
    const spans = ordered.map(g => Math.max(1, g.leaves.length) * leafW + (Math.max(1, g.leaves.length) - 1) * gap);
    const rowW = spans.reduce((a, b) => a + b, 0) + (ordered.length - 1) * groupGap;
    let x = L + (W - rowW) / 2;
    ordered.forEach((g, gi) => {
      const tone = TREE_TONES[(this.rtl ? groups.length - 1 - gi : gi) % TREE_TONES.length];
      const span = spans[gi];
      const gnode = node(x + span / 2, y + 220, Math.min(340, Math.max(span, 220)), g.label, tone);
      link(r, gnode, gi, ordered.length);
      const leaves = this.rtl ? [...g.leaves].reverse() : g.leaves;
      leaves.forEach((t, i) => link(gnode, node(x + leafW / 2 + i * (leafW + gap), y + 440, leafW, t, tone), i, leaves.length));
      x += span + groupGap;
    });
    return y + 440 + 96 + 70;
  }

  /** A bad instruction, a good one, the good one's skeleton and a filled example. */
  prompt(y: number, b: Extract<HandoutBlock, { type: 'prompt' }>): number {
    const ex = `${this.exampleWord} :`;
    if (b.badTitle) {
      this.dash(y, 0);
      y = this.term(y, b.badTitle, b.badText, { indent: 40, color: C.ink });
      if (b.badExample) y = this.runs(y, [{ text: ex, color: C.red }, { text: b.badExample }], { indent: 40, size: 28, gap: 60 });
    }
    if (b.goodTitle) {
      this.dash(y, 0);
      y = this.term(y, b.goodTitle, b.goodText, { indent: 40, color: C.ink });
    }
    if (!b.tags.length) return y;
    y = this.line(y, ex, { indent: 40, size: 28, color: C.red, gap: 30 });
    // The empty skeleton, always left to right.
    const skeleton = this.s.text(b.tags.map(t => `<${t.tag}>.............</${t.tag}>`).join('\n\n'), { x: L + 260, y, size: 28, align: 'left' });
    y = bottom([skeleton]) + 90;
    // A filled example in a light box.
    const start = this.s.els.length;
    for (const t of b.tags) {
      y = this.line(y, `<${t.tag}>`, { indent: 200, size: SIZE.small + 2, color: C.red, gap: 8 });
      y = this.line(y, wrap(t.text, W - 400, SIZE.small), { indent: 200, size: SIZE.small, gap: 8 });
      y = this.line(y, `</${t.tag}>`, { indent: 200, size: SIZE.small + 2, color: C.red, gap: 36 });
    }
    this.s.boxBehind(start, { pad: 40, fill: '#f8f9fa', stroke: C.rule, strokeWidth: 1 });
    return last(this.s, start) + 40;
  }

  /** Nesting under the last term: level 1 or 2 indents with a dash. */
  block(y: number, b: HandoutBlock): number {
    switch (b.type) {
      case 'label':
        return this.label(y, b.text);
      case 'heading':
        return this.line(y, wrap(b.text, W, SIZE.term), { size: SIZE.term, color: b.color === 'navy' ? C.navy : C.red, gap: 18 });
      case 'paragraph':
        return this.para(y, b.text);
      case 'line':
        return this.runs(y, b.runs.map((r: HandoutRun) => ({ text: r.text, color: runColor(r.color) })), { gap: 44 });
      case 'term': {
        const level = b.level ?? 0;
        if (!level) return this.term(y, b.term, b.text);
        const indent = level === 1 ? 0 : 80;
        this.dash(y, indent, level === 1 ? C.navy : C.ink);
        return this.term(y, b.term, b.text, { indent: indent + 40, color: level === 1 ? C.navy : C.ink });
      }
      case 'case':
        return this.caseItem(y, b.term, b.text, b.example);
      case 'list':
        return this.list(y, b.items);
      case 'table':
        return this.table(y + 30, b.rows);
      case 'screenshot':
        return this.screenshot(y + 30, b.label, b.callouts);
      case 'tree':
        return this.tree(y + 60, b.root, b.groups);
      case 'prompt':
        return this.prompt(y, b);
    }
  }

  /** The cover: name and logo, the contents list and a picture. */
  cover(y: number, c: HandoutContent): number {
    const logo = 230;
    const nameSize = c.name.length > 14 ? 96 : 150;
    const nameW = textW(c.name, nameSize);
    const x0 = L + Math.max(0, (W - logo - 50 - nameW) / 2);
    // Logo, then the name beside it, centred, as on the handout's first page.
    this.s.placeholder({ x: x0, y, w: logo, h: logo }, c.logoLabel, 26);
    this.s.text(c.name, { x: x0 + logo + 50, y: y + (logo - nameSize * 1.25) / 2, size: nameSize, align: 'left' });
    y += logo + 220;

    const top = y;
    y = this.label(y, c.contentsLabel) + 20;
    const MARKERS = ['❖', '➢', '■'];
    const toc = contentsOf(c);
    toc.forEach((item, i) => {
      if (item.level === 0 && i > 0) y += 10;
      const parts: Run[] = [{ text: MARKERS[item.level] }, { text: item.text }];
      if (item.en) parts.push({ text: item.en, color: C.navy });
      y = this.runs(y, parts, { indent: 20 + item.level * 90, size: SIZE.toc, gap: 16 });
    });
    // The picture sits on the other side of the contents.
    const px = this.rtl ? L + 40 : R - 40 - 520;
    this.s.placeholder({ x: px, y: top + 160, w: 520, h: 560 }, c.pictureLabel, 26);
    return Math.max(y, top + 720);
  }
}

/** The contents list: each page's labels (level 0), its terms and cases (level 1, at most four per page). */
function contentsOf(c: HandoutContent) {
  const out: { level: 0 | 1 | 2; text: string; en?: string }[] = [];
  for (const p of c.pages) {
    let subs = 0;
    let top = false;
    for (const b of p.blocks) {
      if (b.type === 'label' || (b.type === 'heading' && !top)) {
        const [ar, en] = splitTerm(b.text);
        out.push({ level: top ? 1 : 0, text: ar, en });
        top = true;
      } else if ((b.type === 'term' || b.type === 'case') && subs < 4 && (b.type === 'case' || (b.level ?? 0) < 2)) {
        if (!top) {
          out.push({ level: 0, text: p.name });
          top = true;
        }
        const [ar, en] = splitTerm(b.term);
        out.push({ level: b.type === 'term' && b.level === 1 ? 2 : 1, text: ar, en });
        subs++;
      }
    }
    if (!top) out.push({ level: 0, text: p.name });
  }
  return out.slice(0, 24);
}

/** Moves the elements in [from, to) by (dx, dy). Arrow points are relative, so they follow. */
function shift(s: Sketch, from: number, to: number, dx: number, dy: number) {
  for (let i = from; i < to; i++) {
    const e = s.els[i];
    s.els[i] = { ...e, x: e.x + dx, y: e.y + dy } as El;
  }
}

export function buildHandoutFrom(c: HandoutContent, rtl = true): El[] {
  const h = new Handout(rtl, c.exampleWord);
  const s = h.s;
  const top = 200;
  const pages: [string, (y: number) => number][] = [
    [rtl ? 'الغلاف ومحتوى الدورة' : 'Cover and contents', y => h.cover(y, c)],
    ...c.pages.map(
      p =>
        [
          p.name,
          (y: number) => {
            let end = y;
            for (const b of p.blocks) end = h.block(end, b);
            return end - 30;
          },
        ] as [string, (y: number) => number],
    ),
  ];
  // Draw every page at the same spot in its own frame, then spread them in rows
  // of three, in reading order (page 1 at the top right when right to left).
  const COLS = 3;
  const GAP = 260;
  const step = W + 2 * PAD + GAP;
  const drawn = pages.map(([name, draw], i) => {
    const start = s.els.length;
    const end = draw(top);
    const hgt = end - top + 2 * PAD - 30;
    s.frame(`${i + 1} - ${name}`, { x: L - PAD, y: top - PAD, w: W + 2 * PAD, h: Math.max(hgt, 400) }, start);
    return { start, end: s.els.length, h: Math.max(hgt, 400) };
  });
  let rowY = 0;
  for (let r = 0; r < drawn.length; r += COLS) {
    const row = drawn.slice(r, r + COLS);
    row.forEach((p, i) => shift(s, p.start, p.end, (rtl ? COLS - 1 - i : i) * step, rowY));
    rowY += Math.max(...row.map(p => p.h)) + GAP;
  }
  return s.els;
}

/* --------------------------------- default -------------------------------- */

/** The handout's sample: an outline for a course on an AI tool, with placeholders. */
export const DEFAULT_HANDOUT: HandoutContent = {
  name: 'Tool Name',
  logoLabel: 'الشعار',
  contentsLabel: 'محتوى الدورة :',
  pictureLabel: 'ضع صورة أو شعار الأداة هنا',
  exampleWord: 'مثال',
  pages: [
    {
      name: 'مقدمة',
      blocks: [
        { type: 'label', text: 'اسم الأداة :' },
        {
          type: 'paragraph',
          text: 'هو مساعد ذكاء اصطناعي متعدد الاستخدامات. اكتب هنا تعريفاً قصيراً بالأداة: ما هي، وما المهام التي تؤديها، ولمن صُممت. سطران أو ثلاثة أسطر تكفي ليفهم المشاهد الفكرة قبل أن ننتقل إلى التفاصيل.',
        },
        {
          type: 'line',
          runs: [{ text: 'تم تطويرها من طرف شركة' }, { text: 'Company Name', color: 'red' }, { text: '، وتعمل كبرنامج دردشة تفاعلي مشابه لـ' }, { text: 'Assistant Name', color: 'red' }],
        },
        { type: 'label', text: 'الشركة المطورة :' },
        {
          type: 'paragraph',
          text: 'هي شركة تعمل في مجال الذكاء الاصطناعي. اذكر هنا من أسسها ومتى، وما هدفها، وما أشهر منتجاتها، ولماذا يهم المستخدم أن يعرف من يقف وراء الأداة.',
        },
        {
          type: 'paragraph',
          text: 'ماذا تستطيع الأداة أن تفعل؟ اذكر أهم قدراتها: كتابة النصوص، البرمجة، تحليل الملفات، إنشاء صفحات وتطبيقات تفاعلية... ثم اذكر ما لا تستطيع فعله حتى تكون توقعات المشاهد واضحة.',
        },
        { type: 'line', runs: [{ text: 'لأنها تعتمد على نماذج لغوية كبيرة' }, { text: '(LLM)', color: 'red' }, { text: 'مصممة للعمل على النصوص والكود.' }] },
      ],
    },
    {
      name: 'الأسعار',
      blocks: [
        { type: 'label', text: 'أسعار الخطط :' },
        {
          type: 'table',
          rows: [
            ['الخطة', 'السعر', 'لمن موجهة', 'أهم الميزات'],
            ['Free (مجاني)', '0 دولار', 'المبتدئين أو التجربة', 'استخدام أساسي مع حدود في عدد الرسائل'],
            ['Pro', '20$ شهريًا', 'المستخدمين اليوميين', 'استخدام أكبر، وصول أفضل للنماذج ومشاريع غير محدودة'],
            ['Max', 'يبدأ من 100$ شهريًا', 'المستخدمين المتقدمين جدًا', 'حدود استخدام كبيرة جدًا، أولوية وقت الضغط ووصول مبكر للميزات'],
            ['Team', '25$ لكل مستخدم', 'الفرق الصغيرة والمتوسطة', 'إدارة فريق، تعاون بين المستخدمين وأدوات مشاركة'],
            ['Enterprise', 'حسب الاتفاق', 'الشركات الكبيرة', 'أمان عالٍ، تحكم إداري متقدم ودعم مؤسسي كامل'],
          ],
        },
      ],
    },
    {
      name: 'الواجهة',
      blocks: [
        { type: 'label', text: 'نظرة عامة على الواجهة :' },
        { type: 'screenshot', label: 'ضع لقطة شاشة الواجهة هنا', callouts: ['Side Bar', 'Main Interface', 'incognito chat'] },
        {
          type: 'term',
          term: 'نموذج لغوي كبير - LLM - Large Language Model :',
          text: 'هو برنامج ذكاء اصطناعي متطور يعتمد على "التعلم العميق"، وتم تدريبه على كميات هائلة من النصوص والبيانات. يهدف إلى فهم اللغة البشرية، توليد النصوص، الترجمة، والإجابة على الأسئلة بأسلوب يحاكي طريقة تواصل البشر.',
        },
        {
          type: 'term',
          term: 'ذاكرة الأداة - Memory :',
          text: 'ميزة تسمح للأداة بالاحتفاظ بالمعلومات والتفاصيل من المحادثات السابقة وتذكرها، فتقدم إجابات أكثر تخصيصاً دون الحاجة إلى تكرار التعليمات في كل مرة.',
        },
        {
          type: 'term',
          term: 'روابط الأداة - Connectors :',
          text: 'أدوات ربط تسمح للأداة بالاتصال بمصادر بيانات أو تطبيقات خارجية بشكل آمن (مثل خدمات التخزين السحابي)، فتجيب اعتماداً على بياناتك الفعلية بدلاً من المعلومات التي تدربت عليها مسبقاً فقط.',
        },
      ],
    },
    {
      name: 'المميزات',
      blocks: [
        { type: 'label', text: 'أهم المميزات :' },
        {
          type: 'term',
          term: 'مشاريع الأداة - Projects :',
          text: 'مساحات عمل مخصصة (Workspaces) لتنظيم المحادثات حول موضوع أو هدف محدد. يمكنك رفع ملفات ومستندات خاصة بالمشروع، ووضع تعليمات مخصصة (Custom Instructions) تلتزم بها الأداة داخل هذا المشروع فقط.',
        },
        {
          type: 'term',
          term: 'مخرجات الأداة - Artifacts :',
          text: 'ميزة تتيح إنشاء وعرض محتوى تفاعلي ومنفصل مثل صفحات الويب والتطبيقات البسيطة والمستندات، بحيث يمكن معاينته والتفاعل معه مباشرة داخل الواجهة.',
        },
        {
          type: 'term',
          term: 'مهارات الأداة - Skills :',
          text: 'قدرات إضافية تمكّن الأداة من أداء مهام متخصصة تتجاوز توليد النصوص، مثل تحليل البيانات المعقدة وكتابة الأكواد وتشغيلها واستخراج المعلومات من الملفات الضخمة.',
        },
        {
          type: 'term',
          term: 'أنماط الأداة - Styles :',
          text: 'ميزة تتيح تخصيص أسلوب الاستجابة من حيث النبرة والصياغة، مثل اختيار أسلوب رسمي أو بسيط أو إبداعي، لتناسب طبيعة المحتوى واحتياجات المستخدم.',
        },
      ],
    },
    {
      name: 'كيفية الاستخدام',
      blocks: [
        { type: 'label', text: 'كيفية الاستخدام :' },
        {
          type: 'tree',
          root: 'How to use the tool\nYour AI assistant',
          groups: [
            { label: 'Simple use\nEveryday tasks', leaves: ['Personal\nuse', 'Data\nvisualization', 'Data\nanalysis', 'Design\nsimple apps'] },
            { label: 'Advanced use\nPower features', leaves: ['Personalization', 'Prompting'] },
          ],
        },
      ],
    },
    {
      name: 'الاستخدام البسيط',
      blocks: [
        { type: 'heading', text: '- استخدام بسيط - Simple use :', color: 'red' },
        { type: 'paragraph', text: 'يقصد به الاستخدام اليومي المباشر دون الحاجة إلى إعدادات معقدة أو تخصيصات مسبقة، حيث يعتمد المستخدم على إدخال أوامر أو أسئلة بسيطة للحصول على نتائج فورية.' },
        { type: 'case', term: 'الاستخدام الشخصي - Personal use :', text: 'تُستخدم الأداة هنا لتسهيل المهام اليومية وتحسين الإنتاجية: البحث عن المعلومات، تنظيم الأفكار، كتابة النصوص أو تلخيص المحتوى، بطريقة سريعة ودون تعقيد تقني.' },
        { type: 'case', term: 'عرض البيانات - Data visualization :', text: 'قدرة الأداة على تقديم المعلومات بشكل منظم وواضح، سواء كانت نصوصاً أو جداول أو ملخصات، مما يساعد على استيعاب المعلومات بسرعة واتخاذ قرارات مبنية عليها.' },
        { type: 'case', term: 'تحليل البيانات - Data Analysis :', text: 'استخدام الأداة لفهم البيانات واستخلاص الأنماط والاستنتاجات منها: تفسير الأرقام، مقارنة النتائج، وتحديد العلاقات بين العناصر داخل مجموعة بيانات.' },
        { type: 'case', term: 'تصميم تطبيقات - Web Apps :', text: 'إنشاء نماذج أولية أو تطبيقات خفيفة من التعليمات النصية، مثل صفحات ويب بسيطة أو أدوات تفاعلية، دون الحاجة إلى خبرة برمجية متقدمة.' },
      ],
    },
    {
      name: 'الاستخدام المتقدم',
      blocks: [
        { type: 'heading', text: 'الاستخدام المتقدم - Advanced use', color: 'red' },
        { type: 'paragraph', text: 'يتطلب هذا المستوى فهماً أعمق لقدرات الأداة، حيث يتم استخدامها بشكل احترافي لتخصيص المخرجات وتحقيق نتائج دقيقة تتناسب مع احتياجات محددة.' },
        { type: 'term', level: 1, term: 'تخصيص الأداة - Personalization :', text: 'ضبط سلوك الأداة ليتوافق مع متطلبات المستخدم أو طبيعة المشروع، بهدف تحسين جودة النتائج وجعلها أكثر دقة وملاءمة للسياق المطلوب.' },
        { type: 'term', level: 2, term: 'تفضيلات الملف الشخصي - Profile preferences :', text: 'الإعدادات العامة التي تحدد أسلوب الاستجابة، مثل اللغة المستخدمة ونبرة الكتابة ومستوى التفصيل.' },
        { type: 'term', level: 2, term: 'تعليمات المشروع - Project instructions :', text: 'قواعد وإرشادات تُحدَّد مسبقاً لتأخذها الأداة بعين الاعتبار أثناء تنفيذ المهام، وتضمن الاتساق في المخرجات خاصة في المشاريع الطويلة.' },
        { type: 'term', level: 2, term: 'الأنماط - Styles :', text: 'الأسلوب أو الصيغة التي يُقدَّم بها المحتوى، مثل الكتابة الرسمية أو التسويقية أو التعليمية.' },
      ],
    },
    {
      name: 'كتابة الأوامر',
      blocks: [
        { type: 'heading', text: '- كتابة الأوامر - Prompting', color: 'navy' },
        {
          type: 'prompt',
          badTitle: 'الطريقة غير الصحيحة - Bad Prompt :',
          badText: 'إدخال أوامر غامضة أو غير محددة، أو تفتقر إلى السياق الكافي. يؤدي ذلك إلى نتائج غير دقيقة أو عامة لا تلبي احتياجات المستخدم.',
          badExample: 'عندي مقهى في الدار البيضاء وبغيت طرق عملية باش نجيب زبائن أكثر للمقهى ديالي',
          goodTitle: 'الطريقة الصحيحة - Good Prompt :',
          goodText: 'تقديم تعليمات واضحة ودقيقة ومحددة الهدف، مع تضمين السياق الكامل والمتطلبات المطلوبة، لتحصل على مخرجات ذات جودة عالية.',
          tags: [
            { tag: 'Goal', text: 'إنشاء خطة تسويق رقمي كاملة لمقهى محلي في المغرب لزيادة عدد الزبائن والمتابعين على وسائل التواصل الاجتماعي.' },
            { tag: 'context', text: '- نوع المشروع: مقهى في الدار البيضاء\n- الجمهور المستهدف: الطلبة، الشباب العاملين، والسياح\n- الميزانية: منخفضة (تسويق مجاني + إعلانات بسيطة)\n- المنصات: شبكات التواصل الاجتماعي وخرائط الإنترنت' },
            { tag: 'instructions', text: '- ابدأ بتحليل بسيط للمقهى والسوق المحلي\n- قدم خطة تسويق خطوة بخطوة وسهلة التطبيق\n- اقترح أفكار محتوى لإنستغرام (صور + ريلز)\n- اجعل النص مناسباً للمبتدئين وسهل الفهم' },
            { tag: 'output_format', text: '- استخدم عناوين واضحة ومنظمة\n- اكتب على شكل فقرات وليس نقاط\n- قدم محتوى عملياً وقابلاً للتطبيق مباشرة' },
          ],
        },
      ],
    },
  ],
};

export const buildYoutubeTemplate = () => buildHandoutFrom(DEFAULT_HANDOUT, true);
