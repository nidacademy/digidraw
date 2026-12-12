/**
 * DigiDraw AI Whiteboard as a desktop app (Electron), on macOS, Windows and Linux.
 *
 * The app is the Next.js production build (standalone output) running as a
 * local server inside the app, so the AI routes work like on the web. The
 * window loads it from a FIXED address: boards, images and the library live in
 * localStorage / IndexedDB, which belong to that address. Changing PORT makes
 * the app start empty (move boards with Settings → Export / Restore backup).
 *
 * Development: `npm run dev`, then `npm run desktop:dev` opens a window on
 * http://localhost:3000 instead of starting the bundled server.
 */
const { app, BrowserWindow, dialog, ipcMain, shell, utilityProcess, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const { startUpdater } = require('./updater.cjs');
const { createMcpServer } = require('./mcp/server.cjs');

const PORT = 38917;
const HOST = '127.0.0.1';
const DEV_URL = process.env.DIGIDRAW_URL;
const APP_URL = DEV_URL || `http://${HOST}:${PORT}`;
const APP_ORIGIN = new URL(APP_URL).origin;
/** Excalidraw's library catalog, opened inside the app so "Add to Excalidraw" comes back here. */
const CATALOG_HOST = 'libraries.excalidraw.com';
const isMac = process.platform === 'darwin';
const isWindows = process.platform === 'win32';

/**
 * Windows: no system title bar or menu. The page draws a 32 px strip
 * (components/DesktopTitleBar.tsx) and Windows draws its window buttons over it
 * in these colours, the sidebar's surface in each theme.
 */
const TITLE_BAR_HEIGHT = 32;
const titleBarColours = dark =>
  dark ? { color: '#16171e', symbolColor: '#d4d4d8' } : { color: '#fbfbfd', symbolColor: '#16171d' };

app.setName('DigiDraw');
// Windows groups the taskbar button and shortcuts by this id (the appId in package.json,
// kept from the product's earlier name so Windows treats DigiDraw as the same app).
if (process.platform === 'win32') app.setAppUserModelId('app.skairo.desktop');
// Boards, images and keys live in the app's data folder (userData): a new install starts empty.
useDataFolder();

/**
 * The data folder is named after the app. Up to 0.8 the app was called Skairo,
 * so its folder (`<appData>/Skairo`) is copied to `<appData>/DigiDraw` once, on
 * the first launch, before Chromium opens it. The old folder is left as it was.
 */
function useDataFolder() {
  const appData = app.getPath('appData');
  const current = path.join(appData, 'DigiDraw');
  const previous = path.join(appData, 'Skairo');
  try {
    if (!fs.existsSync(current) && fs.existsSync(previous)) {
      fs.cpSync(previous, current, {
        recursive: true,
        verbatimSymlinks: true,
        // Chromium's single-instance lock files belong to the old process.
        filter: src => !path.basename(src).startsWith('Singleton'),
      });
    }
  } catch (error) {
    console.error('Could not copy the data of the earlier version', error);
  }
  app.setPath('userData', current);
}

let mainWindow = null;
let server = null;
/** Claude's access to the app (electron/mcp/server.cjs): started once the app is ready. */
let mcp = null;

/* ------------------------------ local server ------------------------------ */

function serverDir() {
  // Packaged: copied next to the app's resources. Unpacked (testing the build): the build output.
  const packaged = path.join(process.resourcesPath, 'app-server');
  return fs.existsSync(packaged) ? packaged : path.join(__dirname, '..', 'desktop-next', 'standalone');
}

function startServer() {
  const dir = serverDir();
  const entry = path.join(dir, 'server.js');
  if (!fs.existsSync(entry)) throw new Error(`The app server is missing (${entry}). Run "npm run desktop:build".`);
  server = utilityProcess.fork(entry, [], {
    cwd: dir,
    env: { ...process.env, NODE_ENV: 'production', PORT: String(PORT), HOSTNAME: HOST },
    stdio: 'pipe',
    serviceName: 'DigiDraw server',
  });
  server.stdout?.on('data', d => process.stdout.write(`[server] ${d}`));
  server.stderr?.on('data', d => process.stderr.write(`[server] ${d}`));
  server.on('exit', code => {
    server = null;
    if (code && !app.isQuitting) dialog.showErrorBox('DigiDraw', `The app server stopped (code ${code}). Please restart the app.`);
  });
}

/** Resolve once the server answers, or reject after `timeoutMs`. */
function waitForServer(url, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, res => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() > deadline) reject(new Error(`Nothing answered at ${url}.`));
        else setTimeout(attempt, 250);
      });
      req.setTimeout(2000, () => req.destroy());
    };
    attempt();
  });
}

