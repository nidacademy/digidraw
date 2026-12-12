/**
 * DigiDraw's MCP server inside the desktop app (see docs/mcp.md).
 *
 * Claude talks MCP over HTTP to http://127.0.0.1:38918/mcp, either directly
 * (Claude Code with the token header) or through the stdio bridge
 * (electron/mcp/bridge.cjs, which Claude Desktop and Claude Code start). Each
 * tool call is handed to the page over IPC: the boards, documents and the
 * drawing engine live there (lib/mcp/tools.ts). The window is opened if
 * needed and the user sees every change.
 *
 * Off until the user turns it on in Settings → Claude (MCP). Refused: requests
 * from web pages (an Origin header), from another host name (DNS rebinding),
 * and without the token. The switch and the token live in <userData>/mcp.json,
 * which the bridge also reads.
 */
const { app, ipcMain, clipboard } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

/**
 * The protocol file ships once, in Resources/mcp/ next to the bridge
 * (extraResources in package.json); electron-builder then leaves it out of
 * app.asar, so the packaged app loads it from there.
 */
function loadProtocol() {
  const packaged = path.join(process.resourcesPath || '', 'mcp', 'protocol.cjs');
  return app.isPackaged && fs.existsSync(packaged) ? require(packaged) : require('./protocol.cjs');
}
const { PORT, HOST, handleMessage, failure } = loadProtocol();

const MAX_BODY = 32 * 1024 * 1024; // documents may carry pictures as data URLs
const CALL_TIMEOUT_MS = 180_000;
const PAGE_TIMEOUT_MS = 45_000;
const ALLOWED_HOSTS = new Set([`${HOST}:${PORT}`, `localhost:${PORT}`]);

/* -------------------------------- settings -------------------------------- */

const settingsPath = () => path.join(app.getPath('userData'), 'mcp.json');
const newToken = () => crypto.randomBytes(24).toString('base64url');

function readSettings() {
  try {
    const raw = JSON.parse(fs.readFileSync(settingsPath(), 'utf8'));
    if (typeof raw.token === 'string' && raw.token.length >= 24) return { enabled: raw.enabled === true, token: raw.token };
  } catch {
    /* first use */
  }
  const fresh = { enabled: false, token: newToken() };
  writeSettings(fresh);
  return fresh;
}

function writeSettings(s) {
  fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
  // Only the user can read it: it holds the token.
  fs.writeFileSync(settingsPath(), JSON.stringify({ enabled: s.enabled, token: s.token, port: PORT }, null, 2), { mode: 0o600 });
}

/* ------------------------- how Claude starts the bridge ------------------------- */

function bridgePath() {
  const packaged = path.join(process.resourcesPath, 'mcp', 'bridge.cjs');
  return app.isPackaged && fs.existsSync(packaged) ? packaged : path.join(__dirname, 'bridge.cjs');
}

/** The MCP server entry Claude Desktop and Claude Code run: this app's executable as Node, on the bridge. */
function bridgeCommand() {
  return {
    command: process.execPath,
    args: [bridgePath()],
    env: { ELECTRON_RUN_AS_NODE: '1', ...(app.isPackaged ? {} : { DIGIDRAW_MCP_NO_LAUNCH: '1' }) },
  };
}

