/**
 * Diagram Design boards for systems: architecture variants, current state, nested
 * scopes, trees, org chart, high-level stacks, data platforms, deployment,
 * dependencies, classes and schemas. Layout ideas from the diagram-design gallery
 * (MIT); every label and example is DigiDraw's own, with generic names only.
 */
import {
  ACCENT,
  ACCENT_TINT,
  Ed,
  HAIR,
  INK,
  LINK,
  MUTED,
  PAPER_2,
  RULE,
  SOFT,
  TOP,
  WHITE,
  X0,
} from '@/lib/diagramDesign/ed';

/* 01a · Architecture · data lake */
export function dataLake() {
  const e = new Ed();
  e.head('Architecture · Data lake', 'One lake, many readers', 'Raw data lands once in the lake; every tool on the right reads the same copy.');
  const cols = ['Sources', 'Ingest', 'Data lake', 'Query', 'Use'];
  const cx = (i: number) => X0 + i * 250;
  cols.forEach((c, i) => e.container(cx(i), TOP, 220, 400, c, { focal: i === 2, fill: i === 2 ? '#fbf1ec' : PAPER_2 }));
  const app = e.node(cx(0) + 20, TOP + 60, 180, 76, 'App servers', { tag: 'src', sub: 'events · logs' });
  const db = e.node(cx(0) + 20, TOP + 200, 180, 76, 'Databases', { tag: 'src', sub: 'change feed', grey: true });
  const stream = e.node(cx(1) + 20, TOP + 60, 180, 76, 'Stream collector', { tag: 'flow', sub: 'route · clean' });
  const batch = e.node(cx(1) + 20, TOP + 200, 180, 76, 'Batch scheduler', { tag: 'job', sub: 'nightly loads' });
  const lake = e.node(cx(2) + 20, TOP + 130, 180, 86, 'Object store', { tag: 'store', sub: 'open files · parquet', focal: true });
  const sql = e.node(cx(3) + 20, TOP + 60, 180, 76, 'SQL engine', { tag: 'query', sub: 'any format' });
  const fast = e.node(cx(3) + 20, TOP + 200, 180, 76, 'Fast analytics', { tag: 'query', sub: 'cached tables' });
  const dash = e.node(cx(4) + 20, TOP + 40, 180, 70, 'Dashboards', { tag: 'bi', sub: 'reports' });
  const nb = e.node(cx(4) + 20, TOP + 160, 180, 70, 'Notebooks', { tag: 'lab', sub: 'exploration' });
  const scripts = e.node(cx(4) + 20, TOP + 280, 180, 70, 'Scripts', { tag: 'code', sub: 'batch · ml' });
  e.link(app, stream);
  e.link(db, batch);
  e.link(stream, lake, { label: 'raw', focal: true });
  e.link(batch, lake, { focal: true });
  e.link(lake, sql, { label: 'read' });
  e.link(lake, fast);
  e.link(sql, dash);
  e.link(fast, nb);
  e.link(fast, scripts);
  e.link(scripts, lake, { label: 'write back', dashed: true });
  e.legend(TOP + 460, 1220, [['focal', 'The lake (focal)'], ['box', 'Tool'], ['store', 'Source store'], ['focalArrow', 'Lands in the lake'], ['dashed', 'Write-back']]);
  return e.done('Architecture · data lake');
}

/* 01b · Architecture · order platform (the gallery's draw.io example, without the name) */
export function orderPlatform() {
  const e = new Ed();
  e.head('Architecture · Order platform', 'Every request enters through one door', 'Two apps share a gateway; it checks who is calling, then routes the order.');
  e.container(X0, TOP, 230, 330, 'Edge');
  e.container(X0 + 290, TOP, 640, 250, 'Core services');
  e.container(X0 + 290, TOP + 290, 640, 150, 'Data');
  const web = e.node(X0 + 25, TOP + 60, 180, 70, 'Web app', { tag: 'client', grey: true });
  const mobile = e.node(X0 + 25, TOP + 190, 180, 70, 'Mobile app', { tag: 'client', grey: true });
  const gw = e.node(X0 + 330, TOP + 100, 200, 80, 'API gateway', { tag: 'edge', sub: 'single entry', focal: true });
  const auth = e.node(X0 + 680, TOP + 40, 210, 70, 'Auth service', { sub: 'token check' });
  const orders = e.node(X0 + 680, TOP + 150, 210, 70, 'Orders service', { sub: 'order write' });
  const pg = e.node(X0 + 320, TOP + 340, 170, 70, 'Database', { sub: 'orders', grey: true });
  const obj = e.node(X0 + 525, TOP + 340, 170, 70, 'Object store', { sub: 'archive', grey: true });
  const cache = e.node(X0 + 730, TOP + 340, 170, 70, 'Cache', { sub: 'sessions', grey: true });
  e.link(web, gw, { label: 'https', blue: true });
  e.link(mobile, gw, { label: 'https', blue: true });
  e.link(gw, auth, { label: 'verify', focal: true });
  e.link(gw, orders, { label: 'route' });
  e.link(orders, pg, { label: 'sql' });
  e.link(orders, obj, { label: 'archive', dashed: true });
  e.link(auth, cache, { label: 'cache', dashed: true });
  e.legend(TOP + 500, 930, [['focal', 'Focal'], ['box', 'Service'], ['store', 'Store'], ['link', 'Call'], ['dashed', 'Async']]);
  return e.done('Architecture · order platform');
}

