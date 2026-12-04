/**
 * Diagram Design boards for data: charts drawn from rectangles, lines and filled
 * polygons in the editorial look (grey series, one orange series that carries the
 * message). Chart types from the diagram-design gallery (MIT); every number, label
 * and example is DigiDraw's own and made up for the sample.
 */
import { ACCENT, ACCENT_TINT, Ed, GREYS, HAIR, INK, MUTED, PAPER_2, RULE, SOFT, TOP, WHITE, X0 } from '@/lib/diagramDesign/ed';

/** A small repeatable pseudo-random sequence, so samples look the same each time. */
function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* Line chart */
export function lineChart() {
  const e = new Ed();
  e.head('Line · Trend', 'Sign-ups since the new home page', 'Weekly sign-ups for three channels. Only the orange one changed after the launch week.');
  const W = 900;
  const H = 360;
  const at = e.axes(X0 + 60, TOP + 30, W, H, {
    y: [['0', 0], ['200', 0.25], ['400', 0.5], ['600', 0.75], ['800', 1]],
    x: MONTHS.slice(0, 12).map((m, i) => [m, i / 11] as [string, number]),
    yTitle: 'Sign-ups per week',
  });
  const series: [string, number[], boolean][] = [
    ['Search', [300, 320, 310, 330, 340, 335, 350, 360, 355, 365, 370, 380], false],
    ['Referral', [180, 170, 190, 185, 200, 195, 210, 205, 215, 210, 220, 225], false],
    ['Direct', [220, 230, 225, 240, 250, 420, 520, 580, 630, 660, 700, 720], true],
  ];
  for (const [name, v, focal] of series) {
    const pts = v.map((y, i) => at(i / 11, y / 800));
    e.path(pts, { color: focal ? ACCENT : GREYS[1], width: focal ? 3 : 1.5 });
    const [lx, ly] = pts[pts.length - 1];
    e.sans(lx + 12, ly - 9, name, { bold: focal, size: 13, color: focal ? ACCENT : MUTED });
  }
  const [mx, my] = at(5 / 11, 1);
  e.hair(mx, my, 0, H, ACCENT, true);
  e.mono(mx + 8, my + 4, 'Launch · week 22', ACCENT, 'left', 10);
  e.callout(X0 + 60, TOP + H + 90, 'Direct visits tripled; the other channels kept their pace.');
  e.legend(TOP + H + 150, W + 140, [['focalArrow', 'Channel that changed'], ['arrow', 'Other channels']]);
  return e.done('Line chart');
}

/* Scatter */
export function scatterChart() {
  const e = new Ed();
  e.head('Scatter · Correlation', 'Longer onboarding, fewer returns', 'Each dot is one customer: minutes spent in onboarding against support tickets in the first month.');
  const W = 820;
  const H = 400;
  const at = e.axes(X0 + 60, TOP + 30, W, H, {
    y: [['0', 0], ['2', 0.25], ['4', 0.5], ['6', 0.75], ['8', 1]],
    x: [['0', 0], ['10', 0.25], ['20', 0.5], ['30', 0.75], ['40 min', 1]],
    xTitle: 'Onboarding minutes',
    yTitle: 'Tickets in month one',
    grid: true,
  });
  const r = rand(7);
  for (let i = 0; i < 60; i++) {
    const x = r();
    const y = Math.max(0.02, Math.min(0.98, 0.8 - x * 0.65 + (r() - 0.5) * 0.3));
    const [px, py] = at(x, y);
    e.dot(px, py, false, 5, { fill: GREYS[2], stroke: GREYS[0], opacity: 80 });
  }
  const [ax, ay] = at(0.05, 0.78);
  const [bx, by] = at(0.95, 0.2);
  e.path([[ax, ay], [bx, by]], { color: ACCENT, width: 2, dashed: true });
  const [ox, oy] = at(0.82, 0.86);
  e.dot(ox, oy, true, 8);
  e.sans(ox + 14, oy - 10, 'Outlier: long setup, still stuck', { size: 12, color: ACCENT, bold: true });
  e.legend(TOP + H + 110, W + 60, [['dot', 'Customer'], ['focalDot', 'Worth a call'], ['focalArrow', 'Trend']]);
  return e.done('Scatter');
}

