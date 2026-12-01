import React, { useEffect, useState } from 'react';
import { AxDesktopRuntimeInfo } from '../types/electron';
import {
  AppView,
  BankSelection,
  ConnectionMode,
  MixerAppSettings,
  MixerSnapshot,
  SensitivitySettings,
  VisualPreferences,
} from '../types/mixer';
import { isValidIPv4 } from '../utils/audioMath';

interface SettingsViewProps {
  snapshot: MixerSnapshot;
  settings: MixerAppSettings;
  onUpdateIp: (ip: string) => void;
  onChangeMode: (mode: ConnectionMode) => void;
  onUpdateSensitivity: (patch: Partial<SensitivitySettings>) => void;
  onUpdateVisuals: (patch: Partial<VisualPreferences>) => void;
  onNavigateView: (view: AppView) => void;
  onResetAllSettings: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  snapshot,
  settings,
  onUpdateIp,
  onChangeMode,
  onUpdateSensitivity,
  onUpdateVisuals,
  onNavigateView,
  onResetAllSettings,
}) => {
  const [ipDraft, setIpDraft] = useState(settings.ipAddress);
  const [ipSavedMessage, setIpSavedMessage] = useState('');
  const [ipError, setIpError] = useState('');
  const [desktopInfo, setDesktopInfo] = useState<AxDesktopRuntimeInfo | null>(null);

  useEffect(() => {
    let mounted = true;
    if (window.axDesktop?.isDesktop) {
      window.axDesktop
        .getRuntimeInfo()
        .then((info) => {
          if (mounted) setDesktopInfo(info);
        })
        .catch(() => {
          // Ignore if preload unavailable
        });
    }
    return () => {
      mounted = false;
    };
  }, []);

  const handleSaveIp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidIPv4(ipDraft)) {
      setIpError('Informe um endereço IPv4 válido (ex: 192.168.1.100).');
      setIpSavedMessage('');
      return;
    }
    setIpError('');
    onUpdateIp(ipDraft.trim());
    setIpSavedMessage('Endereço IP salvo localmente.');
    window.setTimeout(() => setIpSavedMessage(''), 3000);
  };

  return (
    <div className="mx-auto max-w-[1160px] px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#232934] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Configurações</h1>
          <p className="mt-1 text-sm text-slate-400">
            Parâmetros de rede local da DUONN Axios 24, sensibilidade de controles, atalhos e preferências visuais.
            {desktopInfo && (
              <span className="ml-2 font-mono-tabular text-sky-400">
                · Desktop v{desktopInfo.appVersion} ({desktopInfo.platform}/{desktopInfo.arch})
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onResetAllSettings}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#171C24] border border-[#2C3545] text-slate-300 hover:text-white hover:border-slate-500 transition-colors self-start"
        >
          Restaurar Configurações Padrão
        </button>
      </div>

      {/* Section 1: Endereço IP & Status da Conexão */}
      <section className="rounded-lg border border-[#232934] bg-[#12161D] p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1E242E] pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Conexão com a Mesa DUONN Axios 24
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Ferramenta externa e independente via camada <code className="font-mono-tabular text-sky-300">MixerConnection</code>. Não altera firmware ou ajustes internos da mesa.
            </p>
          </div>
          <span
            className={`text-xs font-semibold px-3 py-1.5 rounded border self-start ${
              snapshot.mode === 'demo'
                ? 'text-amber-300 bg-amber-500/10 border-amber-500/35'
                : 'text-slate-300 bg-[#1A202A] border-[#2E3645]'
            }`}
          >
            {snapshot.mode === 'demo'
              ? 'Status: Modo Demonstração (Dados Simulados)'
              : 'Status: Aguardando protocolo oficial Wi-Fi'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* IP Configuration */}
          <form onSubmit={handleSaveIp} className="space-y-3">
            <label
              htmlFor="mixer-ip-input"
              className="block text-xs font-semibold text-slate-300"
            >
              Endereço IP da mesa na rede Wi-Fi local
            </label>
            <div className="flex items-center gap-2">
              <input
                id="mixer-ip-input"
                type="text"
                value={ipDraft}
                onChange={(e) => setIpDraft(e.target.value)}
                placeholder="192.168.1.100"
                className="flex-1 rounded-lg bg-[#0B0E13] border border-[#293140] px-3 py-2.5 text-sm font-mono-tabular text-slate-100 focus:border-sky-400 focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-sky-500 text-slate-950 font-semibold text-sm hover:bg-sky-400 transition-colors shrink-0"
              >
                Salvar IP
              </button>
            </div>
            {ipError && <p className="text-xs text-red-400">{ipError}</p>}
            {ipSavedMessage && (
              <p className="text-xs text-emerald-400">{ipSavedMessage}</p>
            )}
            <p className="text-xs text-slate-400 leading-relaxed">
              O endereço IP fica salvo para uso quando o transporte oficial da DUONN Axios 24 for conectado à interface <code className="font-mono-tabular text-slate-300">IMixerTransport</code>.
            </p>
          </form>

          {/* Operation Mode Selection */}
          <div className="space-y-3">
            <span className="block text-xs font-semibold text-slate-300">
              Modo de Operação da Camada MixerConnection
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onChangeMode('demo')}
                className={`p-3.5 rounded-lg border text-left transition-colors ${
                  snapshot.mode === 'demo'
                    ? 'bg-sky-500/10 border-sky-400 text-slate-100'
                    : 'bg-[#0B0E13] border-[#252D3B] text-slate-400 hover:border-slate-500'
                }`}
              >
                <p className="text-sm font-semibold">Modo Demonstração</p>
                <p className="mt-1 text-xs text-slate-400">
                  Simula medidores e permite testar faders, botões, mouse e atalhos.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onChangeMode('network_standby')}
                className={`p-3.5 rounded-lg border text-left transition-colors ${
                  snapshot.mode === 'network_standby'
                    ? 'bg-sky-500/10 border-sky-400 text-slate-100'
                    : 'bg-[#0B0E13] border-[#252D3B] text-slate-400 hover:border-slate-500'
                }`}
              >
                <p className="text-sm font-semibold">Espera de Rede Local</p>
                <p className="mt-1 text-xs text-slate-400">
                  Desativa dados simulados até que um driver de rede real esteja ativo.
                </p>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Sensibilidade dos Controles e Mouse */}
      <section className="rounded-lg border border-[#232934] bg-[#12161D] p-5 space-y-5">
        <div className="border-b border-[#1E242E] pb-4">
          <h2 className="text-base font-semibold text-slate-100">
            Sensibilidade dos Controles e Mouse
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Ajuste o passo da rodinha do mouse sobre os faders, a precisão com SHIFT pressionado e o comportamento do arraste.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Wheel step normal */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="wheel-step"
                className="text-xs font-semibold text-slate-300"
              >
                Passo padrão da rodinha do mouse
              </label>
              <span className="text-xs font-mono-tabular font-semibold text-sky-400">
                ±{settings.sensitivity.wheelStepDb.toFixed(1)} dB
              </span>
            </div>
            <input
              id="wheel-step"
              type="range"
              min={0.5}
              max={4.0}
              step={0.5}
              value={settings.sensitivity.wheelStepDb}
              onChange={(e) =>
                onUpdateSensitivity({ wheelStepDb: Number(e.target.value) })
              }
              className="w-full accent-sky-400"
            />
          </div>

          {/* Fine step with SHIFT */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="fine-wheel-step"
                className="text-xs font-semibold text-slate-300"
              >
                Passo de ajuste fino (tecla SHIFT pressionada)
              </label>
              <span className="text-xs font-mono-tabular font-semibold text-sky-400">
                ±{settings.sensitivity.fineWheelStepDb.toFixed(1)} dB
              </span>
            </div>
            <input
              id="fine-wheel-step"
              type="range"
              min={0.1}
              max={1.0}
              step={0.1}
              value={settings.sensitivity.fineWheelStepDb}
              onChange={(e) =>
                onUpdateSensitivity({ fineWheelStepDb: Number(e.target.value) })
              }
              className="w-full accent-sky-400"
            />
          </div>

          {/* Toggles */}
          <div className="space-y-3">
            <label className="flex items-center justify-between rounded-lg bg-[#0B0E13] border border-[#232934] px-3.5 py-2.5 cursor-pointer">
              <span className="text-sm text-slate-200">
                Habilitar volume com a rodinha do mouse
              </span>
              <input
                type="checkbox"
                checked={settings.sensitivity.enableMouseWheel}
                onChange={(e) =>
                  onUpdateSensitivity({ enableMouseWheel: e.target.checked })
                }
                className="h-4 w-4 accent-sky-400"
              />
            </label>

            <label className="flex items-center justify-between rounded-lg bg-[#0B0E13] border border-[#232934] px-3.5 py-2.5 cursor-pointer">
              <span className="text-sm text-slate-200">
                Inverter direção do scroll nos faders
              </span>
              <input
                type="checkbox"
                checked={settings.sensitivity.invertMouseWheel}
                onChange={(e) =>
                  onUpdateSensitivity({ invertMouseWheel: e.target.checked })
                }
                className="h-4 w-4 accent-sky-400"
              />
            </label>
          </div>

          {/* Drag Precision & Peak Hold */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="drag-precision"
                className="block text-xs font-semibold text-slate-300"
              >
                Precisão do arraste do fader
              </label>
              <select
                id="drag-precision"
                value={settings.sensitivity.faderDragPrecision}
                onChange={(e) =>
                  onUpdateSensitivity({
                    faderDragPrecision: e.target.value as 'standard' | 'fine',
                  })
                }
                className="w-full rounded-lg bg-[#0B0E13] border border-[#293140] px-3 py-2.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              >
                <option value="standard">Padrão (Direto)</option>
                <option value="fine">Fino (Alta precisão)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="peak-hold"
                className="block text-xs font-semibold text-slate-300"
              >
                Retenção de pico (Peak Hold)
              </label>
              <select
                id="peak-hold"
                value={settings.sensitivity.peakHoldSeconds}
                onChange={(e) =>
                  onUpdateSensitivity({ peakHoldSeconds: Number(e.target.value) })
                }
                className="w-full rounded-lg bg-[#0B0E13] border border-[#293140] px-3 py-2.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              >
                <option value={1.5}>1.5 segundos</option>
                <option value={2.5}>2.5 segundos</option>
                <option value={4.0}>4.0 segundos</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Preferências Visuais & Atalhos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-lg border border-[#232934] bg-[#12161D] p-5 space-y-4">
          <div className="border-b border-[#1E242E] pb-3">
            <h2 className="text-base font-semibold text-slate-100">
              Preferências Visuais
            </h2>
          </div>

          <div className="space-y-2.5">
            <label className="flex items-center justify-between rounded-lg bg-[#0B0E13] border border-[#232934] px-3.5 py-2.5 cursor-pointer">
              <span className="text-sm text-slate-200">
                Exibir escala de decibéis ao lado dos faders
              </span>
              <input
                type="checkbox"
                checked={settings.visuals.showDbScale}
                onChange={(e) =>
                  onUpdateVisuals({ showDbScale: e.target.checked })
                }
                className="h-4 w-4 accent-sky-400"
              />
            </label>

            <label className="flex items-center justify-between rounded-lg bg-[#0B0E13] border border-[#232934] px-3.5 py-2.5 cursor-pointer">
              <span className="text-sm text-slate-200">
                Exibir status de sinal (OK / ALTO / CLIP) nos canais
              </span>
              <input
                type="checkbox"
                checked={settings.visuals.showSignalBadgesOnStrips}
                onChange={(e) =>
                  onUpdateVisuals({
                    showSignalBadgesOnStrips: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-sky-400"
              />
            </label>

            <label className="flex items-center justify-between rounded-lg bg-[#0B0E13] border border-[#232934] px-3.5 py-2.5 cursor-pointer">
              <span className="text-sm text-slate-200">
                Destacar faixa do canal quando SOLO estiver ativo
              </span>
              <input
                type="checkbox"
                checked={settings.visuals.highlightSoloChannels}
                onChange={(e) =>
                  onUpdateVisuals({ highlightSoloChannels: e.target.checked })
                }
                className="h-4 w-4 accent-sky-400"
              />
            </label>

            <label className="flex items-center justify-between rounded-lg bg-[#0B0E13] border border-[#232934] px-3.5 py-2.5 cursor-pointer">
              <span className="text-sm text-slate-200">
                Altura compacta dos faders (telas menores)
              </span>
              <input
                type="checkbox"
                checked={settings.visuals.compactMeters}
                onChange={(e) =>
                  onUpdateVisuals({ compactMeters: e.target.checked })
                }
                className="h-4 w-4 accent-sky-400"
              />
            </label>

            <div className="pt-1 space-y-1.5">
              <label
                htmlFor="default-bank"
                className="block text-xs font-semibold text-slate-300"
              >
                Visualização padrão de grupos ao abrir
              </label>
              <select
                id="default-bank"
                value={settings.visuals.defaultBank}
                onChange={(e) =>
                  onUpdateVisuals({
                    defaultBank: e.target.value as BankSelection,
                  })
                }
                className="w-full rounded-lg bg-[#0B0E13] border border-[#293140] px-3 py-2.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              >
                <option value="group-1">Grupo 1 (CH1–CH8)</option>
                <option value="group-2">Grupo 2 (CH9–CH16)</option>
                <option value="group-3">Grupo 3 (CH17–CH24)</option>
                <option value="all">Todos os 24 canais (3 grupos de 8)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Shortcuts Summary Card */}
        <section className="rounded-lg border border-[#232934] bg-[#12161D] p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="border-b border-[#1E242E] pb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-100">
                Configuração dos Atalhos
              </h2>
              <span className="text-xs font-mono-tabular text-slate-400">
                {settings.shortcuts.filter((s) => s.enabled).length} ativos
              </span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Personalize combinações de teclado para alternar entre grupos de 8 canais, silenciar canais individuais ou MAIN, limpar SOLOs e ajustar volumes sem usar o mouse.
            </p>

            <div className="space-y-1.5 pt-1">
              {settings.shortcuts.slice(0, 5).map((sc) => (
                <div
                  key={sc.id}
                  className="flex items-center justify-between rounded bg-[#0B0E13] border border-[#1E242E] px-3 py-2 text-xs"
                >
                  <span className="text-slate-300 truncate pr-2">
                    {sc.description || sc.action}
                  </span>
                  <kbd className="font-mono-tabular font-semibold text-sky-300 shrink-0">
                    {sc.combo}
                  </kbd>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateView('shortcuts')}
            className="w-full py-2.5 px-4 rounded-lg bg-[#1B212C] border border-[#2D3646] text-sm font-semibold text-slate-100 hover:border-sky-400/60 transition-colors"
          >
            Gerenciar Todos os Atalhos
          </button>
        </section>
      </div>
    </div>
  );
};
