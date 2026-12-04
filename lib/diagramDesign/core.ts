/**
 * Diagram Design, the first twelve boards (once the Editorial category): architecture,
 * sequence, flowchart, state, quadrant, timeline, layers, swim lanes, data model,
 * pyramid, bar chart and steps. The look comes from lib/diagramDesign/ed.ts.
 */
import { nid } from '@/lib/frameworkTemplates';
import { ACCENT, ACCENT_TINT, Ed, HAIR, INK, LINK, MONO, MUTED, PAPER_2, RULE, SANS_BOLD, SERIF, SOFT, TOP, WHITE, X0, wrap, type LinkOpts } from '@/lib/diagramDesign/ed';

/* -------------------------------- templates ------------------------------- */

function architecture() {
  const e = new Ed();
  e.head('Fig. 01 · Architecture', 'How a page reaches the reader', 'One request, from the browser to storage and back. Orange marks the part that does the real work.');
  const ry = TOP + 150;
  e.container(X0 + 800, TOP + 20, 300, 360, 'Backend');
  const reader = e.node(X0, ry, 180, 84, 'Reader', { tag: 'client', sub: 'browser', grey: true });
  const edge = e.node(X0 + 270, ry, 190, 84, 'Edge cache', { tag: 'edge', sub: 'pages · assets' });
  const app = e.node(X0 + 550, ry, 190, 84, 'App server', { tag: 'origin', sub: 'render · api', focal: true });
  const db = e.node(X0 + 840, TOP + 60, 220, 84, 'Database', { tag: 'store', sub: 'orders · users', grey: true });
  const search = e.node(X0 + 840, TOP + 170, 220, 84, 'Search index', { tag: 'index', sub: 'full text' });
  const files = e.node(X0 + 840, TOP + 280, 220, 84, 'File storage', { tag: 'store', sub: 'images · exports', grey: true });
  e.link(reader, edge, { label: 'https', blue: true });
  e.link(edge, app, { label: 'cache miss', focal: true });
  e.link(app, db, { label: 'query' });
  e.link(app, search, { label: 'search' });
  e.link(app, files, { label: 'read', dashed: true });
  e.callout(X0, TOP + 320, 'Most visits stop at the edge cache;\nonly a miss reaches the app server.');
  e.legend(TOP + 440, 1000, [['focal', 'Focal part'], ['box', 'Service'], ['store', 'Store'], ['link', 'Request'], ['focalArrow', 'Main path'], ['dashed', 'Occasional']]);
  return e.done('Editorial Architecture');
}

function sequence() {
  const e = new Ed();
  e.head('Fig. 02 · Sequence', 'Signing in, then refreshing the token', 'Time runs down the page. Each arrow is one message; dashed arrows are replies.');
  const xs = [X0, X0 + 300, X0 + 600, X0 + 900];
  const names: [string, string, boolean][] = [
    ['App', 'phone · web', false],
    ['API', 'public edge', false],
    ['Auth service', 'tokens', true],
    ['Database', 'users', false],
  ];
  const w = 210;
  names.forEach(([n, sub, focal], i) => e.node(xs[i], TOP, w, 70, n, { tag: i === 3 ? 'store' : 'actor', sub, focal, grey: i === 3 }));
  const cx = xs.map(x => x + w / 2);
  const bottom = TOP + 640;
  cx.forEach(x => e.hair(x, TOP + 76, 0, bottom - TOP - 76, RULE, true));
  // Activation bars on the auth service.
  e.bd.rect(cx[2] - 5, TOP + 160, 10, 150, { fill: ACCENT_TINT, stroke: ACCENT, strokeWidth: 1, square: true });
  e.bd.rect(cx[2] - 5, TOP + 490, 10, 70, { fill: ACCENT_TINT, stroke: ACCENT, strokeWidth: 1, square: true });
  const msgs: [number, number, string, LinkOpts?][] = [
    [0, 1, 'post /login', { blue: true }],
    [1, 2, 'check password'],
    [2, 3, 'find user'],
    [3, 2, 'user row', { dashed: true }],
    [2, 1, 'token · 15 min', { focal: true }],
    [1, 0, '200 · token', { focal: true, dashed: true }],
    [0, 1, 'get /orders · later', { blue: true }],
    [1, 0, '401 · expired', { dashed: true }],
    [0, 1, 'post /refresh', { blue: true }],
    [1, 2, 'refresh'],
    [2, 1, 'new token', { focal: true, dashed: true }],
  ];
  msgs.forEach(([a, b, label, o], i) => {
    const y = TOP + 120 + i * 48;
    const dir = b > a ? 1 : -1;
    e.pointer(cx[a] + dir * 8, y, cx[b] - cx[a] - dir * 16, 0, { label, ...o });
  });
  e.legend(bottom + 40, 1110, [['focal', 'Focal actor'], ['link', 'Request'], ['dashed', 'Reply'], ['focalArrow', 'Token issued']]);
  return e.done('Editorial Sequence');
}

