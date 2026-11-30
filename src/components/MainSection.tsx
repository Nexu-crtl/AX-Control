import React from 'react';
import {
  MainBusState,
  SensitivitySettings,
  VisualPreferences,
} from '../types/mixer';
import { formatDb, getSignalLabel } from '../utils/audioMath';
import { SignalMeter } from './SignalMeter';
import { VerticalFader } from './VerticalFader';

interface MainSectionProps {
  main: MainBusState;
  isSimulated: boolean;
  sensitivity: SensitivitySettings;
  visuals: VisualPreferences;
  activeSoloCount: number;
  onChangeFader: (db: number) => void;
  onAdjustFader: (deltaDb: number) => void;
  onToggleMute: () => void;
  onClearAllSolo: () => void;
  onResetClip: () => void;
}

export const MainSection: React.FC<MainSectionProps> = ({
  main,
  isSimulated,
  sensitivity,
  visuals,
  activeSoloCount,
  onChangeFader,
  onAdjustFader,
  onToggleMute,
  onClearAllSolo,
  onResetClip,
}) => {
  const signalColorClass = {
    low: 'text-sky-400 border-sky-500/30 bg-sky-500/10',
    adequate: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
    high: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
    clipping: 'text-red-400 border-red-500/40 bg-red-500/15',
  }[main.signalStatus];

  return (
    <aside
      aria-label="Seção de Saída Principal MAIN"
      className="flex flex-col justify-between rounded-lg border border-[#2D3646] bg-[#141922] p-3.5 select-none"
    >
      {/* Header */}
      <div>
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#232934]">
          <div>
            <h2 className="text-sm font-bold tracking-wide text-slate-100">
              MAIN
            </h2>
            <p className="text-[11px] text-slate-400">Saída Principal L/R</p>
          </div>
          <button
            type="button"
            onClick={onChangeFader.bind(null, 0)}
            title="Definir MAIN em 0.0 dB"
            className="px-2 py-1 text-[11px] font-mono-tabular font-medium text-slate-300 bg-[#0D1016] border border-[#242B36] rounded hover:border-sky-400/60 hover:text-sky-300 transition-colors"
          >
            0 dB
          </button>
        </div>

        {/* Signal Monitoring Indicator */}
        <div className="my-2.5 flex items-center justify-between gap-2">
          <span
            className={`w-full text-center px-2 py-1 text-[11px] font-medium rounded border ${signalColorClass}`}
          >
            {getSignalLabel(main.signalStatus)}
          </span>
        </div>

        {/* Master MUTE Button */}
        <button
          type="button"
          onClick={onToggleMute}
          aria-pressed={main.muted}
          className={`w-full min-h-[44px] rounded font-bold text-sm tracking-wide transition-colors border mb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            main.muted
              ? 'bg-red-600 text-white border-red-400 shadow-[0_0_16px_rgba(220,38,38,0.45)]'
              : 'bg-[#1D232E] text-slate-200 border-[#313A4B] hover:bg-[#252D3B] hover:text-white'
          }`}
        >
          {main.muted ? 'MAIN MUTADO' : 'MUTE MAIN'}
        </button>
      </div>

      {/* Stereo L/R Meter + Master Vertical Fader */}
      <div
        className={`flex items-stretch justify-center gap-3 py-3 px-2 rounded bg-[#0B0E13] border border-[#1E2530] ${
          visuals.compactMeters ? 'h-56' : 'h-72'
        }`}
      >
        <VerticalFader
          valueDb={main.faderDb}
          onChangeDb={onChangeFader}
          onAdjustDb={onAdjustFader}
          enableMouseWheel={sensitivity.enableMouseWheel}
          invertMouseWheel={sensitivity.invertMouseWheel}
          wheelStepDb={sensitivity.wheelStepDb}
          fineWheelStepDb={sensitivity.fineWheelStepDb}
          dragPrecision={sensitivity.faderDragPrecision}
          showScale={true}
          isMain={true}
          heightClass="h-full"
          ariaLabel="Volume Saída Principal MAIN"
        />

        {/* Stereo Dual Meter (L / R) */}
        <div className="flex flex-col items-center gap-1 py-1">
          <div className="flex flex-1 items-stretch gap-1.5">
            <SignalMeter
              meterDb={main.meterLeftDb}
              peakHoldDb={main.peakLeftDb}
              clipped={main.clipped}
              isSimulated={isSimulated}
              widthClass="w-3"
            />
            <SignalMeter
              meterDb={main.meterRightDb}
              peakHoldDb={main.peakRightDb}
              clipped={main.clipped}
              isSimulated={isSimulated}
              widthClass="w-3"
            />
          </div>
          <div className="flex items-center justify-between w-full px-0.5 text-[9px] font-mono-tabular text-slate-500">
            <span>L</span>
            <span>R</span>
          </div>
        </div>
      </div>

      {/* Current dB Value & Utility Controls */}
      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between rounded bg-[#090B0E] border border-[#222936] px-3 py-2">
          <span className="text-xs font-medium text-slate-400">Saída</span>
          <span
            className={`text-sm font-bold font-mono-tabular ${
              main.muted
                ? 'text-red-400'
                : main.faderDb > 0
                  ? 'text-amber-300'
                  : 'text-sky-300'
            }`}
          >
            {formatDb(main.faderDb)}
          </span>
        </div>

        {(activeSoloCount > 0 || main.clipped) && (
          <div className="grid grid-cols-1 gap-1.5 pt-1">
            {activeSoloCount > 0 && (
              <button
                type="button"
                onClick={onClearAllSolo}
                className="w-full py-2 px-2.5 text-xs font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/40 rounded hover:bg-amber-500/20 transition-colors"
              >
                Limpar SOLO ({activeSoloCount})
              </button>
            )}
            {main.clipped && (
              <button
                type="button"
                onClick={onResetClip}
                className="w-full py-1.5 px-2.5 text-xs font-semibold text-red-300 bg-red-500/10 border border-red-500/40 rounded hover:bg-red-500/20 transition-colors"
              >
                Limpar Clipping
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
