/**
 * Documents (the Documents screen): rich-text pages for collecting notes and
 * organising ideas, edited with Tiptap (components/DocumentEditor.tsx).
 *
 * Stored in IndexedDB (`skairo-files`, `kv` store), because pasted images make
 * them too big for localStorage:
 *  - `docs:index`: the list (DocMeta[]: titles, previews, dates, no content)
 *  - `doc:<id>`: one document's Tiptap JSON
 *
 * The list is a small external store (useDocuments) so the sidebar and the
 * screen stay in sync. Backups include documents (lib/boardExport.ts).
 */
import { useSyncExternalStore } from 'react';
import type { JSONContent } from '@tiptap/react';
import { idbDelete, idbGet, idbSet } from '@/lib/storage';

const INDEX_KEY = 'docs:index';
const docKey = (id: string) => `doc:${id}`;
/** The document open on the Documents screen (empty = the list). */
const CURRENT_DOC_KEY = 'skairo_current_document_v1';

export interface DocMeta {
  id: string;
  title: string;
  /** The first few lines as plain text, for cards and search. */
  preview: string;
  words: number;
  createdAt: number;
  updatedAt: number;
  isFavorite?: boolean;
}

export interface DigiDrawDocument extends DocMeta {
  content: JSONContent;
}

export const PREVIEW_CHARS = 240;
export const UNTITLED = 'Untitled document';

export const newDocId = () => 'doc-' + Math.random().toString(36).slice(2, 11);

export const emptyContent = (): JSONContent => ({ type: 'doc', content: [{ type: 'paragraph' }] });

/* ------------------------------- the list -------------------------------- */

let docs: DocMeta[] | null = null; // null until loaded
let failed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

const sortDocs = (list: DocMeta[]) => [...list].sort((a, b) => b.updatedAt - a.updatedAt);

function isMeta(v: unknown): v is DocMeta {
  const d = v as DocMeta;
  return !!d && typeof d.id === 'string' && typeof d.title === 'string' && typeof d.updatedAt === 'number';
}

let loading: Promise<void> | null = null;
function ensureLoaded() {
  if (docs || loading || typeof indexedDB === 'undefined') return;
  loading = idbGet<unknown>(INDEX_KEY)
    .then(raw => {
      docs = sortDocs(Array.isArray(raw) ? raw.filter(isMeta) : []);
    })
    .catch(e => {
      console.error('Failed to load documents:', e);
      failed = true;
      docs = [];
    })
    .finally(() => emit());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  ensureLoaded();
  return () => listeners.delete(l);
};
const EMPTY: DocMeta[] = [];

/** The documents, newest first; `loaded` is false while IndexedDB is read. */
export function useDocuments(): { docs: DocMeta[]; loaded: boolean; failed: boolean } {
  const list = useSyncExternalStore(subscribe, () => docs, () => null);
  return { docs: list ?? EMPTY, loaded: list !== null, failed };
}

async function writeIndex(next: DocMeta[]) {
  docs = sortDocs(next);
  emit();
  await idbSet(INDEX_KEY, docs);
}

async function allDocs(): Promise<DocMeta[]> {
  ensureLoaded();
  await loading;
  return docs ?? [];
}

/** The documents, newest first, read from IndexedDB (for Claude's tools, outside React). */
export async function listDocuments(): Promise<DocMeta[]> {
  return sortDocs(await allDocs());
}

/* ------------------------------ one document ----------------------------- */

export async function loadDocumentContent(id: string): Promise<JSONContent> {
  const raw = await idbGet<JSONContent>(docKey(id));
  return raw && typeof raw === 'object' && raw.type === 'doc' ? raw : emptyContent();
}

export async function createDocument(title = UNTITLED, content: JSONContent = emptyContent()): Promise<DocMeta> {
  const now = Date.now();
  const meta: DocMeta = { id: newDocId(), title, preview: '', words: 0, createdAt: now, updatedAt: now };
  await idbSet(docKey(meta.id), content);
  await writeIndex([meta, ...(await allDocs())]);
  return meta;
}