function flowchart() {
  const e = new Ed();
  e.head('Fig. 03 · Flowchart', 'Should this task be automated?', 'Diamonds ask, boxes act. The orange path is the one that ends in automation.');
  const cx = X0 + 330;
  const start = e.node(cx - 110, TOP, 220, 60, 'A new task', { shape: 'pill', grey: true });
  const once = e.node(cx - 120, TOP + 110, 240, 70, 'Do it by hand once', { sub: 'note every step' });
  const q1 = e.node(cx - 150, TOP + 230, 300, 140, 'Will it repeat\n3+ times?', { shape: 'diamond' });
  const manual = e.node(cx + 300, TOP + 260, 220, 80, 'Keep it manual', { shape: 'pill', sub: 'not worth it' });
  const q2 = e.node(cx - 150, TOP + 430, 300, 140, 'Same steps\nevery time?', { shape: 'diamond' });
  const list = e.node(cx + 300, TOP + 460, 220, 80, 'Write a checklist', { sub: 'people still decide' });
  const auto = e.node(cx - 120, TOP + 630, 240, 76, 'Automate it', { shape: 'pill', focal: true, sub: 'script · schedule' });
  e.link(start, once);
  e.link(once, q1);
  e.link(q1, manual, { label: 'no' });
  e.link(q1, q2, { label: 'yes', focal: true });
  e.link(q2, list, { label: 'no' });
  e.link(q2, auto, { label: 'yes', focal: true });
  e.legend(TOP + 780, 900, [['box', 'Step'], ['focal', 'Outcome that matters'], ['arrow', 'Branch'], ['focalArrow', 'Main path']]);
  return e.done('Editorial Flowchart');
}

function stateMachine() {
  const e = new Ed();
  e.head('Fig. 04 · State', 'The life of an order', 'Each box is a state the order can be in; each arrow is the event that moves it on.');
  const y = TOP + 80;
  const startDot = e.dot(X0 + 10, y + 42);
  const draft = e.node(X0 + 80, y, 180, 84, 'Draft', { tag: 'state', sub: 'in the cart' });
  const sub = e.node(X0 + 350, y, 180, 84, 'Submitted', { tag: 'state', sub: 'awaiting payment' });
  const paid = e.node(X0 + 620, y, 180, 84, 'Paid', { tag: 'state', sub: 'money received', focal: true });
  const shipped = e.node(X0 + 890, y, 180, 84, 'Shipped', { tag: 'state', sub: 'on its way' });
  const endRing = e.bd.ellipse(X0 + 1150, y + 30, 24, 24, { fill: WHITE, stroke: INK, strokeWidth: 2 });
  const cancelled = e.node(X0 + 485, y + 250, 180, 84, 'Cancelled', { tag: 'state', sub: 'closed · refunded', grey: true });
  e.link(startDot, draft);
  e.link(draft, sub, { label: 'submit' });
  e.link(sub, paid, { label: 'pay', focal: true });
  e.link(paid, shipped, { label: 'ship' });
  e.link(shipped, endRing, { label: 'deliver' });
  e.link(sub, cancelled, { label: 'cancel' });
  e.link(paid, cancelled, { label: 'refund', dashed: true });
  e.callout(X0 + 760, y + 270, 'Only a paid order can ship;\nevery other road ends in Cancelled.');
  e.legend(y + 420, 1100, [['box', 'State'], ['focal', 'Key state'], ['arrow', 'Event'], ['dashed', 'Rare event'], ['dot', 'Start']]);
  return e.done('Editorial State Machine');
}

