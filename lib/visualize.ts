/**
 * Visualize (browser only): text turned into several ready-made visuals at
 * once, to pick from. One AI call reads the text into a composition (its
 * ideas, how they relate, an icon each); the composer then draws that same
 * content as different kinds of visual (process, mind map, hierarchy,
 * timeline…) in the chosen style, without asking the AI again. The kinds and
 * options are Skairo's own; the drawing is the composer's (lib/composer.ts).
 */
import { exportToSvg } from '@excalidraw/excalidraw';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import { sanitizeComposition, type CompNode, type Composition, type LayoutId } from '@/lib/composition';
import { composeDiagram, loadTemplateFonts } from '@/lib/composer';
import { getVisualTemplate, resolveStyle, withSlides, type VisualTemplate } from '@/lib/visualTemplates';
import { drawGallery, GALLERY, toContent, type CategoryId, type GalleryKind, type VContent } from '@/lib/visualGallery';
import { TEMPLATES, templateElements, type BoardTemplate } from '@/lib/templates';
import { applySlots, collectSlots } from '@/lib/templateSlots';
import { isRtl } from '@/lib/aiOptions';
import { loadAiSettings, needsKey, textProviderChain } from '@/lib/aiSettings';
import { getTextProvider } from '@/lib/aiProviders';

type El = ExcalidrawElement;

/** Kinds drawn by the composer (lib/composer.ts). */
const LAYOUT_KINDS: { id: LayoutId; label: string; categories: CategoryId[] }[] = [
  { id: 'flow', label: 'Flowchart', categories: ['process', 'timelines', 'cause'] },
  { id: 'mindmap', label: 'Mind map', categories: ['mindmap', 'brainstorming'] },
  { id: 'tree', label: 'Hierarchy tree', categories: ['hierarchy', 'mindmap'] },
  { id: 'timeline', label: 'Timeline', categories: ['timelines'] },
  { id: 'cycle', label: 'Cycle', categories: ['process', 'cause', 'timelines'] },
  { id: 'radial', label: 'Hub and spokes', categories: ['parts', 'mindmap'] },
  { id: 'compare', label: 'Side by side', categories: ['comparison'] },
  { id: 'cards', label: 'Cards', categories: ['brainstorming', 'parts'] },
  { id: 'network', label: 'Cause map', categories: ['cause'] },
];

/** Library frameworks the AI fills with the text when picked (lib/templateFill.ts). */
const FRAMEWORKS: { title: string; categories: CategoryId[] }[] = [
  { title: 'SWOT Analysis', categories: ['business', 'problems'] },
  { title: 'PESTLE Analysis', categories: ['business', 'problems'] },
  { title: 'Business Model Overview', categories: ['business'] },
  { title: 'SOAR Analysis', categories: ['business'] },
  { title: 'Ansoff Matrix', categories: ['business'] },
  { title: 'Growth-Share Matrix', categories: ['business'] },
  { title: 'Eisenhower Matrix', categories: ['business', 'hierarchy'] },
  { title: 'Effort / Impact Matrix', categories: ['business', 'comparison'] },
  { title: 'Stakeholder Map', categories: ['business'] },
  { title: 'Startup Plan on a Page', categories: ['business'] },
  { title: 'Strategy Diamond', categories: ['business'] },
  { title: 'Scenario Planning', categories: ['business', 'narrative'] },
  { title: 'Customer Journey Map', categories: ['business', 'narrative', 'process'] },
  { title: 'Competitor Analysis', categories: ['business', 'comparison'] },
  { title: 'Fishbone Diagram', categories: ['cause', 'problems'] },
  { title: '5 Whys', categories: ['cause', 'problems'] },
  { title: 'How Might We', categories: ['problems', 'brainstorming'] },
  { title: 'Reverse Brainstorming', categories: ['problems', 'brainstorming'] },
  { title: 'Product Hypothesis Board', categories: ['problems', 'business'] },
  { title: 'SCAMPER', categories: ['brainstorming'] },
  { title: 'Affinity Diagram', categories: ['brainstorming'] },
  { title: 'Six Viewpoints', categories: ['brainstorming', 'comparison'] },
  { title: 'What? So What? Now What?', categories: ['narrative'] },
  { title: 'Pros & Cons', categories: ['comparison'] },
];

/** The categories of the Visualize panel, in the order they are listed. */
export const VISUAL_CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'mindmap', label: 'Mind map' },
  { id: 'process', label: 'Process' },
  { id: 'data', label: 'Data' },
  { id: 'timelines', label: 'Timelines' },
  { id: 'comparison', label: 'Comparison' },
  { id: 'business', label: 'Business frameworks' },
  { id: 'brainstorming', label: 'Brainstorming' },
  { id: 'parts', label: 'Parts of a whole' },
  { id: 'problems', label: 'Problems and solutions' },
  { id: 'metaphors', label: 'Visual metaphors' },
  { id: 'narrative', label: 'Narrative' },
  { id: 'cause', label: 'Cause and effect' },
  { id: 'hierarchy', label: 'Hierarchy' },
];

