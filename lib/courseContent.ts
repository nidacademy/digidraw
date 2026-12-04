/**
 * AI-written courses in the Course templates (server-safe, no Excalidraw imports).
 *
 * A library template is normally filled slot by slot: its layout is fixed and only
 * the words change (lib/templateFill.ts). The three Course templates are drawn by
 * code from content (lib/handout.ts, lib/nidStyle.ts), so here the model writes
 * that CONTENT instead: as many pages, sections, slides, terms, steps, table rows
 * and tree branches as the subject needs, and the template's own code draws it in
 * its look. The structure follows the subject; the style stays the template's.
 */
import { languageRule, type AiLanguageId, type AiLengthId } from '@/lib/aiOptions';
import { NID_SLIDE_LAYOUTS, type NidLessonContent, type NidLessonSection, type NidSlide, type NidStripContent } from '@/lib/nidContent';

export type CourseKind = 'handout' | 'lesson' | 'strip';
export const COURSE_KINDS: CourseKind[] = ['handout', 'lesson', 'strip'];

/* ------------------------------------------------------------------ */
/* Video Course Handout content                                        */
/* ------------------------------------------------------------------ */

/** A piece of a one-line sentence with its own colour (names in red, English terms in navy). */
export interface HandoutRun {
  text: string;
  color?: 'red' | 'navy';
}

export type HandoutBlock =
  /** Copper box with white text: a main section ("أسعار الخطط :"). */
  | { type: 'label'; text: string }
  /** A sub-level heading line ("- استخدام بسيط - Simple use :"), red or navy. */
  | { type: 'heading'; text: string; color?: 'red' | 'navy' }
  | { type: 'paragraph'; text: string }
  /** One short line in several colours. */
  | { type: 'line'; runs: HandoutRun[] }
  /** "Arabic - English :" term in navy (ink when nested) and its explanation; level 1–2 indents it with a dash. */
  | { type: 'term'; term: string; text: string; level?: 0 | 1 | 2 }
  /** A bulleted use case: navy term, its text and a red "مثال" line (with the example when given). */
  | { type: 'case'; term: string; text: string; example?: string }
  | { type: 'list'; items: string[] }
  /** First row is the header. */
  | { type: 'table'; rows: string[][] }
  /** A screenshot placeholder with labels pointing at parts of it. */
  | { type: 'screenshot'; label: string; callouts: string[] }
  /** A pastel tree: a root, 1–3 groups, each with its leaves. */
  | { type: 'tree'; root: string; groups: { label: string; leaves: string[] }[] }
  /** A bad prompt and a good one, with the good one's parts as tags. */
  | {
      type: 'prompt';
      badTitle: string;
      badText: string;
      badExample: string;
      goodTitle: string;
      goodText: string;
      tags: { tag: string; text: string }[];
    };

export interface HandoutPage {
  /** Short frame name ("المقدمة"); frames are numbered automatically. */
  name: string;
  blocks: HandoutBlock[];
}

export interface HandoutContent {
  /** The big name on the cover (the tool, product or subject). */
  name: string;
  logoLabel: string;
  /** Copper label above the contents list ("محتوى الدورة :"). */
  contentsLabel: string;
  /** Text of the picture placeholder beside the contents. */
  pictureLabel: string;
  /** Word before each example ("مثال"). */
  exampleWord: string;
  pages: HandoutPage[];
}

/* ------------------------------------------------------------------ */
/* Prompts                                                             */
/* ------------------------------------------------------------------ */

const PAGES: Record<AiLengthId, Record<CourseKind, string>> = {
  short: { handout: '4–5 pages', lesson: '3 sections', strip: '4 slides after the intro' },
  standard: { handout: '7–9 pages', lesson: '5 sections', strip: '6 slides after the intro' },
  detailed: { handout: '10–14 pages', lesson: '7–8 sections', strip: '8–9 slides after the intro' },
};

const COMMON = `You are writing a real course about the user's subject, to be drawn in a premade whiteboard template. The template decides the LOOK (fonts, colours, boxes); YOU decide the STRUCTURE from the content: how many pages or sections, which kinds of blocks, how many items in each list, table, tree or series. Do not copy a fixed outline: plan the course this subject needs, then write it.

PLAN FIRST: list what a learner must understand about this subject, in teaching order (what it is → why it matters → its parts or concepts → how it works or how to use it → examples → advanced use, mistakes or tips → recap). Then write.

QUALITY
- Concrete, correct and specific to the subject: real names, real features, real numbers, real examples. Never placeholders ("write here", "Tool Name") and never generic filler.
- Every item in a series covers a different point. Paragraphs are 2–4 full sentences.
- Pick the block that fits the idea: a comparison or price list → table; parts of a screen → screenshot with callouts; categories with sub-items → tree; ordered actions → steps; a concept → term with its explanation.
- Answer with JSON only.`;

