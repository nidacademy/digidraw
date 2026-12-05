import { loadLibraryFromBlob } from '@excalidraw/excalidraw';
import type { ExcalidrawImperativeAPI, LibraryItem } from '@excalidraw/excalidraw/types';
import { NODE_KINDS } from '@/lib/diagramSpec';
import { NID_ITEM_IDS, NID_PACK_ID } from '@/lib/nidStyle';
import { EXPLAINER_ITEM_IDS, EXPLAINER_PACK_ID } from '@/lib/explainerTemplates';
import { idbGet, idbSet } from '@/lib/storage';
import { getLibraryItems } from '@/lib/libraryStore';
import { RECOMMENDED_LIBRARIES, libraryFileUrl } from '@/lib/recommendedLibraries';

/**
 * "Packs" group the items of the (flat) Excalidraw library into categories:
 * one per installed library, plus DigiDraw's built-in shapes. Items that
 * belong to no pack are the user's own ("My shapes").
 *
 * The items themselves live in the Excalidraw library (status "unpublished",
 * i.e. the personal library); a pack only records which item ids it owns.
 */

export interface LibraryPack {
  /** catalog source path, "skairo", or "file-…" for imported files */
  id: string;
  name: string;
  author?: string;
  itemIds: string[];
  addedAt: number;
}

// The built-in pack's id and its item ids (`skairo-<kind>`) are saved in the
// library, so they keep the old name.
export const BUILTIN_PACK_ID = 'skairo';
export const LIBRARY_TAB = 'digidraw-library';

const IDB_KEY = 'libraryPacks';
const LEGACY_INSTALLED_KEY = 'skairo_installed_libraries_v1';

const builtInPack = (): LibraryPack => ({
  id: BUILTIN_PACK_ID,
  name: 'DigiDraw shapes',
  author: 'DigiDraw',
  itemIds: NODE_KINDS.map(kind => `skairo-${kind}`),
  addedAt: 0,
});

const NID_PACK_SEEDED_KEY = 'packSeeded:nid-v1';

const nidPack = (): LibraryPack => ({
  id: NID_PACK_ID,
  name: 'Course pieces',
  author: 'DigiDraw',
  itemIds: NID_ITEM_IDS,
  addedAt: 1,
});

const EXPLAINER_PACK_SEEDED_KEY = 'packSeeded:explainer-v1';

const explainerPack = (): LibraryPack => ({
  id: EXPLAINER_PACK_ID,
  name: 'Explainer pieces',
  author: 'DigiDraw',
  itemIds: EXPLAINER_ITEM_IDS,
  addedAt: 2,
});

/* ----------------------------- store ------------------------------ */

let packs: LibraryPack[] = [builtInPack()];
let loadPromise: Promise<void> | null = null;
const listeners = new Set<() => void>();

export const getPacks = () => packs;

