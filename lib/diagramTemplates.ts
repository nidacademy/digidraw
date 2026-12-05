/**
 * Diagram templates for the Diagramming category: one board per common
 * diagram type (sequence, state machine, class, ER, data flow, mind map,
 * timeline, Gantt, kanban, charts…).
 *
 * The list of types was chosen by looking at which kinds of diagrams the
 * open-source diagram tools in docs/templates-originality.md support; every
 * board, label and sample here is DigiDraw's own, drawn with `Board`.
 */
import type { BoardTemplate } from '@/lib/templates';
import { Board, DARK, GAP, INK, LINE, SOFT, TONES, TOP, X0, table, type Tone } from '@/lib/frameworkTemplates';

const WHITE = '#ffffff';

/** A tinted box with a coloured outline (the default node look). */
const node = (b: Board, x: number, y: number, w: number, h: number, label: string, tone: Tone, size = 16) =>
  b.rect(x, y, w, h, { fill: TONES[tone].tint, stroke: TONES[tone].solid, strokeWidth: 2, label, size });

/** A solid box with white text (headers, highlights). */
const solid = (b: Board, x: number, y: number, w: number, h: number, label: string, tone: Tone, size = 16) =>
  b.rect(x, y, w, h, { fill: TONES[tone].solid, label, size, color: WHITE });

/** A closed polygon from absolute points, filled. */
const poly = (b: Board, pts: [number, number][], fill: string, stroke = fill) => {
  const [x0, y0] = pts[0];
  const rel = [...pts, pts[0]].map(([x, y]) => [x - x0, y - y0] as [number, number]);
  b.line(x0, y0, rel, { color: stroke, width: 1, fill });
};

/** Axes with tick labels for the charts. Returns the plot area. */
function axes(b: Board, x: number, y: number, w: number, h: number, yMax: number, steps: number, xLabels: string[], unit = '') {
  for (let i = 0; i <= steps; i++) {
    const gy = y + h - (h * i) / steps;
    b.line(x, gy, [[0, 0], [w, 0]], { color: i === 0 ? DARK : LINE, width: i === 0 ? 2 : 1 });
    b.text(x - 12, gy - 10, `${Math.round((yMax * i) / steps)}${unit}`, { size: 14, color: SOFT, align: 'right' });
  }
  b.line(x, y, [[0, 0], [0, h]], { color: DARK, width: 2 });
  const slot = w / xLabels.length;
  xLabels.forEach((l, i) => b.text(x + slot * i + slot / 2, y + h + 12, l, { size: 14, color: SOFT, align: 'center' }));
  return { slot, py: (v: number) => y + h - (h * v) / yMax };
}

/** A small coloured square + name, for chart legends. */
const legend = (b: Board, x: number, y: number, items: { name: string; tone: Tone }[]) =>
  items.forEach((it, i) => {
    b.rect(x, y + i * 30, 18, 18, { fill: TONES[it.tone].solid, square: true });
    b.text(x + 28, y + i * 30 - 1, it.name, { size: 15 });
  });

interface Def {
  title: string;
  description: string;
  sizeLabel: string;
  subtitle: string;
  draw: (b: Board) => void;
}

