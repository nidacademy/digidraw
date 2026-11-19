/**
 * Layout algorithms for one section of a composed diagram. Pure geometry on
 * measured boxes (no Excalidraw), so they can be tested on their own.
 *
 * Every layout works left to right; `rtl` mirrors the result. Positions are
 * top-left corners, normalised so the block starts at (0, 0).
 */
import type { LayoutId } from './composition';

export interface Box {
  id: string;
  w: number;
  h: number;
}
export interface Pt {
  x: number;
  y: number;
}
export interface InternalEdge {
  from: string;
  to: string;
  /** Measured width of the edge label, 0 when there is none. */
  labelW: number;
}
/** A connector the layout implies (parent link, automatic chain), with optional fixed anchors. */
export interface Link {
  from: string;
  to: string;
  fromPt?: Pt;
  toPt?: Pt;
  /** false: plain line (mind-map branch). */
  arrow: boolean;
}
export type Deco = { type: 'line'; a: Pt; b: Pt; arrow?: boolean } | { type: 'dot'; c: Pt; r: number };

export interface LayoutInput {
  layout: LayoutId;
  direction?: 'horizontal' | 'vertical';
  boxes: Box[];
  /** child id -> parent id */
  parents: Map<string, string>;
  edges: InternalEdge[];
  /** Node to put in the centre (mindmap, radial, cycle). */
  hubId?: string;
  rtl: boolean;
  /** Soft limit: layouts wrap or switch direction to stay under it. */
  maxWidth: number;
  gap: number;
}

export interface LayoutResult {
  /** The layout actually used (after fallbacks). */
  layout: LayoutId;
  pos: Map<string, Pt>;
  /** Final box sizes (some layouts equalise heights). */
  size: Map<string, { w: number; h: number }>;
  links: Link[];
  decos: Deco[];
  width: number;
  height: number;
}

type Draft = Omit<LayoutResult, 'width' | 'height'>;

const draft = (layout: LayoutId, boxes: Box[]): Draft => ({
  layout,
  pos: new Map(),
  size: new Map(boxes.map(b => [b.id, { w: b.w, h: b.h }])),
  links: [],
  decos: [],
});

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const diag = (b: { w: number; h: number }) => Math.hypot(b.w, b.h);

function overlaps(d: Draft, ids: string[], margin: number): boolean {
  for (let i = 0; i < ids.length; i++) {
    const a = d.pos.get(ids[i])!;
    const as = d.size.get(ids[i])!;
    for (let j = i + 1; j < ids.length; j++) {
      const b = d.pos.get(ids[j])!;
      const bs = d.size.get(ids[j])!;
      if (a.x < b.x + bs.w + margin && b.x < a.x + as.w + margin && a.y < b.y + bs.h + margin && b.y < a.y + as.h + margin) {
        return true;
      }
    }
  }
  return false;
}

/** Parent links: explicit ones, else a spanning tree of the edges, else everything under the first node. */
function treeOf(boxes: Box[], parents: Map<string, string>, edges: InternalEdge[], hubId?: string) {
  const ids = boxes.map(b => b.id);
  const parent = new Map(parents);
  if (!parent.size && edges.length) {
    const incoming = new Set(edges.map(e => e.to));
    const roots = hubId ? [hubId] : ids.filter(id => !incoming.has(id));
    const queue = roots.length ? [...roots] : [ids[0]];
    const seen = new Set(queue);
    while (queue.length) {
      const id = queue.shift()!;
      for (const e of edges) {
        // Around a hub, links count both ways (everything should hang off the hub).
        const next = e.from === id ? e.to : hubId && e.to === id ? e.from : undefined;
        if (next && !seen.has(next)) {
          seen.add(next);
          parent.set(next, id);
          queue.push(next);
        }
      }
    }
  }
  let roots = ids.filter(id => !parent.has(id));
  if (hubId && roots.includes(hubId) && roots.length > 1) {
    for (const r of roots) if (r !== hubId) parent.set(r, hubId);
    roots = [hubId];
  } else if (!parent.size && ids.length > 1) {
    // No structure at all: a star around the first node.
    for (const id of ids.slice(1)) parent.set(id, ids[0]);
    roots = [ids[0]];
  }
  const children = new Map<string, string[]>(ids.map(id => [id, []]));
  for (const id of ids) {
    const p = parent.get(id);
    if (p) children.get(p)!.push(id);
  }
  return { parent, roots, children };
}

