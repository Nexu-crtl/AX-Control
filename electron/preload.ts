import { contextBridge, ipcRenderer } from 'electron';
import type {
  BuildProgressEvent,
  BuildResultSummary,
  DistributionStatus,
} from './installerBuilder.js';
import type { UpdaterStatusPayload } from './autoUpdater.js';

export interface AxDesktopRuntimeInfo {
  isDesktop: boolean;
  isPackaged: boolean;
  isDevBuildCapable: boolean;
  appName: string;
  appVersion: string;
  platform: string;
  arch: string;
}

contextBridge.exposeInMainWorld('axDesktop', {
  isDesktop: true,
  platform: process.platform,
  getRuntimeInfo: (): Promise<AxDesktopRuntimeInfo> =>
    ipcRenderer.invoke('ax:get-runtime-info'),
  getDistributionStatus: (): Promise<DistributionStatus> =>
    ipcRenderer.invoke('ax:get-distribution-status'),
  startInstallerBuild: (): Promise<BuildResultSummary> =>
    ipcRenderer.invoke('ax:start-installer-build'),
  openReleaseFolder: (): Promise<{ ok: boolean; path?: string; error?: string }> =>
    ipcRenderer.invoke('ax:open-release-folder'),
  revealInstallerFile: (
    relativeName?: string
  ): Promise<{ ok: boolean; path?: string; error?: string }> =>
    ipcRenderer.invoke('ax:reveal-installer-file', relativeName),
  openGitHubReleases: (): Promise<{ ok: boolean; url: string }> =>
    ipcRenderer.invoke('ax:open-github-releases'),
  getUpdaterStatus: (): Promise<UpdaterStatusPayload> =>
    ipcRenderer.invoke('ax:get-updater-status'),
  checkForUpdates: (): Promise<UpdaterStatusPayload> =>
    ipcRenderer.invoke('ax:check-updates'),
  downloadUpdate: (): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke('ax:download-update'),
  installUpdate: (): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke('ax:install-update'),
  onBuildProgress: (callback: (event: BuildProgressEvent) => void): (() => void) => {
    const listener = (_ipcEvent: Electron.IpcRendererEvent, payload: BuildProgressEvent) => {
      callback(payload);
    };
    ipcRenderer.on('ax:build-progress', listener);
    return () => {
      ipcRenderer.removeListener('ax:build-progress', listener);
    };
  },
  onUpdaterStatus: (callback: (status: UpdaterStatusPayload) => void): (() => void) => {
    const listener = (_ipcEvent: Electron.IpcRendererEvent, payload: UpdaterStatusPayload) => {
      callback(payload);
    };
    ipcRenderer.on('ax:updater-status', listener);
    return () => {
      ipcRenderer.removeListener('ax:updater-status', listener);
    };
  },
});
