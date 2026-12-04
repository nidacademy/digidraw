/**
 * Three template families beside the diagram types:
 *
 * - One-page answers: a tall page that gives the conclusion first, then one
 *   panel per question (steps beside a small diagram, a table, a checklist).
 * - Architecture Diagnosis: boards for reviewing how a codebase hangs
 *   together (dependency cycles, hotspots, layer rules, a findings report).
 * - Story walkthroughs: the same diagram over several numbered frames, each
 *   highlighting one step with a caption, so presenting plays the story.
 *
 * The ideas follow the kinds of output open-source diagram tools offer (see
 * docs/templates-originality.md); every layout, topic and line of text here is
 * DigiDraw's own.
 */
import type { BoardTemplate } from '@/lib/templates';
import { Board, DARK, LINE, SOFT, TONES, TOP, X0, Y0, type Tone } from '@/lib/frameworkTemplates';

const WHITE = '#ffffff';
const PAGE_W = 1200;

const solid = (b: Board, x: number, y: number, w: number, h: number, label: string, tone: Tone, size = 16) =>
  b.rect(x, y, w, h, { fill: TONES[tone].solid, label, size, color: WHITE });

const node = (b: Board, x: number, y: number, w: number, h: number, label: string, tone: Tone, size = 16) =>
  b.rect(x, y, w, h, { fill: TONES[tone].tint, stroke: TONES[tone].solid, strokeWidth: 2, label, size });

/** A small rounded tag (status, severity, owner). */
const chip = (b: Board, x: number, y: number, label: string, tone: Tone, w = 120) =>
  b.rect(x, y, w, 34, { fill: TONES[tone].note, label, size: 14 });

/* =============================== one-page answers =============================== */

interface Page {
  b: Board;
  y: number;
}

/** "The short answer" box under the header. */
function shortAnswer(p: Page, text: string, tone: Tone = 'blue') {
  p.b.text(X0, p.y, 'THE SHORT ANSWER', { size: 15, color: TONES[tone].solid });
  p.b.rect(X0, p.y + 30, PAGE_W, 150, { fill: TONES[tone].tint, stroke: TONES[tone].solid, strokeWidth: 2, label: text, size: 21, align: 'left' });
  p.y += 220;
}

/** A numbered panel holding one question. Draws its content with `fill(x, y)` in a panel `h` tall. */
function panel(p: Page, n: number, question: string, h: number, fill: (x: number, y: number) => void) {
  const { b } = p;
  b.rect(X0, p.y, PAGE_W, h, { fill: '#f8f9fa', stroke: LINE });
  b.ellipse(X0 + 24, p.y + 22, 40, 40, { fill: DARK, label: String(n), size: 17, color: WHITE });
  b.text(X0 + 80, p.y + 28, question, { size: 22 });
  fill(X0 + 30, p.y + 86);
  p.y += h + 24;
}

/** Rows of cells; the first row is the header. */
function grid(b: Board, x: number, y: number, widths: number[], rows: string[][], rowH = 52, headTone: Tone = 'slate') {
  rows.forEach((row, r) => {
    let cx = x;
    row.forEach((cell, c) => {
      b.rect(cx, y + r * (rowH + 4), widths[c] - 4, rowH, r === 0
        ? { fill: TONES[headTone].solid, square: true, label: cell, size: 15, color: WHITE }
        : { fill: WHITE, stroke: LINE, square: true, label: cell, size: 15, align: c === 0 ? 'left' : 'center' });
      cx += widths[c];
    });
  });
}

/** Numbered steps as text lines. */
const steps = (b: Board, x: number, y: number, list: string[], gap = 44) =>
  list.forEach((s, i) => {
    b.ellipse(x, y + i * gap, 30, 30, { fill: TONES.blue.solid, label: String(i + 1), size: 14, color: WHITE });
    b.text(x + 44, y + i * gap + 3, s, { size: 17 });
  });

const sources = (p: Page, text: string) => {
  p.b.text(X0, p.y, text, { size: 14, color: SOFT });
  p.y += 30;
};

const page = (title: string, subtitle: string, draw: (p: Page) => void) => () => {
  const b = new Board();
  b.header(title, subtitle);
  draw({ b, y: TOP });
  return b.build(title);
};

/** A template before its category and card colour are added. */
interface Entry {
  title: string;
  description: string;
  sizeLabel: string;
  build: () => ReturnType<Board['build']>;
}

