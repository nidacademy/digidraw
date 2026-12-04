/**
 * Browser side of AI-filled library templates (see lib/templateFill.ts):
 * list a template's text slots in reading order, then write the model's
 * answers back into the same elements, re-measured with Excalidraw's own code.
 */
import { restoreElements } from '@excalidraw/excalidraw';
import type { ExcalidrawElement, ExcalidrawTextElement } from '@excalidraw/excalidraw/element/types';
import type { FillGroup, FillSlot, SlotKind } from '@/lib/templateFill';
import { realignNidRows } from '@/lib/nidStyle';

type El = ExcalidrawElement;
type Mutable<T> = { -readonly [K in keyof T]: T[K] };

const ARABIC = /[؀-ۿ]/;
const LETTER = /\p{L}/u;
/** Excalidraw's padding between a container and its label. */
const BOUND_PAD = 5;

export interface SlotPlan {
  groups: FillGroup[];
  /** Slot id → element id, and whether the slot is a frame name. */
  targets: Map<string, { id: string; frame: boolean }>;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 20;
};

/** Frames in presentation order: leading number first, then top to bottom, left to right. */
function orderFrames(frames: El[]): El[] {
  const num = (f: El) => {
    const m = /^\s*(\d+)/.exec((f as { name?: string | null }).name ?? '');
    return m ? Number(m[1]) : Infinity;
  };
  return [...frames].sort((a, b) => num(a) - num(b) || a.y - b.y || a.x - b.x);
}

/** Text items in reading order: rows top to bottom, each row right to left when it holds Arabic. */
function readingOrder(items: { el: ExcalidrawTextElement; x: number; y: number }[]) {
  const byY = [...items].sort((a, b) => a.y - b.y);
  const rows: (typeof items)[] = [];
  for (const it of byY) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(it.y - row[0].y) < Math.max(10, it.el.fontSize * 0.6)) row.push(it);
    else rows.push([it]);
  }
  return rows.flatMap(row => {
    const rtl = row.some(it => ARABIC.test(it.el.text));
    return [...row].sort((a, b) => (rtl ? b.x - a.x : a.x - b.x));
  });
}

/** The template's text slots, grouped by frame, in reading order. */
export function collectSlots(els: readonly El[]): SlotPlan {
  const byId = new Map(els.map(e => [e.id, e]));
  const texts = els.filter((e): e is ExcalidrawTextElement => e.type === 'text' && !e.isDeleted && LETTER.test(e.text));
  const frames = orderFrames(els.filter(e => e.type === 'frame' && !e.isDeleted));
  const free = texts.filter(t => !t.containerId).map(t => t.fontSize);
  const base = median(free.length ? free : texts.map(t => t.fontSize));
  const targets: SlotPlan['targets'] = new Map();
  let n = 0;

  const slotOf = (t: ExcalidrawTextElement): FillSlot => {
    const flat = t.originalText || t.text;
    const len = flat.replace(/\n/g, ' ').length;
    const kind: SlotKind = t.containerId
      ? 'label'
      : t.fontSize >= base * 2
        ? 'title'
        : t.fontSize >= base * 1.25
          ? 'heading'
          : t.text.includes('\n')
            ? 'text'
            : 'line';
    const max = kind === 'text' ? Math.round(len * 1.2) + 10 : kind === 'label' ? Math.round(len * 1.4) + 8 : Math.round(len * 1.5) + 10;
    const id = `s${++n}`;
    targets.set(id, { id: t.id, frame: false });
    return { id, kind, text: flat, max };
  };

  const groupFor = (frameId: string | null): FillSlot[] => {
    const inside = texts.filter(t => {
      const host = t.containerId ? byId.get(t.containerId) : t;
      return (host?.frameId ?? t.frameId ?? null) === frameId;
    });
    return readingOrder(
      inside.map(el => {
        const host = el.containerId ? byId.get(el.containerId) : undefined;
        return { el, x: host?.x ?? el.x, y: host?.y ?? el.y };
      }),
    ).map(it => slotOf(it.el));
  };

  const groups: FillGroup[] = [];
  for (const f of frames) {
    const name = (f as { name?: string | null }).name ?? '';
    const slots = groupFor(f.id);
    if (name && LETTER.test(name)) {
      const id = `f${++n}`;
      targets.set(id, { id: f.id, frame: true });
      slots.unshift({ id, kind: 'frame', text: name, max: Math.max(40, name.length + 20) });
    }
    if (slots.length) groups.push({ frame: name, slots });
  }
  const loose = groupFor(null);
  if (loose.length) groups.push({ frame: '', slots: loose });
  return { groups, targets };
}

/**
 * The template's elements with the model's texts. Paragraphs are re-wrapped
 * at their original width, single Arabic lines keep their right edge, labels
 * are re-centred in their boxes (which grow if the text is taller), and
 * multi-colour lines are re-spaced.
 */
export function applySlots(els: readonly El[], plan: SlotPlan, answers: Record<string, string>): El[] {
  const next = new Map<string, Mutable<El>>(els.map(e => [e.id, { ...e } as Mutable<El>]));
  const keepRight = new Map<string, number>();

  for (const [slot, target] of plan.targets) {
    const text = answers[slot];
    const el = next.get(target.id);
    if (!text || !el) continue;
    if (target.frame) {
      const old = (el as { name?: string | null }).name ?? '';
      const num = /^\s*(\d+)\s*[-–.:]?\s*/.exec(old);
      // Frames present in number order: keep the number if the model dropped it.
      (el as { name: string }).name = num && !/^\s*\d/.test(text) ? `${num[1]} - ${text}` : text;
      continue;
    }
    const t = el as Mutable<ExcalidrawTextElement>;
    const multi = t.text.includes('\n');
    if (!t.containerId && multi) {
      // A paragraph or list: wrap at the width the template gave it.
      Object.assign(t, { text, originalText: text, autoResize: false, width: t.width });
    } else {
      // Single lines of Arabic are stored left-aligned but read from the right edge: in a
      // right-to-left template (its sample is Arabic) they keep that edge. In a left-to-right
      // one they keep the left edge, or a longer title would run out of the frame.
      const rtlSample = ARABIC.test(t.text);
      Object.assign(t, { text, originalText: text });
      if (!t.containerId && t.textAlign === 'left' && ARABIC.test(text) && rtlSample) keepRight.set(t.id, t.x + t.width);
    }
  }

  const measured = restoreElements([...next.values()] as El[], null, { refreshDimensions: true, repairBindings: true }) as Mutable<El>[];
  const byId = new Map(measured.map(e => [e.id, e]));
  for (const el of measured) {
    if (el.type !== 'text') continue;
    const t = el as Mutable<ExcalidrawTextElement>;
    const right = keepRight.get(t.id);
    if (right !== undefined) t.x = right - t.width;
    const box = t.containerId ? byId.get(t.containerId) : undefined;
    if (!box || box.type === 'arrow') continue;
    if (t.height > box.height - 2 * BOUND_PAD) box.height = t.height + 2 * BOUND_PAD;
    if (t.verticalAlign === 'middle') t.y = box.y + (box.height - t.height) / 2;
    else if (t.verticalAlign === 'top') t.y = box.y + BOUND_PAD;
    if (t.textAlign === 'center') t.x = box.x + (box.width - t.width) / 2;
    else if (t.textAlign === 'left') t.x = box.x + BOUND_PAD;
    else t.x = box.x + box.width - BOUND_PAD - t.width;
  }
  return realignNidRows(measured) ?? measured;
}
