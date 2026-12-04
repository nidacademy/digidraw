/**
 * Diagram Design boards in 3D: axonometric floor plans (an office, a campus, a
 * coffee shop, a warehouse) and exploded views (an app stack, an assistant stack,
 * a keyboard, a phone, an unboxing), each also as a step-by-step walkthrough, plus
 * the walkthrough versions of the paved road, the fan-in queue and a paired policy
 * trace. Layout ideas from the diagram-design gallery (MIT); every label is DigiDraw's own.
 */
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import { ACCENT, ACCENT_TINT, Ed, GREYS, HAIR, INK, MUTED, PAPER_2, SOFT, TOP, WHITE, X0, steps } from '@/lib/diagramDesign/ed';
import { fanInQueue, pavedRoad } from '@/lib/diagramDesign/systems';
import { makeWalkthrough } from '@/lib/walkthrough';

/* ------------------------------ floor plans ------------------------------ */

interface Zone {
  name: string;
  sub: string;
  /** Floor area on the plan. */
  x: number;
  y: number;
  w: number;
  d: number;
  /** A building (campus) instead of a floor area: its height. */
  h?: number;
  focal?: boolean;
  /** Furniture: [x, y, w, d, h] on the plan. */
  props?: [number, number, number, number, number][];
}

interface Plan {
  eyebrow: string;
  title: string;
  subtitle: string;
  frame: string;
  W: number;
  D: number;
  walls: boolean;
  zones: Zone[];
  note: string;
}

/** Draws a plan; with `step` (1-based) that zone is the focal one and later zones are faint. */
function drawPlan(p: Plan, step?: number) {
  const e = new Ed();
  e.head(p.eyebrow, p.title, p.subtitle);
  const c = 0.866;
  e.ox = X0 + p.D * c + 20;
  e.oy = TOP + 120;
  // Floor slab.
  e.isoBox(-20, -20, p.W + 40, p.D + 40, 10, { top: WHITE, z: -10 });
  const isFocal = (i: number) => (step ? i === step - 1 : !!p.zones[i].focal);
  const faint = (i: number) => (step ? i > step - 1 : false);
  // Focal floor tint first, under everything.
  p.zones.forEach((z, i) => {
    if (!z.h && isFocal(i)) e.isoBox(z.x, z.y, z.w, z.d, 0, { focal: true });
  });
  // Every solid (walls, props, buildings), back to front.
  type Solid = [number, number, number, number, number, number];
  const solids: Solid[] = [];
  if (p.walls) {
    const t = 8;
    const wh = 34;
    solids.push([0, 0, p.W, t, wh, -1], [0, 0, t, p.D, wh, -1]);
    solids.push([0, p.D - t, p.W * 0.45, t, wh, -1], [p.W * 0.55, p.D - t, p.W * 0.45, t, wh, -1], [p.W - t, 0, t, p.D, wh, -1]);
  }
  p.zones.forEach((z, i) => {
    if (z.h) solids.push([z.x, z.y, z.w, z.d, z.h, i]);
    for (const [x, y, w, d, h] of z.props ?? []) solids.push([z.x + x, z.y + y, w, d, h, i]);
  });
  solids.sort((a, b) => a[0] + a[1] + (a[2] + a[3]) / 2 - (b[0] + b[1] + (b[2] + b[3]) / 2));
  for (const [x, y, w, d, h, zi] of solids) {
    const focal = zi >= 0 && isFocal(zi) && !!p.zones[zi].h;
    e.isoBox(x, y, w, d, h, { focal, opacity: zi >= 0 && faint(zi) ? 25 : undefined });
  }
  // Zone labels on top.
  p.zones.forEach((z, i) => {
    const [lx, ly] = e.iso(z.x + z.w / 2, z.y + z.d / 2, (z.h ?? 0) + 4);
    const focal = isFocal(i);
    const w = Math.max(z.name.length, z.sub.length) * 7.6 + 24;
    if (focal) e.rect(lx - w / 2, ly - 22, w, 42, { fill: WHITE, stroke: ACCENT });
    e.sans(lx, ly - 18, z.name, { bold: true, size: 13, color: focal ? ACCENT : INK, align: 'center', opacity: faint(i) ? 30 : undefined });
    e.code(lx, ly, z.sub, { size: 10, color: focal ? ACCENT : SOFT, align: 'center', opacity: faint(i) ? 30 : undefined });
  });
  const bottom = TOP + 120 + (p.W + p.D) * 0.5 + 60;
  const fz = step ? p.zones[step - 1] : p.zones.find(z => z.focal);
  e.mono(X0, bottom, step ? `Step ${step} of ${p.zones.length}` : 'Focal area', ACCENT, 'left', 10);
  e.sans(X0 + 140, bottom - 2, step && fz ? `${fz.name}: ${fz.sub}.` : p.note, { size: 13, color: MUTED });
  return e.done(step && fz ? `${step} · ${fz.name}` : p.frame);
}