/* 01c · Secure paved road (still; the walkthrough is built from it) */
export function pavedRoad() {
  const e = new Ed();
  e.head('Pattern · Paved road', 'One safe way to production', 'Approved changes follow the paved road through checked gates; a shortcut is stopped at the boundary.');
  e.container(X0, TOP, 270, 400, 'Public side');
  e.container(X0 + 320, TOP, 400, 400, 'Governed zone');
  e.container(X0 + 770, TOP, 300, 400, 'Production');
  const dev = e.node(X0 + 25, TOP + 50, 220, 76, 'Developer laptop', { sub: 'signed identity' });
  const rogue = e.node(X0 + 25, TOP + 230, 220, 76, 'Unknown caller', { sub: 'no key', focal: true });
  const pipe = e.node(X0 + 345, TOP + 50, 350, 76, 'Build pipeline', { sub: 'signed build · policy check' });
  const gate = e.node(X0 + 345, TOP + 150, 350, 76, 'Security gate', { sub: 'signature · scan' });
  const wall = e.node(X0 + 345, TOP + 230, 170, 76, 'Firewall', { sub: 'blocked', focal: true });
  const audit = e.node(X0 + 345, TOP + 320, 350, 60, 'Audit log', { sub: 'append only', grey: true });
  const api = e.node(X0 + 795, TOP + 50, 250, 76, 'Production gateway', { sub: 'mutual tls' });
  const core = e.node(X0 + 795, TOP + 170, 250, 76, 'Core database', { sub: 'road access only', grey: true });
  const soc = e.node(X0 + 795, TOP + 300, 250, 76, 'Security desk', { sub: 'live alerts' });
  e.link(dev, pipe, { label: 'push' });
  e.link(pipe, gate);
  e.link(gate, api, { label: 'approved' });
  e.link(api, core);
  e.link(rogue, wall, { label: 'bypass', focal: true, dashed: true });
  e.link(wall, audit, { dashed: true });
  e.link(audit, soc, { label: 'alert' });
  e.legend(TOP + 460, 1070, [['arrow', 'Paved road'], ['focalArrow', 'Blocked attempt'], ['box', 'Road step'], ['focal', 'Threat · block'], ['store', 'Record']]);
  return e.done('Secure paved road');
}

/* 01d · Architecture · containment */
export function containment() {
  const e = new Ed();
  e.head('Architecture · Containment', 'The database sits outside the app network', 'What lives inside what. Read the nesting first, then the one line that crosses it.');
  e.container(X0, TOP, 1060, 470, 'Account', { dashed: true, fill: '#f0f0f0' });
  e.container(X0 + 30, TOP + 40, 1000, 400, 'Resource group');
  const sql = e.node(X0 + 60, TOP + 80, 170, 70, 'Managed database', { tag: 'db', sub: 'managed' });
  const keys = e.node(X0 + 260, TOP + 80, 170, 70, 'Key store', { tag: 'kv', sub: 'managed' });
  e.container(X0 + 60, TOP + 180, 420, 240, 'Network · app', { fill: WHITE });
  e.container(X0 + 530, TOP + 180, 470, 240, 'Network · data', { fill: WHITE });
  const api = e.node(X0 + 160, TOP + 260, 200, 80, 'Checkout API', { tag: 'app', sub: 'app subnet', focal: true });
  const pe1 = e.node(X0 + 570, TOP + 250, 180, 70, 'Private link · db', { tag: 'pe' });
  const pe2 = e.node(X0 + 790, TOP + 250, 180, 70, 'Private link · keys', { tag: 'pe' });
  e.link(api, pe1, { label: 'sql · 1433', focal: true });
  e.link(pe1, sql, { dashed: true });
  e.link(pe2, keys, { dashed: true });
  e.callout(X0 + 560, TOP + 350, 'Traffic stays private: it never leaves through the internet.');
  e.legend(TOP + 530, 1060, [['dashedBox', 'Account boundary'], ['store', 'Group'], ['box', 'Managed service'], ['focal', 'Workload'], ['dashed', 'Private endpoint']]);
  return e.done('Architecture · containment');
}

/* 02 · Architecture delta */
export function architectureDelta() {
  const e = new Ed();
  e.head('Architecture · Delta', 'Order fulfilment, before and after', 'Two snapshots and the list of what changed between them. Dashed means removed, orange means changed.');
  const col = (x: number, label: string, sub: string) => {
    e.sans(x, TOP, label, { bold: true, size: 15 });
    e.code(x, TOP + 22, sub, { size: 11, color: SOFT });
  };
  col(X0, 'Before', 'synchronous dispatch · v1');
  col(X0 + 420, 'Changes', 'four parts · three links');
  col(X0 + 820, 'After', 'queued fulfilment · v2');
  const B = (y: number, name: string, o = {}) => e.node(X0, TOP + y, 200, 64, name, o);
  const shop = B(70, 'Storefront', { tag: 'web' });
  const api = B(170, 'Orders API', { tag: 'api', sub: 'v1', focal: true });
  const disp = B(270, 'Dispatcher', { tag: 'legacy', dashed: true });
  const db = B(370, 'Orders database', { tag: 'db', grey: true });
  e.link(shop, api);
  e.link(api, disp, { dashed: true });
  e.link(disp, db, { dashed: true });
  const A = (y: number, name: string, o = {}) => e.node(X0 + 820, TOP + y, 200, 64, name, o);
  const shop2 = A(70, 'Storefront', { tag: 'web' });
  const api2 = A(170, 'Orders API', { tag: 'api', sub: 'v2', focal: true });
  const queue = A(270, 'Order queue', { tag: 'new', sub: 'durable' });
  const db2 = A(370, 'Orders database', { tag: 'db', grey: true });
  const worker = e.node(X0 + 1060, TOP + 270, 170, 64, 'Fulfilment worker', { tag: 'moved' });
  e.link(shop2, api2);
  e.link(api2, queue, { focal: true });
  e.link(queue, worker);
  e.link(worker, db2);
  const changes: [string, string][] = [
    ['Changed', 'Orders API v1 → v2'],
    ['Removed', 'Retire the dispatcher'],
    ['Added', 'Durable order queue'],
    ['Moved', 'Worker now reads the queue'],
    ['Rewired', 'API → queue, not dispatcher'],
    ['Kept', 'Storefront · database'],
  ];
  changes.forEach(([k, v], i) => {
    const y = TOP + 70 + i * 54;
    e.code(X0 + 420, y, String(i + 1).padStart(2, '0'), { size: 11, color: i === 0 ? ACCENT : SOFT });
    e.mono(X0 + 460, y, k, i === 0 ? ACCENT : SOFT, 'left', 10);
    e.sans(X0 + 460, y + 16, v, { size: 13 });
  });
  e.hair(X0 + 390, TOP, 0, 440, HAIR);
  e.hair(X0 + 790, TOP, 0, 440, HAIR);
  e.legend(TOP + 480, 1230, [['box', 'Unchanged'], ['focal', 'Changed'], ['dashedBox', 'Removed'], ['dashed', 'Removed link'], ['focalArrow', 'New link']]);
  return e.done('Architecture delta');
}

