/**
 * AI Pen: writes content (headings, paragraphs, lists, definitions, cards) into
 * a place on the board. Server-safe: the request/answer format, the prompt and
 * the clean-up. The browser side (context, style, layout) is lib/penLayout.ts.
 */

export type PenFormat = 'auto' | 'paragraph' | 'bullets' | 'numbered' | 'definition' | 'cards' | 'heading';

export const PEN_FORMATS: { id: PenFormat; name: string }[] = [
  { id: 'auto', name: 'Auto' },
  { id: 'paragraph', name: 'Paragraph' },
  { id: 'bullets', name: 'Bullets' },
  { id: 'numbered', name: 'Steps' },
  { id: 'definition', name: 'Definition' },
  { id: 'cards', name: 'Cards' },
  { id: 'heading', name: 'Heading' },
];

export type PenBlock =
  | { type: 'heading'; text: string; term?: string }
  | { type: 'paragraph'; text: string }
  | { type: 'bullets'; items: string[] }
  | { type: 'numbered'; items: string[] }
  | { type: 'definition'; term: string; text: string }
  | { type: 'cards'; items: { title: string; text: string }[] };

/**
 * What the pen does with the selection: rewrite it, or add new content next to it.
 * "auto" lets the model decide from the instruction ("make it longer" → replace,
 * "add an example" → add).
 */
export type PenAction = 'add' | 'replace';
export type PenModeChoice = 'auto' | PenAction;

/** What the editor sends with a pen prompt. */
export interface PenRequest {
  prompt: string;
  format: PenFormat;
  mode: PenModeChoice;
  /** The selected text is the label of one shape (a rewrite goes back inside the shape). */
  inShape?: boolean;
  /** Text the user selected (the thing to continue, rewrite or explain). */
  selected?: string;
  /** Name of the frame (slide/section) the target sits in. */
  frame?: string;
  /** Other text around the target, for tone, language and to avoid repeating it. */
  nearby?: string;
  board?: string;
  /** Rough room for NEW content, in words (only used when no length is chosen). */
  words?: number;
  /** How long new content should be. */
  length: PenLength;
  /** Where the text goes: a whiteboard (AI Pen) or a document (Documents' AI). */
  surface: 'board' | 'document';
}

export type PenLength = 'short' | 'medium' | 'long' | 'xl';

/** Firm word targets: Flash-Lite writes far less than soft ranges ask for. */
export const PEN_LENGTHS: { id: PenLength; name: string; words: number }[] = [
  { id: 'short', name: 'Short', words: 40 },
  { id: 'medium', name: 'Medium', words: 100 },
  { id: 'long', name: 'Long', words: 220 },
];
/** Documents are for long, detailed writing: much bigger targets than the board. */
export const DOC_LENGTHS: { id: PenLength; name: string; words: number }[] = [
  { id: 'short', name: 'Short', words: 150 },
  { id: 'medium', name: 'Medium', words: 400 },
  { id: 'long', name: 'Long', words: 800 },
  { id: 'xl', name: 'In depth', words: 1500 },
];
export const lengthsFor = (surface: PenRequest['surface']) => (surface === 'document' ? DOC_LENGTHS : PEN_LENGTHS);
export const penLengthWords = (l: PenLength, surface: PenRequest['surface'] = 'board') => {
  const list = lengthsFor(surface);
  return (list.find(x => x.id === l) ?? list[1]).words;
};

export const PEN_LIMITS = { prompt: 1500, selected: 4000, nearby: 3000, frame: 200, board: 200 };
/** A document can send a long selection to rewrite and more of the text around the cursor. */
const DOC_LIMITS = { ...PEN_LIMITS, prompt: 3000, selected: 16000, nearby: 8000 };

const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : undefined);

