/**
 * AI-filled library templates (server-safe, no Excalidraw imports).
 *
 * Any template in the Templates Library can be written by the AI: the browser
 * builds the template as usual and lists its text slots in reading order
 * (`lib/templateSlots.ts`), the model rewrites each slot about the user's
 * subject, and the answers are written back into the same elements. The
 * layout, colours, frames and shapes stay exactly the template's; only the
 * words change, so the result is always formatted like the chosen template.
 */
import { languageRule, type AiLanguageId } from '@/lib/aiOptions';

export type SlotKind = 'frame' | 'title' | 'heading' | 'label' | 'line' | 'text';

/** One text slot, as sent to the model. */
export interface FillSlot {
  id: string;
  kind: SlotKind;
  /** The template's own text: shows the slot's job and format. */
  text: string;
  /** Character limit (about the sample's length, so the text fits its place). */
  max: number;
}

/** Slots of one frame (page or slide); `frame` is empty for content outside frames. */
export interface FillGroup {
  frame: string;
  slots: FillSlot[];
}

export interface FillTemplateInfo {
  title: string;
  category: string;
  description: string;
}

/** Most slots a request may carry (the biggest library templates have about 200). */
export const MAX_SLOTS = 320;

export function buildFillPrompt(t: FillTemplateInfo, language: AiLanguageId): string {
  return `You fill a premade whiteboard template with real content about the user's subject. The layout, colours and shapes are fixed: you only write the text of its slots.

TEMPLATE: "${t.title}" (${t.category}). ${t.description}

You receive the slots grouped by frame (a page or slide), in reading order. Each slot has an id, a kind, a character limit "max" and its current sample "text", which shows the slot's job and format:
- frame = the name of a page or slide; title = the main title; heading = a section heading;
- label = the text inside a box, card, sticky note or table cell; line = one short line; text = a paragraph or a list.

RULES
1. Answer with JSON only: {"slots":{"<id>":"<new text>"}} containing EVERY id you received.
2. Keep each slot's job and format from its sample. A title stays a title, a column header stays a header, a question stays a question. Keep prefixes and suffixes in place: numbering ("1 - ", "Step 2:"), bullets and markers (❖ ➢ ■ • -), a trailing " :", a leading emoji. Frame names keep their leading number.
3. Fixed framework words (Strengths / Weaknesses, To do / Doing / Done, Who / What / When, column and row names that define the method) stay; only translate them into the output language. Exception: every slot of kind "title" and "frame" MUST name the subject, even when its sample is the method's name (then keep the method next to it, e.g. "SWOT Analysis" → "SWOT: Online Coffee Shop").
4. Placeholders and instructions in samples ("write here", "Tool Name", "Company Name", "اسم الأداة", "add a note", "ضع الصورة هنا") are replaced with real content about the subject. Text that names a picture or screenshot to insert stays an instruction for that picture, adapted to the subject.
5. Respect "max" for every slot. A paragraph keeps about the length of its sample. A list keeps one item per line ("\\n") and about as many lines as the sample.
6. Slots that form a series (cards, notes, steps, columns, table rows, bullets) cover different, non-overlapping points in a logical order. Be concrete, correct and specific to the subject: real facts, names, numbers and examples, never generic filler.
7. Some lines are split over neighbouring slots because each part has its own colour (e.g. a sentence and a highlighted name in it, or "Arabic -" and "English Term"). Write the parts so that, read in order, they form one natural line, and keep each part's role (the highlighted part stays the name or term).
8. When a sample writes terms as "Arabic - English", keep that pattern.
9. ${languageRule(language)}`;
}

/** The model's answer as id → text, limited to known ids and their size. */
export function sanitizeFill(raw: unknown, groups: FillGroup[]): Record<string, string> {
  const slots = (raw && typeof raw === 'object' ? (raw as { slots?: unknown }).slots : undefined) ?? raw;
  if (!slots || typeof slots !== 'object') return {};
  const max = new Map(groups.flatMap(g => g.slots.map(s => [s.id, s.max] as const)));
  const out: Record<string, string> = {};
  for (const [id, value] of Object.entries(slots as Record<string, unknown>)) {
    const limit = max.get(id);
    if (limit === undefined || typeof value !== 'string') continue;
    // Persian letters → Arabic ones, as in sanitizeComposition.
    const text = value.replace(/ک/g, 'ك').replace(/ی/g, 'ي').replace(/ۀ/g, 'ة').trim();
    if (text) out[id] = text.length > limit * 1.5 ? `${text.slice(0, Math.round(limit * 1.5)).trimEnd()}…` : text;
  }
  return out;
}

/** Reads and bounds the slot groups a client sent. */
export function readGroups(raw: unknown): FillGroup[] {
  if (!Array.isArray(raw)) return [];
  let left = MAX_SLOTS;
  const kinds: SlotKind[] = ['frame', 'title', 'heading', 'label', 'line', 'text'];
  return raw
    .map(g => {
      const frame = typeof g?.frame === 'string' ? g.frame.slice(0, 200) : '';
      const slots = (Array.isArray(g?.slots) ? g.slots : [])
        .filter((s: unknown): s is FillSlot => {
          const x = s as FillSlot;
          return typeof x?.id === 'string' && typeof x.text === 'string' && typeof x.max === 'number' && kinds.includes(x.kind);
        })
        .slice(0, Math.max(0, left))
        .map((s: FillSlot) => ({ id: s.id.slice(0, 20), kind: s.kind, text: s.text.slice(0, 2000), max: Math.min(3000, Math.max(4, Math.round(s.max))) }));
      left -= slots.length;
      return { frame, slots };
    })
    .filter(g => g.slots.length);
}
