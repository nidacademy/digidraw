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

export type NodeKind = (typeof NODE_KINDS)[number];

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
    const kind = NODE_KINDS.includes(r.kind as NodeKind) ? (r.kind as NodeKind) : 'service';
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
