/**
 * The only bridge between the page and Electron: the page draws its own title
 * bar (Windows and Mac), tells the app which colours Windows' window buttons
 * need, and when a presentation starts or ends (the window goes full screen).
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('skairoDesktop', {
  platform: process.platform,
  setTitleBarTheme: dark => ipcRenderer.send('skairo:titlebar-theme', !!dark),
  setPresenting: on => ipcRenderer.send('skairo:presenting', !!on),
});