/* Bubble */
export function bubbleChart() {
  const e = new Ed();
  e.head('Bubble · Three values', 'Where to put the next team', 'Market size across, growth up, bubble area for current revenue. One market has room and pace.');
  const W = 820;
  const H = 400;
  const at = e.axes(X0 + 60, TOP + 30, W, H, {
    y: [['0%', 0], ['10%', 0.25], ['20%', 0.5], ['30%', 0.75], ['40%', 1]],
    x: [['small', 0.1], ['medium', 0.5], ['large', 0.9]],
    xTitle: 'Market size',
    yTitle: 'Yearly growth',
    grid: true,
  });
  const pts: [string, number, number, number, boolean][] = [
    ['North', 0.2, 0.3, 40, false],
    ['Coast', 0.45, 0.2, 60, false],
    ['Capital', 0.8, 0.25, 80, false],
    ['Valley', 0.65, 0.78, 46, true],
    ['Islands', 0.15, 0.6, 24, false],
    ['East', 0.9, 0.55, 34, false],
  ];
  for (const [n, x, y, s, focal] of pts) {
    const [px, py] = at(x, y);
    e.circle(px, py, s, { fill: focal ? ACCENT_TINT : PAPER_2, stroke: focal ? ACCENT : GREYS[0], opacity: 85 });
    e.sans(px, py - 9, n, { size: 12, bold: focal, color: focal ? ACCENT : INK, align: 'center' });
  }
  e.legend(TOP + H + 110, W + 60, [['store', 'Market (area = revenue)'], ['focal', 'Best next bet']]);
  return e.done('Bubble chart');
}

/* Beeswarm */
export function beeswarm() {
  const e = new Ed();
  e.head('Beeswarm · Distribution', 'How long a page takes to load', 'Every dot is one page. Dots stack sideways instead of overlapping, so each one stays visible.');
  const W = 1000;
  const groups = ['Home', 'Search', 'Product', 'Checkout'];
  const at = e.axes(X0 + 140, TOP + 20, W, groups.length * 100, {
    x: [['0 s', 0], ['1 s', 0.25], ['2 s', 0.5], ['3 s', 0.75], ['4 s', 1]],
    grid: true,
  });
  const r = rand(11);
  groups.forEach((g, gi) => {
    const cy = TOP + 20 + gi * 100 + 50;
    e.sans(X0 + 120, cy - 9, g, { bold: true, size: 13, align: 'right' });
    const centre = [0.25, 0.4, 0.35, 0.6][gi];
    const taken: [number, number][] = [];
    for (let i = 0; i < 34; i++) {
      const v = Math.max(0.02, Math.min(0.98, centre + (r() + r() + r() - 1.5) * 0.22));
      const [px] = at(v, 0);
      let off = 0;
      for (let k = 0; k < 12; k++) {
        const cand = cy + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 9;
        if (!taken.some(([tx, ty]) => Math.abs(tx - px) < 9 && Math.abs(ty - cand) < 9)) {
          off = cand;
          break;
        }
      }
      const yy = off || cy;
      taken.push([px, yy]);
      const slow = v > 0.75;
      e.dot(px, yy, slow, 4, slow ? {} : { fill: GREYS[1], stroke: GREYS[1] });
    }
  });
  const [tx, ty] = at(0.75, groups.length * 100 / (groups.length * 100));
  e.hair(tx, ty, 0, groups.length * 100, ACCENT, true);
  e.mono(tx + 8, ty + 4, 'Budget · 3 s', ACCENT, 'left', 10);
  e.legend(TOP + groups.length * 100 + 90, W + 140, [['dot', 'One page'], ['focalDot', 'Over budget']]);
  return e.done('Beeswarm');
}

/* Box plot */
export function boxPlot() {
  const e = new Ed();
  e.head('Box plot · Spread', 'Delivery days by region', 'The box holds the middle half of deliveries, the line is the median, the whiskers the rest.');
  const W = 900;
  const H = 360;
  const at = e.axes(X0 + 60, TOP + 30, W, H, {
    y: [['0 d', 0], ['2 d', 0.25], ['4 d', 0.5], ['6 d', 0.75], ['8 d', 1]],
    yTitle: 'Days to deliver',
  });
  const rows: [string, number, number, number, number, number, boolean][] = [
    ['North', 1, 1.6, 2.2, 3, 4.4, false],
    ['South', 1.2, 2, 2.6, 3.3, 4.8, false],
    ['East', 1.5, 2.8, 4.2, 5.6, 7.6, true],
    ['West', 0.8, 1.4, 2, 2.6, 3.8, false],
    ['Islands', 2, 2.6, 3.2, 4, 5.4, false],
  ];
  rows.forEach(([n, lo, q1, med, q3, hi, focal], i) => {
    const fx = (i + 0.5) / rows.length;
    const [cx] = at(fx, 0);
    const y = (v: number) => at(0, v / 8)[1];
    const c = focal ? ACCENT : INK;
    e.hair(cx, y(hi), 0, y(q3) - y(hi), c);
    e.hair(cx, y(q1), 0, y(lo) - y(q1), c);
    e.hair(cx - 14, y(hi), 28, 0, c);
    e.hair(cx - 14, y(lo), 28, 0, c);
    e.rect(cx - 40, y(q3), 80, y(q1) - y(q3), { fill: focal ? ACCENT_TINT : WHITE, stroke: c });
    e.hair(cx - 40, y(med), 80, 0, c, false, 2);
    e.sans(cx, TOP + 30 + H + 12, n, { bold: focal, size: 13, color: focal ? ACCENT : INK, align: 'center' });
  });
  e.callout(X0 + 60, TOP + H + 90, 'East is slow and unpredictable: the widest box and the longest whisker.');
  e.legend(TOP + H + 150, W + 60, [['box', 'Middle half'], ['focal', 'Region to fix']]);
  return e.done('Box plot');
}