function priorityMatrix() {
  const e = new Ed();
  e.head('Fig. 05 · Matrix', 'What to work on next', 'Each dot is a piece of work, placed by its impact and its effort. Position is the message; colour marks the one to start.');
  const ox = X0 + 60;
  const oy = TOP + 40;
  const W = 860;
  const H = 560;
  e.bd.rect(ox, oy, W / 2, H / 2, { fill: ACCENT_TINT, stroke: 'transparent' });
  e.hair(ox, oy + H / 2, W, 0, INK);
  e.hair(ox + W / 2, oy, 0, H, INK);
  e.mono(ox + 14, oy + 12, 'Do first', ACCENT);
  e.mono(ox + W - 14, oy + 12, 'Plan carefully', SOFT, 'right');
  e.mono(ox + 14, oy + H - 26, 'Fill gaps', SOFT);
  e.mono(ox + W - 14, oy + H - 26, 'Avoid', SOFT, 'right');
  e.mono(ox + W / 2, oy - 26, '↑ High impact', SOFT, 'center', 10);
  e.mono(ox + W / 2, oy + H + 10, '↓ Low impact', SOFT, 'center', 10);
  e.mono(ox - 12, oy + H / 2 - 22, '← Low effort', SOFT, 'left', 10);
  e.mono(ox + W + 12, oy + H / 2 - 22, 'High effort →', SOFT, 'right', 10);
  const dots: [number, number, string, boolean?][] = [
    [0.16, 0.2, 'Fix the sign-up form', true],
    [0.3, 0.36, 'Shorter welcome email'],
    [0.66, 0.16, 'New pricing page'],
    [0.8, 0.32, 'Mobile app'],
    [0.2, 0.68, 'Update the footer'],
    [0.36, 0.82, 'Rename the menu'],
    [0.64, 0.74, 'Rebuild the blog'],
    [0.84, 0.86, 'Custom font pipeline'],
  ];
  for (const [fx, fy, label, focal] of dots) {
    const x = ox + fx * W;
    const y = oy + fy * H;
    e.dot(x, y, focal);
    e.sans(x + 14, y - 9, label, { size: 14, bold: focal, color: focal ? ACCENT : INK });
  }
  e.legend(oy + H + 60, W + 60, [['focalDot', 'Start tomorrow'], ['dot', 'Candidate']]);
  return e.done('Editorial Priority Matrix');
}

function timeline() {
  const e = new Ed();
  e.head('Fig. 06 · Timeline', 'A product’s first two years', 'Spacing follows real time, so long quiet stretches look long.');
  const y = TOP + 250;
  const x0 = X0 + 20;
  const W = 1100;
  e.bd.text(x0 + 40, y + 160, '2025', { font: SERIF, size: 140, color: INK, opacity: 8 });
  e.bd.text(x0 + 600, y + 160, '2026', { font: SERIF, size: 140, color: INK, opacity: 8 });
  e.hair(x0, y, W, 0, INK);
  const at = (month: number) => x0 + (month / 24) * W;
  const events: [number, string, string, string, boolean?][] = [
    [1, 'Feb 2025', 'First sketch', 'one page'],
    [4, 'May 2025', 'Private beta', '40 testers'],
    [8, 'Sep 2025', 'Public launch', 'free plan'],
    [13, 'Feb 2026', 'Paid plans', 'first revenue', true],
    [18, 'Jul 2026', 'Team accounts', 'shared boards'],
    [22, 'Nov 2026', 'Mobile app', 'iOS · Android'],
  ];
  events.forEach(([m, date, name, sub, focal], i) => {
    const x = at(m);
    const up = i % 2 === 0;
    e.dot(x, y, focal, 8);
    e.hair(x, up ? y - 70 : y + 12, 0, 58, focal ? ACCENT : RULE);
    const ty = up ? y - 140 : y + 84;
    e.mono(x, ty, date, focal ? ACCENT : SOFT, 'center', 10);
    e.sans(x, ty + 18, name, { bold: true, size: 15, align: 'center' });
    e.mono(x, ty + 40, sub, SOFT, 'center', 10);
  });
  e.legend(y + 360, W, [['dot', 'Milestone'], ['focalDot', 'Turning point']]);
  return e.done('Editorial Timeline');
}

