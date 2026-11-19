# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

ArchDraw Studio is a whiteboard for software architecture diagrams, with AI diagram generation through Gemini and a presentation mode. The drawing engine is the MIT-licensed `@excalidraw/excalidraw` package (v0.18). ArchDraw supplies the app around it: dashboard, boards, templates, the architecture shape library, AI generation and presenting. Stack: Next.js 15 App Router, React 19, Tailwind v4, TypeScript strict.

## Commands

- `npm install`. AI keys are entered in Settings → AI integration; `GEMINI_API_KEY` in `.env.local` (see `.env.example`) is only the fallback when Gemini is chosen without a key.
- Requires Node.js 20 or later.
- `npm run dev`: start the dev server (http://localhost:3000)
- `npm start`: serve a production build
- `npm run build`: production build (`output: 'standalone'`). It fails on TypeScript errors but ignores ESLint. It writes to the same `.next` folder as `npm run dev`, so a running dev server starts answering 500 afterwards: stop it, delete `.next` and restart it.
- `npm run lint`: ESLint 9 flat config. It includes the React-compiler rules, so calling `setState` synchronously inside `useEffect` or writing refs during render is an error.
- `npx tsc --noEmit`: type-check only
- `npm run desktop:build`: the Mac app (`dist-desktop/ArchDraw Studio-<version>-arm64.dmg`, unsigned, for personal use). `npm run desktop:app` makes only the `.app` (faster). `npm run desktop:dev` opens an Electron window on a running `npm run dev`.

There is no test suite. To check UI changes, run the app and drive it in a browser.

## Architecture

**Client-only SPA.** `app/page.tsx` loads `components/WhiteboardApp.tsx` with `ssr: false`, because Excalidraw needs `window`. A `currentScreen` state value (`ScreenType` in `Sidebar.tsx`) picks the screen to render; there is no routing. `editor` and `presentation` render the same `ArchEditor` instance, so switching between them does not remount the canvas.

**WhiteboardApp** owns the project list and persists it through `updateProjects(fn)`. It renders `<ArchEditor key={project.id}>`, and the key makes the editor remount whenever the board changes.

**ArchEditor** (`components/ArchEditor.tsx`) wraps `<Excalidraw>` as an uncontrolled component:
- `initialData` is read once per mount. To change the scene afterwards, use the imperative API (`api.updateScene`, `api.scrollToContent`); props won't do it.
- `onChange` autosaves after a 400 ms debounce. It compares `hashElementsVersion` and a view signature to skip no-op saves, ignores the first change after load, and only bumps `updatedAt` when content changed. Pending saves are flushed on unmount and before presenting.
- Presentation mode turns on `viewModeEnabled` and `zenModeEnabled`. Its controls (menu, zoom, slide bar, tip) are hidden; a toggle button in the bottom-right corner shows them (`controlsShown`, and the `.ad-controls-hidden` rules in `editor-theme.css`). Frames on the board become slides, ordered top-to-bottom then left-to-right. Arrow keys, Space, `L` (laser) and Esc are handled with a capture-phase listener so Excalidraw doesn't receive them.
- The view is locked while presenting (`viewLocked`, lock button in the slide bar): capture-phase listeners on the wrapper drop wheel, pointer, touch and pinch events and keyboard zoom, so drawing over the slides with an external screen-annotation tool doesn't pan or zoom. The current slide is re-fitted on window resize.
- The laser is ArchDraw's own (`components/LaserOverlay.tsx`, a canvas over the slide), not Excalidraw's: in view mode Excalidraw checks for panning before the laser tool, so its laser panned the slide.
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
- The editor (header, skin, library panels, presentation controls) uses these tokens.
- The app screens (Home, My Whiteboards / Favorites, Templates, Settings) and the sidebar share a "technical" look from `components/screens/techUi.tsx`: `ScreenShell` (blueprint grid, `.ad-blueprint` in `globals.css`), `PageHeader` (window bar, `// eyebrow`, stats bar), `SectionTitle` (`01 / eyebrow`), `Panel`, `SearchBar`, `CornerMarks` and the `techStyles(isDarkMode)` class strings. Monospace details use JetBrains Mono (`font-mono`, loaded in `app/layout.tsx`). Animations (`.ad-flow`, `.ad-cursor`, `.ad-pulse`) stop under `prefers-reduced-motion`.

**Editor skin** (`components/editor-theme.css`). This file restyles Excalidraw's UI (toolbar, properties panel, menus) with the brand: paper/cream/sand surfaces (night-* in dark mode), copper-orange accent, Archivo. The canvas selection box follows `--color-selection`, which Excalidraw reads through `getComputedStyle`.
- It overrides Excalidraw's CSS variables, with a few class rules on top, all scoped to `.archdraw-editor`.
- It must be imported after `@excalidraw/excalidraw/index.css` in `ArchEditor.tsx`. Several rules tie on specificity with Excalidraw's own, so import order decides which wins.
- Change the look through the `--ad-*` tokens at the top of the file, in both the light block and the `.theme--dark` block. They are hex copies of the `@theme` tokens in `globals.css`, so keep the two in sync.

**Board templates and the shape library.** `lib/diagramSpec.ts` defines `DiagramSpec` (`nodes` with a `kind`, plus `edges`) and `sanitizeDiagramSpec`. `lib/archShapes.ts` converts a spec into Excalidraw elements:
- `KIND_STYLES` sets shape and colour per node kind.
- `layoutDiagram` places nodes that have no x/y using a left-to-right layered layout.
- Arrows are created with `start`/`end` ids, so they stay attached to their shapes when moved. Two-way edges are offset so they don't overlap.

`buildArchLibrary()` builds the shape library from the same styles. Board templates (`lib/templates.ts`, the Templates screen) are `DiagramSpec`s or Nid `build()`s. To add a node kind, add it to the right list in `diagramSpec.ts` and to `KIND_STYLES`. The AI doesn't use any of this.

**AI generation: Dynamic Template Composition.** The user gives a description and picks a *visual template*. The template sets only the look; the model picks the structure. Pipeline: `AiDiagramModal` → `app/api/ai/diagram/route.ts` → `sanitizeComposition` → `composeDiagram` → `ArchEditor.insertElements` (which shifts the result to the right of the existing content).
- `lib/composition.ts` (server-safe): the `Composition` format. Sections, each with a `layout` (`flow | tree | mindmap | radial | cycle | timeline | compare | cards | network`) and nodes with a semantic `role` (topic, step, decision, actor, system, data, tool, visual…), an optional `detail` and a `parent`; `edges` within and across sections; `arrangement` of the sections; `title`/`kicker`/`subtitle`/`takeaway`. `sanitizeComposition` maps aliases, makes ids unique, drops dangling edges and parent cycles, infers missing layouts, caps sizes (`LIMITS`) and accepts the old flat `{nodes, edges}`.
- `lib/visualTemplates.ts` (server-safe): `VISUAL_TEMPLATES`, each a design system: palette, typography sizes, a `Component` (shape/fill/stroke) per role, connector and section styles, `canvas` and a `format`: `board` (free canvas), `page` (tall page, numbered sections, agenda) or `slides` (one 16:9 frame per section, intro + summary frames). Missing values come from `DEFAULT_STYLE` (`resolveStyle`). `describeTemplate` turns the style into the prompt's design-system text. **To add a template, add an entry here; no other code changes.** `LEGACY_IDS` maps the old dialog ids (architecture, flowchart, lesson).
- `lib/aiOptions.ts`: languages, Length (`LENGTH_TARGETS`: firm section/node targets, since Flash-Lite writes far less than soft ranges ask) and `buildSystemPrompt`: content from the user, style from the template, structure from the model. The model writes `analysis` → `plan` → composition in one answer (Flash-Lite has no time for two calls), with rules against fragmenting one process into tiny sections. The JSON shape is in the prompt, not a `responseSchema`: with a schema, Flash-Lite loops on Arabic text until the token limit.
- Every node and section carries one emoji `icon` (`cleanIcon` keeps only a pictograph), drawn before the label. Excalidraw draws text containing Arabic right to left, so the leading emoji lands on the reading start in both directions. Long "Arabic - English" labels break at the dash.
- `sanitizeComposition` replaces Persian letters (ک ی ۀ) with Arabic ones, and turns a `network` section without edges into cards.
- **Expansion**: when an answer has fewer nodes than `LENGTH_TARGETS[length].min`, the route asks once more for *additions only* (new nodes per existing section + new sections) and merges them (`mergeAdditions`). Asking for the whole diagram again gives about the same size. The response carries `sizes: {first, expanded}` for debugging; Detailed takes ~35–50 s.
- **Providers** (Settings → AI integration, `components/screens/AiIntegrationSection.tsx`). `lib/aiProviders.ts` lists the services (Gemini, OpenRouter, Anthropic, OpenAI, Pollinations for text; Pexels, Pollinations, kie.ai for pictures) with default models. `lib/aiSettings.ts` keeps keys and choices in localStorage (`archdraw_ai_settings_v1`, never in backups); the dialog sends the chosen provider with each request. `lib/aiServer.ts` (server) calls them: Gemini through `@google/genai` (falls back to `GEMINI_API_KEY`/`GEMINI_MODEL`, then `gemini-3.1-flash-lite`), Claude through `@anthropic-ai/sdk` (effort low, server-side refusal fallback on 5.x models), the others through OpenAI-style chat completions (`json_object`, dropped if the model rejects it). Answers go through `parseModelJson` (strips fences). Cut-off: 45 s per attempt for Gemini, 90 s for others; `maxOutputTokens` 16k; retries on 429/5xx, cut-off and invalid JSON. `/api/ai/test` checks a key and lists its models.
- **Pictures**: with a picture provider set, the prompt asks for 1–3 `visual` nodes with an English `image` description. The composer tags visual boxes `customData.aiVisual = <node id>`; `lib/aiImages.ts` asks `/api/ai/image` for each (max 6; the route returns a data URL, kie.ai tasks are polled) and draws the picture inside the box, grouped with it, in place of its label. `insertElements` calls `api.addFiles` first; `onChange` saves the files to IndexedDB.
- `lib/diagramLayouts.ts`: pure geometry (no Excalidraw), one function per layout, all left to right and mirrored for `rtl`. Fallbacks: a chain snakes into rows, a wide tree stacks leaf lists, a timeline turns vertical, compare without parents becomes cards. It can be tested in plain Node (`node file.ts`; type imports only).
- `lib/composer.ts` (browser only): measures every label with the template's font (`loadTemplateFonts` waits for Excalidraw's font faces first), sizes boxes to the text, lays out each section, places sections by format (a board `stack` much taller than wide is packed as a grid; small slide diagrams are redrawn up to 1.8× larger), then converts **everything in one `convertToExcalidrawElements` batch**. Skeleton arrows only bind to elements converted in the same call; otherwise Excalidraw logs "No element for start binding" and the arrow floats. `validate` drops broken geometry and dangling bindings.
- **Languages**: auto / en / ar / fr / es. Arabic (or "auto" with an Arabic description) sets `rtl`, which mirrors the layouts and right-aligns text.