/* Bump chart */
export function bumpChart() {
  const e = new Ed();
  e.head('Bump · Ranking', 'Which feature people use most', 'Rank each quarter, first at the top. Search climbed from fifth to first.');
  const Q = ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6'];
  const ranks: [string, number[], boolean][] = [
    ['Search', [5, 4, 3, 2, 1, 1], true],
    ['Export', [1, 1, 2, 3, 3, 4], false],
    ['Comments', [2, 3, 1, 1, 2, 2], false],
    ['Templates', [3, 2, 4, 4, 4, 3], false],
    ['Sharing', [4, 5, 5, 5, 5, 5], false],
  ];
  const x = (i: number) => X0 + 160 + i * 170;
  const y = (r: number) => TOP + 40 + (r - 1) * 76;
  Q.forEach((q, i) => e.mono(x(i), TOP, q, SOFT, 'center', 10));
  for (const [n, rs, focal] of ranks) {
    const pts = rs.map((r, i) => [x(i), y(r)] as [number, number]);
    e.path(pts, { color: focal ? ACCENT : GREYS[2], width: focal ? 3 : 2 });
    pts.forEach(([px, py]) => e.dot(px, py, focal, 7, focal ? {} : { fill: WHITE, stroke: GREYS[1] }));
    e.sans(X0 + 140, y(rs[0]) - 9, n, { size: 13, align: 'right', color: focal ? ACCENT : MUTED, bold: focal });
    e.sans(x(Q.length - 1) + 20, y(rs[rs.length - 1]) - 9, n, { size: 13, color: focal ? ACCENT : MUTED, bold: focal });
  }
  e.legend(TOP + 440, 1100, [['focalDot', 'The climber'], ['dot', 'Rank in quarter']]);
  return e.done('Bump chart');
}

/* Heatmap */
export function heatmap() {
  const e = new Ed();
  e.head('Heatmap · Two dimensions', 'When the help desk is busiest', 'Requests per hour by weekday. Darker means busier; the orange cell is the weekly peak.');
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hours = ['8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19'];
  const C = 64;
  const R = 46;
  const shade = ['#f2f3f5', '#dcdee3', '#c4c8d1', '#a3aab8', '#7d869a', '#4f5d75'];
  hours.forEach((h, i) => e.code(X0 + 80 + i * C + C / 2, TOP, `${h}:00`, { size: 10, color: SOFT, align: 'center' }));
  days.forEach((d, j) => {
    e.sans(X0 + 64, TOP + 24 + j * R + R / 2 - 9, d, { bold: true, size: 13, align: 'right' });
    hours.forEach((_, i) => {
      const weekend = j >= 5;
      const base = weekend ? 0.24 : 0.35 + 0.45 * Math.exp(-((i - 2) ** 2) / 6) + 0.25 * Math.exp(-((i - 6) ** 2) / 4);
      const v = Math.min(1, base * (j === 0 ? 1.25 : 1));
      const peak = j === 0 && i === 2;
      e.rect(X0 + 80 + i * C, TOP + 24 + j * R, C - 3, R - 3, { fill: peak ? ACCENT : shade[Math.min(5, Math.floor(v * 6))], stroke: peak ? ACCENT : 'transparent' });
    });
  });
  e.mono(X0 + 80 + hours.length * C + 14, TOP + 38, '← Monday 10:00 · peak', ACCENT, 'left', 10);
  const ly = TOP + 24 + days.length * R + 20;
  e.mono(X0 + 80, ly, 'Fewer', SOFT, 'left', 10);
  shade.forEach((s, i) => e.rect(X0 + 140 + i * 30, ly - 2, 28, 16, { fill: s, stroke: 'transparent' }));
  e.mono(X0 + 330, ly, 'More', SOFT, 'left', 10);
  e.legend(ly + 50, 860, [['focal', 'Weekly peak'], ['store', 'Requests per hour']]);
  return e.done('Heatmap');
}

