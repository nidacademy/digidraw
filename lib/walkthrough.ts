/**
 * Walkthrough: turns a finished diagram into numbered frames that Present plays
 * one step at a time. Frame 1 is the whole diagram; each next frame lights up
 * the next step in the accent colour, keeps the earlier steps as they are and
 * fades the later ones, so the layout never jumps between slides.
 *
 * Works on any diagram: AI output, library templates or shapes drawn by hand.
 * The steps are the boxes, in arrow order (a box comes after the boxes that
 * point at it; boxes at the same depth share a step), or in reading order when
 * the diagram has no arrows. Titles, legends and backgrounds stay visible on
 * every frame.
 */
import { convertToExcalidrawElements, getCommonBounds } from '@excalidraw/excalidraw';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';
import { cloneWithNewIds } from '@/lib/libraryInsert';

type El = ExcalidrawElement;
type Box = { x1: number; y1: number; x2: number; y2: number };

const SHAPES = new Set(['rectangle', 'ellipse', 'diamond']);
/** Most slides a walkthrough makes (overview included). */
const MAX_STEPS = 9;
/** How far a loose label may sit from its box and still belong to it. */
const LABEL_REACH = 28;

export class WalkthroughError extends Error {}

const boxOf = (els: readonly El[]): Box => {
  const [x1, y1, x2, y2] = getCommonBounds(els);
  return { x1, y1, x2, y2 };
};

const cx = (b: Box) => (b.x1 + b.x2) / 2;
const cy = (b: Box) => (b.y1 + b.y2) / 2;

/** Gap between two boxes (0 when they overlap). */
const distance = (a: Box, b: Box) =>
  Math.hypot(Math.max(0, a.x1 - b.x2, b.x1 - a.x2), Math.max(0, a.y1 - b.y2, b.y1 - a.y2));

/**
 * The diagram behind a selection: the selected elements, the labels of selected
 * shapes and everything inside selected frames (frames themselves are dropped).
 */
export function collectDiagram(scene: readonly El[], selectedIds: Iterable<string>): { elements: El[]; title: string } {
  const ids = new Set(selectedIds);
  const frames = scene.filter(e => ids.has(e.id) && (e.type === 'frame' || e.type === 'magicframe'));
  const frameIds = new Set(frames.map(f => f.id));
  const picked = scene.filter(
    e =>
      !e.isDeleted &&
      e.type !== 'frame' &&
      e.type !== 'magicframe' &&
      (ids.has(e.id) ||
        (e.frameId && frameIds.has(e.frameId)) ||
        (e.type === 'text' && e.containerId && ids.has(e.containerId))),
  );
  // A numbered slide's name without its number ("3 · Checkout" → "Checkout").
  const name = frames.length === 1 && 'name' in frames[0] ? String(frames[0].name ?? '').replace(/^\s*\d+\s*[·.\-–—:)]?\s*/, '') : '';
  return { elements: picked, title: name };
}

