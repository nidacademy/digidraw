/**
 * Visual templates for AI generation: each one is a design system (palette,
 * typography, a component per node role, connector and section styles and a
 * canvas format), NOT a layout. The model picks the structure; the composer
 * (lib/composer.ts) draws it with the selected template.
 *
 * To add a template, add an entry to VISUAL_TEMPLATES. Anything it leaves out
 * comes from DEFAULT_STYLE, so a template can be as small as a palette.
 * No Excalidraw imports: the API route uses this to describe the template to the model.
 */
import type { RoleId } from '@/lib/composition';

export type FontKey = 'nunito' | 'excalifont' | 'sans' | 'comic' | 'geist' | 'serif' | 'mono';
export type ShapeKind = 'rectangle' | 'ellipse' | 'diamond';
/** board: one free canvas. page: a tall page read top to bottom. slides: one frame per section. */
export type CanvasFormat = 'board' | 'page' | 'slides';

export interface Component {
  shape: ShapeKind;
  fill: string;
  stroke: string;
  /** Label colour. */
  text: string;
  dashed?: boolean;
  /** Label size relative to the template's label size. */
  scale?: number;
  /** Take fill and stroke from the rotating card palette (one colour per branch). */
  branchColor?: boolean;
}

export interface VisualStyle {
  font: FontKey;
  /** Font for the title and section headings (text at least 0.9 × the heading size); `font` when unset. */
  display?: FontKey;
  /** Excalidraw sloppiness: 0 architect, 1 artist, 2 cartoonist. */
  roughness: 0 | 1 | 2;
  strokeWidth: 1 | 2 | 4;
  fillStyle: 'solid' | 'hachure' | 'cross-hatch';
  rounded: boolean;
  colors: {
    ink: string;
    muted: string;
    /** Headings, kicker and accents. */
    accent: string;
    /** The `term` of a heading and other highlights. */
    highlight: string;
  };
  /** Rotating palette for branches and cards (fills light, strokes strong). */
  cardFills: string[];
  cardStrokes: string[];
  sizes: { title: number; heading: number; text: number; label: number; detail: number; small: number };
  spacing: { gap: number; section: number; pad: number };
  /** Width of a card that has a detail line, in label sizes. */
  cardWidth: number;
  section: { container: 'box' | 'none'; fill: string; stroke: string; dashed: boolean; underline: boolean };
  connector: { color: string; width: 1 | 2 | 4; arrowhead: 'arrow' | 'triangle' | 'dot' | 'bar' | null };
  /** Content width of a page, or the size of a slide. */
  canvas: { width: number; height: number };
  components: Record<RoleId, Component>;
}

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

export interface VisualTemplate {
  id: string;
  name: string;
  /** One line under the name in the dialog. */
  description: string;
  icon: 'network' | 'map' | 'page' | 'slides' | 'minimal';
  format: CanvasFormat;
  placeholder: string;
  /** Visual identity in words, for the model. */
  look: string;
  /** Writing guidance (tone, conventions), for the model. */
  voice?: string;
  /** Pages and slides list the section titles after the title. */
  agenda?: boolean;
  style: DeepPartial<VisualStyle>;
}

const C = (shape: ShapeKind, fill: string, stroke: string, extra: Partial<Component> = {}): Component => ({
  shape,
  fill,
  stroke,
  text: '#1e1e1e',
  ...extra,
});