const ONE_PAGE: Entry[] = [
  {
    title: 'Answer: Why Did Sign-ups Drop?',
    description: 'A diagnosis page: the likely cause first, then where people leave, what else it could be, how to check and what to do.',
    sizeLabel: '4 panels',
    build: page('Why did sign-ups drop last week?', 'A one-page answer: the conclusion first, then one panel per question.', p => {
      shortAnswer(p, 'Sign-ups fell by about 30% because the new form asks for a phone number.\nMost people now leave at that step. Make the field optional and\nnumbers should recover within a week.', 'red');
      panel(p, 1, 'Where do people leave?', 330, (x, y) => {
        const funnel: [string, number, Tone][] = [
          ['Visit the page', 10000, 'blue'],
          ['Start the form', 2400, 'blue'],
          ['Reach the phone step', 1900, 'orange'],
          ['Finish (was 1,300)', 760, 'red'],
        ];
        funnel.forEach(([label, v, tone], i) => {
          const w = Math.max(80, (v / 10000) * 760);
          b(p).rect(x + 300, y + i * 56, w, 44, { fill: TONES[tone].solid, square: true });
          b(p).text(x, y + i * 56 + 10, label, { size: 16 });
          b(p).text(x + 300 + w + 14, y + i * 56 + 10, v.toLocaleString('en-US'), { size: 16, color: TONES[tone].solid });
        });
        b(p).text(x + 760, y + 150, '← 60% leave here,\n   up from 30%', { size: 16, color: TONES.red.solid });
      });
      panel(p, 2, 'What else could it be?', 340, (x, y) =>
        grid(b(p), x, y, [300, 230, 610], [
          ['Possible cause', 'Verdict', 'Why'],
          ['New phone field', '✅ Likely', 'The drop starts the day it shipped'],
          ['Fewer visitors', '❌ No', 'Visits are flat week on week'],
          ['Slower page', '❌ No', 'Load time did not change'],
          ['Ad campaign ended', '⚠️ Small', 'Explains about 5% at most'],
        ]),
      );
      panel(p, 3, 'How do we check?', 240, (x, y) =>
        steps(b(p), x, y, [
          'Compare the finish rate in the week before and after the release.',
          'Watch five session recordings that stop at the phone step.',
          'Run the form without the phone field for two days and compare.',
        ]),
      );
      panel(p, 4, 'What do we do now?', 250, (x, y) => {
        [
          ['☐  Make the phone number optional', 'Product', 'Today'],
          ['☐  Explain why we ask for it, in one line', 'Design', 'Tomorrow'],
          ['☐  Check sign-ups again next Monday', 'Data', 'Mon'],
        ].forEach(([task, who, when], i) => {
          b(p).text(x, y + i * 48 + 6, task, { size: 17 });
          chip(b(p), x + 700, y + i * 48, who, 'violet');
          chip(b(p), x + 840, y + i * 48, when, 'gray');
        });
      });
      sources(p, 'Sources: sign-up dashboard, last 30 days · release notes · session recordings');
    }),
  },
  {
    title: 'Answer: How Does Email Reach the Inbox?',
    description: 'A how-it-works page: the short answer, the steps beside a flow diagram, key words, and why mail lands in spam.',
    sizeLabel: '3 panels',
    build: page('How does an email reach the inbox?', 'A one-page answer: the conclusion first, then one panel per question.', p => {
      shortAnswer(p, 'Your message hops from your mail server to the recipient’s.\nTheir server checks who really sent it and whether it looks like spam;\nonly then does it land in the inbox.');
      panel(p, 1, 'What happens, step by step?', 500, (x, y) => {
        steps(b(p), x, y, [
          'You press Send; your mail server takes the message.',
          'It looks up where the recipient’s mail is handled.',
          'It hands the message to their mail server.',
          'Their server checks the sender and the content.',
          'It files the message: inbox or spam folder.',
        ], 58);
        const bx = x + 640;
        const you = node(b(p), bx, y, 200, 60, '✉️ You', 'violet');
        const yours = node(b(p), bx + 300, y, 220, 60, 'Your mail server', 'blue');
        const theirs = node(b(p), bx + 300, y + 120, 220, 60, 'Their mail server', 'teal');
        const check = b(p).diamond(bx + 300, y + 210, 220, 110, { fill: TONES.yellow.tint, stroke: TONES.orange.solid, strokeWidth: 2, label: 'Checks pass?', size: 15 });
        const inbox = node(b(p), bx, y + 230, 180, 60, '📥 Inbox', 'green');
        const spam = node(b(p), bx + 300, y + 340, 220, 50, '🗑️ Spam folder', 'red', 15);
        b(p).arrow(you, yours);
        b(p).arrow(yours, theirs, { label: 'delivers' });
        b(p).arrow(theirs, check);
        b(p).arrow(check, inbox, { label: 'yes' });
        b(p).arrow(check, spam, { label: 'no' });
      });
      panel(p, 2, 'Which words should I know?', 260, (x, y) => {
        [
          ['Mail server', 'The computer that sends and receives mail for a domain.', 'blue'],
          ['Sender check', 'Proof, published by the domain owner, that a server may send its mail.', 'violet'],
          ['Spam filter', 'Rules that score a message on its sender, links and wording.', 'teal'],
        ].forEach(([term, def, tone], i) =>
          b(p).rect(x + i * 380, y, 360, 140, { fill: TONES[tone as Tone].tint, stroke: TONES[tone as Tone].solid, label: `${term}\n\n${def}`, size: 15, align: 'left', valign: 'top' }),
        );
      });
      panel(p, 3, 'Why might it land in spam?', 330, (x, y) =>
        grid(b(p), x, y, [330, 400, 410], [
          ['What you notice', 'Likely reason', 'What to do'],
          ['Every message goes to spam', 'Sender check missing', 'Ask your host to set it up'],
          ['Only newsletters do', 'Too many links or images', 'Fewer links, more text'],
          ['New domain, all mail', 'No sending history yet', 'Start with small batches'],
          ['After a big send', 'Many people marked it spam', 'Easy unsubscribe link'],
        ]),
      );
    }),
  },
  {
    title: 'Answer: Which Option Should We Choose?',
    description: 'A decision page: the recommendation first, a side-by-side comparison, when the other options win and the risks.',
    sizeLabel: '3 panels',
    build: page('Spreadsheet, ready-made tool or our own app?', 'A one-page answer for a decision: recommendation first, then the reasons.', p => {
      shortAnswer(p, 'Use a ready-made booking tool. It is live in a week, costs less than\nbuilding, and already handles reminders and payments.\nRevisit building our own once we pass 500 bookings a month.', 'green');
      panel(p, 1, 'How do the options compare?', 380, (x, y) =>
        grid(b(p), x, y, [300, 280, 280, 280], [
          ['', 'Spreadsheet', 'Ready-made tool ⭐', 'Our own app'],
          ['Ready in', '✓ 1 day', '✓ 1 week', '✗ 3 months'],
          ['Cost per year', '✓ Free', '~ Monthly fee', '✗ Highest'],
          ['Reminders and payments', '✗ By hand', '✓ Built in', '~ To build'],
          ['Fits our process exactly', '~ Partly', '~ Mostly', '✓ Fully'],
          ['Grows with us', '✗ Breaks at scale', '✓ Yes', '✓ Yes'],
        ], 46, 'green'),
      );
      panel(p, 2, 'When would the others win?', 230, (x, y) => {
        b(p).rect(x, y, 555, 110, { fill: TONES.gray.tint, stroke: TONES.gray.solid, label: 'Spreadsheet: for a two-week trial with\na handful of bookings.', size: 16, align: 'left' });
        b(p).rect(x + 585, y, 555, 110, { fill: TONES.blue.tint, stroke: TONES.blue.solid, label: 'Our own app: when booking is the product\nitself, or no tool fits our rules.', size: 16, align: 'left' });
      });
      panel(p, 3, 'What could go wrong, and how do we reduce it?', 260, (x, y) =>
        grid(b(p), x, y, [420, 180, 540], [
          ['Risk', 'How likely', 'How we reduce it'],
          ['The tool raises its price', 'Medium', 'Yearly plan; keep an export of our data'],
          ['It lacks one rule we need', 'Low', 'Test our three hardest cases in the trial'],
          ['We outgrow it', 'Low', 'Review at 500 bookings a month'],
        ], 46),
      );
      p.b.rect(X0, p.y, PAGE_W, 60, { fill: TONES.yellow.tint, stroke: TONES.yellow.solid, label: 'Decided by: ________     Date: ________     Review in: 3 months', size: 17 });
      p.y += 80;
    }),
  },
  {
    title: 'Answer: Are We Ready to Launch?',
    description: 'A status page: ready or not in one line, what is done, what is left with dates, risks and what we need from you.',
    sizeLabel: '4 panels',
    build: page('Are we ready to launch?', 'A one-page status answer: the verdict first, then the details.', p => {
      shortAnswer(p, 'Almost. Two blockers remain: payment testing and the help pages.\nIf both close by Thursday, we launch on Monday as planned.', 'yellow');
      panel(p, 1, 'What is done?', 330, (x, y) =>
        [
          ['✅', 'Sign-up and log-in', 'green'],
          ['✅', 'Pricing page', 'green'],
          ['⚠️', 'Payment testing (2 of 5 cases left)', 'yellow'],
          ['❌', 'Help pages (not started)', 'red'],
          ['✅', 'Launch email written', 'green'],
        ].forEach(([icon, text, tone], i) => {
          b(p).rect(x, y + i * 46, 1140, 40, { fill: TONES[tone as Tone].tint, square: true });
          b(p).text(x + 14, y + i * 46 + 8, `${icon}  ${text}`, { size: 17 });
        }),
      );
      panel(p, 2, 'What is left, and when?', 220, (x, y) => {
        const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon'];
        b(p).line(x, y + 40, [[0, 0], [1120, 0]], { color: DARK, width: 3 });
        days.forEach((d, i) => {
          const dx = x + i * 160;
          b(p).ellipse(dx - 8, y + 32, 16, 16, { fill: i === 7 ? TONES.green.solid : DARK });
          b(p).text(dx, y, d, { size: 15, color: SOFT, align: 'center' });
        });
        b(p).rect(x, y + 64, 470, 40, { fill: TONES.yellow.note, label: 'Finish payment tests', size: 15 });
        b(p).rect(x + 160, y + 112, 470, 40, { fill: TONES.red.note, label: 'Write help pages', size: 15 });
        b(p).rect(x + 1040, y + 64, 120, 40, { fill: TONES.green.solid, label: '🚀 Launch', size: 15, color: WHITE });
      });
      panel(p, 3, 'What could still go wrong?', 250, (x, y) =>
        grid(b(p), x, y, [500, 180, 460], [
          ['Risk', 'Chance', 'Plan B'],
          ['A payment case fails late', 'Medium', 'Launch with card payments only'],
          ['Help pages not ready', 'Medium', 'Launch with a short FAQ'],
          ['Traffic higher than expected', 'Low', 'Waiting list for new sign-ups'],
        ], 44),
      );
      panel(p, 4, 'What do we need from you?', 200, (x, y) =>
        steps(b(p), x, y, ['Approve the short FAQ as a fallback by Wednesday.', 'Lend one writer for two days for the help pages.']),
      );
    }),
  },
];

