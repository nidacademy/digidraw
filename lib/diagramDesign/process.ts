/**
 * Diagram Design boards for processes and plans: process lanes, loops, lifecycles,
 * flowcharts, sequences, journeys, story maps, schedules, kanban, Gantt, branches,
 * fishbone, blueprints, traceability, packets and pathways. Layout ideas from the
 * diagram-design gallery (MIT); every label and example is DigiDraw's own.
 */
import { ACCENT, ACCENT_TINT, Ed, GREYS, HAIR, INK, LINK, MUTED, PAPER_2, RULE, SOFT, TOP, WHITE, X0, wrap } from '@/lib/diagramDesign/ed';

/* Process across teams */
export function processLanes() {
  const e = new Ed();
  e.head('Process · Hand-offs', 'A repair request across four teams', 'Numbered steps left to right, one lane per owner. Step 4 is where requests wait longest.');
  const lanes = ['Customer', 'Front desk', 'Workshop', 'Billing'];
  const LW = 150;
  const SW = 150;
  lanes.forEach((l, i) => {
    e.rect(X0, TOP + i * 110, LW + 7 * SW, 104, { fill: i % 2 ? WHITE : PAPER_2, stroke: HAIR });
    e.mono(X0 + 14, TOP + i * 110 + 44, l, SOFT, 'left', 10);
  });
  const S = (col: number, lane: number, name: string, focal = false) =>
    e.node(X0 + LW + col * SW + 10, TOP + lane * 110 + 18, 128, 68, name, { tag: String(col + 1).padStart(2, '0'), focal });
  const a = S(0, 0, 'Report fault');
  const b = S(1, 1, 'Log ticket');
  const c = S(2, 1, 'Book slot');
  const d = S(3, 2, 'Diagnose', true);
  const f = S(4, 2, 'Repair');
  const g = S(5, 3, 'Invoice');
  const h = S(6, 0, 'Collect');
  e.link(a, b);
  e.link(b, c);
  e.link(c, d, { label: 'hand-off' });
  e.link(d, f, { focal: true, label: 'wait 2 d' });
  e.link(f, g);
  e.link(g, h, { blue: true, label: 'paid' });
  e.legend(TOP + 470, LW + 7 * SW, [['box', 'Step'], ['focal', 'Longest wait'], ['arrow', 'Hand-off'], ['link', 'Back to the customer']]);
  return e.done('Process');
}

/* Loop (and terminal variant) */
function loopBody(e: Ed) {
  const cx = X0 + 470;
  const cy = TOP + 290;
  const R = 230;
  const st: [string, string][] = [
    ['Capture', 'notes in · inbox'],
    ['Sort', 'tag · rank'],
    ['Decide', 'a person approves'],
    ['Act', 'ship the change'],
    ['Measure', 'did it help?'],
    ['Learn', 'write it down'],
  ];
  const hub = e.node(cx - 110, cy - 46, 220, 92, 'Shared notebook', { tag: 'memory', sub: 'every step reads · writes', grey: true });
  const ids = st.map(([n, s], i) => {
    const a = (i / st.length) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * R * 1.25 - 90;
    const y = cy + Math.sin(a) * R - 36;
    return e.node(x, y, 180, 72, n, { sub: s, tag: String(i + 1).padStart(2, '0'), focal: n === 'Decide' });
  });
  ids.forEach((id, i) => e.link(id, ids[(i + 1) % ids.length], { focal: i === 1 || i === 2 }));
  ids.forEach(id => e.link(id, hub, { dashed: true, plain: true }));
  return cy + R + 80;
}

export function loop() {
  const e = new Ed();
  e.head('Loop · Improvement', 'A loop that gets better each turn', 'Six steps clockwise, all writing to one shared notebook. A person approves before anything ships.');
  const y = loopBody(e);
  e.legend(y, 960, [['focal', 'Approval gate'], ['arrow', 'Next step'], ['dashed', 'Reads · writes notes']]);
  return e.done('Loop');
}

export function loopTerminal() {
  const e = new Ed();
  e.bd.rect(X0 - 20, TOP - 210, 1000, 40, { fill: INK, stroke: INK, square: true });
  [0, 1, 2].forEach(i => e.dot(X0 + i * 22, TOP - 190, false, 6, { fill: [ACCENT, GREYS[2], GREYS[3]][i], stroke: 'transparent' }));
  e.code(X0 + 80, TOP - 200, 'loop.sh · improvement loop', { size: 12, color: '#c4c8d1' });
  e.code(X0, TOP - 150, '$ draw --type loop --steps 6', { size: 14, color: ACCENT });
  e.serif(X0, TOP - 110, 'A loop that gets better each turn', { size: 40 });
  e.code(X0, TOP - 52, '# six steps clockwise · one shared notebook · one approval gate', { size: 12, color: SOFT });
  const y = loopBody(e);
  e.code(X0, y, '$ exit 0', { size: 12, color: SOFT });
  return e.done('Loop · terminal');
}