export function readPenRequest(body: unknown): PenRequest | null {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const surface: PenRequest['surface'] = b.surface === 'document' ? 'document' : 'board';
  const limits = surface === 'document' ? DOC_LIMITS : PEN_LIMITS;
  const prompt = clip(b.prompt, limits.prompt);
  if (!prompt) return null;
  const format = PEN_FORMATS.some(f => f.id === b.format) ? (b.format as PenFormat) : 'auto';
  const selected = clip(b.selected, limits.selected) || undefined;
  // Without selected text there is nothing to rewrite.
  const mode: PenModeChoice = !selected ? 'add' : b.mode === 'replace' || b.mode === 'add' ? b.mode : 'auto';
  const words = typeof b.words === 'number' && Number.isFinite(b.words) ? Math.max(5, Math.min(600, Math.round(b.words))) : undefined;
  return {
    prompt,
    format,
    mode,
    inShape: b.inShape === true && !!selected,
    selected,
    frame: clip(b.frame, PEN_LIMITS.frame) || undefined,
    nearby: clip(b.nearby, limits.nearby) || undefined,
    board: clip(b.board, PEN_LIMITS.board) || undefined,
    words,
    length: lengthsFor(surface).some(l => l.id === b.length) ? (b.length as PenLength) : 'medium',
    surface,
  };
}

/** Instructions that clearly mean "change the selected text" (English, Arabic, French, Spanish). */
const REWRITE_WORDS =
  /\b(longer|shorter|expand|extend|lengthen|elaborate|rewrite|rephrase|reword|simplif|summari[sz]e|shorten|condense|translate|fix|correct|improve|polish|edit|make it|turn (it|this) into|convert)\b|أطول|اطول|طوّل|وسّع|أكمل الفقرة|اختصر|لخص|لخّص|أعد صياغة|اعد صياغة|أعد كتابة|اعد كتابة|بسّط|ترجم|صحّح|حسّن|عدّل|allonge|raccourcis|reformule|traduis|corrige|simplifie|alarga|acorta|reescribe|traduce|corrige|simplifica/i;

/** The model's choice, or a guess from the instruction when it gave none. */
export function resolveAction(r: PenRequest, answer: unknown): PenAction {
  if (r.mode !== 'auto') return r.mode;
  const a = (answer as { action?: unknown })?.action;
  if (a === 'replace' || a === 'add') return a;
  return REWRITE_WORDS.test(r.prompt) ? 'replace' : 'add';
}

const SHAPE = `{"action":"add|replace","blocks":[
 {"type":"heading","text":"","term":""},
 {"type":"paragraph","text":""},
 {"type":"bullets","items":[""]},
 {"type":"numbered","items":[""]},
 {"type":"definition","term":"","text":""},
 {"type":"cards","items":[{"title":"","text":""}]}
]}`;

const FORMAT_RULE: Record<PenFormat, string> = {
  auto: 'FORMAT: choose the block types that fit the instruction. When rewriting, keep the kind of content SELECTED is (a paragraph stays a paragraph, a list stays a list) unless the instruction asks for another form.',
  paragraph: 'FORMAT: paragraph blocks only.',
  bullets: 'FORMAT: one bullets block, optionally after one heading if the instruction asks for a title.',
  numbered: 'FORMAT: one numbered block of ordered steps, optionally after one heading if the instruction asks for a title.',
  definition: 'FORMAT: definition blocks: the term, then a full explanation (what it is, how it works, why it matters, a short example), as long as LENGTH asks. Split a long explanation into several sentences.',
  cards: 'FORMAT: one cards block (a short title + text per card).',
  heading: 'FORMAT: one heading block only.',
};

const countWords = (t?: string) => (t ? t.split(/\s+/).filter(Boolean).length : 0);

function modeRule(r: PenRequest): string {
  const n = countWords(r.selected);
  const rewrite = `REPLACE: your blocks REPLACE the SELECTED text (${n} words) in the ${r.surface}. Rewrite it as the instruction asks. Keep everything the instruction doesn't ask to change.
  - "longer / expand / more detail" → clearly longer: about twice as long (or the length asked), adding real explanation and examples, not filler.
  - "shorter / summarize" → clearly shorter.${r.inShape ? '\n  - SELECTED is the label of one shape: keep it compact (a few lines) unless the instruction asks for more; the shape grows to fit.' : ''}`;
  const add = `ADD: your blocks are ADDED next to the selected content as NEW content. Do not repeat what is already in the ${r.surface}; write exactly what the instruction asks for.`;
  if (r.mode === 'replace') return `TASK: ${rewrite}`;
  if (r.mode === 'add') return `TASK: ${add}`;
  return `TASK: decide from the INSTRUCTION what the user wants, and set "action":
- "replace" when the instruction changes the SELECTED text itself (make it longer/shorter, rewrite, simplify, translate, fix, turn it into a list…). ${rewrite}
- "add" when it asks for new content (add an example, write the next point, add steps, explain more below…). ${add}`;
}

