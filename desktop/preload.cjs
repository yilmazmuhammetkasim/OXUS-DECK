const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('oxusDesktop', {
  syncWorkspace: (workspace) => ipcRenderer.invoke('oxus:sync-workspace', workspace),
  triggerButton: (button) => ipcRenderer.invoke('oxus:trigger-button', button),
  getHostInfo: () => ipcRenderer.invoke('oxus:get-host-info'),
  connectUsb: () => ipcRenderer.invoke('oxus:connect-usb'),
});
