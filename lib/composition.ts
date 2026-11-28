/**
 * Template-neutral description of an AI-composed diagram.
 *
 * The model decides the structure (sections, their layouts, nodes, links); a
 * visual template (lib/visualTemplates.ts) decides how each role looks; the
 * composer (lib/composer.ts) turns both into Excalidraw elements. No Excalidraw
 * imports here, so the API route can use it.
 */

/** How the nodes of one section relate, and therefore how they are laid out. */
export const LAYOUTS = ['flow', 'tree', 'mindmap', 'radial', 'cycle', 'timeline', 'compare', 'cards', 'network'] as const;
export type LayoutId = (typeof LAYOUTS)[number];

/** How the sections sit on a board canvas. Pages always stack; slides are one section per frame. */
export const ARRANGEMENTS = ['stack', 'row', 'grid', 'flow', 'hub'] as const;
export type ArrangementId = (typeof ARRANGEMENTS)[number];

/** What a node is. Templates map roles to shapes and colours. */
export const ROLES = [
  'topic',
  'concept',
  'step',
  'decision',
  'start',
  'end',
  'actor',
  'system',
  'data',
  'event',
  'tool',
  'external',
  'example',
  'note',
  'visual',
] as const;
export type RoleId = (typeof ROLES)[number];

export interface CompNode {
  id: string;
  role: RoleId;
  label: string;
  /** Optional one-sentence explanation drawn under the label. */
  detail?: string;
  /** One emoji drawn before the label. */
  icon?: string;
  /** Id of the node this one belongs under (tree, mindmap, radial, compare). Same section only. */
  parent?: string;
  /** Role visual only: a short English description of the picture, for a photo search or an image generator. */
  image?: string;
  /** A number the text gives for this item (amount, share, count, year), for charts. */
  value?: number;
}

export interface CompSection {
  id: string;
  title?: string;
  /** Word of the title drawn in the highlight colour (usually the English term). */
  term?: string;
  /** Short introduction paragraph. */
  text?: string;
  /** One emoji drawn before the heading. */
  icon?: string;
  layout: LayoutId;
  direction?: 'horizontal' | 'vertical';
  nodes: CompNode[];
}

export interface CompEdge {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

export interface Composition {
  title: string;
  /** Small label above the title, e.g. a unit number. */
  kicker?: string;
  subtitle?: string;
  arrangement: ArrangementId;
  sections: CompSection[];
  /** Relationships between nodes, inside a section or across sections. */
  edges: CompEdge[];
  /** Closing recap line, drawn boxed at the end. */
  takeaway?: string;
}

export const LIMITS = {
  sections: 10,
  nodesPerSection: 16,
  nodes: 80,
  edges: 120,
} as const;

/** Names models use for roles and layouts that are not in our lists. */
const ROLE_ALIASES: Record<string, RoleId> = {
  main: 'topic', center: 'topic', central: 'topic', hub: 'topic', root: 'topic', title: 'topic',
  idea: 'concept', part: 'concept', component: 'concept', category: 'concept', factor: 'concept', point: 'concept', item: 'concept', phase: 'step',
  action: 'step', process: 'step', task: 'step', stage: 'step', activity: 'step',
  question: 'decision', condition: 'decision', branch: 'decision', choice: 'decision',
  begin: 'start', trigger: 'event', finish: 'end', result: 'end', output: 'end', outcome: 'end',
  user: 'actor', client: 'actor', person: 'actor', customer: 'actor', role: 'actor',
  service: 'system', api: 'system', server: 'system', app: 'system', application: 'system', module: 'system', node: 'system',
  database: 'data', storage: 'data', cache: 'data', dataset: 'data', store: 'data', file: 'data',
  message: 'event', queue: 'event', signal: 'event', milestone: 'event', date: 'event',
  product: 'tool', technology: 'tool', platform: 'tool', library: 'tool', framework: 'tool',
  thirdparty: 'external', integration: 'external', partner: 'external',
  case: 'example', usecase: 'example', sample: 'example',
  tip: 'note', warning: 'note', definition: 'note', remark: 'note', info: 'note', callout: 'note',
  image: 'visual', screenshot: 'visual', picture: 'visual', illustration: 'visual', icon: 'visual', logo: 'visual',
};

const LAYOUT_ALIASES: Record<string, LayoutId> = {
  process: 'flow', flowchart: 'flow', sequence: 'flow', steps: 'flow', pipeline: 'flow', linear: 'flow',
  hierarchy: 'tree', org: 'tree', orgchart: 'tree', taxonomy: 'tree',
  mind: 'mindmap', 'mind-map': 'mindmap', mind_map: 'mindmap',
  hub: 'radial', star: 'radial', spoke: 'radial', wheel: 'radial',
  loop: 'cycle', circular: 'cycle', lifecycle: 'cycle',
  chronology: 'timeline', roadmap: 'timeline', history: 'timeline',
  comparison: 'compare', versus: 'compare', vs: 'compare', columns: 'compare', table: 'compare',
  grid: 'cards', list: 'cards', cardgrid: 'cards',
  graph: 'network', architecture: 'network', system: 'network',
};

const ARRANGEMENT_ALIASES: Record<string, ArrangementId> = {
  vertical: 'stack', column: 'stack', columns: 'row', horizontal: 'row', sequence: 'flow', process: 'flow',
  radial: 'hub', mindmap: 'hub', center: 'hub',
};

/**
 * Persian letters the model sometimes slips into Arabic text: they look the same
 * but break search and spell-check. Mid-word ی is drawn like ي, final ی like ى.
 */
const arabicLetters = (t: string) =>
  /[کیۀ]/.test(t) ? t.replace(/ک/g, 'ك').replace(/ۀ/g, 'ة').replace(/ی(?=[\u0600-\u06FF])/g, 'ي').replace(/ی/g, 'ى') : t;

const str = (v: unknown, max: number) =>
  arabicLetters((typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '').replace(/\\n/g, '\n').trim()).slice(0, max);

/** The first emoji of the value, or undefined (no text icons, no words). */
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
export function cleanIcon(v: unknown): string | undefined {
  if (typeof v !== 'string' || !v.trim()) return undefined;
  const parts = segmenter ? [...segmenter.segment(v.trim())].map(p => p.segment) : [...v.trim()];
  const first = parts.find(g => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g));
  return first && first.length <= 16 ? first : undefined;
}
const opt = (v: unknown, max: number) => str(v, max) || undefined;
const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown) => (Array.isArray(v) ? v : []);
const key = (v: unknown) => str(v, 40).toLowerCase().replace(/[\s_]+/g, '');

