/**
 * Updates from GitHub Releases (Mac, Windows and Linux).
 *
 * The app asks GitHub's API for the latest published release of REPO when it
 * starts and every few hours, and compares its tag (v1.2.3) with its own
 * version. When a newer one has an installer for this platform, the page shows
 * "Update available" in the sidebar (components/UpdateNotice.tsx); the user
 * downloads it from the update panel, with progress, and installs it:
 *  - Windows: the NSIS installer runs silently over the installed app
 *    (`--updated /S --force-run`, electron-builder's own update flags), which
 *    starts the new version when it is done.
 *  - Mac: the app is signed ad hoc, and macOS only lets an app replace itself
 *    when it has a Developer ID signature, so the downloaded .dmg is opened and
 *    the app quits: the user drags DigiDraw into Applications, as on first install.
 *  - Linux (AppImage): the new AppImage replaces the running file and the app restarts.
 * A download is checked against the SHA-256 digest GitHub lists for each
 * release asset before it is used.
 *
 * It uses only Electron's own modules: the app bundle ships no node_modules
 * (see "files" in package.json), so a library updater would have to be packed
 * by hand, and its Mac path needs the Developer ID signature anyway.
 *
 * The state goes to the page over `digidraw:update-state`; the page asks with
 * `digidraw:update-check`, `-download` and `-install` (electron/preload.cjs).
 * While the repo is private GitHub answers 404 to the app: that counts as "no
 * update", so nothing is shown.
 */
const { app, net, shell, BrowserWindow, ipcMain } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const REPO = 'nidacademy/digidraw';
const FIRST_CHECK_MS = 8_000;
const CHECK_EVERY_MS = 4 * 60 * 60 * 1000;

/**
 * Testing only (unpackaged app): DIGIDRAW_UPDATE_FEED points at a stand-in for the
 * releases API, DIGIDRAW_UPDATE_VERSION pretends the app is that version.
 */
const TEST_FEED = !app.isPackaged ? process.env.DIGIDRAW_UPDATE_FEED : undefined;
const TEST_VERSION = !app.isPackaged ? process.env.DIGIDRAW_UPDATE_VERSION : undefined;
const FEED = TEST_FEED || `https://api.github.com/repos/${REPO}/releases/latest`;

/** @type {{status: string, current: string, version?: string, name?: string, notes?: string, url?: string, date?: string, asset?: {name: string, size: number}, percent?: number, transferred?: number, total?: number, error?: string, platform: string, checkedAt?: number, file?: string}} */
let state = { status: 'idle', current: TEST_VERSION || app.getVersion(), platform: process.platform };
/** The release asset to download, kept out of the state sent to the page. */
let release = null;
let downloading = null;
let timer = null;

function send() {
  const { file, ...shown } = state;
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send('digidraw:update-state', shown);
  }
  return shown;
}
function set(patch) {
  state = { ...state, ...patch };
  return send();
}

/** -1, 0 or 1. Plain x.y.z; a pre-release suffix sorts before the release. */
function compareVersions(a, b) {
  const parse = v => {
    const [main, pre] = String(v).replace(/^v/i, '').split('-', 2);
    return { parts: main.split('.').map(n => parseInt(n, 10) || 0), pre: pre ?? '' };
  };
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i++) {
    const d = (x.parts[i] ?? 0) - (y.parts[i] ?? 0);
    if (d) return d > 0 ? 1 : -1;
  }
  if (x.pre === y.pre) return 0;
  if (!x.pre) return 1;
  if (!y.pre) return -1;
  return x.pre > y.pre ? 1 : -1;
}

/** The installer this copy of the app can use, or null (the release page is offered instead). */
function pickAsset(assets) {
  const names = assets.filter(a => a && typeof a.name === 'string' && a.browser_download_url);
  const find = re => names.find(a => re.test(a.name)) ?? null;
  if (process.platform === 'darwin') return process.arch === 'arm64' ? find(/-arm64\.dmg$/i) : find(/-x64\.dmg$/i);
  if (process.platform === 'win32') return process.arch === 'x64' ? find(/-Setup-x64\.exe$/i) : null;
  // Linux: only an AppImage can replace itself; other installs update through their package manager.
  if (process.platform === 'linux' && process.env.APPIMAGE) return find(/x86_64\.AppImage$/i);
  return null;
}

async function check({ quiet = false } = {}) {
  if (downloading || state.status === 'downloaded' || state.status === 'installing') return send();
  if (!quiet) set({ status: 'checking', error: undefined });
  try {
    const res = await net.fetch(FEED, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': `DigiDraw/${state.current}` },
      cache: 'no-store',
    });
    // No release yet, or the repo is not public: nothing to offer.
    if (res.status === 404) {
      release = null;
      return set({ status: 'none', checkedAt: Date.now(), error: undefined });
    }
    if (!res.ok) throw new Error(`GitHub answered ${res.status}${res.status === 403 ? ' (too many checks, try again later)' : ''}.`);
    const data = await res.json();
    const tag = String(data.tag_name ?? '');
    if (!tag || data.draft || data.prerelease || compareVersions(tag, state.current) <= 0) {
      release = null;
      return set({ status: 'none', checkedAt: Date.now(), error: undefined, version: undefined });
    }
    const asset = pickAsset(Array.isArray(data.assets) ? data.assets : []);
    release = asset;
    return set({
      status: 'available',
      checkedAt: Date.now(),
      version: tag.replace(/^v/i, ''),
      name: String(data.name || `DigiDraw ${tag.replace(/^v/i, '')}`),
      notes: String(data.body ?? '').slice(0, 20_000),
      url: String(data.html_url ?? `https://github.com/${REPO}/releases`),
      date: data.published_at ? String(data.published_at) : undefined,
      asset: asset ? { name: asset.name, size: Number(asset.size) || 0 } : undefined,
      error: undefined,
    });
  } catch (error) {
    // A failed background check stays quiet; one the user asked for says why.
    const message = error instanceof Error ? error.message : String(error);
    return quiet ? send() : set({ status: 'error', error: `Could not check for updates: ${message}` });
  }
}

