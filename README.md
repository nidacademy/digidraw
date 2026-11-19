# ArchDraw Studio

A whiteboard for software architecture diagrams and course lessons, by Nid Academy.
It is built on the open-source [Excalidraw](https://github.com/excalidraw/excalidraw) editor (MIT) and runs entirely in the browser.

## Features

- **Boards** saved in your browser, with favorites, search, duplicate and rename.
- **Templates**: architecture diagrams (microservices, OAuth, serverless, database schema…) and Nid Academy lesson layouts (a vertical lesson page and a slide strip).
- **Shape library**: architecture shapes, Nid Academy lesson pieces, and community packs from libraries.excalidraw.com, each in its own section.
- **AI diagrams**: describe what you want and Gemini draws it as an architecture diagram, a flowchart or a Nid Academy lesson map, in English, Arabic (right to left), French or Spanish. Needs an API key, see below.
- **Present**: frames become slides; arrow keys to move, `L` for the laser pointer.
- **Backup**: export and restore all boards, images included (Settings).

## Run locally

Requires Node.js 20 or later.

```bash
npm install
cp .env.example .env.local   # then add your GEMINI_API_KEY
npm run dev                  # http://localhost:3000
```

The Gemini key is only needed for AI diagrams; everything else works without it.
Get a key at https://aistudio.google.com/apikey.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build (standalone output) |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |

## Where data is stored

Everything stays in the browser: boards in `localStorage`, images and the shape library in IndexedDB.
Clearing site data deletes your boards, so export a backup from Settings first.
