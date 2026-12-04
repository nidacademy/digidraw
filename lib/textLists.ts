/**
 * Bulleted and numbered lists for board text (the format panel's list buttons).
 *
 * The engine's text has no list model, so a list is the text itself: each
 * non-empty line starts with "• " or "1. ", and `customData.skairoList` marks
 * the text as a list ('bullet' | 'number'). The whole text box is the list.
 * While typing, Enter adds the next marker (components/TextFormatBar.tsx);
 * `syncLists` (from the `fitScene` effect in ArchEditor) puts the markers and
 * the numbering right once the text is no longer being edited. Lines wrapped
 * by the box don't get a hanging indent.
 */
import type { ExcalidrawElement, ExcalidrawTextElement } from '@excalidraw/excalidraw/element/types';

type El = ExcalidrawElement;
export type ListKind = 'bullet' | 'number';

export const LIST_KEY = 'skairoList';
const BULLET = '• ';
/** A marker at the start of a line: "1. ", "12) ", "• ", "- ", "– ". */
const MARKER = /^\s*(?:\d+[.)]|[•\-–])\s+/;

export function listKind(el: El): ListKind | null {
  const v = el.customData?.[LIST_KEY];
  return v === 'bullet' || v === 'number' ? v : null;
}

/** The text with every non-empty line marked as `kind` (numbers counted in order), or unmarked for null. */
export function formatList(text: string, kind: ListKind | null): string {
  let n = 0;
  return text
    .split('\n')
    .map(line => {
      const body = line.replace(MARKER, '');
      if (!kind) return body;
      if (!body.trim()) return '';
      n += 1;
      return kind === 'bullet' ? `${BULLET}${body}` : `${n}. ${body}`;
    })
    .join('\n');
}

/** The marker for the line after `lines` (Enter while typing a list). */
export function nextMarker(kind: ListKind, linesBefore: string[]): string {
  if (kind === 'bullet') return BULLET;
  return `${linesBefore.filter(l => l.replace(MARKER, '').trim()).length + 1}. `;
}

/** True when a line holds a marker and nothing else (Enter on it ends the item). */
export const isEmptyItem = (line: string) => MARKER.test(line) && !line.replace(MARKER, '').trim();

const bump = <T extends El>(el: T, patch: Partial<T>): T =>
  ({ ...el, ...patch, version: el.version + 1, versionNonce: Math.floor(Math.random() * 2 ** 31), updated: Date.now() }) as T;

/**
 * Puts the markers and numbers of every list text right (not the one being
 * edited: its typing would be overwritten). Returns null when nothing changed;
 * changed texts still need measuring.
 */
export function syncLists(elements: readonly El[], editingId: string | null): El[] | null {
  let changed = false;
  const next = elements.map(el => {
    if (el.type !== 'text' || el.isDeleted || el.id === editingId) return el;
    const kind = listKind(el);
    if (!kind) return el;
    const t = el as ExcalidrawTextElement;
    const source = t.originalText || t.text;
    const fixed = formatList(source, kind);
    if (fixed === source) return el;
    changed = true;
    return bump(t, { text: fixed, originalText: fixed });
  });
  return changed ? next : null;
}
