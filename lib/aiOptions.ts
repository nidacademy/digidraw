/**
 * Options and system prompt for AI diagram generation (Dynamic Template
 * Composition). Shared by the dialog (client) and the API route (server), so
 * it has no Excalidraw imports.
 *
 * The user gives a description and picks a visual template. The prompt makes
 * the model (1) understand the content, (2) read the template as a design
 * system, (3) plan the structure, and (4) compose it, all in one JSON answer.
 * Layout and drawing are left to the app (lib/composer.ts).
 */
import { ARRANGEMENTS, LAYOUTS, LIMITS, ROLES } from '@/lib/composition';
import { describeTemplate, type VisualTemplate } from '@/lib/visualTemplates';

export type AiLanguageId = 'auto' | 'en' | 'ar' | 'fr' | 'es';
export type AiLengthId = 'short' | 'standard' | 'detailed';

/** How much the model writes. A density hint: the subject still decides the size. */
export const AI_LENGTHS: { id: AiLengthId; name: string }[] = [
  { id: 'short', name: 'Short' },
  { id: 'standard', name: 'Standard' },
  { id: 'detailed', name: 'Detailed' },
];

export const getAiLength = (id: unknown): AiLengthId =>
  AI_LENGTHS.some(l => l.id === id) ? (id as AiLengthId) : 'standard';

/**
 * Size targets per Length. Flash-Lite writes far less than asked when the
 * numbers are soft, so they are firm minimums for a broad subject; the route
 * asks for an expansion when an answer falls well short (MIN_NODES).
 */
export const LENGTH_TARGETS: Record<AiLengthId, { sections: string; nodes: string; min: number }> = {
  short: { sections: '2–3', nodes: '10–16', min: 8 },
  standard: { sections: '4–6', nodes: '24–36', min: 20 },
  detailed: { sections: '6–9', nodes: '45–70', min: 38 },
};

const LENGTH_RULES: Record<AiLengthId, string> = {
  short: `DENSITY: SHORT. ${LENGTH_TARGETS.short.sections} sections, ${LENGTH_TARGETS.short.nodes} nodes in total. The essential ideas only; a detail on the nodes that need one.`,
  standard: `DENSITY: STANDARD. ${LENGTH_TARGETS.standard.sections} sections, ${LENGTH_TARGETS.standard.nodes} nodes in total (each section 4–8 nodes). Every node except hubs has a detail.`,
  detailed: `DENSITY: DETAILED — the user wants a RICH, COMPLETE board. ${LENGTH_TARGETS.detailed.sections} sections, ${LENGTH_TARGETS.detailed.nodes} nodes in total (each section 6–10 nodes). This is a minimum, not a maximum: an answer under ${LENGTH_TARGETS.detailed.min} nodes FAILS.
Every node has a detail. Every section has an intro "text" of 1–2 sentences. Cover the subject from every angle a full course lesson would: definition and key concepts, how it works (process), types or components, real examples and tools, comparison or evolution, benefits, risks and common mistakes, practical tips.`,
};

export const AI_LANGUAGES: { id: AiLanguageId; name: string }[] = [
  { id: 'auto', name: 'Same as my description' },
  { id: 'en', name: 'English' },
  { id: 'ar', name: 'العربية (Arabic)' },
  { id: 'fr', name: 'Français (French)' },
  { id: 'es', name: 'Español (Spanish)' },
];

const LANGUAGE_RULES: Record<AiLanguageId, string> = {
  auto: 'Write all the text in the same language as the description.',
  en: 'Write all the text in English.',
  ar: 'Write all the text in correct Modern Standard Arabic, with Arabic letters only (ك ي ى, never Persian ک ی). Keep product names in Latin script (n8n, ChatGPT). Write technical terms as "Arabic name - English term" in labels (e.g. "التعلم الآلي - Machine Learning"); never an English-only label.',
  fr: 'Write all the text in French. Keep product names and common technical terms (API, Docker) as they are.',
  es: 'Write all the text in Spanish. Keep product names and common technical terms (API, Docker) as they are.',
};

/** The writing-language rule for one language choice (also used by the template filler). */
export const languageRule = (id: AiLanguageId) => LANGUAGE_RULES[id];

export const getAiLanguage = (id: unknown): AiLanguageId =>
  AI_LANGUAGES.some(l => l.id === id) ? (id as AiLanguageId) : 'auto';

/** Lay the diagram out right-to-left: Arabic chosen, or "auto" with an Arabic description. */
export const isRtl = (language: AiLanguageId, prompt: string) =>
  language === 'ar' || (language === 'auto' && /[؀-ۿ]/.test(prompt));

/*
 * The JSON shape is given in the prompt instead of a strict response schema:
 * with a schema, Flash-Lite loops on long Arabic text until the token limit.
 * The route cleans the answer with sanitizeComposition.
 */
