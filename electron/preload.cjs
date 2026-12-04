/**
 * The only bridge between the page and Electron: the page draws its own title
 * bar (Windows and Mac), tells the app which colours Windows' window buttons
 * need, when a presentation starts or ends (the window goes full screen), and
 * asks it to save a document as a PDF, and drives updates (electron/updater.cjs).
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('skairoDesktop', {
  platform: process.platform,
  setTitleBarTheme: dark => ipcRenderer.send('skairo:titlebar-theme', !!dark),
  setPresenting: on => ipcRenderer.send('skairo:presenting', !!on),
  // A document's print page saved as a real PDF (Electron's print engine), after a save dialog.
  savePdf: (html, name) => ipcRenderer.invoke('skairo:save-pdf', String(html), String(name)),
  // Updates from GitHub Releases: each call resolves to the new state, and onState follows it.
  updates: {
    getState: () => ipcRenderer.invoke('skairo:update-state'),
    check: () => ipcRenderer.invoke('skairo:update-check'),
    download: () => ipcRenderer.invoke('skairo:update-download'),
    install: () => ipcRenderer.invoke('skairo:update-install'),
    openReleasePage: () => ipcRenderer.invoke('skairo:update-open-page'),
    onState: callback => {
      const listener = (_event, state) => callback(state);
      ipcRenderer.on('skairo:update-state', listener);
      return () => ipcRenderer.removeListener('skairo:update-state', listener);
    },
  },
});