/** The page's board (keeps the panel callbacks short). */
function b(p: Page) {
  return p.b;
}

/* ============================= Architecture Diagnosis ============================= */

/** A findings panel: one card per finding, with a severity tag and a fix task. */
function findings(bd: Board, x: number, y: number, w: number, list: { sev: 'High' | 'Medium' | 'Low'; title: string; fix: string }[]) {
  bd.text(x, y, 'Findings', { size: 22 });
  const tone: Record<string, Tone> = { High: 'red', Medium: 'yellow', Low: 'blue' };
  list.forEach((f, i) => {
    const cy = y + 46 + i * 150;
    bd.rect(x, cy, w, 136, { fill: WHITE, stroke: TONES[tone[f.sev]].solid, strokeWidth: 2 });
    chip(bd, x + 14, cy + 14, f.sev, tone[f.sev], 90);
    bd.text(x + 118, cy + 18, f.title, { size: 16 });
    bd.text(x + 14, cy + 62, `Fix: ${f.fix}`, { size: 15, color: SOFT });
  });
}

const diagnosis = (title: string, subtitle: string, draw: (bd: Board) => void) => () => {
  const bd = new Board();
  bd.header(title, subtitle);
  draw(bd);
  return bd.build(title);
};

const DIAGNOSIS: Entry[] = [
  {
    title: 'Dependency Cycle Map',
    description: 'Modules around a ring with every dependency drawn; cycles in red, with findings and the fix for each.',
    sizeLabel: '8 modules, 2 cycles',
    build: diagnosis('Dependency Cycle Map', 'Grey arrows are healthy dependencies. Red arrows close a loop: those modules cannot change on their own.', bd => {
      const cx = X0 + 450;
      const cy = TOP + 420;
      const r = 340;
      const names = ['app', 'orders', 'billing', 'shared', 'catalog', 'notifications', 'users', 'auth'];
      const ids: Record<string, string> = {};
      names.forEach((n, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / names.length;
        const inCycle = ['orders', 'billing', 'auth', 'users', 'notifications'].includes(n);
        ids[n] = bd.rect(cx + r * Math.cos(a) - 80, cy + r * Math.sin(a) - 32, 160, 64, inCycle
          ? { fill: TONES.red.tint, stroke: TONES.red.solid, strokeWidth: 2, label: n, size: 17 }
          : { fill: TONES.gray.tint, stroke: TONES.gray.solid, strokeWidth: 2, label: n, size: 17 });
      });
      const ok: [string, string][] = [['app', 'orders'], ['app', 'catalog'], ['orders', 'catalog'], ['catalog', 'shared'], ['billing', 'shared'], ['users', 'shared']];
      ok.forEach(([f, t]) => bd.arrow(ids[f], ids[t], { color: '#adb5bd' }));
      // orders ⇄ billing: one arrow with a head at each end.
      bd.arrow(ids.orders, ids.billing, { color: TONES.red.solid, width: 3, startHead: 'arrow' });
      const bad: [string, string][] = [['auth', 'users'], ['users', 'notifications'], ['notifications', 'auth']];
      bad.forEach(([f, t]) => bd.arrow(ids[f], ids[t], { color: TONES.red.solid, width: 3 }));
      bd.text(X0, TOP - 10, '2 cycles · 5 modules caught', { size: 20, color: TONES.red.solid });
      findings(bd, X0 + 960, TOP, 460, [
        { sev: 'High', title: 'orders ⇄ billing', fix: 'move the shared invoice type\ninto its own small module' },
        { sev: 'High', title: 'auth → users → notifications → auth', fix: 'notifications should get the\nuser it needs, not call auth' },
        { sev: 'Low', title: 'shared is used by 3 modules', fix: 'fine for now; keep it small\nand free of business rules' },
      ]);
    }),
  },
  {
    title: 'Hotspot Map',
    description: 'Plot each module by how often it changes and how complex it is; the busy, complex corner is where to refactor first.',
    sizeLabel: '9 modules',
    build: diagnosis('Hotspot Map', 'Right means it changes often; up means it is complex. Bubble size is lines of code. Start in the red corner.', bd => {
      const ox = X0 + 60;
      const oy = TOP + 60;
      const w = 780;
      const h = 560;
      bd.rect(ox + w / 2, oy, w / 2, h / 2, { fill: TONES.red.tint, label: '🔥 Hotspots: fix first', size: 18, color: TONES.red.solid, valign: 'top' });
      bd.rect(ox, oy, w / 2, h / 2, { fill: TONES.yellow.tint, label: 'Complex but calm:\nleave unless touched', size: 15, color: TONES.yellow.solid, valign: 'top' });
      bd.rect(ox + w / 2, oy + h / 2, w / 2, h / 2, { fill: TONES.blue.tint, label: 'Busy but simple: fine', size: 15, color: TONES.blue.solid, valign: 'bottom' });
      bd.rect(ox, oy + h / 2, w / 2, h / 2, { fill: TONES.green.tint, label: 'Healthy', size: 15, color: TONES.green.solid, valign: 'bottom' });
      bd.pointer(ox, oy + h, w + 30, 0, { color: DARK, label: 'changes per month →' });
      bd.pointer(ox, oy + h, 0, -h - 30, { color: DARK });
      bd.text(ox - 40, oy - 64, 'complexity ↑', { size: 16, color: DARK });
      const mods: [string, number, number, number, Tone][] = [
        ['checkout', 0.86, 0.82, 120, 'red'],
        ['pricing', 0.68, 0.7, 90, 'red'],
        ['reports', 0.2, 0.78, 100, 'yellow'],
        ['search', 0.72, 0.3, 80, 'blue'],
        ['email', 0.55, 0.2, 78, 'blue'],
        ['auth', 0.3, 0.35, 70, 'green'],
        ['settings', 0.14, 0.17, 86, 'green'],
        ['admin', 0.4, 0.62, 76, 'yellow'],
        ['catalog', 0.6, 0.55, 84, 'red'],
      ];
      mods.forEach(([name, cx, cy, d, tone]) =>
        bd.ellipse(ox + cx * w - d / 2, oy + (1 - cy) * h - d / 2, d, d, { fill: TONES[tone].note, stroke: TONES[tone].solid, strokeWidth: 2, label: name, size: 14 }),
      );
      findings(bd, X0 + 960, TOP, 420, [
        { sev: 'High', title: 'checkout: 41 changes, very complex', fix: 'split payment and address\nsteps into their own files' },
        { sev: 'Medium', title: 'pricing and catalog: rising', fix: 'add tests before the next\npricing change' },
        { sev: 'Low', title: 'reports: complex, rarely touched', fix: 'leave it; note the risk\nin the team wiki' },
      ]);
    }),
  },
  {
    title: 'Layer Rule Check',
    description: 'Layers with the allowed direction of use; red arrows show where code breaks the rule, with the list of breaks.',
    sizeLabel: '4 layers, 3 breaks',
    build: diagnosis('Layer Rule Check', 'Rule: each layer may use only the layers below it. Grey arrows follow the rule; red ones break it.', bd => {
      const layers: { name: string; tone: Tone; parts: (string | null)[] }[] = [
        { name: 'Screens', tone: 'blue', parts: ['Cart page', 'Account page', 'Admin page'] },
        { name: 'Use cases', tone: 'violet', parts: ['Place order', 'Update profile', null] },
        { name: 'Business rules', tone: 'teal', parts: ['Order', 'Discount', null] },
        { name: 'Data access', tone: 'orange', parts: ['Order store', 'User store', 'Audit log'] },
      ];
      const ids: string[][] = [];
      layers.forEach((l, i) => {
        const y = TOP + i * 150;
        solid(bd, X0, y, 200, 120, l.name, l.tone, 17);
        bd.rect(X0 + 212, y, 900, 120, { fill: TONES[l.tone].tint });
        ids.push(l.parts.map((part, k) => (part ? bd.rect(X0 + 250 + k * 290, y + 25, 240, 70, { fill: WHITE, stroke: TONES[l.tone].solid, strokeWidth: 2, label: part, size: 16 }) : '')));
      });
      const ok = (a: string, c: string) => bd.arrow(a, c, { color: '#adb5bd' });
      ok(ids[0][0], ids[1][0]);
      ok(ids[1][0], ids[2][0]);
      ok(ids[2][0], ids[3][0]);
      ok(ids[0][1], ids[1][1]);
      ok(ids[1][1], ids[2][0]);
      ok(ids[2][1], ids[3][1]);
      bd.arrow(ids[0][2], ids[3][2], { color: TONES.red.solid, width: 3, dashed: true, label: '✗ skips 2 layers', labelColor: TONES.red.solid });
      bd.arrow(ids[2][1], ids[1][1], { color: TONES.red.solid, width: 3, dashed: true, label: '✗ points up', labelColor: TONES.red.solid });
      findings(bd, X0 + 1180, TOP, 440, [
        { sev: 'High', title: 'Admin page writes the Audit log', fix: 'add a "Record action" use case\nand call that instead' },
        { sev: 'Medium', title: 'Discount calls Update profile', fix: 'pass the data in; rules\nshould not call use cases' },
        { sev: 'Low', title: 'Two stores share one table', fix: 'give each store its own\ntable before it grows' },
      ]);
    }),
  },
  {
    title: 'Architecture Health Report',
    description: 'The system map with an issue count on every part, plus a findings table with severity, place and fix.',
    sizeLabel: '7 parts, 6 findings',
    build: diagnosis('Architecture Health Report', 'Numbers on each part are open findings. Red is serious, orange should be planned, blue is minor.', bd => {
      const part = (x: number, y: number, label: string, count: number, tone: Tone) => {
        const id = bd.rect(x, y, 220, 84, { fill: WHITE, stroke: DARK, strokeWidth: 2, label, size: 16 });
        if (count) bd.ellipse(x + 196, y - 18, 40, 40, { fill: TONES[tone].solid, label: String(count), size: 16, color: WHITE });
        return id;
      };
      const web = part(X0, TOP + 120, '🖥️ Web app', 1, 'blue');
      const api = part(X0 + 330, TOP + 120, 'API', 2, 'orange');
      const orders = part(X0 + 660, TOP, 'Orders', 3, 'red');
      const users = part(X0 + 660, TOP + 240, 'Users', 0, 'blue');
      const jobs = part(X0 + 990, TOP, 'Background jobs', 1, 'orange');
      const db = part(X0 + 990, TOP + 240, '🗄️ Database', 1, 'red');
      const mail = part(X0 + 330, TOP + 300, 'Email sender', 0, 'blue');
      bd.arrow(web, api);
      bd.arrow(api, orders);
      bd.arrow(api, users);
      bd.arrow(orders, jobs, { dashed: true });
      bd.arrow(orders, db);
      bd.arrow(users, db);
      bd.arrow(users, mail);
      const ty = TOP + 450;
      bd.text(X0, ty, 'Findings', { size: 22 });
      const rows: [string, string, string, string, Tone][] = [
        ['High', 'Orders and Background jobs call each other', 'Orders', 'Send an event instead of a direct call', 'red'],
        ['High', 'No backups tested in 6 months', 'Database', 'Restore last night’s backup to a test copy', 'red'],
        ['Medium', 'API has no rate limit', 'API', 'Limit requests per user per minute', 'orange'],
        ['Medium', 'Order logic copied into the API', 'API, Orders', 'Keep the rules in Orders only', 'orange'],
        ['Medium', 'Jobs retry forever on failure', 'Background jobs', 'Stop after 5 tries and alert', 'orange'],
        ['Low', 'Old page bundle not split', 'Web app', 'Load rarely used pages on demand', 'blue'],
      ];
      const widths = [110, 440, 200, 450];
      ['Severity', 'Finding', 'Where', 'Suggested fix'].forEach((h, i) =>
        bd.rect(X0 + widths.slice(0, i).reduce((a, c) => a + c, 0), ty + 44, widths[i] - 4, 44, { fill: DARK, square: true, label: h, size: 15, color: WHITE }),
      );
      rows.forEach((r, k) => {
        let x = X0;
        r.slice(0, 4).forEach((cell, i) => {
          const y = ty + 92 + k * 48;
          bd.rect(x, y, widths[i] - 4, 44, i === 0
            ? { fill: TONES[r[4]].note, square: true, label: cell, size: 14 }
            : { fill: WHITE, stroke: LINE, square: true, label: cell, size: 14, align: 'left' });
          x += widths[i];
        });
      });
    }),
  },
];

