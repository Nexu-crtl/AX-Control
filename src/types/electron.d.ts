export interface AxDesktopRuntimeInfo {
  isDesktop: boolean;
  appName: string;
  appVersion: string;
  platform: string;
  arch: string;
}

export interface AxDesktopBridge {
  isDesktop: boolean;
  platform: string;
  getRuntimeInfo: () => Promise<AxDesktopRuntimeInfo>;
}

declare global {
  interface Window {
    axDesktop?: AxDesktopBridge;
  }
}
