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
}

export type PenLength = 'short' | 'medium' | 'long';

/** Firm word targets: Flash-Lite writes far less than soft ranges ask for. */
export const PEN_LENGTHS: { id: PenLength; name: string; words: number }[] = [
  { id: 'short', name: 'Short', words: 40 },
  { id: 'medium', name: 'Medium', words: 100 },
  { id: 'long', name: 'Long', words: 220 },
];
export const penLengthWords = (l: PenLength) => PEN_LENGTHS.find(x => x.id === l)?.words ?? 100;

export const PEN_LIMITS = { prompt: 1500, selected: 4000, nearby: 3000, frame: 200, board: 200 };

const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : undefined);

export function readPenRequest(body: unknown): PenRequest | null {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const prompt = clip(b.prompt, PEN_LIMITS.prompt);
  if (!prompt) return null;
  const format = PEN_FORMATS.some(f => f.id === b.format) ? (b.format as PenFormat) : 'auto';
  const selected = clip(b.selected, PEN_LIMITS.selected) || undefined;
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
    nearby: clip(b.nearby, PEN_LIMITS.nearby) || undefined,
    board: clip(b.board, PEN_LIMITS.board) || undefined,
    words,
    length: PEN_LENGTHS.some(l => l.id === b.length) ? (b.length as PenLength) : 'medium',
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
  const rewrite = `REPLACE: your blocks REPLACE the SELECTED text (${n} words) on the board. Rewrite it as the instruction asks. Keep everything the instruction doesn't ask to change.
  - "longer / expand / more detail" → clearly longer: about twice as long (or the length asked), adding real explanation and examples, not filler.
  - "shorter / summarize" → clearly shorter.${r.inShape ? '\n  - SELECTED is the label of one shape: keep it compact (a few lines) unless the instruction asks for more; the shape grows to fit.' : ''}`;
  const add = `ADD: your blocks are ADDED next to the selected content as NEW content. Do not repeat what is already on the board; write exactly what the instruction asks for.`;
  if (r.mode === 'replace') return `TASK: ${rewrite}`;
  if (r.mode === 'add') return `TASK: ${add}`;
  return `TASK: decide from the INSTRUCTION what the user wants, and set "action":
- "replace" when the instruction changes the SELECTED text itself (make it longer/shorter, rewrite, simplify, translate, fix, turn it into a list…). ${rewrite}
- "add" when it asks for new content (add an example, write the next point, add steps, explain more below…). ${add}`;
}

export function buildPenSystemPrompt(r: PenRequest): string {
  const target = penLengthWords(r.length);
  const room = `LENGTH (required)
- NEW content (ADD): write about ${target} words in total (between ${Math.round(target * 0.8)} and ${Math.round(target * 1.3)}). This is a firm target: count your words. Reach it with real content (explanation, details, examples), never filler.
- REWRITE (REPLACE): follow the instruction relative to SELECTED (longer, shorter…); a plain rewrite keeps about the same length.
- A length written in the INSTRUCTION wins over this.`;
  return `You are the AI Pen of a whiteboard app used for online course lessons and software architecture boards.
The user points at a place on the board and gives an INSTRUCTION. Your text is placed directly on the board.

PRIORITY
1. The INSTRUCTION is the most important thing: do exactly what it asks — content, length, number of items, format, tone and language. Never ignore or water down a part of it.
2. Then the board context (SELECTED, FRAME, NEARBY): stay on its subject, level and language.
3. The style defaults below apply only where the instruction says nothing.

${modeRule(r)}

${FORMAT_RULE[r.format]}

LANGUAGE
- Write in the language of the board content (SELECTED, then NEARBY, FRAME). With no board content, use the language of the instruction. If the instruction names a language, use that.
- In Arabic (or any non-English) text keep the technical terms of THIS topic in English as they are, like a bilingual course.
- Stay strictly on the topic of the INSTRUCTION and the board; never bring in unrelated technologies or examples.
- Use Arabic letters, never Persian ones (ك not ک, ي not ی).

STYLE DEFAULTS
- Plain text only: no Markdown (#, **, backticks), no emoji, no bullet characters or numbers inside list items (the board draws them).
- Clear teaching style. A paragraph may hold as many sentences as the content needs; put line breaks (\\n) between paragraphs, or use separate paragraph blocks.
- headings: short. "term" is an optional part of the heading text to highlight (the English term, for instance); it must appear inside "text".
- list items: one idea each; with a long LENGTH, use more items and a full sentence per item.

${room}

Answer with JSON only, in this shape (use only the block types you need, in reading order):
${SHAPE}`;
}

export function buildPenUserPrompt(r: PenRequest): string {
  const parts = [`INSTRUCTION:\n${r.prompt}`];
  if (r.selected) parts.push(`SELECTED${r.inShape ? ' (label of one shape)' : ''}:\n${r.selected}`);
  if (r.frame) parts.push(`FRAME (section title):\n${r.frame}`);
  if (r.nearby) parts.push(`NEARBY (other text on this part of the board):\n${r.nearby}`);
  if (r.board) parts.push(`BOARD TITLE:\n${r.board}`);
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

const list = (v: unknown, max: number) =>
  (Array.isArray(v) ? v : [])
    .map(x => cleanText(typeof x === 'string' ? x : (x as { text?: unknown })?.text, 400))
    .filter(Boolean)
    .slice(0, max);

/** Turn a model answer into safe blocks (unknown types dropped, sizes capped). */
export function sanitizePenBlocks(raw: unknown): PenBlock[] {
  const r = (raw && typeof raw === 'object' ? raw : {}) as { blocks?: unknown };
  const input = Array.isArray(r.blocks) ? r.blocks : Array.isArray(raw) ? raw : [];
  const out: PenBlock[] = [];
  for (const b of input.slice(0, 16)) {
    const o = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>;
    switch (o.type) {
      case 'heading': {
        const text = cleanText(o.text, 160);
        const term = cleanText(o.term, 80);
        if (text) out.push({ type: 'heading', text, term: term && text.includes(term) && term !== text ? term : undefined });
        break;
      }
      case 'paragraph': {
        const text = cleanText(o.text, 3000);
        if (text) out.push({ type: 'paragraph', text });
        break;
      }
      case 'bullets':
      case 'numbered': {
        const items = list(o.items, 15);
        if (items.length) out.push({ type: o.type, items });
        break;
      }
      case 'definition': {
        const term = cleanText(o.term, 120);
        const text = cleanText(o.text, 1200);
        if (term && text) out.push({ type: 'definition', term, text });
        else if (text || term) out.push({ type: 'paragraph', text: text || term });
        break;
      }
      case 'cards': {
        const items = (Array.isArray(o.items) ? o.items : [])
          .map(c => {
            const x = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
            return { title: cleanText(x.title, 100), text: cleanText(x.text, 500) };
          })
          .filter(c => c.title || c.text)
          .slice(0, 6);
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