const desks = (n: number, cols: number, gx = 60, gy = 50): [number, number, number, number, number][] =>
  Array.from({ length: n }, (_, i) => [20 + (i % cols) * gx, 20 + Math.floor(i / cols) * gy, 40, 26, 14]);

const OFFICE: Plan = {
  eyebrow: 'Axonometric plan',
  title: 'Level 3 · where the team sits',
  subtitle: 'Walls cut at desk height so every room reads in one view. The meeting room is the one under discussion.',
  frame: 'Axonometric plan · office',
  W: 640,
  D: 420,
  walls: true,
  note: 'The meeting room seats twelve and is booked solid; the plan shows why.',
  zones: [
    { name: 'Lobby', sub: 'reception', x: 20, y: 280, w: 160, d: 120, props: [[30, 40, 70, 30, 18]] },
    { name: 'Open office', sub: '24 desks', x: 20, y: 20, w: 330, d: 240, props: desks(12, 4, 75, 60) },
    { name: 'Booth', sub: '1 person', x: 200, y: 290, w: 80, d: 90, props: [[15, 20, 50, 40, 30]] },
    { name: 'Kitchen', sub: 'café · lockers', x: 300, y: 290, w: 140, d: 110, props: [[10, 10, 120, 24, 22], [40, 60, 50, 30, 14]] },
    { name: 'Meeting room', sub: '12 seats', x: 380, y: 30, w: 240, d: 230, focal: true, props: [[50, 70, 140, 60, 14]] },
  ],
};

const CAMPUS: Plan = {
  eyebrow: 'Axonometric plan · Campus',
  title: 'North campus · three phases',
  subtitle: 'Six buildings around a quad. The library opens first and anchors the rest.',
  frame: 'Axonometric plan · campus',
  W: 720,
  D: 520,
  walls: false,
  note: 'The library opens in phase 1; housing and sport follow as numbers grow.',
  zones: [
    { name: 'Library', sub: 'phase 1', x: 260, y: 30, w: 160, d: 120, h: 70, focal: true },
    { name: 'Dorm A', sub: 'phase 2', x: 40, y: 190, w: 90, d: 160, h: 90 },
    { name: 'Dorm B', sub: 'phase 2', x: 150, y: 190, w: 90, d: 160, h: 110 },
    { name: 'Labs', sub: 'phase 1', x: 520, y: 40, w: 150, d: 150, h: 120 },
    { name: 'Sports hall', sub: 'phase 3', x: 300, y: 340, w: 260, d: 150, h: 50 },
    { name: 'Parking', sub: 'phase 2', x: 590, y: 300, w: 110, d: 180, h: 12 },
  ],
};

const COFFEE: Plan = {
  eyebrow: 'Axonometric plan · Shop',
  title: 'Corner coffee shop · door to seat',
  subtitle: 'Every guest passes the espresso bar twice: once to order, once to pick up.',
  frame: 'Axonometric plan · coffee shop',
  W: 620,
  D: 420,
  walls: true,
  note: 'The bar sits beside the door, so the queue never blocks the seats.',
  zones: [
    { name: 'Entrance', sub: 'door · queue', x: 240, y: 300, w: 160, d: 100 },
    { name: 'Espresso bar', sub: 'order · pick up', x: 20, y: 160, w: 200, d: 90, focal: true, props: [[10, 30, 180, 30, 30]] },
    { name: 'Kitchen', sub: 'back of house', x: 20, y: 20, w: 260, d: 120, props: [[10, 10, 240, 26, 26], [60, 70, 80, 30, 20]] },
    { name: 'Seating', sub: '22 seats', x: 300, y: 120, w: 300, d: 170, props: desks(6, 3, 95, 70).map(([x, y]) => [x + 10, y, 36, 36, 14] as [number, number, number, number, number]) },
    { name: 'Restroom', sub: '1 stall', x: 480, y: 20, w: 120, d: 90, props: [[30, 20, 40, 40, 20]] },
  ],
};