/* 03 · IT current state */
export function itCurrentState() {
  const e = new Ed();
  e.head('IT current state · Retail', 'How the weekly sales report is made today', 'File exports, desktop spreadsheets and hand copying before there is any shared data platform.');
  e.container(X0, TOP, 330, 400, 'Collection');
  e.container(X0 + 380, TOP, 330, 400, 'Processing');
  e.container(X0 + 760, TOP, 330, 400, 'Distribution');
  const pos = e.node(X0 + 25, TOP + 50, 280, 70, 'Till exports', { sub: 'nightly · csv' });
  const web = e.node(X0 + 25, TOP + 160, 280, 70, 'Web shop export', { sub: 'orders · flat file' });
  const sup = e.node(X0 + 25, TOP + 270, 280, 70, 'Supplier prices', { sub: 'external · xlsx', dashed: true });
  const drive = e.node(X0 + 405, TOP + 50, 280, 80, 'Shared drive', { sub: 'no versions · folders', focal: true });
  const sheets = e.node(X0 + 405, TOP + 180, 280, 80, 'Spreadsheet hand-offs', { sub: 'macros · copy and paste' });
  const erp = e.node(X0 + 405, TOP + 300, 280, 70, 'Stock system', { sub: 'on premises', grey: true });
  const portal = e.node(X0 + 785, TOP + 50, 280, 70, 'Report page', { sub: 'manual refresh', focal: true });
  const mail = e.node(X0 + 785, TOP + 170, 280, 70, 'Email packs', { sub: 'weekly · pdf' });
  const mgrs = e.node(X0 + 785, TOP + 290, 280, 70, 'Area managers', { sub: '12 regions', dashed: true });
  e.link(pos, drive, { label: 'csv', blue: true });
  e.link(web, drive, { label: 'export', blue: true });
  e.link(sup, sheets, { label: 'xlsx', blue: true, dashed: true });
  e.link(drive, sheets, { label: 'copy', focal: true });
  e.link(erp, sheets, { label: 'lookup' });
  e.link(sheets, portal, { label: 'paste', focal: true });
  e.link(portal, mail, { label: 'pdf' });
  e.link(mail, mgrs, { label: 'email', dashed: true });
  e.legend(TOP + 460, 1090, [['link', 'Data flow'], ['focalArrow', 'Pain point'], ['dashedBox', 'Outside party'], ['focal', 'Bottleneck']]);
  return e.done('IT current state');
}

/* 14 · Nested */
export function nested() {
  const e = new Ed();
  e.head('Nested · Settings', 'Settings flow inward', 'Each level inherits everything around it and may add its own rules.');
  const levels = ['Organisation', 'Department', 'Team', 'Project'];
  levels.forEach((l, i) => {
    const p = i * 46;
    e.bd.rect(X0 + p, TOP + p, 900 - p * 2, 420 - p * 2, { fill: i === 3 ? ACCENT_TINT : i % 2 ? WHITE : PAPER_2, stroke: i === 3 ? ACCENT : HAIR, strokeWidth: 1 });
    e.code(X0 + p + 16, TOP + p + 12, `/${l.toLowerCase()}`, { size: 11, color: i === 3 ? ACCENT : SOFT });
  });
  e.sans(X0 + 450, TOP + 190, 'Project settings', { bold: true, size: 20, align: 'center' });
  e.mono(X0 + 450, TOP + 222, 'inherit every level above', SOFT, 'center', 11);
  e.callout(X0 + 940, TOP + 20, 'Nothing is imported or\ncopied: the folder you\nare in is the setting.');
  e.legend(TOP + 480, 900, [['store', 'Outer level'], ['box', 'Inner level'], ['focal', 'Where you work']]);
  return e.done('Nested');
}

/* 15 · Tree */
export function tree() {
  const e = new Ed();
  e.head('Tree · Taxonomy', 'A team skills map', 'One root, three branches, the leaves people actually ask for. Read top down.');
  const root = e.node(X0 + 450, TOP + 20, 200, 64, 'Skills', { tag: 'root', focal: true });
  const branches: [string, string, [string, string][]][] = [
    ['Design', 'ui · visual · ux', [['Polish', 'align · space'], ['Critique', 'hierarchy']]],
    ['Engineering', 'ship · review · test', [['Review', 'pre-merge'], ['Ship', 'deploy · verify']]],
    ['Research', 'learn · explain', [['Interviews', 'five a week'], ['Analysis', 'evidence']]],
  ];
  e.mono(X0 - 10, TOP + 40, 'Tier 0', SOFT, 'right', 10);
  e.mono(X0 - 10, TOP + 170, 'Tier 1', SOFT, 'right', 10);
  e.mono(X0 - 10, TOP + 310, 'Tier 2', SOFT, 'right', 10);
  branches.forEach(([name, sub, leaves], i) => {
    const bx = X0 + i * 400;
    const b = e.node(bx + 90, TOP + 150, 200, 64, name, { tag: 'cat', sub });
    e.link(root, b, { plain: true });
    leaves.forEach(([l, ls], j) => {
      const leaf = e.node(bx + j * 190, TOP + 290, 170, 60, l, { sub: ls });
      e.link(b, leaf, { plain: true });
    });
  });
  e.legend(TOP + 400, 1150, [['focal', 'Root'], ['box', 'Branch · leaf']]);
  return e.done('Tree');
}