/** One visual kind: drawn by the composer, by the gallery, or a library framework the AI fills. */
export type VisualKind =
  | { id: string; label: string; categories: CategoryId[]; source: 'layout'; layout: LayoutId }
  | { id: string; label: string; categories: CategoryId[]; source: 'gallery'; gallery: GalleryKind }
  | { id: string; label: string; categories: CategoryId[]; source: 'framework'; template: BoardTemplate };

export const VISUAL_KINDS: VisualKind[] = [
  ...LAYOUT_KINDS.map(k => ({ ...k, id: `layout:${k.id}`, source: 'layout' as const, layout: k.id })),
  ...GALLERY.map(g => ({ id: `gallery:${g.id}`, label: g.label, categories: g.categories, source: 'gallery' as const, gallery: g })),
  ...FRAMEWORKS.flatMap(f => {
    const template = TEMPLATES.find(t => t.title === f.title);
    return template ? [{ id: `framework:${f.title}`, label: f.title, categories: f.categories, source: 'framework' as const, template }] : [];
  }),
];

export const findKind = (id: string) => VISUAL_KINDS.find(k => k.id === id);

/** Styles offered in the panel (ids from lib/visualTemplates.ts). */
export const VISUAL_STYLES = ['skairo', 'minimal', 'nidBoard'] as const;
export type VisualStyleId = (typeof VISUAL_STYLES)[number];

export type Orientation = 'auto' | 'landscape' | 'portrait';
export type Detail = 'summary' | 'detailed';

export interface VisualOptions {
  style: VisualStyleId;
  orientation: Orientation;
  detail: Detail;
}

export const DEFAULT_VISUAL_OPTIONS: VisualOptions = { style: 'skairo', orientation: 'auto', detail: 'detailed' };

const MAX_TEXT = 4000;