/* Marimekko */
export function marimekko() {
  const e = new Ed();
  e.head('Marimekko · Share of share', 'Who buys which plan', 'Column width is the size of each segment, the height inside it the split by plan.');
  const segs: [string, number, number[]][] = [
    ['Schools', 0.32, [0.55, 0.3, 0.15]],
    ['Small firms', 0.28, [0.35, 0.45, 0.2]],
    ['Agencies', 0.18, [0.2, 0.4, 0.4]],
    ['Enterprises', 0.22, [0.1, 0.3, 0.6]],
  ];
  const plans = ['Free', 'Team', 'Business'];
  const W = 920;
  const H = 380;
  let x = X0 + 60;
  for (const [n, w, split] of segs) {
    const cw = W * w;
    let y = TOP + 30 + H;
    split.forEach((s, k) => {
      const h = H * s;
      y -= h;
      const focal = n === 'Enterprises' && k === 2;
      e.rect(x, y, cw - 4, h - 3, { fill: focal ? ACCENT : [GREYS[3], GREYS[2], GREYS[1]][k], stroke: focal ? ACCENT : WHITE });
      e.code(x + 10, y + 8, `${Math.round(s * 100)}%`, { size: 11, color: k === 2 || focal ? WHITE : INK });
    });
    e.sans(x + cw / 2, TOP + 30 + H + 12, n, { bold: true, size: 13, align: 'center' });
    e.code(x + cw / 2, TOP + 30 + H + 32, `${Math.round(w * 100)}% of buyers`, { size: 10, color: SOFT, align: 'center' });
    x += cw;
  }
  plans.forEach((p, k) => e.sans(X0 + W + 80, TOP + 30 + H - (k + 0.5) * (H / 3) - 9, p, { size: 13, color: MUTED }));
  e.legend(TOP + H + 120, W + 140, [['store', 'Plan share'], ['focal', 'Business in enterprises']]);
  return e.done('Marimekko');
}

/* Polar area */
export function polarChart() {
  const e = new Ed();
  e.head('Polar · Cycle', 'Rain through the year', 'One wedge per month; the radius shows the rainfall. Autumn dominates.');
  const cx = X0 + 380;
  const cy = TOP + 280;
  const vals = [60, 48, 52, 40, 34, 22, 18, 24, 70, 112, 96, 74];
  [0.25, 0.5, 0.75, 1].forEach(f => e.circle(cx, cy, 240 * f, { stroke: HAIR }));
  vals.forEach((v, i) => {
    const a0 = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const a1 = ((i + 1) / 12) * Math.PI * 2 - Math.PI / 2;
    const r = (v / 120) * 240;
    const pts: [number, number][] = [[cx, cy]];
    for (let t = 0; t <= 6; t++) {
      const a = a0 + ((a1 - a0) * t) / 6;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    const focal = i === 9;
    e.poly(pts, focal ? ACCENT : i >= 8 && i <= 11 ? GREYS[1] : GREYS[3], WHITE);
    const am = (a0 + a1) / 2;
    e.mono(cx + Math.cos(am) * 262, cy + Math.sin(am) * 262 - 6, MONTHS[i], focal ? ACCENT : SOFT, 'center', 10);
  });
  e.callout(X0 + 720, TOP + 120, 'October alone brings\nas much rain as\nthe whole summer.');
  e.code(X0 + 720, TOP + 230, 'oct · 112 mm', { size: 12, color: ACCENT });
  e.legend(TOP + 590, 1000, [['focal', 'Wettest month'], ['store', 'Autumn'], ['box', 'Rest of the year']]);
  return e.done('Polar area');
}

/* Radar */
export function radarChart() {
  const e = new Ed();
  e.head('Radar · Profile', 'Two candidates, six skills', 'Each spoke is one skill scored 0 to 5. The orange profile is broader, the grey one deeper in two places.');
  const cx = X0 + 380;
  const cy = TOP + 270;
  const R = 220;
  const axes = ['Writing', 'Data', 'Design', 'Planning', 'Speaking', 'Code'];
  const pt = (i: number, v: number): [number, number] => {
    const a = (i / axes.length) * Math.PI * 2 - Math.PI / 2;
    return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v];
  };
  [0.2, 0.4, 0.6, 0.8, 1].forEach(f => e.path(axes.map((_, i) => pt(i, f)), { color: HAIR, fill: 'transparent' }));
  axes.forEach((a, i) => {
    const [x, y] = pt(i, 1);
    e.hair(cx, cy, x - cx, y - cy, HAIR);
    const [lx, ly] = pt(i, 1.14);
    e.sans(lx, ly - 9, a, { bold: true, size: 13, align: 'center' });
  });
  const b = [2, 5, 1.5, 2.5, 2, 4.8];
  const a = [4, 3.5, 3.8, 4.2, 3.6, 3];
  e.poly(b.map((v, i) => pt(i, v / 5)), PAPER_2, GREYS[0], 80);
  e.poly(a.map((v, i) => pt(i, v / 5)), ACCENT_TINT, ACCENT, 80);
  a.forEach((v, i) => {
    const [x, y] = pt(i, v / 5);
    e.dot(x, y, true, 4);
  });
  e.legend(TOP + 560, 900, [['focal', 'Candidate A · broad'], ['store', 'Candidate B · deep']]);
  return e.done('Radar');
}

