/**
 * AI Pen, browser side: reads the place the user pointed at (selection or a
 * drawn area), its context and style, and turns the model's blocks into
 * Excalidraw elements that look like the board around them.
 *
 * The request/answer format and prompt are in lib/aiPen.ts.
 */
import { convertToExcalidrawElements, FONT_FAMILY, getCommonBounds, restoreElements, ROUNDNESS } from '@excalidraw/excalidraw';
import type { ExcalidrawElement, ExcalidrawTextElement } from '@excalidraw/excalidraw/element/types';
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';
import { blocksToPlainText, isTopicText, type PenBlock, type PenRequest } from '@/lib/aiPen';
import { NID } from '@/lib/nidStyle';
import { fitTextElement, measureWrapped } from '@/lib/textFit';

type El = ExcalidrawElement;
type Mutable<T> = { -readonly [K in keyof T]: T[K] };

export type PenTarget = { kind: 'selection'; ids: string[] } | { kind: 'area'; x: number; y: number; w: number; h: number };
export type PenMode = 'add' | 'replace';

export interface PenStyle {
  /** Excalidraw font id, or undefined to pick from the language of the answer. */
  font?: number;
  size: number;
  ink: string;
}

export interface PenPlan {
  mode: 'add' | 'replace' | 'box';
  left: number;
  top: number;
  width: number;
  frameId: string | null;
  /** Free text elements the answer replaces. */
  removeIds: string[];
  /** Text inside a shape that the answer rewrites in place. */
  boxTextId?: string;
  style: PenStyle;
  rtlHint: boolean;
  request: Pick<PenRequest, 'selected' | 'frame' | 'nearby' | 'words'>;
  /** Short description of the target, for the prompt bar. */
  label: string;
  /** The selection holds text, so Replace is possible. */
  canReplace: boolean;
  /** Move the answer down past existing content instead of drawing over it. */
  avoid?: boolean;
  /** Replace: bottom of the replaced text; content below moves when the new text is taller. */
  replacedBottom?: number;
}

/* ------------------------------ Helpers ------------------------------ */

const ARABIC = /[؀-ۿ]/;
const isText = (el: El): el is ExcalidrawTextElement => el.type === 'text';
const isFrame = (el: El) => el.type === 'frame' || el.type === 'magicframe';
const textOf = (el: El) => (isText(el) ? (el.originalText || el.text).trim() : '');
const frameName = (el: El | undefined) => (el && 'name' in el && typeof el.name === 'string' ? el.name : '') || '';

const FONT_NAME: Record<number, string> = Object.fromEntries(Object.entries(FONT_FAMILY).map(([name, id]) => [id, name]));

/** Reading order: rows top to bottom, then along the row (right to left for Arabic). */
function readingOrder(texts: El[], rtl: boolean): El[] {
  return [...texts].sort((a, b) => (Math.abs(a.y - b.y) > 12 ? a.y - b.y : rtl ? b.x + b.width - (a.x + a.width) : a.x - b.x));
}

function joinTexts(texts: El[], rtl: boolean, max: number): string {
  let out = '';
  for (const t of readingOrder(texts, rtl)) {
    const s = textOf(t);
    if (!s) continue;
    if (out.length + s.length > max) break;
    out += (out ? '\n' : '') + s;
  }
  return out;
}

/** The value carrying the most characters (body text outweighs titles). */
function weightedMode<T>(texts: ExcalidrawTextElement[], key: (t: ExcalidrawTextElement) => T): T | undefined {
  const w = new Map<T, number>();
  for (const t of texts) w.set(key(t), (w.get(key(t)) ?? 0) + Math.max(1, textOf(t).length));
  let best: T | undefined;
  let bestW = -1;
  for (const [k, v] of w) if (v > bestW) [best, bestW] = [k, v];
  return best;
}

function detectStyle(texts: El[]): PenStyle {
  const t = texts.filter(isText).filter(x => textOf(x));
  if (!t.length) return { size: 20, ink: NID.ink };
  const size = weightedMode(t, x => Math.round(x.fontSize)) ?? 20;
  return {
    font: weightedMode(t, x => x.fontFamily),
    size: Math.max(14, Math.min(56, size)),
    ink: weightedMode(t, x => x.strokeColor) ?? NID.ink,
  };
}

const center = (el: El) => ({ x: el.x + el.width / 2, y: el.y + el.height / 2 });
const inside = (p: { x: number; y: number }, f: El) => p.x >= f.x && p.x <= f.x + f.width && p.y >= f.y && p.y <= f.y + f.height;