/** Excalidraw's palette: it inverts correctly in dark mode. */
export const DEFAULT_STYLE: VisualStyle = {
  font: 'excalifont',
  roughness: 1,
  strokeWidth: 2,
  fillStyle: 'solid',
  rounded: true,
  colors: { ink: '#1e1e1e', muted: '#868e96', accent: '#1971c2', highlight: '#e8590c' },
  cardFills: ['#e7f5ff', '#ebfbee', '#fff9db', '#f3f0ff', '#fff0f6', '#fff4e6', '#e3fafc'],
  cardStrokes: ['#1971c2', '#2f9e44', '#f08c00', '#6741d9', '#c2255c', '#e8590c', '#0c8599'],
  sizes: { title: 44, heading: 28, text: 18, label: 20, detail: 16, small: 14 },
  spacing: { gap: 60, section: 140, pad: 18 },
  cardWidth: 14,
  section: { container: 'box', fill: '#f8f9fa', stroke: '#ced4da', dashed: true, underline: false },
  connector: { color: '#495057', width: 2, arrowhead: 'arrow' },
  canvas: { width: 2400, height: 1350 },
  components: {
    topic: C('rectangle', '#fff3bf', '#f08c00', { scale: 1.35 }),
    concept: C('rectangle', '#e7f5ff', '#1971c2', { branchColor: true }),
    step: C('rectangle', '#a5d8ff', '#1971c2'),
    decision: C('diamond', '#ffec99', '#f08c00'),
    start: C('ellipse', '#b2f2bb', '#2f9e44'),
    end: C('ellipse', '#ffc9c9', '#e03131'),
    actor: C('rectangle', '#a5d8ff', '#1971c2'),
    system: C('rectangle', '#d0bfff', '#6741d9'),
    data: C('ellipse', '#ffc9c9', '#e03131'),
    event: C('rectangle', '#99e9f2', '#0c8599', { dashed: true }),
    tool: C('rectangle', '#b2f2bb', '#2f9e44'),
    external: C('ellipse', '#e9ecef', '#495057', { dashed: true }),
    example: C('rectangle', '#ebfbee', '#2f9e44'),
    note: C('rectangle', '#fff3bf', '#f08c00', { scale: 0.85 }),
    visual: C('rectangle', 'transparent', '#868e96', { dashed: true, text: '#868e96' }),
  },
};

/** The Nid Academy course boards: ink strokes, pastel fills, orange headings, blue terms, Nunito. */
const NID_STYLE: DeepPartial<VisualStyle> = {
  font: 'nunito',
  rounded: true,
  colors: { ink: '#1e1e1e', muted: '#868e96', accent: '#f08c00', highlight: '#1971c2' },
  cardFills: ['#a5d8ff', '#b2f2bb', '#ffec99', '#d0bfff', '#ffc9c9'],
  cardStrokes: ['#1e1e1e', '#1e1e1e', '#1e1e1e', '#1e1e1e', '#1e1e1e'],
  section: { container: 'none', underline: true },
  connector: { color: '#1e1e1e' },
  components: {
    topic: C('rectangle', '#1e1e1e', '#1e1e1e', { text: '#ffffff', scale: 1.3 }),
    concept: C('rectangle', '#a5d8ff', '#1e1e1e', { branchColor: true }),
    step: C('rectangle', '#a5d8ff', '#1e1e1e', { branchColor: true }),
    decision: C('diamond', '#ffec99', '#1e1e1e'),
    start: C('ellipse', '#b2f2bb', '#1e1e1e'),
    end: C('ellipse', '#ffc9c9', '#1e1e1e'),
    actor: C('ellipse', '#a5d8ff', '#1e1e1e'),
    system: C('rectangle', '#d0bfff', '#1e1e1e'),
    data: C('ellipse', '#ffec99', '#1e1e1e'),
    event: C('rectangle', '#ffc9c9', '#1e1e1e', { dashed: true }),
    tool: C('rectangle', '#1e1e1e', '#1e1e1e', { text: '#ffffff' }),
    external: C('rectangle', 'transparent', '#1e1e1e', { dashed: true }),
    example: C('rectangle', '#fff9db', '#f08c00'),
    note: C('rectangle', '#e7f5ff', '#1971c2', { dashed: true, scale: 0.9 }),
  },
};

const NID_VOICE = `Teach like an experienced course teacher: concrete, practical, real tools and realistic examples, no generic statements.
ONLY when the output language is Arabic: address the students in the plural (تعلموا، لاحظوا، يمكنكم), keep English technical terms in Latin script inside the Arabic text,
and write defined terms as "Arabic name - English term" (e.g. "المسبب - Trigger"). In any other language, never add Arabic.`;

