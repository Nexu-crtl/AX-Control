import { app, BrowserWindow, ipcMain, Menu } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

const APP_TITLE = 'AX Control';
const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL;
const isDev = Boolean(DEV_SERVER_URL);

let mainWindow: BrowserWindow | null = null;

function resolveAppIcon(): string | undefined {
  const candidates = [
    path.join(__dirname, '../build/icon.ico'),
    path.join(__dirname, '../build/icon.png'),
    path.join(process.resourcesPath, 'build/icon.ico'),
    path.join(process.resourcesPath, 'icon.ico'),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate));
}

function isAllowedNavigation(targetUrl: string): boolean {
  try {
    const parsed = new URL(targetUrl);
    if (!isDev) {
      return parsed.protocol === 'file:';
    }
    if (DEV_SERVER_URL) {
      const devOrigin = new URL(DEV_SERVER_URL).origin;
      return parsed.origin === devOrigin;
    }
    return false;
  } catch {
    return false;
  }
}

function createMainWindow(): void {
  const iconPath = resolveAppIcon();

  mainWindow = new BrowserWindow({
    title: APP_TITLE,
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    resizable: true,
    minimizable: true,
    maximizable: true,
    closable: true,
    autoHideMenuBar: true,
    show: false,
    backgroundColor: '#0A0C0F',
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      devTools: isDev,
    },
  });

  if (!isDev) {
    Menu.setApplicationMenu(null);
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Preserve custom title even when HTML <title> loads
  mainWindow.on('page-title-updated', (event) => {
    event.preventDefault();
    mainWindow?.setTitle(APP_TITLE);
  });

  // Security: prevent spawning external windows or navigating to external sites
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isAllowedNavigation(url)) {
      event.preventDefault();
    }
  });

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('AX Control renderer process exited unexpectedly:', details.reason);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (isDev && DEV_SERVER_URL) {
    mainWindow.loadURL(DEV_SERVER_URL).catch((err) => {
      console.error('Falha ao carregar servidor de desenvolvimento:', err);
    });
  } else {
    const indexPath = path.join(__dirname, '../dist/index.html');
    mainWindow.loadFile(indexPath).catch((err) => {
      console.error('Falha ao carregar interface local do AX Control:', err);
    });
  }
}

// Single-instance lock: launching again focuses existing AX Control window
const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.setName(APP_TITLE);
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.axcontrol.duonn');
  }

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.focus();
    }
  });

  ipcMain.handle('ax:get-runtime-info', () => ({
    isDesktop: true,
    appName: APP_TITLE,
    appVersion: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
  }));

  app.whenReady().then(() => {
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

process.on('uncaughtException', (error) => {
  console.error('Erro não tratado no processo principal do AX Control:', error);
});

process.on('unhandledRejection', (reason) => {
  console.error('Promessa rejeitada no processo principal do AX Control:', reason);
});