/* 15a · Tree · block decomposition */
export function blockDecomposition() {
  const e = new Ed();
  e.head('Tree · Block decomposition', 'What a payment service is made of', 'Each block has an id, so a requirement or a test can point at it.');
  const root = e.node(X0 + 380, TOP + 30, 260, 74, 'Payment service', { tag: 'PAY-001', sub: 'request → settlement', focal: true });
  const kids: [string, string, string][] = [
    ['Card check', 'PAY-001.1', 'card → token'],
    ['Fraud screen', 'PAY-001.2', 'token → score'],
    ['Settlement ledger', 'PAY-001.3', 'release → ledger'],
  ];
  kids.forEach(([n, id, s], i) => {
    const k = e.node(X0 + 40 + i * 340, TOP + 200, 260, 74, n, { tag: id, sub: s });
    e.link(root, k, { plain: true });
  });
  e.mono(X0 - 10, TOP + 55, 'Tier 0 · root', SOFT, 'right', 10);
  e.mono(X0 - 10, TOP + 225, 'Tier 1', SOFT, 'right', 10);
  e.legend(TOP + 340, 1040, [['focal', 'System'], ['box', 'Block']]);
  return e.done('Tree · block decomposition');
}

/* 16 · Org chart */
export function orgChart() {
  const e = new Ed();
  e.head('Org chart · Responsibilities', 'Who answers what', 'The front door routes work to four pods; specialists sit under the pod that owns them. Gaps stay visible.');
  e.mono(X0 - 10, TOP + 40, 'Front door', SOFT, 'right', 10);
  e.mono(X0 - 10, TOP + 170, 'Pods', SOFT, 'right', 10);
  e.mono(X0 - 10, TOP + 300, 'Specialists', SOFT, 'right', 10);
  const front = e.node(X0 + 470, TOP + 20, 220, 66, 'Front desk', { tag: 'front', sub: 'routes every request', focal: true });
  const pods: [string, string, string[]][] = [
    ['Growth', 'ads · analytics', ['Ad buyer', 'Offers']],
    ['Content', 'mail · blog', ['Copy writer']],
    ['Commerce', 'shop · billing', ['Shop admin', 'Themes']],
    ['Systems', 'tools · health', ['Pipeline care']],
  ];
  let sx = X0;
  pods.forEach(([p, sub, specs], i) => {
    const px = X0 + i * 300;
    const pod = e.node(px + 50, TOP + 150, 190, 64, p, { tag: 'pod', sub });
    e.link(front, pod, { plain: true });
    specs.forEach(s => {
      const sp = e.node(sx, TOP + 280, 140, 60, s, { grey: specs.length === 1 && i === 3 });
      e.link(pod, sp, { plain: true });
      sx += 175;
    });
  });
  e.bd.rect(X0 + 100, TOP + 380, 1000, 50, { fill: 'transparent', stroke: MUTED, strokeWidth: 1, dashed: true });
  e.sans(X0 + 120, TOP + 395, 'Gaps stay visible:', { bold: true, size: 12 });
  e.code(X0 + 250, TOP + 397, 'roles without an owner · missing approval steps · names that differ', { size: 11, color: SOFT });
  e.legend(TOP + 470, 1150, [['focal', 'Front door'], ['box', 'Pod · owner'], ['dashedBox', 'Needs setup · gap']]);
  return e.done('Org chart');
}

/* 29 / 29a · High-level */
function highLevelBody(e: Ed, vertical: boolean) {
  const stages = ['Sources', 'Ingest', 'Storage', 'Transform', 'Present'];
  const W = vertical ? 1040 : 1200;
  const sw = W / stages.length;
  stages.forEach((s, i) => {
    const x = X0 + i * sw;
    e.poly(
      [
        [x, TOP],
        [x + sw - 14, TOP],
        [x + sw, TOP + 14],
        [x + sw - 14, TOP + 28],
        [x, TOP + 28],
        [x + 14, TOP + 14],
      ],
      INK,
      INK,
    );
    e.mono(x + sw / 2, TOP + 8, s, WHITE, 'center', 10);
  });
  e.container(X0, TOP + 44, W, 400, '');
  e.mono(X0 + 14, TOP + 56, 'Sources', SOFT, 'left', 10);
  const srcs = ['Web forms', 'File drop', 'Database link', 'Old system'].map((n, i) =>
    e.node(X0 + 14, TOP + 80 + i * 86, 190, 70, n, { tag: 'ext', sub: ['survey · admin', 'batch · landing', 'change feed · sql', 'trade data'][i] }),
  );
  e.rect(X0 + 240, TOP + 64, W - 260, 50, { fill: WHITE, stroke: HAIR });
  e.sans(X0 + 240 + (W - 260) / 2, TOP + 72, 'Orchestration · workflow schedule', { bold: true, size: 13, align: 'center' });
  e.code(X0 + 240 + (W - 260) / 2, TOP + 92, 'runs every step below on time', { size: 10, color: SOFT, align: 'center' });
  const ing = e.node(X0 + 250, TOP + 150, 170, 76, 'Collector', { tag: 'etl', sub: 'collect · route' });
  const store = e.node(X0 + 250 + sw - 30, TOP + 260, 180, 80, 'Object storage', { tag: 'store', sub: 'raw · curated', focal: true });
  const sql = e.node(X0 + 250 + sw - 30, TOP + 140, 180, 70, 'SQL layer', { tag: 'sql', sub: 'virtual tables' });
  const model = e.node(X0 + 250 + sw * 2 - 40, TOP + 150, 180, 76, 'Data models', { tag: 'model', sub: 'notebooks · python' });
  const dash = e.node(X0 + 250 + sw * 3 - 60, TOP + 150, 160, 76, 'Dashboards', { tag: 'viz', sub: 'reports' });
  srcs.forEach(s => e.link(s, ing));
  e.link(ing, store, { focal: true });
  e.link(store, sql);
  e.link(sql, model);
  e.link(model, dash);
  e.rect(X0, TOP + 460, W, 44, { fill: ACCENT_TINT, stroke: ACCENT });
  e.sans(X0 + W / 2, TOP + 466, 'Identity manager', { bold: true, size: 13, align: 'center' });
  e.code(X0 + W / 2, TOP + 484, 'single sign-on · roles', { size: 10, color: ACCENT, align: 'center' });
  if (vertical) {
    e.rect(X0, TOP + 514, W, 40, { fill: PAPER_2, stroke: HAIR });
    e.sans(X0 + W / 2, TOP + 524, 'Monitoring and logs', { bold: true, size: 13, align: 'center' });
    ['Orchestration', 'Security', 'Observability'].forEach((t, i) => {
      const y = TOP + 44 + i * 170;
      e.rect(X0 + W + 20, y, 40, 160, { fill: i === 1 ? ACCENT : INK, stroke: i === 1 ? ACCENT : INK });
      e.mono(X0 + W + 40, y + 70, t.slice(0, 5), WHITE, 'center', 9);
    });
  }
  return W;
}