/** Is something else (not our server) already using the port? */
function portInUse() {
  return new Promise(resolve => {
    const probe = require('node:net').createServer();
    probe.once('error', () => resolve(true));
    probe.once('listening', () => probe.close(() => resolve(false)));
    probe.listen(PORT, HOST);
  });
}

/* --------------------------------- window -------------------------------- */

const isAppUrl = url => {
  try {
    return new URL(url).origin === APP_ORIGIN;
  } catch {
    return false;
  }
};
const isCatalogUrl = url => {
  try {
    return new URL(url).hostname === CATALOG_HOST;
  } catch {
    return false;
  }
};

/**
 * The catalog sends "Add to Excalidraw" back to the app as `<app>#addLibrary=…`.
 * Hand that hash to the main window (lib/libraryPacks.ts listens for it) instead
 * of loading the app a second time.
 */
function deliverLibraryHash(url) {
  const hash = new URL(url).hash;
  if (!hash || !mainWindow) return;
  mainWindow.webContents.executeJavaScript(`location.hash = ${JSON.stringify(hash)}`).catch(() => {});
  mainWindow.focus();
}

function watchCatalogWindow(win) {
  const intercept = (event, url) => {
    if (!isAppUrl(url)) return;
    event.preventDefault();
    deliverLibraryHash(url);
    win.close();
  };
  win.webContents.on('will-navigate', intercept);
  win.webContents.on('will-redirect', intercept);
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAppUrl(url)) {
      deliverLibraryHash(url);
      win.close();
    } else {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: 'DigiDraw',
    backgroundColor: '#f3f4f7', // cream: the light theme is the default
    show: false,
    // No system title bar: the page draws its own strip (components/DesktopTitleBar.tsx).
    // Windows draws its window buttons over the right end, the Mac its traffic lights
    // at the left, centred in the strip.
    ...(isWindows
      ? { titleBarStyle: 'hidden', titleBarOverlay: { ...titleBarColours(false), height: TITLE_BAR_HEIGHT } }
      : isMac
        ? { titleBarStyle: 'hidden', trafficLightPosition: { x: 12, y: (TITLE_BAR_HEIGHT - 14) / 2 } }
        : // Linux: the desktop's own title bar; the menu bar shows when Alt is pressed.
          { autoHideMenuBar: true }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  mainWindow.once('ready-to-show', () => mainWindow.show());

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    // The library catalog opens in an app window so its "Add" button can reach the app.
    if (isCatalogUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: { width: 1200, height: 850, parent: mainWindow, title: 'Community libraries' },
      };
    }
    // The catalog may open the app again with the library in the hash.
    if (isAppUrl(url)) {
      deliverLibraryHash(url);
      return { action: 'deny' };
    }
    // Everything else (Get a key, docs…) goes to the default browser.
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('did-create-window', watchCatalogWindow);

  // Keep the main window on the app; outside links open in the browser.
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (isAppUrl(url)) return;
    event.preventDefault();
    if (/^https?:/i.test(url)) shell.openExternal(url);
  });

  // Claude's calls wait for the page's handler again after a reload or close.
  const contentsId = mainWindow.webContents.id;
  mainWindow.webContents.on('did-start-navigation', details => {
    if (details.isMainFrame && !details.isSameDocument) mcp?.pageGone(contentsId);
  });
  mainWindow.on('closed', () => {
    mcp?.pageGone(contentsId);
    mainWindow = null;
  });
  mainWindow.loadURL(APP_URL);
  return mainWindow;
}