export function buildPenSystemPrompt(r: PenRequest): string {
  const target = penLengthWords(r.length, r.surface);
  const room = `LENGTH (required)
- NEW content (ADD): write about ${target} words in total (between ${Math.round(target * 0.8)} and ${Math.round(target * 1.3)}). This is a firm target: count your words. Reach it with real content (explanation, details, examples), never filler.
- REWRITE (REPLACE): follow the instruction relative to SELECTED (longer, shorter…); a plain rewrite keeps about the same length.
- A length written in the INSTRUCTION wins over this.`;
  const doc = r.surface === 'document';
  const depth = doc
    ? `\n\nDEPTH (document)
- This is a document for reading and study, not a slide: write full, detailed, well-explained content.
- Paragraphs: 3–6 complete sentences each, explaining the why and the how, with concrete examples, numbers or cases where they fit.
- ${target >= 600 ? `About ${target} words is a lot: organise it into sections, each a heading block followed by 2–4 paragraphs and/or a list. Cover the topic thoroughly (what it is, how it works, examples, common mistakes, tips or practical steps, a short conclusion) as fits the instruction.` : 'Use a heading only when the content has distinct parts.'}
- List items are full sentences that explain the point, not fragments.
- Never pad with repetition or vague filler; every sentence adds information.`
    : '';
  const intro = doc
    ? `You are the AI writer of a document editor (like Google Docs) used to write notes, research, lesson plans and to organise ideas.
The user puts the cursor in a document (or selects text) and gives an INSTRUCTION. Your blocks are inserted directly into the document.`
    : `You are the AI Pen of a whiteboard app used for online course lessons and software architecture boards.
The user points at a place on the board and gives an INSTRUCTION. Your text is placed directly on the board.`;
  const where = doc ? 'document' : 'board';
  return `${intro}

PRIORITY
1. The INSTRUCTION is the most important thing: do exactly what it asks — content, length, number of items, format, tone and language. Never ignore or water down a part of it.
2. Then the ${where} context (SELECTED, FRAME, NEARBY): stay on its subject, level and language.
3. The style defaults below apply only where the instruction says nothing.

${modeRule(r)}

${FORMAT_RULE[r.format]}

LANGUAGE
- Write in the language of the ${where} content (SELECTED, then NEARBY, FRAME). With no ${where} content, use the language of the instruction. If the instruction names a language, use that.
- In Arabic (or any non-English) text keep the technical terms of THIS topic in English as they are, like a bilingual course.
- Stay strictly on the topic of the INSTRUCTION and the ${where}; never bring in unrelated technologies or examples.
- Use Arabic letters, never Persian ones (ك not ک, ي not ی).

STYLE DEFAULTS
- Plain text only: no Markdown (#, **, backticks), no emoji, no bullet characters or numbers inside list items (the ${doc ? 'editor' : 'board'} draws them).
- ${doc ? 'Clear, well-organised writing; use headings and lists where they help the reader.' : 'Clear teaching style.'} A paragraph may hold as many sentences as the content needs; put line breaks (\\n) between paragraphs, or use separate paragraph blocks.
- headings: short. "term" is an optional part of the heading text to highlight (the English term, for instance); it must appear inside "text".
- list items: one idea each; with a long LENGTH, use more items and a full sentence per item.

${room}${depth}

Answer with JSON only, in this shape (use only the block types you need, in reading order):
${SHAPE}`;
}

/**
 * The language a document answer must use: that of the selected text, else the
 * text around the cursor, else the title, else the instruction. Said outright,
 * because light models otherwise drift (an empty English page came back in Arabic).
 */
function documentLanguage(r: PenRequest): string {
  const letters = (t?: string) => (t ?? '').replace(/\[(cursor|…selected text…)\]/g, '').replace(/[^\p{L}]+/gu, ' ').trim();
  const source = [r.selected, r.nearby, r.board, r.prompt].map(letters).find(t => t.split(' ').length >= 2) ?? letters(r.prompt);
  if (/[\u0600-\u06ff]/.test(source)) return 'Arabic (keep the technical terms of the topic in English)';
  return `the language of this text: "${source.slice(0, 120)}" (unless the INSTRUCTION names another language)`;
}

