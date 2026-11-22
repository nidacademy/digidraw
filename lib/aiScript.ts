/**
 * AI Script (server-safe): speaker notes for the slides of a board, a new video
 * storyboard from a topic, and a personal "style guide" learned from the user's
 * own scripts. Used by `app/api/ai/script/route.ts` and `components/ScriptDialog.tsx`.
 */
import { getAiLanguage, type AiLanguageId } from '@/lib/aiOptions';

export type ScriptMode = 'notes' | 'storyboard' | 'style';

/** Talk time for the whole board or video. */
export const SCRIPT_LENGTHS: { seconds: number; name: string }[] = [
  { seconds: 30, name: '30 s' },
  { seconds: 60, name: '1 min' },
  { seconds: 120, name: '2 min' },
  { seconds: 180, name: '3 min' },
  { seconds: 300, name: '5 min' },
];

/** Scenes for a storyboard of that length: about one every 8–20 seconds. */
export const sceneCount = (seconds: number) => Math.max(3, Math.min(12, Math.round(seconds / (seconds <= 60 ? 9 : 18))));

export const SCRIPT_LIMITS = { slides: 40, slideText: 1500, topic: 1500, style: 4000, samples: 16000, board: 200 };

export interface SlideInput {
  id: string;
  title: string;
  text: string;
  notes?: string;
}

export interface ScriptRequest {
  mode: ScriptMode;
  language: AiLanguageId;
  seconds: number;
  board: string;
  /** The user's style guide, if they want their own voice. */
  style: string;
  slides: SlideInput[];
  topic: string;
  samples: string;
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function readScriptRequest(body: unknown): ScriptRequest | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const mode = b.mode === 'storyboard' || b.mode === 'style' ? b.mode : b.mode === 'notes' ? 'notes' : null;
  if (!mode) return null;
  const seconds = Math.max(15, Math.min(900, Math.round(Number(b.seconds) || 60)));
  const slides = Array.isArray(b.slides)
    ? b.slides.slice(0, SCRIPT_LIMITS.slides).map((s, i) => {
        const o = (s ?? {}) as Record<string, unknown>;
        return {
          id: str(o.id, 80) || `s${i + 1}`,
          title: str(o.title, 200),
          text: str(o.text, SCRIPT_LIMITS.slideText),
          notes: str(o.notes, 2000),
        };
      })
    : [];
  const r: ScriptRequest = {
    mode,
    language: getAiLanguage(b.language),
    seconds,
    board: str(b.board, SCRIPT_LIMITS.board),
    style: str(b.style, SCRIPT_LIMITS.style),
    slides,
    topic: str(b.topic, SCRIPT_LIMITS.topic),
    samples: str(b.samples, SCRIPT_LIMITS.samples),
  };
  if (mode === 'notes' && !slides.length) return null;
  if (mode === 'storyboard' && !r.topic) return null;
  if (mode === 'style' && r.samples.length < 200) return null;
  return r;
}

/* --------------------------------- words --------------------------------- */

const isArabic = (r: ScriptRequest) =>
  r.language === 'ar' || (r.language === 'auto' && /[؀-ۿ]/.test(r.topic + r.slides.map(s => s.text).join(' ')));

/** Spoken words for the requested time (about 150 a minute; Arabic ~125). */
export const targetWords = (r: ScriptRequest) => Math.round(r.seconds * (isArabic(r) ? 2.1 : 2.5));
export const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

/**
 * Words per slide: the target shared by how much each slide shows (square root,
 * so a busy slide gets more but doesn't take everything). Asked for one total,
 * models give each slide a full-length note and overshoot.
 */
export function slideBudgets(r: ScriptRequest): number[] {
  const weights = r.slides.map(s => Math.sqrt(Math.max(4, words(`${s.title} ${s.text}`))));
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  return weights.map(w => Math.max(8, Math.round((targetWords(r) * w) / sum)));
}

const LANGUAGE: Record<AiLanguageId, string> = {
  auto: 'Write in the same language as the slides or the topic.',
  en: 'Write in English.',
  ar: 'Write in clear Modern Standard Arabic (Arabic letters only, ك ي ى). Keep product names and well-known technical terms in Latin script where people say them that way.',
  fr: 'Write in French.',
  es: 'Write in Spanish.',
};

/* -------------------------------- prompts -------------------------------- */

const VOICE = `How spoken narration differs from slide text:
- Write for the ear: short sentences, everyday words, one idea at a time. It is read aloud, so no bullet points, headings, emoji or markdown.
- Explain and connect; never just read the slide text out. Add the "why" and a concrete picture or example.
- Open with a hook that makes people want to listen (a question, a surprising fact, a familiar problem). End with a clear takeaway or next step.
- Link slides with natural transitions ("So how does that work?", "Here's where it gets interesting.").
- No stage directions, timings, speaker labels or "[pause]" marks: only the words to say.`;

function styleBlock(r: ScriptRequest) {
  return r.style
    ? `\nWrite in the user's own style. Follow this style guide closely (tone, sentence length, hooks, transitions, endings), but never copy sentences from it:\n<style_guide>\n${r.style}\n</style_guide>\n`
    : '';
}

