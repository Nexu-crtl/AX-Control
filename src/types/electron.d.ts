export interface AxDesktopRuntimeInfo {
  isDesktop: boolean;
  isPackaged: boolean;
  isDevBuildCapable: boolean;
  appName: string;
  appVersion: string;
  platform: string;
  arch: string;
}

export interface DistributionArtifact {
  name: string;
  relativePath: string;
  sizeBytes: number;
  updatedAt: number;
  requiredForRelease: boolean;
}

export interface DistributionStatus {
  isDevBuildCapable: boolean;
  isPackaged: boolean;
  projectRoot: string | null;
  releaseDir: string | null;
  appVersion: string;
  repoOwner: string;
  repoName: string;
  repoUrl: string;
  validationReason: string | null;
  artifacts: DistributionArtifact[];
  hasSetupExe: boolean;
  hasBlockmap: boolean;
  hasLatestYml: boolean;
}

export interface BuildProgressEvent {
  stepIndex: number;
  totalSteps: number;
  stepId: string;
  stepLabel: string;
  percent: number;
  status: 'running' | 'success' | 'error';
  logLine?: string;
  errorMessage?: string;
  errorHint?: string;
}

export interface BuildResultSummary {
  success: boolean;
  outputDir: string | null;
  version: string;
  durationMs: number;
  artifacts: DistributionArtifact[];
  missingExpectedFiles: string[];
  logs: string[];
  errorMessage?: string;
  errorHint?: string;
}

export type UpdaterState =
  | 'idle'
  | 'dev-mode'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error';

export interface UpdaterStatusPayload {
  state: UpdaterState;
  currentVersion: string;
  availableVersion?: string;
  downloadPercent?: number;
  message: string;
}

export interface AxDesktopBridge {
  isDesktop: boolean;
  platform: string;
  getRuntimeInfo: () => Promise<AxDesktopRuntimeInfo>;
  getDistributionStatus: () => Promise<DistributionStatus>;
  startInstallerBuild: () => Promise<BuildResultSummary>;
  openReleaseFolder: () => Promise<{ ok: boolean; path?: string; error?: string }>;
  revealInstallerFile: (
    relativeName?: string
  ) => Promise<{ ok: boolean; path?: string; error?: string }>;
  openGitHubReleases: () => Promise<{ ok: boolean; url: string }>;
  getUpdaterStatus: () => Promise<UpdaterStatusPayload>;
  checkForUpdates: () => Promise<UpdaterStatusPayload>;
  downloadUpdate: () => Promise<{ ok: boolean }>;
  installUpdate: () => Promise<{ ok: boolean }>;
  onBuildProgress: (callback: (event: BuildProgressEvent) => void) => () => void;
  onUpdaterStatus: (callback: (status: UpdaterStatusPayload) => void) => () => void;
}

declare global {
  interface Window {
    axDesktop?: AxDesktopBridge;
  }
}