function framePad(f: El) {
  return Math.max(24, Math.min(80, f.width * 0.06));
}

/** Text near a box (for context), excluding some ids. */
function textsNear(all: El[], box: [number, number, number, number], exclude: Set<string>, frameId: string | null): El[] {
  const [x1, y1, x2, y2] = box;
  return all.filter(el => {
    if (!isText(el) || exclude.has(el.id)) return false;
    if (frameId) return el.frameId === frameId;
    const c = center(el);
    return c.x > x1 - 900 && c.x < x2 + 900 && c.y > y1 - 700 && c.y < y2 + 700;
  });
}

/** Rough room in words for a width (and optional height). */
function roomInWords(width: number, size: number, height?: number) {
  const charsPerLine = width / (size * 0.55);
  const lines = height ? Math.max(1, height / (size * 1.45)) : 6;
  return Math.round((charsPerLine * lines) / 6);
}

/* ------------------------------ Planning ------------------------------ */

/** Work out where the pen writes, in what style, and with what context. Null when nothing usable is selected. */
export function planPen(all: readonly El[], target: PenTarget, mode: PenMode): PenPlan | null {
  const els = all.filter(el => !el.isDeleted);
  const byId = new Map(els.map(el => [el.id, el]));

  if (target.kind === 'area') {
    const click = target.w < 40 && target.h < 40;
    const pt = { x: target.x + target.w / 2, y: target.y + target.h / 2 };
    const frame = els.filter(isFrame).reverse().find(f => inside(pt, f));
    const near = textsNear(els, [target.x, target.y, target.x + target.w, target.y + target.h], new Set(), frame?.id ?? null);
    const style = detectStyle(near);
    let left = target.x;
    let width = click ? style.size * 30 : target.w;
    if (frame) {
      const pad = framePad(frame);
      left = Math.max(left, frame.x + pad);
      width = Math.min(width, frame.x + frame.width - pad - left);
    }
    width = Math.max(width, style.size * 8);
    const rtlHint = ARABIC.test(near.map(textOf).join(' '));
    return {
      mode: 'add',
      left,
      top: target.y,
      width,
      frameId: frame?.id ?? null,
      removeIds: [],
      style,
      rtlHint,
      request: {
        frame: frameName(frame) || undefined,
        nearby: joinTexts(near, rtlHint, 2500) || undefined,
        words: roomInWords(width, style.size, click ? undefined : target.h),
      },
      label: frame ? `New area in “${frameName(frame) || 'frame'}”` : 'New area',
      canReplace: false,
    };
  }

  const sel = target.ids.map(id => byId.get(id)).filter((el): el is El => !!el);
  if (!sel.length) return null;
  const selIds = new Set(sel.map(el => el.id));

  // Text inside selected shapes counts as selected text.
  const bound = sel.flatMap(el => (el.boundElements ?? []).filter(b => b.type === 'text').map(b => byId.get(b.id)).filter((x): x is El => !!x));
  const selTexts = [...sel.filter(isText), ...bound.filter(b => !selIds.has(b.id))];
  const canReplace = selTexts.length > 0;

  // The frame this is about: a selected frame, or the one all selected elements belong to.
  const frames = sel.filter(isFrame);
  const owners = new Set(sel.filter(el => !isFrame(el)).map(el => el.frameId));
  const frame =
    frames.length === 1 && sel.every(el => el === frames[0] || el.frameId === frames[0].id)
      ? frames[0]
      : !frames.length && owners.size === 1 && [...owners][0]
        ? byId.get([...owners][0]!)
        : undefined;
  const frameOnly = !!frame && sel.length === 1 && sel[0] === frame;

  const content = sel.filter(el => !isFrame(el));
  const contextTexts = frameOnly ? els.filter(el => isText(el) && el.frameId === frame!.id) : selTexts;
  const rtlHint = ARABIC.test([...contextTexts, ...selTexts].map(textOf).join(' '));
  const selectedText = frameOnly ? '' : joinTexts(selTexts, rtlHint, 3000);
  const box = getCommonBounds(content.length ? content : sel) as [number, number, number, number];
  const near = textsNear(els, box, new Set(selTexts.map(t => t.id)), frame?.id ?? null);
  // A selected title sets the language, not the size: body text around it does (or a smaller size than the title).
  const titleOnly = selTexts.length > 0 && isTopicText(selectedText);
  const bodyNear = near.filter(t => isText(t) && textOf(t).split(/\s+/).length > 8);
  const style = titleOnly
    ? bodyNear.length
      ? detectStyle(bodyNear)
      : (() => {
          const t = detectStyle(selTexts);
          return { ...t, size: Math.max(16, Math.min(32, Math.round(t.size * 0.55))) };
        })()
    : detectStyle(selTexts.length ? [...selTexts, ...near] : near);
  const base = {
    frameId: frame?.id ?? null,
    style,
    rtlHint,
    canReplace,
    request: {
      selected: selectedText || undefined,
      frame: frameName(frame) || undefined,
      nearby: joinTexts(near, rtlHint, 2500) || undefined,
    } as PenPlan['request'],
  };
  const pad = frame ? framePad(frame) : 0;
  const innerLeft = frame ? frame.x + pad : -Infinity;
  const innerRight = frame ? frame.x + frame.width - pad : Infinity;

  if (mode === 'replace' && canReplace) {
    // One shape (or its label): rewrite the label in place.
    const single = sel.length === 1 ? sel[0] : null;
    const boxText =
      single && isText(single) && single.containerId
        ? single
        : single && !isText(single) && bound.length === 1
          ? bound[0]
          : null;
    if (boxText) {
      const container = isText(boxText) && boxText.containerId ? byId.get(boxText.containerId) : undefined;
      return {
        ...base,
        mode: 'box',
        left: boxText.x,
        top: boxText.y,
        width: container?.width ?? boxText.width,
        removeIds: [],
        boxTextId: boxText.id,
        request: { ...base.request, words: 25 },
        label: 'Text in shape',
      };
    }
    const free = selTexts.filter(t => isText(t) && !t.containerId);
    if (free.length) {
      const [x1, y1, x2, y2] = getCommonBounds(free);
      let width = Math.max(x2 - x1, style.size * 22);
      let left = rtlHint ? x2 - width : x1;
      if (frame) {
        left = Math.max(left, innerLeft);
        width = Math.min(width, innerRight - left);
      }
      return {
        ...base,
        // The rewrite keeps the look of the text it replaces.
        style: detectStyle(free),
        mode: 'replace',
        left,
        top: y1,
        width,
        removeIds: free.map(t => t.id),
        replacedBottom: y2,
        label: free.length === 1 ? 'Rewrite selected text' : `Rewrite ${free.length} texts`,
      };
    }
  }

  // Add: below the selection, or at the bottom of the selected frame.
  if (frameOnly) {
    const children = els.filter(el => el.frameId === frame!.id);
    const top = children.length ? getCommonBounds(children)[3] + style.size * 1.2 : frame!.y + pad;
    const width = innerRight - innerLeft;
    const left = innerLeft;
    const rest = frame!.y + frame!.height - pad - top;
    return {
      ...base,
      mode: 'add',
      left,
      top,
      width,
      removeIds: [],
      request: { ...base.request, words: roomInWords(width, style.size, rest > style.size * 4 ? rest : style.size * 8) },
      label: `Frame “${frameName(frame) || 'frame'}”`,
      avoid: true,
    };
  }
  const [x1, , x2, y2] = box;
  let width = Math.max(x2 - x1, style.size * 26);
  let left = rtlHint ? x2 - width : x1;
  if (frame) {
    left = Math.max(left, innerLeft);
    width = Math.min(width, innerRight - left);
  }
  return {
    ...base,
    mode: 'add',
    left,
    top: y2 + style.size * 1.2,
    width,
    removeIds: [],
    request: { ...base.request, words: roomInWords(width, style.size) },
    label: sel.length === 1 ? (isText(sel[0]) ? 'Below the selected text' : 'Below the selection') : `Below ${sel.length} elements`,
    avoid: true,
  };
}

