import { convertToExcalidrawElements, FONT_FAMILY, ROUNDNESS } from '@excalidraw/excalidraw';
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { LibraryItem } from '@excalidraw/excalidraw/types';
import type { DiagramSpec, DiagramNode, NodeKind } from '@/lib/diagramSpec';
import { NODE_KINDS } from '@/lib/diagramSpec';

/**
 * Visual language for ArchDraw node kinds. Colours come from Excalidraw's
 * own palette so they invert correctly in dark mode.
 */
interface KindStyle {
  label: string;
  shape: 'rectangle' | 'ellipse' | 'diamond';
  strokeColor: string;
  backgroundColor: string;
  strokeStyle?: 'solid' | 'dashed' | 'dotted';
  width: number;
  height: number;
}

export const KIND_STYLES: Record<NodeKind, KindStyle> = {
  client:   { label: 'Client / User',  shape: 'rectangle', strokeColor: '#1971c2', backgroundColor: '#a5d8ff', width: 180, height: 80 },
  service:  { label: 'Service',        shape: 'rectangle', strokeColor: '#6741d9', backgroundColor: '#d0bfff', width: 180, height: 80 },
  api:      { label: 'API Gateway',    shape: 'rectangle', strokeColor: '#2f9e44', backgroundColor: '#b2f2bb', width: 180, height: 80 },
  database: { label: 'Database',       shape: 'ellipse',   strokeColor: '#e03131', backgroundColor: '#ffc9c9', width: 180, height: 90 },
  cache:    { label: 'Cache',          shape: 'rectangle', strokeColor: '#f08c00', backgroundColor: '#ffec99', width: 160, height: 70 },
  queue:    { label: 'Queue / Events', shape: 'rectangle', strokeColor: '#0c8599', backgroundColor: '#99e9f2', width: 180, height: 70, strokeStyle: 'dashed' },
  storage:  { label: 'Object Storage', shape: 'rectangle', strokeColor: '#e8590c', backgroundColor: '#ffd8a8', width: 170, height: 80 },
  external: { label: 'External',       shape: 'ellipse',   strokeColor: '#495057', backgroundColor: '#e9ecef', width: 180, height: 90, strokeStyle: 'dashed' },
  note:     { label: 'Note',           shape: 'rectangle', strokeColor: '#f08c00', backgroundColor: '#fff3bf', width: 200, height: 100 },
  // Flowchart
  start:    { label: 'Start',          shape: 'ellipse',   strokeColor: '#2f9e44', backgroundColor: '#b2f2bb', width: 170, height: 70 },
  step:     { label: 'Step',           shape: 'rectangle', strokeColor: '#1971c2', backgroundColor: '#a5d8ff', width: 200, height: 80 },
  decision: { label: 'Decision',       shape: 'diamond',   strokeColor: '#f08c00', backgroundColor: '#ffec99', width: 230, height: 130 },
  end:      { label: 'End',            shape: 'ellipse',   strokeColor: '#e03131', backgroundColor: '#ffc9c9', width: 170, height: 70 },
  // Lesson map (drawn in the Nid look, see NID_LOOK)
  topic:    { label: 'Topic',          shape: 'rectangle', strokeColor: '#f08c00', backgroundColor: '#fff3bf', width: 300, height: 100 },
  concept:  { label: 'Concept',        shape: 'rectangle', strokeColor: '#1e1e1e', backgroundColor: '#a5d8ff', width: 220, height: 90 },
  example:  { label: 'Example',        shape: 'rectangle', strokeColor: '#1e1e1e', backgroundColor: '#b2f2bb', width: 200, height: 80 },
  tool:     { label: 'Tool',           shape: 'ellipse',   strokeColor: '#1e1e1e', backgroundColor: '#d0bfff', width: 190, height: 80 },
};

export interface DiagramRenderOptions {
  /** horizontal: layers left to right. vertical: layers top to bottom. */
  flow?: 'horizontal' | 'vertical';
  /** Mirror horizontally (Arabic reads right to left). */
  rtl?: boolean;
  /** archdraw: rounded coloured boxes. nid: Nid Academy boards (sharp boxes, ink, Nunito). */
  look?: 'archdraw' | 'nid';
}

const GAP_LAYER = 130; // between layers, along the flow
const GAP_SIBLING = 60; // between nodes of the same layer
const GAP_LAYER_VERTICAL = 90;

const randomId = () => Math.random().toString(36).slice(2, 10);

