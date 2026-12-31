const path = require('path');
const { app, BrowserWindow, ipcMain } = require('electron');
const { OxusDesktopBridge } = require('./oxus-bridge.cjs');

let mainWindow = null;
let bridge = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 840,
    minWidth: 1080,
    minHeight: 680,
    backgroundColor: '#0D0F12',
    autoHideMenuBar: true,
    title: 'OXUS DECK',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  bridge = new OxusDesktopBridge(app.getPath('userData'));
  bridge.start();

  ipcMain.handle('oxus:sync-workspace', (_ev, workspace) => {
    return bridge.syncWorkspace(workspace);
  });

  ipcMain.handle('oxus:trigger-button', (_ev, button) => {
    bridge.executeAction(button);
    return { ok: true };
  });

  ipcMain.handle('oxus:get-host-info', () => {
    return {
      ip: bridge.getLocalIp(),
      port: bridge.getPort(),
    };
  });

  ipcMain.handle('oxus:connect-usb', () => {
    return bridge.connectUsbDevice();
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (bridge) bridge.stop();
  if (process.platform !== 'darwin') app.quit();
});