/* Lifecycle */
export function lifecycle() {
  const e = new Ed();
  e.head('State · Lifecycle', 'A newsletter from draft to sent', 'The main rail runs left to right; recovery states sit below it, end states on the right.');
  const rail: [string, string][] = [
    ['Draft', 'writing'],
    ['Editing', 'review copy'],
    ['Scheduled', 'time set'],
    ['Sending', 'in progress'],
    ['Sent', 'done'],
  ];
  e.mono(X0, TOP, 'Main rail', SOFT, 'left', 10);
  const ids = rail.map(([n, s], i) => e.node(X0 + i * 220, TOP + 30, 170, 70, n, { sub: s, focal: n === 'Sending', shape: 'rect' }));
  ids.slice(0, -1).forEach((id, i) => e.link(id, ids[i + 1], { focal: i === 2 }));
  e.mono(X0, TOP + 170, 'Recovery', SOFT, 'left', 10);
  const appr = e.node(X0 + 220, TOP + 200, 170, 66, 'Approval', { sub: 'editor signs off', grey: true });
  const retry = e.node(X0 + 660, TOP + 200, 170, 66, 'Retry delivery', { sub: 'up to 3 times', grey: true });
  e.link(ids[1], appr, { label: 'needs ok' });
  e.link(appr, ids[2], { label: 'approved' });
  e.link(ids[3], retry, { label: 'bounce', focal: true });
  e.link(retry, ids[3], { dashed: true });
  e.mono(X0, TOP + 320, 'End states', SOFT, 'left', 10);
  const cancel = e.node(X0 + 440, TOP + 340, 170, 60, 'Cancelled', { dashed: true });
  const fail = e.node(X0 + 880, TOP + 340, 170, 60, 'Failed', { dashed: true });
  e.link(ids[2], cancel, { dashed: true, label: 'withdraw' });
  e.link(retry, fail, { dashed: true, label: 'gave up' });
  e.legend(TOP + 460, 1050, [['box', 'State'], ['focal', 'Risky state'], ['store', 'Recovery'], ['dashedBox', 'End state']]);
  return e.done('Lifecycle');
}

/* Flowchart · lead intake (the gallery's sketch-import example, renamed) */
export function leadIntake() {
  const e = new Ed();
  e.head('Flowchart · Lead intake', 'New leads, checked once', 'Form entries and uploaded lists go through one intake step; bad rows go back to be fixed.');
  e.container(X0, TOP, 260, 330, 'Capture');
  e.container(X0 + 320, TOP, 760, 330, 'Pipeline');
  const form = e.node(X0 + 30, TOP + 60, 200, 70, 'Web form', { sub: 'one lead' });
  const csv = e.node(X0 + 30, TOP + 200, 200, 70, 'Uploaded list', { sub: 'many rows' });
  const api = e.node(X0 + 350, TOP + 120, 190, 76, 'Intake step', { sub: 'normalise' });
  const ok = e.node(X0 + 600, TOP + 100, 160, 116, 'Valid?', { shape: 'diamond', focal: true });
  const sync = e.node(X0 + 830, TOP + 60, 220, 70, 'Contact sync', { sub: 'dedupe · merge' });
  const fix = e.node(X0 + 830, TOP + 210, 220, 70, 'Fix queue', { sub: 'person reviews', grey: true });
  e.link(form, api, { label: 'submit' });
  e.link(csv, api, { label: 'rows' });
  e.link(api, ok, { label: 'check' });
  e.link(ok, sync, { label: 'yes', focal: true });
  e.link(ok, fix, { label: 'no · fix' });
  e.link(fix, api, { dashed: true, label: 'retry' });
  e.legend(TOP + 390, 1080, [['box', 'Step'], ['focal', 'Decision'], ['store', 'Manual queue'], ['focalArrow', 'Happy path'], ['dashed', 'Retry']]);
  return e.done('Flowchart · lead intake');
}

/* Flowchart · request validation (the gallery's text-diagram import example, renamed) */
export function requestValidation() {
  const e = new Ed();
  e.head('Flowchart · Request validation', 'No token, no order', 'Every request is checked before an order is written. A failed check sends the client back to sign in.');
  const web = e.node(X0, TOP + 40, 180, 66, 'Web', { grey: true });
  const mob = e.node(X0, TOP + 180, 180, 66, 'Mobile', { grey: true });
  const gw = e.node(X0 + 260, TOP + 110, 190, 70, 'Gateway', { sub: 'single entry' });
  const ok = e.node(X0 + 520, TOP + 86, 170, 118, 'Token valid?', { shape: 'diamond', focal: true });
  const ord = e.node(X0 + 780, TOP + 40, 200, 70, 'Order service', { sub: 'write order' });
  const db = e.node(X0 + 1040, TOP + 40, 170, 70, 'Database', { sub: 'orders', grey: true });
  const deny = e.node(X0 + 780, TOP + 200, 200, 66, 'Sign in again', { sub: '401', dashed: true });
  e.link(web, gw, { label: 'request', blue: true });
  e.link(mob, gw, { label: 'request', blue: true });
  e.link(gw, ok, { label: 'verify' });
  e.link(ok, ord, { label: 'yes', focal: true });
  e.link(ord, db, { label: 'write' });
  e.link(ok, deny, { label: 'no' });
  e.link(deny, gw, { dashed: true, label: 'retry' });
  e.legend(TOP + 330, 1210, [['box', 'Step'], ['focal', 'Check'], ['store', 'Client · store'], ['dashed', 'Retry'], ['link', 'Request']]);
  return e.done('Flowchart · request validation');
}

/* Sequence helper */
function lifelines(e: Ed, names: [string, boolean?][], x0: number, gap: number, top: number, len: number) {
  return names.map(([n, focal], i) => {
    const x = x0 + i * gap;
    e.node(x - 80, top, 160, 54, n, { focal });
    e.hair(x, top + 54, 0, len, RULE, true);
    return x;
  });
}