const SHAPE = `{"analysis":{"subject":"","audience":"","keyIdeas":[""],"relations":""},"plan":"","title":"","kicker":"","subtitle":"","arrangement":"${ARRANGEMENTS.join('|')}","sections":[{"id":"","icon":"","title":"","term":"","text":"","layout":"${LAYOUTS.join('|')}","direction":"horizontal|vertical","nodes":[{"id":"","role":"","icon":"","label":"","detail":"","parent":""}]}],"edges":[{"from":"","to":"","label":"","dashed":false}],"takeaway":""}`;

const PRINCIPLES = `You are an expert information designer and teacher. You turn the user's subject into ONE clear, editable whiteboard diagram.

THE DIVISION OF WORK
1. The user's description decides the CONTENT.
2. The selected template decides only the VISUAL STYLE. It is a design system (colours, shapes per role, fonts, line style), NOT a layout to copy: it has no fixed number of boxes or sections, and no fixed structure.
3. YOU decide the STRUCTURE: which kinds of diagram to use, how many sections and nodes, what is grouped together and what connects to what.
Never fill placeholders. Never force the subject into the same shape every time: different subjects must give different compositions.

WORK IN THIS ORDER (write each step into the JSON, in this order)
1. "analysis": understand the subject before drawing. What it really is, who it is for, the key ideas a viewer must understand (expand the title into the real concepts an expert would cover — do not just repeat it), and how they relate: sequence, hierarchy, cause and effect, parts of a whole, comparison, cycle, evolution in time, system of interacting parts.
2. "plan": one or two sentences: the structure you chose for each group of ideas and why it fits, and how the sections are arranged.
3. The composition: title, sections, nodes, edges.

SIZE
Follow the DENSITY rule below: it sets the number of sections and nodes. Reach it with real content (more concepts, steps, examples, tools, mistakes, tips), never with filler. A very narrow subject may stay a little below it. Limits: at most ${LIMITS.sections} sections, ${LIMITS.nodesPerSection} nodes per section, ${LIMITS.nodes} nodes in total.

COMPOSE, DON'T FRAGMENT
- Prefer fewer, fuller sections: each section holds 3–12 nodes. NEVER split one process, system or hierarchy into several sections of 1–2 nodes: draw the whole process as ONE flow section (or the whole system as ONE network section).
- When the subject is a concept, technology or system, one section explains HOW IT WORKS as a flow (inputs → steps → outputs, with the real mechanism, e.g. data → training → model → prediction → feedback).
- A strong educational diagram usually combines a core structure (the process, system or hierarchy at the heart of the subject) with 1–3 supporting sections that use OTHER layouts: key concepts or components (cards), types (tree), options (compare), stages over time (timeline), tools, examples, tips.
- Inside a section, use edges and parents generously so the relationships are visible; every decision node has 2 or more outgoing edges labelled with the answers (Yes / No…).

SECTIONS AND THEIR LAYOUTS
A section is one group of related ideas drawn with one layout. Choose each section's layout from how ITS ideas relate (sections can and usually should differ):
- flow: an ordered process or pipeline, one step after another. Branches and loops are allowed through edges (decisions with labelled Yes/No edges). Give edges in order; "direction" horizontal or vertical.
- tree: a hierarchy or classification (category → subcategories). One root; every other node has "parent".
- mindmap: one central idea with branches and sub-branches. One hub node (role topic) without parent; the others use "parent".
- radial: a central concept surrounded by its parts, factors or pillars. One hub (role topic); the others have parent = hub.
- cycle: a loop that repeats (lifecycle, feedback loop). Nodes in order; the app closes the loop.
- timeline: events or phases in time order (label = date or phase name, detail = what happens).
- compare: 2–4 options side by side. One header node per option (no parent), its points as children (parent = header), the same aspects in the same order in every column.
- cards: a set of parallel items with no order (criteria, benefits, tools, types). Give each a detail.
- network: a system of interacting components with many-to-many links (users, apps, services, data, external systems). Use edges with short labels (what flows).

ARRANGEMENT of the sections on a board: stack (top to bottom; core structure first), row (side by side), grid (several independent groups), flow (only when each section is a substantial phase that follows the previous one; arrows are drawn between them), hub (the sections are branches of the title).

NODES
- role = what the node IS: ${ROLES.join(', ')}. topic = the central subject of a section (mindmap/radial hub); visual = a placeholder for a screenshot, photo or illustration that would help (label says what to show).
- label: the name, at most 5 words, no sentence. Use "\\n" only for a necessary second line.
- detail: optional, one short concrete sentence (max ~18 words) that teaches something. Use it where the viewer needs an explanation; skip it for self-explanatory nodes.
- icon: ONE emoji that pictures the node (🧠 concept, 🗄️ data, ⚙️ process, 🛒 shop, ⚠️ risk, 💡 tip…). Give every node and every section an icon; pick a fitting, specific one, not the same emoji everywhere.
- ids: short unique ASCII slugs across the whole diagram. parent: same section only.

CONTENT QUALITY
- Be accurate. A sub-type or subset is a CHILD of its parent (parent field, or an edge from it), never its sibling: e.g. Deep Learning is part of Machine Learning, not beside it. Edge labels must state the true relation ("part of", "uses", "produces"), not a vague or wrong one.
- A section title says exactly what the section shows; a section called "applications" holds applications, not a process.
- Every detail adds NEW, concrete information (a fact, an example, a number, a tool). Never restate the label or the section title, never generic phrases ("indispensable applications", "the main specialities"), never the same sentence twice on the board.
- If some nodes of a section connect to a hub, all the comparable nodes do.
- flow, cycle and network sections always come with their edges (a network without edges is not a network).
- Label format is the same everywhere on the board. Spell every word correctly.

EDGES
Only meaningful relationships (data flow, cause, dependency, next step, between sections too). Short labels (a verb or what flows), only when they add meaning. "dashed": true for optional, asynchronous or indirect links. Do not repeat a parent link as an edge.

Section "title": short, in the template's tone; "term": the key word of the title shown highlighted (copied exactly). "kicker": optional small label above the title (e.g. "Unit 2 :"). "takeaway": optional one-line recap or formula (e.g. "Workflow = Trigger + Nodes + Output").
If the description explicitly asks for a kind of diagram (flowchart, mind map, timeline…), use it.`;