function pick<T extends string>(v: unknown, list: readonly T[], aliases: Record<string, T>): T | undefined {
  const k = key(v);
  if (!k) return undefined;
  return (list as readonly string[]).includes(k) ? (k as T) : aliases[k] ?? aliases[str(v, 40).toLowerCase()];
}

const slug = (v: unknown) =>
  str(v, 40)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Guess a layout from the nodes and edges when the model gave none or an unknown one. */
function inferLayout(nodes: CompNode[], internalEdges: number): LayoutId {
  if (nodes.some(n => n.parent)) return nodes.filter(n => !n.parent).length === 1 ? 'tree' : 'compare';
  if (internalEdges >= nodes.length) return 'network';
  if (internalEdges > 0) return 'flow';
  return 'cards';
}

/** Drop parent links that point outside the section or form a loop. */
function cleanParents(nodes: CompNode[]) {
  const ids = new Set(nodes.map(n => n.id));
  const byId = new Map(nodes.map(n => [n.id, n]));
  for (const n of nodes) {
    if (n.parent && (!ids.has(n.parent) || n.parent === n.id)) delete n.parent;
  }
  for (const n of nodes) {
    const seen = new Set<string>([n.id]);
    let p = n.parent;
    while (p) {
      if (seen.has(p)) {
        delete n.parent;
        break;
      }
      seen.add(p);
      p = byId.get(p)?.parent;
    }
  }
}

/**
 * Clean untrusted model output into a valid Composition: known roles and
 * layouts, unique ids, edges and parents that point at real nodes, bounded
 * sizes. Also accepts the older flat `{nodes, edges}` shape.
 */
