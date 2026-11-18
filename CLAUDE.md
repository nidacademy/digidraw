# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

ArchDraw Studio: an Excalidraw-inspired whiteboard for architecture and software diagrams, with AI diagram generation through Gemini. It was generated as a Google AI Studio applet (Next.js 15 App Router, React 19, Tailwind v4, TypeScript strict).

## Commands

- `npm install`, then put `GEMINI_API_KEY` in `.env.local` (see `.env.example`). The key is only needed for the AI diagram feature.
- `npm run dev`: start the dev server
- `npm run build`: production build (`output: 'standalone'`). It fails on TypeScript errors but ignores ESLint (`eslint.ignoreDuringBuilds`).
- `npm run lint`: ESLint 9 flat config (`eslint.config.mjs`, extends `eslint-config-next`)
- `npx tsc --noEmit`: type-check only

There is no test suite.

`next.config.ts` turns off webpack file watching when `DISABLE_HMR=true` (AI Studio sets this). Leave that block alone. If hot reload stops working locally, make sure that variable is not set.

## Architecture

**Client-only single-page app.** `app/page.tsx` loads `components/WhiteboardApp.tsx` with `dynamic(..., { ssr: false })`. Everything runs in the browser and there is no routing: `currentScreen` state (`home | boards | favorites | templates | settings | editor | presentation`, the `ScreenType` exported from `Sidebar.tsx`) decides which screen renders.

**WhiteboardApp is the single source of truth.** It holds all projects, the current board id, tool and selection state, modal flags, toolbar configuration, and undo/redo stacks, and passes data and callbacks down as props. There is no context or external store. Every element edit goes through `updateCurrentProjectElements(newElements, newViewState?)`, which:
1. pushes the previous `elements` array onto `undoStack` and clears `redoStack` (undo snapshots whole element arrays, per board session);
2. writes the updated project list to state and to localStorage.

Pan and zoom also go through this function because they live in `project.viewState`, so zoom changes create undo entries too.

**Persistence is localStorage only** (`lib/storage.ts`). The versioned keys are `archdraw_boards_v3`, `archdraw_current_board_id_v3` and `archdraw_current_screen_v3`; `WhiteboardApp.tsx` adds `archdraw_toolbar_configs_v4` and `archdraw_draw_explain_mode_v2`. On first load, storage is seeded from `TEMPLATES` (ids `proj-1`…). If you change the shape of stored data, bump the key suffix rather than migrating.

**Data model** (`types/whiteboard.ts`): a `WhiteboardProject` holds `WhiteboardElement[]` and a `viewState`. An element's `type` is a `ToolType`, so tools and element kinds share one union. Architecture shapes are `server | db | cloud | client | api`. Freehand, line and arrow elements store `points` relative to the element's `x/y`; `lib/geometry.ts` uses this to compute bounds and run hit-tests.

**Rendering** (`components/Canvas.tsx`): elements are absolutely positioned DOM `div`s inside a transformed layer (pan and zoom are applied via CSS transform). Draft pencil paths are drawn in an inline SVG. The app does not use `<canvas>` or rough.js, even though elements carry `roughness`, `seed` and `fillStyle` fields. Ctrl/Cmd+wheel zooms (clamped to 0.1–5) and a plain wheel pans. In presentation mode the laser pointer trail fades after 800ms.

**Editor modes:** when `drawAndExplainMode` is on, the editor hides the sidebar and the full `Navbar` for a minimal layout. Many UI branches check it.

**AI generation:** `AiDiagramModal` POSTs `{ prompt }` to `app/api/ai/diagram/route.ts`. That route calls `gemini-2.5-flash` with a system prompt that defines the exact JSON shape (`{ elements, connectors }`). The modal then fills in the missing element fields and adds the elements to the board. If you change the element schema, update the system prompt in that route and the normalization in the modal to match.

**Export** (`ExportModal.tsx`) builds an SVG string by hand from the elements and rasterizes it through a 2D canvas to produce a PNG.

Use the `@/*` path alias for imports from the repo root. `lib/utils.ts` exports `cn()` (clsx + tailwind-merge).