const IMAGE_RULES = `PICTURES: this board can show real pictures. Add 1–3 nodes with role "visual" where a photo or illustration really helps understanding (an example, a product, a place, a screen), each with "image": a short ENGLISH description of the picture (e.g. "server rack in a data center"), even when the board is in another language. Never more than one visual per section.`;

export interface PromptOptions {
  /** A picture provider is set up: ask for visual nodes with an image description. */
  images?: boolean;
  /**
   * The description is text selected in a document, to be drawn as it is
   * (documents' "Turn into a diagram"), optionally as one kind of diagram.
   */
  fromText?: { layout?: string };
}

const LAYOUT_NAMES: Record<string, string> = {
  flow: 'a flowchart (steps in order, arrows between them)',
  mindmap: 'a mind map (the main idea in the middle, branches around it)',
  timeline: 'a timeline (events or stages in time order)',
  cycle: 'a cycle (stages that loop back to the start)',
  cards: 'cards (one box per idea, no arrows)',
  compare: 'a comparison (the things compared side by side, their points under each)',
  tree: 'a tree (a hierarchy: the whole, its parts, their parts)',
};

function fromTextRules(o: NonNullable<PromptOptions['fromText']>): string {
  const kind = o.layout && LAYOUT_NAMES[o.layout] ? `Draw it as ${LAYOUT_NAMES[o.layout]}: use layout "${o.layout}" for every section.` : 'Pick the layout that fits the text best.';
  return `FROM THE USER'S TEXT: the description is a passage the user selected in their document. Turn THIS text into a diagram:
- Use only its ideas, in its words (shortened into labels); never add topics, examples or facts that are not in it.
- One section is usually enough; use two or three only when the text clearly has distinct parts. ${kind}
- A short "title" from the text; no kicker, subtitle or takeaway.
- NUMBERS: when the text gives a number for an item (amount, percentage, count, price), the node MUST also carry it as "value", a plain JSON number without unit or separators, e.g. {"id":"q1","role":"step","label":"Q1: organic search","value":12000}. Keep the number in the label too. Only do this when several items carry the SAME kind of number that can be compared on one chart (sales per quarter, share per group, users per year); never for unrelated numbers such as "15 grams" and "93 degrees".
- Answer in the language of the text.`;
}

export function buildSystemPrompt(template: VisualTemplate, language: AiLanguageId, length: AiLengthId = 'standard', options: PromptOptions = {}): string {
  return `${PRINCIPLES}

${describeTemplate(template)}
${template.voice ? `\nTONE: ${template.voice}\n` : ''}
${LENGTH_RULES[length]}
${options.images ? `${IMAGE_RULES}\n` : ''}${options.fromText ? `${fromTextRules(options.fromText)}\n` : ''}LANGUAGE: ${LANGUAGE_RULES[language]} Keep the JSON keys and the values of role, layout, arrangement and direction in English.
Never repeat yourself; stop each sentence as soon as the idea is stated.

Answer with JSON only, shaped like this (leave out optional fields you don't use):
${SHAPE}`;
}