const ARABIC_TERMS = `When the course is in Arabic, write technical terms as "Arabic - English" (e.g. "ذاكرة الأداة - Memory"), keeping the English part in Latin script.`;

const HANDOUT_SHAPE = `{"name":"","logoLabel":"","contentsLabel":"","pictureLabel":"","exampleWord":"","pages":[{"name":"","blocks":[BLOCK, …]}]}

BLOCK is one of (<…> marks what you write; never copy it):
{"type":"label","text":"<main section title> :"}                       – copper box, opens a page or a main part
{"type":"heading","text":"- <sub part> :","color":"red|navy"} – a sub-level heading
{"type":"paragraph","text":"2–4 sentences"}
{"type":"line","runs":[{"text":"Developed by"},{"text":"Company","color":"red"}]} – ONE short line (under 90 characters) with key names in red
{"type":"term","term":"<term> :","text":"its explanation","level":0}  – level 1 or 2 nests it under the previous term
{"type":"case","term":"<name of the use case> :","text":"what it is used for","example":"a concrete example"}
{"type":"list","items":["", ""]}
{"type":"table","rows":[["header", "header", …],["cell", …], …]}   – 2–5 columns, 3–8 rows after the header
{"type":"screenshot","label":"what screenshot to place here","callouts":["part of the screen", …]} – 1–4 callouts
{"type":"tree","root":"","groups":[{"label":"","leaves":["", …]}]}   – 1–3 groups, 2–5 leaves each, short English or Arabic words
{"type":"prompt","badTitle":"","badText":"","badExample":"","goodTitle":"","goodText":"","tags":[{"tag":"goal","text":""}, …]} – a bad and a good instruction for AI or command subjects; 3–5 tags, each tag name in English snake_case (goal, context, instructions, output_format…) whatever the course language, each text 1–3 full lines`;

function handoutPrompt(length: AiLengthId) {
  return `${COMMON}

TEMPLATE: "Video Course Handout", a printed handout that accompanies a video course: a cover with the name and an automatic contents list, then one numbered page per part of the course. Pages read like a clean document: copper section labels, navy terms each followed by a paragraph, red names inside sentences and red "مثال"/example markers, plus tables, labelled screenshots, trees and prompt examples where they help.

SIZE: ${PAGES[length].handout} (the cover is added for you; do not write it). Each page has 3–8 blocks and usually starts with a label. Use at least four different block types across the handout, and only use a table, screenshot, tree or prompt when the subject has that kind of content.

The contents list on the cover is made from the pages' labels and terms, so name them well. "name" is the subject's short name (a product, tool or topic), shown large on the cover. "logoLabel" and "pictureLabel" are short instructions for the pictures to place ("ضع شعار الأداة هنا"). "exampleWord" is the word for "Example" in the course language.

${ARABIC_TERMS}

JSON SHAPE:
${HANDOUT_SHAPE}`;
}

const LESSON_SHAPE = `{"unitLabel":"","title":"","simplyLabel":"","screenshotLabel":"","exampleLabel":"","tipLabel":"","formula":"","sections":[{"heading":"1 - …","term":"","text":"","simply":"","callouts":[""],"points":[{"term":"","text":""}],"example":"","tip":"","compare":{"left":{"title":"","items":[""]},"right":{"title":"","items":[""]}},"steps":[{"label":"","text":""}]}]}`;

function lessonPrompt(length: AiLengthId) {
  return `${COMMON}

TEMPLATE: "Lesson (vertical)", one tall lesson page in a hand-drawn course style: a unit label and title, an agenda made of the section headings, then numbered sections. Each section has a heading (a question or title, numbered "1 - …", with its key "term" shown in blue) and only the parts that suit it:
- text: an explanation paragraph; simply: the idea in one sentence (shown after simplyLabel, e.g. "ببساطة :")
- callouts: 1–3 labels pointing at a screenshot of the subject (only when there is a screen to show)
- points: 2–6 defined terms with their explanation
- compare: two columns (title + 3–5 items each) when two things are contrasted
- steps: 2–6 ordered steps with an optional line each
- example: a concrete example; tip: a practical tip or warning

SIZE: ${PAGES[length].lesson}. Use a different mix of parts in each section. Leave out the parts a section does not need (omit the key). "formula" is a one-line recap of THIS lesson in the form "A + B = C" or "A → B → C", made from its own key terms. unitLabel, simplyLabel, screenshotLabel, exampleLabel and tipLabel are short labels in the course language.

${ARABIC_TERMS}

JSON SHAPE (omit unused keys):
${LESSON_SHAPE}`;
}

