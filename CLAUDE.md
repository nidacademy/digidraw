# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

ArchDraw Studio is a whiteboard for software architecture diagrams, with AI diagram generation through Gemini and a presentation mode. The drawing engine is the MIT-licensed `@excalidraw/excalidraw` package (v0.18). ArchDraw supplies the app around it: dashboard, boards, templates, the architecture shape library, AI generation and presenting. The project started as a Google AI Studio applet (Next.js 15 App Router, React 19, Tailwind v4, TypeScript strict).

## Commands

- `npm install`, then put `GEMINI_API_KEY` in `.env.local` (see `.env.example`). The key is only needed for AI generation; without it the route returns a readable error.
- `npm run dev`: start the dev server
- `npm run build`: production build (`output: 'standalone'`). It fails on TypeScript errors but ignores ESLint.
- `npm run lint`: ESLint 9 flat config. It includes the React-compiler rules, so calling `setState` synchronously inside `useEffect` or writing refs during render is an error.
- `npx tsc --noEmit`: type-check only

There is no test suite. To check UI changes, run the app and drive it in a browser.

`next.config.ts` turns off webpack file watching when `DISABLE_HMR=true` (AI Studio sets this). Leave that block alone.

## Architecture

**Client-only SPA.** `app/page.tsx` loads `components/WhiteboardApp.tsx` with `ssr: false`, because Excalidraw needs `window`. A `currentScreen` state value (`ScreenType` in `Sidebar.tsx`) picks the screen to render; there is no routing. `editor` and `presentation` render the same `ArchEditor` instance, so switching between them does not remount the canvas.

**WhiteboardApp** owns the project list and persists it through `updateProjects(fn)`. It renders `<ArchEditor key={project.id}>`, and the key makes the editor remount whenever the board changes.

**ArchEditor** (`components/ArchEditor.tsx`) wraps `<Excalidraw>` as an uncontrolled component:
- `initialData` is read once per mount. To change the scene afterwards, use the imperative API (`api.updateScene`, `api.scrollToContent`); props won't do it.
- `onChange` autosaves after a 400 ms debounce. It compares `hashElementsVersion` and a view signature to skip no-op saves, ignores the first change after load, and only bumps `updatedAt` when content changed. Pending saves are flushed on unmount and before presenting.
- Presentation mode turns on `viewModeEnabled` and `zenModeEnabled`. Its controls (menu, zoom, slide bar, tip) are hidden from the start and reappear when the pointer comes near one, then hide 4 s after it leaves (`controlsShown`, `PRESENT_CONTROLS`, and the `.ad-controls-hidden` rules in `editor-theme.css`). Frames on the board become slides, ordered top-to-bottom then left-to-right. Arrow keys, Space, `L` (laser) and Esc are handled with a capture-phase listener so Excalidraw doesn't receive them.
- Text created outside the editor is measured before Excalidraw's font loads. An effect listens for `document.fonts` `loadingdone` and re-measures via `restoreElements(..., { refreshDimensions: true })`. Without it, labels are clipped.

**Movable toolbar** (`components/ToolbarDragHandle.tsx`). Excalidraw has no API for moving its toolbar, so ArchDraw does it from outside:
- A grip of our own sits next to Excalidraw's `.App-menu_top .App-toolbar` and sets `--tb-x`/`--tb-y` on the `.archdraw-editor` wrapper.
- A CSS transform in `components/editor-theme.css` applies those variables, so Excalidraw never re-renders during a drag.
- The offset is clamped to the canvas, saved in localStorage, and reset by double-clicking the grip.
- `editor-theme.css` also puts the top UI layer above Excalidraw's bottom bar, so the toolbar stays clickable when moved to the bottom.

This depends on Excalidraw's internal class names, so re-check it after upgrading the package.

**Brand** (Nid Academy). The brand tokens live in `app/globals.css` under `@theme`:
- `brand-50…900` copper orange, `cream`/`paper`/`sand` light surfaces, `ink`/`ink-soft` text, `night`/`night-2`/`night-3`/`night-line` dark surfaces.
- The font is Archivo (`next/font` in `app/layout.tsx`, as `--font-sans`).
- `components/BrandMark.tsx` is a clean vector redraw of `public/brand/logo.svg`. That file is an auto-traced bitmap; `public/brand/mark.svg` and `app/icon.svg` are the clean copies.
- The home screen and the sidebar use these tokens. The other screens and the editor skin still use zinc/indigo.