const WAREHOUSE: Plan = {
  eyebrow: 'Axonometric plan · Warehouse',
  title: 'Fulfilment floor · dock to dock',
  subtitle: 'Goods move from the receiving dock through storage and picking to the shipping doors.',
  frame: 'Axonometric plan · warehouse',
  W: 760,
  D: 480,
  walls: true,
  note: 'Packing is where most orders wait, so it carries the accent.',
  zones: [
    { name: 'Receiving', sub: '3 dock doors', x: 20, y: 20, w: 180, d: 200, props: [[20, 30, 50, 40, 26], [100, 100, 50, 40, 26]] },
    { name: 'Storage', sub: '6 racks', x: 220, y: 20, w: 300, d: 260, props: Array.from({ length: 6 }, (_, i) => [20 + i * 46, 20, 26, 210, 80] as [number, number, number, number, number]) },
    { name: 'Pick zone', sub: 'carts · flow rack', x: 220, y: 300, w: 300, d: 160, props: [[30, 30, 60, 30, 18], [150, 60, 60, 30, 18]] },
    { name: 'Packing', sub: '4 stations', x: 540, y: 200, w: 200, d: 150, focal: true, props: [[20, 20, 70, 36, 18], [110, 20, 70, 36, 18], [20, 90, 70, 36, 18]] },
    { name: 'Shipping', sub: '3 dock doors', x: 540, y: 370, w: 200, d: 90, props: [[30, 20, 60, 40, 24]] },
  ],
};

export const officePlan = () => drawPlan(OFFICE);
export const campusPlan = () => drawPlan(CAMPUS);
export const coffeePlan = () => drawPlan(COFFEE);
export const warehousePlan = () => drawPlan(WAREHOUSE);
export const campusSteps = () => steps(CAMPUS.zones.length, k => drawPlan(CAMPUS, k));
export const coffeeSteps = () => steps(COFFEE.zones.length, k => drawPlan(COFFEE, k));
export const warehouseSteps = () => steps(WAREHOUSE.zones.length, k => drawPlan(WAREHOUSE, k));

/* ----------------------------- exploded views ---------------------------- */

interface Layer {
  name: string;
  sub: string;
  focal?: boolean;
  w?: number;
  d?: number;
  h?: number;
  /** Extra parts drawn on top of the slab (plan coordinates, z of the slab's top). */
  deco?: (e: Ed, z: number, w: number, d: number, faint: number | undefined) => void;
}

interface Exploded {
  eyebrow: string;
  title: string;
  subtitle: string;
  frame: string;
  note: string;
  layers: Layer[];
  /** Walk from the top layer down (unboxing) instead of from the bottom up. */
  topDown?: boolean;
}

const LW = 300;
const LD = 220;
const GAP = 120;

