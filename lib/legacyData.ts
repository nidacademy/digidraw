/**
 * One-time move of data saved under the app's earlier name, so boards, images,
 * the shape library, AI keys and settings survive the rename to Skairo.
 * This file (and one line in electron/main.cjs, the Mac app's old data folder)
 * are the only places that name the old keys.
 *
 * - localStorage: every `<old>_*` key becomes `skairo_*` (moved, not copied,
 *   so the boards don't take twice the storage quota).
 * - IndexedDB: the `<old>-files` database (images + shape library) is copied
 *   into `skairo-files`, built-in library ids are renamed, then the old one
 *   is deleted.
 */

const OLD = 'archdraw';
const NEW = 'skairo';
const DONE_KEY = `${NEW}_legacy_moved_v1`;

/** Old built-in library ids (`<old>-<kind>`, pack `<old>`) → Skairo ids. */
const renameId = (id: unknown) => (typeof id === 'string' && (id === OLD || id.startsWith(`${OLD}-`)) ? NEW + id.slice(OLD.length) : id);

export function moveLegacyLocalStorage() {
  if (typeof localStorage === 'undefined') return;
  try {
    if (localStorage.getItem(DONE_KEY)) return;
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(`${OLD}_`)) continue;
      const next = `${NEW}_${key.slice(OLD.length + 1)}`;
      let value = localStorage.getItem(key);
      if (value === null) continue;
      if (localStorage.getItem(next) !== null) {
        localStorage.removeItem(key); // already moved
        continue;
      }
      // The remembered AI template id changed with the name.
      if (next === `${NEW}_ai_prefs_v1`) value = value.replace(`"template":"${OLD}"`, `"template":"${NEW}"`);
      try {
        localStorage.setItem(next, value);
        localStorage.removeItem(key);
      } catch {
        // Quota: free the old copy first, put it back if the new one still doesn't fit.
        localStorage.removeItem(key);
        try {
          localStorage.setItem(next, value);
        } catch {
          localStorage.setItem(key, value);
        }
      }
    }
    localStorage.setItem(DONE_KEY, '1');
  } catch (e) {
    console.error('Could not move saved data:', e);
  }
}

const req2p = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

/** Opens the old database only if it exists (never creates it). */
function openOld(): Promise<IDBDatabase | null> {
  return new Promise(resolve => {
    const req = indexedDB.open(`${OLD}-files`);
    let created = false;
    req.onupgradeneeded = () => {
      created = true; // it did not exist: abort so nothing is created
      req.transaction?.abort();
    };
    req.onsuccess = () => resolve(created ? null : req.result);
    req.onerror = () => resolve(null);
  });
}

function fixLibrary(key: IDBValidKey, value: unknown): unknown {
  if (key === 'library' && value && typeof value === 'object' && Array.isArray((value as { libraryItems?: unknown[] }).libraryItems)) {
    const v = value as { libraryItems: { id: string }[] };
    return { ...v, libraryItems: v.libraryItems.map(i => ({ ...i, id: renameId(i.id) })) };
  }
  if (key === 'libraryPacks' && Array.isArray(value)) {
    return value.map((p: { id: string; source?: string; itemIds?: string[] }) => ({
      ...p,
      id: renameId(p.id),
      source: renameId(p.source),
      itemIds: Array.isArray(p.itemIds) ? p.itemIds.map(renameId) : p.itemIds,
    }));
  }
  return value;
}

/** Copies the old IndexedDB database into `db` (the new, just-created one) and deletes the old one. */
export async function moveLegacyIndexedDb(db: IDBDatabase): Promise<void> {
  const old = await openOld();
  if (!old) {
    indexedDB.deleteDatabase(`${OLD}-files`);
    return;
  }
  try {
    for (const name of ['files', 'kv']) {
      if (!old.objectStoreNames.contains(name) || !db.objectStoreNames.contains(name)) continue;
      const store = old.transaction(name, 'readonly').objectStore(name);
      const [keys, values] = await Promise.all([req2p(store.getAllKeys()), req2p(store.getAll())]);
      const tx = db.transaction(name, 'readwrite');
      keys.forEach((k, i) => tx.objectStore(name).put(name === 'kv' ? fixLibrary(k, values[i]) : values[i], k));
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
    old.close();
    indexedDB.deleteDatabase(`${OLD}-files`);
  } catch (e) {
    old.close();
    console.error('Could not move saved images and library:', e);
  }
}
