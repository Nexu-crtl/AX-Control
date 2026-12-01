import React, { useState } from 'react';
import { Pause, Play, RotateCcw, Zap } from 'lucide-react';
import { MixerSnapshot, SignalClassification } from '../types/mixer';
import {
  formatDb,
  formatMeterDb,
  getSignalLabel,
  meterDbToPercent,
} from '../utils/audioMath';

interface MonitoringViewProps {
  snapshot: MixerSnapshot;
  onToggleSimulation: (running: boolean) => void;
  onResetClip: () => void;
  onTriggerPeakTest: (channelId: number) => void;
}

type SignalFilter = 'all' | SignalClassification;

export const MonitoringView: React.FC<MonitoringViewProps> = ({
  snapshot,
  onToggleSimulation,
  onResetClip,
  onTriggerPeakTest,
}) => {
  const [filter, setFilter] = useState<SignalFilter>('all');

  const counts = snapshot.channels.reduce(
    (acc, ch) => {
      acc[ch.signalStatus] += 1;
      return acc;
    },
    { low: 0, adequate: 0, high: 0, clipping: 0 } as Record<
      SignalClassification,
      number
    >
  );

  const filteredChannels =
    filter === 'all'
      ? snapshot.channels
      : snapshot.channels.filter((c) => c.signalStatus === filter);

  const badgeColors: Record<SignalClassification, string> = {
    low: 'text-sky-400 bg-sky-500/10 border-sky-500/30',
    adequate: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    high: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
    clipping: 'text-red-400 bg-red-500/15 border-red-500/45',
  };

  const barColors: Record<SignalClassification, string> = {
    low: 'bg-sky-500',
    adequate: 'bg-emerald-500',
    high: 'bg-amber-400',
    clipping: 'bg-red-500',
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-6 space-y-6">
      {/* Header & Honest Simulation Notice */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#232934] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">
            Monitoramento de Sinal
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {snapshot.isSimulatedData
              ? 'Modo Demonstração ativo: os níveis exibidos abaixo são simulados localmente para testes visuais e não representam leitura real da mesa DUONN Axios 24.'
              : 'Modo de espera de rede local: sem conexão ativa com a mesa física.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {snapshot.mode === 'demo' && (
            <>
              <button
                type="button"
                onClick={() => onToggleSimulation(!snapshot.simulationRunning)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#171C24] border border-[#2C3545] text-slate-100 hover:border-sky-400/60 transition-colors"
              >
                {snapshot.simulationRunning ? (
                  <>
                    <Pause className="w-3.5 h-3.5 text-amber-400" />
                    Pausar Simulação
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-emerald-400" />
                    Retomar Simulação
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onTriggerPeakTest(1)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#171C24] border border-[#2C3545] text-slate-100 hover:border-amber-400/60 transition-colors"
              >
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                Simular Pico (CH1)
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onResetClip}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-red-500/10 border border-red-500/35 text-red-300 hover:bg-red-500/20 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Limpar Alertas de Clipping
          </button>
        </div>
      </div>

      {/* 4 Signal State Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-[#232934] bg-[#12161D] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-sky-400">
              Sinal baixo
            </span>
            <span className="text-xs font-mono-tabular text-slate-500">
              &lt; -34 dBFS
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-100">
            {counts.low} canais
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Entrada sem sinal relevante ou ganho reduzido.
          </p>
        </div>

        <div className="rounded-lg border border-[#232934] bg-[#12161D] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-400">
              Sinal adequado
            </span>
            <span className="text-xs font-mono-tabular text-slate-500">
              -34 a -6 dBFS
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-100">
            {counts.adequate} canais
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Faixa nominal com boa margem dinâmica (headroom).
          </p>
        </div>

        <div className="rounded-lg border border-[#232934] bg-[#12161D] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-400">
              Sinal elevado
            </span>
            <span className="text-xs font-mono-tabular text-slate-500">
              -6 a -0.6 dBFS
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-100">
            {counts.high} canais
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Próximo ao limite digital; atenção a picos súbitos.
          </p>
        </div>

        <div className="rounded-lg border border-[#232934] bg-[#12161D] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-red-400">
              Possível clipping
            </span>
            <span className="text-xs font-mono-tabular text-slate-500">
              &ge; -0.6 dBFS
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold font-mono-tabular text-slate-100">
            {counts.clipping} canais
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Saturação ou pico crítico detectado (alerta retido).
          </p>
        </div>
      </div>

      {/* MASTER L & MASTER R Independent Bus Monitoring */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-lg border border-[#2D3646] bg-[#131820] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                MASTER L — Sistema de Retorno
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Fader:{' '}
                <span className="font-mono-tabular text-slate-200">
                  {formatDb(snapshot.main.faderLeftDb)}
                </span>
                {' · '}
                Estado: {snapshot.main.mutedLeft ? 'Mutado' : 'Ativo'}
              </p>
            </div>
            <span
              className={`px-2 py-0.5 text-xs font-semibold rounded border ${
                badgeColors[snapshot.main.signalStatusLeft]
              }`}
            >
              {getSignalLabel(snapshot.main.signalStatusLeft)}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="w-4 text-xs font-mono-tabular text-slate-400">L</span>
            <div className="flex-1 h-3.5 rounded bg-[#080A0D] border border-[#1E242E] overflow-hidden">
              <div
                style={{ width: `${meterDbToPercent(snapshot.main.meterLeftDb)}%` }}
                className={`h-full transition-all duration-75 ${
                  barColors[snapshot.main.signalStatusLeft]
                }`}
              />
            </div>
            <span className="w-16 text-right text-xs font-mono-tabular text-slate-300">
              {formatMeterDb(snapshot.main.meterLeftDb)} dBFS
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-[#2D3646] bg-[#131820] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                MASTER R — Caixas Principais
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Fader:{' '}
                <span className="font-mono-tabular text-slate-200">
                  {formatDb(snapshot.main.faderRightDb)}
                </span>
                {' · '}
                Estado: {snapshot.main.mutedRight ? 'Mutado' : 'Ativo'}
              </p>
            </div>
            <span
              className={`px-2 py-0.5 text-xs font-semibold rounded border ${
                badgeColors[snapshot.main.signalStatusRight]
              }`}
            >
              {getSignalLabel(snapshot.main.signalStatusRight)}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="w-4 text-xs font-mono-tabular text-slate-400">R</span>
            <div className="flex-1 h-3.5 rounded bg-[#080A0D] border border-[#1E242E] overflow-hidden">
              <div
                style={{ width: `${meterDbToPercent(snapshot.main.meterRightDb)}%` }}
                className={`h-full transition-all duration-75 ${
                  barColors[snapshot.main.signalStatusRight]
                }`}
              />
            </div>
            <span className="w-16 text-right text-xs font-mono-tabular text-slate-300">
              {formatMeterDb(snapshot.main.meterRightDb)} dBFS
            </span>
          </div>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#11151C] p-1 border border-[#232934]">
          {(
            [
              { id: 'all', label: 'Todos (24)' },
              { id: 'clipping', label: `Possível clipping (${counts.clipping})` },
              { id: 'high', label: `Sinal elevado (${counts.high})` },
              { id: 'adequate', label: `Sinal adequado (${counts.adequate})` },
              { id: 'low', label: `Sinal baixo (${counts.low})` },
            ] as { id: SignalFilter; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === item.id
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Channels Monitoring Grid */}
      {filteredChannels.length === 0 ? (
        <div className="rounded-lg border border-[#232934] bg-[#12161D] p-10 text-center">
          <p className="text-sm text-slate-300">
            Nenhum canal está classificado neste estado no momento.
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="mt-3 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1B212C] border border-[#2D3646] text-slate-100 hover:border-sky-400"
          >
            Mostrar todos os 24 canais
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredChannels.map((ch) => {
            const pct = meterDbToPercent(ch.meterDb);
            const peakPct = meterDbToPercent(ch.peakHoldDb);

            return (
              <div
                key={ch.id}
                className="rounded-lg border border-[#232934] bg-[#12161D] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-tabular text-xs font-bold text-sky-400">
                      {ch.code}
                    </span>
                    <span className="truncate text-sm font-medium text-slate-100">
                      {ch.label}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded border shrink-0 ${
                      badgeColors[ch.signalStatus]
                    }`}
                  >
                    {getSignalLabel(ch.signalStatus)}
                  </span>
                </div>

                {/* Horizontal LED-style bar with peak tick */}
                <div className="relative h-3.5 w-full rounded bg-[#080A0D] border border-[#1E242E] overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full transition-all duration-75 ${
                      barColors[ch.signalStatus]
                    }`}
                  />
                  {peakPct > 2 && (
                    <div
                      style={{ left: `${Math.min(99, peakPct)}%` }}
                      className="absolute top-0 bottom-0 w-[2px] bg-white/90"
                    />
                  )}
                </div>

                <div className="flex items-center justify-between text-xs font-mono-tabular text-slate-400">
                  <span>
                    Nível: <strong className="text-slate-200">{formatMeterDb(ch.meterDb)} dBFS</strong>
                  </span>
                  <span>
                    Pico: <strong className="text-slate-200">{formatMeterDb(ch.peakHoldDb)} dBFS</strong>
                  </span>
                  <span>
                    Fader: <strong className="text-slate-200">{formatDb(ch.faderDb)}</strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