function layers() {
  const e = new Ed();
  e.head('Fig. 07 · Layers', 'Where a web app’s work happens', 'Each layer only talks to the one below it. The orange layer is where the product is decided.');
  const x = X0 + 120;
  const W = 900;
  const rows: [string, string, string, boolean?][] = [
    ['L5', 'Interface', 'pages · forms · charts'],
    ['L4', 'Application logic', 'rules · workflows · prices', true],
    ['L3', 'Services', 'email · payments · search'],
    ['L2', 'Data access', 'queries · cache'],
    ['L1', 'Storage', 'tables · files · backups'],
  ];
  rows.forEach(([n, name, sub, focal], i) => {
    const y = TOP + 30 + i * 84;
    e.bd.rect(x, y, W, 68, { fill: focal ? ACCENT_TINT : i % 2 ? PAPER_2 : WHITE, stroke: focal ? ACCENT : HAIR, strokeWidth: 1, square: true });
    e.mono(x + 20, y + 26, n, focal ? ACCENT : SOFT);
    e.sans(x + 90, y + 23, name, { bold: true, size: 17 });
    e.mono(x + W - 20, y + 27, sub, focal ? ACCENT : SOFT, 'right');
  });
  e.pointer(X0 + 40, TOP + 30 + 5 * 84 - 20, 0, -(5 * 84 - 40), {});
  e.mono(X0 + 40, TOP, 'People', SOFT, 'center', 10);
  e.mono(X0 + 40, TOP + 30 + 5 * 84 - 6, 'Disk', SOFT, 'center', 10);
  e.callout(x, TOP + 480, 'Change the interface every week; change storage once a year.');
  e.legend(TOP + 540, W + 120, [['focal', 'Focal layer'], ['box', 'Layer']]);
  return e.done('Editorial Layer Stack');
}

function swimLanes() {
  const e = new Ed();
  e.head('Fig. 08 · Swim lanes', 'Publishing an article', 'One lane per role. Arrows that cross a lane are hand-offs; the orange one is the step everything waits on.');
  const lanes = ['Author', 'Editor', 'Designer', 'Website'];
  const lx = X0 + 130;
  const W = 1080;
  const LH = 130;
  lanes.forEach((l, i) => {
    const y = TOP + i * LH;
    e.hair(X0, y, W + 130, 0, HAIR);
    e.mono(X0, y + LH / 2 - 8, l, SOFT);
  });
  e.hair(X0, TOP + lanes.length * LH, W + 130, 0, HAIR);
  e.hair(lx - 20, TOP, 0, lanes.length * LH, HAIR);
  const box = (lane: number, col: number, name: string, sub: string, focal = false) =>
    e.node(lx + col * 215, TOP + lane * LH + 30, 180, 70, name, { sub, focal });
  const draft = box(0, 0, 'Write draft', 'shared doc');
  const edit = box(1, 1, 'Edit text', 'tone · facts');
  const fix = box(0, 2, 'Answer notes', 'one round');
  const art = box(2, 2, 'Make pictures', 'header · charts');
  const review = box(1, 3, 'Final review', 'sign-off', true);
  const publish = box(3, 4, 'Publish', 'scheduled');
  e.link(draft, edit, { label: 'hand-off' });
  e.link(edit, fix, { label: 'notes', dashed: true });
  e.link(edit, art);
  e.link(fix, review);
  e.link(art, review);
  e.link(review, publish, { label: 'approved', focal: true });
  e.legend(TOP + lanes.length * LH + 40, W + 130, [['box', 'Step'], ['focal', 'Bottleneck'], ['arrow', 'Next step'], ['dashed', 'Back for changes'], ['focalArrow', 'Release']]);
  return e.done('Editorial Swim Lanes');
}