export const VISUAL_TEMPLATES: VisualTemplate[] = [
  {
    id: 'skairo',
    name: 'DigiDraw Clean',
    description: 'Colour-coded shapes, any diagram',
    icon: 'network',
    format: 'board',
    placeholder: 'e.g. How an e-commerce business works, from the customer order to delivery and support',
    look: 'Hand-drawn whiteboard diagram with rounded, colour-coded shapes: each kind of thing has its own colour and shape (people blue, systems violet, data red ellipses, decisions yellow diamonds). Sections sit in light dashed boxes.',
    style: {},
  },
  {
    id: 'nidBoard',
    name: 'Course Board',
    description: 'Friendly course look on one canvas',
    icon: 'map',
    format: 'board',
    placeholder: 'e.g. How artificial intelligence works: data, models, training and real applications',
    look: 'Course board: white canvas, ink outlines, pastel fills that change per branch, black pills for tools, orange section headings with an underline, key terms in blue, rounded friendly Nunito text.',
    voice: NID_VOICE,
    style: { ...NID_STYLE, sizes: { title: 56, heading: 34, text: 20, label: 22, detail: 17, small: 15 }, cardWidth: 13 },
  },
  {
    id: 'nidLesson',
    name: 'Lesson Page',
    description: 'Tall lesson page, course scale',
    icon: 'page',
    format: 'page',
    agenda: true,
    placeholder: 'e.g. Unit 2: what an AI agent is, its parts (model, tools, memory) and a step-by-step example in n8n',
    look: 'Lesson page at video-course scale: huge title with an orange unit label, numbered agenda, then numbered sections read top to bottom, each with an orange-underlined heading, a paragraph and a diagram; recap formula in an orange box at the end.',
    voice: NID_VOICE,
    style: {
      ...NID_STYLE,
      sizes: { title: 150, heading: 72, text: 48, label: 46, detail: 36, small: 32 },
      spacing: { gap: 120, section: 260, pad: 44 },
      cardWidth: 13,
      canvas: { width: 2600, height: 0 },
    },
  },
  {
    id: 'nidStrip',
    name: 'Course Slides',
    description: 'Numbered slides, blog-course style',
    icon: 'slides',
    format: 'slides',
    agenda: true,
    placeholder: 'e.g. How to choose a profitable blog niche: criteria, research tools and the steps to decide',
    look: 'Video-course slides: numbered 16:9 frames side by side, an intro slide with the agenda, each slide with an orange heading, an English subtitle, a short intro and one clear visual.',
    voice: NID_VOICE,
    style: {
      ...NID_STYLE,
      sizes: { title: 56, heading: 36, text: 24, label: 24, detail: 18, small: 16 },
      spacing: { gap: 56, section: 240, pad: 22 },
      cardWidth: 12,
      canvas: { width: 1600, height: 900 },
    },
  },
  {
    id: 'minimal',
    name: 'Clean Minimal',
    description: 'Sharp lines, one accent colour',
    icon: 'minimal',
    format: 'board',
    placeholder: 'e.g. The complete web development process, from planning to maintenance',
    look: 'Clean, precise technical diagram: straight lines (no sketchiness), white cards with slate outlines, a single indigo accent for key elements, sans-serif text, generous whitespace.',
    style: {
      font: 'sans',
      roughness: 0,
      colors: { ink: '#343a40', muted: '#868e96', accent: '#4263eb', highlight: '#4263eb' },
      cardFills: ['#ffffff'],
      cardStrokes: ['#495057'],
      sizes: { title: 40, heading: 24, text: 17, label: 18, detail: 15, small: 13 },
      section: { container: 'box', fill: 'transparent', stroke: '#dee2e6', dashed: false },
      connector: { color: '#868e96', arrowhead: 'triangle' },
      components: {
        topic: C('rectangle', '#4263eb', '#4263eb', { text: '#ffffff', scale: 1.3 }),
        concept: C('rectangle', '#ffffff', '#495057'),
        step: C('rectangle', '#ffffff', '#4263eb'),
        decision: C('diamond', '#ffffff', '#4263eb'),
        start: C('ellipse', '#edf2ff', '#4263eb'),
        end: C('ellipse', '#343a40', '#343a40', { text: '#ffffff' }),
        actor: C('ellipse', '#ffffff', '#495057'),
        system: C('rectangle', '#f8f9fa', '#495057'),
        data: C('ellipse', '#f8f9fa', '#495057'),
        event: C('rectangle', '#ffffff', '#4263eb', { dashed: true }),
        tool: C('rectangle', '#edf2ff', '#4263eb'),
        external: C('rectangle', '#ffffff', '#adb5bd', { dashed: true }),
        example: C('rectangle', '#f8f9fa', '#adb5bd'),
        note: C('rectangle', '#ffffff', '#adb5bd', { dashed: true, scale: 0.9 }),
      },
    },
  },
  {
    id: 'editorial',
    name: 'Editorial',
    description: 'Quiet editorial diagram: hairlines, one orange accent',
    icon: 'minimal',
    format: 'board',
    placeholder: 'e.g. How a page request travels from the browser through the cache to the database and back',
    look: 'Editorial technical diagram, like a figure in a well-designed article: white and light-grey boxes with thin dark outlines, crisp straight lines, small rounded corners, no shadows, lots of whitespace. A serif title, sans-serif names. Colour is a signal, not decoration: everything is ink and grey except ONE or TWO focal elements in burnt orange (the topic or the step that matters most).',
    voice: 'Write like a careful technical editor: short, exact names (2–4 words), details as compact technical facts (what it stores, the protocol, the number), no filler. Mark only the one or two elements that matter most as the topic.',
    style: {
      font: 'geist',
      display: 'serif',
      roughness: 0,
      strokeWidth: 1,
      rounded: true,
      colors: { ink: '#2d3142', muted: '#4f5d75', accent: '#2d3142', highlight: '#bf4520' },
      cardFills: ['#ffffff'],
      cardStrokes: ['#2d3142'],
      sizes: { title: 48, heading: 28, text: 16, label: 16, detail: 13, small: 12 },
      spacing: { gap: 56, section: 120, pad: 16 },
      cardWidth: 14,
      section: { container: 'box', fill: '#f5f5f5', stroke: '#d9d9d9', dashed: false, underline: false },
      connector: { color: '#4f5d75', width: 1, arrowhead: 'triangle' },
      components: {
        topic: C('rectangle', '#f6e6e0', '#bf4520', { text: '#2d3142', scale: 1.25 }),
        concept: C('rectangle', '#ffffff', '#2d3142', { text: '#2d3142' }),
        step: C('rectangle', '#ffffff', '#2d3142', { text: '#2d3142' }),
        decision: C('diamond', '#ffffff', '#2d3142', { text: '#2d3142' }),
        start: C('ellipse', '#ececec', '#2d3142', { text: '#2d3142' }),
        end: C('ellipse', '#2d3142', '#2d3142', { text: '#f5f5f5' }),
        actor: C('rectangle', '#ececec', '#2d3142', { text: '#2d3142' }),
        system: C('rectangle', '#ffffff', '#2d3142', { text: '#2d3142' }),
        data: C('ellipse', '#ececec', '#4f5d75', { text: '#2d3142' }),
        event: C('rectangle', '#ffffff', '#2e5aa8', { dashed: true, text: '#2d3142' }),
        tool: C('rectangle', '#ececec', '#4f5d75', { text: '#2d3142' }),
        external: C('rectangle', '#ffffff', '#4f5d75', { dashed: true, text: '#2d3142' }),
        example: C('rectangle', '#f5f5f5', '#bfc0c0', { text: '#2d3142' }),
        note: C('rectangle', '#f5f5f5', '#bfc0c0', { text: '#4f5d75', scale: 0.9 }),
        visual: C('rectangle', 'transparent', '#bfc0c0', { dashed: true, text: '#4f5d75' }),
      },
    },
  },
];