/** Pick a hub: the given one, else the root with the most descendants. */
function hubOf(boxes: Box[], parents: Map<string, string>, hubId?: string) {
  if (hubId) return hubId;
  const roots = boxes.filter(b => !parents.has(b.id));
  if (roots.length === 1) return roots[0].id;
  const count = (id: string): number =>
    boxes.filter(b => parents.get(b.id) === id).reduce((n, b) => n + 1 + count(b.id), 0);
  return [...(roots.length ? roots : boxes)].sort((a, b) => count(b.id) - count(a.id))[0].id;
}

/* ------------------------------------------------------------------ */
/* Cards: a balanced grid                                              */
/* ------------------------------------------------------------------ */

function cards(inp: LayoutInput, name: LayoutId = 'cards'): Draft {
  const d = draft(name, inp.boxes);
  const n = inp.boxes.length;
  const w = Math.max(...inp.boxes.map(b => b.w));
  const avgH = inp.boxes.reduce((s, b) => s + b.h, 0) / n;
  const gap = inp.gap * 0.6;
  const maxCols = Math.max(1, Math.min(n, Math.floor((inp.maxWidth + gap) / (w + gap))));
  let best = 1;
  let bestScore = Infinity;
  for (let cols = 1; cols <= maxCols; cols++) {
    const rows = Math.ceil(n / cols);
    const aspect = (cols * (w + gap)) / (rows * (avgH + gap));
    const score = Math.abs(Math.log(aspect / 1.8)) + (rows * cols - n) * 0.25;
    if (score < bestScore) {
      bestScore = score;
      best = cols;
    }
  }
  let y = 0;
  for (let r = 0; r * best < n; r++) {
    const row = inp.boxes.slice(r * best, r * best + best);
    const h = Math.max(...row.map(b => b.h));
    // A short last row is centred.
    const offset = ((best - row.length) * (w + gap)) / 2;
    row.forEach((b, i) => {
      d.pos.set(b.id, { x: offset + i * (w + gap), y });
      d.size.set(b.id, { w, h });
    });
    y += h + gap;
  }
  return d;
}

/* ------------------------------------------------------------------ */
/* Flow: a chain (wrapped as a snake) or a layered graph               */
/* ------------------------------------------------------------------ */

/** The nodes in order when the edges form one simple path, else null. */
function simplePath(boxes: Box[], edges: InternalEdge[]): string[] | null {
  if (edges.length !== boxes.length - 1) return null;
  const out = new Map<string, string>();
  const inDeg = new Map<string, number>();
  for (const e of edges) {
    if (out.has(e.from)) return null;
    out.set(e.from, e.to);
    inDeg.set(e.to, (inDeg.get(e.to) ?? 0) + 1);
  }
  if ([...inDeg.values()].some(v => v > 1)) return null;
  const start = boxes.find(b => !inDeg.has(b.id));
  if (!start) return null;
  const order = [start.id];
  while (out.has(order[order.length - 1]) && order.length <= boxes.length) order.push(out.get(order[order.length - 1])!);
  return order.length === boxes.length ? order : null;
}

