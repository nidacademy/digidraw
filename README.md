<p align="center">
  <img src=".github/images/banner.webp" alt="DigiDraw: think it, prompt it, draw it" width="100%">
</p>

<p align="center">
  <a href="https://github.com/nidacademy/digidraw/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/nidacademy/digidraw?style=flat-square&color=4c6ef5&label=release"></a>
  <a href="https://digidraw.si"><img alt="Website: digidraw.si" src="https://img.shields.io/badge/web-digidraw.si-4c6ef5?style=flat-square"></a>
  <img alt="Platform: macOS, Windows, Linux and web" src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux%20%7C%20web-17181b?style=flat-square">
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react&logoColor=white">
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white">
</p>

<p align="center">
  <a href="https://www.youtube.com/@Nid.Academy"><img alt="YouTube" src="https://img.shields.io/badge/YouTube-Nid%20Academy-ff0000?style=flat-square&logo=youtube&logoColor=white"></a>
  <a href="https://www.instagram.com/nidacademy_/"><img alt="Instagram" src="https://img.shields.io/badge/Instagram-nidacademy__-e4405f?style=flat-square&logo=instagram&logoColor=white"></a>
  <a href="https://www.facebook.com/nidacademy1"><img alt="Facebook" src="https://img.shields.io/badge/Facebook-nidacademy1-1877f2?style=flat-square&logo=facebook&logoColor=white"></a>
  <a href="https://www.nidacademy.org"><img alt="Website" src="https://img.shields.io/badge/web-nidacademy.org-4c6ef5?style=flat-square"></a>
</p>

<p align="center">
  <a href="#download">Download</a> ·
  <a href="#features">Features</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#ai-providers">AI providers</a> ·
  <a href="#desktop-app">Desktop app</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#data-and-privacy">Data &amp; privacy</a> ·
  <a href="#troubleshooting">Troubleshooting</a>
</p>