/** Save a change: the content (with its preview and word count) and/or the title. */
export async function saveDocument(
  id: string,
  patch: { title?: string; content?: JSONContent; preview?: string; words?: number },
): Promise<void> {
  if (patch.content) await idbSet(docKey(id), patch.content);
  const list = await allDocs();
  const { content, ...meta } = patch;
  void content;
  await writeIndex(list.map(d => (d.id === id ? { ...d, ...meta, updatedAt: Date.now() } : d)));
}

export async function toggleDocumentFavorite(id: string): Promise<void> {
  const list = await allDocs();
  // A favourite doesn't change the "edited" date.
  docs = list.map(d => (d.id === id ? { ...d, isFavorite: !d.isFavorite } : d));
  emit();
  await idbSet(INDEX_KEY, docs);
}

export async function duplicateDocument(id: string): Promise<DocMeta | undefined> {
  const src = (await allDocs()).find(d => d.id === id);
  if (!src) return undefined;
  const content = await loadDocumentContent(id);
  const now = Date.now();
  const copy: DocMeta = { ...src, id: newDocId(), title: `${src.title} (Copy)`, createdAt: now, updatedAt: now, isFavorite: false };
  await idbSet(docKey(copy.id), content);
  await writeIndex([copy, ...(await allDocs())]);
  return copy;
}

/** Removes the document and its content. */
export async function deleteDocument(id: string): Promise<void> {
  await writeIndex((await allDocs()).filter(d => d.id !== id));
  await idbDelete(docKey(id));
}

/* ------------------------------ backups ---------------------------------- */

/** Every document with its content, for a backup file. */
export async function exportAllDocuments(): Promise<DigiDrawDocument[]> {
  const list = await allDocs();
  return Promise.all(list.map(async d => ({ ...d, content: await loadDocumentContent(d.id) })));
}

/** Documents from a backup file, checked; anything malformed is dropped. */
export function normalizeDocuments(raw: unknown): DigiDrawDocument[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((d): d is DigiDrawDocument => isMeta(d) && !!(d as DigiDrawDocument).content && (d as DigiDrawDocument).content.type === 'doc')
    .map(d => ({
      id: d.id,
      title: d.title || UNTITLED,
      preview: typeof d.preview === 'string' ? d.preview.slice(0, PREVIEW_CHARS) : '',
      words: typeof d.words === 'number' ? d.words : 0,
      createdAt: typeof d.createdAt === 'number' ? d.createdAt : d.updatedAt,
      updatedAt: d.updatedAt,
      isFavorite: !!d.isFavorite,
      content: d.content,
    }));
}

/** Replace every document with the ones from a backup. */
export async function replaceAllDocuments(next: DigiDrawDocument[]): Promise<void> {
  const old = await allDocs();
  for (const d of next) await idbSet(docKey(d.id), d.content);
  const keep = new Set(next.map(d => d.id));
  for (const d of old) if (!keep.has(d.id)) await idbDelete(docKey(d.id));
  await writeIndex(next.map(({ content, ...meta }) => (void content, meta)));
}

/* --------------------------- which one is open ---------------------------- */

export function getCurrentDocId(): string {
  try {
    return localStorage.getItem(CURRENT_DOC_KEY) || '';
  } catch {
    return '';
  }
}

export function setCurrentDocId(id: string) {
  try {
    if (id) localStorage.setItem(CURRENT_DOC_KEY, id);
    else localStorage.removeItem(CURRENT_DOC_KEY);
  } catch {
    /* ignore */
  }
}

/** Image file ids used by the drawings in a document (components/DocumentDrawing.tsx), for backups. */
export function drawingFileIds(content: JSONContent): string[] {
  const out: string[] = [];
  const walk = (node: JSONContent) => {
    const els = node.type === 'drawing' ? (node.attrs?.elements as { type?: string; fileId?: string; isDeleted?: boolean }[] | undefined) : undefined;
    els?.forEach(el => el.type === 'image' && el.fileId && !el.isDeleted && out.push(el.fileId));
    node.content?.forEach(walk);
  };
  walk(content);
  return out;
}
