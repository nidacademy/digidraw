import type { BinaryFileData, BinaryFiles } from '@excalidraw/excalidraw/types';
import type { WhiteboardProject } from '@/types/whiteboard';
import { TEMPLATES, templateElements, type BoardTemplate } from '@/lib/templates';
import { normalizeProjects } from '@/lib/legacyMigration';
import { moveLegacyIndexedDb, moveLegacyLocalStorage } from '@/lib/legacyData';

moveLegacyLocalStorage();

const STORAGE_KEY = 'skairo_boards_v4';
const LEGACY_STORAGE_KEY = 'skairo_boards_v3';
const CURRENT_BOARD_KEY = 'skairo_current_board_id_v3';
const CURRENT_SCREEN_KEY = 'skairo_current_screen_v3';

export const newProjectId = () => 'proj-' + Math.random().toString(36).slice(2, 11);

export function projectFromTemplate(t: BoardTemplate, id = newProjectId(), now = Date.now()): WhiteboardProject {
  return {
    id,
    title: t.title,
    category: t.category,
    thumbnailColor: t.thumbnailColor,
    isFavorite: false,
    createdAt: now,
    updatedAt: now,
    elements: templateElements(t),
  };
}

export function getStoredProjects(): WhiteboardProject[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return normalizeProjects(JSON.parse(raw));

    // First run on the Excalidraw engine: migrate boards from the old format.
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    // A new install starts with no boards.
    const projects = legacy ? normalizeProjects(JSON.parse(legacy)) : [];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    return projects;
  } catch (e) {
    console.error('Failed to load projects:', e);
    return [];
  }
}

/** Returns false when the browser refused the write (usually quota exceeded). */
export function saveStoredProjects(projects: WhiteboardProject[]): boolean {
  if (typeof window === 'undefined') return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    return true;
  } catch (e) {
    console.error('Failed to save projects:', e);
    return false;
  }
}

function getItem(key: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function setItem(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    console.error(`Failed to save ${key}:`, e);
  }
}

export const getStoredCurrentBoardId = () => getItem(CURRENT_BOARD_KEY, 'proj-1');
export const saveStoredCurrentBoardId = (id: string) => setItem(CURRENT_BOARD_KEY, id);
export const getStoredCurrentScreen = () => getItem(CURRENT_SCREEN_KEY, 'boards');
export const saveStoredCurrentScreen = (screen: string) => setItem(CURRENT_SCREEN_KEY, screen);

/* ------------------------------------------------------------------ */
/* IndexedDB, for data too big for localStorage:                       */
/*  - `files`: images pasted into boards, keyed by Excalidraw FileId    */
/*  - `kv`: misc. blobs such as the shape library (lib/libraryStore.ts) */
/* ------------------------------------------------------------------ */

const DB_NAME = 'skairo-files';
const STORE = 'files';
const KV_STORE = 'kv';

function openRaw(): Promise<{ db: IDBDatabase; created: boolean }> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 2);
    let created = false;
    req.onupgradeneeded = e => {
      created = e.oldVersion === 0;
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      if (!db.objectStoreNames.contains(KV_STORE)) db.createObjectStore(KV_STORE);
    };
    req.onsuccess = () => resolve({ db: req.result, created });
    req.onerror = () => reject(req.error);
  });
}

// The first open creates the database and moves data saved under the app's
// earlier name into it (lib/legacyData.ts); every other open waits for that.
let ready: Promise<void> | null = null;

async function openDb(): Promise<IDBDatabase> {
  ready ??= openRaw().then(async ({ db, created }) => {
    if (created) await moveLegacyIndexedDb(db);
    db.close();
  });
  await ready;
  return (await openRaw()).db;
}

export async function loadFiles(ids: string[]): Promise<BinaryFiles> {
  const files: BinaryFiles = {};
  if (!ids.length || typeof indexedDB === 'undefined') return files;
  try {
    const db = await openDb();
    const tx = db.transaction(STORE, 'readonly');
    const store = tx.objectStore(STORE);
    await Promise.all(
      ids.map(id => new Promise<void>(resolve => {
        const req = store.get(id);
        req.onsuccess = () => {
          if (req.result) files[id] = req.result as BinaryFileData;
          resolve();
        };
        req.onerror = () => resolve();
      })),
    );
    db.close();
  } catch (e) {
    console.error('Failed to load images:', e);
  }
  return files;
}

export async function saveFiles(files: BinaryFileData[]): Promise<void> {
  if (!files.length || typeof indexedDB === 'undefined') return;
  try {
    const db = await openDb();
    const tx = db.transaction(STORE, 'readwrite');
    files.forEach(f => tx.objectStore(STORE).put(f, f.id));
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch (e) {
    console.error('Failed to save images:', e);
  }
}

export async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const req = db.transaction(KV_STORE, 'readonly').objectStore(KV_STORE).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(KV_STORE, 'readwrite');
    tx.objectStore(KV_STORE).put(value, key);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function idbDelete(key: string): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(KV_STORE, 'readwrite');
    tx.objectStore(KV_STORE).delete(key);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