**DigiDraw AI Whiteboard** · *Think it. Prompt it. Draw it.* · [digidraw.si](https://digidraw.si)

An AI-powered whiteboard that transforms ideas into diagrams, workflows, mind maps, and editable visual content.

**Category:** AI-powered whiteboard and visual workspace.

DigiDraw is an intelligent visual workspace that combines digital whiteboarding with AI-powered creation. Turn ideas and natural language prompts into diagrams, workflows, mind maps, and structured visual content, then create, edit, organize, and develop them on an interactive canvas with the help of AI agents. Its canvas is built on the open-source [Excalidraw](https://github.com/excalidraw/excalidraw) editor and adds everything around it: a dashboard of boards, architecture and lesson templates, a shape library with community packs, **AI diagram generation** with the provider of your choice, and a **presentation mode** that turns frames into slides. It runs in the browser or as a **Mac, Windows or Linux app**, and everything is stored on your own machine.

New installs open on a **welcome page** (English or Arabic) and start in **light mode**; dark mode is one click away.

---

## Download

<table>
  <tr>
    <td><b>Mac app</b> (Apple Silicon, M1 or later)</td>
    <td><a href="https://github.com/nidacademy/digidraw/releases/latest"><b>Latest release →</b></a> &nbsp;download the <code>.dmg</code></td>
  </tr>
  <tr>
    <td><b>Windows app</b> (Windows 10 or 11, 64-bit)</td>
    <td><a href="https://github.com/nidacademy/digidraw/releases/latest"><b>Latest release →</b></a> &nbsp;download the <code>Setup-x64.exe</code></td>
  </tr>
  <tr>
    <td><b>Linux app</b> (x86-64)</td>
    <td><a href="https://github.com/nidacademy/digidraw/releases/latest"><b>Latest release →</b></a> &nbsp;download the <code>.AppImage</code>, make it executable and run it</td>
  </tr>
  <tr>
    <td><b>Web app</b></td>
    <td>Run it locally, see <a href="#getting-started">Getting started</a></td>
  </tr>
</table>

> [!NOTE]
> The apps are not signed with a paid developer certificate. **Mac**: the first time, open **DigiDraw**, click **Done**, then go to **System Settings → Privacy & Security**, scroll down and click **Open Anyway** (on macOS 14 and earlier, right-click **DigiDraw** in Applications → **Open** → **Open**); after that it opens normally. **Windows**: if SmartScreen says "Windows protected your PC", click **More info** → **Run anyway** once.

## Features

| | Feature | |
|---|---|---|
| 👋 | **Welcome page** | A first-launch page in English or Arabic (from the system language, with a switch), shown once before My whiteboards. |
| 🧭 | **Dashboard** | Recent boards, favorites, search (<kbd>⌘</kbd> <kbd>K</kbd>), quick-start templates and live stats. |
| ✏️ | **Hand-drawn editor** | The full hand-drawn editor, with a movable toolbar and a DigiDraw skin in light and dark. |
| 🧩 | **Templates Library** | 154 ready-made boards in 8 categories, with search and live previews: 33 diagram types, 92 Diagram Design boards (flowcharts, sequence, state, class, ER, mind maps, timelines, Gantt, kanban, charts…), one-page answers, architecture diagnosis, story walkthroughs that present step by step, hand-drawn explainer sheets, software architecture and course layouts. Start a board from one or insert it into the open board. |
| 📚 | **Shape library** | Architecture shapes, course lesson pieces, explainer pieces and curated community packs, each in its own section. |
| ✨ | **Generate with AI** | Describe a subject, pick a visual template, language and length: the model plans the structure, the template sets the look. Turn on **Make slides** to get presentable 16:9 frames instead of one diagram. |
| 🖊️ | **AI Pen** | Select a frame, text or shape (or drag a box) and tell the pen what to write: paragraphs, bullet lists, steps, definitions or cards, in the board's own style. It can also rewrite selected text. |
| 🔌 | **Bring your own AI** | Gemini, OpenRouter, Anthropic (Claude), OpenAI or Pollinations for the text, and Pexels, Pollinations or kie.ai for pictures. |
| 🌍 | **Five languages** | English, Arabic (right to left, mirrored layouts), French, Spanish, or the language of your description. |
| 🎞️ | **Presentation mode** | Frames become slides. Arrow keys, a laser pointer, a right-click presenter tools menu (laser, spotlight, pen, highlighter, shapes, arrows, text, zoom), an optional view lock and hidden controls. |
| 🎨 | **Customization** | Accent colour and interface font, set in Settings. Light mode by default, dark mode in one click. |
| 💾 | **Local first** | Boards in localStorage, images and libraries in IndexedDB. Download a single board as `.digidraw` (older `.excalidraw` files open too) or everything as a backup. |
| 🖥️ | **Mac, Windows and Linux apps** | The same app in its own window, with the AI server bundled inside and a slim title bar in the app's own colours. |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src=".github/images/welcome.webp" alt="Welcome page"><br><sub><b>Welcome</b>: the first-launch page, with the Nid Academy credit.</sub></td>
    <td width="50%"><img src=".github/images/welcome-ar.webp" alt="Welcome page in Arabic"><br><sub><b>مرحبًا</b>: the same page in Arabic, right to left.</sub></td>
  </tr>
  <tr>
    <td><img src=".github/images/home.webp" alt="Home screen"><br><sub><b>Home</b>: recent boards, favorites, quick start and stats.</sub></td>
    <td><img src=".github/images/editor.webp" alt="Editor with a microservices diagram"><br><sub><b>Editor</b>: the Microservices template on the canvas.</sub></td>
  </tr>
  <tr>
    <td><img src=".github/images/ai-dialog.webp" alt="Generate with AI dialog"><br><sub><b>Generate with AI</b>: visual template, slides, language, length and description.</sub></td>
    <td><img src=".github/images/ai-pen.webp" alt="AI Pen prompt bar next to a selected shape"><br><sub><b>AI Pen</b>: select something and the AI writes there, in the board's style.</sub></td>
  </tr>
  <tr>
    <td><img src=".github/images/present.webp" alt="Presentation mode with the presenter tools rail"><br><sub><b>Present</b>: frames as slides; right-click for the presenter tools.</sub></td>
    <td><img src=".github/images/templates.webp" alt="Templates Library"><br><sub><b>Templates Library</b>: 154 ready-made boards in 8 categories.</sub></td>
  </tr>
  <tr>
    <td><img src=".github/images/settings-ai.webp" alt="AI integration settings"><br><sub><b>AI integration</b>: one key per service, chosen text and picture providers.</sub></td>
    <td><img src=".github/images/customization.webp" alt="Customization settings"><br><sub><b>Customization</b>: accent colour and interface font.</sub></td>
  </tr>
  <tr>
    <td><img src=".github/images/boards.webp" alt="My Whiteboards screen"><br><sub><b>My Whiteboards</b>: rename, export, duplicate and delete.</sub></td>
    <td><img src=".github/images/home-dark.webp" alt="Home screen in dark mode"><br><sub><b>Dark mode</b>: every screen has both themes.</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src=".github/images/about.webp" alt="Settings, About" width="70%"><br><sub><b>About</b>: version, credit and links, in Settings.</sub></td>
  </tr>
</table>

## Getting started

### Requirements

- **Node.js 20 or later** (22 LTS recommended, see `.nvmrc`) and npm
- macOS, Windows or Linux for the web app; each desktop app is built on its own platform (macOS on Apple Silicon, Windows, Linux)
- An API key for at least one AI provider, only if you want AI generation

### Install and run

```bash
git clone https://github.com/nidacademy/digidraw.git
cd digidraw
npm install
npm run dev            # http://localhost:3000
```

AI keys are entered in the app under **Settings → AI integration**. Optionally, a server-side Gemini key can be used as a fallback when Gemini is chosen without a key:

```bash
cp .env.example .env.local   # then set GEMINI_API_KEY
```

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server on http://localhost:3000 |
| `npm run build` | Production build (`output: 'standalone'`) |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint 9 with the React compiler rules |
| `npm run typecheck` | TypeScript check without emitting |
| `npm run desktop:dev` | Electron window on a running `npm run dev` |
| `npm run desktop:app` | Build the desktop app folder only (fast) |
| `npm run desktop:build` | Build the installer for this platform into `dist-desktop/` (`.dmg` on a Mac, `.exe` on Windows, `.AppImage` on Linux) |

> [!WARNING]
> `npm run build` writes to the same `.next` folder as `npm run dev`. If a dev server is running, it starts answering 500: stop it, delete `.next` and start it again. The desktop app build uses its own folder (`desktop-next/`) and does not have this problem.

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | No | Fallback Gemini key for the server, used when Gemini is selected and no key is set in Settings. |
| `GEMINI_MODEL` | No | Fallback Gemini model (default `gemini-flash-lite-latest`). |

## AI providers

The user picks one service that **writes the diagram** and, optionally, one that **adds pictures**. Keys are stored in the browser (or the Mac app) and sent to the app's own server routes, which call the provider. Details: [docs/ai-providers.md](docs/ai-providers.md).

| Service | Used for | Default model | Get a key |
|---|---|---|---|
| Google Gemini | Diagram text | `gemini-flash-lite-latest` | [aistudio.google.com](https://aistudio.google.com/apikey) |
| OpenRouter | Diagram text | `google/gemini-3.5-flash-lite` | [openrouter.ai/keys](https://openrouter.ai/keys) |
| Anthropic | Diagram text | `claude-opus-5-5` | [platform.claude.com](https://platform.claude.com/settings/keys) |
| OpenAI | Diagram text | `gpt-5.4-mini` | [platform.openai.com](https://platform.openai.com/api-keys) |
| Pollinations | Diagram text and pictures | `openai/gpt-5.4-nano`, `tongyi-mai/z-image-turbo` | [enter.pollinations.ai](https://enter.pollinations.ai) |
| Pexels | Stock photos | | [pexels.com/api](https://www.pexels.com/api/) |
| kie.ai | Generated pictures | `google/nano-banana` | [kie.ai](https://kie.ai/api-key) |

Every model field is editable, and **Test** checks a key and lists the models it can use.

## Desktop app

The Mac, Windows and Linux apps are the same Next.js app running as a local server inside Electron, so AI generation works exactly as on the web.

```bash
npm run desktop:build      # on a Mac → dist-desktop/DigiDraw-<version>-arm64.dmg
                           # on Windows → dist-desktop/DigiDraw-<version>-Setup-x64.exe
                           # on Linux → dist-desktop/DigiDraw-<version>-x86_64.AppImage
```

Each app is built on its own platform. Pushing a `v<version>` tag builds all three on GitHub Actions and attaches them to a draft release.

- Data lives in the app's own storage, separate from your browser. Move boards with **Settings → Export backup** in the browser and **Restore backup** in the app.
- `.env` files are not bundled; enter keys in Settings.
- On Windows and Mac the system title bar is replaced by a slim one in the app's colours (light or dark).
- Outside links open in your default browser.

More: [docs/desktop-app.md](docs/desktop-app.md).

## Architecture

```mermaid
flowchart LR
  subgraph Client["Browser / Electron window"]
    UI["Screens<br/>Boards · Templates · Documents · Settings"]
    Editor["ArchEditor<br/>(Excalidraw)"]
    Composer["Composer<br/>layouts → Excalidraw elements"]
    Store[("localStorage<br/>IndexedDB")]
  end
  subgraph Server["Next.js server (routes)"]
    Diagram["/api/ai/diagram"]
    Image["/api/ai/image"]
    Test["/api/ai/test"]
    Write["/api/ai/write<br/>(AI Pen)"]
  end
  Providers["AI providers<br/>Gemini · OpenRouter · Anthropic<br/>OpenAI · Pollinations · Pexels · kie.ai"]

  UI --> Editor
  Editor <--> Store
  Editor -- "description + template" --> Diagram
  Diagram -- "Composition JSON" --> Composer
  Composer --> Editor
  Composer -- "picture boxes" --> Image
  UI -- "check key" --> Test
  Editor -- "pen prompt + context" --> Write
  Diagram & Image & Test & Write --> Providers
```

- **Client-only SPA.** `app/page.tsx` loads `WhiteboardApp` without SSR; a screen state replaces routing.
- **AI pipeline.** The model returns a `Composition` (sections, layouts, roles, edges), `sanitizeComposition` cleans it, `lib/diagramLayouts.ts` places it and `lib/composer.ts` turns it into native, editable Excalidraw elements in one batch.
- **Visual templates** (`lib/visualTemplates.ts`) are design systems: palette, typography, a component per role. Adding one is a single entry.

Full walkthrough: [docs/architecture.md](docs/architecture.md).

### Project structure

```text
app/                 Next.js App Router: page, layout, global styles, API routes (app/api/ai/*)
components/          WhiteboardApp, ArchEditor, Sidebar, library panels, AI dialog
components/screens/  My Whiteboards, Templates, Documents, Settings and the shared look (techUi.tsx)
lib/                 Composition, layouts, composer, templates, AI providers, storage, library packs
electron/            Desktop app main process
scripts/             Desktop app build and packaging hooks
docs/                Architecture, AI providers, desktop app
```

## Keyboard shortcuts

| Where | Keys | Action |
|---|---|---|
| My whiteboards | <kbd>⌘</kbd> <kbd>K</kbd> | Focus the search |
| Generate with AI | <kbd>⌘</kbd> <kbd>Enter</kbd> | Generate |
| AI Pen | <kbd>Enter</kbd> / <kbd>Shift</kbd> <kbd>Enter</kbd> | Write / new line |
| AI Pen | <kbd>Esc</kbd> | Close the prompt or leave the drag-a-box mode |
| Present | <kbd>→</kbd> <kbd>Space</kbd> / <kbd>←</kbd> | Next / previous slide |
| Present | <kbd>L</kbd> | Laser pointer |
| Present | Right-click / two-finger click | Presenter tools rail |
| Present | <kbd>Esc</kbd> | Leave presentation |
| Editor | Excalidraw shortcuts | <kbd>?</kbd> in the editor lists them |

## Data and privacy

- **Boards** are saved in `localStorage` (`skairo_boards_v4`); **images and the shape library** in IndexedDB (`skairo-files`).
- **API keys** are saved in this browser or the Mac app only (`skairo_ai_settings_v1`). They are **not** included in backups and are sent only to the chosen provider, through the app's own server, when you generate or test.
- **Backups** (Settings → Export backup) contain boards and their images as JSON; restoring also accepts older formats.
- Clearing site data deletes your boards: export a backup first.

## Troubleshooting

<details>
<summary><b>The dev server answers 500 after a build</b></summary>

`npm run build` overwrote the dev server's `.next` folder. Stop the dev server, delete `.next`, run `npm run dev` again.
</details>

<details>
<summary><b>New API routes return 404 in development</b></summary>

A dev server started before a new route folder was added may not pick it up. Restart `npm run dev`.
</details>

<details>
<summary><b>"Add your … key in Settings → AI integration"</b></summary>

The selected text provider has no key. Add one in Settings and press <b>Test</b>. Gemini also works with <code>GEMINI_API_KEY</code> in <code>.env.local</code>.
</details>

<details>
<summary><b>The Mac app says it is from an unidentified developer</b></summary>

The app has no paid developer certificate. Open it once, then <b>System Settings → Privacy &amp; Security → Open Anyway</b> (on macOS 14 and earlier: right-click it in Applications → <b>Open</b> → <b>Open</b>).
</details>

<details>
<summary><b>The Mac app is "damaged and can't be opened"</b></summary>

Versions 0.5.1 and earlier had a broken signature. Install 0.5.2 or later. To open an older copy anyway, run <code>xattr -cr /Applications/DigiDraw.app</code> in Terminal.
</details>

<details>
<summary><b>Windows says "Windows protected your PC"</b></summary>

The installer is not signed. Click <b>More info</b> → <b>Run anyway</b> once.
</details>

<details>
<summary><b>The desktop app starts with no boards</b></summary>

The app has its own storage. Export a backup in the browser (Settings → Export backup) and restore it in the app.
</details>

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow, code style and checks. Security issues: [SECURITY.md](SECURITY.md). Changes per version: [CHANGELOG.md](CHANGELOG.md).

## Credits

- Designed and developed by [Nid Academy](https://www.nidacademy.org) ([YouTube](https://www.youtube.com/@Nid.Academy), [GitHub](https://github.com/nidacademy)).
- [Excalidraw](https://github.com/excalidraw/excalidraw) (MIT): the drawing engine.
- [Excalidraw libraries](https://github.com/excalidraw/excalidraw-libraries) (MIT): the community shape catalog.
- Fonts: [Archivo](https://fonts.google.com/specimen/Archivo) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) (SIL Open Font License).

Third-party licenses: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Follow Nid Academy

<p>
  <a href="https://www.youtube.com/@Nid.Academy"><img alt="YouTube" src="https://img.shields.io/badge/YouTube-Subscribe-ff0000?style=for-the-badge&logo=youtube&logoColor=white"></a>
  <a href="https://www.instagram.com/nidacademy_/"><img alt="Instagram" src="https://img.shields.io/badge/Instagram-Follow-e4405f?style=for-the-badge&logo=instagram&logoColor=white"></a>
  <a href="https://www.facebook.com/nidacademy1"><img alt="Facebook" src="https://img.shields.io/badge/Facebook-Like-1877f2?style=for-the-badge&logo=facebook&logoColor=white"></a>
  <a href="https://twitter.com/NidacademyAr"><img alt="X" src="https://img.shields.io/badge/X-Follow-000000?style=for-the-badge&logo=x&logoColor=white"></a>
</p>

## License

Copyright © 2026 Nid Academy. All rights reserved. This is proprietary software; see [LICENSE](LICENSE). Bundled open-source components keep their own licenses ([THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)).

<p align="center"><sub>Made by <a href="https://www.nidacademy.org">Nid Academy</a></sub></p>