export function sanitizeComposition(raw: unknown): Composition {
  const r = obj(raw);
  let rawSections = arr(r.sections);
  if (!rawSections.length && arr(r.nodes).length) {
    rawSections = [{ id: 'main', layout: r.layout ?? 'network', nodes: r.nodes }];
  }

  const usedIds = new Set<string>();
  /** Model id -> our id, per section first, then globally (for edges across sections). */
  const globalIds = new Map<string, string>();
  let nodeCount = 0;
  const sections: CompSection[] = [];
  const parentRefs: { node: CompNode; rawParent: string; local: Map<string, string> }[] = [];

  for (const [si, s] of rawSections.slice(0, LIMITS.sections).entries()) {
    const o = obj(s);
    const local = new Map<string, string>();
    const nodes: CompNode[] = [];
    for (const [ni, n] of arr(o.nodes).entries()) {
      if (nodes.length >= LIMITS.nodesPerSection || nodeCount >= LIMITS.nodes) break;
      const no = typeof n === 'string' ? { label: n } : obj(n);
      const label = str(no.label ?? no.name ?? no.title ?? no.text, 90);
      if (!label) continue;
      const rawId = str(no.id, 40) || `${si}-${ni}`;
      let id = slug(rawId) || `n${si}-${ni}`;
      while (usedIds.has(id)) id = `${id}-${usedIds.size}`;
      usedIds.add(id);
      local.set(rawId, id);
      if (!globalIds.has(rawId)) globalIds.set(rawId, id);
      const node: CompNode = {
        id,
        role: pick(no.role ?? no.kind ?? no.type, ROLES, ROLE_ALIASES) ?? 'concept',
        label,
        detail: opt(no.detail ?? no.description, 320),
        icon: cleanIcon(no.icon ?? no.emoji),
      };
      if (!node.icon) delete node.icon;
      if (node.detail && node.detail === label) delete node.detail;
      const image = node.role === 'visual' ? opt(no.image ?? no.imagePrompt ?? no.picture, 200) : undefined;
      if (image) node.image = image;
      // "1,200", "45%" or 45: the number only (the unit stays in the label or detail).
      const rawValue = typeof no.value === 'number' ? no.value : typeof no.value === 'string' ? Number(no.value.replace(/[^\d.-]/g, '')) : NaN;
      if (Number.isFinite(rawValue) && String(no.value ?? '').trim() !== '') node.value = rawValue;
      const rawParent = str(no.parent, 40);
      if (rawParent) parentRefs.push({ node, rawParent, local });
      nodes.push(node);
      nodeCount++;
    }
    const text = opt(o.text ?? o.intro ?? o.description, 900);
    if (!nodes.length && !text) continue;
    const dir = key(o.direction);
    sections.push({
      id: slug(o.id) || `s${si}`,
      title: opt(o.title ?? o.heading ?? o.name, 120),
      term: opt(o.term, 60),
      text,
      icon: cleanIcon(o.icon ?? o.emoji),
      // Resolved below, once edges and parents are known.
      layout: pick(o.layout, LAYOUTS, LAYOUT_ALIASES) ?? ('' as LayoutId),
      direction: dir === 'vertical' || dir === 'horizontal' ? dir : undefined,
      nodes,
    });
  }

  for (const { node, rawParent, local } of parentRefs) {
    const p = local.get(rawParent);
    if (p) node.parent = p;
  }

  const sectionOf = new Map<string, CompSection>();
  for (const s of sections) for (const n of s.nodes) sectionOf.set(n.id, s);
  const resolve = (v: unknown) => {
    const k = str(v, 40);
    return globalIds.get(k) ?? (sectionOf.has(slug(k)) ? slug(k) : undefined);
  };

  const edges: CompEdge[] = [];
  const seenEdges = new Set<string>();
  for (const e of arr(r.edges)) {
    if (edges.length >= LIMITS.edges) break;
    const eo = obj(e);
    const from = resolve(eo.from ?? eo.source);
    const to = resolve(eo.to ?? eo.target);
    if (!from || !to || from === to || seenEdges.has(`${from}>${to}`)) continue;
    seenEdges.add(`${from}>${to}`);
    edges.push({ from, to, label: opt(eo.label, 40), dashed: eo.dashed === true || eo.style === 'dashed' || undefined });
  }

  for (const s of sections) {
    cleanParents(s.nodes);
    const ids = new Set(s.nodes.map(n => n.id));
    const inner = edges.filter(e => ids.has(e.from) && ids.has(e.to)).length;
    if (!s.layout) s.layout = inferLayout(s.nodes, inner);
    // A system diagram without links is just a set of boxes: draw it as cards (or a tree when it has parents).
    if (s.layout === 'network' && !inner) s.layout = s.nodes.some(n => n.parent) ? 'tree' : 'cards';
  }

  // Edges that only repeat a parent link add nothing.
  const parentLinks = new Set(sections.flatMap(s => s.nodes.filter(n => n.parent).map(n => `${n.parent}>${n.id}`)));
  const kept = edges.filter(e => !parentLinks.has(`${e.from}>${e.to}`));

  const titleText = str(r.title, 120);
  return {
    title: titleText || sections[0]?.title || 'Diagram',
    kicker: opt(r.kicker ?? r.unitLabel, 40),
    subtitle: opt(r.subtitle, 160),
    arrangement: pick(r.arrangement, ARRANGEMENTS, ARRANGEMENT_ALIASES) ?? (sections.length > 3 ? 'grid' : 'stack'),
    sections,
    edges: kept,
    takeaway: opt(r.takeaway ?? r.formula ?? r.summary, 160),
  };
}

export const countNodes = (c: Composition) => c.sections.reduce((n, s) => n + s.nodes.length, 0);
