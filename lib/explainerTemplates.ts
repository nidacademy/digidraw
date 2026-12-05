/**
 * Explainer sheets: tall, hand-drawn pages that explain one topic (a title with
 * a double underline, an intro box, section labels, cards, icon columns, step
 * chains, checklists and a takeaway box). Drawn with Excalifont and sketchy
 * strokes through the same `Board` as the framework templates.
 *
 * The parts are plain functions, so the templates and the "Explainer pieces"
 * library pack (`buildExplainerLibrary`) share them. Icons are emoji, the
 * text and topics were written for DigiDraw.
 */
import { FONT_FAMILY } from '@excalidraw/excalidraw';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { LibraryItem } from '@excalidraw/excalidraw/types';
import { Board, X0, Y0, nid, type Run } from '@/lib/frameworkTemplates';
import type { BoardTemplate } from '@/lib/templates';

const HAND = FONT_FAMILY.Excalifont;
const INK = '#1e1e1e';
const SOFT = '#495057';
const DIVIDER = '#ced4da';
const PILL = '#fff3bf';

/** Open-color tones, strong enough to read as hand-drawn ink. */
const C = {
  pink: { solid: '#e64980', tint: '#fff0f6' },
  blue: { solid: '#1c7ed6', tint: '#e7f5ff' },
  green: { solid: '#2f9e44', tint: '#ebfbee' },
  violet: { solid: '#7048e8', tint: '#f3f0ff' },
  orange: { solid: '#f08c00', tint: '#fff4e6' },
  teal: { solid: '#0c8599', tint: '#e3fafc' },
  red: { solid: '#e03131', tint: '#fff5f5' },
} as const;
type Hue = keyof typeof C;

interface Item {
  icon: string;
  title: string;
  text: string;
  hue: Hue;
}

/* ------------------------------- measuring ------------------------------- */

const CHAR = 0.55;
const est = (text: string, size: number) => Math.max(...text.split('\n').map(l => l.length)) * size * CHAR;
const runsText = (runs: Run[]) => runs.map(r => r.t).join(' ');

