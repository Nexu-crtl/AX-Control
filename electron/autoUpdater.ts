import { app } from 'electron';
import { autoUpdater } from 'electron-updater';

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

type StatusListener = (payload: UpdaterStatusPayload) => void;

class AxAutoUpdaterManager {
  private initialized = false;
  private listener: StatusListener | null = null;
  private lastStatus: UpdaterStatusPayload;

  constructor() {
    this.lastStatus = {
      state: app.isPackaged ? 'idle' : 'dev-mode',
      currentVersion: app.getVersion(),
      message: app.isPackaged
        ? 'Pronto para verificar atualizações no GitHub Releases.'
        : 'Em desenvolvimento, o atualizador está preparado para o app instalado via GitHub Releases (Nexu-crtl/AX-Control).',
    };
  }

  public init(onStatus: StatusListener): void {
    this.listener = onStatus;
    if (this.initialized) return;
    this.initialized = true;

    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('checking-for-update', () => {
      this.emit({
        state: 'checking',
        currentVersion: app.getVersion(),
        message: 'Verificando novas versões em Nexu-crtl/AX-Control...',
      });
    });

    autoUpdater.on('update-available', (info) => {
      this.emit({
        state: 'available',
        currentVersion: app.getVersion(),
        availableVersion: info.version,
        message: `Nova versão ${info.version} disponível no GitHub Releases.`,
      });
    });

    autoUpdater.on('update-not-available', () => {
      this.emit({
        state: 'not-available',
        currentVersion: app.getVersion(),
        message: 'Você já está utilizando a versão mais recente.',
      });
    });

    autoUpdater.on('download-progress', (progress) => {
      this.emit({
        state: 'downloading',
        currentVersion: app.getVersion(),
        downloadPercent: Math.round(progress.percent),
        message: `Baixando atualização: ${Math.round(progress.percent)}%`,
      });
    });

    autoUpdater.on('update-downloaded', (info) => {
      this.emit({
        state: 'downloaded',
        currentVersion: app.getVersion(),
        availableVersion: info.version,
        downloadPercent: 100,
        message: `Atualização ${info.version} pronta. Reinicie o AX Control para instalar.`,
      });
    });

    autoUpdater.on('error', (err) => {
      this.emit({
        state: 'error',
        currentVersion: app.getVersion(),
        message: `Falha ao verificar atualização: ${err?.message || 'erro desconhecido'}`,
      });
    });
  }

  private emit(payload: UpdaterStatusPayload): void {
    this.lastStatus = payload;
    this.listener?.(payload);
  }

  public getStatus(): UpdaterStatusPayload {
    return this.lastStatus;
  }

  public async checkForUpdates(): Promise<UpdaterStatusPayload> {
    if (!app.isPackaged) {
      const devStatus: UpdaterStatusPayload = {
        state: 'dev-mode',
        currentVersion: app.getVersion(),
        message:
          'Verificação automática via electron-updater ativa apenas no aplicativo instalado (.exe). Os arquivos latest.yml e .blockmap são preparados aqui para o GitHub Releases.',
      };
      this.emit(devStatus);
      return devStatus;
    }

    try {
      await autoUpdater.checkForUpdates();
      return this.lastStatus;
    } catch (err) {
      const errStatus: UpdaterStatusPayload = {
        state: 'error',
        currentVersion: app.getVersion(),
        message:
          err instanceof Error
            ? `Não foi possível consultar o GitHub Releases: ${err.message}`
            : 'Não foi possível consultar o GitHub Releases.',
      };
      this.emit(errStatus);
      return errStatus;
    }
  }

  public async downloadUpdate(): Promise<void> {
    if (!app.isPackaged) return;
    await autoUpdater.downloadUpdate();
  }

  public quitAndInstall(): void {
    if (!app.isPackaged) return;
    autoUpdater.quitAndInstall();
  }
}

export const axUpdaterManager = new AxAutoUpdaterManager();