function sequence(inp: LayoutInput, order: string[], vertical: boolean, name: LayoutId): Draft {
  const d = draft(name, inp.boxes);
  const byId = new Map(inp.boxes.map(b => [b.id, b]));
  const labelW = Math.max(0, ...inp.edges.map(e => e.labelW));
  const w = Math.max(...inp.boxes.map(b => b.w));
  const h = Math.max(...inp.boxes.map(b => b.h));
  for (const b of inp.boxes) d.size.set(b.id, { w: vertical ? w : b.w, h: vertical ? b.h : h });
  if (vertical) {
    const gapY = Math.max(inp.gap * 0.8, labelW ? 56 : 0);
    const perCol = order.length > 7 ? Math.ceil(order.length / Math.ceil(order.length / 6)) : order.length;
    let col = 0;
    let y = 0;
    order.forEach((id, i) => {
      if (i && i % perCol === 0) {
        col++;
        y = 0;
      }
      d.pos.set(id, { x: col * (w + inp.gap * 1.6), y });
      y += byId.get(id)!.h + gapY;
    });
    return d;
  }
  const gapX = Math.max(inp.gap, labelW + 50);
  const perRow = Math.max(2, Math.min(order.length, Math.floor((inp.maxWidth + gapX) / (w + gapX))));
  order.forEach((id, i) => {
    const row = Math.floor(i / perRow);
    const k = i % perRow;
    // Snake: odd rows run backwards so each arrow stays short.
    const col = row % 2 ? perRow - 1 - k : k;
    const b = byId.get(id)!;
    d.pos.set(id, { x: col * (w + gapX) + (w - b.w) / 2, y: row * (h + inp.gap * 1.3) });
  });
  return d;
}

/** Longest-path layering with barycentre ordering. Back edges (loops) are ignored for layering. */
function layered(inp: LayoutInput, vertical: boolean, name: LayoutId): Draft {
  const d = draft(name, inp.boxes);
  const ids = inp.boxes.map(b => b.id);
  const byId = new Map(inp.boxes.map(b => [b.id, b]));
  const outs = new Map<string, string[]>(ids.map(id => [id, []]));
  for (const e of inp.edges) outs.get(e.from)?.push(e.to);

  // Find back edges with a DFS so cycles don't break the layering.
  const state = new Map<string, 1 | 2>();
  const back = new Set<string>();
  const visit = (id: string) => {
    state.set(id, 1);
    for (const next of outs.get(id)!) {
      if (state.get(next) === 1) back.add(`${id}>${next}`);
      else if (!state.has(next)) visit(next);
    }
    state.set(id, 2);
  };
  const hasIncoming = new Set(inp.edges.map(e => e.to));
  for (const id of ids.filter(i => !hasIncoming.has(i))) if (!state.has(id)) visit(id);
  for (const id of ids) if (!state.has(id)) visit(id);
  const dag = inp.edges.filter(e => !back.has(`${e.from}>${e.to}`));

  const layer = new Map<string, number>(ids.map(id => [id, 0]));
  for (let pass = 0; pass < ids.length; pass++) {
    let changed = false;
    for (const e of dag) {
      if (layer.get(e.to)! < layer.get(e.from)! + 1) {
        layer.set(e.to, layer.get(e.from)! + 1);
        changed = true;
      }
    }
    if (!changed) break;
  }
  // Pull sources forward next to their first target (shorter arrows).
  for (const id of ids) {
    if (hasIncoming.has(id)) continue;
    const targets = dag.filter(e => e.from === id).map(e => layer.get(e.to)!);
    if (targets.length) layer.set(id, Math.max(0, Math.min(...targets) - 1));
  }

  const layers: string[][] = [];
  for (const id of ids) (layers[layer.get(id)!] ??= []).push(id);
  const columns = layers.filter(Boolean);
  const index = new Map<string, number>();
  const reindex = () => columns.forEach(col => col.forEach((id, i) => index.set(id, i)));
  reindex();
  const neighbours = (id: string, up: boolean) =>
    dag.filter(e => (up ? e.to === id : e.from === id)).map(e => (up ? e.from : e.to));
  for (let iter = 0; iter < 4; iter++) {
    const down = iter % 2 === 0;
    const seq = down ? columns : [...columns].reverse();
    for (const col of seq) {
      const bary = (id: string) => {
        const ns = neighbours(id, down);
        return ns.length ? ns.reduce((s, n) => s + index.get(n)!, 0) / ns.length : index.get(id)!;
      };
      col.sort((a, b) => bary(a) - bary(b));
      col.forEach((id, i) => index.set(id, i));
    }
  }

  const labelW = Math.max(0, ...inp.edges.map(e => e.labelW));
  const mainGap = vertical ? inp.gap * 1.1 + (labelW ? 30 : 0) : Math.min(360, Math.max(inp.gap * 1.6, labelW + 70));
  const crossGap = inp.gap * 0.7;
  const mainSize = (id: string) => (vertical ? byId.get(id)!.h : byId.get(id)!.w);
  const crossSize = (id: string) => (vertical ? byId.get(id)!.w : byId.get(id)!.h);
  let main = 0;
  for (const col of columns) {
    const depth = Math.max(...col.map(mainSize));
    const total = col.reduce((s, id) => s + crossSize(id), 0) + crossGap * (col.length - 1);
    let cross = -total / 2;
    for (const id of col) {
      const m = main + (depth - mainSize(id)) / 2;
      d.pos.set(id, vertical ? { x: cross, y: m } : { x: m, y: cross });
      cross += crossSize(id) + crossGap;
    }
    main += depth + mainGap;
  }
  return d;
}