/* Ridgeline */
export function ridgeline() {
  const e = new Ed();
  e.head('Ridgeline · Shifting shape', 'Ride length through the year', 'One curve per month, stacked. Summer rides run longer and spread wider.');
  const W = 820;
  const bump = (c: number, s: number) => (t: number) => Math.exp(-((t - c) ** 2) / (2 * s * s));
  const months = ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'];
  const shapes = [bump(0.25, 0.07), bump(0.3, 0.08), bump(0.42, 0.1), bump(0.55, 0.13), bump(0.4, 0.1), bump(0.27, 0.07)];
  months.forEach((m, i) => {
    const base = TOP + 80 + i * 62;
    const f = shapes[i];
    const pts: [number, number][] = [];
    for (let k = 0; k <= 40; k++) pts.push([X0 + 100 + (k / 40) * W, base - f(k / 40) * 110]);
    const focal = m === 'Jul';
    e.poly([...pts, [X0 + 100 + W, base], [X0 + 100, base]], focal ? ACCENT_TINT : WHITE, focal ? ACCENT : INK);
    e.sans(X0 + 84, base - 18, m, { size: 13, bold: focal, color: focal ? ACCENT : INK, align: 'right' });
  });
  const by = TOP + 80 + 5 * 62 + 12;
  [['0 min', 0], ['15', 0.25], ['30', 0.5], ['45', 0.75], ['60 min', 1]].forEach(([l, f]) =>
    e.code(X0 + 100 + (f as number) * W, by, l as string, { size: 10, color: SOFT, align: 'center' }),
  );
  e.legend(by + 50, W + 100, [['focal', 'Peak month'], ['box', 'Month']]);
  return e.done('Ridgeline');
}

/* Sankey */
export function sankey() {
  const e = new Ed();
  e.head('Sankey · Flow', 'Where trial users end up', '1,000 trials split by source, then by what they did. Band width is the number of people.');
  const H = 420;
  const sc = H / 1000;
  const col = (x: number, items: [string, number, boolean?][], y0 = TOP + 30) => {
    let y = y0;
    const out: Record<string, [number, number]> = {};
    for (const [n, v, focal] of items) {
      const h = v * sc;
      e.rect(x, y, 16, h - 6, { fill: focal ? ACCENT : INK, stroke: focal ? ACCENT : INK });
      out[n] = [y, h - 6];
      y += h;
    }
    return out;
  };
  const A = col(X0 + 60, [['Search', 450], ['Friends', 300], ['Ads', 250]]);
  const B = col(X0 + 520, [['Activated', 520, true], ['Browsed', 280], ['Left', 200]]);
  const C = col(X0 + 960, [['Paid', 310, true], ['Free', 210], ['Gone', 480]]);
  const band = (x1: number, y1: number, x2: number, y2: number, h: number, focal: boolean) => {
    const pts: [number, number][] = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      const s = t * t * (3 - 2 * t);
      pts.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * s]);
    }
    const bot = pts.map(([x, y]) => [x, y + h] as [number, number]).reverse();
    e.poly([...pts, ...bot], focal ? ACCENT_TINT : PAPER_2, focal ? '#e7b8a6' : HAIR, 85);
  };
  // Where the next band starts on each side of a node.
  const used = new Map<string, number>();
  const take = (key: string, v: number) => {
    const o = used.get(key) ?? 0;
    used.set(key, o + v * sc);
    return o;
  };
  const link = (L: Record<string, [number, number]>, a: string, lx: number, R: Record<string, [number, number]>, b: string, rx: number, v: number, focal = false) => {
    const y1 = L[a][0] + take(`L${lx}${a}`, v);
    const y2 = R[b][0] + take(`R${rx}${b}`, v);
    band(lx + 16, y1, rx, y2, v * sc - 2, focal);
  };
  link(A, 'Search', X0 + 60, B, 'Activated', X0 + 520, 270, true);
  link(A, 'Search', X0 + 60, B, 'Browsed', X0 + 520, 120);
  link(A, 'Search', X0 + 60, B, 'Left', X0 + 520, 60);
  link(A, 'Friends', X0 + 60, B, 'Activated', X0 + 520, 190, true);
  link(A, 'Friends', X0 + 60, B, 'Browsed', X0 + 520, 70);
  link(A, 'Friends', X0 + 60, B, 'Left', X0 + 520, 40);
  link(A, 'Ads', X0 + 60, B, 'Activated', X0 + 520, 60, true);
  link(A, 'Ads', X0 + 60, B, 'Browsed', X0 + 520, 90);
  link(A, 'Ads', X0 + 60, B, 'Left', X0 + 520, 100);
  link(B, 'Activated', X0 + 520, C, 'Paid', X0 + 960, 290, true);
  link(B, 'Activated', X0 + 520, C, 'Free', X0 + 960, 150);
  link(B, 'Activated', X0 + 520, C, 'Gone', X0 + 960, 80);
  link(B, 'Browsed', X0 + 520, C, 'Paid', X0 + 960, 20);
  link(B, 'Browsed', X0 + 520, C, 'Free', X0 + 960, 60);
  link(B, 'Browsed', X0 + 520, C, 'Gone', X0 + 960, 200);
  link(B, 'Left', X0 + 520, C, 'Gone', X0 + 960, 200);
  const label = (M: Record<string, [number, number]>, x: number, right: boolean, vals: Record<string, number>) =>
    Object.entries(M).forEach(([n, [y, h]]) => {
      e.sans(right ? x + 26 : x - 10, y + h / 2 - 18, n, { bold: true, size: 13, align: right ? 'left' : 'right' });
      e.code(right ? x + 26 : x - 10, y + h / 2 + 2, String(vals[n]), { size: 10, color: SOFT, align: right ? 'left' : 'right' });
    });
  label(A, X0 + 60, false, { Search: 450, Friends: 300, Ads: 250 });
  label(B, X0 + 520, true, { Activated: 520, Browsed: 280, Left: 200 });
  label(C, X0 + 960, true, { Paid: 310, Free: 210, Gone: 480 });
  e.legend(TOP + H + 90, 1060, [['focal', 'Path to paying'], ['store', 'Other paths']]);
  return e.done('Sankey');
}