/* =============================== Story walkthroughs =============================== */

type Mark = 'added' | 'changed' | 'removed' | 'error';
const MARKS: Record<Mark, { sym: string; tone: Tone; name: string }> = {
  added: { sym: '+', tone: 'green', name: 'added' },
  changed: { sym: '~', tone: 'orange', name: 'changed' },
  removed: { sym: '−', tone: 'red', name: 'removed' },
  error: { sym: '!', tone: 'red', name: 'failing' },
};

interface StoryNode {
  id: string;
  label: string;
  x: number;
  y: number;
  tone: Tone;
  w?: number;
}
interface StoryEdge {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}
interface Scene {
  title: string;
  caption: string;
  /** Highlighted parts; empty = the whole picture (overview). */
  focus?: string[];
  /** Highlighted arrows as "from>to". */
  path?: string[];
  marks?: Record<string, Mark>;
}

const SCENE_W = 1240;
const SCENE_H = 700;

/**
 * One frame per scene ("1 · Title", "2 · …"), three per row, so the board
 * presents as the story. Each frame redraws the same diagram with the
 * scene's parts highlighted and its caption underneath.
 */
const story = (nodes: StoryNode[], edges: StoryEdge[], scenes: Scene[]) => () => {
  const bd = new Board();
  scenes.forEach((sc, i) => {
    const ox = X0 + (i % 3) * (SCENE_W + 200);
    const oy = Y0 + Math.floor(i / 3) * (SCENE_H + 220);
    bd.section(`${i + 1} · ${sc.title}`, () => {
      const overview = !sc.focus?.length;
      bd.text(ox, oy, overview && i === 0 ? 'OVERVIEW' : `STEP ${i + 1} OF ${scenes.length}`, { size: 15, color: TONES.blue.solid });
      bd.text(ox, oy + 28, sc.title, { size: 34 });
      const ids: Record<string, string> = {};
      nodes.forEach(n => {
        const on = overview || sc.focus!.includes(n.id);
        const x = ox + n.x;
        const y = oy + 120 + n.y;
        const w = n.w ?? 210;
        ids[n.id] = bd.rect(x, y, w, 84, on
          ? overview
            ? { fill: TONES[n.tone].tint, stroke: TONES[n.tone].solid, strokeWidth: 2, label: n.label, size: 17 }
            : { fill: TONES[n.tone].solid, label: n.label, size: 17, color: WHITE }
          : { fill: '#f8f9fa', stroke: LINE, strokeWidth: 2, label: n.label, size: 17, color: '#adb5bd' });
        const mark = sc.marks?.[n.id];
        if (mark) bd.ellipse(x + w - 22, y - 18, 40, 40, { fill: TONES[MARKS[mark].tone].solid, label: MARKS[mark].sym, size: 20, color: WHITE });
      });
      edges.forEach(e => {
        const hot = sc.path?.includes(`${e.from}>${e.to}`);
        bd.arrow(ids[e.from], ids[e.to], {
          color: hot ? TONES.blue.solid : overview ? '#868e96' : '#dee2e6',
          width: hot ? 4 : 2,
          dashed: e.dashed,
          label: hot || overview ? e.label : undefined,
          labelColor: hot ? TONES.blue.solid : undefined,
        });
      });
      const used = Object.values(sc.marks ?? {});
      if (used.length) {
        [...new Set(used)].forEach((m, k) => {
          bd.ellipse(ox + 900 + k * 115, oy + 34, 26, 26, { fill: TONES[MARKS[m].tone].solid, label: MARKS[m].sym, size: 14, color: WHITE });
          bd.text(ox + 932 + k * 115, oy + 36, MARKS[m].name, { size: 14, color: SOFT });
        });
      }
      bd.rect(ox, oy + 540, SCENE_W, 130, { fill: TONES.blue.tint, stroke: TONES.blue.solid, label: sc.caption, size: 19, align: 'left' });
      scenes.forEach((_, k) => bd.ellipse(ox + SCENE_W - scenes.length * 26 + k * 26, oy + 690, 14, 14, { fill: k === i ? TONES.blue.solid : LINE }));
    });
  });
  return bd.elements();
};