/* Sequence · token refresh (the gallery's text-sequence import example, renamed) */
export function tokenRefresh() {
  const e = new Ed();
  e.head('Sequence · Token refresh', 'When the pass runs out', 'A call either works, or comes back 401; the client then gets a fresh token and tries once more.');
  const [c, api, auth] = lifelines(e, [['Client'], ['Resource API', true], ['Sign-in service']], X0 + 120, 380, TOP, 460);
  let y = TOP + 100;
  const msg = (a: number, b: number, label: string, o: { dashed?: boolean; focal?: boolean } = {}) => {
    e.pointer(a, y, b - a, 0, { label, dashed: o.dashed, focal: o.focal });
    y += 52;
  };
  msg(c, api, 'get /items + token');
  e.container(X0 + 20, y - 14, 900, 320, 'alt');
  e.code(X0 + 70, y - 12, '[token valid]', { size: 10, color: SOFT });
  y += 24;
  msg(api, c, '200 · body', { dashed: true });
  e.hair(X0 + 20, y - 10, 900, 0, HAIR, true);
  e.code(X0 + 34, y - 4, '[token expired]', { size: 10, color: ACCENT });
  y += 14;
  msg(api, c, '401', { dashed: true, focal: true });
  msg(c, auth, 'refresh token');
  msg(auth, c, 'new token', { dashed: true });
  msg(c, api, 'retry once', { focal: true });
  e.rect(api + 30, TOP + 70, 210, 50, { fill: '#fff8e6', stroke: HAIR });
  e.code(api + 42, TOP + 78, 'note: keep the token cache\ncoherent across tabs', { size: 10, color: MUTED });
  e.legend(TOP + 600, 960, [['arrow', 'Call'], ['dashed', 'Reply'], ['focalArrow', 'Refresh path'], ['focal', 'Focal service']]);
  return e.done('Sequence · token refresh');
}

/* Sequence · three-party sign-in */
export function signInSequence() {
  const e = new Ed();
  e.head('Sequence · Delegated sign-in', 'Signing in with another account', 'Four parties, nine messages. The one-time code is exchanged behind the scenes, never in the browser.');
  const xs = lifelines(e, [['Person'], ['Browser'], ['Our app', true], ['Account server']], X0 + 100, 300, TOP, 600);
  const [p, b, app, idp] = xs;
  let y = TOP + 96;
  const msg = (a: number, z: number, label: string, o: { dashed?: boolean; focal?: boolean; blue?: boolean } = {}) => {
    e.pointer(a, y, z - a, 0, { label, ...o });
    y += 58;
  };
  msg(p, b, 'click sign in');
  msg(b, app, 'start');
  msg(app, b, 'redirect + state', { dashed: true });
  msg(b, idp, 'ask permission', { blue: true });
  msg(idp, b, 'one-time code', { dashed: true });
  msg(b, app, 'code + state');
  msg(app, idp, 'swap code (server side)', { focal: true });
  msg(idp, app, 'access token', { dashed: true, focal: true });
  msg(app, b, 'session cookie', { dashed: true });
  e.legend(TOP + 730, 960, [['arrow', 'Request'], ['dashed', 'Reply'], ['link', 'Leaves our site'], ['focalArrow', 'Back channel']]);
  return e.done('Sequence · delegated sign-in');
}

/* Event flow: command → event → view */
export function eventFlow() {
  const e = new Ed();
  e.head('Event flow · Command to view', 'From a click to what people see', 'Three moments left to right. Each has a command, the fact it records, and the view built from that fact.');
  const rows: [string, string][] = [
    ['Command', 'what someone asks for'],
    ['Event', 'what happened · past tense'],
    ['View', 'what the screen shows'],
  ];
  rows.forEach(([r, s], i) => {
    e.rect(X0, TOP + i * 130, 1160, 120, { fill: i === 1 ? '#fbf1ec' : i % 2 ? WHITE : PAPER_2, stroke: HAIR });
    e.mono(X0 + 14, TOP + i * 130 + 14, r, i === 1 ? ACCENT : SOFT, 'left', 10);
    e.code(X0 + 14, TOP + i * 130 + 32, s, { size: 10, color: SOFT });
  });
  const stages: [string, string, string][] = [
    ['Add to basket', 'Item added', 'Basket summary'],
    ['Place order', 'Order placed', 'Order status'],
    ['Pay', 'Payment taken', 'Receipt'],
  ];
  stages.forEach(([c, ev, v], i) => {
    const x = X0 + 230 + i * 320;
    const cid = e.node(x, TOP + 24, 220, 72, c, { tag: 'cmd', sub: 'button' });
    const eid = e.node(x, TOP + 154, 220, 72, ev, { tag: 'event', focal: true, sub: 'stored' });
    const vid = e.node(x, TOP + 284, 220, 72, v, { tag: 'view', sub: 'screen' });
    e.link(cid, eid);
    e.link(eid, vid, { dashed: true, label: 'project' });
  });
  e.legend(TOP + 420, 1160, [['box', 'Command · view'], ['focal', 'Recorded event'], ['dashed', 'Builds the view']]);
  return e.done('Event flow');
}