function flow(inp: LayoutInput): Draft {
  const auto = !inp.edges.length;
  const order = auto ? inp.boxes.map(b => b.id) : simplePath(inp.boxes, inp.edges);
  let d: Draft;
  if (order) {
    d = sequence(inp, order, inp.direction === 'vertical', 'flow');
    if (auto) for (let i = 1; i < order.length; i++) d.links.push({ from: order[i - 1], to: order[i], arrow: true });
  } else {
    d = bestOf(inp, 'flow');
  }
  return d;
}

/** Layered graph in the requested direction, or whichever fits the width better. */
function bestOf(inp: LayoutInput, name: LayoutId): Draft {
  if (inp.direction) return layered(inp, inp.direction === 'vertical', name);
  const h = layered(inp, false, name);
  if (extent(h).width <= inp.maxWidth) return h;
  const v = layered(inp, true, name);
  return extent(v).width < extent(h).width ? v : h;
}

/* ------------------------------------------------------------------ */
/* Tree: top-down, long leaf lists stacked                             */
/* ------------------------------------------------------------------ */

function tree(inp: LayoutInput, stacked = false): Draft {
  const d = draft('tree', inp.boxes);
  const { roots, children } = treeOf(inp.boxes, inp.parents, inp.edges, inp.hubId);
  const byId = new Map(inp.boxes.map(b => [b.id, b]));
  const gapX = inp.gap * 0.6;
  const gapY = inp.gap * 1.1;
  const indent = Math.max(40, inp.gap * 0.8);
  const stackGap = inp.gap * 0.35;

  // Equal heights per depth keep rows aligned.
  const depthOf = new Map<string, number>();
  const setDepth = (id: string, dep: number) => {
    depthOf.set(id, dep);
    children.get(id)!.forEach(c => setDepth(c, dep + 1));
  };
  roots.forEach(r => setDepth(r, 0));
  const isStack = (id: string) => stacked && children.get(id)!.length >= 2 && children.get(id)!.every(c => !children.get(c)!.length);
  const rowH = new Map<number, number>();
  for (const b of inp.boxes) {
    const p = [...children.entries()].find(([, cs]) => cs.includes(b.id))?.[0];
    if (p && isStack(p)) continue;
    const dep = depthOf.get(b.id) ?? 0;
    rowH.set(dep, Math.max(rowH.get(dep) ?? 0, b.h));
  }
  for (const b of inp.boxes) {
    const p = [...children.entries()].find(([, cs]) => cs.includes(b.id))?.[0];
    if (!(p && isStack(p))) d.size.set(b.id, { w: b.w, h: rowH.get(depthOf.get(b.id) ?? 0) ?? b.h });
  }
  const H = (id: string) => d.size.get(id)!.h;

  const width = new Map<string, number>();
  const measure = (id: string): number => {
    const b = byId.get(id)!;
    const cs = children.get(id)!;
    let w = b.w;
    if (cs.length && isStack(id)) w = Math.max(b.w, indent + Math.max(...cs.map(c => byId.get(c)!.w)));
    else if (cs.length) w = Math.max(b.w, cs.reduce((s, c) => s + measure(c), 0) + gapX * (cs.length - 1));
    width.set(id, w);
    return w;
  };
  const place = (id: string, left: number, top: number) => {
    const b = byId.get(id)!;
    const cs = children.get(id)!;
    const w = width.get(id)!;
    if (isStack(id)) {
      const x = left + (w - Math.max(b.w, indent + Math.max(...cs.map(c => byId.get(c)!.w)))) / 2;
      d.pos.set(id, { x, y: top });
      let y = top + H(id) + stackGap * 2;
      for (const c of cs) {
        const cb = byId.get(c)!;
        d.pos.set(c, { x: x + indent, y });
        d.links.push({
          from: id,
          to: c,
          fromPt: { x: x + Math.min(b.w * 0.25, indent * 0.55), y: top + H(id) + 4 },
          toPt: { x: x + indent - 6, y: y + cb.h / 2 },
          arrow: true,
        });
        y += cb.h + stackGap;
      }
      return;
    }
    d.pos.set(id, { x: left + (w - b.w) / 2, y: top });
    if (!cs.length) return;
    const total = cs.reduce((s, c) => s + width.get(c)!, 0) + gapX * (cs.length - 1);
    let x = left + (w - total) / 2;
    for (const c of cs) {
      place(c, x, top + H(id) + gapY);
      d.links.push({ from: id, to: c, arrow: true });
      x += width.get(c)! + gapX;
    }
  };
  let left = 0;
  for (const r of roots) {
    measure(r);
    place(r, left, 0);
    left += width.get(r)! + inp.gap;
  }
  if (!stacked && extent(d).width > inp.maxWidth && inp.boxes.length > 4) {
    const alt = tree(inp, true);
    if (extent(alt).width < extent(d).width) return alt;
  }
  return d;
}

