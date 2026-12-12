/**
 * The only bridge between the page and Electron: the page draws its own title
 * bar (Windows and Mac), tells the app which colours Windows' window buttons
 * need, when a presentation starts or ends (the window goes full screen), and
 * asks it to save a document as a PDF, drives updates (electron/updater.cjs),
 * and runs Claude's tool calls (electron/mcp/server.cjs → lib/mcp/bridge.ts).
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('digidrawDesktop', {
  platform: process.platform,
  setTitleBarTheme: dark => ipcRenderer.send('digidraw:titlebar-theme', !!dark),
  setPresenting: on => ipcRenderer.send('digidraw:presenting', !!on),
  // A document's print page saved as a real PDF (Electron's print engine), after a save dialog.
  savePdf: (html, name) => ipcRenderer.invoke('digidraw:save-pdf', String(html), String(name)),
  // Updates from GitHub Releases: each call resolves to the new state, and onState follows it.
  updates: {
    getState: () => ipcRenderer.invoke('digidraw:update-state'),
    check: () => ipcRenderer.invoke('digidraw:update-check'),
    download: () => ipcRenderer.invoke('digidraw:update-download'),
    install: () => ipcRenderer.invoke('digidraw:update-install'),
    openReleasePage: () => ipcRenderer.invoke('digidraw:update-open-page'),
    onState: callback => {
      const listener = (_event, state) => callback(state);
      ipcRenderer.on('digidraw:update-state', listener);
      return () => ipcRenderer.removeListener('digidraw:update-state', listener);
    },
  },
  // Claude (MCP): the app forwards each tool call here; the page answers with its result.
  mcp: {
    onCall: handler => {
      const listener = (_event, call) => handler(call);
      ipcRenderer.on('digidraw:mcp-call', listener);
      ipcRenderer.send('digidraw:mcp-ready');
      return () => ipcRenderer.removeListener('digidraw:mcp-call', listener);
    },
    reply: (callId, result) => ipcRenderer.send('digidraw:mcp-result', { callId, ...result }),
    getState: () => ipcRenderer.invoke('digidraw:mcp-state'),
    setEnabled: on => ipcRenderer.invoke('digidraw:mcp-set-enabled', !!on),
    newToken: () => ipcRenderer.invoke('digidraw:mcp-new-token'),
    connectClaudeDesktop: () => ipcRenderer.invoke('digidraw:mcp-connect-desktop'),
    copyCommand: which => ipcRenderer.invoke('digidraw:mcp-copy', which === 'http' ? 'http' : 'stdio'),
  },
});
