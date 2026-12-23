const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, dialog, nativeImage, shell } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;
let tray = null;
let isQuitting = false;
let keepInTray = true;
let trayNextPrayerLabel = 'جاري حساب مواقيت الصلاة...';

const DATA_FILE = () => path.join(app.getPath('userData'), 'sakeena-state.json');

// Ensure single instance
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function readStoredState() {
  try {
    const file = DATA_FILE();
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, 'utf-8'));
    }
  } catch (err) {
    console.error('Failed to read state:', err);
  }
  return null;
}

function writeStoredState(data) {
  try {
    const dir = app.getPath('userData');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(DATA_FILE(), JSON.stringify(data, null, 2), 'utf-8');
    return { ok: true };
  } catch (err) {
    console.error('Failed to write state:', err);
    return { ok: false, error: err.message };
  }
}

function navigateRenderer(section) {
  if (!mainWindow) return;
  if (!mainWindow.isVisible()) mainWindow.show();
  mainWindow.focus();
  mainWindow.webContents.send('navigate', section);
}

function rebuildTrayMenu() {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    { label: 'سَكِينَة — رفيق المسلم اليومي', enabled: false },
    { label: trayNextPrayerLabel, enabled: false },
    { type: 'separator' },
    { label: 'فتح التطبيق', click: () => navigateRenderer('home') },
    { label: 'القرآن الكريم', click: () => navigateRenderer('quran') },
    { label: 'حصن المسلم والأذكار', click: () => navigateRenderer('adhkar') },
    { label: 'السبحة الإلكترونية', click: () => navigateRenderer('tasbih') },
    { label: 'مواقيت الصلاة', click: () => navigateRenderer('prayer') },
    { type: 'separator' },
    {
      label: 'تشغيل في الخلفية عند الإغلاق',
      type: 'checkbox',
      checked: keepInTray,
      click: (item) => {
        keepInTray = item.checked;
        if (mainWindow) {
          mainWindow.webContents.send('tray-pref-changed', keepInTray);
        }
      }
    },
    { type: 'separator' },
    {
      label: 'خروج نهائي',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(menu);
  tray.setToolTip(`سَكِينَة | ${trayNextPrayerLabel}`);
}

function createTray() {
  try {
    const iconPath = path.join(__dirname, 'src', 'assets', 'tray-icon.png');
    const icon = nativeImage.createFromPath(iconPath);
    tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);
    tray.on('click', () => {
      if (!mainWindow) return;
      if (mainWindow.isVisible()) {
        mainWindow.focus();
      } else {
        mainWindow.show();
      }
    });
    rebuildTrayMenu();
  } catch (err) {
    console.warn('Tray unavailable in this environment:', err.message);
  }
}

function createWindow() {
  const iconPath = path.join(__dirname, 'src', 'assets', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 980,
    minHeight: 650,
    title: 'سَكِينَة — رفيق المسلم اليومي',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#0C1513',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && keepInTray && tray) {
      event.preventDefault();
      mainWindow.hide();
      if (Notification.isSupported()) {
        new Notification({
          title: 'سَكِينَة يعمل في الخلفية',
          body: 'ستستمر تنبيهات الصلاة والأذكار في العمل من صينية النظام.',
          icon: fs.existsSync(iconPath) ? iconPath : undefined,
          silent: true
        }).show();
      }
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }
}

// IPC handlers
ipcMain.handle('notify', (_event, payload = {}) => {
  if (!Notification.isSupported()) return { ok: false };
  const iconPath = path.join(__dirname, 'src', 'assets', 'icon.png');
  const n = new Notification({
    title: String(payload.title || 'سَكِينَة'),
    body: String(payload.body || ''),
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    silent: Boolean(payload.silent)
  });
  n.on('click', () => {
    navigateRenderer(payload.section || 'home');
  });
  n.show();
  return { ok: true };
});

ipcMain.on('tray:update', (_event, text) => {
  if (typeof text === 'string' && text.trim()) {
    trayNextPrayerLabel = text.trim();
    rebuildTrayMenu();
  }
});

ipcMain.on('prefs:tray', (_event, enabled) => {
  keepInTray = Boolean(enabled);
  rebuildTrayMenu();
});

ipcMain.handle('prefs:autostart', (_event, enabled) => {
  try {
    app.setLoginItemSettings({ openAtLogin: Boolean(enabled) });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('store:read', () => readStoredState());
ipcMain.handle('store:write', (_event, data) => writeStoredState(data));

ipcMain.handle('backup:export', async (_event, jsonString) => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'تصدير نسخة احتياطية من بيانات سكينة',
    defaultPath: `sakeena-backup-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'JSON Backup', extensions: ['json'] }]
  });
  if (canceled || !filePath) return { canceled: true };
  fs.writeFileSync(filePath, jsonString, 'utf-8');
  return { ok: true, filePath };
});

ipcMain.handle('backup:import', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: 'استعادة نسخة احتياطية لبيانات سكينة',
    filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    properties: ['openFile']
  });
  if (canceled || !filePaths || !filePaths.length) return { canceled: true };
  const raw = fs.readFileSync(filePaths[0], 'utf-8');
  return { ok: true, data: raw };
});

ipcMain.handle('app:info', () => ({
  version: app.getVersion(),
  platform: process.platform,
  userData: app.getPath('userData'),
  isElectron: true
}));

app.whenReady().then(() => {
  app.setAppUserModelId('com.sakeena.islamic.desktop');
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else if (mainWindow) {
      mainWindow.show();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && (!keepInTray || !tray)) {
    app.quit();
  }
});