/* Kanban */
export function kanban() {
  const e = new Ed();
  e.head('Kanban · Flow of work', 'This week on the docs team', 'Work moves right when there is room. Review is at its limit, so nothing new should start.');
  const cols: [string, number, [string, string][]][] = [
    ['Backlog', 0, [['Glossary page', 'docs'], ['Video script', 'media'], ['API examples', 'dev'], ['Rename menu', 'ui']]],
    ['Writing', 3, [['Setup guide', 'docs'], ['Release notes', 'docs']]],
    ['Review', 2, [['Billing FAQ', 'docs'], ['Import how-to', 'docs']]],
    ['Done', 0, [['Shortcuts sheet', 'docs'], ['Help search', 'ui'], ['Welcome mail', 'media']]],
  ];
  cols.forEach(([n, limit, cards], i) => {
    const x = X0 + i * 290;
    const full = limit > 0 && cards.length >= limit;
    e.container(x, TOP, 270, 460, '', { focal: full, fill: full ? '#fbf1ec' : PAPER_2 });
    e.sans(x + 16, TOP + 14, n, { bold: true, size: 15, color: full ? ACCENT : INK });
    e.code(x + 254, TOP + 16, limit ? `${cards.length} / ${limit}` : String(cards.length), { size: 11, color: full ? ACCENT : SOFT, align: 'right' });
    cards.forEach(([c, t], j) => e.node(x + 14, TOP + 50 + j * 96, 242, 82, c, { tag: t, sub: `#${120 + i * 10 + j}` }));
  });
  e.legend(TOP + 510, 1150, [['box', 'Card'], ['focal', 'Column at its limit']]);
  return e.done('Kanban');
}

/* Gantt */
export function gantt() {
  const e = new Ed();
  e.head('Gantt · Plan', 'Moving the shop to a new site', 'Ten weeks, seven tasks. The orange tasks are the critical path: if they slip, launch slips.');
  const tasks: [string, number, number, boolean, string][] = [
    ['Pick a platform', 0, 1.5, true, 'team'],
    ['Copy products', 1.5, 2.5, true, 'content'],
    ['New theme', 1.5, 3.5, false, 'design'],
    ['Payments', 4, 2, true, 'dev'],
    ['Redirects', 5, 1.5, false, 'dev'],
    ['Test orders', 6, 2, true, 'qa'],
    ['Launch', 8, 0.2, true, 'all'],
  ];
  const LW = 220;
  const WK = 80;
  for (let w = 0; w < 10; w++) {
    e.code(X0 + LW + w * WK + WK / 2, TOP, `W${w + 1}`, { size: 10, color: SOFT, align: 'center' });
    e.hair(X0 + LW + w * WK, TOP + 22, 0, tasks.length * 52 + 10, HAIR);
  }
  tasks.forEach(([n, s, d, crit, who], i) => {
    const y = TOP + 32 + i * 52;
    e.sans(X0, y + 4, n, { bold: crit, size: 13 });
    e.code(X0 + LW - 12, y + 6, who, { size: 10, color: SOFT, align: 'right' });
    if (d < 0.5) {
      e.bd.diamond(X0 + LW + s * WK - 12, y - 2, 24, 30, { fill: ACCENT, stroke: ACCENT });
      e.mono(X0 + LW + s * WK + 20, y + 6, 'Go live', ACCENT, 'left', 10);
    } else e.rect(X0 + LW + s * WK, y, d * WK, 28, { fill: crit ? ACCENT_TINT : PAPER_2, stroke: crit ? ACCENT : GREYS[1] });
  });
  const today = X0 + LW + 3 * WK;
  e.hair(today, TOP + 16, 0, tasks.length * 52 + 20, LINK, true);
  e.mono(today + 6, TOP + tasks.length * 52 + 40, 'Today', LINK, 'left', 10);
  e.legend(TOP + tasks.length * 52 + 90, LW + 10 * WK, [['focal', 'Critical path'], ['store', 'Has slack'], ['link', 'Today']]);
  return e.done('Gantt');
}

/* Schedule network */
export function scheduleNetwork() {
  const e = new Ed();
  e.head('Schedule network · Float', 'One task can wait a day', 'Five tasks: B and C run side by side, then join at D. Finish is nine days; C has one day of float.');
  const box = (x: number, y: number, id: string, name: string, es: number, ef: number, ls: number, lf: number, focal: boolean) => {
    const g = e.bd.rect(x, y, 200, 110, { fill: WHITE, stroke: focal ? ACCENT : INK, strokeWidth: focal ? 2 : 1, square: true });
    e.hair(x, y + 30, 200, 0, HAIR);
    e.hair(x, y + 80, 200, 0, HAIR);
    e.code(x + 10, y + 8, `ES ${es}`, { size: 10, color: SOFT });
    e.code(x + 190, y + 8, `EF ${ef}`, { size: 10, color: SOFT, align: 'right' });
    e.sans(x + 100, y + 44, `${id} · ${name}`, { bold: true, size: 13, align: 'center' });
    e.code(x + 10, y + 88, `LS ${ls}`, { size: 10, color: SOFT });
    e.code(x + 190, y + 88, `LF ${lf}`, { size: 10, color: SOFT, align: 'right' });
    const fl = ls - es;
    e.code(x + 100, y + 88, `float ${fl}`, { size: 10, color: fl ? ACCENT : SOFT, align: 'center' });
    return g;
  };
  const a = box(X0, TOP + 120, 'A', 'Brief', 0, 2, 0, 2, false);
  const b = box(X0 + 290, TOP + 20, 'B', 'Design', 2, 5, 2, 5, false);
  const c = box(X0 + 290, TOP + 220, 'C', 'Copy', 2, 4, 3, 5, true);
  const d = box(X0 + 580, TOP + 120, 'D', 'Build', 5, 8, 5, 8, false);
  const f = box(X0 + 870, TOP + 120, 'E', 'Launch', 8, 9, 8, 9, false);
  e.link(a, b, { focal: false });
  e.link(a, c);
  e.link(b, d);
  e.link(c, d, { dashed: true, label: '1 d float' });
  e.link(d, f);
  e.code(X0 + 1090, TOP + 160, 'finish · day 9', { size: 12, color: INK });
  e.legend(TOP + 400, 1070, [['box', 'Task (zero float)'], ['focal', 'Has float'], ['arrow', 'Must finish first']]);
  return e.done('Schedule network');
}

