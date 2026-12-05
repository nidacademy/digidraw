import type { LibraryMigrationAdapter, LibraryPersistenceAdapter } from '@excalidraw/excalidraw/data/library';
import type { LibraryItems } from '@excalidraw/excalidraw/types';
import { buildArchLibrary } from '@/lib/archShapes';
import { buildNidLibrary } from '@/lib/nidStyle';
import { buildExplainerLibrary } from '@/lib/explainerTemplates';
import { idbGet, idbSet } from '@/lib/storage';

/**
 * Persistence for the shape library, used with Excalidraw's `useHandleLibrary`.
 * Stored in IndexedDB because community icon packs can be several MB, far
 * more than localStorage allows next to the boards.
 *
 * Also exposes the current items as a tiny external store so DigiDraw's own
 * Library tab (components/ArchLibrary.tsx) can render them grouped by pack.
 */

const IDB_KEY = 'library';
/** Set once the Nid Academy pieces were added, so removing them later sticks. */
const NID_SEEDED_KEY = 'librarySeeded:nid-v1';
/** Set once the explainer pieces were added. */
const EXPLAINER_SEEDED_KEY = 'librarySeeded:explainer-v1';
const LEGACY_LOCALSTORAGE_KEY = 'skairo_library_v1';

let currentItems: LibraryItems = [];
const listeners = new Set<() => void>();

function emit(items: LibraryItems) {
  currentItems = items;
  listeners.forEach(fn => fn());
}

export const getLibraryItems = () => currentItems;

export function subscribeLibrary(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export const libraryAdapter: LibraryPersistenceAdapter = {
  async load({ source }) {
    const stored = await idbGet<{ libraryItems: LibraryItems }>(IDB_KEY);
    // First run: start with DigiDraw's own architecture shapes.
    const data = stored ?? { libraryItems: buildArchLibrary() };
    // Add the Nid Academy pieces once, for new and existing libraries alike.
    if (!(await idbGet<boolean>(NID_SEEDED_KEY))) {
      const have = new Set(data.libraryItems.map(i => i.id));
      data.libraryItems = [...data.libraryItems, ...buildNidLibrary().filter(i => !have.has(i.id))];
      await idbSet(IDB_KEY, { libraryItems: data.libraryItems });
      await idbSet(NID_SEEDED_KEY, true);
    }
    if (!(await idbGet<boolean>(EXPLAINER_SEEDED_KEY))) {
      const have = new Set(data.libraryItems.map(i => i.id));
      data.libraryItems = [...data.libraryItems, ...buildExplainerLibrary().filter(i => !have.has(i.id))];
      await idbSet(IDB_KEY, { libraryItems: data.libraryItems });
      await idbSet(EXPLAINER_SEEDED_KEY, true);
    }
    if (source === 'load') emit(data.libraryItems);
    return data;
  },
  async save(data) {
    await idbSet(IDB_KEY, { libraryItems: data.libraryItems });
    emit(data.libraryItems);
  },
};

/** Moves a library saved by earlier versions (localStorage) into IndexedDB once. */
export const libraryMigrationAdapter: LibraryMigrationAdapter = {
  load() {
    try {
      const raw = localStorage.getItem(LEGACY_LOCALSTORAGE_KEY);
      return raw ? { libraryItems: JSON.parse(raw) } : null;
    } catch {
      return null;
    }
  },
  clear() {
    try {
      localStorage.removeItem(LEGACY_LOCALSTORAGE_KEY);
    } catch {
      /* ignore */
    }
  },
};

/** Only libraries hosted on excalidraw.com may be installed from a URL. */
export const isAllowedLibraryUrl = (url: string) => {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && (hostname === 'libraries.excalidraw.com' || hostname.endsWith('.excalidraw.com'));
  } catch {
    return false;
  }
};
