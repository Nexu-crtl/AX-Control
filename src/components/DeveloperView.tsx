import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  FolderOpen,
  Package,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  BuildProgressEvent,
  BuildResultSummary,
  DistributionStatus,
  UpdaterStatusPayload,
} from '../types/electron';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const DeveloperView: React.FC = () => {
  const isElectron = Boolean(window.axDesktop?.isDesktop);

  const [distStatus, setDistStatus] = useState<DistributionStatus | null>(null);
  const [updaterStatus, setUpdaterStatus] = useState<UpdaterStatusPayload | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(isElectron);

  const [isBuilding, setIsBuilding] = useState(false);
  const [progress, setProgress] = useState<BuildProgressEvent | null>(null);
  const [buildLogs, setBuildLogs] = useState<string[]>([]);
  const [lastResult, setLastResult] = useState<BuildResultSummary | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const [confirmPublishChecked, setConfirmPublishChecked] = useState(false);

  const refreshStatus = useCallback(async () => {
    if (!window.axDesktop?.isDesktop) return;
    setLoadingStatus(true);
    try {
      const [status, upd] = await Promise.all([
        window.axDesktop.getDistributionStatus(),
        window.axDesktop.getUpdaterStatus(),
      ]);
      setDistStatus(status);
      setUpdaterStatus(upd);
    } catch {
      // Ignore if unavailable
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    if (!window.axDesktop?.isDesktop) return;

    const unsubProgress = window.axDesktop.onBuildProgress((event) => {
      setProgress(event);
      if (event.logLine) {
        setBuildLogs((prev) => {
          const next = [...prev, event.logLine!];
          return next.length > 140 ? next.slice(next.length - 140) : next;
        });
      }
    });

    const unsubUpdater = window.axDesktop.onUpdaterStatus((status) => {
      setUpdaterStatus(status);
    });

    return () => {
      unsubProgress();
      unsubUpdater();
    };
  }, []);

  const handleStartBuild = async () => {
    if (!window.axDesktop?.isDesktop || isBuilding) return;
    setIsBuilding(true);
    setLastResult(null);
    setActionFeedback(null);
    setBuildLogs([]);
    setProgress({
      stepIndex: 1,
      totalSteps: 6,
      stepId: 'starting',
      stepLabel: 'Iniciando compilação automatizada...',
      percent: 5,
      status: 'running',
    });

    try {
      const result = await window.axDesktop.startInstallerBuild();
      setLastResult(result);
      await refreshStatus();
    } catch (err) {
      setLastResult({
        success: false,
        outputDir: distStatus?.releaseDir ?? null,
        version: distStatus?.appVersion ?? '1.0.0',
        durationMs: 0,
        artifacts: distStatus?.artifacts ?? [],
        missingExpectedFiles: [],
        logs: buildLogs,
        errorMessage:
          err instanceof Error
            ? err.message
            : 'Falha inesperada ao acionar o processo de build.',
        errorHint: 'Verifique se o ambiente Electron de desenvolvimento está ativo.',
      });
    } finally {
      setIsBuilding(false);
    }
  };

  const handleOpenReleaseFolder = async () => {
    if (!window.axDesktop?.isDesktop) return;
    const res = await window.axDesktop.openReleaseFolder();
    if (!res.ok && res.error) {
      setActionFeedback(res.error);
    } else {
      setActionFeedback(null);
    }
  };

  const handleRevealInstaller = async (fileName?: string) => {
    if (!window.axDesktop?.isDesktop) return;
    const res = await window.axDesktop.revealInstallerFile(fileName);
    if (!res.ok && res.error) {
      setActionFeedback(res.error);
    } else {
      setActionFeedback(null);
    }
  };

  const handleCheckUpdates = async () => {
    if (!window.axDesktop?.isDesktop) return;
    const status = await window.axDesktop.checkForUpdates();
    setUpdaterStatus(status);
  };

  const handleOpenGitHubReleases = async () => {
    if (!confirmPublishChecked || !window.axDesktop?.isDesktop) return;
    await window.axDesktop.openGitHubReleases();
  };

  const currentVersion = distStatus?.appVersion ?? '1.0.0';
  const artifacts = lastResult?.artifacts?.length
    ? lastResult.artifacts
    : distStatus?.artifacts ?? [];

  const expectedArtifactNames = [
    'AX-Control-Setup.exe',
    'AX-Control-Setup.exe.blockmap',
    'latest.yml',
    'win-unpacked/AX-Control.exe',
  ];

  const hasReadyInstaller = artifacts.some((a) => a.name === 'AX-Control-Setup.exe');

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#232934] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">
            Desenvolvedor · Gerenciamento de Versões
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Geração automatizada do instalador Windows x64 e preparação dos arquivos de atualização para GitHub Releases.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono-tabular">
          <span className="text-slate-400">
            Versão atual:{' '}
            <strong className="text-sky-400">v{currentVersion}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="text-slate-400">
            Repositório:{' '}
            <strong className="text-slate-200">Nexu-crtl/AX-Control</strong>
          </span>
        </div>
      </div>

      {/* Environment Guard Notice when not in Electron Dev Mode */}
      {!isElectron && (
        <section className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-5 space-y-2">
          <div className="flex items-center gap-2.5 text-amber-300 font-semibold text-sm">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Executando no Navegador Web</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            A geração automática de instaladores e o acesso à pasta de distribuição funcionam exclusivamente no processo principal seguro do aplicativo desktop Electron em ambiente de desenvolvimento (com <code className="font-mono-tabular text-sky-300">contextIsolation</code> e <code className="font-mono-tabular text-sky-300">sandbox</code> ativados).
          </p>
          <p className="text-xs text-slate-400">
            Para utilizar o gerador com um clique no seu computador Windows, inicie o aplicativo desktop em desenvolvimento e acesse esta aba <strong>Desenvolvedor</strong>.
          </p>
        </section>
      )}

      {isElectron && distStatus?.isPackaged && (
        <section className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-5 space-y-2">
          <div className="flex items-center gap-2.5 text-amber-300 font-semibold text-sm">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Modo Aplicativo Instalado (Proteção Ativa)</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Por segurança e integridade, uma versão instalada do AX Control não pode reconstruir ou reempacotar a si própria. Utilize o gerador de instaladores apenas no projeto em ambiente de desenvolvimento.
          </p>
        </section>
      )}

      {/* Primary Installer Generation Card */}
      <section className="rounded-lg border border-[#232934] bg-[#12161D] p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#1E242E] pb-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-100">
              Geração Automática de Instalador Windows (x64)
            </h2>
            <p className="text-xs text-slate-400">
              Executa validação de dependências, verificação TypeScript, compilação React/Vite/Electron e empacotamento NSIS sem uso manual do terminal.
            </p>
            {distStatus?.projectRoot && (
              <p className="text-xs font-mono-tabular text-slate-400 pt-1">
                Pasta do projeto: <span className="text-slate-200">{distStatus.projectRoot}</span>
              </p>
            )}
            {distStatus?.releaseDir && (
              <p className="text-xs font-mono-tabular text-slate-400">
                Pasta de saída: <span className="text-sky-300">{distStatus.releaseDir}</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {isElectron && (
              <button
                type="button"
                onClick={() => void refreshStatus()}
                disabled={isBuilding || loadingStatus}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-lg bg-[#171C24] border border-[#2C3545] text-slate-200 hover:border-slate-500 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
                Atualizar Status
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleStartBuild()}
              disabled={!isElectron || !distStatus?.isDevBuildCapable || isBuilding}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold rounded-lg bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:bg-[#1E2530] disabled:text-slate-500 disabled:cursor-not-allowed transition-colors"
            >
              <Package className="w-4 h-4" />
              {isBuilding ? 'GERANDO INSTALADOR...' : 'GERAR INSTALADOR'}
            </button>
          </div>
        </div>

        {isElectron && distStatus && !distStatus.isDevBuildCapable && !distStatus.isPackaged && (
          <div className="rounded border border-red-500/35 bg-red-500/10 p-3.5 text-xs text-red-300">
            {distStatus.validationReason}
          </div>
        )}

        {/* Progress Indicator */}
        {progress && (
          <div className="rounded-lg border border-[#232A36] bg-[#0C0F14] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold">
                {progress.status === 'error' ? (
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                ) : progress.status === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <RefreshCw className="w-4 h-4 text-sky-400 animate-spin shrink-0" />
                )}
                <span
                  className={
                    progress.status === 'error'
                      ? 'text-red-300'
                      : progress.status === 'success'
                        ? 'text-emerald-300'
                        : 'text-slate-100'
                  }
                >
                  Etapa {progress.stepIndex}/{progress.totalSteps}: {progress.stepLabel}
                </span>
              </div>
              <span className="text-xs font-mono-tabular font-semibold text-sky-400">
                {progress.percent}%
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full bg-[#161B23] overflow-hidden border border-[#232A36]">
              <div
                style={{ width: `${progress.percent}%` }}
                className={`h-full transition-all duration-200 ${
                  progress.status === 'error'
                    ? 'bg-red-500'
                    : progress.status === 'success'
                      ? 'bg-emerald-500'
                      : 'bg-sky-500'
                }`}
              />
            </div>

            {buildLogs.length > 0 && (
              <div className="rounded bg-[#080A0D] border border-[#1B212B] p-3 max-h-44 overflow-y-auto font-mono-tabular text-[11px] text-slate-400 space-y-1">
                {buildLogs.slice(-25).map((line, i) => (
                  <div key={i} className="break-all leading-relaxed">
                    {line}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Build Error Banner */}
        {lastResult && !lastResult.success && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-red-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{lastResult.errorMessage}</span>
            </div>
            {lastResult.errorHint && (
              <p className="text-xs text-red-200/85 pl-6">{lastResult.errorHint}</p>
            )}
          </div>
        )}

        {/* Completion / Distribution Files Panel */}
        {(lastResult?.success || hasReadyInstaller || artifacts.length > 0) && (
          <div className="rounded-lg border border-[#2A3342] bg-[#0D1118] p-4 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <FileCheck2
                  className={`w-5 h-5 shrink-0 ${
                    lastResult?.success || (distStatus?.hasSetupExe && distStatus?.hasLatestYml)
                      ? 'text-emerald-400'
                      : 'text-sky-400'
                  }`}
                />
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    {lastResult?.success
                      ? `Compilação concluída em ${(lastResult.durationMs / 1000).toFixed(1)}s`
                      : 'Arquivos de distribuição encontrados em release/'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Os arquivos abaixo são preparados pelo Electron Builder para distribuição e GitHub Releases.
                  </p>
                </div>
              </div>

              {isElectron && distStatus?.isDevBuildCapable && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleOpenReleaseFolder()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1A212C] border border-[#2F3A4C] text-slate-100 hover:border-sky-400/60 transition-colors"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
                    ABRIR PASTA DE DISTRIBUIÇÃO
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleRevealInstaller('AX-Control-Setup.exe')}
                    disabled={!hasReadyInstaller}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1A212C] border border-[#2F3A4C] text-slate-100 hover:border-emerald-400/60 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                  >
                    <Search className="w-3.5 h-3.5 text-emerald-400" />
                    LOCALIZAR INSTALADOR
                  </button>
                </div>
              )}
            </div>

            {actionFeedback && (
              <p className="text-xs text-amber-300">{actionFeedback}</p>
            )}

            <div className="divide-y divide-[#1D2430] rounded border border-[#1E2532] bg-[#0A0D12]">
              {expectedArtifactNames.map((expectedName) => {
                const match = artifacts.find((a) => a.name === expectedName);
                return (
                  <div
                    key={expectedName}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 font-mono-tabular">
                      <span
                        className={
                          match ? 'text-emerald-400 font-semibold' : 'text-slate-500'
                        }
                      >
                        {match ? 'GERADO' : 'PENDENTE'}
                      </span>
                      <span className="text-slate-200">{expectedName}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono-tabular text-slate-400">
                      <span>{match ? formatBytes(match.sizeBytes) : '—'}</span>
                      {match && isElectron && distStatus?.isDevBuildCapable && (
                        <button
                          type="button"
                          onClick={() => void handleRevealInstaller(match.name)}
                          className="text-sky-400 hover:underline"
                        >
                          Mostrar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Section 2: GitHub Releases Preparation & Auto-Updater */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-lg border border-[#232934] bg-[#12161D] p-5 space-y-4">
          <div className="border-b border-[#1E242E] pb-3">
            <h2 className="text-base font-semibold text-slate-100">
              Preparação para GitHub Releases
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Nenhum token pessoal do GitHub é armazenado no código e nenhuma publicação ocorre automaticamente.
            </p>
          </div>

          <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
            <p>
              <strong>1.</strong> Gere os arquivos clicando em <strong>GERAR INSTALADOR</strong>.
            </p>
            <p>
              <strong>2.</strong> Confira na pasta <code className="font-mono-tabular text-sky-300">release/</code> os três arquivos gerados automaticamente pelo Electron Builder: <code className="font-mono-tabular text-slate-200">AX-Control-Setup.exe</code>, <code className="font-mono-tabular text-slate-200">AX-Control-Setup.exe.blockmap</code> e <code className="font-mono-tabular text-slate-200">latest.yml</code>.
            </p>
            <p>
              <strong>3.</strong> Crie uma nova Release manualmente em <code className="font-mono-tabular text-slate-200">Nexu-crtl/AX-Control</code> com a tag correspondente à versão (<code className="font-mono-tabular text-sky-300">v{currentVersion}</code>) e anexe os três arquivos.
            </p>
          </div>

          <div className="pt-2 space-y-3 border-t border-[#1E242E]">
            <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmPublishChecked}
                onChange={(e) => setConfirmPublishChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-sky-400"
              />
              <span>
                Confirmo que revisei os arquivos gerados e desejo abrir a página de Releases do repositório para publicação manual.
              </span>
            </label>

            <button
              type="button"
              disabled={!confirmPublishChecked || !isElectron}
              onClick={() => void handleOpenGitHubReleases()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1A212C] border border-[#2F3A4C] text-slate-100 hover:border-sky-400/60 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
              Abrir GitHub Releases (Nexu-crtl/AX-Control)
            </button>
          </div>
        </section>

        {/* Auto-Updater Panel */}
        <section className="rounded-lg border border-[#232934] bg-[#12161D] p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="border-b border-[#1E242E] pb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-100">
                Atualizações Automáticas (electron-updater)
              </h2>
              <span className="text-xs font-mono-tabular text-sky-400">
                v{currentVersion}
              </span>
            </div>

            <div className="rounded bg-[#0B0E13] border border-[#1E242E] p-3.5 text-xs text-slate-300 leading-relaxed">
              {updaterStatus?.message ??
                'Integrado ao provedor GitHub Releases (Nexu-crtl/AX-Control) via electron-updater.'}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!isElectron}
              onClick={() => void handleCheckUpdates()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1B212C] border border-[#2D3646] text-slate-100 hover:border-sky-400/60 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-sky-400" />
              Verificar Atualizações
            </button>

            {updaterStatus?.state === 'available' && (
              <button
                type="button"
                onClick={() => void window.axDesktop?.downloadUpdate()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-sky-500 text-slate-950 hover:bg-sky-400 transition-colors"
              >
                Baixar Atualização ({updaterStatus.availableVersion})
              </button>
            )}

            {updaterStatus?.state === 'downloaded' && (
              <button
                type="button"
                onClick={() => void window.axDesktop?.installUpdate()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors"
              >
                Reiniciar e Instalar
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
