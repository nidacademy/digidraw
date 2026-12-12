# Architecture

DigiDraw is a client-only Next.js app around the Excalidraw editor, plus three server routes for AI. This page is the overview; the detailed notes per area are in [editor.md](editor.md), [templates.md](templates.md), [ai-generation.md](ai-generation.md), [documents.md](documents.md), [storage.md](storage.md) and [desktop-app.md](desktop-app.md).

## Overview

| Layer | Where | What it does |
|---|---|---|
| Shell | `app/page.tsx`, `components/WhiteboardApp.tsx` | Loads the app without SSR (Excalidraw needs `window`), owns the board list, picks the screen from `currentScreen` (no routing). |
| Screens | `components/screens/*` | My Whiteboards / Favorites (the start screen), Templates, Documents, Settings, built on the shared kit in `techUi.tsx`. |
| Editor | `components/ArchEditor.tsx` | Wraps `<Excalidraw>` as an uncontrolled component: autosave, presentation mode, laser, view lock, font re-measuring, AI insertion. Remounted per board (`key={project.id}`). |
| Library | `components/ArchLibrary.tsx`, `lib/libraryStore.ts`, `lib/libraryPacks.ts` | One flat Excalidraw library in IndexedDB, grouped into packs. |
| AI (client) | `components/AiDiagramModal.tsx`, `lib/composer.ts`, `lib/diagramLayouts.ts`, `lib/aiImages.ts` | Sends the request, lays out the answer and turns it into Excalidraw elements. |
| AI (server) | `app/api/ai/*`, `lib/aiServer.ts` | Calls the chosen provider, retries, parses JSON. |
| Storage | `lib/storage.ts`, `lib/boardExport.ts` | localStorage for boards, IndexedDB for files and the library, export and restore. |
| Mac app | `electron/main.cjs` | Runs the standalone Next.js server inside Electron. See [desktop-app.md](desktop-app.md). |
| Claude (MCP) | `electron/mcp/*`, `lib/mcp/*` | Desktop app only: an MCP server whose tools run in the page (boards, composer, courses, documents). See [mcp.md](mcp.md). |

## Editing and saving

```mermaid
sequenceDiagram
  participant U as User
  participant E as ArchEditor (Excalidraw)
  participant S as storage.ts
  U->>E: draw / move / type
  E->>E: onChange (debounced 400 ms)
  E->>E: skip if element versions and view are unchanged
  E->>S: updateProjects(fn)
  S->>S: localStorage skairo_boards_v4
  E->>S: new image files → IndexedDB skairo-files
```

- `initialData` is read once per mount; later scene changes go through the imperative API (`updateScene`, `scrollToContent`).
- Pending saves are flushed on unmount and before presenting.
- When the quota is exceeded, `saveStoredProjects` returns `false` and the UI shows a banner.

## AI generation

The user describes a subject and picks a **visual template**. The template decides only the look; the model decides the structure.

```mermaid
flowchart LR
  A[AiDiagramModal] -->|description, template,<br/>language, length, provider| B["/api/ai/diagram"]
  B --> C[buildSystemPrompt]
  C --> D[Provider call<br/>retries · 45/90 s cut-off]
  D --> E[parseModelJson]
  E --> F[sanitizeComposition]
  F -->|too few nodes| G[Expansion request<br/>mergeAdditions]
  G --> F
  F --> H[composeDiagram<br/>measure · layout · one convert batch]
  H --> I[fillVisuals<br/>/api/ai/image]
  I --> J[insertElements<br/>right of existing content]
```

- **Composition** (`lib/composition.ts`): sections with a `layout` (`flow`, `tree`, `mindmap`, `radial`, `cycle`, `timeline`, `compare`, `cards`, `network`), nodes with a semantic `role`, edges, arrangement and title texts. `sanitizeComposition` fixes ids, drops dangling edges and parent cycles, infers layouts and caps sizes.
- **Visual templates** (`lib/visualTemplates.ts`): palette, typography, a component per role, connector and section styles, and a format (`board`, `page` or `slides`). Adding a template is one entry in that file.
- **Layouts** (`lib/diagramLayouts.ts`): pure geometry, mirrored for right-to-left languages.
- **Composer** (`lib/composer.ts`): measures labels with the template font, sizes boxes, places sections by format and converts everything in **one** `convertToExcalidrawElements` call so arrows stay bound.
- **Pictures** (`lib/aiImages.ts`): boxes tagged `customData.aiVisual` get an image from `/api/ai/image` (at most 6), grouped with the box.

## Presentation

- Frames become slides, ordered top-to-bottom then left-to-right (or by the leading number in frame names).
- `viewModeEnabled` and `zenModeEnabled` are turned on; DigiDraw's own controls replace Excalidraw's.
- Keys (arrows, Space, `L`, Esc) are handled in the capture phase so Excalidraw doesn't receive them.
- The view lock drops wheel, pointer, touch and zoom events so a screen-annotation tool can draw over slides.

## Storage keys

| Data | Where | Key |
|---|---|---|
| Boards | localStorage | `skairo_boards_v4` (`v3` migrated on first load) |
| Images | IndexedDB `skairo-files` | Excalidraw `FileId` |
| Shape library | IndexedDB `skairo-files`, store `kv` | `library`, `libraryPacks` |
| AI settings and keys | localStorage | `skairo_ai_settings_v1` |
| Toolbar position | localStorage | `skairo_toolbar_offset_v2` |
