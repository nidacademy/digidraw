# Storage and the shape library

Moved from CLAUDE.md, which keeps a short summary and the rules that must not break.

## Persistence

**Persistence** (`lib/storage.ts`; board types `WhiteboardProject` / `SavedAppState` in `types/whiteboard.ts`):
- A new install starts with no boards (no samples). Boards are stored in localStorage under `skairo_boards_v4`. A board holds Excalidraw elements (non-deleted only) and a small `appState`: scroll, zoom, background and grid.
- Images are stored in IndexedDB (`skairo-files`), keyed by Excalidraw FileId.
- The shape library is stored in the same IndexedDB database, in the `kv` store under the key `library`. See the Shape library section.
- `saveStoredProjects` returns false when the browser storage quota is exceeded, and the UI shows a banner.
- Downloads go through `lib/boardExport.ts`, which embeds the board images from IndexedDB. One board downloads as a `.digidraw` file (My Whiteboards, and the editor menu's Save to file / ⌘S): the engine's scene JSON under DigiDraw's extension. The editor menu's Open a board file / ⌘O (`openBoardFile` in `ArchEditor`, `BOARD_ACCEPT`) reads `.digidraw`, `.excalidraw` and `.json`; they replace the engine's LoadScene / Export items and shortcuts, which only know `.excalidraw`. Several boards download as a DigiDraw backup `{ version: 2, projects, files }` (Settings). Restore also accepts the old format (a plain array of projects).

## Shape library

**Shape library** (`lib/libraryStore.ts`, `lib/libraryPacks.ts`, `components/ArchLibrary.tsx`, `components/LibraryRecommendations.tsx`). `ArchEditor` calls Excalidraw's `useHandleLibrary` with an IndexedDB adapter. Community icon packs can be several MB, so the library can't live in localStorage.
- The items are stored in one flat Excalidraw library (IndexedDB `kv` key `library`). On first run it is seeded with `buildArchLibrary()`. A library under the old localStorage key `skairo_library_v1` is moved over once.
- **Packs** group that flat list into sections. `libraryPacks.ts` stores `{id, name, author, itemIds}` per installed library under the `kv` key `libraryPacks`. Items that belong to no pack show under "My shapes". `addPack` / `removePack` / `removeItem` keep the library and the packs in sync.
- DigiDraw's own Library tab (`ArchLibrary.tsx`, tab id `LIBRARY_TAB`) replaces Excalidraw's flat tab. That tab's trigger is hidden in CSS, and `DefaultSidebar onStateChange` redirects anything that opens tab `library` to ours. Tiles insert on click (`lib/libraryInsert.ts` clones with fresh ids) or drag onto the canvas (`MIME_TYPES.excalidrawlib`).
- The catalog sends "Add to Excalidraw" back as `#addLibrary=<url>`. `libraryPacks.ts` claims that hash at module load and on `hashchange` (capture phase, before Excalidraw's own handler), so the library is installed as its own pack. `WhiteboardApp` opens the editor when an import is pending. Only `*.excalidraw.com` URLs are accepted (`isAllowedLibraryUrl` in `libraryStore.ts`).
- The ✨ tab lists curated packs from `lib/recommendedLibraries.ts`, fetched on click, not bundled. The catalog is MIT (github.com/excalidraw/excalidraw-libraries).

## Legacy data

**Legacy data.** Boards saved before Excalidraw was added (key `skairo_boards_v3`, a custom element model) are converted on first load by `lib/legacyMigration.ts`. Backup files restored in Settings go through `normalizeProjects`, so old backups still import.