export function subscribePacks(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function setPacks(next: LibraryPack[]) {
  packs = next;
  listeners.forEach(fn => fn());
  void idbSet(IDB_KEY, next).catch(e => console.error('Failed to save library packs:', e));
}

export function loadPacks(): Promise<void> {
  loadPromise ??= (async () => {
    try {
      const stored = await idbGet<LibraryPack[]>(IDB_KEY);
      if (stored?.length) {
        // Built-in packs take their current name (older versions saved "Skairo shapes").
        const builtIn = new Map([builtInPack(), nidPack(), explainerPack()].map(p => [p.id, p]));
        const named = stored.map(p => (builtIn.has(p.id) ? { ...p, name: builtIn.get(p.id)!.name, author: builtIn.get(p.id)!.author } : p));
        packs = named.some(p => p.id === BUILTIN_PACK_ID) ? named : [builtInPack(), ...named];
        listeners.forEach(fn => fn());
      } else {
        setPacks([builtInPack()]);
        await migrateInstalledList();
      }
      // The Nid Academy pack is added once; if the user removes it, it stays removed.
      if (!(await idbGet<boolean>(NID_PACK_SEEDED_KEY))) {
        if (!packs.some(p => p.id === NID_PACK_ID)) setPacks([...packs, nidPack()]);
        await idbSet(NID_PACK_SEEDED_KEY, true);
      }
      if (!(await idbGet<boolean>(EXPLAINER_PACK_SEEDED_KEY))) {
        if (!packs.some(p => p.id === EXPLAINER_PACK_ID)) setPacks([...packs, explainerPack()]);
        await idbSet(EXPLAINER_PACK_SEEDED_KEY, true);
      }
    } catch (e) {
      console.error('Failed to load library packs:', e);
    }
  })();
  return loadPromise;
}

/**
 * The previous version only remembered which catalog libraries were added
 * (by source), not which items they brought. Rebuild packs for those by
 * matching item ids from the catalog files.
 */
async function migrateInstalledList() {
  let sources: string[] = [];
  try {
    sources = JSON.parse(localStorage.getItem(LEGACY_INSTALLED_KEY) || '[]');
  } catch {
    /* ignore */
  }
  if (!sources.length) return;
  const libIds = new Set(getLibraryItems().map(i => i.id));
  const migrated: LibraryPack[] = [];
  for (const source of sources) {
    try {
      const res = await fetch(libraryFileUrl(source));
      if (!res.ok) continue;
      const items = await loadLibraryFromBlob(await res.blob(), 'unpublished');
      const meta = findRecommended(source);
      migrated.push({
        id: source,
        name: meta?.name ?? nameFromSource(source),
        author: meta?.author,
        itemIds: items.map(i => i.id).filter(id => libIds.has(id)),
        addedAt: Date.now(),
      });
    } catch {
      /* offline: those items simply show under "My shapes" */
    }
  }
  if (migrated.length) setPacks([...packs, ...migrated]);
  try {
    localStorage.removeItem(LEGACY_INSTALLED_KEY);
  } catch {
    /* ignore */
  }
}

/* ---------------------------- helpers ----------------------------- */

const findRecommended = (source: string) =>
  RECOMMENDED_LIBRARIES.flatMap(g => g.libraries).find(l => l.source === source);

/** "youritjang/software-architecture.excalidrawlib" → "Software Architecture" */
export function nameFromSource(source: string) {
  const file = source.split('/').pop() ?? source;
  return file
    .replace(/\.excalidrawlib$/i, '')
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map(w => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

/** Catalog URL → { source, name, author } */
export function describeLibraryUrl(url: string) {
  const match = url.match(/\/libraries\/(.+\.excalidrawlib)$/i);
  const source = match ? match[1] : url;
  const meta = findRecommended(source);
  return { source, name: meta?.name ?? nameFromSource(source), author: meta?.author };
}

export function openLibraryTab(api: ExcalidrawImperativeAPI) {
  api.toggleSidebar({ name: 'default', tab: LIBRARY_TAB, force: true });
}

/* --------------------------- mutations ---------------------------- */

/**
 * Add a library file to the personal library and record it as its own pack.
 * Re-adding the same pack merges (Excalidraw skips duplicate shapes).
 */
export async function addPack(
  api: ExcalidrawImperativeAPI,
  meta: { id: string; name: string; author?: string },
  blob: Blob,
): Promise<number> {
  await loadPacks();
  const incoming: LibraryItem[] = await loadLibraryFromBlob(blob, 'unpublished');
  const all = await api.updateLibrary({ libraryItems: incoming, merge: true, defaultStatus: 'unpublished' });
  const present = new Set(all.map(i => i.id));
  const itemIds = incoming.map(i => i.id).filter(id => present.has(id));

  const existing = packs.find(p => p.id === meta.id);
  const pack: LibraryPack = {
    id: meta.id,
    name: meta.name,
    author: meta.author,
    itemIds: existing ? [...new Set([...existing.itemIds, ...itemIds])] : itemIds,
    addedAt: existing?.addedAt ?? Date.now(),
  };
  setPacks(existing ? packs.map(p => (p.id === meta.id ? pack : p)) : [...packs, pack]);
  openLibraryTab(api);
  return itemIds.length;
}

/** Remove a pack and the shapes it brought (shapes shared with another pack are kept). */
export async function removePack(api: ExcalidrawImperativeAPI, packId: string) {
  const pack = packs.find(p => p.id === packId);
  if (!pack) return;
  const keep = new Set(packs.filter(p => p.id !== packId).flatMap(p => p.itemIds));
  const drop = new Set(pack.itemIds.filter(id => !keep.has(id)));
  await api.updateLibrary({
    libraryItems: getLibraryItems().filter(i => !drop.has(i.id)),
    merge: false,
  });
  setPacks(packs.filter(p => p.id !== packId));
}

/** Remove a single shape from the library (and from whichever pack lists it). */
export async function removeItem(api: ExcalidrawImperativeAPI, itemId: string) {
  await api.updateLibrary({
    libraryItems: getLibraryItems().filter(i => i.id !== itemId),
    merge: false,
  });
  if (packs.some(p => p.itemIds.includes(itemId))) {
    setPacks(packs.map(p => ({ ...p, itemIds: p.itemIds.filter(id => id !== itemId) })));
  }
}

/* --------------------- returning from the catalog -------------------- */

/**
 * libraries.excalidraw.com sends "Add to Excalidraw" back as
 * `#addLibrary=<url>&token=…`. Capture it at startup (before Excalidraw's own
 * handler sees it) so the library can be installed as its own pack.
 */
let pendingImport: string | null = null;
const importListeners = new Set<() => void>();

function captureLibraryHash() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const url = params.get('addLibrary');
  if (!url) return false;
  pendingImport = decodeURIComponent(url);
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  importListeners.forEach(fn => fn());
  return true;
}

if (typeof window !== 'undefined') {
  captureLibraryHash();
  // Same-tab hash changes: a capture listener on window runs before Excalidraw's
  // own (bubble) hashchange listener, so we can claim the import first.
  window.addEventListener(
    'hashchange',
    e => {
      if (captureLibraryHash()) e.stopImmediatePropagation();
    },
    true,
  );
}

export const hasPendingLibraryImport = () => pendingImport !== null;

export function onPendingLibraryImport(fn: () => void) {
  importListeners.add(fn);
  return () => {
    importListeners.delete(fn);
  };
}

export function takePendingLibraryImport() {
  const url = pendingImport;
  pendingImport = null;
  return url;
}