function drawExploded(p: Exploded, step?: number) {
  const e = new Ed();
  e.head(p.eyebrow, p.title, p.subtitle);
  const n = p.layers.length;
  e.ox = X0 + LD * 0.866 + 60;
  e.oy = TOP + 120 + (n - 1) * GAP + 60;
  const order = p.topDown ? [...p.layers.keys()] : [...p.layers.keys()].reverse();
  const stepOf = (i: number) => order.indexOf(i);
  const isFocal = (i: number) => (step ? stepOf(i) === step - 1 : !!p.layers[i].focal);
  const faint = (i: number) => (step && stepOf(i) > step - 1 ? 22 : undefined);
  // Guide lines down the two outer corners.
  const top = e.iso(0, LD, (n - 1) * GAP);
  const bot = e.iso(0, LD, 0);
  e.hair(top[0], top[1], 0, bot[1] - top[1], HAIR, true);
  const top2 = e.iso(LW, 0, (n - 1) * GAP);
  const bot2 = e.iso(LW, 0, 0);
  e.hair(top2[0], top2[1], 0, bot2[1] - top2[1], HAIR, true);
  const labelX = e.iso(LW, 0, 0)[0] + 120;
  // Bottom layer first (layers[0] is the top one).
  for (let i = n - 1; i >= 0; i--) {
    const L = p.layers[i];
    const w = L.w ?? LW;
    const d = L.d ?? LD;
    const h = L.h ?? 16;
    const z = (n - 1 - i) * GAP;
    const ox = (LW - w) / 2;
    const oy = (LD - d) / 2;
    const focal = isFocal(i);
    e.isoBox(ox, oy, w, d, h, { focal, opacity: faint(i), z });
    // Translate the decoration's plan origin to this slab.
    const sx = e.ox;
    const sy = e.oy;
    const [ax, ay] = e.iso(ox, oy, 0);
    e.ox = ax;
    e.oy = ay;
    L.deco?.(e, z + h, w, d, faint(i));
    e.ox = sx;
    e.oy = sy;
    const anchor = e.iso(ox + w, oy, z + h / 2);
    e.leader(anchor, labelX, L.name, L.sub, focal);
  }
  const bottom = e.iso(LW, LD, 0)[1] + 70;
  const cur = step ? p.layers[order[step - 1]] : p.layers.find(l => l.focal);
  e.mono(X0, bottom, step ? `Step ${step} of ${n}` : 'Focal layer', ACCENT, 'left', 10);
  e.sans(X0 + 140, bottom - 2, step && cur ? `${cur.name}: ${cur.sub}.` : p.note, { size: 13, color: MUTED });
  return e.done(step && cur ? `${step} · ${cur.name}` : p.frame);
}

/** A grid of small blocks on a slab. */
const grid =
  (cols: number, rows: number, size: number, h: number, o: { focal?: boolean; top?: string } = {}) =>
  (e: Ed, w: number, d: number, faint: number | undefined) => {
    const gx = (w - 20) / cols;
    const gy = (d - 20) / rows;
    const cells: [number, number][] = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([10 + c * gx + (gx - size) / 2, 10 + r * gy + (gy - size) / 2]);
    cells.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
    for (const [x, y] of cells) e.isoBox(x, y, size, size, h, { focal: o.focal, top: o.top, opacity: faint });
  };

/** Lifts the decoration to the slab's top: plan z is added through the origin. */
const onTop =
  (draw: (e: Ed, w: number, d: number, faint: number | undefined) => void) =>
  (e: Ed, z: number, w: number, d: number, faint: number | undefined) => {
    const sy = e.oy;
    e.oy -= z;
    draw(e, w, d, faint);
    e.oy = sy;
  };

const lifted = (cols: number, rows: number, size: number, h: number, o: { focal?: boolean; top?: string } = {}) =>
  onTop(grid(cols, rows, size, h, o));

const APP: Exploded = {
  eyebrow: 'Exploded view',
  title: 'App stack · three layers, one product',
  subtitle: 'Pull the layers apart to see what each one owns.',
  frame: 'Exploded view · app stack',
  note: 'Logic is where the product decisions live; the other two layers can be swapped.',
  layers: [
    { name: 'Interface', sub: 'web app · mobile' },
    { name: 'Logic', sub: 'api · workers · queue', focal: true },
    { name: 'Data', sub: 'database · file storage' },
  ],
};

const ASSISTANT: Exploded = {
  eyebrow: 'Exploded view · Assistant',
  title: 'An AI assistant · under the prompt',
  subtitle: 'Five layers between what you type and what gets done.',
  frame: 'Exploded view · assistant stack',
  note: 'Skills are plain notes the assistant reads before it acts; swap the model and they still work.',
  layers: [
    { name: 'Interface', sub: 'chat · terminal', deco: onTop((e, w, d, f) => e.isoBox(20, 20, w - 40, d - 40, 2, { top: INK, opacity: f })) },
    { name: 'Runner', sub: 'plans · calls tools', deco: onTop((e, w, d, f) => e.isoBox(w / 2 - 40, d / 2 - 40, 80, 80, 14, { top: MUTED, opacity: f })) },
    { name: 'Skills', sub: 'written playbooks', focal: true, deco: lifted(3, 2, 60, 6, { focal: true }) },
    { name: 'Tools', sub: 'command line · apis · scripts', deco: lifted(3, 2, 22, 14) },
    { name: 'Secrets vault', sub: 'scoped tokens', deco: onTop((e, w, d, f) => e.isoBox(w / 2 - 30, d / 2 - 30, 60, 60, 10, { top: PAPER_2, opacity: f })) },
  ],
};