const DEFS: Def[] = [
  /* ------------------------------ software ------------------------------ */
  {
    title: 'Sequence Diagram',
    description: 'Show who talks to whom, in order: participants across the top, messages flowing down over time.',
    sizeLabel: '4 participants',
    subtitle: 'Time runs downwards. Solid arrows are requests, dashed arrows are replies.',
    draw: b => {
      const people: { name: string; tone: Tone }[] = [
        { name: '🧑 Visitor', tone: 'violet' },
        { name: 'Web app', tone: 'blue' },
        { name: 'Sign-in service', tone: 'teal' },
        { name: 'User database', tone: 'orange' },
      ];
      const colW = 340;
      const cx = (i: number) => X0 + 110 + i * colW;
      const top = TOP + 10;
      const bottom = TOP + 640;
      people.forEach((p, i) => {
        solid(b, cx(i) - 110, top, 220, 64, p.name, p.tone);
        b.line(cx(i), top + 64, [[0, 0], [0, bottom - top - 64]], { color: '#ced4da', width: 2, dashed: true });
      });
      const msgs: [number, number, string, boolean][] = [
        [0, 1, '1. Sign in (email, password)', false],
        [1, 2, '2. Check the password', false],
        [2, 3, '3. Find the user', false],
        [3, 2, '4. User record', true],
        [2, 1, '5. Session token', true],
        [1, 0, '6. Show the home page', true],
      ];
      msgs.forEach(([from, to, label, reply], i) => {
        const y = top + 130 + i * 82;
        const x1 = cx(from) + (to > from ? 8 : -8);
        const x2 = cx(to) + (to > from ? -8 : 8);
        b.pointer(x1, y, x2 - x1, 0, { dashed: reply, color: reply ? SOFT : DARK });
        b.text((x1 + x2) / 2, y - 30, label, { size: 15, align: 'center', color: reply ? SOFT : INK });
      });
    },
  },
  {
    title: 'State Machine',
    description: 'The states something can be in and the events that move it from one to the next, from start to end.',
    sizeLabel: '6 states',
    subtitle: 'Boxes are states; each arrow names the event that causes the change.',
    draw: b => {
      const y = TOP + 120;
      const start = b.ellipse(X0, y + 22, 36, 36, { fill: DARK, stroke: DARK });
      const created = node(b, X0 + 110, y, 180, 80, 'Created', 'blue');
      const paid = node(b, X0 + 400, y, 180, 80, 'Paid', 'violet');
      const shipped = node(b, X0 + 690, y, 180, 80, 'Shipped', 'teal');
      const delivered = node(b, X0 + 980, y, 180, 80, 'Delivered', 'green');
      const cancelled = node(b, X0 + 110, y + 260, 180, 80, 'Cancelled', 'red');
      const refunded = node(b, X0 + 400, y + 260, 180, 80, 'Refunded', 'orange');
      const end = b.ellipse(X0 + 1230, y + 14, 52, 52, { fill: WHITE, stroke: DARK, strokeWidth: 3 });
      b.ellipse(X0 + 1242, y + 26, 28, 28, { fill: DARK, stroke: DARK });
      b.arrow(start, created);
      b.arrow(created, paid, { label: 'pay' });
      b.arrow(paid, shipped, { label: 'ship' });
      b.arrow(shipped, delivered, { label: 'deliver' });
      b.arrow(delivered, end);
      b.arrow(created, cancelled, { label: 'cancel' });
      b.arrow(paid, refunded, { label: 'refund' });
      b.text(X0 + 690, y + 280, 'Tip: add a guard in brackets,\ne.g. ship [stock > 0]', { size: 15, color: SOFT });
    },
  },
  {
    title: 'Class Diagram',
    description: 'Classes with their fields and methods, and how they relate: inheritance, ownership and links.',
    sizeLabel: '5 classes',
    subtitle: 'Name, fields, then methods. Hollow triangles point to the parent class.',
    draw: b => {
      const cls = (x: number, y: number, name: string, fields: string[], methods: string[], tone: Tone) => {
        const w = 260;
        const head = solid(b, x, y, w, 50, name, tone, 17);
        const fh = 18 + fields.length * 22;
        const mh = 18 + methods.length * 22;
        b.rect(x, y + 50, w, fh, { fill: WHITE, stroke: TONES[tone].solid, square: true, label: fields.join('\n'), size: 15, align: 'left' });
        const box = b.rect(x, y + 50 + fh, w, mh, { fill: TONES[tone].tint, stroke: TONES[tone].solid, square: true, label: methods.join('\n'), size: 15, align: 'left' });
        void head;
        return { head, box };
      };
      const user = cls(X0 + 450, TOP, 'User', ['+ id: number', '+ email: text', '- password: hash'], ['+ signIn()', '+ signOut()'], 'blue');
      const customer = cls(X0 + 150, TOP + 330, 'Customer', ['+ address: text'], ['+ placeOrder()'], 'violet');
      const admin = cls(X0 + 750, TOP + 330, 'Admin', ['+ role: text'], ['+ refund(order)'], 'violet');
      const order = cls(X0 + 150, TOP + 590, 'Order', ['+ id: number', '+ total: money', '+ status: text'], ['+ addItem()', '+ checkout()'], 'teal');
      const item = cls(X0 + 750, TOP + 640, 'OrderItem', ['+ quantity: number', '+ price: money'], ['+ subtotal()'], 'green');
      b.arrow(customer.head, user.box, { head: 'triangle_outline' });
      b.arrow(admin.head, user.box, { head: 'triangle_outline' });
      b.arrow(customer.box, order.head, { label: '1 places *', head: null });
      b.arrow(order.box, item.box, { label: '1 contains 1..*', head: null, startHead: 'diamond' });
    },
  },
  {
    title: 'Entity Relationship Diagram',
    description: 'Database tables with their columns, keys and the one-to-many links between them.',
    sizeLabel: '4 tables',
    subtitle: 'PK is the primary key, FK points to another table. Read links as "one … to many …".',
    draw: b => {
      const entity = (x: number, y: number, name: string, cols: string[], tone: Tone) => {
        const head = solid(b, x, y, 280, 50, name, tone, 17);
        const body = b.rect(x, y + 50, 280, 20 + cols.length * 24, { fill: WHITE, stroke: TONES[tone].solid, square: true, label: cols.join('\n'), size: 15, align: 'left' });
        void head;
        return body;
      };
      const student = entity(X0, TOP + 40, 'student', ['PK  id', '     name', '     email', '     year'], 'blue');
      const enrol = entity(X0 + 480, TOP + 40, 'enrolment', ['PK  id', 'FK  student_id', 'FK  course_id', '     grade'], 'violet');
      const course = entity(X0 + 960, TOP + 40, 'course', ['PK  id', 'FK  teacher_id', '     title', '     credits'], 'teal');
      const teacher = entity(X0 + 960, TOP + 390, 'teacher', ['PK  id', '     name', '     subject'], 'orange');
      b.arrow(student, enrol, { label: '1 → many', head: 'triangle' });
      b.arrow(course, enrol, { label: '1 → many', head: 'triangle' });
      b.arrow(teacher, course, { label: '1 → many', head: 'triangle' });
    },
  },
  {
    title: 'Data Flow Diagram',
    description: 'How data moves between outside actors, processes and data stores, with every flow labelled.',
    sizeLabel: '3 processes, 2 stores',
    subtitle: 'Squares are outside actors, circles are processes, open boxes are data stores.',
    draw: b => {
      const actor = (x: number, y: number, label: string) => b.rect(x, y, 190, 90, { fill: TONES.gray.tint, stroke: DARK, strokeWidth: 2, square: true, label, size: 16 });
      const proc = (x: number, y: number, label: string, tone: Tone) =>
        b.ellipse(x, y, 190, 130, { fill: TONES[tone].tint, stroke: TONES[tone].solid, strokeWidth: 2, label, size: 16 });
      const store = (x: number, y: number, label: string) => {
        b.line(x, y, [[0, 0], [230, 0]], { color: DARK, width: 2 });
        b.line(x, y + 60, [[0, 0], [230, 0]], { color: DARK, width: 2 });
        return b.rect(x, y + 2, 230, 56, { fill: TONES.yellow.tint, label, size: 16 });
      };
      const customer = actor(X0, TOP + 120, '🧑 Customer');
      const p1 = proc(X0 + 330, TOP + 100, '1. Take\norder', 'blue');
      const p2 = proc(X0 + 700, TOP + 100, '2. Charge\npayment', 'violet');
      const p3 = proc(X0 + 700, TOP + 400, '3. Pack and\nship', 'teal');
      const bank = actor(X0 + 1070, TOP + 120, '🏦 Bank');
      const courier = actor(X0 + 1070, TOP + 420, '🚚 Courier');
      const orders = store(X0 + 310, TOP + 420, 'D1  Orders');
      const stock = store(X0 + 310, TOP + 560, 'D2  Stock');
      b.arrow(customer, p1, { label: 'order details' });
      b.arrow(p1, p2, { label: 'amount' });
      b.arrow(p2, bank, { label: 'card charge' });
      b.arrow(p1, orders, { label: 'new order' });
      b.arrow(orders, p3, { label: 'paid orders' });
      b.arrow(p3, stock, { label: 'items taken' });
      b.arrow(p3, courier, { label: 'parcel' });
    },
  },
  {
    title: 'Dependency Graph',
    description: 'Which modules use which, top to bottom, so you can see what a change will touch.',
    sizeLabel: '9 modules',
    subtitle: 'An arrow means "uses". Modules at the bottom are used the most: change them with care.',
    draw: b => {
      const m = (x: number, y: number, label: string, tone: Tone) => node(b, x, y, 190, 70, label, tone);
      const app = m(X0 + 560, TOP, 'app', 'blue');
      const web = m(X0 + 240, TOP + 170, 'web pages', 'violet');
      const api = m(X0 + 880, TOP + 170, 'api', 'violet');
      const auth = m(X0 + 80, TOP + 340, 'auth', 'teal');
      const catalog = m(X0 + 400, TOP + 340, 'catalog', 'teal');
      const billing = m(X0 + 720, TOP + 340, 'billing', 'teal');
      const search = m(X0 + 1040, TOP + 340, 'search', 'teal');
      const db = m(X0 + 400, TOP + 510, 'database', 'orange');
      const shared = m(X0 + 720, TOP + 510, 'shared utils', 'orange');
      b.arrow(app, web);
      b.arrow(app, api);
      b.arrow(web, auth);
      b.arrow(web, catalog);
      b.arrow(api, billing);
      b.arrow(api, search);
      b.arrow(catalog, db);
      b.arrow(billing, db);
      b.arrow(billing, shared);
      b.arrow(search, shared);
      b.arrow(auth, db);
    },
  },
  {
    title: 'Deployment Diagram',
    description: 'Where each part of a system runs: networks, zones, servers and the connections between them.',
    sizeLabel: '3 zones',
    subtitle: 'Dashed boxes are networks or zones; solid boxes are the things running inside them.',
    draw: b => {
      const zone = (x: number, y: number, w: number, h: number, label: string, tone: Tone) =>
        b.rect(x, y, w, h, { fill: TONES[tone].tint, stroke: TONES[tone].solid, dashed: true, label, size: 16, color: TONES[tone].solid, align: 'left', valign: 'top' });
      const users = b.ellipse(X0, TOP + 250, 190, 110, { fill: TONES.gray.tint, stroke: DARK, strokeWidth: 2, label: '🌍 Users', size: 17 });
      zone(X0 + 270, TOP, 1080, 620, '☁️ Cloud region', 'gray');
      zone(X0 + 300, TOP + 50, 280, 540, 'Public zone', 'blue');
      zone(X0 + 610, TOP + 50, 340, 540, 'App zone', 'violet');
      zone(X0 + 980, TOP + 50, 340, 540, 'Data zone (private)', 'orange');
      const lb = node(b, X0 + 335, TOP + 255, 210, 90, 'Load balancer', 'blue');
      const a1 = node(b, X0 + 675, TOP + 130, 210, 80, 'App server 1', 'violet');
      const a2 = node(b, X0 + 675, TOP + 260, 210, 80, 'App server 2', 'violet');
      const wk = node(b, X0 + 675, TOP + 420, 210, 80, 'Background jobs', 'violet');
      const dbp = node(b, X0 + 1045, TOP + 130, 210, 80, 'Database (main)', 'orange');
      const dbr = node(b, X0 + 1045, TOP + 260, 210, 80, 'Database (copy)', 'orange');
      const cache = node(b, X0 + 1045, TOP + 420, 210, 80, 'Cache', 'orange');
      b.arrow(users, lb, { label: 'HTTPS' });
      b.arrow(lb, a1);
      b.arrow(lb, a2);
      b.arrow(a1, dbp);
      b.arrow(a2, cache);
      b.arrow(wk, cache, { dashed: true });
      b.arrow(dbp, dbr, { label: 'copies', dashed: true });
    },
  },
  {
    title: 'Layered Architecture',
    description: 'A system split into layers, each using only the layer below it.',
    sizeLabel: '4 layers',
    subtitle: 'Dependencies point down only. A layer never reaches up.',
    draw: b => {
      const layers: { name: string; tone: Tone; parts: string[] }[] = [
        { name: 'Presentation', tone: 'blue', parts: ['Web pages', 'Mobile screens', 'Public API'] },
        { name: 'Application', tone: 'violet', parts: ['Place order', 'Manage account', 'Send reports'] },
        { name: 'Domain', tone: 'teal', parts: ['Order rules', 'Pricing', 'Customer'] },
        { name: 'Infrastructure', tone: 'orange', parts: ['Database', 'Email sender', 'File storage'] },
      ];
      layers.forEach((l, i) => {
        const y = TOP + i * 150;
        solid(b, X0, y, 220, 120, l.name, l.tone, 18);
        b.rect(X0 + 220 + GAP, y, 900, 120, { fill: TONES[l.tone].tint });
        l.parts.forEach((p, k) => b.rect(X0 + 260 + k * 290, y + 25, 250, 70, { fill: WHITE, stroke: TONES[l.tone].solid, strokeWidth: 2, label: p, size: 16 }));
        if (i < layers.length - 1) b.pointer(X0 + 1200, y + 60, 0, 150, { color: DARK });
      });
      b.text(X0 + 1225, TOP + 260, 'uses\n↓', { size: 16, color: SOFT });
    },
  },

  /* ------------------------------ ideas & plans ------------------------------ */
  {
    title: 'Mind Map',
    description: 'One idea in the middle, main branches around it and details on each branch.',
    sizeLabel: '5 branches',
    subtitle: 'Start in the middle. Keep each branch to a few words.',
    draw: b => {
      const cx = X0 + 900;
      const cy = TOP + 330;
      const hub = b.ellipse(cx - 140, cy - 65, 280, 130, { fill: TONES.blue.solid, label: '🎙️ Start a podcast', size: 20, color: WHITE });
      const branches: { name: string; tone: Tone; x: number; y: number; leaves: string[] }[] = [
        { name: 'Topic', tone: 'violet', x: cx - 600, y: cy - 290, leaves: ['Who listens?', 'What makes it different'] },
        { name: 'Format', tone: 'teal', x: cx - 600, y: cy + 140, leaves: ['Length', 'Solo or guests'] },
        { name: 'Gear', tone: 'orange', x: cx + 340, y: cy - 290, leaves: ['Microphone', 'Quiet room'] },
        { name: 'Publishing', tone: 'green', x: cx + 340, y: cy + 140, leaves: ['Weekly schedule', 'Cover art'] },
        { name: 'Growth', tone: 'pink', x: cx - 110, y: cy + 250, leaves: ['Share clips', 'Ask for reviews'] },
      ];
      branches.forEach(br => {
        const id = node(b, br.x, br.y, 220, 70, br.name, br.tone, 18);
        b.arrow(hub, id, { head: null, color: TONES[br.tone].solid, width: 3 });
        // Leaves sit outside the branch: further left, further right, or below it.
        const side = br.x < cx - 200 ? -1 : br.x > cx ? 1 : 0;
        br.leaves.forEach((leaf, k) => {
          const [lx, ly] = side === 0 ? [br.x - 120 + k * 240, br.y + 120] : [side < 0 ? br.x - 250 : br.x + 270, br.y - 36 + k * 78];
          const leafId = b.rect(lx, ly, 200, 56, { fill: WHITE, stroke: TONES[br.tone].solid, label: leaf, size: 15 });
          b.arrow(id, leafId, { head: null, color: TONES[br.tone].solid, width: 1 });
        });
      });
    },
  },
  {
    title: 'Timeline',
    description: 'Milestones along one line, dated, with a short note for each.',
    sizeLabel: '6 milestones',
    subtitle: 'Equal gaps read as equal time: space the dots by date if timing matters.',
    draw: b => {
      const y = TOP + 260;
      const x0 = X0;
      const w = 1300;
      b.pointer(x0, y, w, 0, { color: DARK, width: 4 });
      const ms: { date: string; title: string; note: string; tone: Tone }[] = [
        { date: 'Jan', title: 'Research', note: 'Talk to 20 users', tone: 'blue' },
        { date: 'Mar', title: 'First design', note: 'Clickable prototype', tone: 'violet' },
        { date: 'May', title: 'Build', note: 'Core features', tone: 'teal' },
        { date: 'Jul', title: 'Private beta', note: '50 testers', tone: 'green' },
        { date: 'Sep', title: 'Launch', note: 'Open to everyone', tone: 'orange' },
        { date: 'Dec', title: 'Review', note: 'What to do next year', tone: 'red' },
      ];
      ms.forEach((m, i) => {
        const x = x0 + 80 + i * 225;
        const up = i % 2 === 0;
        b.ellipse(x - 14, y - 14, 28, 28, { fill: TONES[m.tone].solid, stroke: WHITE, strokeWidth: 3 });
        b.line(x, up ? y - 14 : y + 14, [[0, 0], [0, up ? -60 : 60]], { color: TONES[m.tone].solid, width: 2 });
        const by = up ? y - 74 - 110 : y + 74;
        b.rect(x - 100, by, 200, 110, { fill: TONES[m.tone].tint, stroke: TONES[m.tone].solid, label: `${m.date}\n${m.title}\n${m.note}`, size: 15 });
      });
    },
  },
  {
    title: 'Gantt Chart',
    description: 'Tasks as bars across the weeks, grouped by phase, with a milestone and today marked.',
    sizeLabel: '8 tasks × 10 weeks',
    subtitle: 'Each bar runs from a task’s start to its end. The red line is today.',
    draw: b => {
      const labelW = 260;
      const wk = 100;
      const rowH = 54;
      const weeks = 10;
      const x = X0 + labelW;
      for (let i = 0; i < weeks; i++) {
        b.rect(x + i * wk, TOP, wk - 2, 44, { fill: DARK, square: true, label: `W${i + 1}`, size: 14, color: WHITE });
      }
      const tasks: { name: string; start: number; len: number; tone: Tone }[] = [
        { name: 'Plan: goals and scope', start: 0, len: 2, tone: 'blue' },
        { name: 'Plan: budget', start: 1, len: 1, tone: 'blue' },
        { name: 'Design: screens', start: 2, len: 3, tone: 'violet' },
        { name: 'Design: user tests', start: 4, len: 1, tone: 'violet' },
        { name: 'Build: features', start: 4, len: 4, tone: 'teal' },
        { name: 'Build: fixes', start: 7, len: 2, tone: 'teal' },
        { name: 'Launch: marketing', start: 6, len: 3, tone: 'orange' },
        { name: 'Launch: go live', start: 9, len: 1, tone: 'green' },
      ];
      tasks.forEach((t, i) => {
        const y = TOP + 56 + i * rowH;
        b.rect(X0, y, labelW - 12, rowH - 8, { fill: i % 2 ? '#f8f9fa' : WHITE, square: true, label: t.name, size: 15, align: 'left' });
        b.rect(x, y, weeks * wk - 2, rowH - 8, { fill: i % 2 ? '#f8f9fa' : WHITE, square: true });
        b.rect(x + t.start * wk + 4, y + 8, t.len * wk - 10, rowH - 24, { fill: TONES[t.tone].solid });
      });
      const end = TOP + 56 + tasks.length * rowH;
      b.diamond(x + 10 * wk - 30, end + 6, 30, 30, { fill: TONES.green.solid });
      b.text(x + 10 * wk - 40, end + 10, 'Launch ◆', { size: 15, color: TONES.green.solid, align: 'right' });
      b.line(x + 5.5 * wk, TOP + 48, [[0, 0], [0, end - TOP - 40]], { color: TONES.red.solid, width: 3, dashed: true });
      b.text(x + 5.5 * wk + 8, end + 10, 'Today', { size: 15, color: TONES.red.solid });
    },
  },
  {
    title: 'Branch Graph',
    description: 'Code branches over time: where a feature branched off, its commits and where it merged back.',
    sizeLabel: '3 branches',
    subtitle: 'Each dot is a saved change (commit). Lines join a branch back where it was merged.',
    draw: b => {
      const lanes: { name: string; tone: Tone }[] = [
        { name: 'main', tone: 'blue' },
        { name: 'feature/sign-up', tone: 'violet' },
        { name: 'fix/typo', tone: 'orange' },
      ];
      const ly = (i: number) => TOP + 60 + i * 150;
      const cx = (i: number) => X0 + 260 + i * 110;
      lanes.forEach((l, i) => b.text(X0, ly(i) - 12, l.name, { size: 17, color: TONES[l.tone].solid }));
      b.line(cx(0), ly(0), [[0, 0], [cx(10) - cx(0), 0]], { color: TONES.blue.solid, width: 4 });
      b.line(cx(1), ly(0), [[0, 0], [110, ly(1) - ly(0)], [cx(7) - cx(1), ly(1) - ly(0)], [cx(8) - cx(1), 0]], { color: TONES.violet.solid, width: 4 });
      b.line(cx(4), ly(0), [[0, 0], [110, ly(2) - ly(0)], [220, ly(2) - ly(0)], [330, 0]], { color: TONES.orange.solid, width: 4 });
      const dot = (i: number, lane: number) => b.ellipse(cx(i) - 14, ly(lane) - 14, 28, 28, { fill: WHITE, stroke: TONES[lanes[lane].tone].solid, strokeWidth: 4 });
      [0, 1, 3, 4, 7, 8, 10].forEach(i => dot(i, 0));
      [2, 3, 5, 6, 7].forEach(i => dot(i, 1));
      [5, 6].forEach(i => dot(i, 2));
      b.rect(cx(8) - 40, ly(0) - 70, 80, 34, { fill: TONES.green.tint, stroke: TONES.green.solid, label: 'v1.0', size: 15 });
      b.text(cx(8) + 20, ly(0) + 24, 'merge', { size: 14, color: SOFT });
      b.text(cx(1) + 30, ly(0) + 40, 'branch', { size: 14, color: SOFT });
    },
  },
  {
    title: 'Kanban Board',
    description: 'Work as cards moving left to right through columns, with a limit on work in progress.',
    sizeLabel: '5 columns',
    subtitle: 'Pull a card right when there is room. The number is the most cards a column may hold.',
    draw: b => {
      const cols: { name: string; tone: Tone; cards: string[] }[] = [
        { name: 'Backlog', tone: 'gray', cards: ['Dark mode', 'Export to PDF', 'Invite teammates', 'Onboarding tips'] },
        { name: 'To do', tone: 'blue', cards: ['Search filters', 'Password reset'] },
        { name: 'In progress  (max 3)', tone: 'violet', cards: ['New pricing page', 'Fix slow login'] },
        { name: 'Review', tone: 'orange', cards: ['Email templates'] },
        { name: 'Done', tone: 'green', cards: ['Sign-up form', 'Welcome email', 'Help page'] },
      ];
      const w = 250;
      cols.forEach((c, i) => {
        const x = X0 + i * (w + 20);
        solid(b, x, TOP, w, 52, c.name, c.tone, 16);
        b.rect(x, TOP + 60, w, 520, { fill: TONES[c.tone].tint });
        c.cards.forEach((card, k) => b.note(x + 15, TOP + 76 + k * 104, card, c.tone === 'gray' ? 'yellow' : c.tone, w - 30, 88));
      });
    },
  },
  {
    title: 'Customer Journey Map',
    description: 'What a customer does, thinks and feels at each stage, where it hurts and what to improve.',
    sizeLabel: '5 stages × 4 rows',
    subtitle: 'Fill one column per stage. The feelings row shows the highs and lows at a glance.',
    draw: b => {
      table(b, X0, TOP, {
        rowHeadW: 190,
        colW: 230,
        rowH: 110,
        noteH: 80,
        cols: [
          { title: 'Notice', tone: 'violet' },
          { title: 'Compare', tone: 'blue' },
          { title: 'Buy', tone: 'teal' },
          { title: 'Use', tone: 'green' },
          { title: 'Recommend', tone: 'yellow' },
        ],
        rows: [
          { title: 'Does', hint: 'Actions' },
          { title: 'Thinks', hint: 'Questions' },
          { title: 'Feels', hint: '😀 to 😟' },
          { title: 'Pain points' },
          { title: 'Ideas', hint: 'To improve' },
        ],
        cells: [
          ['Sees a friend’s post', 'Reads reviews', 'Pays online', 'Sets it up', 'Tells a colleague'],
          ['Is this for me?', 'Is it worth it?', 'Is checkout safe?', 'How does this work?', 'Who else needs it?'],
          ['🙂 Curious', '😐 Unsure', '😟 Nervous', '😀 Happy', '😀 Proud'],
          [null, 'Prices hard to find', 'Long form', 'Setup steps unclear', null],
          ['Short video', 'Clear price table', 'One-page checkout', 'Setup checklist', 'Referral reward'],
        ],
      });
    },
  },
  {
    title: 'Cycle Diagram',
    description: 'Steps that repeat in a loop, each leading to the next and back to the start.',
    sizeLabel: '5 steps',
    subtitle: 'Read clockwise from the top. The last step feeds the first again.',
    draw: b => {
      const cx = X0 + 560;
      const cy = TOP + 330;
      const r = 270;
      const steps: { label: string; tone: Tone }[] = [
        { label: '🔎 Research', tone: 'blue' },
        { label: '✍️ Draft', tone: 'violet' },
        { label: '🧐 Edit', tone: 'teal' },
        { label: '📣 Publish', tone: 'green' },
        { label: '📊 Review results', tone: 'orange' },
      ];
      const ids = steps.map((s, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / steps.length;
        return solid(b, cx + r * Math.cos(a) - 110, cy + r * Math.sin(a) - 45, 220, 90, s.label, s.tone, 18);
      });
      ids.forEach((id, i) => b.arrow(id, ids[(i + 1) % ids.length], { color: DARK, width: 3 }));
      b.text(cx, cy - 20, 'Content\ncycle', { size: 22, color: SOFT, align: 'center' });
    },
  },
  {
    title: 'Pyramid Diagram',
    description: 'Levels that build on each other: a wide base at the bottom, the narrow goal at the top.',
    sizeLabel: '5 levels',
    subtitle: 'Each level rests on the one below it. Start from the base.',
    draw: b => {
      const levels: { label: string; note: string; tone: Tone }[] = [
        { label: 'Goals', note: 'What you are aiming for', tone: 'red' },
        { label: 'Focus', note: 'Time for deep work', tone: 'orange' },
        { label: 'Food', note: 'Regular, simple meals', tone: 'yellow' },
        { label: 'Movement', note: 'A walk every day', tone: 'green' },
        { label: 'Sleep and water', note: 'The base of everything', tone: 'blue' },
      ];
      const apexX = X0 + 520;
      const top = TOP;
      const lh = 110;
      const half = (y: number) => ((y - top) / (lh * levels.length)) * 480;
      levels.forEach((l, i) => {
        const y1 = top + i * lh;
        const y2 = y1 + lh - 6;
        poly(b, [[apexX - half(y1), y1], [apexX + half(y1), y1], [apexX + half(y2), y2], [apexX - half(y2), y2]], TONES[l.tone].note, TONES[l.tone].solid);
        b.text(apexX, y1 + lh / 2 - 16, l.label, { size: 18, align: 'center' });
        b.line(apexX + half(y2) + 20, y1 + lh / 2, [[0, 0], [600 - half(y2), 0]], { color: LINE, width: 1, dashed: true });
        b.text(apexX + 640, y1 + lh / 2 - 12, l.note, { size: 16, color: TONES[l.tone].solid });
      });
    },
  },
  {
    title: '2×2 Matrix',
    description: 'Sort ideas by two questions at once, such as impact and effort, into four boxes.',
    sizeLabel: '4 quadrants',
    subtitle: 'Place each idea by how much it helps (up) and how hard it is (right).',
    draw: b => {
      const s = 300;
      const ox = X0 + 80;
      const oy = TOP + 50;
      const quads: { label: string; tone: Tone; x: number; y: number; notes: string[] }[] = [
        { label: '⭐ Quick wins', tone: 'green', x: 0, y: 0, notes: ['Clearer buttons', 'FAQ page'] },
        { label: '🚀 Big bets', tone: 'blue', x: 1, y: 0, notes: ['Mobile app', 'New pricing'] },
        { label: '🧩 Fill-ins', tone: 'yellow', x: 0, y: 1, notes: ['New icons'] },
        { label: '🛑 Skip for now', tone: 'red', x: 1, y: 1, notes: ['Custom themes'] },
      ];
      quads.forEach(q => {
        const x = ox + q.x * (s * 2 + 12);
        const y = oy + q.y * (s + 12);
        b.rect(x, y, s * 2, s, { fill: TONES[q.tone].tint, stroke: TONES[q.tone].solid, label: q.label, size: 20, color: TONES[q.tone].solid, valign: 'top' });
        q.notes.forEach((n, k) => b.note(x + 60 + k * 230, y + 110, n, q.tone, 190, 90));
      });
      b.pointer(ox, oy + s * 2 + 40, s * 4 + 12, 0, { color: DARK, label: 'Effort →' });
      b.pointer(ox - 40, oy + s * 2 + 12, 0, -(s * 2 + 12), { color: DARK });
      b.text(ox - 60, oy - 44, 'Impact ↑', { size: 16, color: DARK });
    },
  },

  /* ------------------------------ data ------------------------------ */
  {
    title: 'Sankey Diagram',
    description: 'Show how an amount splits into parts: band widths match the share each part gets.',
    sizeLabel: '1 → 5 → 2 flows',
    subtitle: 'The wider the band, the bigger the share. Here: where a monthly income goes.',
    draw: b => {
      const total = 3000;
      const scale = 0.18;
      const parts: { name: string; v: number; tone: Tone }[] = [
        { name: 'Housing 1,100', v: 1100, tone: 'blue' },
        { name: 'Food 600', v: 600, tone: 'green' },
        { name: 'Transport 300', v: 300, tone: 'orange' },
        { name: 'Savings 700', v: 700, tone: 'violet' },
        { name: 'Fun 300', v: 300, tone: 'pink' },
      ];
      const x1 = X0 + 220;
      const x2 = X0 + 700;
      const y0 = TOP + 60;
      solid(b, X0, y0, 200, total * scale, 'Income\n3,000', 'slate', 18);
      let ya = y0;
      let yb = TOP;
      parts.forEach(p => {
        const h = p.v * scale;
        poly(b, [[x1, ya], [x2, yb], [x2, yb + h], [x1, ya + h]], TONES[p.tone].note, TONES[p.tone].note);
        b.rect(x2, yb, 24, h, { fill: TONES[p.tone].solid, square: true });
        if (p.name.startsWith('Savings')) {
          // Savings carries on: a band past its label, then a split into two.
          const xs = x2 + 240;
          const x3 = X0 + 1120;
          b.rect(x2 + 24, yb, xs - x2 - 24, h, { fill: TONES.violet.tint, square: true });
          b.rect(xs, yb, 14, h, { fill: TONES.violet.solid, square: true });
          poly(b, [[xs + 14, yb], [x3, yb - 70], [x3, yb - 70 + h * 0.6], [xs + 14, yb + h * 0.6]], TONES.violet.note, TONES.violet.note);
          poly(b, [[xs + 14, yb + h * 0.6], [x3, yb + 110], [x3, yb + 110 + h * 0.4], [xs + 14, yb + h]], TONES.violet.note, TONES.violet.note);
          b.text(x3 + 12, yb - 70 + h * 0.3 - 12, 'Emergency fund 420', { size: 15, color: TONES.violet.solid });
          b.text(x3 + 12, yb + 110 + h * 0.2 - 12, 'Long-term 280', { size: 15, color: TONES.violet.solid });
        }
        b.text(x2 + 36, yb + h / 2 - 12, p.name, { size: 16 });
        ya += h;
        yb += h + 26;
      });
    },
  },
  {
    title: 'Treemap',
    description: 'Show parts of a whole as nested rectangles: the bigger the box, the bigger the share.',
    sizeLabel: '3 groups, 9 parts',
    subtitle: 'Box area matches the value. Groups share a colour. Here: where time went this month.',
    draw: b => {
      const ox = X0;
      const oy = TOP;
      const cell = (x: number, y: number, w: number, h: number, label: string, tone: Tone, strong = false) =>
        b.rect(ox + x, oy + y, w - 6, h - 6, { fill: strong ? TONES[tone].solid : TONES[tone].note, square: true, label, size: strong ? 18 : 15, color: strong ? WHITE : INK, align: 'left', valign: 'top' });
      // Building 45% | Meetings 30% | Support 25% (1300 × 640)
      cell(0, 0, 585, 640, 'Building · 45%', 'blue', true);
      cell(10, 50, 565, 330, 'New features\n25%', 'blue');
      cell(10, 380, 300, 250, 'Fixes\n12%', 'blue');
      cell(310, 380, 265, 250, 'Tests\n8%', 'blue');
      cell(585, 0, 390, 640, 'Meetings · 30%', 'violet', true);
      cell(595, 50, 370, 300, 'Planning\n14%', 'violet');
      cell(595, 350, 190, 280, 'Daily\n9%', 'violet');
      cell(785, 350, 180, 280, 'Reviews\n7%', 'violet');
      cell(975, 0, 325, 640, 'Support · 25%', 'teal', true);
      cell(985, 50, 305, 360, 'Customer\nquestions\n15%', 'teal');
      cell(985, 410, 305, 220, 'Docs\n10%', 'teal');
    },
  },
  {
    title: 'Bar Chart',
    description: 'Compare values across categories or months with bars on a labelled axis.',
    sizeLabel: '6 bars',
    subtitle: 'Bars start at zero. Write the value on each bar so nobody has to guess.',
    draw: b => {
      const data = [120, 180, 150, 240, 310, 280];
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
      const { slot, py } = axes(b, X0 + 70, TOP + 20, 1000, 480, 400, 4, months);
      data.forEach((v, i) => {
        const x = X0 + 70 + i * slot + slot * 0.2;
        b.rect(x, py(v), slot * 0.6, TOP + 500 - py(v), { fill: i === 4 ? TONES.blue.solid : TONES.blue.note, square: true });
        b.text(x + slot * 0.3, py(v) - 28, String(v), { size: 16, align: 'center', color: i === 4 ? TONES.blue.solid : INK });
      });
      b.text(X0 + 1100, TOP + 40, 'New sign-ups per month\nBest month: May (310)', { size: 16, color: SOFT });
    },
  },
  {
    title: 'Line Chart',
    description: 'Show how values change over time, with two lines to compare and a legend.',
    sizeLabel: '2 series × 8 weeks',
    subtitle: 'Time runs left to right. Label the lines or add a legend.',
    draw: b => {
      const weeks = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8'];
      const series: { name: string; tone: Tone; v: number[] }[] = [
        { name: 'Web', tone: 'blue', v: [420, 460, 450, 520, 560, 600, 640, 700] },
        { name: 'Mobile', tone: 'orange', v: [180, 220, 300, 340, 420, 470, 560, 640] },
      ];
      const { slot, py } = axes(b, X0 + 70, TOP + 20, 1000, 480, 800, 4, weeks);
      series.forEach(s => {
        const pts = s.v.map((v, i) => [X0 + 70 + slot * i + slot / 2, py(v)] as [number, number]);
        b.line(pts[0][0], pts[0][1], pts.map(([x, y]) => [x - pts[0][0], y - pts[0][1]] as [number, number]), { color: TONES[s.tone].solid, width: 3 });
        pts.forEach(([x, y]) => b.ellipse(x - 7, y - 7, 14, 14, { fill: TONES[s.tone].solid }));
      });
      legend(b, X0 + 1110, TOP + 30, series);
      b.text(X0 + 1110, TOP + 110, 'Weekly active users', { size: 16, color: SOFT });
    },
  },
  {
    title: 'Pie Chart',
    description: 'Parts of one whole as slices, largest first, each with its share.',
    sizeLabel: '5 slices',
    subtitle: 'Keep it to a few slices; group the small ones as "Other".',
    draw: b => {
      const cx = X0 + 330;
      const cy = TOP + 300;
      const r = 270;
      const slices: { name: string; v: number; tone: Tone }[] = [
        { name: 'Search', v: 38, tone: 'blue' },
        { name: 'Social', v: 24, tone: 'violet' },
        { name: 'Direct', v: 18, tone: 'teal' },
        { name: 'Email', v: 12, tone: 'orange' },
        { name: 'Other', v: 8, tone: 'gray' },
      ];
      let a = -Math.PI / 2;
      slices.forEach(s => {
        const sweep = (s.v / 100) * Math.PI * 2;
        const n = Math.max(3, Math.ceil(sweep / 0.08));
        const pts: [number, number][] = [[cx, cy]];
        for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(a + (sweep * i) / n), cy + r * Math.sin(a + (sweep * i) / n)]);
        poly(b, pts, TONES[s.tone].solid, WHITE);
        const mid = a + sweep / 2;
        b.text(cx + r * 0.65 * Math.cos(mid), cy + r * 0.65 * Math.sin(mid) - 12, `${s.v}%`, { size: 18, color: WHITE, align: 'center' });
        a += sweep;
      });
      legend(b, X0 + 700, TOP + 180, slices.map(s => ({ name: `${s.name} · ${s.v}%`, tone: s.tone })));
      b.text(X0 + 700, TOP + 120, 'Where visitors come from', { size: 18, color: SOFT });
    },
  },
  {
    title: 'Radar Chart',
    description: 'Compare two options across five qualities at once; the bigger shape scores higher overall.',
    sizeLabel: '2 options × 5 qualities',
    subtitle: 'Each spoke is one quality, scored 0 to 5 from the centre out.',
    draw: b => {
      const cx = X0 + 420;
      const cy = TOP + 320;
      const r = 260;
      const axesNames = ['Price', 'Speed', 'Quality', 'Support', 'Ease of use'];
      const at = (i: number, v: number) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / axesNames.length;
        return [cx + (r * v * Math.cos(a)) / 5, cy + (r * v * Math.sin(a)) / 5] as [number, number];
      };
      for (let ring = 1; ring <= 5; ring++) {
        const pts = axesNames.map((_, i) => at(i, ring));
        b.line(pts[0][0], pts[0][1], [...pts, pts[0]].map(([x, y]) => [x - pts[0][0], y - pts[0][1]] as [number, number]), { color: LINE, width: 1 });
      }
      axesNames.forEach((name, i) => {
        const [x, y] = at(i, 5);
        b.line(cx, cy, [[0, 0], [x - cx, y - cy]], { color: LINE, width: 1 });
        const [lx, ly] = at(i, 5.9);
        b.text(lx, ly - 12, name, { size: 16, align: 'center', color: DARK });
      });
      const series: { name: string; tone: Tone; v: number[] }[] = [
        { name: 'Option A', tone: 'blue', v: [4, 3, 4, 2, 5] },
        { name: 'Option B', tone: 'orange', v: [2, 5, 3, 4, 3] },
      ];
      series.forEach(s => {
        const pts = s.v.map((v, i) => at(i, v));
        b.line(pts[0][0], pts[0][1], [...pts, pts[0]].map(([x, y]) => [x - pts[0][0], y - pts[0][1]] as [number, number]), { color: TONES[s.tone].solid, width: 3 });
        pts.forEach(([x, y]) => b.ellipse(x - 6, y - 6, 12, 12, { fill: TONES[s.tone].solid }));
      });
      legend(b, X0 + 860, TOP + 200, series);
    },
  },
  {
    title: 'Heatmap',
    description: 'A grid of days and hours where darker cells mean more: spot the busy times at a glance.',
    sizeLabel: '7 days × 12 hours',
    subtitle: 'Darker means busier. Here: support messages per hour.',
    draw: b => {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const hours = ['8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19'];
      const shades = ['#e7f5ff', '#a5d8ff', '#74c0fc', '#339af0', '#1c7ed6', '#1864ab'];
      const c = 82;
      const ox = X0 + 80;
      hours.forEach((h, j) => b.text(ox + j * c + c / 2, TOP, `${h}h`, { size: 14, color: SOFT, align: 'center' }));
      days.forEach((d, i) => {
        b.text(X0, TOP + 40 + i * c + c / 2 - 12, d, { size: 15, color: DARK });
        hours.forEach((_, j) => {
          const weekend = i >= 5;
          const peak = Math.exp(-((j - 2.5) ** 2) / 4) + 0.8 * Math.exp(-((j - 7) ** 2) / 3);
          const v = Math.min(5, Math.round((weekend ? 0.35 : 1) * peak * 4.4 + (i === 0 ? 0.8 : 0)));
          b.rect(ox + j * c, TOP + 40 + i * c, c - 6, c - 6, { fill: shades[v], square: true });
        });
      });
      shades.forEach((s, k) => b.rect(ox + 1040 + 0, TOP + 80 + k * 50, 40, 40, { fill: s, square: true }));
      b.text(ox + 1095, TOP + 85, 'quiet', { size: 14, color: SOFT });
      b.text(ox + 1095, TOP + 85 + 5 * 50, 'busy', { size: 14, color: SOFT });
    },
  },
];

const board = (d: Def) => () => {
  const b = new Board();
  b.header(d.title, d.subtitle);
  d.draw(b);
  return b.build(d.title);
};

export const DIAGRAM_TEMPLATES: BoardTemplate[] = DEFS.map(d => ({
  title: d.title,
  category: 'Diagramming',
  description: d.description,
  thumbnailColor: 'bg-indigo-500/10 text-indigo-500',
  sizeLabel: d.sizeLabel,
  build: board(d),
}));
