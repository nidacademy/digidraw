import type { LibraryMigrationAdapter, LibraryPersistenceAdapter } from '@excalidraw/excalidraw/data/library';
import { buildArchLibrary } from '@/lib/archShapes';
import { idbGet, idbSet } from '@/lib/storage';

/**
 * Persistence for the shape library (Library sidebar), used with Excalidraw's
 * `useHandleLibrary`. Stored in IndexedDB because community icon libraries
 * can be several MB, far more than localStorage allows next to the boards.
 */

const IDB_KEY = 'library';
const LEGACY_LOCALSTORAGE_KEY = 'archdraw_library_v1';

type Stored = { libraryItems: unknown[] };

export const libraryAdapter: LibraryPersistenceAdapter = {
  async load() {
    const stored = await idbGet<Stored>(IDB_KEY);
    // First run: start with ArchDraw's own architecture shapes.
    if (!stored) return { libraryItems: buildArchLibrary() };
    return stored as { libraryItems: ReturnType<typeof buildArchLibrary> };
  },
  async save(data) {
    await idbSet(IDB_KEY, { libraryItems: data.libraryItems });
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

/** Libraries from libraries.excalidraw.com that may be installed from the app. */
export const isAllowedLibraryUrl = (url: string) => {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && (hostname === 'libraries.excalidraw.com' || hostname.endsWith('.excalidraw.com'));
  } catch {
    return false;
  }
};