const KEYBOARD: Exploded = {
  eyebrow: 'Exploded view · Hardware',
  title: 'A mechanical keyboard · five layers',
  subtitle: 'What sits under your fingers, top to bottom.',
  frame: 'Exploded view · keyboard',
  note: 'The switches decide how typing feels; everything else holds them in place.',
  layers: [
    { name: 'Keycaps', sub: 'pbt · 61 keys', h: 6, deco: lifted(10, 5, 20, 12, { top: WHITE }) },
    { name: 'Switches', sub: 'mechanical · linear', focal: true, h: 4, deco: lifted(10, 5, 14, 10, { focal: true }) },
    { name: 'Plate', sub: 'steel · one hole per key', h: 6 },
    { name: 'Circuit board', sub: 'hot-swap sockets', h: 6, deco: lifted(6, 3, 10, 3, { top: INK }) },
    { name: 'Case', sub: 'aluminium tray', h: 30 },
  ],
};

const PHONE: Exploded = {
  eyebrow: 'Exploded view · Hardware',
  title: 'A phone · what sits under the glass',
  subtitle: 'Four parts in the order they come apart.',
  frame: 'Exploded view · phone',
  note: 'The logic board is small but holds the chip and the cameras.',
  layers: [
    { name: 'Display', sub: 'oled · cover glass', w: 200, d: 300, h: 10, deco: onTop((e, w, d, f) => e.isoBox(8, 8, w - 16, d - 16, 1, { top: INK, opacity: f })) },
    {
      name: 'Logic board',
      sub: 'chip · cameras',
      focal: true,
      w: 140,
      d: 120,
      h: 6,
      deco: onTop((e, _w, _d, f) => {
        e.isoBox(16, 16, 40, 40, 10, { top: INK, opacity: f });
        e.isoBox(80, 30, 36, 36, 6, { top: MUTED, opacity: f });
      }),
    },
    { name: 'Battery', sub: 'lithium cell', w: 160, d: 200, h: 14 },
    { name: 'Housing', sub: 'aluminium frame', w: 200, d: 300, h: 26 },
  ],
};

const UNBOX: Exploded = {
  eyebrow: 'Exploded view · Packaging',
  title: 'Unboxing · in the order you see it',
  subtitle: 'Lift the lid and the parts come out top to bottom.',
  frame: 'Exploded view · unboxing',
  note: 'The speaker is the product; everything else frames it.',
  topDown: true,
  layers: [
    { name: 'Lid', sub: 'printed sleeve', w: 260, d: 220, h: 26 },
    {
      name: 'Speaker',
      sub: 'the product · with cable',
      focal: true,
      w: 120,
      d: 120,
      h: 50,
      deco: onTop((e, _w, _d, f) => e.isoBox(140, 20, 30, 30, 12, { opacity: f })),
    },
    { name: 'Insert', sub: 'moulded pulp', w: 260, d: 220, h: 10, deco: onTop((e, _w, _d, f) => e.isoBox(50, 50, 110, 110, 2, { top: PAPER_2, opacity: f })) },
    { name: 'Box', sub: 'rigid board', w: 260, d: 220, h: 80 },
  ],
};

export const appStack = () => drawExploded(APP);
export const assistantStack = () => drawExploded(ASSISTANT);
export const keyboard = () => drawExploded(KEYBOARD);
export const phone = () => drawExploded(PHONE);
export const unboxing = () => drawExploded(UNBOX);
export const assistantSteps = () => steps(ASSISTANT.layers.length, k => drawExploded(ASSISTANT, k));
export const keyboardSteps = () => steps(KEYBOARD.layers.length, k => drawExploded(KEYBOARD, k));
export const phoneSteps = () => steps(PHONE.layers.length, k => drawExploded(PHONE, k));
export const unboxingSteps = () => steps(UNBOX.layers.length, k => drawExploded(UNBOX, k));

