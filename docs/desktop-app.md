# Desktop app (Mac and Windows)

The desktop app is DigiDraw in its own window. Inside, Electron runs the Next.js production server (standalone output), so the AI routes work exactly as on the web.

## Install

1. Download the `.dmg` from the [latest release](https://github.com/nidacademy/digidraw/releases/latest).
2. Open it and drag **DigiDraw** to **Applications**.
3. The app is ad-hoc signed (`identity: "-"`, no paid certificate): the first time, open it, then **System Settings → Privacy & Security → Open Anyway** (macOS 14 and earlier: right-click it → **Open** → **Open**). Without any signature, the Mac reports a downloaded copy as "damaged".

Requires a Mac with Apple Silicon (M1 or later).

### Windows

1. Download `DigiDraw-<version>-Setup-x64.exe` from the [latest release](https://github.com/nidacademy/digidraw/releases/latest).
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

`.github/workflows/release.yml` builds the apps on GitHub Actions (macos-latest, windows-latest and ubuntu-latest). Pushing a tag `v<version>` attaches the `.dmg`, the `.exe` and the `.AppImage` to a draft release for that tag, with that version's section of `CHANGELOG.md` as its notes. Running the workflow by hand (Actions → Release → Run workflow) only builds them as downloadable artifacts.

Publishing a release is what makes installed apps offer the update (see Updates below), so publish only when the three installers are attached and the notes read well.

**Release process**

1. On a `release/X.Y.Z` branch from `master`: `npm version X.Y.Z --no-git-tag-version`, then turn **Unreleased** in `CHANGELOG.md` into `## [X.Y.Z] - YYYY-MM-DD` with its compare link at the bottom. Write the section for users: it is what the app's update panel shows.
2. Commit `package.json`, `package-lock.json` and `CHANGELOG.md` as `DigiDraw X.Y.Z`, open a pull request and merge it.
3. Tag the merge commit on `master` and push only the tag: `git tag vX.Y.Z <merge commit> && git push origin vX.Y.Z`. The tag must match `package.json`'s version (the app compares the tag with its own version).
4. Wait for the Release workflow; check the draft has `DigiDraw-X.Y.Z-arm64.dmg`, `DigiDraw-X.Y.Z-Setup-x64.exe` and `DigiDraw-X.Y.Z-x86_64.AppImage`. Edit the notes if needed.
5. Publish it: `gh release edit vX.Y.Z --draft=false --latest`. Installed apps see it within four hours, or at their next launch.

Don't rename the installers (`artifactName` in `package.json`, the dmg's default name): the app finds its installer by these names. Don't replace an asset of a published release with a different file, as copies that already downloaded the old one would install it; publish a new version instead. Pre-releases and drafts are never offered.

### Updates

`electron/updater.cjs` checks `https://api.github.com/repos/nidacademy/digidraw/releases/latest` 8 seconds after launch and every 4 hours (installed app only, not `npm run desktop:dev`). When that release's tag is newer than the app's version and has an installer for this computer, the sidebar shows **Update available** above Settings (`components/UpdateNotice.tsx`). Its panel shows the notes and downloads the installer with progress. The download is checked against the SHA-256 digest GitHub lists for the asset (a mismatch is deleted and reported). Settings → About has **Check for updates**.

| Platform | Install |
|---|---|
| Windows | The NSIS installer runs silently over the installed copy (`--updated /S --force-run`) and starts the new version. |
| Mac | The app is signed ad hoc, and macOS only lets an app with a Developer ID signature replace itself, so the `.dmg` is opened and the app quits; the user drags DigiDraw into Applications (Replace). With an Apple Developer certificate, signing, notarization and a `zip` target, this could become a silent update. |
| Linux | An AppImage replaces its own file and restarts. Other installs are offered the release page. |

GitHub answers 404 while the repository is private, which the app treats as "no update": updates start working once the repository (or at least its releases) is public. Unauthenticated API calls are limited to 60 an hour per address, far above one check every 4 hours.

The updater uses only Electron's own modules: the app bundle ships no `node_modules` (`files` in `package.json`), so `electron-updater` would have to be packed in by hand, and its Mac path needs the Developer ID signature anyway.

**Testing updates** without publishing: serve a stand-in for the releases API (JSON with `tag_name`, `body`, and `assets` of `name`, `size`, `digest: "sha256:…"`, `browser_download_url`) and start the dev app with it:

```bash
DIGIDRAW_URL=http://127.0.0.1:3000 DIGIDRAW_UPDATE_FEED=http://127.0.0.1:38999/release npm run desktop:dev
```

`DIGIDRAW_UPDATE_VERSION=0.0.1` makes the app act as an older version. Both variables are ignored by the installed app.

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
| Updates | From GitHub Releases, see Updates above (`electron/updater.cjs`). |
| Claude (MCP) | Settings → Claude (MCP) lets Claude Desktop and Claude Code use DigiDraw's tools through `127.0.0.1:38918`. See [mcp.md](mcp.md). |
| Icon | `build-resources/icon.png` (1024 px, padded, transparent). |

## Moving boards between the browser and the app

They have separate storage. In the browser: **Settings → Export backup**. In the app: **Settings → Restore backup**.

## Troubleshooting

- **"Port 38917 is already used by another program"**: another program (or a stuck copy) holds the port. Quit it, or check with `lsof -i :38917` (Mac) or `netstat -ano | findstr 38917` (Windows).
- **"Port 38918 is used by another program"** (Settings → Claude (MCP)): Claude cannot reach DigiDraw until that program is closed; the rest of the app works.
- **"The app server stopped"**: restart the app. To see the server log, run it from Terminal: `"/Applications/DigiDraw.app/Contents/MacOS/DigiDraw"` on the Mac, or `"%LOCALAPPDATA%\Programs\DigiDraw\DigiDraw.exe"` from a Command Prompt on Windows (or wherever you installed it).

## Implementation notes

**Desktop app, Mac, Windows and Linux** (`electron/main.cjs`, `scripts/build-desktop.mjs`, `scripts/after-pack.cjs`, electron-builder config under `build` in `package.json`, `.github/workflows/release.yml`):
- Releases: pushing a `v<version>` tag runs the Release workflow, which builds the `.dmg` on macos-latest, the `.exe` on windows-latest and the `.AppImage` on ubuntu-latest and attaches all three to a draft release. `build-desktop.mjs` passes `--publish never`, so electron-builder never uploads by itself. Installer names come from `package.json`'s version, so before tagging: bump it (`npm version X.Y.Z --no-git-tag-version`) and turn **Unreleased** in `CHANGELOG.md` into a dated section with a compare link. Commit the bump, `package-lock.json` and the changelog together as `DigiDraw X.Y.Z` on a `release/X.Y.Z` branch, merge its pull request, then tag the merge commit on `master` and push only the tag. The draft stays hidden until published (`gh release edit vX.Y.Z --draft=false --latest`). Running the workflow by hand on a branch (`gh workflow run release.yml --ref <branch>`) builds the three installers as run artifacts only, for testing before a release (or for adding a platform to an existing release with `gh release upload`).
- Platform differences in `main.cjs`: the `appMenu` role and staying open without windows are Mac only; on Windows closing the last window quits, and `setAppUserModelId` matches the `appId`. Linux keeps the desktop's own title bar and window buttons (no `DesktopTitleBar`), with the menu bar hidden until Alt (`autoHideMenuBar`), and quits with its last window. Only an AppImage is built: a `.deb` needs a maintainer email, which `author` in `package.json` does not have.
- Neither the Mac nor Windows has a system title bar (`titleBarStyle: 'hidden'`); Windows has no menu bar either. The page draws a 32 px strip (`components/DesktopTitleBar.tsx`, shown when `window.digidrawDesktop.platform` is `win32` or `darwin`, with the `.app-drag` region; hidden while presenting, when the page sends `setPresenting` and `main.cjs` makes the window full screen and hides the Mac's traffic lights until it ends). Windows draws its own window buttons over its right end (`titleBarOverlay`); the page reports its theme through `electron/preload.cjs` so their colours follow light and dark. The Mac's traffic lights sit at its left (`trafficLightPosition`, centred in the strip) and the name is centred. The app's screens therefore use `h-full`, not `h-screen`.
- The app runs the Next.js standalone server inside Electron (`utilityProcess`) and loads it in a window, so the AI routes work unchanged.
- The app is named DigiDraw (`app.setName`); `userData` is `~/Library/Application Support/DigiDraw` on the Mac, `%APPDATA%\DigiDraw` on Windows and `~/.config/DigiDraw` on Linux, copied once from the `Skairo` folder of 0.8 (`useDataFolder`, before Chromium opens it; the old folder is kept).
- The server listens on a fixed `127.0.0.1:38917`. Boards, images and keys live in localStorage/IndexedDB for that address, so changing the port makes the app start empty.
- The desktop build uses `NEXT_DIST_DIR=desktop-next` (`distDir` in `next.config.ts`) so it doesn't touch the `.next` folder of a running dev server.
- `.env*` files are stripped from the bundled server; keys come from Settings.
- electron-builder drops `node_modules` from `extraResources`, so the after-pack hook copies the standalone server's `node_modules` in (into `DigiDraw.app/Contents/Resources/app-server` on the Mac, `resources/app-server` on Windows).
- Links to other sites open in the default browser. The library catalog's app window and `#addLibrary=…` hand-off (`deliverLibraryHash`) remain, but the app no longer links to the catalog.
- The Mac app is ad-hoc signed (`mac.identity: "-"`, `hardenedRuntime: false` so the server's unsigned native modules load). With `identity: null` the after-pack copy breaks the linker signature and a downloaded copy is reported as "damaged".
- The icon is `build-resources/icon.png` (padded, transparent, 1024 px).
- **Claude (MCP)** (`electron/mcp/`): an HTTP MCP server on `127.0.0.1:38918` in the main process, and a stdio bridge that Claude starts with this app's executable in Node mode (`ELECTRON_RUN_AS_NODE`, so the `RunAsNode` fuse must stay on). `bridge.cjs` and `protocol.cjs` are copied to `Resources/mcp/` (extraResources), which leaves them out of `app.asar`. See [mcp.md](mcp.md).
- **Updates** (`electron/updater.cjs`, `components/UpdateNotice.tsx`, `lib/desktopUpdate.ts`): the installed app reads `releases/latest` of `nidacademy/digidraw` (8 s after launch, then every 4 h), and a newer tag with an installer for this platform shows "Update available" above Settings in the sidebar and in Settings → About. Download with progress, checked against the asset's GitHub SHA-256 `digest`; Windows runs the NSIS installer with `--updated /S --force-run`, the Mac opens the `.dmg` and quits (ad-hoc signed apps can't replace themselves), an AppImage swaps its file. No `electron-updater`: the bundle has no `node_modules`. The installer file names are how the app finds its asset, so don't change `artifactName`. While the repo is private GitHub answers 404, which counts as no update. Test with `DIGIDRAW_UPDATE_FEED` / `DIGIDRAW_UPDATE_VERSION` on `desktop:dev` (ignored when packaged); the release process is in `docs/desktop-app.md`. Release notes come from the version's `CHANGELOG.md` section (the Release workflow), and they are what the update panel shows.