/* ------------------------------- Layout ------------------------------- */

const CARD_FILLS = ['#e7f5ff', '#ebfbee', '#fff9db', '#f3f0ff', '#fff0f6', '#fff4e6'];
const CARD_STROKES = [NID.blue, NID.green, NID.orange, NID.violet, NID.red, NID.orange];

let seq = 0;
const rid = () => `pen-${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** Places text with real glyph widths inside [left, left + width]. */
class Writer {
  els: El[] = [];
  readonly start: number;

  constructor(
    readonly left: number,
    readonly width: number,
    readonly rtl: boolean,
    readonly font: number,
    private frameId: string | null,
    private runId: string,
  ) {
    this.start = rtl ? left + width : left;
  }

  /** Does `text` fit on one line of `maxW` (measured by Excalidraw)? */
  fitsOneLine(text: string, size: number, maxW: number) {
    const [el] = convertToExcalidrawElements(
      [{ type: 'text', x: 0, y: 0, text, fontSize: size, fontFamily: this.font } as ExcalidrawElementSkeleton],
      { regenerateIds: false },
    );
    return !measureWrapped(el as ExcalidrawTextElement, maxW).text.includes('\n');
  }

  private finish(el: El, extra: Partial<Mutable<El>> = {}): El {
    const out = { ...el, frameId: this.frameId, customData: { ...(el.customData ?? {}), aiPen: this.runId }, ...extra } as El;
    this.els.push(out);
    return out;
  }

  /**
   * A text element anchored at `x`: its left edge, its right edge for right-aligned
   * text, or its centre. With `maxW` it is a wrapped box (Excalidraw wraps it, so it
   * re-wraps when edited) shrunk to its longest line (lib/textFit.ts).
   */
  text(text: string, x: number, y: number, size: number, color: string, maxW?: number, align: 'left' | 'right' | 'center' = this.rtl ? 'right' : 'left'): El {
    const stored = !maxW && align === 'right' ? 'left' : align;
    const [raw] = convertToExcalidrawElements(
      [{ type: 'text', id: rid(), x: 0, y, text, fontSize: size, fontFamily: this.font, strokeColor: color, textAlign: stored } as ExcalidrawElementSkeleton],
      { regenerateIds: false },
    );
    const el = maxW ? fitTextElement({ ...(raw as ExcalidrawTextElement), x: 0, width: maxW }, maxW) : raw;
    const left = align === 'right' ? x - el.width : align === 'center' ? x - el.width / 2 : x;
    return this.finish(el, { x: left });
  }

  /** One line in several colours, tagged like Nid rows so ArchEditor re-spaces them after the font loads. */
  row(parts: { text: string; color: string }[], y: number, size: number): El[] {
    const gap = Math.round(size * 0.3);
    const group = rid();
    let cursor = this.start;
    return parts.map((p, i) => {
      const el = this.text(p.text, 0, y, size, p.color, undefined, 'left');
      const x = this.rtl ? cursor - el.width : cursor;
      cursor = this.rtl ? x - gap : x + el.width + gap;
      const placed = { ...el, x, groupIds: [group], customData: { ...el.customData, nidRun: i, nidDir: this.rtl ? 'rtl' : 'ltr', nidGap: gap } } as El;
      this.els[this.els.indexOf(el)] = placed;
      return placed;
    });
  }

  rect(x: number, y: number, w: number, h: number, fill: string, stroke: string, group: string): El {
    const [el] = convertToExcalidrawElements(
      [
        {
          type: 'rectangle',
          id: rid(),
          x,
          y,
          width: w,
          height: h,
          backgroundColor: fill,
          strokeColor: stroke,
          fillStyle: 'solid',
          roundness: { type: ROUNDNESS.ADAPTIVE_RADIUS },
        } as ExcalidrawElementSkeleton,
      ],
      { regenerateIds: false },
    );
    return this.finish(el, { groupIds: [group] });
  }

  bottom(els: El[]) {
    return els.length ? Math.max(...els.map(e => e.y + e.height)) : 0;
  }
}

export function answerIsRtl(blocks: PenBlock[]) {
  return ARABIC.test(blocksToPlainText(blocks));
}

/** Wait for the font the answer will be measured with. */
export async function loadPenFont(plan: PenPlan, blocks: PenBlock[]) {
  const font = plan.style.font ?? (answerIsRtl(blocks) ? FONT_FAMILY.Nunito : FONT_FAMILY.Excalifont);
  try {
    await Promise.race([document.fonts.load(`20px "${FONT_NAME[font]}"`, 'Aa ب'), new Promise(r => setTimeout(r, 2000))]);
  } catch {
    /* the fallback font measures close enough */
  }
}

/** Build the elements for the answer, in scene coordinates. */
export function layoutPenBlocks(blocks: PenBlock[], plan: PenPlan): El[] {
  const rtl = answerIsRtl(blocks);
  const font = plan.style.font ?? (rtl ? FONT_FAMILY.Nunito : FONT_FAMILY.Excalifont);
  const base = plan.style.size;
  const ink = plan.style.ink;
  const w = new Writer(plan.left, plan.width, rtl, font, plan.frameId, rid());
  const s = w.start;
  let y = plan.top;
  const gapAfter = Math.round(base * 0.9);

  for (const b of blocks) {
    let made: El[] = [];
    switch (b.type) {
      case 'heading': {
        const size = Math.round(base * 1.45);
        const i = b.term ? b.text.indexOf(b.term) : -1;
        const termColor = b.term && !ARABIC.test(b.term) && ARABIC.test(b.text) ? NID.blue : NID.orange;
        const parts =
          i >= 0
            ? [
                { text: b.text.slice(0, i).trim(), color: ink },
                { text: b.term!, color: termColor },
                { text: b.text.slice(i + b.term!.length).trim(), color: ink },
              ].filter(p => p.text)
            : [];
        const fits = parts.length > 1 && w.fitsOneLine(b.text, size, plan.width);
        made = fits ? w.row(parts, y, size) : [w.text(b.text, s, y, size, ink, plan.width)];
        break;
      }
      case 'paragraph':
        made = [w.text(b.text, s, y, base, ink, plan.width)];
        break;
      case 'bullets':
      case 'numbered': {
        let iy = y;
        b.items.forEach((item, n) => {
          const marker = b.type === 'bullets' ? '•' : `${n + 1}.`;
          const m = w.text(marker, s, iy, base, NID.orange, undefined, rtl ? 'right' : 'left');
          const indent = Math.max(base * 1.2, m.width + base * 0.45);
          const x = rtl ? s - indent : s + indent;
          const t = w.text(item, x, iy, base, ink, plan.width - indent);
          made.push(m, t);
          iy = w.bottom([t]) + base * 0.4;
        });
        break;
      }
      case 'definition': {
        const term = w.text(b.term, s, y, Math.round(base * 1.15), NID.orange, plan.width);
        const text = w.text(b.text, s, w.bottom([term]) + base * 0.25, base, ink, plan.width);
        made = [term, text];
        break;
      }
      case 'cards': {
        const n = b.items.length;
        const gap = base;
        const cols = Math.min(n, plan.width >= base * 40 ? 3 : plan.width >= base * 24 ? 2 : 1);
        const cardW = (plan.width - gap * (cols - 1)) / cols;
        const pad = Math.round(base * 0.8);
        let rowTop = y;
        for (let r = 0; r * cols < n; r++) {
          const row = b.items.slice(r * cols, r * cols + cols);
          // Measure first, so every card in a row gets the same height.
          const built = row.map((c, k) => {
            const idx = r * cols + k;
            const cardLeft = rtl ? plan.left + plan.width - (k + 1) * cardW - k * gap : plan.left + k * (cardW + gap);
            const anchor = rtl ? cardLeft + cardW - pad : cardLeft + pad;
            const before = w.els.length;
            const title = c.title ? w.text(c.title, anchor, rowTop + pad, Math.round(base * 1.05), CARD_STROKES[idx % 6], cardW - pad * 2) : null;
            const body = c.text
              ? w.text(c.text, anchor, title ? w.bottom([title]) + base * 0.35 : rowTop + pad, Math.round(base * 0.9), ink, cardW - pad * 2)
              : null;
            const texts = [title, body].filter((x): x is El => !!x);
            return { idx, cardLeft, texts, before, h: w.bottom(texts) - rowTop + pad };
          });
          const h = Math.max(...built.map(c => c.h));
          for (const c of built) {
            const group = rid();
            const rect = w.rect(c.cardLeft, rowTop, cardW, h, CARD_FILLS[c.idx % 6], CARD_STROKES[c.idx % 6], group);
            // Rectangle behind its texts; texts grouped with it.
            w.els.splice(w.els.indexOf(rect), 1);
            w.els.splice(c.before, 0, rect);
            for (const t of c.texts) {
              const i = w.els.indexOf(t);
              const g = { ...t, groupIds: [group] } as El;
              w.els[i] = g;
              made.push(g);
            }
            made.push(rect);
          }
          rowTop += h + gap;
        }
        break;
      }
    }
    if (made.length) y = w.bottom(made) + gapAfter;
  }
  return w.els;
}

/* ------------------------------- Apply ------------------------------- */

const bump = <T extends El>(el: T, patch: Partial<Mutable<T>>): T =>
  ({ ...el, ...patch, version: el.version + 1, versionNonce: Math.floor(Math.random() * 2 ** 31), updated: Date.now() }) as T;

/**
 * Slide the answer down until it no longer overlaps what is already on the board
 * (frames themselves and shape labels don't count: the shapes do).
 */
function moveBelowObstacles(created: El[], scene: readonly El[], plan: PenPlan): El[] {
  if (!created.length) return created;
  const margin = plan.style.size * 0.8;
  const others = scene
    .filter(el => !el.isDeleted && !isFrame(el) && !(isText(el) && el.containerId) && !plan.removeIds.includes(el.id))
    .map(el => getCommonBounds([el]));
  let [x1, y1, x2, y2] = getCommonBounds(created);
  let dy = 0;
  for (let i = 0; i < 40; i++) {
    const hits = others.filter(([a, b, c, d]) => a < x2 + margin && c > x1 - margin && b < y2 + dy + margin && d > y1 + dy - margin);
    if (!hits.length) break;
    dy = Math.max(...hits.map(h => h[3])) + margin * 1.5 - y1;
  }
  if (!dy) return created;
  return created.map(el => ({ ...el, y: el.y + dy }) as El);
}

/**
 * A rewrite that came out taller than the text it replaced: move what sits below
 * it (same frame, or the same column on a free board) down by the difference,
 * so the longer text doesn't cover it.
 */
function pushDown(scene: El[], created: El[], plan: PenPlan): { next: El[]; moved: El[] } {
  const [cx1, , cx2, newBottom] = getCommonBounds(created);
  const grow = newBottom - plan.replacedBottom!;
  if (grow <= 1) return { next: scene, moved: [] };
  const line = plan.replacedBottom! - 2;
  const below = (el: El) => {
    if (el.isDeleted || isFrame(el)) return false;
    const [x1, y1, x2] = getCommonBounds([el]);
    if (y1 < line) return false;
    if (plan.frameId) return el.frameId === plan.frameId;
    return x1 < cx2 + 200 && x2 > cx1 - 200;
  };
  const ids = new Set(scene.filter(below).map(el => el.id));
  // Labels move with their shapes.
  for (const el of scene) if (isText(el) && el.containerId && ids.has(el.containerId)) ids.add(el.id);
  const moved: El[] = [];
  const next = scene.map(el => {
    if (!ids.has(el.id)) return el;
    const m = bump(el, { y: el.y + grow });
    moved.push(m);
    return m;
  });
  return { next, moved };
}

/**
 * The scene after writing the answer: new elements added (or the shape label
 * rewritten), replaced text deleted, and the frame grown when the text runs past it.
 * Returns the new scene and the ids to select.
 */
export function applyPen(scene: readonly El[], plan: PenPlan, blocks: PenBlock[]): { elements: El[]; select: string[] } {
  if (plan.mode === 'box' && plan.boxTextId) {
    const text = blocksToPlainText(blocks);
    const rtl = ARABIC.test(text);
    let next = scene.map(el =>
      el.id === plan.boxTextId ? bump(el as ExcalidrawTextElement, { text, originalText: text, textAlign: rtl ? 'right' : 'center' }) : el,
    );
    next = restoreElements(next, null, { refreshDimensions: true, repairBindings: true }) as El[];
    // Grow the shape when the new label is taller than it.
    const label = next.find(el => el.id === plan.boxTextId) as ExcalidrawTextElement | undefined;
    const container = label?.containerId ? next.find(el => el.id === label.containerId) : undefined;
    if (label && container && label.height + 20 > container.height) {
      next = next.map(el => (el.id === container.id ? bump(el, { height: label.height + 30 }) : el));
      next = restoreElements(next, null, { refreshDimensions: true, repairBindings: true }) as El[];
    }
    return { elements: next, select: container ? [container.id] : [plan.boxTextId] };
  }

  let created = layoutPenBlocks(blocks, plan);
  if (plan.avoid) created = moveBelowObstacles(created, scene, plan);
  const remove = new Set(plan.removeIds);
  let next = scene.map(el => (remove.has(el.id) ? bump(el, { isDeleted: true }) : el));
  let moved: El[] = [];
  if (plan.mode === 'replace' && plan.replacedBottom !== undefined && created.length) {
    ({ next, moved } = pushDown(next, created, plan));
  }
  if (plan.frameId && created.length) {
    const bottom = getCommonBounds([...created, ...moved])[3];
    next = next.map(el => {
      if (el.id !== plan.frameId) return el;
      const pad = framePad(el);
      return bottom + pad > el.y + el.height ? bump(el, { height: bottom + pad - el.y }) : el;
    });
  }
  return { elements: [...next, ...created], select: created.map(el => el.id) };
}