/** Ids saved by older versions of the dialog. */
const LEGACY_IDS: Record<string, string> = { architecture: 'skairo', flowchart: 'skairo', lesson: 'nidBoard' };

export const getVisualTemplate = (id: unknown): VisualTemplate => {
  const wanted = typeof id === 'string' ? (LEGACY_IDS[id] ?? id) : '';
  return VISUAL_TEMPLATES.find(t => t.id === wanted) ?? VISUAL_TEMPLATES[0];
};

function merge<T>(base: T, over: unknown): T {
  if (!over || typeof over !== 'object' || Array.isArray(over)) return (over ?? base) as T;
  if (!base || typeof base !== 'object' || Array.isArray(base)) return over as T;
  const out = { ...base } as Record<string, unknown>;
  for (const [k, v] of Object.entries(over)) {
    if (v !== undefined) out[k] = merge((base as Record<string, unknown>)[k], v);
  }
  return out as T;
}

/** The template's style with every missing value filled from DEFAULT_STYLE. */
export function resolveStyle(t: VisualTemplate): VisualStyle {
  const s = merge(DEFAULT_STYLE, t.style);
  if (!s.cardFills.length) s.cardFills = DEFAULT_STYLE.cardFills;
  if (!s.cardStrokes.length) s.cardStrokes = DEFAULT_STYLE.cardStrokes;
  return s;
}