const STORIES: Entry[] = [
  {
    title: 'Story: A Web Request',
    description: 'Six numbered slides that follow one page request through the CDN, web server, cache and database, one step at a time.',
    sizeLabel: '6 slides',
    build: story(
      [
        { id: 'browser', label: '🧑 Browser', x: 0, y: 150, tone: 'violet', w: 190 },
        { id: 'cdn', label: 'CDN (edge server)', x: 300, y: 150, tone: 'blue' },
        { id: 'web', label: 'Web server', x: 620, y: 150, tone: 'teal' },
        { id: 'cache', label: '⚡ Cache', x: 1000, y: 20, tone: 'orange', w: 200 },
        { id: 'db', label: '🗄️ Database', x: 1000, y: 280, tone: 'green', w: 200 },
      ],
      [
        { from: 'browser', to: 'cdn', label: 'GET /page' },
        { from: 'cdn', to: 'web', label: 'not stored here' },
        { from: 'web', to: 'cache', label: 'ready copy?' },
        { from: 'web', to: 'db', label: 'query' },
        { from: 'db', to: 'cache', label: 'save copy', dashed: true },
      ],
      [
        { title: 'The whole trip', caption: 'A page request passes through up to four stops before it comes back.\nEach of the next slides lights up one part of the trip.' },
        { title: 'The browser asks', focus: ['browser', 'cdn'], path: ['browser>cdn'], caption: 'The browser asks the nearest edge server for the page. Pictures,\nstyles and scripts often come straight from here, in a few milliseconds.' },
        { title: 'The CDN passes it on', focus: ['cdn', 'web'], path: ['cdn>web'], caption: 'This page changes per visitor, so the edge server has no copy.\nIt forwards the request to our web server.' },
        { title: 'Check the cache first', focus: ['web', 'cache'], path: ['web>cache'], caption: 'The web server looks for a ready-made copy in the cache.\nA hit answers at once and the database is never asked.' },
        { title: 'Cache miss: ask the database', focus: ['web', 'db', 'cache'], path: ['web>db', 'db>cache'], caption: 'No copy this time: the server queries the database, builds the page\nand saves a copy in the cache for the next visitor.' },
        { title: 'Back to the visitor', focus: ['browser', 'cdn', 'web'], path: ['browser>cdn', 'cdn>web'], caption: 'The page travels back the same way. Next time the cache answers,\nso the round trip is several times faster.' },
      ],
    ),
  },
  {
    title: 'Story: Change Walkthrough',
    description: 'Walk reviewers through a code change: what was added, changed and removed, one slide each, then tests and risks.',
    sizeLabel: '5 slides',
    build: story(
      [
        { id: 'page', label: 'Sign-in page', x: 0, y: 20, tone: 'blue' },
        { id: 'api', label: 'Account API', x: 330, y: 20, tone: 'violet' },
        { id: 'reset', label: 'Password reset', x: 660, y: 20, tone: 'teal' },
        { id: 'queue', label: 'Email queue', x: 660, y: 260, tone: 'orange' },
        { id: 'email', label: 'Email sender', x: 990, y: 260, tone: 'orange' },
        { id: 'cleanup', label: 'Nightly clean-up', x: 0, y: 260, tone: 'gray' },
        { id: 'db', label: '🗄️ Database', x: 330, y: 260, tone: 'green' },
      ],
      [
        { from: 'page', to: 'api' },
        { from: 'api', to: 'reset', label: 'new route' },
        { from: 'reset', to: 'queue', label: 'reset link' },
        { from: 'queue', to: 'email' },
        { from: 'api', to: 'db' },
        { from: 'cleanup', to: 'db', dashed: true },
      ],
      [
        { title: 'What changed', marks: { reset: 'added', queue: 'added', email: 'changed', cleanup: 'removed' }, caption: 'This change adds password reset, sends email through a queue and\nremoves the old clean-up job. One slide per part follows.' },
        { title: 'New: password reset', focus: ['page', 'api', 'reset'], path: ['page>api', 'api>reset'], marks: { reset: 'added' }, caption: 'A "Forgot password?" link calls a new route. The reset service makes a\none-time link that expires after 30 minutes.' },
        { title: 'Changed: email goes through a queue', focus: ['reset', 'queue', 'email'], path: ['reset>queue', 'queue>email'], marks: { queue: 'added', email: 'changed' }, caption: 'Emails are no longer sent during the request. They wait in a queue,\nso a slow mail service cannot slow down sign-in.' },
        { title: 'Removed: the nightly clean-up', focus: ['cleanup', 'db'], marks: { cleanup: 'removed' }, caption: 'Expired links now delete themselves, so the nightly job that\nused to tidy the database is gone.' },
        { title: 'Tests and risks', caption: 'Tested: reset happy path, expired link, unknown email, queue down.\nRisk: emails may arrive a few seconds later. Roll back by turning the flag off.' },
      ],
    ),
  },
  {
    title: 'Story: Onboarding Tour',
    description: 'A guided tour of a system for a new teammate: the big picture, then each area, then a first-week checklist.',
    sizeLabel: '6 slides',
    build: story(
      [
        { id: 'web', label: '🖥️ Web app', x: 0, y: 20, tone: 'blue' },
        { id: 'mobile', label: '📱 Mobile app', x: 0, y: 260, tone: 'blue' },
        { id: 'api', label: 'API', x: 340, y: 140, tone: 'violet' },
        { id: 'jobs', label: 'Background jobs', x: 680, y: 260, tone: 'teal' },
        { id: 'db', label: '🗄️ Database', x: 680, y: 20, tone: 'green' },
        { id: 'admin', label: '🛠️ Admin panel', x: 1020, y: 20, tone: 'orange' },
        { id: 'reports', label: '📊 Reports', x: 1020, y: 260, tone: 'orange' },
      ],
      [
        { from: 'web', to: 'api' },
        { from: 'mobile', to: 'api' },
        { from: 'api', to: 'db' },
        { from: 'api', to: 'jobs', dashed: true, label: 'tasks' },
        { from: 'jobs', to: 'db' },
        { from: 'admin', to: 'db' },
        { from: 'reports', to: 'db', dashed: true, label: 'reads' },
      ],
      [
        { title: 'The big picture', caption: 'Welcome! Two apps talk to one API, which owns the database.\nBackground jobs and two internal tools complete the picture.' },
        { title: 'Where users start', focus: ['web', 'mobile', 'api'], path: ['web>api', 'mobile>api'], caption: 'Both apps are thin: they show data and send actions to the API.\nAsk the front-end team about design and releases.' },
        { title: 'The heart: the API', focus: ['api', 'db'], path: ['api>db'], caption: 'Every rule lives in the API. If you wonder "why does it do that?",\nthe answer is almost always in here.' },
        { title: 'Work that runs later', focus: ['api', 'jobs', 'db'], path: ['api>jobs', 'jobs>db'], caption: 'Slow work (emails, exports, image resizing) goes to background jobs,\nso the apps stay fast. Failed jobs retry five times.' },
        { title: 'Tools for the team', focus: ['admin', 'reports', 'db'], path: ['admin>db', 'reports>db'], caption: 'The admin panel fixes customer problems; reports read a copy of the\ndata every night. Both are internal only.' },
        { title: 'Your first week', caption: '☐ Run the apps on your computer   ☐ Fix one small bug\n☐ Ship it with a teammate   ☐ Read the last three incident stories' },
      ],
    ),
  },
  {
    title: 'Story: Incident Retelling',
    description: 'Retell an outage as a story: what users saw, how it was found, the cause, the fix and the follow-up actions.',
    sizeLabel: '5 slides',
    build: story(
      [
        { id: 'users', label: '🧑 Customers', x: 0, y: 140, tone: 'violet', w: 190 },
        { id: 'site', label: 'Website', x: 300, y: 140, tone: 'blue' },
        { id: 'pay', label: 'Payments', x: 630, y: 20, tone: 'teal' },
        { id: 'db', label: '🗄️ Database', x: 630, y: 280, tone: 'green' },
        { id: 'alert', label: '🔔 Alerts', x: 990, y: 20, tone: 'orange' },
      ],
      [
        { from: 'users', to: 'site' },
        { from: 'site', to: 'pay', label: 'checkout' },
        { from: 'pay', to: 'db', label: 'connections' },
        { from: 'pay', to: 'alert', dashed: true, label: 'errors' },
      ],
      [
        { title: 'What customers saw', focus: ['users', 'site', 'pay'], path: ['users>site', 'site>pay'], marks: { pay: 'error' }, caption: 'From 09:05 to 09:50, about one checkout in three failed with\n"Something went wrong". Browsing worked as usual.' },
        { title: 'How we found out', focus: ['pay', 'alert'], path: ['pay>alert'], marks: { pay: 'error' }, caption: 'The error alert fired at 09:12, seven minutes in. The on-call\nengineer confirmed the problem by 09:18.' },
        { title: 'What went wrong', focus: ['pay', 'db'], path: ['pay>db'], marks: { pay: 'error', db: 'error' }, caption: 'A settings change the evening before halved the database connection\nlimit. At the morning peak, payments ran out of connections.' },
        { title: 'The fix', focus: ['pay', 'db'], path: ['pay>db'], caption: 'The change was rolled back at 09:41. Checkouts recovered by 09:50\nand no payments were charged twice.' },
        { title: 'What we change now', caption: '☐ Review settings changes like code   ☐ Alert at 80% of connections\n☐ Practise a rollback each month   ☐ Tell affected customers today' },
      ],
    ),
  },
];

const family = (list: Entry[], category: string, thumbnailColor: string): BoardTemplate[] =>
  list.map(t => ({ ...t, category, thumbnailColor }));

export const ANSWER_TEMPLATES: BoardTemplate[] = [
  ...family(ONE_PAGE, 'One-page answers', 'bg-sky-500/10 text-sky-600'),
  ...family(DIAGNOSIS, 'Architecture Diagnosis', 'bg-rose-500/10 text-rose-500'),
  ...family(STORIES, 'Story walkthroughs', 'bg-violet-500/10 text-violet-500'),
];