/* Slopegraph */
export function slopegraph() {
  const e = new Ed();
  e.head('Slopegraph · Before and after', 'Satisfaction by team, last year and this', 'Two columns, one line per team. Only Support moved against the rest.');
  const items: [string, number, number, boolean][] = [
    ['Design', 72, 80, false],
    ['Sales', 64, 70, false],
    ['Engineering', 70, 74, false],
    ['Support', 78, 58, true],
    ['Finance', 60, 66, false],
  ];
  const y = (v: number) => TOP + 40 + (90 - v) * 12;
  const xa = X0 + 300;
  const xb = X0 + 760;
  e.mono(xa, TOP, 'Last year', SOFT, 'center', 11);
  e.mono(xb, TOP, 'This year', SOFT, 'center', 11);
  e.hair(xa, TOP + 30, 0, 450, HAIR);
  e.hair(xb, TOP + 30, 0, 450, HAIR);
  for (const [n, a, b, focal] of items) {
    e.path([[xa, y(a)], [xb, y(b)]], { color: focal ? ACCENT : GREYS[2], width: focal ? 3 : 1.5 });
    e.dot(xa, y(a), focal, 5, focal ? {} : { fill: GREYS[1], stroke: GREYS[1] });
    e.dot(xb, y(b), focal, 5, focal ? {} : { fill: GREYS[1], stroke: GREYS[1] });
    e.sans(xa - 16, y(a) - 9, `${n}  ${a}`, { size: 13, align: 'right', color: focal ? ACCENT : MUTED, bold: focal });
    e.sans(xb + 16, y(b) - 9, `${b}  ${n}`, { size: 13, color: focal ? ACCENT : MUTED, bold: focal });
  }
  e.legend(TOP + 520, 1000, [['focalArrow', 'Fell'], ['arrow', 'Rose']]);
  return e.done('Slopegraph');
}