/* Branch graph */
export function branchGraph() {
  const e = new Ed();
  e.head('Branches · History', 'How a fix reached the release', 'Each dot is a saved change. The hotfix branched from the release and was merged back twice.');
  const lanes: [string, number, string][] = [
    ['main', 0, INK],
    ['release/2.4', 1, GREYS[0]],
    ['hotfix', 2, ACCENT],
    ['feature/search', 3, GREYS[1]],
  ];
  const ly = (l: number) => TOP + 40 + l * 80;
  const cx = (i: number) => X0 + 200 + i * 90;
  lanes.forEach(([n, l, c]) => e.code(X0 + 170, ly(l) - 8, n, { size: 12, color: c, align: 'right', bold: c === ACCENT }));
  const line = (l: number, a: number, b: number, c: string) => e.hair(cx(a), ly(l), cx(b) - cx(a), 0, c, false, 2);
  line(0, 0, 10, INK);
  line(1, 2, 9, GREYS[0]);
  line(2, 4, 7, ACCENT);
  line(3, 1, 6, GREYS[1]);
  const bend = (l1: number, i1: number, l2: number, i2: number, c: string) => e.path([[cx(i1), ly(l1)], [cx(i2), ly(l2)]], { color: c, width: 2 });
  bend(0, 1, 3, 2, GREYS[1]);
  bend(0, 1, 1, 2, GREYS[0]);
  bend(1, 3, 2, 4, ACCENT);
  bend(2, 7, 1, 8, ACCENT);
  bend(2, 7, 0, 8, ACCENT);
  bend(3, 6, 0, 7, GREYS[1]);
  const dots: [number, number, string][] = [
    [0, 0, INK], [0, 1, INK], [0, 4, INK], [0, 7, INK], [0, 8, ACCENT], [0, 10, INK],
    [1, 2, GREYS[0]], [1, 3, GREYS[0]], [1, 8, ACCENT], [1, 9, GREYS[0]],
    [2, 4, ACCENT], [2, 5, ACCENT], [2, 6, ACCENT], [2, 7, ACCENT],
    [3, 2, GREYS[1]], [3, 3, GREYS[1]], [3, 5, GREYS[1]], [3, 6, GREYS[1]],
  ];
  dots.forEach(([l, i, c]) => e.dot(cx(i), ly(l), false, 7, { fill: WHITE, stroke: c }));
  e.code(cx(9), ly(1) + 16, 'v2.4.1', { size: 10, color: ACCENT, align: 'center' });
  e.code(cx(10), ly(0) + 16, 'v2.5.0', { size: 10, color: SOFT, align: 'center' });
  e.legend(TOP + 380, 1160, [['dot', 'Saved change'], ['focalArrow', 'Hotfix path'], ['arrow', 'Merge']]);
  return e.done('Branch graph');
}

/* Fishbone */
export function fishbone() {
  const e = new Ed();
  e.head('Fishbone · Causes', 'Why deliveries arrive late', 'The problem sits at the head; each bone is one family of causes. One cause is already proven.');
  const sy = TOP + 230;
  e.hair(X0 + 40, sy, 900, 0, INK, false, 2);
  e.node(X0 + 950, sy - 44, 220, 88, 'Late deliveries', { tag: 'effect', sub: '18% of orders', focal: true });
  const bones: [string, string[], boolean][] = [
    ['Warehouse', ['Picking by hand', 'Stock in two places'], false],
    ['Carriers', ['Single carrier', 'No weekend runs'], false],
    ['Orders', ['Address typos', 'Late cut-off'], true],
    ['Systems', ['Manual label print', 'Nightly sync only'], false],
  ];
  bones.forEach(([n, causes, hot], i) => {
    const up = i % 2 === 0;
    const bx = X0 + 160 + Math.floor(i / 2) * 400;
    const tipY = up ? sy - 180 : sy + 180;
    e.path([[bx, tipY], [bx + 140, sy]], { color: hot ? ACCENT : MUTED, width: hot ? 2 : 1 });
    e.mono(bx - 20, up ? tipY - 26 : tipY + 10, n, hot ? ACCENT : SOFT, 'left', 11);
    causes.forEach((c, k) => {
      const t = (k + 1) / 3;
      const px = bx + 140 * t;
      const py = tipY + (sy - tipY) * t;
      e.hair(px - 130, py, 130, 0, RULE);
      const proven = hot && k === 0;
      e.sans(px - 134, py - 20, c, { size: 13, color: proven ? ACCENT : INK, bold: proven, align: 'left' });
    });
  });
  e.legend(TOP + 470, 1170, [['focal', 'Effect · proven cause'], ['arrow', 'Cause family']]);
  return e.done('Fishbone');
}

