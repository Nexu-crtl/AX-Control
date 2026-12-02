import { app, BrowserWindow, ipcMain, Menu, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { axUpdaterManager, UpdaterStatusPayload } from './autoUpdater.js';
import {
  BuildProgressEvent,
  getDistributionStatus,
  openReleaseDirectory,
  revealDistributionFile,
  runAutomatedInstallerBuild,
} from './installerBuilder.js';

const APP_TITLE = 'AX Control';
const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL;
const isDev = Boolean(DEV_SERVER_URL);
const GITHUB_RELEASES_URL = 'https://github.com/Nexu-crtl/AX-Control/releases';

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

function registerIpcHandlers(): void {
  ipcMain.handle('ax:get-runtime-info', () => {
    const distStatus = getDistributionStatus();
    return {
      isDesktop: true,
      isPackaged: app.isPackaged,
      isDevBuildCapable: distStatus.isDevBuildCapable,
      appName: APP_TITLE,
      appVersion: distStatus.appVersion,
      platform: process.platform,
      arch: process.arch,
    };
  });

  ipcMain.handle('ax:get-distribution-status', () => {
    return getDistributionStatus();
  });

  ipcMain.handle('ax:start-installer-build', async () => {
    return runAutomatedInstallerBuild((progressEvent: BuildProgressEvent) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('ax:build-progress', progressEvent);
      }
    });
  });

  ipcMain.handle('ax:open-release-folder', async () => {
    return openReleaseDirectory();
  });

  ipcMain.handle('ax:reveal-installer-file', (_event, relativeName?: unknown) => {
    const safeName = typeof relativeName === 'string' ? relativeName : undefined;
    return revealDistributionFile(safeName);
  });

  ipcMain.handle('ax:open-github-releases', async () => {
    await shell.openExternal(GITHUB_RELEASES_URL);
    return { ok: true, url: GITHUB_RELEASES_URL };
  });

  ipcMain.handle('ax:get-updater-status', () => {
    return axUpdaterManager.getStatus();
  });

  ipcMain.handle('ax:check-updates', async () => {
    return axUpdaterManager.checkForUpdates();
  });

  ipcMain.handle('ax:download-update', async () => {
    await axUpdaterManager.downloadUpdate();
    return { ok: true };
  });

  ipcMain.handle('ax:install-update', () => {
    axUpdaterManager.quitAndInstall();
    return { ok: true };
  });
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

  registerIpcHandlers();

  axUpdaterManager.init((status: UpdaterStatusPayload) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('ax:updater-status', status);
    }
  });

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