/** Builds the walkthrough frames for a diagram. Throws WalkthroughError when there is nothing to step through. */
export function makeWalkthrough(source: readonly El[], o: { title?: string; rtl?: boolean } = {}): El[] {
  const els = source.filter(e => !e.isDeleted && e.type !== 'frame' && e.type !== 'magicframe');
  if (!els.length) throw new WalkthroughError('Select a diagram first.');
  const byId = new Map(els.map(e => [e.id, e]));
  const all = boxOf(els);
  const area = (all.x2 - all.x1) * (all.y2 - all.y1) || 1;

  /* ---- units: a shape with its label, or a group, moves and lights up together ---- */
  const parent = new Map<string, string>();
  const find = (id: string): string => {
    const p = parent.get(id) ?? id;
    if (p === id) return id;
    const root = find(p);
    parent.set(id, root);
    return root;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  const groupHead = new Map<string, string>();
  for (const e of els) {
    if (e.type === 'arrow') continue;
    if (e.type === 'text' && e.containerId && byId.get(e.containerId)?.type !== 'arrow' && byId.has(e.containerId)) union(e.id, e.containerId);
    const outer = e.groupIds[e.groupIds.length - 1];
    if (outer) {
      if (groupHead.has(outer)) union(e.id, groupHead.get(outer)!);
      else groupHead.set(outer, e.id);
    }
  }
  const units = new Map<string, El[]>();
  for (const e of els) {
    if (e.type === 'arrow' || (e.type === 'text' && e.containerId && byId.get(e.containerId)?.type === 'arrow')) continue;
    const r = find(e.id);
    if (!units.has(r)) units.set(r, []);
    units.get(r)!.push(e);
  }

  /* ---- which units are steps ---- */
  const bound = els.filter(
    e => e.type === 'arrow' && 'startBinding' in e && e.startBinding && e.endBinding && byId.has(e.startBinding.elementId) && byId.has(e.endBinding.elementId),
  ) as (El & { startBinding: { elementId: string }; endBinding: { elementId: string } })[];
  const endpoints = new Set(bound.flatMap(a => [find(a.startBinding.elementId), find(a.endBinding.elementId)]));
  const hasArrows = endpoints.size >= 2;
  const isStep = (root: string, members: El[]) => {
    const shape = members.find(m => SHAPES.has(m.type) && m.width * m.height < area * 0.3);
    if (!shape) return false;
    if (hasArrows) return endpoints.has(root);
    // No arrows: every box, except the legend strip along the bottom.
    return boxOf(members).y1 < all.y1 + (all.y2 - all.y1) * 0.88;
  };
  const steps = new Map<string, El[]>();
  for (const [root, members] of units) if (isStep(root, members)) steps.set(root, members);
  if (steps.size < 2) throw new WalkthroughError('Select a diagram with at least two boxes to step through.');

  // A loose label right beside a box (a dot's name, a row's text) lights up with it.
  const stepBoxes = [...steps.entries()].map(([r, m]) => [r, boxOf(m)] as const);
  for (const [root, members] of units) {
    if (steps.has(root) || !members.every(m => m.type === 'text')) continue;
    const b = boxOf(members);
    let best: string | null = null;
    let bestD = LABEL_REACH;
    for (const [r, sb] of stepBoxes) {
      const d = distance(b, sb);
      if (d < bestD || (d === 0 && cx(b) >= sb.x1 && cx(b) <= sb.x2 && cy(b) >= sb.y1 && cy(b) <= sb.y2)) {
        best = r;
        bestD = d;
      }
    }
    if (best) steps.get(best)!.push(...members);
  }

  /* ---- order ---- */
  const roots = [...steps.keys()];
  const centre = new Map(roots.map(r => [r, boxOf(steps.get(r)!)] as const));
  const rowH = Math.max(40, median(roots.map(r => centre.get(r)!.y2 - centre.get(r)!.y1)) * 0.6);
  const reading = (a: string, b: string) => {
    const A = centre.get(a)!;
    const B = centre.get(b)!;
    if (Math.abs(cy(A) - cy(B)) > rowH) return cy(A) - cy(B);
    return o.rtl ? cx(B) - cx(A) : cx(A) - cx(B);
  };
  let layers: string[][];
  if (hasArrows) {
    const preds = new Map(roots.map(r => [r, new Set<string>()]));
    for (const a of bound) {
      const s = find(a.startBinding.elementId);
      const t = find(a.endBinding.elementId);
      if (s !== t && preds.has(t) && steps.has(s)) preds.get(t)!.add(s);
    }
    // Longest-path depth; a cycle is broken at its first box in reading order.
    const depth = new Map<string, number>();
    const left = new Set(roots);
    while (left.size) {
      const ready = [...left].filter(r => [...preds.get(r)!].every(p => depth.has(p)));
      const next = ready.length ? ready : [[...left].sort(reading)[0]];
      for (const r of next) {
        const known = [...preds.get(r)!].filter(p => depth.has(p)).map(p => depth.get(p)!);
        depth.set(r, known.length ? Math.max(...known) + 1 : 0);
        left.delete(r);
      }
    }
    const max = Math.max(...depth.values());
    layers = Array.from({ length: max + 1 }, (_, d) => roots.filter(r => depth.get(r) === d).sort(reading)).filter(l => l.length);
  } else {
    layers = [...roots].sort(reading).map(r => [r]);
  }
  // Too many steps for a talk: merge neighbours.
  if (layers.length > MAX_STEPS - 1) {
    const per = Math.ceil(layers.length / (MAX_STEPS - 1));
    const merged: string[][] = [];
    for (let i = 0; i < layers.length; i += per) merged.push(layers.slice(i, i + per).flat());
    layers = merged;
  }
  const stepOfRoot = new Map<string, number>();
  layers.forEach((l, i) => l.forEach(r => stepOfRoot.set(r, i)));
  const stepOfEl = new Map<string, number>();
  for (const [r, members] of steps) members.forEach(m => stepOfEl.set(m.id, stepOfRoot.get(r)!));
  // Arrows (and their labels) belong to the later of their two ends.
  const stepFor = (e: El): number | undefined => {
    if (e.type === 'arrow') {
      if (!('startBinding' in e) || !e.startBinding || !e.endBinding) return undefined;
      const a = stepOfEl.get(e.startBinding.elementId);
      const b = stepOfEl.get(e.endBinding.elementId);
      return a === undefined || b === undefined ? undefined : Math.max(a, b);
    }
    if (e.type === 'text' && e.containerId && byId.get(e.containerId)?.type === 'arrow') return stepFor(byId.get(e.containerId)!);
    return stepOfEl.get(e.id);
  };

  /* ---- look ---- */
  const editorial = els.some(e => e.strokeColor === '#bf4520' || e.strokeColor === '#2d3142');
  const accent = editorial ? '#bf4520' : '#e8590c';
  const tint = editorial ? '#f6e6e0' : '#fff4e6';
  const texts = els.filter(e => e.type === 'text') as (El & { fontFamily: number; text: string })[];
  const font = mode(texts.map(t => t.fontFamily)) ?? 5;
  const W = all.x2 - all.x1;
  const H = all.y2 - all.y1;
  const capSize = Math.round(Math.min(40, Math.max(18, H / 30)));
  const pad = Math.round(Math.max(60, Math.min(W, H) * 0.08));
  const capH = Math.round(capSize * 2.4);
  const frameW = W + pad * 2;
  const frameH = H + pad * 2 + capH;
  // Gaps wide enough that the neighbours stay off screen while a slide is shown:
  // at 100% on a large screen (about 2000 × 1200 px visible), and when a slide too
  // big for the screen is fitted (Present fits it to 96% of the screen; a 21:9
  // screen shows about 2.4 × the slide's height across, 16:9 about 0.6 × its width down).
  const gapX = Math.round(Math.max(200, frameW * 0.4, 1000 - frameW / 2, frameH * 1.25 - frameW / 2) + 80);
  const gapY = Math.round(Math.max(200, frameH * 0.4, 600 - frameH / 2, frameW * 0.6 - frameH / 2) + 80);
  const deck = Math.random().toString(36).slice(2, 10);
  const total = layers.length + 1;
  const perRow = 3;

  const nameOf = (layer: string[]) => {
    // Each box's name: its largest text (not the tag or the detail line).
    const labels = layer
      .map(r => (steps.get(r)!.filter(m => m.type === 'text') as (El & { text: string; fontSize: number })[]).sort((a, b) => b.fontSize - a.fontSize)[0])
      .filter(Boolean)
      .map(t => clean(t.text))
      .filter(Boolean);
    const names = [...new Set(labels)].slice(0, layer.length > 1 ? 3 : 1);
    const s = names.join(', ');
    return s.length > 32 ? `${s.slice(0, 30).trimEnd()}…` : s || 'Step';
  };

  const out: El[] = [];
  for (let f = 0; f < total; f++) {
    const current = f - 1;
    const styled = els.map(e => {
      const s = stepFor(e);
      if (f === 0 || s === undefined || s < current) return e;
      if (s > current) return { ...e, opacity: Math.max(6, Math.round(e.opacity * 0.15)) } as El;
      // The step being explained.
      if (SHAPES.has(e.type)) return { ...e, strokeColor: accent, backgroundColor: tint, strokeWidth: Math.max(2, e.strokeWidth) } as El;
      if (e.type === 'arrow' || e.type === 'line') return { ...e, strokeColor: accent, strokeWidth: Math.max(2, e.strokeWidth) } as El;
      return e;
    });
    const col = f % perRow;
    const row = Math.floor(f / perRow);
    const fx = 100 + (o.rtl ? perRow - 1 - col : col) * (frameW + gapX);
    const fy = 100 + row * (frameH + gapY);
    const copies = cloneWithNewIds(styled, fx + pad - all.x1, fy + pad + capH - all.y1);
    const caption = o.rtl
      ? f === 0
        ? `نظرة عامة · ${layers.length} خطوات`
        : `الخطوة ${f} من ${layers.length}`
      : f === 0
        ? `OVERVIEW · ${layers.length} STEPS`
        : `STEP ${f} OF ${layers.length}`;
    const name = f === 0 ? o.title || (o.rtl ? 'الصورة كاملة' : 'Overview') : nameOf(layers[current]);
    const [cap, frame] = convertToExcalidrawElements([
      {
        type: 'text',
        x: o.rtl ? fx + frameW - pad : fx + pad,
        y: fy + pad * 0.6,
        text: `${caption}  ·  ${name}`,
        fontSize: capSize,
        fontFamily: font,
        strokeColor: accent,
        textAlign: o.rtl ? 'right' : 'left',
      },
      { type: 'frame', x: fx, y: fy, width: frameW, height: frameH, name: `${f + 1} · ${f === 0 ? (o.rtl ? 'نظرة عامة' : 'Overview') : name}`, children: [] },
    ] as ExcalidrawElementSkeleton[]) as El[];
    for (const c of [...copies, cap]) out.push({ ...c, frameId: frame.id } as El);
    out.push({ ...frame, customData: { ...(frame.customData ?? {}), skairoDeck: deck } } as El);
  }
  return out;
}

function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
}

function mode<T>(xs: T[]): T | undefined {
  const n = new Map<T, number>();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** First line of a label, without a leading emoji. */
function clean(text: string) {
  return text
    .split('\n')[0]
    .replace(/^[\p{Extended_Pictographic}️‍\s]+/u, '')
    .trim();
}