function dataModel() {
  const e = new Ed();
  e.head('Fig. 09 · Data model', 'A small shop’s data', 'Each box is a table and its columns. Lines show how many rows on one side match the other.');
  const entity = (x: number, y: number, name: string, tag: string, fields: [string, string][], focal = false) => {
    const h = 64 + fields.length * 24;
    const g = [nid()];
    const id = e.bd.rect(x, y, 260, h, { fill: focal ? ACCENT_TINT : WHITE, stroke: focal ? ACCENT : INK, strokeWidth: 1, groupIds: g });
    e.bd.text(x + 14, y + 10, tag.toUpperCase(), { font: MONO, size: 10, color: focal ? ACCENT : SOFT, groupIds: g });
    e.bd.text(x + 14, y + 26, name, { font: SANS_BOLD, size: 17, color: INK, groupIds: g });
    e.bd.line(x, y + 54, [[0, 0], [260, 0]], { color: focal ? ACCENT : HAIR, width: 1 });
    fields.forEach(([f, t], i) => {
      e.bd.text(x + 14, y + 64 + i * 24, f, { font: MONO, size: 12, color: INK, groupIds: g });
      e.bd.text(x + 246, y + 64 + i * 24, t, { font: MONO, size: 12, color: SOFT, align: 'right', groupIds: g });
    });
    return id;
  };
  const customer = entity(X0, TOP + 40, 'Customer', 'table', [['# id', 'uuid'], ['name', 'text'], ['email', 'text · unique'], ['joined_at', 'date']]);
  const order = entity(X0 + 400, TOP + 40, 'Order', 'table · core', [['# id', 'uuid'], ['→ customer_id', 'uuid'], ['status', 'enum'], ['total', 'money'], ['placed_at', 'timestamp']], true);
  const line = entity(X0 + 800, TOP + 40, 'Order line', 'join table', [['→ order_id', 'uuid'], ['→ product_id', 'uuid'], ['quantity', 'int'], ['price', 'money']]);
  const product = entity(X0 + 800, TOP + 300, 'Product', 'table', [['# id', 'uuid'], ['name', 'text'], ['price', 'money'], ['stock', 'int']]);
  e.link(customer, order, { label: '1 · n' });
  e.link(order, line, { label: '1 · n', focal: true });
  e.link(product, line, { label: '1 · n' });
  e.callout(X0, TOP + 330, 'Order is the heart of the model:\nevery report starts from it.');
  e.legend(TOP + 480, 1060, [['focal', 'Core table'], ['box', 'Table'], ['arrow', 'One to many']]);
  return e.done('Editorial Data Model');
}

function pyramid() {
  const e = new Ed();
  e.head('Fig. 10 · Pyramid', 'A healthy content mix', 'The wide base feeds the narrow top. The top is rare and takes the most work.');
  const cx = X0 + 460;
  const top = TOP + 20;
  const H = 520;
  const half = 420;
  const levels: [string, string, string, boolean?][] = [
    ['Flagship guide', 'once a year', 'the reason people come', true],
    ['Long articles', 'every month', '3,000+ words'],
    ['Short posts', 'every week', '600–900 words'],
    ['Notes & links', 'every day', 'a few lines'],
  ];
  const n = levels.length;
  levels.forEach(([name, when, sub, focal], i) => {
    const y1 = top + (i / n) * H;
    const y2 = top + ((i + 1) / n) * H;
    const w1 = (half * (y1 - top)) / H;
    const w2 = (half * (y2 - top)) / H;
    e.poly(
      [
        [cx - w1, y1],
        [cx + w1, y1],
        [cx + w2, y2],
        [cx - w2, y2],
      ],
      focal ? ACCENT_TINT : i % 2 ? PAPER_2 : WHITE,
      focal ? ACCENT : INK,
    );
    const my = (y1 + y2) / 2 + (i === 0 ? 30 : 0);
    e.sans(cx, my - 18, name, { bold: true, size: 15, align: 'center' });
    e.mono(cx, my + 4, sub, SOFT, 'center', 10);
    e.mono(cx + half + 30, my - 6, when, focal ? ACCENT : SOFT);
  });
  e.callout(cx, top + H + 24, 'The base pays for the top; the top gives the base its name.', 'center');
  e.legend(top + H + 90, 1000, [['focal', 'The rare piece'], ['box', 'Regular work']]);
  return e.done('Editorial Pyramid');
}

