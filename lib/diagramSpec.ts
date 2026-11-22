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
