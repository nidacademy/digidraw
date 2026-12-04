/**
 * Adaptive library templates (server-safe, no Excalidraw imports).
 *
 * The browser reads a template's structure (lib/templateAdapt.ts): its page
 * types (frames), and on each page the fixed texts (titles, headings, column
 * headers) and the LISTS, runs of similar items that repeat (cards, steps,
 * columns, table rows, branches). The model gets that outline and plans the
 * content: how many pages and which page type each one uses, how many items
 * each list needs, and every text. The browser then rebuilds the template to
 * that plan, so the look stays the template's while the structure follows the
 * content.
 */
import { languageRule, type AiLanguageId, type AiLengthId } from '@/lib/aiOptions';
import type { FillSlot, FillTemplateInfo } from '@/lib/templateFill';

/** A list: the item's text slots (in reading order) and the template's own items as examples. */
export interface AdaptList {
  id: string;
  /** How the items are laid out: one under another, side by side, or table-like rows. */
  axis: 'column' | 'row' | 'grid';
  /** The kind of each text in an item, e.g. ["heading", "text"]. */
  item: FillSlot['kind'][];
  /** The template's items (their texts), up to a few. */
  examples: string[][];
  /** How many items the template has. */
  count: number;
  max: number;
}

export interface AdaptPageType {
  type: string;
  /** The frame's name ('' for a board without frames). */
  frame: string;
  slots: FillSlot[];
  lists: AdaptList[];
}

export interface AdaptOutline {
  /** Several page types: the model may repeat, reorder and drop pages. */
  multiPage: boolean;
  /** How many pages the template has. */
  pageCount: number;
  pages: AdaptPageType[];
}

export interface AdaptPage {
  type: string;
  slots: Record<string, string>;
  lists: Record<string, string[][]>;
}

export const MAX_PAGES = 16;

const LENGTH_RULES: Record<AiLengthId, string> = {
  short: 'LENGTH: SHORT. Lists keep about the template\'s number of items, fewer when the content is small. Multi-page templates keep about their number of pages or fewer.',
  standard: 'LENGTH: STANDARD. Each list gets as many items as the content needs: often the template\'s count, more when the subject has more parts (up to about 3 more). Multi-page templates get the pages the content needs.',
  detailed: 'LENGTH: DETAILED, a complete treatment. Lists usually grow 2–5 items beyond the template\'s count (within "max") so every part of the subject is covered. Multi-page templates add pages for every topic the subject needs (up to 16).',
};

export function buildAdaptPrompt(t: FillTemplateInfo, language: AiLanguageId, length: AiLengthId, multiPage: boolean): string {
  return `You turn a premade whiteboard template into real content about the user's subject. The template gives the LOOK and the KIND of content each part holds; you plan the STRUCTURE from the content: how many items every list needs${multiPage ? ' and how many pages, of which page types, in what order' : ''}, and you write every text.

TEMPLATE: "${t.title}" (${t.category}). ${t.description}

THE OUTLINE you receive lists the template's page types. Each has:
- "slots": its fixed texts (titles, headings, column headers, notes), each with an id, a kind, a character limit "max" and the template's sample "text";
- "lists": runs of repeated items (cards, steps, notes, columns, branches, table rows). Each list has an id, "item" (the kind of each text in one item, in reading order), "examples" (the template's own items), "count" (how many the template has) and "max" (the most it can take).
Kinds: frame = a page or slide name; title = the main title; heading = a section heading; label = text in a box, card, note or cell; line = one short line; text = a paragraph or list.

PLAN FIRST: list what the subject needs to show, then decide each list's length from the content: a process gets one item per real step, a comparison one row per criterion, a breakdown one card per real part. Do not pad lists with filler, and do not cut real parts to fit the template's count.${
    multiPage
      ? `
PAGES: answer with the pages in order. Each page uses one page type ("type"); repeat a type for every page that needs that layout, and leave out types the subject does not need. Keep an opening or title page first and a closing page last when the template has them.`
      : ''
  }

RULES
1. Answer with JSON only:
{"pages":[{"type":"<page type>","slots":{"<slot id>":"<text>"},"lists":{"<list id>":[["<text 1 of item 1>","<text 2 of item 1>"],["<text 1 of item 2>","<text 2 of item 2>"]]}}]}
${multiPage ? '' : 'There is exactly one page, of type "p1".\n'}Every page answers EVERY slot id and EVERY list id of its type: never leave one out and never copy a sample text (a sample left in place shows the template's old example to the user). A list can shrink to 1 item but is never skipped; spread the content over all lists (in a board of columns, every column gets items that fit its heading). Every item is an array with exactly as many texts as the list's "item".
2. Keep each text's job and format from its sample. A title stays a title, a column header stays a header, a question stays a question. Keep prefixes and suffixes: numbering ("1 - ", "Step 2:"; number new items on), bullets and markers (❖ ➢ ■ • -), a trailing " :", a leading emoji.
3. Fixed framework words (Strengths / Weaknesses, To do / Doing / Done, row and column names that define the method) stay; only translate them. Every "title" and "frame" text names the subject (keep the method next to it, e.g. "SWOT: Online Coffee Shop").
4. Placeholders and instructions in samples ("write here", "Tool Name", "add a note") become real content about the subject.
5. Respect "max". A paragraph keeps about its sample's length.
6. Items of a list cover different, non-overlapping points in a logical order. Be concrete, correct and specific: real facts, names, numbers and examples, never generic filler.
7. Some lines are split over neighbouring texts because each part has its own colour (a sentence and a highlighted name, or "Arabic -" and "English Term"): write them so they read as one line in order.
8. When a sample writes terms as "Arabic - English", keep that pattern.
9. ${LENGTH_RULES[length]}
10. ${languageRule(language)}`;
}