function barChart() {
  const e = new Ed();
  e.head('Fig. 11 · Bar chart', 'Tasks finished per sprint', 'Eight two-week sprints. One bar is coloured: the record, and the sprint after the team stopped meeting daily.');
  const ox = X0 + 60;
  const oy = TOP + 40;
  const H = 460;
  const W = 960;
  const max = 120;
  for (let v = 0; v <= max; v += 20) {
    const y = oy + H - (v / max) * H;
    e.hair(ox, y, W, 0, v === 0 ? INK : HAIR);
    e.mono(ox - 14, y - 8, String(v), SOFT, 'right', 10);
  }
  const data = [72, 86, 91, 78, 112, 101, 88, 94];
  const slot = W / data.length;
  data.forEach((v, i) => {
    const focal = i === 4;
    const h = (v / max) * H;
    const x = ox + i * slot + slot * 0.2;
    e.bd.rect(x, oy + H - h, slot * 0.6, h, { fill: focal ? ACCENT_TINT : PAPER_2, stroke: focal ? ACCENT : SOFT, strokeWidth: 1, square: true });
    e.mono(x + slot * 0.3, oy + H - h - 22, String(v), focal ? ACCENT : SOFT, 'center', 10);
    e.mono(x + slot * 0.3, oy + H + 12, `S${i + 1}`, focal ? ACCENT : INK, 'center', 11);
  });
  e.mono(ox - 50, oy - 30, 'Tasks', SOFT, 'left', 10);
  e.legend(oy + H + 70, W + 60, [['focal', 'Record sprint'], ['store', 'Other sprints']]);
  return e.done('Editorial Bar Chart');
}

function steps() {
  const e = new Ed();
  e.head('Fig. 12 · Steps', 'Welcoming a new customer', 'Five steps in the first two weeks. The orange one is where most customers decide to stay.');
  const items: [string, string, string, boolean?][] = [
    ['Day 0', 'Welcome call', 'Twenty minutes: their goal, their tools, one first win.'],
    ['Day 1', 'Set up together', 'Import their data and invite one teammate.'],
    ['Day 3', 'First result', 'They finish one real piece of work in the app.', true],
    ['Day 7', 'Check in', 'A short email: what worked, what got in the way.'],
    ['Day 14', 'Plan ahead', 'Agree on the next goal and who to call.'],
  ];
  const W = 228;
  items.forEach(([when, name, text, focal], i) => {
    const x = X0 + i * (W + 24);
    const y = TOP + 30;
    e.hair(x, y, W, 0, focal ? ACCENT : INK);
    e.bd.text(x, y + 16, String(i + 1).padStart(2, '0'), { font: SERIF, size: 64, color: focal ? ACCENT : INK });
    e.mono(x, y + 102, when, focal ? ACCENT : SOFT, 'left', 10);
    e.sans(x, y + 124, name, { bold: true, size: 17 });
    e.sans(x, y + 154, wrap(text, 30), { size: 13, color: MUTED });
  });
  e.legend(TOP + 330, 5 * W + 4 * 24, [['focal', 'Turning point'], ['box', 'Step']]);
  return e.done('Editorial Steps');
}

/* --------------------------------- export -------------------------------- */

export const CORE = { architecture, sequence, flowchart, stateMachine, priorityMatrix, timeline, layers, swimLanes, dataModel, pyramid, barChart, steps };