const STRIP_SHAPE = `{"title":"","subtitle":"","intro":"","slides":[{"name":"","heading":"","subheading":"","text":"","layout":"${NID_SLIDE_LAYOUTS.join('|')}","root":"","items":[{"label":"","text":"","chips":[""]}]}]}`;

function stripPrompt(length: AiLengthId) {
  return `${COMMON}

TEMPLATE: "Course Strip (slides)", numbered slides side by side for a video lesson. Slide 1 (added for you) shows the title, subtitle, "intro" and the list of slide headings below it. "intro" is ONLY a short lead-in of 2–5 words ending with a colon, like "In this video:" in the course language; the slide headings are listed after it automatically. Then each slide has a short frame name, a heading, an optional English subheading and intro text, and ONE layout for its items:
- tree: "root" with 2–5 items as branches
- cards: 2–6 criteria or ideas, each with a line of text
- tools: 2–6 tools or resources, each with what it does
- chips: 2–5 categories, each with 2–5 "chips"
- steps: 3–6 ordered steps, each with an optional line
- compare: exactly 2 items (the two sides), each with 3–5 "chips" as its points
- funnel: 3–5 stages from widest to narrowest, with text beside each
- definition: "root" is the term, "text" its definition, items are 2–4 examples

SIZE: ${PAGES[length].strip}. Choose each slide's layout from its content and vary them.

${ARABIC_TERMS}

JSON SHAPE (omit unused keys):
${STRIP_SHAPE}`;
}

export function buildCoursePrompt(kind: CourseKind, language: AiLanguageId, length: AiLengthId, arabic: boolean): string {
  const prompt = kind === 'handout' ? handoutPrompt(length) : kind === 'lesson' ? lessonPrompt(length) : stripPrompt(length);
  // "Arabic - English" terms only in Arabic courses: an English course otherwise adds Arabic translations.
  const body = prompt.replace(ARABIC_TERMS, arabic ? ARABIC_TERMS : 'Write terms in the course language only; do not add translations.');
  return `${body}\n\nLANGUAGE: ${languageRule(language)} The Arabic words in the examples above only show where labels go: do not copy their language.`;
}

const LANGUAGE_NAMES: Record<AiLanguageId, string> = { auto: '', en: 'English', ar: 'Arabic', fr: 'French', es: 'Spanish' };

/**
 * The answer language, stated in the user message: the template's examples are
 * Arabic, and Flash-Lite followed them on English subjects.
 */
export function courseLanguage(language: AiLanguageId, prompt: string): string {
  if (LANGUAGE_NAMES[language]) return LANGUAGE_NAMES[language];
  if (/[؀-ۿ]/.test(prompt)) return 'Arabic';
  return 'the language of the subject above (English when it is written in English)';
}

/* ------------------------------------------------------------------ */
/* Cleaning the model's answer                                         */
/* ------------------------------------------------------------------ */

const LIMIT = { page: 16, blocks: 12, items: 10, rows: 10, cols: 5, callouts: 4, groups: 3, leaves: 6, tags: 6, sections: 10, slides: 12 };