/* Journey */
export function journey() {
  const e = new Ed();
  e.head('Journey · First week', 'From trial to paid', 'Five stages: what people do, where it happens, how it feels. The dip comes when they hit the free limit.');
  const stages: [string, string, string, number][] = [
    ['Sign up', 'Fills the form, confirms email', 'home page · mail', 0.6],
    ['First board', 'Picks a template, edits it', 'editor', 0.85],
    ['Invite', 'Adds two teammates', 'share dialog', 0.7],
    ['Hits limit', 'Third board blocked', 'upgrade wall', 0.15],
    ['Upgrade', 'Chooses the team plan', 'billing page', 0.75],
  ];
  const LW = 140;
  const CW = 210;
  const rows = ['Stage', 'Action', 'Touchpoint', 'Feeling'];
  rows.forEach((r, i) => e.mono(X0, TOP + [10, 70, 150, 260][i], r, SOFT, 'left', 10));
  stages.forEach(([s, a, t], i) => {
    const x = X0 + LW + i * CW;
    const low = i === 3;
    e.cell(x, TOP, CW - 10, 44, `${i + 1} · ${s}`, { fill: low ? ACCENT_TINT : INK, stroke: low ? ACCENT : INK, color: low ? ACCENT : WHITE, bold: true });
    e.sans(x + 4, TOP + 64, wrap(a, 24), { size: 13 });
    e.code(x + 4, TOP + 150, t, { size: 11, color: SOFT });
  });
  const fy = (v: number) => TOP + 330 - v * 120;
  e.hair(X0 + LW, fy(0.5), 5 * CW - 10, 0, HAIR, true);
  const pts = stages.map(([, , , v], i) => [X0 + LW + i * CW + (CW - 10) / 2, fy(v)] as [number, number]);
  e.path(pts, { color: MUTED, width: 2, curved: true });
  pts.forEach(([x, y], i) => e.dot(x, y, i === 3, 7, i === 3 ? {} : { fill: WHITE, stroke: INK }));
  e.callout(pts[3][0] + 20, pts[3][1] + 10, 'Say what the limit is\nbefore they reach it.');
  e.legend(TOP + 400, LW + 5 * CW, [['focal', 'Low point'], ['dot', 'How it feels']]);
  return e.done('Journey');
}

/* Story map */
export function storyMap() {
  const e = new Ed();
  e.head('Story map · First release', 'A reporting tool, sliced', 'Activities across the top, steps below them, then thin release slices. Release 1 is the smallest thing that works end to end.');
  const acts: [string, string[][]][] = [
    ['Find data', [['Pick a source'], ['Search tables'], ['Saved sources']]],
    ['Build a report', [['Drag a chart'], ['Filters'], ['Templates']]],
    ['Share it', [['Copy a link'], ['Schedule email'], ['Embed']]],
    ['Trust it', [['Show refresh time'], ['Data notes'], ['Audit trail']]],
  ];
  const LW = 140;
  const CW = 250;
  acts.forEach(([a], i) => e.node(X0 + LW + i * CW, TOP, CW - 20, 56, a, { dark: true }));
  e.mono(X0, TOP + 20, 'Activity', SOFT, 'left', 10);
  const releases = ['Release 1', 'Release 2', 'Later'];
  releases.forEach((r, k) => {
    const y = TOP + 90 + k * 110;
    e.hair(X0, y - 10, LW + 4 * CW, 0, k === 0 ? ACCENT : HAIR, k > 0);
    e.mono(X0, y + 20, r, k === 0 ? ACCENT : SOFT, 'left', 10);
    acts.forEach(([, st], i) => e.node(X0 + LW + i * CW, y + 6, CW - 20, 64, st[k][0], { focal: k === 0, grey: k === 2 }));
  });
  e.legend(TOP + 440, LW + 4 * CW, [['box', 'Story'], ['focal', 'Walking skeleton'], ['store', 'Later']]);
  return e.done('Story map');
}

/* Service blueprint */
export function serviceBlueprint() {
  const e = new Ed();
  e.head('Service blueprint · Clinic visit', 'What happens behind the front desk', 'Customer steps on top, staff below the line of visibility, systems at the bottom.');
  const lanes = ['Evidence', 'Patient', 'Front stage', 'Back stage', 'Systems'];
  const LW = 140;
  const CW = 230;
  const cols = ['Book', 'Arrive', 'See doctor', 'Pay', 'Follow-up'];
  cols.forEach((c, i) => e.mono(X0 + LW + i * CW + (CW - 20) / 2, TOP, c, SOFT, 'center', 10));
  const cells: string[][] = [
    ['Text reminder', 'Waiting room', 'Exam room', 'Receipt', 'Letter'],
    ['Picks a time', 'Checks in', 'Explains pain', 'Taps card', 'Reads advice'],
    ['', 'Greets · checks id', 'Examines', 'Takes payment', ''],
    ['Confirms slot', 'Pulls record', 'Writes notes', 'Codes visit', 'Sends letter'],
    ['Booking calendar', 'Patient record', 'Notes system', 'Billing', 'Mail queue'],
  ];
  lanes.forEach((l, j) => {
    const y = TOP + 30 + j * 92;
    e.rect(X0, y, LW + 5 * CW, 86, { fill: j % 2 ? WHITE : PAPER_2, stroke: HAIR });
    e.mono(X0 + 12, y + 36, l, SOFT, 'left', 10);
    cells[j].forEach((c, i) => {
      if (!c) return;
      const focal = j === 3 && i === 1;
      e.node(X0 + LW + i * CW, y + 12, CW - 20, 62, c, { focal, grey: j === 4, size: 13 });
    });
    if (j === 2) {
      e.hair(X0, y + 88, LW + 5 * CW, 0, ACCENT, true);
      e.mono(X0 + LW + 5 * CW - 4, y + 92, 'Line of visibility', ACCENT, 'right', 9);
    }
  });
  e.legend(TOP + 520, LW + 5 * CW, [['box', 'Step'], ['focal', 'Usual delay'], ['store', 'System']]);
  return e.done('Service blueprint');
}