export function highLevel() {
  const e = new Ed();
  e.head('Architecture · High level', 'From raw sources to reports', 'Five stages left to right, one scheduler over them and one identity service under them.');
  const W = highLevelBody(e, false);
  e.legend(TOP + 540, W, [['box', 'Step'], ['focal', 'Focal store'], ['focalArrow', 'Main data path'], ['arrow', 'Read path']]);
  return e.done('High-level');
}

export function highLevelVertical() {
  const e = new Ed();
  e.head('Architecture · High level · Parametric', 'The same stack, with cross-cutting bands', 'Orchestration, security and observability run beside every stage rather than in it.');
  const W = highLevelBody(e, true);
  e.legend(TOP + 590, W + 60, [['box', 'Step'], ['focal', 'Focal store · security'], ['focalArrow', 'Main data path'], ['store', 'Shared service']]);
  return e.done('High-level · parametric');
}

/* 32 · Data flow */
export function dataFlow() {
  const e = new Ed();
  e.head('Data flow · Roles', 'Who touches the data, step by step', 'Lanes are roles; numbered columns are the steps. The orange hand-off is where most errors start.');
  const stepsN = ['Ingest', 'Store', 'Transform', 'Analyse', 'Publish'];
  const lanes = ['Data engineer', 'Data scientist', 'Analyst'];
  const LX = X0 + 150;
  const SW = 210;
  stepsN.forEach((s, i) => {
    e.code(LX + i * SW + SW / 2, TOP, String(i + 1).padStart(2, '0'), { size: 11, color: i === 2 ? ACCENT : SOFT, align: 'center' });
    e.mono(LX + i * SW + SW / 2, TOP + 18, s, i === 2 ? ACCENT : SOFT, 'center', 10);
  });
  lanes.forEach((l, i) => {
    const y = TOP + 50 + i * 130;
    e.rect(X0, y, 150 + 5 * SW, 120, { fill: i % 2 ? WHITE : PAPER_2, stroke: HAIR });
    e.mono(X0 + 14, y + 52, l, SOFT, 'left', 10);
  });
  const N = (col: number, lane: number, name: string, sub: string, focal = false) =>
    e.node(LX + col * SW + 15, TOP + 50 + lane * 130 + 22, 180, 76, name, { sub, focal, tag: ['raw', 'set', 'tbl', 'met', 'out'][col] });
  const a = N(0, 0, 'Capture events', 'stream · batch');
  const b = N(1, 0, 'Land records', 'object storage');
  const c = N(2, 1, 'Clean and model', 'raw → trusted', true);
  const d = N(3, 1, 'Curate metrics', 'revenue · churn');
  const f = N(4, 2, 'Publish dashboard', 'decisions');
  e.link(a, b);
  e.link(b, c, { label: 'raw table', focal: true });
  e.link(c, d);
  e.link(d, f, { blue: true, label: 'published' });
  e.legend(TOP + 470, 150 + 5 * SW, [['arrow', 'Hand-off'], ['focalArrow', 'Risky hand-off'], ['link', 'Published output'], ['focal', 'Focal step']]);
  return e.done('Data flow');
}

/* 32a · Fan-in queue (still; walkthrough built from it) */
export function fanInQueue() {
  const e = new Ed();
  e.head('Pattern · Fan-in queue', 'Four sources, one small queue', 'Requests from four sources meet a five-slot buffer in front of a slow worker. Spikes overflow.');
  e.container(X0, TOP, 260, 420, 'Sources');
  const src = [
    ['Web app', '4 req/s · steady'],
    ['Mobile app', '3 req/s · steady'],
    ['Payment hooks', '8 req/s · spikes'],
    ['Nightly batch', '12 req/s · spikes'],
  ].map(([n, s], i) => e.node(X0 + 20, TOP + 40 + i * 92, 220, 72, n, { sub: s, focal: i === 3 }));
  e.container(X0 + 330, TOP + 60, 300, 300, 'Queue · 5 slots');
  const q = e.node(X0 + 350, TOP + 100, 260, 70, 'Shared buffer', { sub: 'first in, first out' });
  for (let i = 0; i < 5; i++) e.rect(X0 + 350 + i * 52, TOP + 200, 44, 44, { fill: i < 4 ? INK : WHITE, stroke: INK });
  e.code(X0 + 480, TOP + 260, '4 / 5 full', { size: 11, color: SOFT, align: 'center' });
  const worker = e.node(X0 + 700, TOP + 100, 230, 76, 'Worker', { sub: '5 req/s max', grey: true });
  const down = e.node(X0 + 700, TOP + 240, 230, 76, 'Database', { sub: 'orders' });
  const over = e.node(X0 + 700, TOP + 360, 230, 66, 'Overflow · 429', { sub: 'try again later', focal: true });
  src.forEach((s, i) => e.link(s, q, { focal: i === 3 }));
  e.link(q, worker, { label: 'pull' });
  e.link(worker, down);
  e.link(q, over, { dashed: true, focal: true, label: 'full' });
  e.legend(TOP + 480, 930, [['arrow', 'Admitted'], ['focalArrow', 'Spike · overflow'], ['box', 'Part'], ['focal', 'Pressure']]);
  return e.done('Fan-in queue');
}