/* ------------------------------------------------------------------ */
/* Mind map: hub in the middle, branches to both sides                 */
/* ------------------------------------------------------------------ */

function mindmap(inp: LayoutInput): Draft {
  const d = draft('mindmap', inp.boxes);
  const hub = hubOf(inp.boxes, inp.parents, inp.hubId);
  const { children } = treeOf(inp.boxes, inp.parents, inp.edges, hub);
  const byId = new Map(inp.boxes.map(b => [b.id, b]));
  const gapY = inp.gap * 0.45;
  const gapX = inp.gap * 1.3;

  const subH = new Map<string, number>();
  const measure = (id: string): number => {
    const cs = children.get(id)!;
    const block = cs.reduce((s, c) => s + measure(c), 0) + gapY * Math.max(0, cs.length - 1);
    const h = Math.max(byId.get(id)!.h, block);
    subH.set(id, h);
    return h;
  };
  const first = children.get(hub)!;
  first.forEach(measure);
  // Balance the two sides by height, filling the right side first.
  const sides: [string[], string[]] = [[], []];
  const load = [0, 0];
  for (const c of first) {
    const s = load[0] <= load[1] ? 0 : 1;
    sides[s].push(c);
    load[s] += subH.get(c)! + gapY * 1.5;
  }
  const hb = byId.get(hub)!;
  d.pos.set(hub, { x: -hb.w / 2, y: -hb.h / 2 });

  sides.forEach((list, si) => {
    const sign = si === 0 ? 1 : -1;
    // Column widths per depth on this side.
    const colW: number[] = [];
    const walk = (id: string, dep: number) => {
      colW[dep] = Math.max(colW[dep] ?? 0, byId.get(id)!.w);
      children.get(id)!.forEach(c => walk(c, dep + 1));
    };
    list.forEach(c => walk(c, 0));
    const colStart: number[] = [];
    let acc = hb.w / 2 + gapX;
    colW.forEach((w, i) => {
      colStart[i] = acc;
      acc += w + gapX * 0.8;
    });
    const place = (id: string, dep: number, top: number) => {
      const b = byId.get(id)!;
      const h = subH.get(id)!;
      const y = top + (h - b.h) / 2;
      const x = sign > 0 ? colStart[dep] : -colStart[dep] - b.w;
      d.pos.set(id, { x, y });
      const cs = children.get(id)!;
      const block = cs.reduce((s, c) => s + subH.get(c)!, 0) + gapY * Math.max(0, cs.length - 1);
      let cy = top + (h - block) / 2;
      for (const c of cs) {
        place(c, dep + 1, cy);
        const cb = byId.get(c)!;
        const cp = d.pos.get(c)!;
        d.links.push({
          from: id,
          to: c,
          fromPt: { x: sign > 0 ? x + b.w + 6 : x - 6, y: y + b.h / 2 },
          toPt: { x: sign > 0 ? cp.x - 6 : cp.x + cb.w + 6, y: cp.y + cb.h / 2 },
          arrow: false,
        });
        cy += subH.get(c)! + gapY;
      }
    };
    const total = list.reduce((s, c) => s + subH.get(c)!, 0) + gapY * 1.5 * Math.max(0, list.length - 1);
    let top = -total / 2;
    for (const c of list) {
      place(c, 0, top);
      const cb = byId.get(c)!;
      const cp = d.pos.get(c)!;
      d.links.push({
        from: hub,
        to: c,
        fromPt: { x: sign > 0 ? hb.w / 2 + 6 : -hb.w / 2 - 6, y: 0 },
        toPt: { x: sign > 0 ? cp.x - 6 : cp.x + cb.w + 6, y: cp.y + cb.h / 2 },
        arrow: false,
      });
      top += subH.get(c)! + gapY * 1.5;
    }
  });
  return d;
}

