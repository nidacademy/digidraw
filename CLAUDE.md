# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

DigiDraw AI Whiteboard ("Think it. Prompt it. Draw it.", https://digidraw.si) is an AI-powered whiteboard and visual workspace: diagrams, workflows, mind maps, lessons and presentations, with AI generation and a presentation mode. Stack: Next.js 15 App Router, React 19, Tailwind v4, TypeScript strict. The drawing engine is the MIT-licensed `@excalidraw/excalidraw` package (v0.18), credited in `THIRD_PARTY_NOTICES.md` (keep that file: the licence requires the notice). DigiDraw supplies the app around it: dashboard, boards, templates, the shape library, AI generation, documents and presenting. The current version and what changed are in `CHANGELOG.md`. The version was renumbered on purpose: the release first published as 0.11.0 became 0.0.1, the first public version number, so `CHANGELOG.md` lists 0.0.1 above 0.10.0. Don't "fix" it.

**Old name.** It was called Skairo up to 0.8; code, CSS classes, update channels, environment variables and the GitHub repo (`nidacademy/digidraw`) now say DigiDraw. Names saved in users' data keep `skairo`: don't rename them, or saved boards and settings are lost. They are the localStorage keys (`skairo_*`), the IndexedDB database `skairo-files`, the element tags in `customData` (`skairoDeck`, `skairoList`, `skairoHighlightFor`), the built-in library pack id `skairo` and its item ids `skairo-<kind>`, the visual template id `skairo` (saved in the AI and Visualize preferences), and the Windows `appId` `app.skairo.desktop` (changing it makes the next update install a second copy). Data from builds before Skairo is moved over once by `lib/legacyData.ts`; the desktop data folder `<appData>/Skairo` is copied to `<appData>/DigiDraw` once by `useDataFolder` in `electron/main.cjs`; built-in library-pack names are renamed on load (`loadPacks`).

**Brand.**
- Name, tagline and logo are DigiDraw's and fixed: users can change only the accent colour and interface font (`lib/appearance.ts` ignores saved names and logos). The mark is `public/brand/digidraw/mark.svg` (shown by `components/DefaultMark.tsx`; `DigiDrawLogo` adds "DigiDraw" as live text); the PNG icons are made from it, and it keeps its own colours. The owner's traced originals are only sources in `build-resources/digidraw-source/`. The credit stays "Developed by Nid Academy" (`public/brand/mark.svg`, `logo.svg`, `banner.svg` are Nid Academy's).
- **The engine's name must not appear in the app UI.** Our strings say "the canvas", "library file"…; the engine's own strings are rewritten by `lib/brandText.ts` (a MutationObserver; "Excalidraw" → "DigiDraw", Excalifont → "Hand-drawn") and its links are hidden in CSS. After upgrading the package, scan the page for "Excali" with every menu and dialog open.
- Colours are the `app/globals.css` `@theme` tokens (`brand-50…900`, which follow the user's accent, cream/paper/sand, ink, night-*) and their hex copies in `components/editor-theme.css`; don't hard-code new colours. The font is Archivo.
- Templates and sample content: no copied artwork or text, no brand or trademarked names, no frameworks owned by a company or author (even renamed), no logo packs. New template categories only when the owner names them. See `docs/templates-originality.md`.

## Commands

- `npm install`. AI keys are entered in Settings → AI integration; `GEMINI_API_KEY` in `.env.local` (see `.env.example`) is only the fallback when Gemini is chosen without a key. Node.js 20 or later (`.nvmrc` pins 22 LTS, which CI uses).
- `npm run dev`: dev server on http://localhost:3000. A dev server started before a new `app/api/...` route folder was added may answer 404 for it; restart it.
- `npm run build`: production build (`output: 'standalone'`). It fails on TypeScript errors but ignores ESLint. It writes to the same `.next` folder as `npm run dev`, so a running dev server then answers 500: stop it, delete `.next` and restart it. `npm start` serves the build.
- `npm run lint`: ESLint 9 flat config over the whole repo. It includes the React-compiler rules, so calling `setState` synchronously inside `useEffect` or writing refs during render is an error.
- `npm run typecheck`: `tsc --noEmit`. `tsconfig.json` includes `.next/types` and `desktop-next/types`, so after deleting an `app/api/...` route its stale generated types fail `typecheck` and `desktop:build` until those folders are deleted.
- `npm run desktop:build`: the desktop installer for the platform it runs on (`dist-desktop/DigiDraw-<version>-arm64.dmg`, `-Setup-x64.exe` or `-x86_64.AppImage`); each must be built on its own platform. `npm run desktop:app` makes only the app folder; `npm run desktop:dev` opens an Electron window on a running `npm run dev`.

**Testing.** CI (`.github/workflows/ci.yml`) runs `npm ci`, `lint`, `typecheck` and `build`. There is no test suite. The pure layout code (`lib/diagramLayouts.ts`) runs directly in Node: write a small script that imports it and run `node script.ts` (22.18+ strips the types; older 22.x needs `node --experimental-strip-types script.ts`); most other `lib/` code imports the engine and needs a browser. To check UI changes, run the app and drive it in a browser, in light and dark mode. `localhost:3000` holds the user's real boards: save and restore `skairo_current_board_id_v3` / `skairo_current_screen_v3` around tests and remove test boards. `127.0.0.1:3000` is a separate origin with empty storage: use it to see a fresh install. Check AI changes with one left-to-right and one Arabic description.

**Conventions** (from `CONTRIBUTING.md`): branch from `master` as `feature/…`, `fix/…` or `docs/…` (`release/X.Y.Z` for releases); short imperative commit subjects; add a line under **Unreleased** in `CHANGELOG.md` for anything a user would notice. Use the `@/*` path alias for imports from the repo root. Releases: see "Releases" in [docs/desktop-app.md](docs/desktop-app.md).

## Don't break these

- Don't rename the `skairo_*` localStorage keys or the `skairo-files` IndexedDB database: saved boards and settings are lost. The `_vN` suffix is part of the key: a new suffix starts from nothing unless code moves the old data over (as `lib/legacyMigration.ts` does from `skairo_boards_v3` to `_v4`), so bump it only to drop the old value on purpose.
- Import `components/editor-theme.css` after `@excalidraw/excalidraw/index.css`; import order decides several specificity ties.
- Convert arrows in the same `convertToExcalidrawElements` call as the shapes they bind to, or they float ("No element for start binding").
- Frame x/y must not be 0, or Excalidraw refits the frame to its children.
- `restoreElements(..., { refreshDimensions: true })` does nothing without `repairBindings: true`.
- `initialData` is read once per editor mount; change the scene afterwards with the imperative API (`api.updateScene`, `api.scrollToContent`).
- No `responseSchema` for Gemini Flash-Lite: with one it loops on Arabic text until the token limit. The JSON shape goes in the prompt.
- The desktop server stays on `127.0.0.1:38917`; another port starts the app with empty storage. Don't change the installers' `artifactName`: the in-app updater finds its asset by it.
- The moved toolbar and properties panel, the Library tab swap and the font registry hook rely on Excalidraw internals (class names, a private Map): re-check them after upgrading the package.
- MCP: keep port `38918` and `<userData>/mcp.json` (Claude's saved configs and the bridge use them), keep Electron's `RunAsNode` fuse on (the bridge runs on it; nothing sets fuses now, so it is on by Electron's default: if you add a fuses config, leave `RunAsNode` enabled), and keep `bridge.cjs`/`protocol.cjs` in `extraResources`.
- Board font ids in `lib/boardFonts.tsx` (200+) are saved in boards: never renumber or reuse them.
- Text created outside the editor is measured before the engine's fonts load; the font-load effect in `ArchEditor` re-measures it (and `realignNidRows` re-spaces multi-colour rows). Keep that effect, or labels are clipped.

## Architecture

**Client-only SPA.** `app/page.tsx` loads `components/WhiteboardApp.tsx` with `ssr: false` (the engine needs `window`). A `currentScreen` state value (`ScreenType` in `Sidebar.tsx`) picks the screen; there is no routing. `WhiteboardApp` owns the board list, persists it through `updateProjects(fn)` and renders `<ArchEditor key={project.id}>`, so the editor remounts per board (which flushes the pending save). `editor` and `presentation` render the same `ArchEditor` instance. The only server code is `app/api/ai/*`, one folder per route (a running dev server needs a restart to see a new one).

**Editor** (`components/ArchEditor.tsx`): `<Excalidraw>` as an uncontrolled component. `onChange` autosaves after 400 ms, skipping no-op changes (`hashElementsVersion` + a view signature); autosave is off while presenting. `insertElements` places AI results and templates to the right of the existing content. Presentation mode, slides (frames, ordered by `orderSlides` in `lib/slides.ts`), walkthroughs, the laser and presenter tools, the movable toolbar, the editor skin, board fonts, the text format bar and fit-to-content text are all in [docs/editor.md](docs/editor.md).

**Templates** (`lib/templates.ts`: `TEMPLATES`, `TEMPLATE_CATEGORIES`, `templateElements(t)`): boards built in code from a `DiagramSpec` (`lib/archShapes.ts`) or a `build()`, mostly on the `Board` helper, which converts everything in one call inside a frame named after the template. Eight categories; see [docs/templates.md](docs/templates.md).

**AI** (details in [docs/ai-generation.md](docs/ai-generation.md) and [docs/ai-providers.md](docs/ai-providers.md)):
- Diagrams: `AiDiagramModal` → `/api/ai/diagram` → `sanitizeComposition` (`lib/composition.ts`) → `composeDiagram` (`lib/composer.ts`, layouts in `lib/diagramLayouts.ts`) → `insertElements`. The *visual template* (`lib/visualTemplates.ts`; adding one there needs no other code) sets only the look; the model picks the structure. Library templates instead go through `/api/ai/adapt` (`lib/templateAdapt.ts`) or slot filling (`/api/ai/fill`), course templates through `/api/ai/course`.
- AI Pen (`components/AiPen.tsx` → `/api/ai/write` → `lib/penLayout.ts`) writes text into a place on the board; Visualize (`lib/visualize.ts`) redraws one reading of a text as many diagram kinds.
- Pictures: with a picture provider set, `lib/aiImages.ts` asks `/api/ai/image` for each `visual` box (at most 6 per diagram) and draws the picture inside it. `/api/ai/test` checks a provider key and lists its models.
- Providers (`lib/aiProviders.ts`, keys in localStorage `skairo_ai_settings_v1`, never in backups): the client sends an ordered provider chain; `askChain` / `generateImageChain` in `lib/aiServer.ts` move down it on failure. Arabic sets `rtl`, which mirrors layouts and right-aligns text.

**Documents** (`components/DocumentEditor.tsx`, Tiptap 3, stored in IndexedDB `kv`): a word processor with AI writing, drawings, PDF/Word/HTML export and import to a board. See [docs/documents.md](docs/documents.md).

**Storage** ([docs/storage.md](docs/storage.md)): boards in localStorage `skairo_boards_v4` (elements + a small `appState`); images, the shape library (`kv` key `library`, grouped into packs by `libraryPacks`) and documents in IndexedDB `skairo-files`. One board downloads as a `.digidraw` file; backups are `{ version: 2, projects, files }`.

**Desktop app** (`electron/main.cjs`): runs the Next.js standalone server in Electron on the fixed port, with its own title bar, updater and release workflow. See [docs/desktop-app.md](docs/desktop-app.md).

**Claude (MCP)** (desktop only, [docs/mcp.md](docs/mcp.md)): `electron/mcp/server.cjs` serves MCP on `127.0.0.1:38918` (switch and token in `<userData>/mcp.json`); `electron/mcp/bridge.cjs` is the stdio entry Claude starts as the app's executable with `ELECTRON_RUN_AS_NODE=1`. Tool calls go over IPC to the page (`lib/mcp/tools.ts`), which edits through the open editor (`registerEditor` in `ArchEditor`). A tool needs both its schema in `electron/mcp/protocol.cjs` and its handler in `tools.ts`.

**Typings caveat.** The engine's `index.d.ts` re-exports from `@excalidraw/utils/*`, which does not resolve, so `exportToSvg` and similar are typed `any`: annotate their results. Deep type imports work through the package's `./*` export map (`@excalidraw/excalidraw/element/types`, `/types`, `/data/transform`).

**Reference boards.** `my-templates/*.excalidraw` (the owner's hand-made Arabic course boards, which the Nid style copies) and `design-refs/*.webp` (third-party style references: take only the general look) are gitignored. The boards are 4–14 MB: search them with `grep`/`jq` instead of reading them whole.

## Where the details are

| Topic | File |
|---|---|
| Module overview and diagrams | `docs/architecture.md` |
| Editor, presenting, toolbar, skin, fonts, text format bar | `docs/editor.md` |
| Templates Library, Diagram Design, Explainers, Nid style, Course handout | `docs/templates.md` |
| What templates may contain and their sources | `docs/templates-originality.md` |
| AI composition, adaptive templates, Visualize, AI Pen | `docs/ai-generation.md` |
| AI providers, keys and models | `docs/ai-providers.md` |
| Documents | `docs/documents.md` |
| Storage, shape library, legacy data | `docs/storage.md` |
| Desktop app, releases, updates | `docs/desktop-app.md` |
| Claude (MCP) server and tools | `docs/mcp.md` |

When you change a feature, update its doc in the same commit. When you change something listed under "Don't break these", or add, rename or remove a doc, update that list or the table above in the same commit too.