/* ------------------------- walkthroughs of 2D boards ------------------------ */

export const pavedRoadSteps = (): ExcalidrawElement[] => makeWalkthrough(pavedRoad(), { title: 'Secure paved road' }) as ExcalidrawElement[];
export const queueSteps = (): ExcalidrawElement[] => makeWalkthrough(fanInQueue(), { title: 'Fan-in queue' }) as ExcalidrawElement[];

/* Paired policy trace: two requests through the same ordered rules, one rule per step. */
type Verdict = 'pass' | 'fail' | 'skip' | 'never';
const RULES: [string, string][] = [
  ['Identity known', 'signed-in person'],
  ['Inside the company', 'staff accounts only'],
  ['Data class', 'is the data restricted?'],
  ['Manager approval', 'needed for restricted writes'],
  ['Change window', 'no writes on Friday night'],
];
const TRACE_A: Verdict[] = ['pass', 'pass', 'pass', 'skip', 'pass'];
const TRACE_B: Verdict[] = ['pass', 'pass', 'fail', 'never', 'never'];

function drawTrace(step: number) {
  const e = new Ed();
  e.head('Pattern · Paired trace', 'Where two checks part ways', 'Two requests go through the same five rules. "Skipped" and "never reached" are different answers.');
  const shown = Math.min(step, RULES.length);
  const RX = X0;
  const AX = X0 + 420;
  const BX = X0 + 720;
  e.mono(RX, TOP, 'Ordered rules', SOFT, 'left', 10);
  e.node(AX, TOP - 10, 240, 58, 'Request A · read', { sub: 'monthly figures' });
  e.node(BX, TOP - 10, 240, 58, 'Request B · write', { sub: 'restricted records', focal: shown >= 3 });
  const mark: Record<Verdict, [string, string, string]> = {
    pass: ['✓ pass', INK, WHITE],
    fail: ['✕ fail', ACCENT, ACCENT_TINT],
    skip: ['– skipped', SOFT, PAPER_2],
    never: ['○ never reached', GREYS[2], WHITE],
  };
  RULES.forEach(([r, s], i) => {
    const y = TOP + 80 + i * 76;
    const on = i < shown;
    e.sans(RX, y + 6, `${i + 1} · ${r}`, { bold: true, size: 14, opacity: on ? undefined : 30 });
    e.code(RX, y + 28, s, { size: 10, color: SOFT, opacity: on ? undefined : 30 });
    for (const [x, v] of [[AX, TRACE_A[i]], [BX, TRACE_B[i]]] as [number, Verdict][]) {
      const [t, c, f] = mark[v];
      if (!on) {
        e.rect(x + 40, y, 160, 48, { fill: WHITE, stroke: HAIR, dashed: true, opacity: 40 });
        continue;
      }
      e.rect(x + 40, y, 160, 48, { fill: f, stroke: v === 'fail' ? ACCENT : HAIR, dashed: v === 'never' });
      e.code(x + 120, y + 16, t, { size: 12, color: c, align: 'center', bold: v === 'fail' });
    }
    if (on && i === 2) e.mono(BX + 220, y + 16, '← first divergence', ACCENT, 'left', 10);
  });
  const oy = TOP + 80 + RULES.length * 76 + 10;
  const done = step > RULES.length;
  e.cell(AX + 40, oy, 160, 54, done ? 'Allowed' : 'Outcome', { fill: done ? INK : WHITE, stroke: done ? INK : HAIR, color: done ? WHITE : SOFT, bold: true });
  e.cell(BX + 40, oy, 160, 54, done ? 'Denied' : 'Outcome', { fill: done ? ACCENT : WHITE, stroke: done ? ACCENT : HAIR, color: done ? WHITE : SOFT, bold: true });
  e.legend(oy + 90, 960, [['box', 'Pass'], ['focal', 'Fail'], ['store', 'Skipped · does not apply'], ['dashedBox', 'Never reached']]);
  return e.done(step > RULES.length ? `${step} · Outcomes` : `${step} · ${RULES[step - 1][0]}`);
}

export const policyTraceSteps = () => steps(RULES.length + 1, drawTrace);
