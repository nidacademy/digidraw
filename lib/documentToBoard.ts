/**
 * A document on a whiteboard (browser only): the document's content laid out
 * as board elements in one frame named after it, read top to bottom like the page.
 *
 *  - Text (headings, paragraphs, lists, checklists, quotes, code, tables) goes
 *    through the AI Pen's writer (lib/penLayout.ts), so it wraps at the column
 *    width and Arabic blocks are right-aligned, each block in its own direction.
 *  - Pictures become image elements (their files are returned, to store).
 *  - Drawings come back as their own shapes, still editable (fresh ids).
 *
 * No AI: the content is copied as it is.
 */
import { convertToExcalidrawElements, FONT_FAMILY, getCommonBounds } from '@excalidraw/excalidraw';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';
import type { BinaryFileData, DataURL } from '@excalidraw/excalidraw/types';
import type { FileId } from '@excalidraw/excalidraw/element/types';
import type { JSONContent } from '@tiptap/react';
import type { PenBlock } from '@/lib/aiPen';
import { layoutPenBlocks, type PenPlan } from '@/lib/penLayout';
import { cloneWithNewIds } from '@/lib/libraryInsert';
import { NID } from '@/lib/nidStyle';

type El = ExcalidrawElement;

/** Body text size and column width on the board (about a page's measure). */
const SIZE = 20;
const COLUMN = 760;
const PAD = 64;
/** Top-left of the frame (not 0: Excalidraw refits frames at 0). */
const ORIGIN = { x: 100, y: 100 };

const rid = () => Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8);

/* ---------------------------- document → parts ---------------------------- */

type Part =
  | { kind: 'text'; block: PenBlock; size: number }
  | { kind: 'image'; src: string }
  | { kind: 'drawing'; elements: El[] }
  | { kind: 'gap' };

/** Plain text of a node: hard breaks become line breaks. */
function textOf(node: JSONContent): string {
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return '\n';
  return (node.content ?? []).map(textOf).join('');
}

/** List items as lines; nested lists follow their item, indented with a dash. */
function listItems(list: JSONContent, depth = 0): string[] {
  const out: string[] = [];
  for (const item of list.content ?? []) {
    const checked = item.type === 'taskItem' ? (item.attrs?.checked ? '✓ ' : '☐ ') : '';
    const own = (item.content ?? []).filter(c => !/List$/.test(c.type ?? '')).map(textOf).join(' ').trim();
    if (own) out.push(`${depth ? '– ' : ''}${checked}${own}`);
    for (const sub of (item.content ?? []).filter(c => /List$/.test(c.type ?? ''))) out.push(...listItems(sub, depth + 1));
  }
  return out;
}

function toParts(doc: JSONContent): Part[] {
  const parts: Part[] = [];
  const text = (block: PenBlock, size = SIZE) => parts.push({ kind: 'text', block, size });
  for (const node of doc.content ?? []) {
    switch (node.type) {
      case 'heading': {
        const t = textOf(node).trim();
        const level = (node.attrs?.level as number) ?? 2;
        if (t) text({ type: 'heading', text: t }, level === 1 ? Math.round(SIZE * 1.3) : level === 3 ? Math.round(SIZE * 0.85) : SIZE);
        break;
      }
      case 'paragraph':
      case 'blockquote':
      case 'codeBlock': {
        const t = (node.type === 'blockquote' ? (node.content ?? []).map(textOf).join('\n') : textOf(node)).trim();
        if (t) text({ type: 'paragraph', text: t });
        else if (node.type === 'paragraph' && parts.length && parts[parts.length - 1].kind !== 'gap') parts.push({ kind: 'gap' });
        break;
      }
      case 'bulletList':
      case 'taskList': {
        const items = listItems(node);
        if (items.length) text({ type: 'bullets', items });
        break;
      }
      case 'orderedList': {
        const items = listItems(node);
        if (items.length) text({ type: 'numbered', items });
        break;
      }
      case 'table': {
        // One line per row, cells separated by a dot.
        const rows = (node.content ?? []).map(row => (row.content ?? []).map(cell => textOf(cell).replace(/\s+/g, ' ').trim()).join('  ·  '));
        const lines = rows.filter(r => r.replace(/[\s·]/g, ''));
        if (lines.length) text({ type: 'paragraph', text: lines.join('\n') });
        break;
      }
      case 'image':
        if (typeof node.attrs?.src === 'string') parts.push({ kind: 'image', src: node.attrs.src });
        break;
      case 'drawing': {
        const els = (node.attrs?.elements as El[] | undefined)?.filter(el => !el.isDeleted);
        if (els?.length) parts.push({ kind: 'drawing', elements: els });
        else if (typeof node.attrs?.src === 'string') parts.push({ kind: 'image', src: node.attrs.src });
        break;
      }
      case 'horizontalRule':
        parts.push({ kind: 'gap' });
        break;
    }
  }
  return parts;
}

