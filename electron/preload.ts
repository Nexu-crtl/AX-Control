import { contextBridge, ipcRenderer } from 'electron';

export interface AxDesktopRuntimeInfo {
  isDesktop: boolean;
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
});