/* 33 · Data platform integration */
export function dpIntegration() {
  const e = new Ed();
  e.head('Data platform · Integration', 'Where every system plugs in', 'Sources on the left, consumers on the right, the platform in between; identity and logging run under all of it.');
  const s = ['Customer records', 'Till exports', 'Event stream'].map((n, i) =>
    e.node(X0, TOP + 30 + i * 100, 200, 70, n, { sub: ['crm · rest', 'daily · csv', 'near real time'][i] }),
  );
  e.container(X0 + 260, TOP, 560, 330, 'Data platform');
  const orch = e.node(X0 + 280, TOP + 40, 520, 56, 'Orchestrator', { sub: 'schedules · retries · lineage', grey: true });
  const obj = e.node(X0 + 290, TOP + 160, 220, 80, 'Object storage', { tag: 'store', sub: 'versioned files', focal: true });
  const qe = e.node(X0 + 570, TOP + 160, 220, 80, 'Query engine', { tag: 'sql', sub: 'shared sql access' });
  const out = ['Report tool', 'Notebooks', 'Partner API'].map((n, i) => e.node(X0 + 880, TOP + 30 + i * 100, 200, 70, n, { sub: ['dashboards', 'exploration', 'scoped data'][i] }));
  s.forEach(x => e.link(x, obj, { focal: true }));
  e.link(orch, obj, { dashed: true });
  e.link(obj, qe, { label: 'read' });
  out.forEach(o => e.link(qe, o, { blue: true }));
  e.rect(X0, TOP + 360, 1080, 44, { fill: ACCENT_TINT, stroke: ACCENT });
  e.sans(X0 + 20, TOP + 372, 'Identity provider', { bold: true, size: 13 });
  e.code(X0 + 180, TOP + 374, 'one login · service ids · access groups', { size: 11, color: ACCENT });
  e.rect(X0, TOP + 414, 1080, 44, { fill: PAPER_2, stroke: HAIR });
  e.sans(X0 + 20, TOP + 426, 'Central logging', { bold: true, size: 13 });
  e.code(X0 + 180, TOP + 428, 'platform events · audit trail · retention', { size: 11, color: SOFT });
  e.legend(TOP + 500, 1080, [['box', 'System'], ['focal', 'Platform core'], ['focalArrow', 'Primary data path'], ['link', 'Served out'], ['dashed', 'Control']]);
  return e.done('Data platform integration');
}

/* 34 · Data platform security matrix */
export function accessMatrix() {
  const e = new Ed();
  e.head('Data platform · Access matrix', 'Who may do what', 'Five roles by five platform parts: admin, write, read or none. One partner cell crosses the boundary.');
  const roles = ['Data engineer', 'Data scientist', 'Analyst', 'Administrator', 'Partner'];
  const parts: [string, string][] = [
    ['Object storage', 's3'],
    ['Query engine', 'sql'],
    ['Notebooks', 'py'],
    ['Report tool', 'bi'],
    ['Orchestrator', 'dag'],
  ];
  const grid = [
    ['Write', 'Read', 'None', 'Admin', 'None'],
    ['Write', 'Read', 'Read', 'Admin', 'Read'],
    ['Write', 'Write', 'None', 'Admin', 'None'],
    ['Write', 'Read', 'Write', 'Admin', 'Read*'],
    ['Write', 'Read', 'None', 'Admin', 'None'],
  ];
  const CW = 170;
  const RH = 46;
  const x0 = X0 + 200;
  e.cell(X0, TOP, 190, 56, 'Part', { bold: true, sub: 'vs. role' });
  roles.forEach((r, i) => e.cell(x0 + i * (CW + 8), TOP, CW, 56, r, { fill: INK, stroke: INK, color: WHITE, bold: true }));
  parts.forEach(([p, k], j) => {
    const y = TOP + 70 + j * (RH + 8);
    e.cell(X0, y, 190, RH, `${p}  ·  ${k}`, { align: 'left' });
    grid[j].forEach((v, i) => {
      const focal = v.endsWith('*');
      const fill = focal ? ACCENT_TINT : v === 'Admin' ? '#c9ccd3' : v === 'Write' ? WHITE : v === 'Read' ? PAPER_2 : '#f9f9f9';
      e.cell(x0 + i * (CW + 8), y, CW, RH, focal ? v.slice(0, -1) : v, { fill, stroke: focal ? ACCENT : HAIR, color: focal ? ACCENT : v === 'None' ? SOFT : INK, bold: v === 'Admin', sub: focal ? 'shared reports only' : undefined });
    });
  });
  e.legend(TOP + 380, 1080, [['store', 'Read'], ['box', 'Write'], ['focal', 'Crosses the boundary']]);
  return e.done('Data platform access matrix');
}

