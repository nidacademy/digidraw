/**
 * The stdio side of DigiDraw's MCP server, for Claude Desktop and Claude Code.
 *
 * They start it as DigiDraw's own executable in Node mode
 * (ELECTRON_RUN_AS_NODE=1 <DigiDraw> <Resources>/mcp/bridge.cjs), so nothing
 * has to be installed. It answers initialize and tools/list itself, so starting
 * Claude does not open DigiDraw; a tool call is sent to the app's HTTP endpoint
 * (electron/mcp/server.cjs) with the token from <userData>/mcp.json, and opens
 * DigiDraw first when it is not running. Messages are newline-delimited JSON-RPC.
 */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { PORT, HOST, handleMessage, failure } = require('./protocol.cjs');

const LAUNCH_WAIT_MS = 60_000;
const CALL_TIMEOUT_MS = 200_000;

function userDataDir() {
  if (process.env.DIGIDRAW_USER_DATA) return process.env.DIGIDRAW_USER_DATA;
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'DigiDraw');
  if (process.platform === 'win32') return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'DigiDraw');
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'DigiDraw');
}

/** Read on every call, so a new token in Settings works without restarting Claude. */
function readToken() {
  try {
    return JSON.parse(fs.readFileSync(path.join(userDataDir(), 'mcp.json'), 'utf8')).token || '';
  } catch {
    return '';
  }
}

const log = (...args) => process.stderr.write(`[digidraw-mcp] ${args.join(' ')}\n`);
const write = message => process.stdout.write(`${JSON.stringify(message)}\n`);

function post(message) {
  const body = Buffer.from(JSON.stringify(message));
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: HOST,
        port: PORT,
        path: '/mcp',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          'Content-Length': body.length,
          Authorization: `Bearer ${readToken()}`,
        },
        timeout: CALL_TIMEOUT_MS,
      },
      res => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          try {
            resolve(JSON.parse(text));
          } catch {
            reject(new Error(`DigiDraw answered ${res.statusCode}: ${text.slice(0, 200)}`));
          }
        });
      },
    );
    req.on('timeout', () => req.destroy(new Error('DigiDraw did not answer in time.')));
    req.on('error', reject);
    req.end(body);
  });
}

let launched = null;
/** Opens DigiDraw (once) as a normal app, without Node mode. */
function launchApp() {
  if (launched) return launched;
  launched = (async () => {
    if (process.env.DIGIDRAW_MCP_NO_LAUNCH) throw new Error('DigiDraw is not running. Open it, then try again.');
    log('DigiDraw is not running: opening it.');
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;
    if (process.platform === 'darwin') {
      // The .app bundle: `open` starts it like a click in the Finder.
      const bundle = process.execPath.replace(/\/Contents\/MacOS\/[^/]+$/, '');
      spawn('open', [bundle], { detached: true, stdio: 'ignore', env }).unref();
    } else {
      spawn(process.execPath, [], { detached: true, stdio: 'ignore', env }).unref();
    }
  })();
  return launched;
}

const notRunning = error => error && (error.code === 'ECONNREFUSED' || error.code === 'ECONNRESET');

async function forward(message) {
  try {
    return await post(message);
  } catch (error) {
    if (!notRunning(error)) throw error;
  }
  await launchApp();
  const deadline = Date.now() + LAUNCH_WAIT_MS;
  for (;;) {
    await new Promise(r => setTimeout(r, 700));
    try {
      return await post(message);
    } catch (error) {
      if (!notRunning(error) || Date.now() > deadline) {
        throw notRunning(error) ? new Error('DigiDraw did not start in time. Open it, then try again.') : error;
      }
    }
  }
}

async function onMessage(message) {
  // Tool calls run in the app; the rest is answered here.
  if (message && message.method === 'tools/call' && message.id !== undefined && message.id !== null) {
    try {
      const answer = await forward(message);
      // An HTTP-level refusal (no or wrong token) comes back as an error object: show it as a tool error.
      if (answer && answer.error && answer.id === null) {
        return write({ jsonrpc: '2.0', id: message.id, result: { content: [{ type: 'text', text: answer.error.message }], isError: true } });
      }
      return write({ ...answer, id: message.id });
    } catch (error) {
      return write({ jsonrpc: '2.0', id: message.id, result: { content: [{ type: 'text', text: error.message }], isError: true } });
    }
  }
  const answer = await handleMessage(message, {
    callTool: () => {
      throw new Error('unreachable');
    },
  });
  if (answer) write(answer);
}

const rl = readline.createInterface({ input: process.stdin });
rl.on('line', line => {
  if (!line.trim()) return;
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    return write(failure(null, -32700, 'Parse error'));
  }
  onMessage(message).catch(error => log('error', error && error.stack ? error.stack : String(error)));
});
rl.on('close', () => process.exit(0));