export function buildScriptSystemPrompt(r: ScriptRequest): string {
  if (r.mode === 'style') {
    return `You study example scripts and write a reusable script-writing style guide, so new scripts can sound like the same author.
Describe HOW they write, not WHAT they wrote about: tone and personality, how they open (hooks), how they structure and pace a script, sentence length and rhythm, word choice, how they explain (examples, analogies, questions), transitions, and how they end. Give short do / don't rules and 2–3 invented example lines that show the style (never sentences quoted from the samples, never their topics).
Write the guide in the same language as the samples. Plain text with short headed sections, at most 450 words.
Answer with JSON only: {"guide":"…"}`;
  }
  if (r.mode === 'storyboard') {
    const n = sceneCount(r.seconds);
    return `You plan short explainer videos as storyboards: a list of scenes, each with what is said (narration) and what is shown (visual).
${VOICE}
Plan:
- ${n} scenes for a ${r.seconds}-second video, about ${targetWords(r)} narration words in total. Spread them by importance; scene seconds must add up to about ${r.seconds}.
- Scene 1 is the hook. The middle scenes explain, one idea per scene, with an example. The last scene is the takeaway or call to action.
- "visual": one or two sentences describing a simple picture someone could sketch on a whiteboard (objects, arrows, labels), not camera jargon.
- "title": 1–4 words naming the scene (e.g. "The problem").
${LANGUAGE[r.language]}${styleBlock(r)}
Answer with JSON only:
{"title":"video title","scenes":[{"title":"…","narration":"…","visual":"…","seconds":8}]}`;
  }
  return `You write speaker notes: the words a presenter says over each slide of a board.
${VOICE}
Plan:
- ${r.seconds} seconds of talking: about ${targetWords(r)} words in total for ${r.slides.length} slide(s). Each slide below has its own word budget; write close to it (within 10%), never far over. Count the words.
- The first slide opens with a hook; the last one ends with the takeaway.
- Keep to what each slide shows. If a slide has no text, use its title and the slides around it.
${LANGUAGE[r.language]}${styleBlock(r)}
Answer with JSON only, one entry per slide id, in order:
{"notes":[{"id":"…","text":"…"}]}`;
}

export function buildScriptUserPrompt(r: ScriptRequest): string {
  if (r.mode === 'style') return `Example scripts by the author (separated by ---):\n\n${r.samples}`;
  if (r.mode === 'storyboard') return `Topic of the video:\n${r.topic}`;
  const budgets = slideBudgets(r);
  const slides = r.slides
    .map((s, i) => `Slide ${i + 1} (id: ${s.id}, about ${budgets[i]} words) — ${s.title || 'untitled'}\n${s.text || '(no text on this slide)'}`)
    .join('\n\n');
  return `Board: ${r.board || 'untitled'}\n\n${slides}`;
}

/** Follow-up when the first answer is far too short: ask for additions only. */
export function buildScriptExpandPrompt(r: ScriptRequest, got: number, current: unknown): string {
  const target = targetWords(r);
  if (r.mode === 'storyboard') {
    return `${buildScriptUserPrompt(r)}

---
Your storyboard below has only ${got} narration words; it needs about ${target}. Do NOT rewrite it. For each scene, give EXTRA narration sentences to append (new detail, an example, a transition), about ${target - got} words in total.
JSON only: {"add":[{"index":0,"text":"…"}]}  (index = scene position, starting at 0)

${JSON.stringify(current)}`;
  }
  return `${buildScriptUserPrompt(r)}

---
Your notes below have only ${got} words; they need about ${target}. Do NOT rewrite them. For each slide, give EXTRA sentences to append after its notes (more explanation, an example, a transition), about ${target - got} words in total.
JSON only: {"add":[{"id":"…","text":"…"}]}

${JSON.stringify(current)}`;
}

/* ------------------------------- sanitizing ------------------------------- */

/** Spoken text only: no markdown, bullets or stage directions. */
export function cleanSpoken(t: unknown, max = 3000): string {
  if (typeof t !== 'string') return '';
  return t
    .replace(/\[[^\]]{0,40}\]/g, ' ')
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/gm, '')
    .replace(/[*_#`]+/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

export interface SlideNote {
  id: string;
  text: string;
}

export function sanitizeNotes(raw: unknown, slides: SlideInput[]): SlideNote[] {
  const list = Array.isArray((raw as { notes?: unknown })?.notes) ? ((raw as { notes: unknown[] }).notes) : [];
  const ids = new Set(slides.map(s => s.id));
  const byId = new Map<string, string>();
  list.forEach((n, i) => {
    const o = (n ?? {}) as Record<string, unknown>;
    // Some models drop or mangle ids; fall back to the position.
    const id = typeof o.id === 'string' && ids.has(o.id) ? o.id : slides[i]?.id;
    const text = cleanSpoken(o.text);
    if (id && text && !byId.has(id)) byId.set(id, text);
  });
  return slides.filter(s => byId.has(s.id)).map(s => ({ id: s.id, text: byId.get(s.id)! }));
}

export interface StoryScene {
  title: string;
  narration: string;
  visual: string;
  seconds: number;
}

export interface Storyboard {
  title: string;
  scenes: StoryScene[];
}

export function sanitizeStoryboard(raw: unknown, fallbackTitle: string): Storyboard {
  const o = (raw ?? {}) as Record<string, unknown>;
  const scenes = (Array.isArray(o.scenes) ? o.scenes : [])
    .slice(0, 16)
    .map((s, i) => {
      const x = (s ?? {}) as Record<string, unknown>;
      const narration = cleanSpoken(x.narration, 1500);
      return {
        title: cleanSpoken(x.title, 60) || `Scene ${i + 1}`,
        narration,
        visual: cleanSpoken(x.visual, 400),
        seconds: Math.max(2, Math.min(120, Math.round(Number(x.seconds) || Math.max(4, words(narration) / 2.5)))),
      };
    })
    .filter(s => s.narration);
  return { title: cleanSpoken(o.title, 120) || fallbackTitle, scenes };
}

/** The style guide keeps its own structure (headings, "- " rules); only markdown marks go. */
export function sanitizeGuide(raw: unknown): string {
  const g = (raw as { guide?: unknown })?.guide;
  return typeof g === 'string' ? g.replace(/[*#`]+/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, SCRIPT_LIMITS.style) : '';
}
