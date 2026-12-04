# Desktop app (Mac and Windows)

The desktop app is DigiDraw in its own window. Inside, Electron runs the Next.js production server (standalone output), so the AI routes work exactly as on the web.

## Install

1. Download the `.dmg` from the [latest release](https://github.com/nidacademy/skairo/releases/latest).
2. Open it and drag **DigiDraw** to **Applications**.
3. The app is ad-hoc signed (`identity: "-"`, no paid certificate): the first time, open it, then **System Settings → Privacy & Security → Open Anyway** (macOS 14 and earlier: right-click it → **Open** → **Open**). Without any signature, the Mac reports a downloaded copy as "damaged".

Requires a Mac with Apple Silicon (M1 or later).

### Windows

1. Download `DigiDraw-<version>-Setup-x64.exe` from the [latest release](https://github.com/nidacademy/skairo/releases/latest).
2. Run it. The installer is not signed: if SmartScreen says "Windows protected your PC", click **More info** → **Run anyway**.
3. Choose where to install it; DigiDraw gets a Start menu and desktop shortcut. Uninstall it from Settings → Apps.

Requires 64-bit Windows 10 or 11. Boards and settings live in `%APPDATA%\DigiDraw` (copied from `%APPDATA%\Skairo` on the first launch after updating from Skairo 0.8).

## Build

Build each app on its own platform: the bundled server includes `sharp`, whose binaries are per platform.

```bash
npm install
npm run desktop:build   # Mac: .dmg in dist-desktop/ · Windows: Setup-x64.exe in dist-desktop/
npm run desktop:app     # only the app folder (faster): dist-desktop/mac-arm64/ or dist-desktop/win-unpacked/
```

### Releases

`.github/workflows/release.yml` builds both apps on GitHub Actions (macos-latest and windows-latest). Pushing a tag `v<version>` attaches the `.dmg` and the `.exe` to a draft release for that tag; write the notes and publish it. Running the workflow by hand (Actions → Release → Run workflow) only builds them as downloadable artifacts.

`scripts/build-desktop.mjs`:

1. builds Next.js into `desktop-next/` (not `.next/`, so a running `npm run dev` keeps working),
2. copies the static files and `public/` into the standalone server and removes `.env*` files,
3. runs electron-builder for the current platform (`--mac` or `--win`; config under `build` in `package.json`, `nsis` for the Windows installer).

`scripts/after-pack.cjs` copies the standalone server's `node_modules` into the app (`DigiDraw.app/Contents/Resources/app-server` on the Mac, `resources\app-server` on Windows), because electron-builder leaves `node_modules` out of `extraResources`.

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
| Closing | On the Mac the app stays open without windows (click the Dock icon to reopen one); on Windows closing the window quits. |
| Links | Outside links open in the default browser. (The library catalog's app window and its `#addLibrary` hand-off remain in `main.cjs`, though the app no longer links to the catalog.) |
| Keys | `.env` files are not bundled; enter keys in Settings → AI integration. |
| Icon | `build-resources/icon.png` (1024 px, padded, transparent). |

## Moving boards between the browser and the app

They have separate storage. In the browser: **Settings → Export backup**. In the app: **Settings → Restore backup**.

## Troubleshooting

- **"Port 38917 is already used by another program"**: another program (or a stuck copy) holds the port. Quit it, or check with `lsof -i :38917` (Mac) or `netstat -ano | findstr 38917` (Windows).
- **"The app server stopped"**: restart the app. To see the server log, run it from Terminal: `"/Applications/DigiDraw.app/Contents/MacOS/DigiDraw"` on the Mac, or `"%LOCALAPPDATA%\Programs\DigiDraw\DigiDraw.exe"` from a Command Prompt on Windows (or wherever you installed it).