/* -------------------------------- layout --------------------------------- */

const imageSize = (src: string) =>
  new Promise<{ w: number; h: number }>(resolve => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth || 400, h: img.naturalHeight || 300 });
    img.onerror = () => resolve({ w: 400, h: 300 });
    img.src = src;
  });

const mimeOf = (src: string) => /^data:([^;,]+)/.exec(src)?.[1] ?? 'image/png';

export interface BoardContent {
  elements: El[];
  files: BinaryFileData[];
}

/**
 * The document as board elements, at the origin. Waits for the board font
 * (Nunito, readable for long text in both directions) before measuring.
 */
export async function documentToBoard(title: string, doc: JSONContent): Promise<BoardContent> {
  try {
    await Promise.race([document.fonts.load(`${SIZE}px "Nunito"`, 'Aa ب'), new Promise(r => setTimeout(r, 2000))]);
  } catch {
    /* the fallback font measures close enough; the editor re-measures when it loads */
  }

  const frameId = rid();
  const left = ORIGIN.x + PAD;
  let y = ORIGIN.y + PAD;
  const out: El[] = [];
  const files: BinaryFileData[] = [];
  const plan = (size: number): PenPlan => ({
    mode: 'add',
    left,
    top: y,
    width: COLUMN,
    frameId,
    removeIds: [],
    style: { font: FONT_FAMILY.Nunito, size, ink: NID.ink },
    rtlHint: false,
    request: {},
    label: '',
    canReplace: false,
  });
  const place = (els: El[], gap: number) => {
    if (!els.length) return;
    out.push(...els);
    y = getCommonBounds(els)[3] + gap;
  };

  // The title, large, at the top of the frame.
  place(layoutPenBlocks([{ type: 'heading', text: title }], plan(Math.round(SIZE * 1.6))), SIZE * 1.4);

  for (const part of toParts(doc)) {
    if (part.kind === 'gap') {
      y += SIZE;
    } else if (part.kind === 'text') {
      // One block at a time, so each takes its own direction (Arabic and English can mix).
      const gap = part.block.type === 'heading' ? SIZE * 0.6 : SIZE * 0.9;
      place(layoutPenBlocks([part.block], plan(part.size)), gap);
    } else if (part.kind === 'image') {
      const { w, h } = await imageSize(part.src);
      const scale = Math.min(1, COLUMN / w); // wider pictures shrink to the column
      const fileId = rid() as FileId;
      files.push({ id: fileId, dataURL: part.src as DataURL, mimeType: mimeOf(part.src) as BinaryFileData['mimeType'], created: Date.now() });
      const [img] = convertToExcalidrawElements([
        { type: 'image', fileId, x: left, y, width: Math.round(w * scale), height: Math.round(h * scale) } as unknown as ExcalidrawElementSkeleton,
      ]);
      place([{ ...img, frameId, status: 'saved' } as El], SIZE * 1.2);
    } else {
      // The drawing's own shapes, moved under the text (a nested frame keeps its own frame).
      const [x1, y1] = getCommonBounds(part.elements);
      const copies = cloneWithNewIds(part.elements, left - x1, y - y1).map(el =>
        el.frameId || el.type === 'frame' ? el : ({ ...el, frameId } as El),
      );
      place(copies, SIZE * 1.2);
    }
  }

  // The frame around everything, named after the document (x/y not 0: see CLAUDE.md).
  const [, , x2, y2] = getCommonBounds(out);
  const [frame] = convertToExcalidrawElements([
    {
      type: 'frame',
      id: frameId,
      name: title,
      x: ORIGIN.x,
      y: ORIGIN.y,
      width: Math.max(COLUMN, x2 - left) + PAD * 2,
      height: y2 - ORIGIN.y + PAD,
      children: [],
    } as unknown as ExcalidrawElementSkeleton,
  ], { regenerateIds: false });
  return { elements: [...out, frame as El], files };
}

/** Elements moved to the right of a board's existing content (with a gap), top-aligned with it. */
export function placeBeside(existing: readonly El[], added: El[]): El[] {
  const live = existing.filter(el => !el.isDeleted);
  if (!live.length) return added;
  const [, minY, maxX] = getCommonBounds(live);
  const [ax, ay] = getCommonBounds(added);
  const dx = maxX + 240 - ax;
  const dy = minY - ay;
  return added.map(el => ({ ...el, x: el.x + dx, y: el.y + dy }) as El);
}