/** Downloads the installer with progress, then checks its SHA-256 digest. */
async function download() {
  if (!release || downloading || state.status === 'downloaded') return send();
  const asset = release;
  const dir = path.join(app.getPath('temp'), 'digidraw-update');
  const file = path.join(dir, asset.name);
  const partial = `${file}.part`;
  set({ status: 'downloading', percent: 0, transferred: 0, total: Number(asset.size) || 0, error: undefined });
  downloading = (async () => {
    try {
      await fs.promises.mkdir(dir, { recursive: true });
      const res = await net.fetch(asset.browser_download_url, { headers: { 'User-Agent': `DigiDraw/${state.current}` }, cache: 'no-store' });
      if (!res.ok || !res.body) throw new Error(`The download failed (${res.status}).`);
      const total = Number(res.headers.get('content-length')) || Number(asset.size) || 0;
      const hash = crypto.createHash('sha256');
      const out = fs.createWriteStream(partial);
      const reader = res.body.getReader();
      let transferred = 0;
      let shownAt = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          hash.update(value);
          if (!out.write(value)) await new Promise(r => out.once('drain', r));
          transferred += value.length;
          // At most ten updates a second.
          if (Date.now() - shownAt > 100) {
            shownAt = Date.now();
            set({ transferred, total, percent: total ? Math.min(99, Math.round((transferred / total) * 100)) : 0 });
          }
        }
      } finally {
        await new Promise(r => out.end(r));
      }
      if (asset.size && transferred !== Number(asset.size)) throw new Error('The download was incomplete. Please try again.');
      const digest = typeof asset.digest === 'string' ? asset.digest : '';
      if (digest.startsWith('sha256:') && digest.slice(7).toLowerCase() !== hash.digest('hex')) {
        throw new Error('The downloaded file does not match the release. It was deleted; please try again.');
      }
      await fs.promises.rm(file, { force: true });
      await fs.promises.rename(partial, file);
      set({ status: 'downloaded', percent: 100, transferred, total: total || transferred, file });
    } catch (error) {
      fs.promises.rm(partial, { force: true }).catch(() => {});
      set({ status: 'error', error: error instanceof Error ? error.message : String(error), percent: undefined });
    } finally {
      downloading = null;
    }
  })();
  return send();
}

/** Installs the downloaded update and quits (Windows and Linux start the new version). */
async function install() {
  const file = state.file;
  if (state.status !== 'downloaded' || !file || !fs.existsSync(file)) {
    return set({ status: 'error', error: 'The update file is missing. Please download it again.' });
  }
  set({ status: 'installing' });
  try {
    if (process.platform === 'win32') {
      // electron-builder's NSIS flags: an update over the installed copy, silent, then start it.
      spawn(file, ['--updated', '/S', '--force-run'], { detached: true, stdio: 'ignore' }).unref();
      setTimeout(() => app.quit(), 300);
    } else if (process.platform === 'darwin') {
      const err = await shell.openPath(file);
      if (err) throw new Error(err);
      // Quit so the copy in Applications can be replaced.
      setTimeout(() => app.quit(), 1500);
    } else {
      const target = process.env.APPIMAGE;
      if (!target) throw new Error('Only the AppImage can update itself.');
      const next = `${target}.new`;
      await fs.promises.copyFile(file, next);
      await fs.promises.chmod(next, 0o755);
      await fs.promises.rename(next, target);
      app.relaunch({ execPath: target });
      app.quit();
    }
  } catch (error) {
    set({ status: 'error', error: `The update could not be installed: ${error instanceof Error ? error.message : String(error)}` });
  }
  return send();
}

/** Called once the app is ready. In development (a window on `npm run dev`) only with a test feed. */
function startUpdater({ enabled }) {
  const fromPage = fn => async (event, ...args) => {
    // Only the app's own windows may drive the updater.
    if (!BrowserWindow.fromWebContents(event.sender)) return send();
    return fn(...args);
  };
  ipcMain.handle('digidraw:update-state', fromPage(async () => send()));
  ipcMain.handle('digidraw:update-check', fromPage(async () => (enabled || TEST_FEED ? check() : set({ status: 'none' }))));
  ipcMain.handle('digidraw:update-download', fromPage(download));
  ipcMain.handle('digidraw:update-install', fromPage(install));
  ipcMain.handle('digidraw:update-open-page', fromPage(async () => {
    if (state.url && /^https:\/\/github\.com\//.test(state.url)) await shell.openExternal(state.url);
    return send();
  }));
  if (!enabled && !TEST_FEED) return;
  setTimeout(() => check({ quiet: true }), FIRST_CHECK_MS);
  timer = setInterval(() => check({ quiet: true }), CHECK_EVERY_MS);
  timer.unref?.();
}

module.exports = { startUpdater, compareVersions };