/* ------------------------------------------------------------------ */
/* Radial and cycle: nodes on an ellipse                               */
/* ------------------------------------------------------------------ */

/** Place `ids` on an ellipse around the origin, growing it until nothing overlaps. */
function ring(d: Draft, ids: string[], start: number, minR: number, gap: number, keepClear: string[]) {
  const sizes = ids.map(id => d.size.get(id)!);
  const maxD = Math.max(...sizes.map(diag));
  let r = Math.max(minR, (ids.length * (maxD * 0.75 + gap)) / (2 * Math.PI));
  for (let iter = 0; iter < 40; iter++) {
    ids.forEach((id, i) => {
      const a = start + (i * 2 * Math.PI) / ids.length;
      const s = d.size.get(id)!;
      d.pos.set(id, { x: Math.cos(a) * r * 1.35 - s.w / 2, y: Math.sin(a) * r * 0.85 - s.h / 2 });
    });
    if (!overlaps(d, [...keepClear, ...ids], gap * 0.5)) break;
    r *= 1.1;
  }
  return r;
}

function radial(inp: LayoutInput): Draft {
  const d = draft('radial', inp.boxes);
  const hub = hubOf(inp.boxes, inp.parents, inp.hubId);
  const { children, parent } = treeOf(inp.boxes, inp.parents, inp.edges, hub);
  const hs = d.size.get(hub)!;
  d.pos.set(hub, { x: -hs.w / 2, y: -hs.h / 2 });
  const first = children.get(hub)!;
  if (!first.length) return d;
  const start = first.length === 2 ? 0 : -Math.PI / 2;
  const r = ring(d, first, start, diag(hs) / 2 + inp.gap, inp.gap, [hub]);
  first.forEach(c => d.links.push({ from: hub, to: c, arrow: true }));

  // Grandchildren (and deeper) fan out beyond their branch.
  const rest = inp.boxes.map(b => b.id).filter(id => id !== hub && !first.includes(id));
  if (rest.length) {
    const branchOf = (id: string): string => (first.includes(id) ? id : branchOf(parent.get(id)!));
    let r2 = r + Math.max(...rest.map(id => diag(d.size.get(id)!))) * 0.7 + inp.gap;
    for (let iter = 0; iter < 40; iter++) {
      for (const [bi, b] of first.entries()) {
        const kids = rest.filter(id => branchOf(id) === b);
        const base = start + (bi * 2 * Math.PI) / first.length;
        const spread = Math.min((2 * Math.PI) / first.length, 0.5 * kids.length) * 0.8;
        kids.forEach((id, k) => {
          const a = kids.length === 1 ? base : base - spread / 2 + (k * spread) / (kids.length - 1);
          const s = d.size.get(id)!;
          d.pos.set(id, { x: Math.cos(a) * r2 * 1.35 - s.w / 2, y: Math.sin(a) * r2 * 0.85 - s.h / 2 });
        });
      }
      if (!overlaps(d, inp.boxes.map(b => b.id), inp.gap * 0.4)) break;
      r2 *= 1.08;
    }
    for (const id of rest) d.links.push({ from: parent.get(id)!, to: id, arrow: true });
  }
  return d;
}