**Nid Academy lesson style** (`lib/nidStyle.ts`). Templates and library pieces modelled on the user's hand-made Arabic course boards: right-aligned Arabic, English terms in blue `#1971c2`, orange `#f08c00` for unit labels and defined terms, ink `#1e1e1e`, Nunito, sloppy strokes.
- `BoardTemplate` is either a `spec` (architecture) or a `build()` returning elements. "Nid Lesson" is a tall page at course scale (title 172px); "Nid Course Strip" is numbered frames laid out right to left (slide layouts: definition, tree, cards, compare, tools, chips, funnel, steps). Both are data-driven: the content types and defaults live in `lib/nidContent.ts`, the layout in `nidStyle.ts`. The Templates screen draws `DEFAULT_NID_LESSON` / `DEFAULT_NID_STRIP`, and `rtl: false` mirrors them for left-to-right languages. (The AI's Nid Lesson / Nid Course Slides templates go through the composer instead, with the same colours and fonts.)
- Multi-colour lines are separate text elements grouped and tagged `customData.nidRun` (the composer's headings use the same tags). Excalidraw re-measures text around its centre when fonts load, so `realignNidRows` re-spaces them in the font-load effect in `ArchEditor`.
- Slides follow the leading number in frame names when every frame has one, so right-to-left strips present in order.
- The Nid pieces and pack are added to the library once (IndexedDB flags `librarySeeded:nid-v1`, `packSeeded:nid-v1`); removing the pack sticks.
- Excalidraw's SVG export anchors right-aligned RTL text wrongly; single-line texts are stored left-aligned and `ArchLibrary` thumbnails patch the anchor.

**Persistence** (`lib/storage.ts`; board types `WhiteboardProject` / `SavedAppState` in `types/whiteboard.ts`):
- Boards are stored in localStorage under `archdraw_boards_v4`. A board holds Excalidraw elements (non-deleted only) and a small `appState`: scroll, zoom, background and grid.
- Images are stored in IndexedDB (`archdraw-files`), keyed by Excalidraw FileId.
- The shape library is stored in the same IndexedDB database, in the `kv` store under the key `library`. See the Shape library section.
- `saveStoredProjects` returns false when the browser storage quota is exceeded, and the UI shows a banner.
- Downloads go through `lib/boardExport.ts`, which embeds the board images from IndexedDB. One board downloads as a standard `.excalidraw` file (My Whiteboards). Several boards download as an ArchDraw backup `{ version: 2, projects, files }` (Settings). Restore also accepts the old format (a plain array of projects).

**Shape library** (`lib/libraryStore.ts`, `lib/libraryPacks.ts`, `components/ArchLibrary.tsx`, `components/LibraryRecommendations.tsx`). `ArchEditor` calls Excalidraw's `useHandleLibrary` with an IndexedDB adapter. Community icon packs can be several MB, so the library can't live in localStorage.
- The items are stored in one flat Excalidraw library (IndexedDB `kv` key `library`). On first run it is seeded with `buildArchLibrary()`. A library under the old localStorage key `archdraw_library_v1` is moved over once.
- **Packs** group that flat list into sections. `libraryPacks.ts` stores `{id, name, author, itemIds}` per installed library under the `kv` key `libraryPacks`. Items that belong to no pack show under "My shapes". `addPack` / `removePack` / `removeItem` keep the library and the packs in sync.
- ArchDraw's own Library tab (`ArchLibrary.tsx`, tab id `LIBRARY_TAB`) replaces Excalidraw's flat tab. That tab's trigger is hidden in CSS, and `DefaultSidebar onStateChange` redirects anything that opens tab `library` to ours. Tiles insert on click (`lib/libraryInsert.ts` clones with fresh ids) or drag onto the canvas (`MIME_TYPES.excalidrawlib`).
- The catalog sends "Add to Excalidraw" back as `#addLibrary=<url>`. `libraryPacks.ts` claims that hash at module load and on `hashchange` (capture phase, before Excalidraw's own handler), so the library is installed as its own pack. `WhiteboardApp` opens the editor when an import is pending. Only `*.excalidraw.com` URLs are accepted (`isAllowedLibraryUrl`).
- The ✨ tab lists curated packs from `lib/recommendedLibraries.ts`, fetched on click, not bundled. The catalog is MIT (github.com/excalidraw/excalidraw-libraries).

**Reference boards.** `my-templates/*.excalidraw` are the user's hand-made course boards, which the Nid style copies. The folder is gitignored and the files are 4–14 MB (embedded images), so search them with `grep`/`jq` for specific values instead of reading them whole.

**Legacy data.** Boards saved before Excalidraw was added (key `archdraw_boards_v3`, a custom element model) are converted on first load by `lib/legacyMigration.ts`. Backup files restored in Settings go through `normalizeProjects`, so old backups still import.

**Typings caveat.** Excalidraw's `index.d.ts` re-exports from `@excalidraw/utils/*`, which does not resolve, so `exportToSvg` and similar exports are typed `any`. Annotate their results yourself. Deep type imports work through the package's `./*` export map, for example `@excalidraw/excalidraw/element/types`, `/types` and `/data/transform`.

Use the `@/*` path alias for imports from the repo root.

**Mac app** (`electron/main.cjs`, `scripts/build-desktop.mjs`, `scripts/after-pack.cjs`, electron-builder config under `build` in `package.json`):
- The app runs the Next.js standalone server inside Electron (`utilityProcess`) and loads it in a window, so the AI routes work unchanged.
- The server listens on a fixed `127.0.0.1:38917`. Boards, images and keys live in localStorage/IndexedDB for that address, so changing the port makes the app start empty.
- The desktop build uses `NEXT_DIST_DIR=desktop-next` (`distDir` in `next.config.ts`) so it doesn't touch the `.next` folder of a running dev server.
- `.env*` files are stripped from the bundled server; keys come from Settings.
- electron-builder drops `node_modules` from `extraResources`, so the after-pack hook copies the standalone server's `node_modules` in.
- Links to other sites open in the default browser. libraries.excalidraw.com opens in an app window, and its `#addLibrary=…` return link is handed to the main window's hash (`deliverLibraryHash`).
- The icon is `build-resources/icon.png` (padded, transparent, 1024 px).