/* 40 · Deployment */
export function deployment() {
  const e = new Ed();
  e.head('Deployment · Production', 'Where the checkout service runs', 'Edge, cluster and data zone, with the version of what runs in each place.');
  e.container(X0, TOP, 250, 300, 'Edge');
  e.container(X0 + 300, TOP, 380, 400, 'Cluster · zone a');
  e.container(X0 + 730, TOP, 330, 400, 'Data');
  const cdn = e.node(X0 + 25, TOP + 110, 200, 80, 'Content cache', { tag: 'cdn', sub: 'edge-cache · v1.2' });
  const ing = e.node(X0 + 330, TOP + 50, 320, 90, 'Ingress', { tag: 'pod', sub: 'router · v1.11' });
  const app = e.node(X0 + 330, TOP + 210, 320, 120, 'Checkout app', { tag: 'pod × 3', sub: 'checkout-api v2.4 · sidecar v0.9' });
  const pri = e.node(X0 + 760, TOP + 50, 270, 100, 'Primary database', { tag: 'managed', sub: 'engine 16.2', focal: true });
  const sb = e.node(X0 + 760, TOP + 240, 270, 100, 'Standby database', { tag: 'managed', sub: 'engine 16.2', grey: true });
  e.link(cdn, ing, { label: 'https · 443', blue: true });
  e.link(ing, app, { label: 'http · 8080' });
  e.link(app, pri, { label: 'tls · 5432', focal: true });
  e.link(pri, sb, { label: 'replication', dashed: true });
  e.legend(TOP + 460, 1060, [['focal', 'Primary'], ['box', 'Workload'], ['store', 'Standby'], ['link', 'Cross-zone'], ['dashed', 'Replication']]);
  return e.done('Deployment');
}

/* 41 · Dependency graph */
export function dependencyGraph() {
  const e = new Ed();
  e.head('Dependency · Monorepo', 'Which package needs which', 'Ranks go from apps at the top to leaf packages at the bottom. The dashed loop is a cycle to break.');
  const ranks = ['Rank 0 · apps', 'Rank 1', 'Rank 2', 'Rank 3 · leaves'];
  ranks.forEach((r, i) => e.mono(X0 - 10, TOP + 30 + i * 130, r, SOFT, 'right', 10));
  const P = (x: number, r: number, name: string, path: string, o: { focal?: boolean; grey?: boolean; tag?: string } = {}) =>
    e.node(X0 + x, TOP + r * 130, 190, 66, name, { sub: path, tag: o.tag ?? 'pkg', focal: o.focal, grey: o.grey });
  const web = P(220, 0, 'web', 'apps/web', { tag: 'app' });
  const admin = P(480, 0, 'admin', 'apps/admin', { tag: 'app' });
  const api = P(220, 1, 'api', 'services/api', { tag: 'svc' });
  const ui = P(480, 1, 'ui-kit', 'packages/ui-kit');
  const types = P(220, 2, 'shared-types', 'packages/types', { focal: true });
  const db = P(480, 2, 'db', 'services/db', { tag: 'svc' });
  const tokens = P(60, 3, 'tokens', 'packages/tokens');
  const utils = P(320, 3, 'utils', 'packages/utils');
  const schema = P(580, 3, 'schema', 'external', { grey: true, tag: 'ext' });
  e.link(web, api);
  e.link(web, ui);
  e.link(admin, ui);
  e.link(admin, api);
  e.link(api, types);
  e.link(api, db);
  e.link(ui, types);
  e.link(types, utils);
  e.link(db, schema);
  e.link(types, tokens);
  e.link(tokens, api, { dashed: true, focal: true, label: 'cycle' });
  e.code(X0 + 800, TOP + 280, 'fan-in: shared-types ← 3', { size: 11, color: ACCENT });
  e.legend(TOP + 560, 900, [['box', 'Internal package'], ['store', 'External'], ['focal', 'Most depended on'], ['dashed', 'Cycle (back-edge)']]);
  return e.done('Dependency graph');
}

/* 41a · Arc diagram */
export function arcDiagram() {
  const e = new Ed();
  e.head('Dependency · Arc diagram', 'Checkout still imports Auth', 'Packages on one line, imports as arcs above it. The higher the arc, the more packages it skips.');
  const names = ['Gateway', 'Auth', 'Catalog', 'Search', 'Billing', 'Ledger', 'Checkout'];
  const gap = 170;
  const by = TOP + 380;
  const xs = names.map((_, i) => X0 + 40 + i * gap);
  const arc = (a: number, b: number, focal = false) => {
    const x1 = xs[a];
    const x2 = xs[b];
    const r = (x2 - x1) / 2;
    const pts: [number, number][] = [];
    for (let t = 0; t <= 24; t++) {
      const ang = Math.PI - (t / 24) * Math.PI;
      pts.push([x1 + r + r * Math.cos(ang), by - r * Math.sin(ang) * 0.9]);
    }
    e.path(pts, { color: focal ? ACCENT : RULE, width: focal ? 2 : 1, curved: true });
  };
  for (let i = 0; i < names.length - 1; i++) arc(i, i + 1);
  arc(0, 2);
  arc(1, 3);
  arc(3, 6);
  arc(1, 6, true);
  names.forEach((n, i) => {
    e.dot(xs[i], by, false, 6, { fill: MUTED, stroke: MUTED });
    e.sans(xs[i], by + 16, n, { bold: true, size: 13, align: 'center' });
  });
  e.mono(X0 + 540, by + 52, 'packages, left to right · each arc: left imports right', SOFT, 'center', 10);
  e.legend(by + 100, 1100, [['focalArrow', 'Checkout → Auth: five seats apart'], ['arrow', 'Neighbour import']]);
  return e.done('Dependency · arc diagram');
}