function cycle(inp: LayoutInput): Draft {
  const d = draft('cycle', inp.boxes);
  const hub = inp.hubId;
  const ids = inp.boxes.map(b => b.id).filter(id => id !== hub);
  const clear: string[] = [];
  let minR = Math.max(...ids.map(id => diag(d.size.get(id)!))) * 0.6;
  if (hub) {
    const hs = d.size.get(hub)!;
    d.pos.set(hub, { x: -hs.w / 2, y: -hs.h / 2 });
    clear.push(hub);
    minR = Math.max(minR, diag(hs) / 2 + inp.gap * 1.5);
  }
  ring(d, ids, -Math.PI / 2, minR, inp.gap * 1.2, clear);
  if (!inp.edges.length) {
    ids.forEach((id, i) => d.links.push({ from: id, to: ids[(i + 1) % ids.length], arrow: true }));
  }
  return d;
}

/* ------------------------------------------------------------------ */
/* Timeline: an axis with events alternating on both sides             */
/* ------------------------------------------------------------------ */

function timeline(inp: LayoutInput): Draft {
  const width = (inp.boxes.length - 1) * ((Math.max(...inp.boxes.map(b => b.w)) + inp.gap) / 2) + Math.max(...inp.boxes.map(b => b.w));
  const vertical = inp.direction ? inp.direction === 'vertical' : width > inp.maxWidth * 1.15;
  const d = draft('timeline', inp.boxes);
  const tick = inp.gap * 0.7;
  const dot = Math.max(6, inp.gap * 0.12);
  const n = inp.boxes.length;
  if (!vertical) {
    const w = Math.max(...inp.boxes.map(b => b.w));
    const step = (w + inp.gap) / 2;
    inp.boxes.forEach((b, i) => {
      const cx = i * step + w / 2;
      const above = i % 2 === 0;
      d.size.set(b.id, { w, h: b.h });
      d.pos.set(b.id, { x: cx - w / 2, y: above ? -(tick + b.h) : tick });
      d.decos.push({ type: 'dot', c: { x: cx, y: 0 }, r: dot });
      d.decos.push({ type: 'line', a: { x: cx, y: above ? -dot - 2 : dot + 2 }, b: { x: cx, y: above ? -tick : tick } });
    });
    d.decos.unshift({ type: 'line', a: { x: -inp.gap * 0.4, y: 0 }, b: { x: (n - 1) * step + w + inp.gap * 0.4, y: 0 }, arrow: true });
    return d;
  }
  const h = Math.max(...inp.boxes.map(b => b.h));
  const step = (h + inp.gap * 0.6) / 2 + 4;
  inp.boxes.forEach((b, i) => {
    const cy = i * step + h / 2;
    const right = i % 2 === 0;
    d.pos.set(b.id, { x: right ? tick : -(tick + b.w), y: cy - b.h / 2 });
    d.decos.push({ type: 'dot', c: { x: 0, y: cy }, r: dot });
    d.decos.push({ type: 'line', a: { x: right ? dot + 2 : -dot - 2, y: cy }, b: { x: right ? tick : -tick, y: cy } });
  });
  d.decos.unshift({ type: 'line', a: { x: 0, y: -inp.gap * 0.4 }, b: { x: 0, y: (n - 1) * step + h + inp.gap * 0.4 }, arrow: true });
  return d;
}

/* ------------------------------------------------------------------ */
/* Compare: one column per option                                      */
/* ------------------------------------------------------------------ */