/**
 * Assign positions to nodes that don't have one, using a layered layout: left to
 * right (horizontal) or top to bottom (vertical), mirrored when `rtl` is set.
 */
export function layoutDiagram(spec: DiagramSpec, opts: DiagramRenderOptions = {}): Required<DiagramNode>[] {
  const vertical = opts.flow === 'vertical';
  const sized = spec.nodes.map(n => {
    const s = KIND_STYLES[n.kind] ?? KIND_STYLES.service;
    return { ...n, width: n.width ?? s.width, height: n.height ?? s.height };
  });

  if (sized.every(n => n.x !== undefined && n.y !== undefined)) {
    return sized as Required<DiagramNode>[];
  }

  // Longest-path layering (Kahn's algorithm; nodes caught in cycles go last).
  const ids = sized.map(n => n.id);
  const incoming = new Map(ids.map(id => [id, 0]));
  const outs = new Map<string, string[]>(ids.map(id => [id, []]));
  for (const e of spec.edges) {
    if (!incoming.has(e.from) || !incoming.has(e.to)) continue;
    outs.get(e.from)!.push(e.to);
    incoming.set(e.to, incoming.get(e.to)! + 1);
  }
  const layer = new Map<string, number>();
  const queue = ids.filter(id => incoming.get(id) === 0);
  queue.forEach(id => layer.set(id, 0));
  const remaining = new Map(incoming);
  while (queue.length) {
    const id = queue.shift()!;
    for (const next of outs.get(id)!) {
      layer.set(next, Math.max(layer.get(next) ?? 0, layer.get(id)! + 1));
      remaining.set(next, remaining.get(next)! - 1);
      if (remaining.get(next) === 0) queue.push(next);
    }
  }
  const maxLayer = Math.max(0, ...layer.values());
  for (const id of ids) if (!layer.has(id)) layer.set(id, maxLayer + 1);

  // Group into columns, order each column by the average position of its parents.
  const columns: string[][] = [];
  for (const id of ids) (columns[layer.get(id)!] ??= []).push(id);
  const order = new Map<string, number>();
  columns.forEach((col, ci) => {
    if (ci > 0) {
      const parentAvg = (id: string) => {
        const ps = spec.edges.filter(e => e.to === id && order.has(e.from)).map(e => order.get(e.from)!);
        return ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : Number.MAX_SAFE_INTEGER;
      };
      col.sort((a, b) => parentAvg(a) - parentAvg(b));
    }
    col.forEach((id, i) => order.set(id, i));
  });

  // Work in flow coordinates (main = along the flow, cross = across it), then map to x/y.
  const byId = new Map(sized.map(n => [n.id, n]));
  const mainSize = (id: string) => (vertical ? byId.get(id)!.height : byId.get(id)!.width);
  const crossSize = (id: string) => (vertical ? byId.get(id)!.width : byId.get(id)!.height);
  // Horizontal flow: make room for the longest arrow label between columns (~8px per character at 14px).
  const longestLabel = Math.max(0, ...spec.edges.map(e => (e.label ?? '').split('\n').reduce((m, l) => Math.max(m, l.length), 0)));
  const layerGap = vertical ? GAP_LAYER_VERTICAL : Math.min(320, Math.max(GAP_LAYER, longestLabel * 8 + 60));
  const layerSizes = columns.map(col => Math.max(...(col ?? []).map(mainSize), 0));
  let main = 0;
  columns.forEach((col, ci) => {
    if (!col) return;
    const total = col.reduce((sum, id) => sum + crossSize(id), 0) + GAP_SIBLING * (col.length - 1);
    let cross = -total / 2;
    for (const id of col) {
      const n = byId.get(id)!;
      if (n.x === undefined || n.y === undefined) {
        const m = main + (layerSizes[ci] - mainSize(id)) / 2;
        n.x = vertical ? cross : m;
        n.y = vertical ? m : cross;
        if (opts.rtl) n.x = -n.x - n.width;
      }
      cross += crossSize(id) + GAP_SIBLING;
    }
    main += layerSizes[ci] + layerGap;
  });

  return sized as Required<DiagramNode>[];
}

const ARROW_GAP = 6;

/**
 * Point on a node's bounding box, along the line from its (shifted) centre
 * towards (tx, ty), pulled back slightly so the arrow doesn't touch the stroke.
 */