**Editor skin** (`components/editor-theme.css`). This file restyles Excalidraw's UI (toolbar, properties panel, menus) to match the dashboard: zinc surfaces, indigo accent, system font.
- It overrides Excalidraw's CSS variables, with a few class rules on top, all scoped to `.archdraw-editor`.
- It must be imported after `@excalidraw/excalidraw/index.css` in `ArchEditor.tsx`. Several rules tie on specificity with Excalidraw's own, so import order decides which wins.
- Change the look through the `--ad-*` tokens at the top of the file, in both the light block and the `.theme--dark` block.

**One diagram format for templates and AI.** `lib/diagramSpec.ts` defines `DiagramSpec` (`nodes` with a `kind`, plus `edges`) and `sanitizeDiagramSpec`. It has no Excalidraw imports, so the API route can use it. `lib/archShapes.ts` converts a spec into Excalidraw elements:
- `KIND_STYLES` sets shape and colour per node kind.
- `layoutDiagram` places nodes that have no x/y using a left-to-right layered layout.
- Arrows are created with `start`/`end` ids, so they stay attached to their shapes when moved. Two-way edges are offset so they don't overlap.

`buildArchLibrary()` builds the shape library from the same styles. Templates (`lib/templates.ts`) are `DiagramSpec`s. The AI route (`app/api/ai/diagram/route.ts`) asks `gemini-2.5-flash` for a spec under a JSON `responseSchema` and leaves layout to the app. To add a node kind, update `NODE_KINDS`, `KIND_STYLES` and the route's system prompt. The AI UI is currently hidden: `AI_ENABLED = false` in `ArchEditor.tsx` gates the AI Diagram button, menu items and dialog. The route and modal code are kept.

**Persistence** (`lib/storage.ts`):
- Boards are stored in localStorage under `archdraw_boards_v4`. A board holds Excalidraw elements (non-deleted only) and a small `appState`: scroll, zoom, background and grid.
- Images are stored in IndexedDB (`archdraw-files`), keyed by Excalidraw FileId.
- The shape library is stored in the same IndexedDB database, in the `kv` store under the key `library`. See the Shape library section.
- `saveStoredProjects` returns false when the browser storage quota is exceeded, and the UI shows a banner.

**Shape library** (`lib/libraryStore.ts`, `lib/libraryPacks.ts`, `components/ArchLibrary.tsx`, `components/LibraryRecommendations.tsx`). `ArchEditor` calls Excalidraw's `useHandleLibrary` with an IndexedDB adapter. Community icon packs can be several MB, so the library can't live in localStorage.
- The items are stored in one flat Excalidraw library (IndexedDB `kv` key `library`). On first run it is seeded with `buildArchLibrary()`. A library under the old localStorage key `archdraw_library_v1` is moved over once.
- **Packs** group that flat list into sections. `libraryPacks.ts` stores `{id, name, author, itemIds}` per installed library under the `kv` key `libraryPacks`. Items that belong to no pack show under "My shapes". `addPack` / `removePack` / `removeItem` keep the library and the packs in sync.
- ArchDraw's own Library tab (`ArchLibrary.tsx`, tab id `LIBRARY_TAB`) replaces Excalidraw's flat tab. That tab's trigger is hidden in CSS, and `DefaultSidebar onStateChange` redirects anything that opens tab `library` to ours. Tiles insert on click (`lib/libraryInsert.ts` clones with fresh ids) or drag onto the canvas (`MIME_TYPES.excalidrawlib`).
- The catalog sends "Add to Excalidraw" back as `#addLibrary=<url>`. `libraryPacks.ts` claims that hash at module load and on `hashchange` (capture phase, before Excalidraw's own handler), so the library is installed as its own pack. `WhiteboardApp` opens the editor when an import is pending. Only `*.excalidraw.com` URLs are accepted (`isAllowedLibraryUrl`).
- The ✨ tab lists curated packs from `lib/recommendedLibraries.ts`, fetched on click, not bundled. The catalog is MIT (github.com/excalidraw/excalidraw-libraries).

**Legacy data.** Boards saved before Excalidraw was added (key `archdraw_boards_v3`, a custom element model) are converted on first load by `lib/legacyMigration.ts`. Backup files restored in Settings go through `normalizeProjects`, so old backups still import.

**Typings caveat.** Excalidraw's `index.d.ts` re-exports from `@excalidraw/utils/*`, which does not resolve, so `exportToSvg` and similar exports are typed `any`. Annotate their results yourself. Deep type imports work through the package's `./*` export map, for example `@excalidraw/excalidraw/element/types`, `/types` and `/data/transform`.

Use the `@/*` path alias for imports from the repo root.
