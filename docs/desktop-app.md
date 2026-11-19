# Mac app

The Mac app is ArchDraw Studio in its own window. Inside, Electron runs the Next.js production server (standalone output), so the AI routes work exactly as on the web.

## Install

1. Download the `.dmg` from the [latest release](https://github.com/nidacademy/archdraw-studio/releases/latest).
2. Open it and drag **ArchDraw Studio** to **Applications**.
3. The app is not signed: the first time, right-click it → **Open** → **Open**.

Requires a Mac with Apple Silicon (M1 or later).

## Build

```bash
npm install
npm run desktop:build   # .dmg in dist-desktop/
npm run desktop:app     # only the .app (faster), in dist-desktop/mac-arm64/
```

`scripts/build-desktop.mjs`:

1. builds Next.js into `desktop-next/` (not `.next/`, so a running `npm run dev` keeps working),
2. copies the static files and `public/` into the standalone server and removes `.env*` files,
3. runs electron-builder (config under `build` in `package.json`).

`scripts/after-pack.cjs` copies the standalone server's `node_modules` into the app, because electron-builder leaves `node_modules` out of `extraResources`.

## Development

```bash
npm run dev            # in one terminal
npm run desktop:dev    # Electron window on http://localhost:3000
```

## How it works

| Topic | Detail |
|---|---|
| Server | `utilityProcess` runs `server.js` on **`127.0.0.1:38917`**. |
| Fixed port | Boards, images and keys live in localStorage and IndexedDB, which belong to that address. Changing the port makes the app start empty. |
| One copy | A second launch focuses the existing window. |
| Links | Outside links open in the default browser. libraries.excalidraw.com opens in an app window; its "Add to Excalidraw" link is passed back to the main window. |
| Keys | `.env` files are not bundled; enter keys in Settings → AI integration. |
| Icon | `build-resources/icon.png` (1024 px, padded, transparent). |

## Moving boards between the browser and the app

They have separate storage. In the browser: **Settings → Export backup**. In the app: **Settings → Restore backup**.

## Troubleshooting

- **"Port 38917 is already used by another program"**: another program (or a stuck copy) holds the port. Quit it, or check with `lsof -i :38917`.
- **"The app server stopped"**: restart the app. To see the server log, run it from Terminal: `"/Applications/ArchDraw Studio.app/Contents/MacOS/ArchDraw Studio"`.
