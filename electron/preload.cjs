/**
 * The only bridge between the page and Electron: the page draws its own title
 * bar (Windows and Mac), tells the app which colours Windows' window buttons
 * need, when a presentation starts or ends (the window goes full screen), and
 * asks it to save a document as a PDF.
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('skairoDesktop', {
  platform: process.platform,
  setTitleBarTheme: dark => ipcRenderer.send('skairo:titlebar-theme', !!dark),
  setPresenting: on => ipcRenderer.send('skairo:presenting', !!on),
  // A document's print page saved as a real PDF (Electron's print engine), after a save dialog.
  savePdf: (html, name) => ipcRenderer.invoke('skairo:save-pdf', String(html), String(name)),
});