/* --------------------------- reading the outline --------------------------- */

const KINDS = new Set(['frame', 'title', 'heading', 'label', 'line', 'text']);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** The outline as sent by the browser, checked and capped. */
export function readOutline(raw: unknown): AdaptOutline | null {
  const o = raw as Partial<AdaptOutline> | null;
  if (!o || !Array.isArray(o.pages)) return null;
  const pages: AdaptPageType[] = o.pages.slice(0, 24).map((p, i) => ({
    type: str(p?.type, 12) || `p${i + 1}`,
    frame: str(p?.frame, 120),
    slots: (Array.isArray(p?.slots) ? p.slots : []).slice(0, 200).flatMap(s =>
      s && typeof s.id === 'string' && KINDS.has(s.kind)
        ? [{ id: s.id.slice(0, 12), kind: s.kind, text: str(s.text, 600), max: Math.min(1200, Math.max(8, Number(s.max) || 60)) }]
        : [],
    ),
    lists: (Array.isArray(p?.lists) ? p.lists : []).slice(0, 40).flatMap(l =>
      l && typeof l.id === 'string' && Array.isArray(l.item) && l.item.length
        ? [
            {
              id: l.id.slice(0, 12),
              axis: l.axis === 'row' || l.axis === 'grid' ? l.axis : ('column' as const),
              item: l.item.slice(0, 12).map(k => (KINDS.has(k) ? k : 'label')) as FillSlot['kind'][],
              examples: (Array.isArray(l.examples) ? l.examples : []).slice(0, 4).map(e => (Array.isArray(e) ? e.slice(0, 12).map(x => str(x, 300)) : [])),
              count: Math.max(1, Math.min(40, Number(l.count) || 1)),
              max: Math.max(1, Math.min(16, Number(l.max) || 8)),
            },
          ]
        : [],
    ),
  }));
  if (!pages.some(p => p.slots.length || p.lists.length)) return null;
  return { multiPage: !!o.multiPage && pages.length > 1, pageCount: Math.max(1, Math.min(MAX_PAGES, Number(o.pageCount) || pages.length)), pages };
}

/* --------------------------- cleaning the answer --------------------------- */

const clean = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/ک/g, 'ك').replace(/ی/g, 'ي').replace(/ۀ/g, 'ة').trim() : '');

/**
 * The model's plan, fitted to the outline: known page types only, every list
 * between 1 and its max items, every item exactly as many texts as the list's
 * item (missing texts are empty; the browser then keeps the copied sample's).
 */
export function sanitizeAdapt(raw: unknown, outline: AdaptOutline): AdaptPage[] {
  const types = new Map(outline.pages.map(p => [p.type, p]));
  const answer = raw as { pages?: unknown } | null;
  let list: unknown[] = Array.isArray(answer?.pages) ? answer!.pages : [];
  // A single-page answer sometimes comes without the wrapper.
  if (!list.length && raw && typeof raw === 'object' && ('slots' in raw || 'lists' in raw)) list = [{ type: 'p1', ...(raw as object) }];
  const pages: AdaptPage[] = [];
  for (const p of list) {
    const page = p as { type?: unknown; slots?: unknown; lists?: unknown };
    const type = types.get(String(page?.type ?? '')) ?? (!outline.multiPage ? outline.pages[0] : undefined);
    if (!type) continue;
    const slotsIn = (page.slots && typeof page.slots === 'object' ? page.slots : {}) as Record<string, unknown>;
    const slots: Record<string, string> = {};
    for (const s of type.slots) {
      const text = clean(slotsIn[s.id]);
      if (text) slots[s.id] = text.slice(0, Math.round(s.max * 1.5) + 20);
    }
    const listsIn = (page.lists && typeof page.lists === 'object' ? page.lists : {}) as Record<string, unknown>;
    const lists: Record<string, string[][]> = {};
    for (const l of type.lists) {
      const items = Array.isArray(listsIn[l.id]) ? (listsIn[l.id] as unknown[]) : null;
      if (!items) continue;
      const rows = items
        .map(it => (Array.isArray(it) ? it : typeof it === 'string' ? [it] : it && typeof it === 'object' ? Object.values(it) : []))
        .map(it => Array.from({ length: l.item.length }, (_, i) => clean(it[i]).slice(0, 700)))
        .filter(it => it.some(Boolean))
        .slice(0, l.max);
      if (rows.length) lists[l.id] = rows;
    }
    pages.push({ type: type.type, slots, lists });
    if (!outline.multiPage || pages.length >= MAX_PAGES) break;
  }
  return pages;
}
