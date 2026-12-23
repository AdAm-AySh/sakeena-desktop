const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sakeenaDesktop', {
  isElectron: true,
  notify: (payload) => ipcRenderer.invoke('notify', payload),
  updateTray: (text) => ipcRenderer.send('tray:update', text),
  setKeepInTray: (enabled) => ipcRenderer.send('prefs:tray', enabled),
  setAutoStart: (enabled) => ipcRenderer.invoke('prefs:autostart', enabled),
  readState: () => ipcRenderer.invoke('store:read'),
  writeState: (data) => ipcRenderer.invoke('store:write', data),
  exportBackup: (jsonString) => ipcRenderer.invoke('backup:export', jsonString),
  importBackup: () => ipcRenderer.invoke('backup:import'),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  onNavigate: (cb) => ipcRenderer.on('navigate', (_e, section) => cb(section)),
  onTrayPrefChanged: (cb) => ipcRenderer.on('tray-pref-changed', (_e, val) => cb(val))
});