/* ---------------------------------- menu --------------------------------- */

function buildMenu() {
  // Windows: no menu bar. Copy, paste and undo still work in the page; the
  // window buttons are Windows' own (see TITLE_BAR_HEIGHT).
  if (isWindows) {
    Menu.setApplicationMenu(null);
    return;
  }
  // The app menu (About, Hide, Quit…) exists only on the Mac; Windows has Exit under File.
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// The page reports its theme so the window buttons match the title bar.
ipcMain.on('digidraw:titlebar-theme', (event, dark) => {
  if (!isWindows || !mainWindow || event.sender !== mainWindow.webContents) return;
  mainWindow.setTitleBarOverlay({ ...titleBarColours(!!dark), height: TITLE_BAR_HEIGHT });
});

// Presenting fills the screen with no window chrome: full screen, and on the Mac no
// traffic lights either. Leaving restores the window as it was.
let fullScreenBeforePresenting = null;
ipcMain.on('digidraw:presenting', (event, on) => {
  if (!mainWindow || event.sender !== mainWindow.webContents) return;
  if (on) {
    if (fullScreenBeforePresenting === null) fullScreenBeforePresenting = mainWindow.isFullScreen();
    if (isMac) mainWindow.setWindowButtonVisibility(false);
    if (!mainWindow.isFullScreen()) mainWindow.setFullScreen(true);
  } else {
    if (fullScreenBeforePresenting === null) return;
    if (isMac) mainWindow.setWindowButtonVisibility(true);
    if (!fullScreenBeforePresenting && mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
    fullScreenBeforePresenting = null;
  }
});

// Documents → PDF: ask where to save, then print the document's own print page
// (A4, 1-inch margins from its CSS) in a hidden window with scripts off.
ipcMain.handle('digidraw:save-pdf', async (event, html, name) => {
  if (!mainWindow || event.sender !== mainWindow.webContents) return { saved: false };
  if (typeof html !== 'string' || !html || html.length > 300 * 1024 * 1024) return { saved: false, error: 'Nothing to save.' };
  const safe = String(name || 'document').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 80) || 'document';
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    defaultPath: path.join(app.getPath('downloads'), `${safe}.pdf`),
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (canceled || !filePath) return { saved: false, canceled: true };
  const tmp = path.join(app.getPath('temp'), `digidraw-export-${Date.now()}.html`);
  const win = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true } });
  try {
    await fs.promises.writeFile(tmp, html, 'utf8');
    await win.loadFile(tmp);
    const pdf = await win.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true });
    await fs.promises.writeFile(filePath, pdf);
    return { saved: true, path: filePath };
  } catch (error) {
    return { saved: false, error: error instanceof Error ? error.message : 'The PDF could not be saved.' };
  } finally {
    win.destroy();
    fs.promises.unlink(tmp).catch(() => {});
  }
});

/* -------------------------------- lifecycle ------------------------------- */

// One copy only: a second one would fight over the port and the data.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    buildMenu();
    try {
      if (!DEV_URL) {
        if (await portInUse()) {
          throw new Error(`Port ${PORT} is already used by another program. Close it and open DigiDraw again.`);
        }
        startServer();
      }
      await waitForServer(APP_URL);
      createWindow();
      mcp = createMcpServer({ openWindow: createWindow, getWindow: () => mainWindow });
      mcp.start();
      // Updates from GitHub Releases: only in the installed app, not on `npm run dev`.
      startUpdater({ enabled: app.isPackaged && !DEV_URL });
    } catch (error) {
      dialog.showErrorBox('DigiDraw could not start', error instanceof Error ? error.message : String(error));
      app.quit();
    }
  });

  // Mac apps stay open without windows; clicking the Dock icon reopens one.
  // Elsewhere, closing the last window quits (and stops the server).
  app.on('window-all-closed', () => {
    if (!isMac) app.quit();
  });
  app.on('activate', () => {
    if (!mainWindow && app.isReady() && (DEV_URL || server)) createWindow();
  });

  app.on('before-quit', () => {
    app.isQuitting = true;
    server?.kill();
    mcp?.stop();
  });
}