/** One AI call: the text's own ideas as a composition (no layout forced, no expansion). */
export async function readText(text: string, signal?: AbortSignal): Promise<Composition> {
  const ai = loadAiSettings();
  if (needsKey(ai)) throw new Error(`Add your ${getTextProvider(ai.textProvider).name} key in Settings → AI integration.`);
  const res = await fetch('/api/ai/diagram', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      prompt: text.slice(0, MAX_TEXT),
      template: 'skairo',
      slides: false,
      language: 'auto',
      length: 'short',
      fromText: true,
      providers: textProviderChain(ai),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  const c = sanitizeComposition(data);
  if (!c.sections.some(s => s.nodes.length)) throw new Error('Nothing could be drawn from this text. Try selecting more of it.');
  // A visual needs a title, nothing around it.
  return { ...c, kicker: undefined, subtitle: undefined, takeaway: undefined };
}

const hasParents = (c: Composition) => c.sections.some(s => s.nodes.some(n => n.parent));

/** Whether a kind can be drawn from this content. */
export function kindFits(k: VisualKind, c: Composition, content: VContent): boolean {
  if (k.source === 'framework') return true;
  if (k.source === 'gallery') return k.gallery.fits(content);
  if (k.layout === 'network') return c.edges.length > 0;
  if (k.layout === 'compare') return hasParents(c);
  return true;
}

/** The kinds of one category that fit the content. */
export function kindsIn(category: CategoryId, c: Composition): VisualKind[] {
  const content = toContent(c);
  return VISUAL_KINDS.filter(k => k.categories.includes(category) && kindFits(k, c, content));
}

/** Six suggestions across categories: the AI's own layout first, then the kinds that suit the content's shape. */
export function suggestKinds(c: Composition): VisualKind[] {
  const content = toContent(c);
  const chosen = c.sections[0]?.layout;
  const shaped = content.values.length >= 2
    ? ['gallery:bar', 'gallery:pie', 'gallery:line']
    : content.groups.length >= 2
      ? ['gallery:mind-both', 'gallery:versus', 'gallery:table', 'gallery:quadrant']
      : ['gallery:stairs', 'gallery:snake', 'gallery:pyramid', 'gallery:journey'];
  const ids = [`layout:${chosen}`, ...shaped, 'gallery:key-ideas', 'gallery:iceberg', 'gallery:list', 'layout:mindmap', 'layout:flow'];
  const out: VisualKind[] = [];
  for (const id of ids) {
    const k = findKind(id);
    if (k && !out.includes(k) && kindFits(k, c, content)) out.push(k);
    if (out.length === 6) break;
  }
  return out;
}

/**
 * The composition reshaped for one kind: hub kinds (mind map, hierarchy, parts
 * of a whole) get a central idea with the other ideas under it; sequence kinds
 * (process, timeline, cycle) get the ideas in reading order without parents.
 */
function reshape(c: Composition, kind: LayoutId, o: VisualOptions): Composition {
  const hub = kind === 'mindmap' || kind === 'tree' || kind === 'radial';
  const sequence = kind === 'flow' || kind === 'timeline' || kind === 'cycle';
  const sections = c.sections.map(s => {
    let nodes: CompNode[] = s.nodes.map(n => ({ ...n, detail: o.detail === 'summary' ? undefined : n.detail }));
    if (hub && !nodes.some(n => n.parent)) {
      // No hierarchy yet: the section's topic (or its title) becomes the centre.
      let root = nodes.find(n => n.role === 'topic');
      if (!root) {
        root = { id: `${s.id}-hub`, role: 'topic', label: s.title || c.title || 'Topic', icon: s.icon };
        nodes = [root, ...nodes];
      }
      const rootId = root.id;
      nodes = nodes.map(n => (n.id === rootId ? n : { ...n, parent: rootId }));
    }
    if (sequence) {
      // Reading order (parents before their children); the hub itself is the title.
      const kids = (id?: string) => nodes.filter(n => n.parent === id);
      const ordered: CompNode[] = [];
      const visit = (n: CompNode) => {
        ordered.push(n);
        kids(n.id).forEach(visit);
      };
      nodes.filter(n => !n.parent || !nodes.some(p => p.id === n.parent)).forEach(visit);
      nodes = ordered.filter(n => n.role !== 'topic' || ordered.length < 3).map(n => ({ ...n, parent: undefined }));
    }
    const direction = o.orientation === 'landscape' ? 'horizontal' : o.orientation === 'portrait' ? 'vertical' : s.direction;
    return { ...s, layout: kind, direction, nodes };
  });
  // Each kind draws its own connections (arrows, branches); the AI's links inside a
  // section only make sense for cause and effect. Links between sections stay.
  const sectionOf = new Map(sections.flatMap(s => s.nodes.map(n => [n.id, s.id] as const)));
  const edges = kind === 'network' ? c.edges : c.edges.filter(e => sectionOf.get(e.from) !== sectionOf.get(e.to));
  return { ...c, sections, edges };
}

export const styleTemplate = (style: VisualStyleId): VisualTemplate => withSlides(getVisualTemplate(style), false);

/** Load the style's fonts once before drawing (labels are measured with them). */
export function prepareStyle(style: VisualStyleId, sample: string) {
  return loadTemplateFonts(styleTemplate(style), sample);
}

/** The content drawn as one kind of visual (frameworks: the empty template, as a preview). */
export function drawVisual(c: Composition, kind: VisualKind, o: VisualOptions, text: string): El[] {
  const rtl = isRtl('auto', `${c.title} ${text}`);
  if (kind.source === 'framework') return templateElements(kind.template);
  if (kind.source === 'layout') return composeDiagram(reshape(c, kind.layout, o), styleTemplate(o.style), rtl);
  const brief = o.detail === 'summary' ? { ...c, sections: c.sections.map(s => ({ ...s, nodes: s.nodes.map(n => ({ ...n, detail: undefined })) })) } : c;
  return drawGallery(kind.gallery, toContent(brief), resolveStyle(styleTemplate(o.style)), rtl);
}

/** A library framework written about the text by the AI (one call), ready to insert. */
export async function fillFramework(template: BoardTemplate, text: string, signal?: AbortSignal): Promise<El[]> {
  const ai = loadAiSettings();
  if (needsKey(ai)) throw new Error(`Add your ${getTextProvider(ai.textProvider).name} key in Settings → AI integration.`);
  const base = templateElements(template);
  const plan = collectSlots(base);
  const res = await fetch('/api/ai/fill', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      prompt: text.slice(0, MAX_TEXT),
      template: { title: template.title, category: template.category, description: template.description },
      groups: plan.groups,
      language: 'auto',
      providers: textProviderChain(ai),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return applySlots(base, plan, data.slots ?? {});
}

const fontsOnPage = () =>
  ['Excalifont', 'Nunito'].every(name => [...document.fonts].some(f => f.family.replace(/["']/g, '') === name && f.status === 'loaded'));

/** A small SVG picture of a visual for the suggestion grid. */
export async function previewSvg(elements: El[]): Promise<string> {
  const svg: SVGSVGElement = await exportToSvg({
    elements: elements.filter(e => e.type !== 'frame').map(e => ({ ...e, frameId: null })),
    appState: { exportBackground: false, viewBackgroundColor: 'transparent' },
    files: null,
    exportPadding: 12,
    // In the board editor the fonts are already on the page; elsewhere (Documents)
    // they are embedded, or the previews fall back to a serif font.
    skipInliningFonts: fontsOnPage(),
  });
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.setAttribute('style', 'width:100%;height:100%');
  return svg.outerHTML;
}