/**
 * The template with slides turned on or off ("Make slides" in the AI dialog), so
 * the look and the slides are separate choices. Off: a slides template becomes a
 * board. On: any template becomes 16:9 slides with an agenda; a template not made
 * for slides gets a slide sized to its text, in the proportions of Course Slides
 * (24 px text on a 1600 px slide), so small-text looks don't float in big frames.
 */
export function withSlides(t: VisualTemplate, slides: boolean): VisualTemplate {
  if (!slides) return t.format === 'slides' ? { ...t, format: 'board' } : t;
  if (t.format === 'slides') return t;
  const width = Math.round((1600 * resolveStyle(t).sizes.text) / 24);
  return {
    ...t,
    format: 'slides',
    agenda: true,
    style: { ...t.style, canvas: { width, height: Math.round((width * 9) / 16) } },
  };
}

const SHAPE_WORDS: Record<ShapeKind, string> = { rectangle: 'box', ellipse: 'ellipse', diamond: 'diamond' };

/**
 * The template as a design system, in words, for the system prompt. Generated
 * from the style, so a new template is described without extra work.
 */
export function describeTemplate(t: VisualTemplate): string {
  const s = resolveStyle(t);
  const comp = (Object.entries(s.components) as [RoleId, Component][])
    .map(([role, c]) => `${role} = ${c.dashed ? 'dashed ' : ''}${SHAPE_WORDS[c.shape]}${c.branchColor ? ' (colour per branch)' : ''}`)
    .join(', ');
  const format =
    t.format === 'page'
      ? `PAGE: a tall page read top to bottom. Sections are always stacked (arrangement is ignored); each section gets a numbered heading and should have a "text" paragraph (2–5 sentences) that teaches it, followed by a diagram when the idea benefits from one. A section may be text-only. Title + agenda + sections + takeaway.`
      : t.format === 'slides'
        ? `SLIDES: each section becomes one 16:9 slide (an intro slide with the agenda is added automatically). Keep each section to what fits on one slide (about 2–8 nodes), give it a short heading, a "text" intro of 1–2 sentences, and choose the layout that best explains that slide's idea. Arrangement is ignored.`
        : `BOARD: one free canvas. "arrangement" decides how sections sit. Section intro "text" is optional and short (1 sentence).`;
  return `SELECTED TEMPLATE: "${t.name}" — ${t.look}
Canvas format: ${format}
Available components (role → shape): ${comp}.
The template only decides colours, shapes, fonts and line style. Use only the components the content needs; how many and how they are arranged is your decision.`;
}