/** Word wrap by estimated width. */
function wrap(text: string, maxW: number, size: number): string {
  const perLine = Math.max(6, Math.floor(maxW / (size * CHAR)));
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

/** Centred (wrapped) text block. Returns its height. */
function ctext(b: Board, cx: number, y: number, text: string, size: number, color = INK) {
  // Excalidraw anchors centre-aligned text at its middle, so x is the centre.
  b.text(cx, y, text, { size, color, align: 'center' });
  return text.split('\n').length * size * 1.25;
}

/* --------------------------------- parts --------------------------------- */

/** Three short strokes beside a heading, pointing away from it. */
function sparks(b: Board, x: number, y: number, side: -1 | 1, color: string) {
  b.line(x, y - 14, [[0, 0], [side * 24, -12]], { color, width: 3 });
  b.line(x, y, [[0, 0], [side * 28, 0]], { color, width: 3 });
  b.line(x, y + 14, [[0, 0], [side * 24, 12]], { color, width: 3 });
}

/** Big centred title with a two-colour underline. Returns the bottom edge. */
function title(b: Board, cx: number, y: number, text: string, a: Hue = 'pink', c: Hue = 'blue') {
  const size = 56;
  const w = est(text, size);
  b.text(cx - w / 2, y, text, { size });
  b.line(cx - w / 2 - 10, y + 82, [[0, 0], [w / 2 + 10, 5], [w + 20, 0]], { color: C[a].solid, width: 4, curved: true });
  b.line(cx - w * 0.3, y + 96, [[0, 0], [w * 0.6, 0]], { color: C[c].solid, width: 4 });
  sparks(b, cx - w / 2 - 44, y + 36, -1, C[a].solid);
  sparks(b, cx + w / 2 + 44, y + 36, 1, C[a].solid);
  return y + 130;
}

/** Rounded box: a big icon in a tinted circle and a short multi-colour statement. */
function hero(b: Board, x: number, y: number, w: number, icon: string, hue: Hue, lines: Run[][], size = 36) {
  const lh = size * 1.45;
  const h = Math.max(230, lines.length * lh + 70);
  b.rect(x, y, w, h, { stroke: C[hue].solid, strokeWidth: 2, fill: '#ffffff' });
  b.ellipse(x + 40, y + h / 2 - 75, 150, 150, { fill: C[hue].tint, label: icon, size: 70 });
  const top = y + (h - lines.length * lh) / 2 + 4;
  lines.forEach((runs, i) => b.row(x + 230, top + i * lh, runs, size));
  return y + h;
}

/** Large statement without a box, left-aligned or centred on `cx`. */
function statement(b: Board, x: number, y: number, lines: Run[][], size = 48, cx?: number) {
  const lh = size * 1.4;
  lines.forEach((runs, i) => {
    const lx = cx === undefined ? x : cx - est(runsText(runs), size) / 2;
    b.row(lx, y + i * lh, runs, size);
  });
  return y + lines.length * lh;
}

/** Yellow label between sections ("HOW IT WORKS"). Returns the bottom edge. */
function pill(b: Board, cx: number, y: number, text: string, hue: Hue = 'pink') {
  const w = est(text, 26) + 70;
  b.rect(cx - w / 2, y, w, 54, { fill: PILL, label: text, size: 26 });
  sparks(b, cx - w / 2 - 22, y + 27, -1, C[hue].solid);
  sparks(b, cx + w / 2 + 22, y + 27, 1, C[hue].solid);
  return y + 54;
}

/** Underlined heading for a section, centred on `cx`. */
function heading(b: Board, cx: number, y: number, text: string, hue: Hue = 'pink') {
  const w = est(text, 34);
  b.text(cx - w / 2, y, text, { size: 34, color: C[hue].solid });
  b.line(cx - w / 2 - 6, y + 50, [[0, 0], [w + 12, 0]], { color: C[hue].solid, width: 3 });
  return y + 64;
}

/** Bordered cards side by side: icon circle, numbered tag, short text. */
function cards(b: Board, x: number, y: number, w: number, items: Item[], h = 430) {
  const gap = 24;
  const cw = (w - gap * (items.length - 1)) / items.length;
  items.forEach((it, i) => {
    const cx = x + i * (cw + gap);
    const mid = cx + cw / 2;
    const col = C[it.hue];
    b.rect(cx, y, cw, h, { stroke: col.solid, strokeWidth: 2, fill: '#ffffff' });
    b.ellipse(mid - 70, y + 28, 140, 140, { fill: col.tint, label: it.icon, size: 62 });
    const tag = wrap(`${i + 1}. ${it.title}`, cw - 50, 22);
    const tagLines = tag.split('\n').length;
    const tw = Math.min(cw - 24, est(tag, 22) + 34);
    b.rect(mid - tw / 2, y + 196, tw, 18 + tagLines * 28, { fill: col.tint, label: tag, size: 22, color: col.solid });
    ctext(b, mid, y + 236 + tagLines * 28, wrap(it.text, cw - 44, 24), 24);
    b.line(mid - 50, y + h - 28, [[0, 0], [100, 0]], { color: col.solid, width: 3 });
  });
  return y + h;
}

/** Icon columns with dashed dividers. Returns the circle ids (for arrows) and the bottom edge. */
function iconColumns(b: Board, x: number, y: number, w: number, items: Item[], h = 330) {
  const cw = w / items.length;
  const ids: string[] = [];
  items.forEach((it, i) => {
    const mid = x + i * cw + cw / 2;
    const col = C[it.hue];
    if (i > 0) b.line(x + i * cw, y + 10, [[0, 0], [0, h - 30]], { color: DIVIDER, width: 2, dashed: true });
    ids.push(b.ellipse(mid - 58, y, 116, 116, { fill: col.tint, label: it.icon, size: 54 }));
    const th = ctext(b, mid, y + 136, wrap(it.title, cw - 24, 23), 23, col.solid);
    ctext(b, mid, y + 150 + th, wrap(it.text, cw - 30, 21), 21);
  });
  return { ids, bottom: y + h };
}

/** Step boxes joined by arrows that stay attached. */
function steps(b: Board, x: number, y: number, w: number, items: Item[], h = 330) {
  const arrowW = 56;
  const bw = (w - arrowW * (items.length - 1)) / items.length;
  let prev: string | null = null;
  items.forEach((it, i) => {
    const bx = x + i * (bw + arrowW);
    const mid = bx + bw / 2;
    const col = C[it.hue];
    const box = b.rect(bx, y, bw, h, { stroke: col.solid, strokeWidth: 2, fill: '#ffffff' });
    b.ellipse(mid - 24, y + 18, 48, 48, { stroke: col.solid, strokeWidth: 2, fill: '#ffffff', label: String(i + 1), size: 24, color: col.solid });
    const th = ctext(b, mid, y + 78, wrap(it.title, bw - 24, 23), 23, col.solid);
    ctext(b, mid, y + 92 + th, wrap(it.text, bw - 28, 21), 21);
    b.text(mid - 30, y + h - 86, it.icon, { size: 52 });
    if (prev) b.arrow(prev, box, { color: C.pink.solid });
    prev = box;
  });
  return y + h;
}

/** Closing box with an icon and a one- or two-line message. */
function takeaway(b: Board, x: number, y: number, w: number, icon: string, hue: Hue, lines: Run[][], o: { size?: number; dashed?: boolean } = {}) {
  const size = o.size ?? 32;
  const lh = size * 1.4;
  const h = Math.max(150, lines.length * lh + 60);
  b.rect(x, y, w, h, { stroke: C[hue].solid, strokeWidth: 2, fill: C[hue].tint, dashed: o.dashed });
  b.text(x + 44, y + h / 2 - 40, icon, { size: 64 });
  const top = y + (h - lines.length * lh) / 2 + 4;
  lines.forEach((runs, i) => b.row(x + 160, top + i * lh, runs, size));
  return y + h;
}

/** "★ 2. Key Ideas" with the title underlined. */
function section(b: Board, x: number, y: number, n: number, text: string, hue: Hue = 'blue') {
  b.text(x, y, '★', { size: 34 });
  const num = `${n}.`;
  b.row(x + 48, y, [{ t: num }, { t: text, c: C[hue].solid }], 34);
  const tx = x + 48 + est(num, 34) + 10;
  b.line(tx, y + 50, [[0, 0], [est(text, 34), 0]], { color: C[hue].solid, width: 2 });
  return y + 70;
}

/** Bullet list; words can be coloured. */
function bullets(b: Board, x: number, y: number, items: Run[][], size = 26) {
  const lh = size * 1.6;
  items.forEach((runs, i) => {
    b.text(x, y + i * lh, '•', { size });
    b.row(x + 32, y + i * lh, runs, size);
  });
  return y + items.length * lh;
}

/** Numbered steps in circles with a ↓ between them. */
function flowList(b: Board, x: number, y: number, items: string[], hue: Hue = 'blue', size = 26, arrows = true) {
  let cy = y;
  items.forEach((t, i) => {
    b.ellipse(x, cy, 40, 40, { stroke: C[hue].solid, strokeWidth: 2, fill: '#ffffff', label: String(i + 1), size: 20, color: C[hue].solid });
    b.text(x + 58, cy + 4, t, { size });
    cy += 52;
    if (arrows && i < items.length - 1) {
      b.text(x + 260, cy - 6, '↓', { size: 28, color: SOFT });
      cy += 34;
    }
  });
  return cy;
}

/** Plain paragraph. */
function para(b: Board, x: number, y: number, text: string, maxW: number, size = 28, color = INK) {
  const t = wrap(text, maxW, size);
  b.text(x, y, t, { size, color });
  return y + t.split('\n').length * size * 1.3;
}

/** Ticked list in coloured circles. */
function checks(b: Board, x: number, y: number, items: Run[][], hue: Hue = 'pink', size = 24) {
  const lh = 52;
  items.forEach((runs, i) => {
    b.ellipse(x, y + i * lh, 34, 34, { fill: C[hue].solid, label: '✓', size: 18, color: '#ffffff' });
    b.row(x + 50, y + i * lh + 2, runs, size);
  });
  return y + items.length * lh;
}

/** Tinted box with a small tag ("Example") and text. */
function exampleBox(b: Board, x: number, y: number, w: number, h: number, label: string, text: string, hue: Hue) {
  const col = C[hue];
  b.rect(x, y + 20, w, h - 20, { fill: col.tint });
  b.rect(x + 14, y, est(label, 20) + 30, 40, { fill: col.tint, stroke: col.solid, label, size: 20, color: col.solid });
  b.text(x + 20, y + 62, wrap(text, w - 40, 20), { size: 20 });
}

/** A row in a tips sheet: number + title, icon, bullet points, example box. */
function tipRow(b: Board, x: number, y: number, w: number, n: number, item: Item, points: string[], example: string, h = 270) {
  const col = C[item.hue];
  b.rect(x, y, w, h, { stroke: col.solid, strokeWidth: 2, fill: '#ffffff' });
  b.ellipse(x + 24, y + 20, 50, 50, { fill: col.solid, label: String(n), size: 24, color: '#ffffff' });
  b.text(x + 92, y + 22, item.title, { size: 32, color: col.solid });
  b.line(x + 92, y + 66, [[0, 0], [est(item.title, 32), 0]], { color: col.solid, width: 2 });
  b.text(x + 50, y + 120, item.icon, { size: 72 });
  b.line(x + 190, y + 90, [[0, 0], [0, h - 110]], { color: col.solid, width: 2, dashed: true });
  let py = y + 96;
  points.forEach(p => {
    const t = wrap(p, w - 600, 22);
    b.text(x + 214, py, '•', { size: 22, color: col.solid });
    b.text(x + 238, py, t, { size: 22 });
    py += t.split('\n').length * 28 + 16;
  });
  exampleBox(b, x + w - 340, y + 24, 316, h - 48, 'Example', example, item.hue);
  return y + h;
}

/** A centre idea with boxes around it, joined by arrows. Returns the bottom edge. */
function hub(b: Board, cx: number, cy: number, center: string, spokes: Item[]) {
  const centre = b.ellipse(cx - 150, cy - 95, 300, 190, { stroke: C.pink.solid, strokeWidth: 3, fill: C.pink.tint, label: center, size: 40 });
  const bw = 330;
  const bh = 190;
  const spots: [number, number][] = [
    [cx - bw / 2, cy - 440],
    [cx - 335 - bw / 2, cy - 260],
    [cx + 335 - bw / 2, cy - 260],
    [cx - 300 - bw / 2, cy + 190],
    [cx + 300 - bw / 2, cy + 190],
  ];
  spokes.slice(0, spots.length).forEach((it, i) => {
    const [bx, by] = spots[i];
    const col = C[it.hue];
    const box = b.rect(bx, by, bw, bh, { stroke: col.solid, strokeWidth: 2, fill: '#ffffff' });
    b.row(bx + 20, by + 18, [{ t: it.icon }, { t: it.title, c: col.solid }], 26);
    b.text(bx + 20, by + 70, wrap(it.text, bw - 40, 20), { size: 20 });
    b.arrow(centre, box, { color: col.solid });
  });
  return cy + 190 + bh;
}

/** "⏱ → Speed: …" lines. */
function terms(b: Board, x: number, y: number, items: { icon: string; term: string; text: string }[], hue: Hue = 'pink') {
  const lh = 66;
  items.forEach((it, i) => {
    const ly = y + i * lh;
    b.text(x, ly - 4, it.icon, { size: 36 });
    b.text(x + 70, ly, '→', { size: 28, color: C[hue].solid });
    b.row(x + 120, ly, [{ t: `${it.term}:`, c: C[hue].solid }, { t: it.text }], 26);
  });
  return y + items.length * lh;
}

/* ------------------------------- templates ------------------------------- */

const W = 1000;
const CX = X0 + W / 2;
const k = (t: string, hue: Hue): Run => ({ t, c: C[hue].solid });

interface ExplainerDef {
  title: string;
  description: string;
  sizeLabel: string;
  draw: (b: Board) => void;
}

const DEFS: ExplainerDef[] = [
  {
    title: 'Explainer: Numbered Sections',
    description: 'A tall explainer page in six numbered sections: definition, key ideas, how it works, things to remember, an example and a summary.',
    sizeLabel: 'Tall page · 6 sections',
    draw: b => {
      let y = title(b, CX, Y0, 'What Is Cloud Computing?', 'pink', 'blue');
      y = heading(b, CX, y + 4, 'Explained in Five Minutes', 'blue') + 30;
      const x = X0 + 20;
      const icon = (yy: number, e: string) => b.text(X0 + 860, yy, e, { size: 84 });
      icon(y, '☁️');
      y = section(b, x, y, 1, 'Definition');
      y = para(b, x + 48, y, 'Cloud computing means using computers, storage and software over the internet instead of on your own machine.', 760) + 36;
      icon(y, '💡');
      y = section(b, x, y, 2, 'Key Ideas');
      y = bullets(b, x + 48, y, [
        [{ t: 'You' }, k('rent', 'blue'), { t: 'computing power instead of buying it.' }],
        [{ t: 'Files live in' }, k('data centres', 'blue'), { t: 'around the world.' }],
        [{ t: 'You pay for' }, k('what you use.', 'blue')],
        [{ t: 'It' }, k('scales', 'blue'), { t: 'up or down in minutes.' }],
      ]) + 30;
      icon(y, '⚙️');
      y = section(b, x, y, 3, 'How It Works');
      y = flowList(b, x + 48, y, ['You open an app or a website.', 'Your request travels to a data centre.', 'Servers do the work and send back the result.']) + 30;
      icon(y, '🎯');
      y = section(b, x, y, 4, 'Remember');
      y = bullets(b, x + 48, y, [
        [{ t: 'The cloud is' }, k('real computers,', 'blue'), { t: 'just not yours.' }],
        [{ t: 'Everyday uses: email, streaming, backups, websites.' }],
        [{ t: 'Protect your account with a' }, k('strong password.', 'blue')],
      ]) + 30;
      icon(y, '🎬');
      y = section(b, x, y, 5, 'Real-World Example');
      y = para(b, x + 48, y, 'When you stream a film, it plays from a server far away, not from your phone.', 760) + 40;
      b.rect(X0, y, W, 260, { stroke: INK, strokeWidth: 2, fill: '#ffffff' });
      b.text(X0 + 40, y + 70, '📋', { size: 80 });
      b.text(X0 + 860, y + 80, '📈', { size: 80 });
      b.row(X0 + 180, y + 26, [{ t: '6.' }, { t: 'Quick Summary', c: C.blue.solid }], 32);
      flowList(b, X0 + 180, y + 86, ['The cloud is computing over the internet.', 'You rent instead of buy.', 'It powers apps you use every day.'], 'blue', 24, false);
    },
  },
  {
    title: 'Explainer: Key Principles',
    description: 'A big one-sentence definition with coloured key words, then five principles under a banner, and a closing message.',
    sizeLabel: 'Tall page · 5 principles',
    draw: b => {
      let y = title(b, CX, Y0, 'What Is Digital Wellbeing?', 'violet', 'pink') + 30;
      y = statement(
        b,
        X0,
        y,
        [
          [{ t: 'Digital wellbeing means' }],
          [{ t: 'using technology in a' }],
          [k('healthy,', 'violet'), k('balanced', 'violet'), { t: 'and' }],
          [k('intentional', 'violet'), { t: 'way.' }],
        ],
        54,
        CX,
      ) + 40;
      const banner = b.rect(CX - 300, y, 600, 70, { stroke: C.pink.solid, strokeWidth: 2, fill: '#ffffff', label: 'Five Healthy Habits', size: 32, color: C.pink.solid });
      sparks(b, CX - 330, y + 35, -1, C.pink.solid);
      sparks(b, CX + 330, y + 35, 1, C.pink.solid);
      y += 160;
      const cols = iconColumns(b, X0, y, W, [
        { icon: '⏰', title: 'Set limits', text: 'Decide how much screen time is enough.', hue: 'pink' },
        { icon: '🔕', title: 'Mute alerts', text: 'Turn off notifications you don’t need.', hue: 'violet' },
        { icon: '🛏️', title: 'Screen-free sleep', text: 'Keep phones out of the bedroom.', hue: 'blue' },
        { icon: '🚶', title: 'Move often', text: 'Stand up and stretch every hour.', hue: 'green' },
        { icon: '💬', title: 'Real talk', text: 'Make time for face-to-face chats.', hue: 'orange' },
      ]);
      cols.ids.forEach(id => b.arrow(banner, id, { color: C.pink.solid }));
      takeaway(b, X0 + 60, cols.bottom + 20, W - 120, '⭐', 'violet', [[{ t: 'Use technology' }, k('on purpose,', 'violet')], [{ t: 'not on autopilot.' }]], { dashed: true });
    },
  },
  {
    title: 'Explainer: How It Works',
    description: 'An intro box, a four-step process with arrows, a row of uses with icons, and a takeaway.',
    sizeLabel: 'Tall page · steps + uses',
    draw: b => {
      let y = title(b, CX, Y0, 'How Do Solar Panels Work?', 'blue', 'orange') + 20;
      y = hero(b, X0, y, W, '☀️', 'blue', [[{ t: 'Solar panels turn' }], [k('sunlight', 'orange'), { t: 'into' }, k('electricity', 'blue')], [{ t: 'you can use at home.' }]]) + 50;
      y = pill(b, CX, y, 'HOW IT WORKS', 'blue') + 36;
      y = steps(b, X0, y, W, [
        { icon: '☀️', title: 'Sunlight', text: 'Light hits the panel.', hue: 'orange' },
        { icon: '🔲', title: 'Solar cells', text: 'Silicon cells free tiny electrons.', hue: 'blue' },
        { icon: '⚡', title: 'Current', text: 'Moving electrons make electricity.', hue: 'green' },
        { icon: '🏠', title: 'Your home', text: 'An inverter makes it ready to use.', hue: 'violet' },
      ]) + 50;
      y = pill(b, CX, y, 'WHAT IT CAN POWER', 'blue') + 36;
      const cols = iconColumns(b, X0, y, W, [
        { icon: '💡', title: 'Lights', text: 'All day and, with a battery, all night.', hue: 'orange' },
        { icon: '🧊', title: 'Fridge', text: 'Runs on free daytime power.', hue: 'blue' },
        { icon: '🚗', title: 'Electric car', text: 'Charge it from your roof.', hue: 'green' },
        { icon: '💻', title: 'Laptop', text: 'Work powered by the sun.', hue: 'violet' },
        { icon: '🚿', title: 'Hot water', text: 'Heat water without gas.', hue: 'teal' },
      ]);
      takeaway(b, X0, cols.bottom + 20, W, '💡', 'blue', [[{ t: 'Clean energy from the' }, k('sun,', 'orange')], [{ t: 'right on your' }, k('roof.', 'blue')]]);
    },
  },
  {
    title: 'Explainer: Key Cards',
    description: 'An intro box, three numbered cards with icons, a row of watch-outs, and a closing message.',
    sizeLabel: 'Tall page · 3 cards',
    draw: b => {
      let y = title(b, CX, Y0, 'Benefits of Remote Work', 'pink', 'blue') + 20;
      y = hero(b, X0, y, W, '🏡', 'pink', [[{ t: 'More' }, k('focus,', 'pink'), { t: 'more' }, k('freedom,', 'blue')], [{ t: 'and' }, k('no commute.', 'green')]], 40) + 50;
      y = pill(b, CX, y, 'KEY BENEFITS', 'pink') + 36;
      y = cards(b, X0, y, W, [
        { icon: '🎯', title: 'Focus', text: 'Fewer interruptions mean deeper work.', hue: 'pink' },
        { icon: '🕒', title: 'Flexibility', text: 'Plan the day around your life.', hue: 'blue' },
        { icon: '🌍', title: 'Talent', text: 'Teams can hire from anywhere.', hue: 'green' },
      ]) + 50;
      y = pill(b, CX, y, 'WATCH OUT FOR', 'violet') + 36;
      const cols = iconColumns(b, X0, y, W, [
        { icon: '😶', title: 'Isolation', text: 'Book regular video chats.', hue: 'violet' },
        { icon: '🔁', title: 'Overwork', text: 'Set a clear end to the day.', hue: 'pink' },
        { icon: '📶', title: 'Tech issues', text: 'Keep a backup connection.', hue: 'blue' },
        { icon: '🗂️', title: 'Unclear tasks', text: 'Write down who does what.', hue: 'orange' },
      ]);
      takeaway(b, X0 + 40, cols.bottom + 20, W - 80, '⭐', 'violet', [[{ t: 'Remote work works best' }], [{ t: 'with' }, k('clear habits.', 'pink')]]);
    },
  },
  {
    title: 'Explainer: Tips with Examples',
    description: 'A short rule of thumb, then three numbered tips, each with an icon, bullet points and an example box.',
    sizeLabel: 'Tall page · 3 tips',
    draw: b => {
      let y = title(b, CX, Y0, 'Writing Clear Emails', 'pink', 'violet') + 30;
      y = statement(b, X0 + 40, y, [[{ t: 'Know your' }, k('goal,', 'pink')], [{ t: 'keep it' }, k('short,', 'pink'), { t: 'and' }], [{ t: 'end with a' }, k('clear ask.', 'pink')]], 48) + 40;
      y = tipRow(b, X0, y, W, 1, { icon: '🎯', title: 'Know Your Goal', text: '', hue: 'pink' }, ['Decide what you need first.', 'Put the main point in line one.'], '"Can we move Friday’s call to 3 pm?"') + 26;
      y = tipRow(b, X0, y, W, 2, { icon: '✂️', title: 'Keep It Short', text: '', hue: 'violet' }, ['One topic per email.', 'Short paragraphs or a list.', 'Cut words that add nothing.'], 'Subject: Budget approved, next steps') + 26;
      y = tipRow(b, X0, y, W, 3, { icon: '📬', title: 'End With an Ask', text: '', hue: 'blue' }, ['Say exactly what you need.', 'Add a deadline if there is one.', 'Thank the reader.'], '"Could you reply by Thursday?"') + 30;
      takeaway(b, X0, y, W, '⭐', 'pink', [[{ t: 'Clear emails get' }, k('fast replies.', 'pink')], [{ t: 'Plan,' }, k('trim,', 'pink'), { t: 'then send.' }]], { dashed: true });
    },
  },
  {
    title: 'Explainer: Hub and Spokes',
    description: 'A statement, one central idea linked to five areas, and a list of reasons it matters.',
    sizeLabel: 'Tall page · hub + 5',
    draw: b => {
      let y = title(b, CX, Y0, 'Where 3D Printing Helps', 'pink', 'pink') + 30;
      y = statement(b, X0, y, [[{ t: 'Medicine, schools, factories,' }], [{ t: 'design and homes all use' }], [k('3D printing.', 'pink')]], 46, CX) + 40;
      const bottom = hub(b, CX, y + 480, '3D\nPrinting', [
        { icon: '🩺', title: 'Medicine', text: 'Custom implants and practice models for surgeons.', hue: 'pink' },
        { icon: '🎓', title: 'Education', text: 'Students hold their ideas in their hands.', hue: 'pink' },
        { icon: '🏭', title: 'Factories', text: 'Spare parts made only when needed.', hue: 'pink' },
        { icon: '✏️', title: 'Design', text: 'Quick prototypes to test a shape.', hue: 'pink' },
        { icon: '🏠', title: 'Home', text: 'Repairs, gifts and handy gadgets.', hue: 'pink' },
      ]);
      y = bottom + 50;
      b.text(X0 + 20, y, '☆', { size: 34, color: C.pink.solid });
      b.text(X0 + 70, y, 'Why it matters', { size: 36, color: C.pink.solid });
      b.line(X0 + 70, y + 52, [[0, 0], [est('Why it matters', 36), 0]], { color: C.pink.solid, width: 3 });
      terms(b, X0 + 40, y + 90, [
        { icon: '⏱️', term: 'Speed', text: 'From idea to object in hours.' },
        { icon: '💸', term: 'Cost', text: 'Small batches without costly moulds.' },
        { icon: '🎨', term: 'Freedom', text: 'Shapes that were impossible before.' },
        { icon: '♻️', term: 'Less waste', text: 'Only the material you need.' },
      ]);
    },
  },
  {
    title: 'Explainer: Risks and Actions',
    description: 'An intro, a real-versus-fake comparison, four warning cards and a checklist of what to do.',
    sizeLabel: 'Tall page · risks + checklist',
    draw: b => {
      let y = title(b, CX, Y0, 'Phishing: Spot the Trap', 'pink', 'orange') + 20;
      y = hero(b, X0, y, W, '🎣', 'orange', [
        [{ t: 'A fake message that tricks you' }],
        [{ t: 'into giving away' }, k('passwords,', 'red'), k('money', 'red'), { t: 'or' }, k('data.', 'red')],
      ]) + 40;
      y = heading(b, CX, y, 'What Is Phishing?', 'pink') + 30;
      // Left: what it is. Right: a real and a fake sender side by side (a comparison, not a flow).
      para(b, X0, y + 10, 'Criminals pretend to be\nyour bank, a delivery\ncompany or a friend.\nThe message looks real,\nbut one small detail\ngives it away.', 380, 26);
      const mail = (x: number, from: string, line: string, tag: string, hue: Hue) => {
        b.rect(x, y, 250, 210, { stroke: C[hue].solid, strokeWidth: 2, fill: '#ffffff' });
        b.text(x + 20, y + 40, 'From:', { size: 18, color: SOFT });
        b.text(x + 20, y + 66, from, { size: 18, color: C[hue].solid });
        b.line(x + 20, y + 104, [[0, 0], [210, 0]], { color: DIVIDER, width: 1 });
        b.text(x + 20, y + 120, wrap(line, 210, 20), { size: 20 });
        b.rect(x + 20, y - 20, est(tag, 20) + 30, 40, { fill: C[hue].tint, stroke: C[hue].solid, label: tag, size: 20, color: C[hue].solid });
      };
      mail(X0 + 420, 'help@mybank.com', 'Your monthly statement is ready.', '✓ Real', 'green');
      mail(X0 + 750, 'help@mybank-login.co', 'Your account is locked! Log in now.', '✗ Fake', 'red');
      ctext(b, X0 + 710, y + 88, 'vs', 26, SOFT);
      y += 270;
      y = heading(b, CX, y, 'Warning Signs', 'pink') + 26;
      // Short lines broken by hand, so no card ends on a lone word.
      y = cards(b, X0, y, W, [
        { icon: '⏰', title: 'Urgency', text: '"Act now or\nlose access!"', hue: 'red' },
        { icon: '🔗', title: 'Odd links', text: 'Links to a\nfake web page.', hue: 'orange' },
        { icon: '🎁', title: 'Big prizes', text: 'A prize for a\ncontest you\nnever entered.', hue: 'violet' },
        { icon: '📎', title: 'Attachments', text: 'Unexpected\nfiles to open.', hue: 'blue' },
      ], 400) + 40;
      y = heading(b, CX, y, 'How to Stay Safe', 'pink') + 26;
      const listEnd = checks(b, X0, y, [
        [k('Check', 'pink'), { t: 'who really sent it.' }],
        [k('Hover', 'pink'), { t: 'over links before you click.' }],
        [{ t: 'Never share' }, k('passwords', 'pink'), { t: 'or codes.' }],
        [{ t: 'Turn on' }, k('two-step sign-in.', 'pink')],
        [k('Report', 'pink'), { t: 'it, then delete it.' }],
      ]);
      // Tip box as tall as the list, icon and text centred in it.
      const tipH = listEnd - y + 10;
      const tip = 'Not sure? Contact the\ncompany through its\nown website or app,\nnever the link in\nthe message.';
      const tipLines = tip.split('\n').length;
      b.rect(X0 + 640, y - 10, 360, tipH, { stroke: C.violet.solid, strokeWidth: 2, dashed: true, fill: C.violet.tint });
      b.text(X0 + 664, y - 10 + tipH / 2 - 36, '🛡️', { size: 56 });
      b.text(X0 + 750, y - 10 + (tipH - tipLines * 22 * 1.25) / 2, tip, { size: 22 });
    },
  },
];

export const EXPLAINER_TEMPLATES: BoardTemplate[] = DEFS.map(d => ({
  title: d.title,
  category: 'Explainers',
  description: d.description,
  thumbnailColor: 'bg-rose-500/10 text-rose-500',
  sizeLabel: d.sizeLabel,
  build: () => {
    const b = new Board(HAND, 1);
    d.draw(b);
    return b.build(d.title);
  },
}));

/* ----------------------------- library pieces ---------------------------- */

const PIECES: { id: string; name: string; draw: (b: Board) => void }[] = [
  { id: 'title', name: 'Sheet title', draw: b => title(b, 500, 0, 'Your Topic Title') },
  { id: 'hero', name: 'Intro box', draw: b => hero(b, 0, 0, 900, '💡', 'pink', [[{ t: 'One sentence with' }], [k('key', 'pink'), k('words', 'blue'), { t: 'in colour.' }]]) },
  { id: 'pill', name: 'Section label', draw: b => pill(b, 300, 0, 'SECTION LABEL') },
  { id: 'heading', name: 'Underlined heading', draw: b => heading(b, 300, 0, 'Section Heading') },
  { id: 'numbered', name: 'Numbered section', draw: b => {
      const y = section(b, 0, 0, 1, 'Section Title');
      bullets(b, 48, y, [[{ t: 'A point with a' }, k('key word.', 'blue')], [{ t: 'Another short point.' }]]);
    } },
  {
    id: 'cards',
    name: 'Numbered cards',
    draw: b =>
      cards(b, 0, 0, 900, [
        { icon: '🚀', title: 'First', text: 'Short description.', hue: 'pink' },
        { icon: '🌍', title: 'Second', text: 'Short description.', hue: 'blue' },
        { icon: '💡', title: 'Third', text: 'Short description.', hue: 'green' },
      ]),
  },
  {
    id: 'columns',
    name: 'Icon columns',
    draw: b =>
      iconColumns(b, 0, 0, 900, [
        { icon: '📝', title: 'Point one', text: 'A short line of text.', hue: 'violet' },
        { icon: '🔍', title: 'Point two', text: 'A short line of text.', hue: 'blue' },
        { icon: '🎯', title: 'Point three', text: 'A short line of text.', hue: 'pink' },
        { icon: '🧩', title: 'Point four', text: 'A short line of text.', hue: 'orange' },
      ]),
  },
  {
    id: 'steps',
    name: 'Process steps',
    draw: b =>
      steps(b, 0, 0, 900, [
        { icon: '📥', title: 'Input', text: 'What goes in.', hue: 'pink' },
        { icon: '⚙️', title: 'Process', text: 'What happens.', hue: 'blue' },
        { icon: '✅', title: 'Check', text: 'How we know.', hue: 'green' },
        { icon: '📤', title: 'Output', text: 'What comes out.', hue: 'orange' },
      ]),
  },
  { id: 'takeaway', name: 'Takeaway box', draw: b => takeaway(b, 0, 0, 800, '⭐', 'blue', [[{ t: 'One idea people' }, k('should remember.', 'pink')]]) },
  {
    id: 'tip',
    name: 'Tip with example',
    draw: b => tipRow(b, 0, 0, 1000, 1, { icon: '🎯', title: 'Tip Title', text: '', hue: 'pink' }, ['First point.', 'Second point.'], 'A short example of the tip in action.'),
  },
  { id: 'example', name: 'Example box', draw: b => exampleBox(b, 0, 0, 320, 200, 'Example', 'A short example goes here.', 'violet') },
  { id: 'checklist', name: 'Checklist', draw: b => checks(b, 0, 0, [[k('Do', 'pink'), { t: 'this first.' }], [{ t: 'Then' }, k('this.', 'pink')], [{ t: 'Finally, this.' }]]) },
  {
    id: 'terms',
    name: 'Term list',
    draw: b =>
      terms(b, 0, 0, [
        { icon: '⏱️', term: 'Speed', text: 'What it means here.' },
        { icon: '📈', term: 'Scale', text: 'What it means here.' },
        { icon: '🎯', term: 'Quality', text: 'What it means here.' },
      ]),
  },
  {
    id: 'hub',
    name: 'Hub and spokes',
    draw: b =>
      hub(b, 600, 460, 'Main\nIdea', [
        { icon: '📣', title: 'Area one', text: 'A short description.', hue: 'pink' },
        { icon: '✏️', title: 'Area two', text: 'A short description.', hue: 'pink' },
        { icon: '🎧', title: 'Area three', text: 'A short description.', hue: 'pink' },
        { icon: '💻', title: 'Area four', text: 'A short description.', hue: 'pink' },
        { icon: '👤', title: 'Area five', text: 'A short description.', hue: 'pink' },
      ]),
  },
];

export const EXPLAINER_PACK_ID = 'explainer';
export const EXPLAINER_ITEM_IDS = PIECES.map(p => `explainer-${p.id}`);

/** The pieces as library items, each one group (rows keep their own inner group). */
export function buildExplainerLibrary(): LibraryItem[] {
  return PIECES.map(p => {
    const b = new Board(HAND, 1);
    p.draw(b);
    const group = nid();
    const elements = b.elements().map(el => ({ ...el, groupIds: [...el.groupIds, group] }) as ExcalidrawElement);
    return { id: `explainer-${p.id}`, status: 'published' as const, name: p.name, created: 1700000000000, elements };
  });
}