export function buildPenUserPrompt(r: PenRequest): string {
  const parts = [`INSTRUCTION:\n${r.prompt}`];
  if (r.surface === 'document') parts.push(`ANSWER LANGUAGE: ${documentLanguage(r)}`);
  if (r.selected) parts.push(`SELECTED${r.inShape ? ' (label of one shape)' : ''}:\n${r.selected}`);
  if (r.frame) parts.push(`FRAME (section title):\n${r.frame}`);
  const doc = r.surface === 'document';
  if (r.nearby) parts.push(doc ? `NEARBY (document text around the cursor):\n${r.nearby}` : `NEARBY (other text on this part of the board):\n${r.nearby}`);
  if (r.board) parts.push(`${doc ? 'DOCUMENT' : 'BOARD'} TITLE:\n${r.board}`);
  parts.push(`Remember: follow the INSTRUCTION exactly. ${r.mode === 'auto' ? 'Set "action" first.' : ''}`);
  return parts.join('\n\n');
}

/* ------------------------------ Clean-up ------------------------------ */

const PERSIAN: Record<string, string> = { 'ک': 'ك', 'ی': 'ي', 'ۀ': 'ة' };

function cleanText(v: unknown, max = 600): string {
  if (typeof v !== 'string') return '';
  return v
    .replace(/[کیۀ]/g, c => PERSIAN[c])
    .replace(/\*\*|__|`/g, '')
    .replace(/^\s*(#+|[-*•·▪●]|\d+[.)])\s+/gm, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

const list = (v: unknown, max: number, chars = 400) =>
  (Array.isArray(v) ? v : [])
    .map(x => cleanText(typeof x === 'string' ? x : (x as { text?: unknown })?.text, chars))
    .filter(Boolean)
    .slice(0, max);

/** Turn a model answer into safe blocks (unknown types dropped, sizes capped). */
/** How much one answer may hold: a document takes long, sectioned content. */
const BLOCK_CAPS = {
  board: { blocks: 16, items: 15, item: 400, paragraph: 3000, cards: 6 },
  document: { blocks: 80, items: 30, item: 900, paragraph: 8000, cards: 12 },
};

export function sanitizePenBlocks(raw: unknown, surface: PenRequest['surface'] = 'board'): PenBlock[] {
  const cap = BLOCK_CAPS[surface];
  const r = (raw && typeof raw === 'object' ? raw : {}) as { blocks?: unknown };
  const input = Array.isArray(r.blocks) ? r.blocks : Array.isArray(raw) ? raw : [];
  const out: PenBlock[] = [];
  for (const b of input.slice(0, cap.blocks)) {
    const o = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>;
    switch (o.type) {
      case 'heading': {
        const text = cleanText(o.text, 160);
        const term = cleanText(o.term, 80);
        if (text) out.push({ type: 'heading', text, term: term && text.includes(term) && term !== text ? term : undefined });
        break;
      }
      case 'paragraph': {
        const text = cleanText(o.text, cap.paragraph);
        if (text) out.push({ type: 'paragraph', text });
        break;
      }
      case 'bullets':
      case 'numbered': {
        const items = list(o.items, cap.items, cap.item);
        if (items.length) out.push({ type: o.type, items });
        break;
      }
      case 'definition': {
        const term = cleanText(o.term, 120);
        const text = cleanText(o.text, surface === 'document' ? 4000 : 1200);
        if (term && text) out.push({ type: 'definition', term, text });
        else if (text || term) out.push({ type: 'paragraph', text: text || term });
        break;
      }
      case 'cards': {
        const items = (Array.isArray(o.items) ? o.items : [])
          .map(c => {
            const x = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
            return { title: cleanText(x.title, 100), text: cleanText(x.text, cap.item) };
          })
          .filter(c => c.title || c.text)
          .slice(0, cap.cards);
        if (items.length) out.push({ type: 'cards', items });
        break;
      }
    }
  }
  return out;
}

/** Number of words in the blocks. */
export function countBlockWords(blocks: PenBlock[]): number {
  return blocksToPlainText(blocks).split(/\s+/).filter(Boolean).length;
}

/** All text of the blocks as plain lines (for writing inside a shape). */
export function blocksToPlainText(blocks: PenBlock[]): string {
  return blocks
    .map(b => {
      switch (b.type) {
        case 'heading':
        case 'paragraph':
          return b.text;
        case 'bullets':
          return b.items.map(i => `• ${i}`).join('\n');
        case 'numbered':
          return b.items.map((i, n) => `${n + 1}. ${i}`).join('\n');
        case 'definition':
          return `${b.term}: ${b.text}`;
        case 'cards':
          return b.items.map(c => [c.title, c.text].filter(Boolean).join(': ')).join('\n');
      }
    })
    .join('\n');
}

/* ---------------------------- Quick actions ---------------------------- */

/**
 * One-click actions in the pen's prompt bar. The instructions are in English; the
 * answer still follows the board's language (see LANGUAGE in the system prompt).
 * `text` actions need selected text; `area` actions work on a frame, shape or drawn box.
 */
export interface PenPreset {
  id: string;
  label: string;
  /** Tooltip. */
  hint: string;
  prompt: string;
  mode: PenAction;
  format: PenFormat;
}

export const PEN_PRESETS_TEXT: PenPreset[] = [
  { id: 'expand', label: 'Expand', hint: 'Rewrite it about twice as long', mode: 'replace', format: 'auto',
    prompt: 'Make the selected text longer: about twice as long, with more explanation and a concrete example. Keep its meaning and its form (a paragraph stays a paragraph, a list stays a list).' },
  { id: 'shorten', label: 'Shorten', hint: 'Rewrite it shorter', mode: 'replace', format: 'auto',
    prompt: 'Make the selected text clearly shorter, keeping only the essential idea.' },
  { id: 'simplify', label: 'Simplify', hint: 'Rewrite it in simpler words', mode: 'replace', format: 'auto',
    prompt: 'Rewrite the selected text in simpler words that a beginner understands. Same length or a little shorter.' },
  { id: 'bullets', label: 'Bullets', hint: 'Turn it into bullet points', mode: 'replace', format: 'bullets',
    prompt: 'Turn the selected text into clear bullet points, one idea per point.' },
  { id: 'translate', label: 'Translate', hint: 'Translate it', mode: 'replace', format: 'auto',
    prompt: 'Translate the selected text.' },
  { id: 'fix', label: 'Fix', hint: 'Fix spelling and grammar only', mode: 'replace', format: 'auto',
    prompt: 'Fix spelling, grammar and punctuation in the selected text. Change nothing else.' },
  { id: 'explain', label: 'Explain', hint: 'Add an explanation below', mode: 'add', format: 'auto',
    prompt: 'Explain the selected content more clearly for a student: what it means and why it matters. Do not repeat it word for word.' },
  { id: 'example', label: 'Example', hint: 'Add a real-world example below', mode: 'add', format: 'auto',
    prompt: 'Add one concrete, real-world example of the selected idea.' },
  { id: 'more', label: 'Add more', hint: 'Continue with more points below', mode: 'add', format: 'auto',
    prompt: 'Add more content that continues the selected content (new points or the next ideas), without repeating what is already there. Use the same form as the selected content.' },
  { id: 'summary', label: 'Summarize', hint: 'Add a short summary below', mode: 'add', format: 'paragraph',
    prompt: 'Write a short summary (one or two sentences) of the selected content.' },
];

/** For a selected title or short term: write about the topic, or rework the title itself. */
export const PEN_PRESETS_TOPIC: PenPreset[] = [
  { id: 'definition', label: 'Definition', hint: 'A full definition below', mode: 'add', format: 'definition',
    prompt: 'Write a complete definition of the selected topic: what it is, how it works, why it matters, and a short example.' },
  { id: 'explain', label: 'Explain', hint: 'Explain the topic below', mode: 'add', format: 'auto',
    prompt: 'Explain the selected topic clearly for a student: what it is, how it works and why it matters, with an example.' },
  { id: 'points', label: 'Key points', hint: 'The key points as bullets', mode: 'add', format: 'bullets',
    prompt: 'Write the key points of the selected topic.' },
  { id: 'steps', label: 'Steps', hint: 'Ordered steps', mode: 'add', format: 'numbered',
    prompt: 'Write the steps of the selected topic or process, in order.' },
  { id: 'example', label: 'Example', hint: 'A real-world example', mode: 'add', format: 'auto',
    prompt: 'Write a concrete, real-world example of the selected topic, explained.' },
  { id: 'intro', label: 'Intro', hint: 'An introduction paragraph', mode: 'add', format: 'paragraph',
    prompt: 'Write an introduction to the selected topic for the start of a lesson.' },
  { id: 'rephrase', label: 'Rephrase', hint: 'Rewrite the title', mode: 'replace', format: 'heading',
    prompt: 'Rephrase the selected title: same meaning, clearer and more engaging, about the same length.' },
  { id: 'translate', label: 'Translate', hint: 'Translate it', mode: 'replace', format: 'auto',
    prompt: 'Translate the selected text.' },
];

/** Selected text this short is a title or term, not a paragraph. */
export const isTopicText = (t?: string) => !!t && t.split(/\s+/).filter(Boolean).length <= 8 && !/[.!?؟。]\s*\S/.test(t);

export const PEN_PRESETS_AREA: PenPreset[] = [
  { id: 'intro', label: 'Intro', hint: 'A short introduction', mode: 'add', format: 'auto',
    prompt: 'Write a short introduction for this part of the board.' },
  { id: 'explain', label: 'Explain', hint: 'Explain the topic', mode: 'add', format: 'auto',
    prompt: 'Explain the topic of this part of the board clearly for a student: what it is and why it matters.' },
  { id: 'points', label: 'Key points', hint: 'The key points as bullets', mode: 'add', format: 'bullets',
    prompt: 'Write the key points of this topic.' },
  { id: 'steps', label: 'Steps', hint: 'Ordered steps', mode: 'add', format: 'numbered',
    prompt: 'Write the steps of this process, in order.' },
  { id: 'example', label: 'Example', hint: 'A real-world example', mode: 'add', format: 'auto',
    prompt: 'Write one concrete, real-world example for this topic.' },
  { id: 'definition', label: 'Definition', hint: 'Define the main term', mode: 'add', format: 'definition',
    prompt: 'Define the main term of this topic.' },
  { id: 'summary', label: 'Summary', hint: 'Sum it up in 1–2 sentences', mode: 'add', format: 'paragraph',
    prompt: 'Summarize this part of the board in one or two sentences.' },
];

/** The instruction sent for a quick action, with the language for Translate and the user's extra words. */
export function presetPrompt(p: PenPreset, rtl: boolean, extra: string): string {
  const base =
    p.id === 'translate'
      ? rtl
        ? 'Translate the selected text to English. The answer must be in English.'
        : 'Translate the selected text to Arabic (keep technical terms in English). The answer must be in Arabic.'
      : p.prompt;
  const more = extra.trim();
  return more ? `${base}\nExtra details from the user: ${more}` : base;
}

/** Documents' AI with nothing selected: write at the cursor, using the document around it. */
export const PEN_PRESETS_DOC: (PenPreset & { tasks?: boolean; minLength?: PenLength })[] = [
  { id: 'draft', label: 'Full draft', hint: 'A complete, detailed document (Long or more)', mode: 'add', format: 'auto', minLength: 'long',
    prompt: 'Write a complete, detailed document on the topic of this document (its title, the instruction and NEARBY): a short introduction, then several sections, each with a heading and detailed paragraphs (and lists where they help), with concrete examples, and a conclusion.' },
  { id: 'continue', label: 'Continue writing', hint: 'Carry on from the cursor', mode: 'add', format: 'auto',
    prompt: 'Continue writing from where the text before the cursor stops (NEARBY), in the same style, form and language. Do not repeat what is already written.' },
  { id: 'outline', label: 'Outline', hint: 'Headings with points under each', mode: 'add', format: 'auto',
    prompt: 'Write a structured outline for the topic of this document: a few short headings, each followed by a bullet list of its main points.' },
  { id: 'ideas', label: 'Brainstorm', hint: 'A list of fresh ideas', mode: 'add', format: 'bullets',
    prompt: 'Brainstorm a list of fresh, varied and concrete ideas on the topic of this document. One idea per item, each with a short explanation.' },
  { id: 'intro', label: 'Introduction', hint: 'An opening paragraph', mode: 'add', format: 'paragraph',
    prompt: 'Write an introduction paragraph for this document.' },
  { id: 'points', label: 'Key points', hint: 'The main points as bullets', mode: 'add', format: 'bullets',
    prompt: 'Write the key points of the topic of this document.' },
  { id: 'summary', label: 'Summary', hint: 'Sum up the document', mode: 'add', format: 'paragraph',
    prompt: 'Summarize the content of this document (NEARBY) in a short paragraph.' },
  { id: 'actions', label: 'Action items', hint: 'To-dos as a checklist', mode: 'add', format: 'bullets', tasks: true,
    prompt: 'List the action items and next steps that follow from this document, as short to-do items starting with a verb.' },
];