/** A trimmed string (Persian letters turned into Arabic ones), or ''. */
function str(v: unknown, max = 600): string {
  if (typeof v !== 'string' && typeof v !== 'number') return '';
  const s = String(v).replace(/ک/g, 'ك').replace(/ی/g, 'ي').replace(/ۀ/g, 'ة').trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const strings = (v: unknown, n: number, max = 200) => arr(v).map(x => str(x, max)).filter(Boolean).slice(0, n);
const color = (v: unknown): 'red' | 'navy' | undefined => (v === 'red' || v === 'navy' ? v : undefined);

function block(raw: unknown): HandoutBlock | null {
  const b = obj(raw);
  switch (b.type) {
    case 'label':
      return str(b.text, 80) ? { type: 'label', text: str(b.text, 80) } : null;
    case 'heading':
      return str(b.text, 120) ? { type: 'heading', text: str(b.text, 120), color: color(b.color) } : null;
    case 'paragraph':
      return str(b.text, 900) ? { type: 'paragraph', text: str(b.text, 900) } : null;
    case 'line': {
      const runs = arr(b.runs)
        .map(r => ({ text: str(obj(r).text, 90), color: color(obj(r).color) }))
        .filter(r => r.text)
        .slice(0, 6);
      if (!runs.length && str(b.text)) return { type: 'paragraph', text: str(b.text, 900) };
      return runs.length ? { type: 'line', runs } : null;
    }
    case 'term': {
      const term = str(b.term, 120);
      const level = b.level === 1 || b.level === 2 ? b.level : 0;
      return term ? { type: 'term', term, text: str(b.text, 700), level } : null;
    }
    case 'case': {
      const term = str(b.term, 120);
      return term ? { type: 'case', term, text: str(b.text, 600), example: str(b.example, 300) || undefined } : null;
    }
    case 'list': {
      const items = strings(b.items, LIMIT.items, 220);
      return items.length ? { type: 'list', items } : null;
    }
    case 'table': {
      const rows = arr(b.rows)
        .map(r => strings(r, LIMIT.cols, 160))
        .filter(r => r.length)
        .slice(0, LIMIT.rows + 1);
      const cols = Math.max(0, ...rows.map(r => r.length));
      if (rows.length < 2 || cols < 2) return null;
      return { type: 'table', rows: rows.map(r => Array.from({ length: cols }, (_, i) => r[i] ?? '')) };
    }
    case 'screenshot': {
      const label = str(b.label, 120);
      return label ? { type: 'screenshot', label, callouts: strings(b.callouts, LIMIT.callouts, 40) } : null;
    }
    case 'tree': {
      const groups = arr(b.groups)
        .map(g => ({ label: str(obj(g).label, 60), leaves: strings(obj(g).leaves, LIMIT.leaves, 40) }))
        .filter(g => g.label)
        .slice(0, LIMIT.groups);
      return str(b.root, 60) && groups.length ? { type: 'tree', root: str(b.root, 60), groups } : null;
    }
    case 'prompt': {
      const tags = arr(b.tags)
        .map(t => ({ tag: str(obj(t).tag, 30).replace(/[<>/\s]+/g, '_'), text: str(obj(t).text, 400) }))
        .filter(t => t.tag && t.text)
        .slice(0, LIMIT.tags);
      if (!str(b.goodTitle) && !tags.length) return null;
      return {
        type: 'prompt',
        badTitle: str(b.badTitle, 120),
        badText: str(b.badText, 500),
        badExample: str(b.badExample, 300),
        goodTitle: str(b.goodTitle, 120),
        goodText: str(b.goodText, 500),
        tags,
      };
    }
    default:
      // A bare string or an unknown type with text: keep it as a paragraph.
      return typeof raw === 'string' && raw.trim() ? { type: 'paragraph', text: str(raw, 900) } : str(b.text) ? { type: 'paragraph', text: str(b.text, 900) } : null;
  }
}

export function sanitizeHandout(raw: unknown, rtl: boolean): HandoutContent | null {
  const c = obj(raw);
  const pages = arr(c.pages)
    .map(p => {
      const page = obj(p);
      const blocks = arr(page.blocks).map(block).filter((b): b is HandoutBlock => !!b).slice(0, LIMIT.blocks);
      const first = blocks.find(b => b.type === 'label') as { text: string } | undefined;
      const name = str(page.name, 40) || (first ? first.text.replace(/\s*:\s*$/, '') : '');
      return { name, blocks };
    })
    .filter(p => p.blocks.length)
    .slice(0, LIMIT.page);
  if (!pages.length) return null;
  return {
    name: str(c.name, 40) || pages[0].name,
    logoLabel: str(c.logoLabel, 40) || (rtl ? 'الشعار' : 'Logo'),
    contentsLabel: str(c.contentsLabel, 40) || (rtl ? 'محتوى الدورة :' : 'Course contents:'),
    pictureLabel: str(c.pictureLabel, 60) || (rtl ? 'ضع صورة هنا' : 'Place a picture here'),
    exampleWord: str(c.exampleWord, 20) || (rtl ? 'مثال' : 'Example'),
    pages,
  };
}

export function sanitizeLesson(raw: unknown, rtl: boolean): NidLessonContent | null {
  const c = obj(raw);
  const sections = arr(c.sections)
    .map((s, i): NidLessonSection | null => {
      const x = obj(s);
      let heading = str(x.heading, 120);
      if (!heading) return null;
      if (!/^\s*\d/.test(heading)) heading = `${i + 1} - ${heading}`;
      const out: NidLessonSection = { heading };
      const term = str(x.term, 60);
      if (term && heading.includes(term)) out.term = term;
      if (str(x.text)) out.text = str(x.text, 700);
      if (str(x.simply)) out.simply = str(x.simply, 200);
      const callouts = strings(x.callouts, 3, 40);
      if (callouts.length) out.callouts = callouts;
      const points = arr(x.points)
        .map(p => ({ term: str(obj(p).term, 80), text: str(obj(p).text, 400) }))
        .filter(p => p.term)
        .slice(0, 6);
      if (points.length) out.points = points;
      const cmp = obj(x.compare);
      const side = (v: unknown) => ({ title: str(obj(v).title, 60), items: strings(obj(v).items, 6, 120) });
      const left = side(cmp.left);
      const right = side(cmp.right);
      if (left.title && right.title && (left.items.length || right.items.length)) out.compare = { left, right };
      const steps = arr(x.steps)
        .map(p => (typeof p === 'string' ? { label: str(p, 60) } : { label: str(obj(p).label, 60), text: str(obj(p).text, 160) || undefined }))
        .filter(p => p.label)
        .slice(0, 6);
      if (steps.length >= 2) out.steps = steps;
      if (str(x.example)) out.example = str(x.example, 500);
      if (str(x.tip)) out.tip = str(x.tip, 400);
      return out;
    })
    .filter((s): s is NidLessonSection => !!s)
    .slice(0, LIMIT.sections);
  if (!sections.length) return null;
  return {
    unitLabel: str(c.unitLabel, 40),
    title: str(c.title, 80) || sections[0].heading,
    simplyLabel: str(c.simplyLabel, 30) || (rtl ? 'ببساطة :' : 'Simply put:'),
    screenshotLabel: str(c.screenshotLabel, 60) || (rtl ? 'ضع لقطة الشاشة هنا' : 'Place a screenshot here'),
    exampleLabel: str(c.exampleLabel, 30) || (rtl ? 'مثال :' : 'Example:'),
    tipLabel: str(c.tipLabel, 30) || (rtl ? 'ملاحظة :' : 'Tip:'),
    formula: str(c.formula, 90),
    sections,
  };
}

export function sanitizeStrip(raw: unknown, rtl: boolean): NidStripContent | null {
  const c = obj(raw);
  const slides = arr(c.slides)
    .map((s): NidSlide | null => {
      const x = obj(s);
      const heading = str(x.heading, 80);
      if (!heading) return null;
      const layout = (NID_SLIDE_LAYOUTS as readonly string[]).includes(x.layout as string) ? (x.layout as NidSlide['layout']) : 'cards';
      let items = arr(x.items)
        .map(it =>
          typeof it === 'string'
            ? { label: str(it, 60) }
            : { label: str(obj(it).label, 60), text: str(obj(it).text, 200) || undefined, chips: strings(obj(it).chips, 5, 40) },
        )
        .filter(it => it.label)
        .slice(0, 6)
        .map(it => ('chips' in it && it.chips && !it.chips.length ? { ...it, chips: undefined } : it));
      if (layout === 'compare') items = items.slice(0, 2);
      if (!items.length && layout !== 'definition') return null;
      return {
        name: str(x.name, 30) || heading.slice(0, 30),
        heading,
        subheading: str(x.subheading, 60) || undefined,
        text: str(x.text, 400) || undefined,
        layout: layout === 'compare' && items.length < 2 ? 'cards' : layout,
        root: str(x.root, 60) || undefined,
        items,
      };
    })
    .filter((s): s is NidSlide => !!s)
    .slice(0, LIMIT.slides);
  if (!slides.length) return null;
  return {
    title: str(c.title, 80) || slides[0].heading,
    subtitle: str(c.subtitle, 80),
    intro: str(c.intro, 60) || (rtl ? 'تشاهدون في هذا الفيديو :' : 'In this video:'),
    slides,
  };
}

export type CourseContent = { kind: 'handout'; content: HandoutContent } | { kind: 'lesson'; content: NidLessonContent } | { kind: 'strip'; content: NidStripContent };

export function sanitizeCourse(kind: CourseKind, raw: unknown, rtl: boolean): CourseContent | null {
  if (kind === 'handout') {
    const content = sanitizeHandout(raw, rtl);
    return content && { kind, content };
  }
  if (kind === 'lesson') {
    const content = sanitizeLesson(raw, rtl);
    return content && { kind, content };
  }
  const content = sanitizeStrip(raw, rtl);
  return content && { kind, content };
}

/** How much was written, for the "too short" check and debugging. */
export function courseSize(c: CourseContent): number {
  if (c.kind === 'handout') return c.content.pages.length;
  if (c.kind === 'lesson') return c.content.sections.length;
  return c.content.slides.length;
}

/** Fewest pages / sections / slides per length before one more request asks for additions. */
export const COURSE_MIN: Record<AiLengthId, Record<CourseKind, number>> = {
  short: { handout: 3, lesson: 2, strip: 3 },
  standard: { handout: 6, lesson: 4, strip: 5 },
  detailed: { handout: 9, lesson: 6, strip: 7 },
};