function compare(inp: LayoutInput): Draft {
  const headers = inp.boxes.filter(b => !inp.parents.has(b.id));
  const byId = new Map(inp.boxes.map(b => [b.id, b]));
  const items = (id: string): string[] =>
    inp.boxes.filter(b => inp.parents.get(b.id) === id).flatMap(b => [b.id, ...items(b.id)]);
  const cols = headers.map(h => ({ head: h.id, items: items(h.id) }));
  if (cols.length < 2 || cols.every(c => !c.items.length)) return cards(inp, 'compare');
  const d = draft('compare', inp.boxes);
  const gapX = inp.gap * 1.1;
  const gapY = inp.gap * 0.35;
  const headH = Math.max(...cols.map(c => byId.get(c.head)!.h));
  const rows = Math.max(...cols.map(c => c.items.length));
  const rowH = Array.from({ length: rows }, (_, i) => Math.max(0, ...cols.map(c => (c.items[i] ? byId.get(c.items[i])!.h : 0))));
  let x = 0;
  for (const c of cols) {
    const w = Math.max(...[c.head, ...c.items].map(id => byId.get(id)!.w));
    d.pos.set(c.head, { x, y: 0 });
    d.size.set(c.head, { w, h: headH });
    let y = headH + gapY * 1.8;
    c.items.forEach((id, i) => {
      d.pos.set(id, { x, y });
      d.size.set(id, { w, h: rowH[i] });
      y += rowH[i] + gapY;
    });
    x += w + gapX;
  }
  return d;
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

function extent(d: Draft) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [id, p] of d.pos) {
    const s = d.size.get(id)!;
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x + s.w);
    maxY = Math.max(maxY, p.y + s.h);
  }
  for (const k of d.decos) {
    const pts = k.type === 'line' ? [k.a, k.b] : [{ x: k.c.x - k.r, y: k.c.y - k.r }, { x: k.c.x + k.r, y: k.c.y + k.r }];
    for (const p of pts) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
  }
  return { minX, minY, width: maxX - minX, height: maxY - minY };
}

/** Mirror for right-to-left reading, then move the block to (0, 0). */
function finish(d: Draft, rtl: boolean): LayoutResult {
  const flip = (p: Pt | undefined) => (p ? { x: -p.x, y: p.y } : p);
  if (rtl) {
    for (const [id, p] of d.pos) d.pos.set(id, { x: -p.x - d.size.get(id)!.w, y: p.y });
    d.links = d.links.map(l => ({ ...l, fromPt: flip(l.fromPt), toPt: flip(l.toPt) }));
    d.decos = d.decos.map(k => (k.type === 'line' ? { ...k, a: flip(k.a)!, b: flip(k.b)! } : { ...k, c: flip(k.c)! }));
  }
  const { minX, minY, width, height } = extent(d);
  const move = (p: Pt | undefined) => (p ? { x: p.x - minX, y: p.y - minY } : p);
  for (const [id, p] of d.pos) d.pos.set(id, move(p)!);
  d.links = d.links.map(l => ({ ...l, fromPt: move(l.fromPt), toPt: move(l.toPt) }));
  d.decos = d.decos.map(k => (k.type === 'line' ? { ...k, a: move(k.a)!, b: move(k.b)! } : { ...k, c: move(k.c)! }));
  return { ...d, width, height };
}

export function layoutSection(inp: LayoutInput): LayoutResult {
  if (!inp.boxes.length) return finish(draft(inp.layout, []), false);
  if (inp.boxes.length === 1) {
    const d = draft(inp.layout, inp.boxes);
    d.pos.set(inp.boxes[0].id, { x: 0, y: 0 });
    return finish(d, false);
  }
  let d: Draft;
  switch (inp.layout) {
    case 'flow':
      d = flow(inp);
      break;
    case 'network':
      d = bestOf(inp, 'network');
      break;
    case 'tree':
      d = tree(inp);
      break;
    case 'mindmap':
      d = inp.boxes.length < 3 ? tree(inp) : mindmap(inp);
      break;
    case 'radial':
      d = inp.boxes.length < 3 ? tree(inp) : radial(inp);
      break;
    case 'cycle':
      d = inp.boxes.length < 3 ? flow(inp) : cycle(inp);
      break;
    case 'timeline':
      d = timeline(inp);
      break;
    case 'compare':
      d = compare(inp);
      break;
    default:
      d = cards(inp);
  }
  return finish(d, inp.rtl);
}

/** Exposed for tests. */
export const __test = { overlaps, extent };