/* 42 · UML class */
export function umlClass() {
  const e = new Ed();
  e.head('Class · Payments', 'Ways to pay, one contract', 'Every payment method fulfils the same interface; an order owns its lines.');
  const cls = (x: number, y: number, w: number, name: string, fields: string[], o: { focal?: boolean; stereo?: string } = {}) => {
    const h = 44 + fields.length * 20 + 12;
    const id = e.bd.rect(x, y, w, h, { fill: o.focal ? ACCENT_TINT : WHITE, stroke: o.focal ? ACCENT : INK, strokeWidth: 1, square: true });
    if (o.stereo) e.code(x + w / 2, y + 6, o.stereo, { size: 10, color: ACCENT, align: 'center' });
    e.sans(x + w / 2, y + (o.stereo ? 20 : 12), name, { bold: true, size: 14, align: 'center' });
    e.hair(x, y + 42, w, 0, o.focal ? ACCENT : INK);
    fields.forEach((f, i) => e.code(x + 12, y + 52 + i * 20, f, { size: 11, color: MUTED }));
    return id;
  };
  const svc = cls(X0, TOP + 20, 300, 'PaymentService', ['+ charge(order: Order): Receipt']);
  const pm = cls(X0 + 420, TOP, 380, 'PaymentMethod', ['+ authorise(amount: Money): Result', '+ capture(ref: String): void'], { focal: true, stereo: '«interface»' });
  const card = cls(X0 + 380, TOP + 200, 210, 'Card', ['- number: String', '- expiry: Date']);
  const bank = cls(X0 + 640, TOP + 200, 210, 'BankTransfer', ['- account: String', '- holder: String']);
  const order = cls(X0, TOP + 360, 210, 'Order', ['- id: String', '- total: Money']);
  const line = cls(X0 + 330, TOP + 360, 210, 'OrderLine', ['- sku: String', '- qty: Int']);
  const cust = cls(X0 + 640, TOP + 360, 210, 'Customer', ['- id: String', '- email: String']);
  e.bd.arrow(svc, pm, { color: MUTED, width: 1, dashed: true, head: 'arrow', label: 'USES', labelSize: 10, labelColor: SOFT });
  e.bd.arrow(card, pm, { color: ACCENT, width: 1, dashed: true, head: 'triangle_outline' });
  e.bd.arrow(bank, pm, { color: ACCENT, width: 1, dashed: true, head: 'triangle_outline' });
  e.bd.arrow(order, line, { color: INK, width: 1, startHead: 'diamond', head: null, label: '1 … *', labelSize: 10, labelColor: SOFT });
  e.bd.arrow(cust, order, { color: MUTED, width: 1, head: 'arrow', label: 'places', labelSize: 10, labelColor: SOFT });
  e.legend(TOP + 490, 900, [['focal', 'Interface'], ['box', 'Class'], ['dashed', 'Uses · realises'], ['arrow', 'Association']]);
  return e.done('UML class');
}

/* 44 · Database schema */
export function dbSchema() {
  const e = new Ed();
  e.head('Database schema · Shop', 'Public tables and billing', 'Each table lists its columns with key chips; deleting an order deletes its lines.');
  const table = (x: number, y: number, name: string, cols: [string, string, string?][], o: { focal?: boolean } = {}) => {
    const w = 270;
    const h = 40 + cols.length * 24 + 10;
    const id = e.bd.rect(x, y, w, h, { fill: WHITE, stroke: o.focal ? ACCENT : INK, strokeWidth: 1, square: true });
    e.rect(x, y, w, 34, { fill: o.focal ? ACCENT_TINT : PAPER_2, stroke: o.focal ? ACCENT : INK });
    e.code(x + 12, y + 9, name, { size: 12, bold: true });
    e.code(x + w - 12, y + 10, 'TABLE', { size: 9, color: SOFT, align: 'right' });
    cols.forEach(([c, t, k], i) => {
      const cy = y + 44 + i * 24;
      e.code(x + 12, cy, c, { size: 11 });
      if (k) {
        e.rect(x + 140, cy - 1, 30, 16, { fill: k === 'PK' ? INK : WHITE, stroke: INK });
        e.code(x + 155, cy + 1, k, { size: 9, color: k === 'PK' ? WHITE : INK, align: 'center' });
      }
      e.code(x + w - 12, cy, t, { size: 10, color: SOFT, align: 'right' });
    });
    return id;
  };
  const cust = table(X0, TOP + 20, 'customers', [['id', 'uuid', 'PK'], ['email', 'text', 'UQ'], ['created_at', 'timestamp']]);
  const orders = table(X0 + 360, TOP, 'orders', [['id', 'uuid', 'PK'], ['customer_id', 'uuid', 'FK'], ['status', 'text'], ['total', 'numeric'], ['placed_at', 'timestamp']]);
  const prod = table(X0 + 720, TOP, 'products', [['id', 'uuid', 'PK'], ['sku', 'text', 'UQ'], ['name', 'text'], ['price', 'numeric']]);
  const items = table(X0 + 360, TOP + 230, 'order_items', [['id', 'uuid', 'PK'], ['order_id', 'uuid', 'FK'], ['product_id', 'uuid', 'FK'], ['qty', 'integer']], { focal: true });
  e.container(X0 + 700, TOP + 210, 310, 200, 'Billing schema');
  const inv = table(X0 + 720, TOP + 250, 'invoices', [['id', 'uuid', 'PK'], ['order_id', 'uuid', 'FK'], ['issued_at', 'timestamp']]);
  e.bd.arrow(orders, cust, { color: MUTED, width: 1, head: 'triangle', label: 'ON DELETE RESTRICT', labelSize: 9, labelColor: SOFT });
  e.bd.arrow(items, orders, { color: ACCENT, width: 2, head: 'triangle', label: 'ON DELETE CASCADE', labelSize: 9, labelColor: ACCENT });
  e.bd.arrow(items, prod, { color: MUTED, width: 1, head: 'triangle' });
  e.bd.arrow(inv, orders, { color: MUTED, width: 1, head: 'triangle' });
  e.legend(TOP + 460, 1010, [['box', 'Table'], ['store', 'Schema group'], ['arrow', 'Foreign key'], ['focalArrow', 'Destructive delete']]);
  return e.done('Database schema');
}

export { LINK, RULE };
