/**
 * The only bridge between the page and Electron: on Windows the page draws its
 * own title bar (Windows and Mac) and tells the app which colours Windows' window
 * buttons need.
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('skairoDesktop', {
  platform: process.platform,
  setTitleBarTheme: dark => ipcRenderer.send('skairo:titlebar-theme', !!dark),
});
