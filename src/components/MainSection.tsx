import React from 'react';
import {
  MainBusState,
  SensitivitySettings,
  VisualPreferences,
} from '../types/mixer';
import { formatDb, getSignalShortLabel } from '../utils/audioMath';
import { SignalMeter } from './SignalMeter';
import { VerticalFader } from './VerticalFader';

interface MainSectionProps {
  main: MainBusState;
  isSimulated: boolean;
  sensitivity: SensitivitySettings;
  visuals: VisualPreferences;
  activeSoloCount: number;
  onChangeLeftFader: (db: number) => void;
  onAdjustLeftFader: (deltaDb: number) => void;
  onChangeRightFader: (db: number) => void;
  onAdjustRightFader: (deltaDb: number) => void;
  onToggleLeftMute: () => void;
  onToggleRightMute: () => void;
  onToggleMasterMute: () => void;
  onResetBothToUnity: () => void;
  onClearAllSolo: () => void;
  onResetClip: () => void;
}

export const MainSection: React.FC<MainSectionProps> = ({
  main,
  isSimulated,
  sensitivity,
  visuals,
  activeSoloCount,
  onChangeLeftFader,
  onAdjustLeftFader,
  onChangeRightFader,
  onAdjustRightFader,
  onToggleLeftMute,
  onToggleRightMute,
  onToggleMasterMute,
  onResetBothToUnity,
  onClearAllSolo,
  onResetClip,
}) => {
  const signalColorClass = (status: MainBusState['signalStatus']) =>
    ({
      low: 'text-sky-400 border-sky-500/25 bg-sky-500/10',
      adequate: 'text-emerald-400 border-emerald-500/25 bg-emerald-500/10',
      high: 'text-amber-400 border-amber-500/25 bg-amber-500/10',
      clipping: 'text-red-400 border-red-500/40 bg-red-500/15',
    })[status];

  const meterHeightClass = visuals.compactMeters ? 'h-48' : 'h-60';

  return (
    <aside
      aria-label="Seção de Saída Principal MASTER L e MASTER R"
      className="flex flex-col justify-between rounded-lg border border-[#2D3646] bg-[#141922] p-3 select-none"
    >
      {/* Top Header + Reset L/R 0 dB + Master Mute */}
      <div>
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#232934]">
          <div>
            <h2 className="text-sm font-bold tracking-wide text-slate-100">
              MASTER L / R
            </h2>
            <p className="text-[11px] text-slate-400">
              Saídas independentes
            </p>
          </div>
          <button
            type="button"
            onClick={onResetBothToUnity}
            title="Redefinir MASTER L e MASTER R para 0.0 dB"
            className="px-2.5 py-1.5 text-[11px] font-mono-tabular font-semibold text-slate-200 bg-[#0D1016] border border-[#293242] rounded hover:border-sky-400/70 hover:text-sky-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            0 dB (L/R)
          </button>
        </div>

        {/* Global Master Mute */}
        <button
          type="button"
          onClick={onToggleMasterMute}
          aria-pressed={main.muted}
          className={`mt-2.5 w-full min-h-[38px] rounded font-bold text-xs tracking-wide transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            main.muted
              ? 'bg-red-600 text-white border-red-400 shadow-[0_0_14px_rgba(220,38,38,0.45)]'
              : 'bg-[#1D232E] text-slate-200 border-[#313A4B] hover:bg-[#252D3B] hover:text-white'
          }`}
        >
          {main.muted ? 'MASTER L/R MUTADO' : 'MUTE MASTER (L/R)'}
        </button>
      </div>

      {/* Independent MASTER L and MASTER R Dual Strip */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        {/* MASTER L (Retorno) */}
        <div className="flex flex-col rounded-md border border-[#232A36] bg-[#10141B] p-2">
          <div className="flex items-center justify-between gap-1 pb-1.5 border-b border-[#1D232D]">
            <div className="min-w-0">
              <div className="text-[11px] font-bold font-mono-tabular text-sky-300 truncate">
                MASTER L
              </div>
              <div className="text-[10px] text-slate-400 truncate">Retorno</div>
            </div>
            <span
              className={`px-1 py-0.5 text-[9px] font-semibold font-mono-tabular rounded border shrink-0 ${signalColorClass(
                main.signalStatusLeft
              )}`}
            >
              {getSignalShortLabel(main.signalStatusLeft)}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleLeftMute}
            aria-pressed={main.mutedLeft}
            className={`my-2 w-full min-h-[36px] rounded font-bold text-[11px] tracking-wide transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              main.mutedLeft
                ? 'bg-red-600 text-white border-red-400 shadow-[0_0_10px_rgba(220,38,38,0.4)]'
                : 'bg-[#1B2029] text-slate-300 border-[#2C3443] hover:bg-[#232A36] hover:text-white'
            }`}
          >
            {main.mutedLeft ? 'MUTADO' : 'MUTE L'}
          </button>

          <div
            className={`flex items-stretch justify-center gap-1.5 py-2 px-1 rounded bg-[#0A0D12] border border-[#1B212B] ${meterHeightClass}`}
          >
            <VerticalFader
              valueDb={main.faderLeftDb}
              onChangeDb={onChangeLeftFader}
              onAdjustDb={onAdjustLeftFader}
              enableMouseWheel={sensitivity.enableMouseWheel}
              invertMouseWheel={sensitivity.invertMouseWheel}
              wheelStepDb={sensitivity.wheelStepDb}
              fineWheelStepDb={sensitivity.fineWheelStepDb}
              dragPrecision={sensitivity.faderDragPrecision}
              showScale={visuals.showDbScale}
              isMain={true}
              heightClass="h-full"
              ariaLabel="Volume MASTER L (Retorno)"
            />

            <div className="py-1 flex items-stretch">
              <SignalMeter
                meterDb={main.meterLeftDb}
                peakHoldDb={main.peakLeftDb}
                clipped={main.clippedLeft}
                isSimulated={isSimulated}
                compact={visuals.compactMeters}
                widthClass="w-2.5"
              />
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between rounded bg-[#090B0E] border border-[#1E242E] px-1.5 py-1.5">
            <span className="text-[10px] font-medium text-slate-500">L</span>
            <span
              className={`text-xs font-bold font-mono-tabular ${
                main.mutedLeft
                  ? 'text-red-400'
                  : main.faderLeftDb > 0
                    ? 'text-amber-300'
                    : 'text-sky-300'
              }`}
            >
              {formatDb(main.faderLeftDb)}
            </span>
          </div>
        </div>

        {/* MASTER R (Caixas Principais) */}
        <div className="flex flex-col rounded-md border border-[#232A36] bg-[#10141B] p-2">
          <div className="flex items-center justify-between gap-1 pb-1.5 border-b border-[#1D232D]">
            <div className="min-w-0">
              <div className="text-[11px] font-bold font-mono-tabular text-sky-300 truncate">
                MASTER R
              </div>
              <div className="text-[10px] text-slate-400 truncate">Principal</div>
            </div>
            <span
              className={`px-1 py-0.5 text-[9px] font-semibold font-mono-tabular rounded border shrink-0 ${signalColorClass(
                main.signalStatusRight
              )}`}
            >
              {getSignalShortLabel(main.signalStatusRight)}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleRightMute}
            aria-pressed={main.mutedRight}
            className={`my-2 w-full min-h-[36px] rounded font-bold text-[11px] tracking-wide transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              main.mutedRight
                ? 'bg-red-600 text-white border-red-400 shadow-[0_0_10px_rgba(220,38,38,0.4)]'
                : 'bg-[#1B2029] text-slate-300 border-[#2C3443] hover:bg-[#232A36] hover:text-white'
            }`}
          >
            {main.mutedRight ? 'MUTADO' : 'MUTE R'}
          </button>

          <div
            className={`flex items-stretch justify-center gap-1.5 py-2 px-1 rounded bg-[#0A0D12] border border-[#1B212B] ${meterHeightClass}`}
          >
            <VerticalFader
              valueDb={main.faderRightDb}
              onChangeDb={onChangeRightFader}
              onAdjustDb={onAdjustRightFader}
              enableMouseWheel={sensitivity.enableMouseWheel}
              invertMouseWheel={sensitivity.invertMouseWheel}
              wheelStepDb={sensitivity.wheelStepDb}
              fineWheelStepDb={sensitivity.fineWheelStepDb}
              dragPrecision={sensitivity.faderDragPrecision}
              showScale={visuals.showDbScale}
              isMain={true}
              heightClass="h-full"
              ariaLabel="Volume MASTER R (Caixas Principais)"
            />

            <div className="py-1 flex items-stretch">
              <SignalMeter
                meterDb={main.meterRightDb}
                peakHoldDb={main.peakRightDb}
                clipped={main.clippedRight}
                isSimulated={isSimulated}
                compact={visuals.compactMeters}
                widthClass="w-2.5"
              />
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between rounded bg-[#090B0E] border border-[#1E242E] px-1.5 py-1.5">
            <span className="text-[10px] font-medium text-slate-500">R</span>
            <span
              className={`text-xs font-bold font-mono-tabular ${
                main.mutedRight
                  ? 'text-red-400'
                  : main.faderRightDb > 0
                    ? 'text-amber-300'
                    : 'text-sky-300'
              }`}
            >
              {formatDb(main.faderRightDb)}
            </span>
          </div>
        </div>
      </div>

      {/* Utility Actions */}
      {(activeSoloCount > 0 || main.clipped) && (
        <div className="mt-3 grid grid-cols-1 gap-1.5">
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
    </aside>
  );
};
