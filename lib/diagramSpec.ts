/**
 * Engine-independent description of an architecture diagram.
 * Used by the AI route (server) and by templates (client). Kept free of
 * Excalidraw imports so the API route can use it.
 */

export const NODE_KINDS = [
  'client',
  'service',
  'api',
  'database',
  'cache',
  'queue',
  'storage',
  'external',
  'note',
] as const;

/** Kinds used by the flowchart template. */
export const FLOW_KINDS = ['start', 'step', 'decision', 'end'] as const;
/** Kinds used by the Nid Academy lesson-map template. */
export const LESSON_KINDS = ['topic', 'concept', 'example', 'tool'] as const;

/** Every kind a diagram may use. NODE_KINDS alone make up the architecture library. */
export const ALL_KINDS = [...NODE_KINDS, ...FLOW_KINDS, ...LESSON_KINDS] as const;

export type NodeKind = (typeof ALL_KINDS)[number];

export interface DiagramNode {
  id: string;
  kind: NodeKind;
  label: string;
  /** Optional explicit position; nodes without it are auto-laid out. */
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

export interface DiagramSpec {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

const MAX_NODES = 40;

/** Clean untrusted input (e.g. model output) into a valid DiagramSpec. */
export function sanitizeDiagramSpec(raw: unknown): DiagramSpec {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawNodes = Array.isArray(obj.nodes) ? obj.nodes : [];
  const rawEdges = Array.isArray(obj.edges) ? obj.edges : [];

  const nodes: DiagramNode[] = [];
  const seen = new Set<string>();
  for (const n of rawNodes.slice(0, MAX_NODES)) {
    if (!n || typeof n !== 'object') continue;
    const r = n as Record<string, unknown>;
    const id = String(r.id ?? '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const kind = (ALL_KINDS as readonly string[]).includes(r.kind as string) ? (r.kind as NodeKind) : 'service';
    nodes.push({ id, kind, label: String(r.label ?? id).slice(0, 120) });
  }

  const edges: DiagramEdge[] = [];
  for (const e of rawEdges) {
    if (!e || typeof e !== 'object') continue;
    const r = e as Record<string, unknown>;
    const from = String(r.from ?? '');
    const to = String(r.to ?? '');
    if (!seen.has(from) || !seen.has(to) || from === to) continue;
    edges.push({
      from,
      to,
      label: r.label ? String(r.label).slice(0, 60) : undefined,
      dashed: r.dashed === true,
    });
  }

  return { nodes, edges };
}