/* Streamgraph */
export function streamgraph() {
  const e = new Ed();
  e.head('Streamgraph · Changing mix', 'What people searched for, all year', 'Layers flow around a centre line; thickness is the share of searches. Travel swells in summer.');
  const W = 960;
  const N = 24;
  const cy = TOP + 230;
  const topics: [string, (t: number) => number, string][] = [
    ['Recipes', t => 40 + 12 * Math.cos(t * 6.28), GREYS[3]],
    ['Travel', t => 15 + 70 * Math.exp(-((t - 0.55) ** 2) / 0.02), ACCENT],
    ['Fitness', t => 50 - 30 * t, GREYS[1]],
    ['Gifts', t => 10 + 60 * Math.exp(-((t - 0.95) ** 2) / 0.006), GREYS[2]],
    ['Garden', t => 15 + 25 * Math.exp(-((t - 0.35) ** 2) / 0.02), GREYS[4]],
  ];
  const xs = Array.from({ length: N + 1 }, (_, k) => k / N);
  const totals = xs.map(t => topics.reduce((s, [, f]) => s + f(t), 0));
  let lower = xs.map((_, k) => -totals[k] / 2);
  for (const [n, f, color] of topics) {
    const upper = xs.map((t, k) => lower[k] + f(t));
    const top = xs.map((t, k) => [X0 + 60 + t * W, cy + lower[k] * 1.6] as [number, number]);
    const bot = xs.map((t, k) => [X0 + 60 + t * W, cy + upper[k] * 1.6] as [number, number]).reverse();
    e.poly([...top, ...bot], color, WHITE);
    const k = n === 'Travel' ? 13 : n === 'Gifts' ? 21 : n === 'Garden' ? 8 : 3;
    const my = cy + ((lower[k] + upper[k]) / 2) * 1.6;
    e.sans(X0 + 60 + xs[k] * W, my - 8, n, { size: 12, bold: n === 'Travel', color: n === 'Travel' || n === 'Fitness' ? WHITE : INK, align: 'center' });
    lower = upper;
  }
  MONTHS.forEach((m, i) => e.code(X0 + 60 + (i / 11) * W, cy + 210, m, { size: 10, color: SOFT, align: 'center' }));
  e.legend(cy + 260, W + 60, [['focal', 'Travel'], ['store', 'Other topics']]);
  return e.done('Streamgraph');
}

/* Treemap */
export function treemap() {
  const e = new Ed();
  e.head('Treemap · Part of a whole', 'Where the cloud budget goes', 'Area is monthly spend. Storage is one box, but the biggest single line.');
  const W = 1000;
  const H = 460;
  const x = X0;
  const y = TOP + 20;
  const box = (bx: number, by: number, bw: number, bh: number, name: string, val: string, o: { focal?: boolean; shade?: string } = {}) => {
    e.rect(bx, by, bw - 4, bh - 4, { fill: o.focal ? ACCENT : o.shade ?? PAPER_2, stroke: WHITE });
    const light = o.focal || o.shade === GREYS[0] || o.shade === GREYS[1];
    e.sans(bx + 12, by + 10, name, { bold: true, size: bw > 200 ? 15 : 12, color: light ? WHITE : INK });
    e.code(bx + 12, by + (bw > 200 ? 32 : 28), val, { size: 11, color: light ? '#f2f3f5' : SOFT });
  };
  box(x, y, W * 0.38, H, 'Storage', '$41k · 38%', { focal: true });
  box(x + W * 0.38, y, W * 0.32, H * 0.55, 'Compute · web', '$19k', { shade: GREYS[1] });
  box(x + W * 0.38, y + H * 0.55, W * 0.32, H * 0.45, 'Compute · jobs', '$15k', { shade: GREYS[2] });
  box(x + W * 0.7, y, W * 0.3, H * 0.4, 'Database', '$13k', { shade: GREYS[2] });
  box(x + W * 0.7, y + H * 0.4, W * 0.15, H * 0.35, 'Network', '$7k', { shade: GREYS[3] });
  box(x + W * 0.85, y + H * 0.4, W * 0.15, H * 0.35, 'Logs', '$6k', { shade: GREYS[3] });
  box(x + W * 0.7, y + H * 0.75, W * 0.1, H * 0.25, 'CDN', '$3k', { shade: GREYS[4] });
  box(x + W * 0.8, y + H * 0.75, W * 0.1, H * 0.25, 'DNS', '$1k', { shade: GREYS[4] });
  box(x + W * 0.9, y + H * 0.75, W * 0.1, H * 0.25, 'Other', '$2k', { shade: GREYS[4] });
  e.legend(y + H + 40, W, [['focal', 'Biggest line'], ['store', 'Other spend']]);
  return e.done('Treemap');
}