/* Requirement traceability */
export function traceability() {
  const e = new Ed();
  e.head('Traceability · Requirement to proof', 'Every promise has a test, except one', 'Requirements trace from their source to the design part and the check that proves them.');
  const cols = ['Source', 'Requirement', 'Design', 'Verification'];
  const CW = 280;
  cols.forEach((c, i) => e.mono(X0 + i * CW, TOP, c, SOFT, 'left', 10));
  const rows: [string, string, string, string | null][] = [
    ['Support calls · notes', 'R1 · Export to file', 'Export module', 'Test E-12 · pass'],
    ['Contract · clause 4', 'R2 · Data stays in region', 'Storage policy', 'Audit A-3 · pass'],
    ['Interviews · round 2', 'R3 · Undo any change', 'History store', null],
  ];
  rows.forEach(([s, r, d, v], i) => {
    const y = TOP + 30 + i * 120;
    const a = e.node(X0, y, CW - 60, 72, s, { grey: true, size: 13 });
    const b = e.node(X0 + CW, y, CW - 60, 72, r, { size: 13, tag: 'req' });
    const c = e.node(X0 + 2 * CW, y, CW - 60, 72, d, { size: 13, tag: 'design' });
    const z = v ? e.node(X0 + 3 * CW, y, CW - 60, 72, v, { size: 13, tag: 'check' }) : e.node(X0 + 3 * CW, y, CW - 60, 72, 'No check yet', { focal: true, dashed: true, size: 13, tag: 'gap' });
    e.link(a, b, { plain: true });
    e.link(b, c);
    e.link(c, z, { dashed: !v, focal: !v });
  });
  e.legend(TOP + 410, 4 * CW - 60, [['store', 'Source'], ['box', 'Linked item'], ['focal', 'Missing proof']]);
  return e.done('Requirement traceability');
}

/* Procedure chart */
export function procedureChart() {
  const e = new Ed();
  e.head('Procedure chart · Expense claim', 'The claim waits a day for its approver', 'One row per step. The left column says who does it; the right columns show which office is involved.');
  const offices = ['Employee', 'Manager', 'Finance'];
  const LW = 420;
  const CW = 170;
  e.cell(X0, TOP, LW, 44, 'Step · who does what', { fill: INK, stroke: INK, color: WHITE, bold: true, align: 'left' });
  offices.forEach((o, i) => e.cell(X0 + LW + i * CW, TOP, CW, 44, o, { fill: INK, stroke: INK, color: WHITE, bold: true }));
  const rows: [string, number, string, boolean][] = [
    ['1 · Fills the claim, adds receipts', 0, 'form', false],
    ['2 · Sends it for approval', 0, 'send', false],
    ['3 · Reviews and approves', 1, 'wait 1 day', true],
    ['4 · Checks the receipts', 2, 'check', false],
    ['5 · Pays with the next salary', 2, 'pay', false],
  ];
  rows.forEach(([s, col, tag, slow], i) => {
    const y = TOP + 52 + i * 60;
    e.cell(X0, y, LW, 52, s, { align: 'left', fill: slow ? ACCENT_TINT : WHITE, stroke: slow ? ACCENT : HAIR, color: slow ? ACCENT : INK });
    offices.forEach((_, k) => e.rect(X0 + LW + k * CW, y, CW, 52, { fill: WHITE, stroke: HAIR }));
    const cx = X0 + LW + col * CW + CW / 2;
    e.dot(cx, y + 20, slow, 8, slow ? {} : { fill: INK });
    e.code(cx, y + 32, tag, { size: 10, color: slow ? ACCENT : SOFT, align: 'center' });
    if (i > 0) {
      const pc = X0 + LW + rows[i - 1][1] * CW + CW / 2;
      e.path([[pc, y - 60 + 28], [pc, y - 4], [cx, y - 4], [cx, y + 10]], { color: RULE });
    }
  });
  e.legend(TOP + 380, LW + 3 * CW, [['dot', 'Who acts'], ['focal', 'Where it waits']]);
  return e.done('Procedure chart');
}