function borderPoint(n: Required<DiagramNode>, tx: number, ty: number, sx = 0, sy = 0) {
  const cx = n.x + n.width / 2 + sx;
  const cy = n.y + n.height / 2 + sy;
  const dx = tx - cx;
  const dy = ty - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const scale = Math.min(
    dx === 0 ? Infinity : n.width / 2 / Math.abs(dx),
    dy === 0 ? Infinity : n.height / 2 / Math.abs(dy),
  );
  const d = Math.hypot(dx, dy);
  const pull = ARROW_GAP / d;
  return { x: cx + dx * (scale + pull), y: cy + dy * (scale + pull) };
}

/**
 * Convert a DiagramSpec into Excalidraw elements. Arrows are bound to their
 * shapes, so they follow when the shapes are moved.
 */
export function diagramToElements(
  spec: DiagramSpec,
  offset = { x: 0, y: 0 },
  opts: DiagramRenderOptions = {},
): ExcalidrawElement[] {
  const prefix = randomId();
  const nid = opts.look === 'nid';
  const nodes = layoutDiagram(spec, opts);
  const idOf = (id: string) => `${prefix}-${id}`;
  const byId = new Map(nodes.map(n => [n.id, n]));

  const skeletons: ExcalidrawElementSkeleton[] = nodes.map(n => {
    const s = KIND_STYLES[n.kind] ?? KIND_STYLES.service;
    return {
      type: s.shape,
      id: idOf(n.id),
      x: n.x + offset.x,
      y: n.y + offset.y,
      width: n.width,
      height: n.height,
      strokeColor: s.strokeColor,
      backgroundColor: s.backgroundColor,
      fillStyle: 'solid',
      strokeWidth: 2,
      strokeStyle: s.strokeStyle ?? 'solid',
      roughness: 1,
      roundness: s.shape === 'rectangle' && !nid ? { type: ROUNDNESS.ADAPTIVE_RADIUS } : null,
      label: {
        text: n.label,
        fontSize: n.kind === 'topic' ? 28 : n.kind === 'note' ? 16 : nid ? 20 : 18,
        strokeColor: nid && n.kind === 'topic' ? '#f08c00' : '#1e1e1e',
        ...(nid ? { fontFamily: FONT_FAMILY.Nunito } : {}),
      },
    } as ExcalidrawElementSkeleton;
  });

  const edgeKeys = new Set(spec.edges.map(e => `${e.from}->${e.to}`));

  for (const e of spec.edges) {
    const from = byId.get(e.from);
    const to = byId.get(e.to);
    if (!from || !to) continue;

    const fc = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
    const tc = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
    const len = Math.hypot(tc.x - fc.x, tc.y - fc.y) || 1;
    // Two-way connections: shift each arrow to its own side so they don't overlap.
    const shift = edgeKeys.has(`${e.to}->${e.from}`) ? 14 : 0;
    const nx = (-(tc.y - fc.y) / len) * shift;
    const ny = ((tc.x - fc.x) / len) * shift;
    const start = borderPoint(from, tc.x + nx, tc.y + ny, nx, ny);
    const end = borderPoint(to, fc.x + nx, fc.y + ny, nx, ny);

    skeletons.push({
      type: 'arrow',
      x: start.x + offset.x,
      y: start.y + offset.y,
      points: [
        [0, 0],
        [end.x - start.x, end.y - start.y],
      ],
      strokeColor: nid ? '#1e1e1e' : '#495057',
      strokeWidth: 2,
      strokeStyle: e.dashed ? 'dashed' : 'solid',
      roughness: 1,
      endArrowhead: 'arrow',
      start: { id: idOf(e.from) },
      end: { id: idOf(e.to) },
      ...(e.label
        ? { label: { text: e.label, fontSize: nid ? 16 : 14, ...(nid ? { fontFamily: FONT_FAMILY.Nunito } : {}) } }
        : {}),
    } as ExcalidrawElementSkeleton);
  }

  return convertToExcalidrawElements(skeletons, { regenerateIds: false });
}

/** ArchDraw's built-in shape library (shown in Excalidraw's library sidebar). */
export function buildArchLibrary(): LibraryItem[] {
  return NODE_KINDS.map(kind => ({
    id: `archdraw-${kind}`,
    status: 'published' as const,
    name: KIND_STYLES[kind].label,
    created: 1700000000000,
    elements: diagramToElements({
      nodes: [{ id: kind, kind, label: KIND_STYLES[kind].label, x: 0, y: 0 }],
      edges: [],
    }),
  }));
}