/* Unit grid */
export function unitGrid() {
  const e = new Ed();
  e.head('Unit grid · One in a hundred', 'Out of 100 visitors', 'Each square is one person. 7 start a trial, 3 of them pay.');
  const S = 34;
  for (let i = 0; i < 100; i++) {
    const cx = X0 + (i % 20) * (S + 6);
    const cy = TOP + 20 + Math.floor(i / 20) * (S + 6);
    const pay = i < 3;
    const trial = i < 7;
    e.rect(cx, cy, S, S, { fill: pay ? ACCENT : trial ? ACCENT_TINT : PAPER_2, stroke: pay || trial ? ACCENT : HAIR });
  }
  const gy = TOP + 20 + 5 * (S + 6) + 30;
  e.serif(X0, gy, '100', { size: 44 });
  e.mono(X0, gy + 56, 'Visitors', SOFT, 'left', 10);
  e.serif(X0 + 220, gy, '7', { size: 44, color: ACCENT });
  e.mono(X0 + 220, gy + 56, 'Start a trial', ACCENT, 'left', 10);
  e.serif(X0 + 420, gy, '3', { size: 44, color: ACCENT });
  e.mono(X0 + 420, gy + 56, 'Pay after 30 days', ACCENT, 'left', 10);
  e.legend(gy + 110, 800, [['store', 'Visitor'], ['focal', 'Trial'], ['focalDot', 'Paying']]);
  return e.done('Unit grid');
}

/* Venn */
export function vennDiagram() {
  const e = new Ed();
  e.head('Venn · Overlap', 'Where the right hire sits', 'Three circles of what the role needs. The centre is small on purpose.');
  const cx = X0 + 400;
  const cy = TOP + 250;
  const R = 170;
  const c: [number, number, string, string][] = [
    [cx - 100, cy - 60, 'Writes clearly', 'docs · specs · notes'],
    [cx + 100, cy - 60, 'Reads data', 'sql · charts'],
    [cx, cy + 110, 'Knows the customer', 'calls · visits'],
  ];
  c.forEach(([x, y]) => e.circle(x, y, R, { fill: PAPER_2, stroke: INK, opacity: 55 }));
  c.forEach(([x, y, n, s], i) => {
    const dx = i === 0 ? -80 : i === 1 ? 80 : 0;
    const dy = i === 2 ? 80 : -70;
    e.sans(x + dx, y + dy - 10, n, { bold: true, size: 14, align: 'center' });
    e.code(x + dx, y + dy + 10, s, { size: 10, color: SOFT, align: 'center' });
  });
  e.circle(cx, cy + 10, 34, { fill: ACCENT, stroke: ACCENT });
  e.mono(cx, cy + 2, 'Hire', WHITE, 'center', 11);
  e.callout(cx + 300, cy - 160, 'Two out of three is common.\nAll three is the role.');
  e.legend(TOP + 590, 900, [['store', 'Skill area'], ['focal', 'The overlap']]);
  return e.done('Venn');
}

/* Waterfall */
export function waterfall() {
  const e = new Ed();
  e.head('Waterfall · Bridge', 'From last year’s profit to this year’s', 'Each bar starts where the previous one ended. One cost wiped out half the gain.');
  const steps: [string, number, 'total' | 'up' | 'down'][] = [
    ['Last year', 120, 'total'],
    ['New customers', 60, 'up'],
    ['Price change', 25, 'up'],
    ['Lost customers', -20, 'down'],
    ['Cloud costs', -55, 'down'],
    ['Salaries', -15, 'down'],
    ['This year', 115, 'total'],
  ];
  const W = 980;
  const H = 360;
  const at = e.axes(X0 + 60, TOP + 30, W, H, { y: [['0', 0], ['50k', 0.25], ['100k', 0.5], ['150k', 0.75], ['200k', 1]] });
  const bw = W / steps.length;
  let level = 0;
  steps.forEach(([n, v, kind], i) => {
    const from = kind === 'total' ? 0 : level;
    const to = kind === 'total' ? v : level + v;
    const [x] = at(i / steps.length, 0);
    const y1 = at(0, Math.max(from, to) / 200)[1];
    const y2 = at(0, Math.min(from, to) / 200)[1];
    const focal = n === 'Cloud costs';
    e.rect(x + 14, y1, bw - 28, y2 - y1, { fill: focal ? ACCENT : kind === 'total' ? INK : kind === 'up' ? GREYS[2] : GREYS[3], stroke: focal ? ACCENT : 'transparent' });
    e.code(x + bw / 2, y1 - 18, kind === 'total' ? `${v}k` : `${v > 0 ? '+' : ''}${v}k`, { size: 11, color: focal ? ACCENT : INK, align: 'center' });
    e.sans(x + bw / 2, TOP + 30 + H + 12, n, { size: 12, align: 'center', color: focal ? ACCENT : INK, bold: focal });
    level = to;
    if (i < steps.length - 1) e.hair(x + bw - 14, at(0, to / 200)[1], 28, 0, RULE, true);
  });
  e.legend(TOP + H + 110, W + 60, [['store', 'Gain · loss'], ['box', 'Total'], ['focal', 'The cost to look at']]);
  return e.done('Waterfall');
}
