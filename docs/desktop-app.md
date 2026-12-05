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

`electron/updater.cjs` checks `https://api.github.com/repos/nidacademy/skairo/releases/latest` 8 seconds after launch and every 4 hours (installed app only, not `npm run desktop:dev`). When that release's tag is newer than the app's version and has an installer for this computer, the sidebar shows **Update available** above Settings (`components/UpdateNotice.tsx`). Its panel shows the notes and downloads the installer with progress. The download is checked against the SHA-256 digest GitHub lists for the asset (a mismatch is deleted and reported). Settings → About has **Check for updates**.

| Platform | Install |
|---|---|
| Windows | The NSIS installer runs silently over the installed copy (`--updated /S --force-run`) and starts the new version. |
| Mac | The app is signed ad hoc, and macOS only lets an app with a Developer ID signature replace itself, so the `.dmg` is opened and the app quits; the user drags DigiDraw into Applications (Replace). With an Apple Developer certificate, signing, notarization and a `zip` target, this could become a silent update. |
| Linux | An AppImage replaces its own file and restarts. Other installs are offered the release page. |

GitHub answers 404 while the repository is private, which the app treats as "no update": updates start working once the repository (or at least its releases) is public. Unauthenticated API calls are limited to 60 an hour per address, far above one check every 4 hours.

The updater uses only Electron's own modules: the app bundle ships no `node_modules` (`files` in `package.json`), so `electron-updater` would have to be packed in by hand, and its Mac path needs the Developer ID signature anyway.

**Testing updates** without publishing: serve a stand-in for the releases API (JSON with `tag_name`, `body`, and `assets` of `name`, `size`, `digest: "sha256:…"`, `browser_download_url`) and start the dev app with it:

```bash
SKAIRO_URL=http://127.0.0.1:3000 SKAIRO_UPDATE_FEED=http://127.0.0.1:38999/release npm run desktop:dev
```

`SKAIRO_UPDATE_VERSION=0.0.1` makes the app act as an older version. Both variables are ignored by the installed app.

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
| Icon | `build-resources/icon.png` (1024 px, padded, transparent). |

## Moving boards between the browser and the app

They have separate storage. In the browser: **Settings → Export backup**. In the app: **Settings → Restore backup**.

## Troubleshooting

- **"Port 38917 is already used by another program"**: another program (or a stuck copy) holds the port. Quit it, or check with `lsof -i :38917` (Mac) or `netstat -ano | findstr 38917` (Windows).
- **"The app server stopped"**: restart the app. To see the server log, run it from Terminal: `"/Applications/DigiDraw.app/Contents/MacOS/DigiDraw"` on the Mac, or `"%LOCALAPPDATA%\Programs\DigiDraw\DigiDraw.exe"` from a Command Prompt on Windows (or wherever you installed it).