/* Packet structure */
export function packetStructure() {
  const e = new Ed();
  e.head('Packet · Fields', 'Every field has a bit range', 'A made-up 64-bit frame in two rows of 32 bits. The length field decides how much follows.');
  const BW = 32;
  const row = (y: number, fields: [string, number, number, boolean?][]) => {
    for (const [n, from, to, focal] of fields) {
      const x = X0 + (from % 32) * BW;
      const w = (to - from + 1) * BW;
      e.rect(x, y, w, 80, { fill: focal ? ACCENT_TINT : WHITE, stroke: focal ? ACCENT : INK });
      e.sans(x + w / 2, y + 20, n, { bold: true, size: 14, align: 'center', color: focal ? ACCENT : INK });
      e.code(x + w / 2, y + 44, `${from}–${to} · ${to - from + 1}b`, { size: 10, color: focal ? ACCENT : SOFT, align: 'center' });
    }
  };
  [0, 8, 16, 24, 32].forEach(b => e.code(X0 + b * BW, TOP, String(b), { size: 10, color: SOFT, align: 'center' }));
  row(TOP + 24, [['Version', 0, 3], ['Flags', 4, 7], ['Length', 8, 23, true], ['Kind', 24, 31]]);
  row(TOP + 120, [['Sequence', 32, 47], ['Checksum', 48, 63]]);
  e.mono(X0 + 32 * BW + 20, TOP + 56, 'Row 1', SOFT, 'left', 10);
  e.mono(X0 + 32 * BW + 20, TOP + 152, 'Row 2', SOFT, 'left', 10);
  e.callout(X0, TOP + 230, 'Read the length first: it says how many bytes of payload follow the header.');
  e.legend(TOP + 290, 32 * BW, [['box', 'Field'], ['focal', 'Field to read first']]);
  return e.done('Packet structure');
}

/* Pathway (process description notation) */
export function pathway() {
  const e = new Ed();
  e.head('Pathway · Process notation', 'How starch becomes energy', 'Rounded boxes are substances, small squares are reactions, the circle-ended line is a helper (enzyme).');
  e.container(X0, TOP, 1120, 380, 'Cell');
  const sub = (x: number, y: number, n: string, s: string, focal = false) => e.node(x, y, 170, 64, n, { sub: s, focal, shape: 'rect' });
  const rx = (x: number, y: number) => e.bd.rect(x - 12, y - 12, 24, 24, { fill: WHITE, stroke: INK, strokeWidth: 1, square: true });
  const starch = sub(X0 + 30, TOP + 150, 'Starch', 'long chain');
  const r1 = rx(X0 + 290, TOP + 182);
  const malt = sub(X0 + 360, TOP + 150, 'Maltose', 'two sugars');
  const r2 = rx(X0 + 620, TOP + 182);
  const glu = sub(X0 + 690, TOP + 150, 'Glucose', 'one sugar', true);
  const r3 = rx(X0 + 940, TOP + 182);
  const atp = sub(X0 + 950, TOP + 260, 'Energy', 'for the cell');
  const enz1 = sub(X0 + 210, TOP + 40, 'Amylase', 'enzyme');
  const enz2 = sub(X0 + 540, TOP + 40, 'Maltase', 'enzyme');
  e.link(starch, r1, { plain: true });
  e.link(r1, malt);
  e.link(malt, r2, { plain: true });
  e.link(r2, glu, { focal: true });
  e.link(glu, r3, { plain: true });
  e.link(r3, atp);
  e.bd.arrow(enz1, r1, { color: MUTED, width: 1, head: 'circle_outline' });
  e.bd.arrow(enz2, r2, { color: MUTED, width: 1, head: 'circle_outline' });
  e.legend(TOP + 440, 1120, [['box', 'Substance'], ['focal', 'Key product'], ['arrow', 'Produces'], ['dot', 'Helps (enzyme)']]);
  return e.done('Pathway');
}

/* Scenario matrix */
export function scenarioMatrix() {
  const e = new Ed();
  e.head('Quadrant · Scenarios', 'Office work in 2030', 'Two independent drivers make four possible futures. Each gets a name and a short story; one is our bet.');
  const S = 300;
  const cx = X0 + 160 + S;
  const cy = TOP + 40 + S;
  const quads: [number, number, string, string, boolean][] = [
    [0, 0, 'Busy campus', 'Mostly in the office,\nlittle automation.', false],
    [1, 0, 'Smart office', 'In the office,\nroutine work automated.', false],
    [0, 1, 'Scattered teams', 'Remote, still manual;\nmeetings everywhere.', false],
    [1, 1, 'Quiet network', 'Remote and automated;\nsmall, focused teams.', true],
  ];
  for (const [qx, qy, n, s, bet] of quads) {
    const x = cx - S + qx * S;
    const y = cy - S + qy * S;
    e.rect(x + 4, y + 4, S - 8, S - 8, { fill: bet ? ACCENT_TINT : WHITE, stroke: bet ? ACCENT : HAIR });
    e.serif(x + 24, y + 24, n, { size: 32, color: bet ? ACCENT : INK });
    e.sans(x + 24, y + 80, s, { size: 17, color: MUTED });
    if (bet) e.mono(x + 24, y + S - 40, 'Our bet', ACCENT, 'left', 10);
  }
  e.hair(cx - S, cy, 2 * S, 0, INK, false, 2);
  e.hair(cx, cy - S, 0, 2 * S, INK, false, 2);
  e.mono(cx + S + 14, cy - 8, 'More automation →', SOFT, 'left', 10);
  e.mono(cx, cy + S + 14, 'More remote ↓', SOFT, 'center', 10);
  e.legend(cy + S + 60, 2 * S + 320, [['box', 'Scenario'], ['focal', 'Chosen bet']]);
  return e.done('Scenario matrix');
}