const quote = s => (/[\s"'$`\\&|;()<>]/.test(s) ? `"${s.replace(/(["\\$`])/g, '\\$1')}"` : s);

function claudeCodeCommand() {
  const c = bridgeCommand();
  const env = Object.entries(c.env).map(([k, v]) => `-e ${k}=${v}`).join(' ');
  return `claude mcp add --scope user digidraw ${env} -- ${[c.command, ...c.args].map(quote).join(' ')}`;
}

function claudeDesktopConfigPath() {
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
  if (process.platform === 'win32') return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Claude', 'claude_desktop_config.json');
  return path.join(os.homedir(), '.config', 'Claude', 'claude_desktop_config.json');
}

/** Adds (or updates) DigiDraw in Claude Desktop's config, keeping everything else. A copy of the old file is kept. */
function connectClaudeDesktop() {
  const file = claudeDesktopConfigPath();
  let config = {};
  if (fs.existsSync(file)) {
    const text = fs.readFileSync(file, 'utf8');
    try {
      config = text.trim() ? JSON.parse(text) : {};
    } catch {
      throw new Error(`Claude Desktop's settings file is not valid JSON, so it was left alone: ${file}`);
    }
    if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error(`Unexpected content in ${file}; it was left alone.`);
    fs.copyFileSync(file, `${file}.digidraw-backup`);
  } else {
    fs.mkdirSync(path.dirname(file), { recursive: true });
  }
  const servers = config.mcpServers && typeof config.mcpServers === 'object' ? config.mcpServers : {};
  config.mcpServers = { ...servers, digidraw: bridgeCommand() };
  fs.writeFileSync(file, JSON.stringify(config, null, 2));
  return { path: file };
}

function claudeDesktopConnected() {
  try {
    const config = JSON.parse(fs.readFileSync(claudeDesktopConfigPath(), 'utf8'));
    const entry = config?.mcpServers?.digidraw;
    return !!entry && entry.command === process.execPath && entry.args?.[0] === bridgePath();
  } catch {
    return false;
  }
}

/* ------------------------------ the server ------------------------------ */

/**
 * @param {{ openWindow: () => Electron.BrowserWindow, getWindow: () => Electron.BrowserWindow | null }} hooks
 *   The main window, opened when a tool call comes and there is none. A call
 *   waits until the page says its handler is ready ('digidraw:mcp-ready').
 */
function createMcpServer({ openWindow, getWindow }) {
  let settings = readSettings();
  let listening = false;
  let listenError = '';
  /** webContents id of the page whose handler is ready. */
  let readyPage = null;
  const readyWaiters = new Set();
  const pending = new Map();
  let nextCall = 1;

  const state = () => ({
    enabled: settings.enabled,
    token: settings.token,
    url: `http://${HOST}:${PORT}/mcp`,
    listening,
    error: listenError,
    claudeDesktopConnected: claudeDesktopConnected(),
    claudeDesktopConfig: claudeDesktopConfigPath(),
    claudeCodeCommand: claudeCodeCommand(),
    claudeCodeHttpCommand: `claude mcp add --scope user --transport http digidraw http://${HOST}:${PORT}/mcp --header "Authorization: Bearer ${settings.token}"`,
  });

  async function ensurePage() {
    let win = getWindow();
    if (!win) win = openWindow();
    if (win.isMinimized()) win.restore();
    if (readyPage === win.webContents.id) return win.webContents;
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        readyWaiters.delete(check);
        reject(new Error('DigiDraw did not finish loading. Check its window, then try again.'));
      }, PAGE_TIMEOUT_MS);
      const check = () => {
        const w = getWindow();
        if (w && readyPage === w.webContents.id) {
          clearTimeout(timer);
          readyWaiters.delete(check);
          resolve();
        }
      };
      readyWaiters.add(check);
    });
    return getWindow().webContents;
  }

  async function callTool(name, args) {
    if (!settings.enabled) throw new Error('Claude access is turned off in DigiDraw. Turn it on in DigiDraw → Settings → Claude (MCP).');
    const page = await ensurePage();
    const callId = nextCall++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(callId);
        reject(new Error(`DigiDraw did not answer ${name} in time.`));
      }, CALL_TIMEOUT_MS);
      pending.set(callId, { resolve, reject, timer, page: page.id });
      page.send('digidraw:mcp-call', { callId, name, args });
    });
  }

  /* IPC from the page */
  ipcMain.on('digidraw:mcp-ready', event => {
    const win = getWindow();
    if (!win || event.sender !== win.webContents) return;
    readyPage = event.sender.id;
    for (const check of [...readyWaiters]) check();
  });
  ipcMain.on('digidraw:mcp-result', (event, { callId, ok, answer, error }) => {
    const call = pending.get(callId);
    if (!call || call.page !== event.sender.id) return;
    pending.delete(callId);
    clearTimeout(call.timer);
    if (ok) call.resolve(answer);
    else call.reject(new Error(typeof error === 'string' && error ? error : 'The tool failed.'));
  });
  const fromMainWindow = event => {
    const win = getWindow();
    return !!win && event.sender === win.webContents;
  };
  ipcMain.handle('digidraw:mcp-state', event => (fromMainWindow(event) ? state() : null));
  ipcMain.handle('digidraw:mcp-set-enabled', (event, on) => {
    if (!fromMainWindow(event)) return null;
    settings = { ...settings, enabled: !!on };
    writeSettings(settings);
    return state();
  });
  ipcMain.handle('digidraw:mcp-new-token', event => {
    if (!fromMainWindow(event)) return null;
    settings = { ...settings, token: newToken() };
    writeSettings(settings);
    return state();
  });
  ipcMain.handle('digidraw:mcp-connect-desktop', event => {
    if (!fromMainWindow(event)) return null;
    try {
      const { path: file } = connectClaudeDesktop();
      return { ok: true, path: file, state: state() };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error), state: state() };
    }
  });
  ipcMain.handle('digidraw:mcp-copy', (event, which) => {
    if (!fromMainWindow(event)) return false;
    const s = state();
    clipboard.writeText(which === 'http' ? s.claudeCodeHttpCommand : s.claudeCodeCommand);
    return true;
  });

  /** A reloaded or closed page drops its calls. */
  function pageGone(id) {
    if (readyPage === id) readyPage = null;
    for (const [callId, call] of pending) {
      if (call.page !== id) continue;
      pending.delete(callId);
      clearTimeout(call.timer);
      call.reject(new Error('The DigiDraw window was closed or reloaded during the call. Try again.'));
    }
  }

  /* HTTP */
  const send = (res, status, body, headers = {}) => {
    res.writeHead(status, { 'Cache-Control': 'no-store', ...headers });
    res.end(body);
  };
  const sendJson = (res, status, value) => send(res, status, JSON.stringify(value), { 'Content-Type': 'application/json' });

  const tokenOk = header => {
    // String checks, not a regex: `\s+(.+)` backtracks on long runs of spaces.
    const value = String(header || '');
    if (value.slice(0, 7).toLowerCase() !== 'bearer ') return false;
    const a = Buffer.from(value.slice(7).trim());
    if (!a.length) return false;
    const b = Buffer.from(settings.token);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };

  const server = http.createServer((req, res) => {
    // Web pages may not use it: browsers always send Origin on cross-site requests.
    if (req.headers.origin) return send(res, 403, 'Forbidden');
    if (!ALLOWED_HOSTS.has(String(req.headers.host || '').toLowerCase())) return send(res, 403, 'Forbidden');
    const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);
    if (url.pathname !== '/mcp') return send(res, 404, 'Not found');
    if (req.method === 'GET' || req.method === 'DELETE') return send(res, 405, 'Method not allowed', { Allow: 'POST' });
    if (req.method !== 'POST') return send(res, 405, 'Method not allowed', { Allow: 'POST' });
    if (!tokenOk(req.headers.authorization)) return sendJson(res, 401, failure(null, -32001, 'Missing or wrong DigiDraw token. Copy it again from DigiDraw → Settings → Claude (MCP).'));

    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY) {
        sendJson(res, 413, failure(null, -32600, 'Request too large'));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on('end', async () => {
      if (res.writableEnded) return;
      let message;
      try {
        message = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        return sendJson(res, 400, failure(null, -32700, 'Parse error'));
      }
      if (Array.isArray(message)) return sendJson(res, 400, failure(null, -32600, 'Batches are not supported'));
      const answer = await handleMessage(message, { callTool });
      if (!answer) return send(res, 202, '');
      sendJson(res, 200, answer);
    });
  });

  function start() {
    server.on('error', error => {
      listening = false;
      listenError =
        error && error.code === 'EADDRINUSE'
          ? `Port ${PORT} is used by another program, so Claude cannot reach DigiDraw.`
          : `Claude access could not start: ${error.message}`;
      console.error('[mcp]', listenError);
    });
    server.listen(PORT, HOST, () => {
      listening = true;
      listenError = '';
    });
  }

  function stop() {
    server.close();
  }

  return { start, stop, pageGone };
}

module.exports = { createMcpServer };
