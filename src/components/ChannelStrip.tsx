import React, { useState } from 'react';
import { Pencil, Check } from 'lucide-react';
import {
  ChannelState,
  SensitivitySettings,
  VisualPreferences,
} from '../types/mixer';
import { formatDb, getSignalShortLabel } from '../utils/audioMath';
import { SignalMeter } from './SignalMeter';
import { VerticalFader } from './VerticalFader';

interface ChannelStripProps {
  channel: ChannelState;
  isSelected: boolean;
  isSimulated: boolean;
  sensitivity: SensitivitySettings;
  visuals: VisualPreferences;
  onSelect: (channelId: number) => void;
  onChangeFader: (channelId: number, db: number) => void;
  onAdjustFader: (channelId: number, deltaDb: number) => void;
  onToggleMute: (channelId: number) => void;
  onToggleSolo: (channelId: number) => void;
  onUpdateLabel: (channelId: number, label: string) => void;
}

export const ChannelStrip: React.FC<ChannelStripProps> = ({
  channel,
  isSelected,
  isSimulated,
  sensitivity,
  visuals,
  onSelect,
  onChangeFader,
  onAdjustFader,
  onToggleMute,
  onToggleSolo,
  onUpdateLabel,
}) => {
  const [editingLabel, setEditingLabel] = useState(false);
  const [draftLabel, setDraftLabel] = useState(channel.label);

  const commitLabel = () => {
    const trimmed = draftLabel.trim();
    onUpdateLabel(channel.id, trimmed.length > 0 ? trimmed : channel.code);
    setEditingLabel(false);
  };

  const handleStartEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDraftLabel(channel.label);
    setEditingLabel(true);
  };

  const signalBadgeStyles = {
    low: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
    adequate: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
    high: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
    clipping: 'text-red-400 bg-red-500/15 border-red-500/40',
  }[channel.signalStatus];

  const isHighlightedSolo = visuals.highlightSoloChannels && channel.solo;

  return (
    <section
      aria-label={`Canal ${channel.code}: ${channel.label}`}
      onClick={() => onSelect(channel.id)}
      className={`flex flex-col justify-between rounded-lg border p-2.5 transition-colors select-none ${
        isHighlightedSolo
          ? 'bg-[#191A16] border-amber-500/60'
          : isSelected
            ? 'bg-[#181D26] border-sky-500/60'
            : 'bg-[#13171E] border-[#232934] hover:border-[#2E3645]'
      }`}
    >
      {/* Top Header: CH1..CH24 + Signal Status */}
      <div className="flex items-center justify-between gap-1 pb-2 border-b border-[#1E242E]">
        <span
          className={`text-xs font-bold font-mono-tabular tracking-tight ${
            isSelected ? 'text-sky-400' : 'text-slate-200'
          }`}
        >
          {channel.code}
        </span>

        {visuals.showSignalBadgesOnStrips && (
          <span
            title={
              isSimulated
                ? `Status de sinal (Simulado): ${getSignalShortLabel(channel.signalStatus)}`
                : `Status de sinal: ${getSignalShortLabel(channel.signalStatus)}`
            }
            className={`px-1.5 py-0.5 text-[10px] font-semibold font-mono-tabular rounded border ${signalBadgeStyles}`}
          >
            {getSignalShortLabel(channel.signalStatus)}
          </span>
        )}
      </div>

      {/* Scribble Strip: Editable Custom Channel Name */}
      <div className="my-2">
        {editingLabel ? (
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <input
              type="text"
              autoFocus
              maxLength={22}
              value={draftLabel}
              onChange={(e) => setDraftLabel(e.target.value)}
              onBlur={commitLabel}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitLabel();
                if (e.key === 'Escape') setEditingLabel(false);
              }}
              aria-label={`Editar nome do canal ${channel.code}`}
              className="w-full min-w-0 rounded bg-[#0A0C10] border border-sky-400 px-1.5 py-1 text-xs font-medium text-slate-100 focus:outline-none"
            />
            <button
              type="button"
              onClick={commitLabel}
              aria-label="Salvar nome do canal"
              className="p-1 text-emerald-400 hover:text-emerald-300"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleStartEdit}
            title="Clique para personalizar o nome do canal"
            className="group w-full flex items-center justify-between gap-1 rounded bg-[#0D1016] border border-[#222833] px-2 py-1.5 text-left hover:border-slate-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <span className="truncate text-xs font-medium text-slate-200">
              {channel.label || channel.code}
            </span>
            <Pencil className="w-3 h-3 text-slate-500 opacity-0 group-hover:opacity-100 shrink-0 transition-opacity" />
          </button>
        )}
      </div>

      {/* Live Tactile Buttons: MUTE & SOLO */}
      <div className="grid grid-cols-2 gap-1.5 mb-2.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleMute(channel.id);
          }}
          aria-pressed={channel.muted}
          className={`min-h-[40px] rounded font-bold text-xs tracking-wide transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            channel.muted
              ? 'bg-red-600 text-white border-red-400 shadow-[0_0_12px_rgba(220,38,38,0.4)]'
              : 'bg-[#1B2029] text-slate-300 border-[#2C3443] hover:bg-[#232A36] hover:text-white'
          }`}
        >
          MUTE
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSolo(channel.id);
          }}
          aria-pressed={channel.solo}
          className={`min-h-[40px] rounded font-bold text-xs tracking-wide transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            channel.solo
              ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.4)]'
              : 'bg-[#1B2029] text-slate-300 border-[#2C3443] hover:bg-[#232A36] hover:text-white'
          }`}
        >
          SOLO
        </button>
      </div>

      {/* Fader + Visual Signal Level Meter */}
      <div
        className={`flex items-stretch justify-center gap-2 py-2 px-1 rounded bg-[#0C0F14] border border-[#1C222B] ${
          visuals.compactMeters ? 'h-48' : 'h-60'
        }`}
      >
        <VerticalFader
          valueDb={channel.faderDb}
          onChangeDb={(db) => onChangeFader(channel.id, db)}
          onAdjustDb={(delta) => onAdjustFader(channel.id, delta)}
          enableMouseWheel={sensitivity.enableMouseWheel}
          invertMouseWheel={sensitivity.invertMouseWheel}
          wheelStepDb={sensitivity.wheelStepDb}
          fineWheelStepDb={sensitivity.fineWheelStepDb}
          dragPrecision={sensitivity.faderDragPrecision}
          showScale={visuals.showDbScale}
          heightClass="h-full"
          ariaLabel={`Volume ${channel.code} (${channel.label})`}
        />

        <div className="py-1 flex items-stretch">
          <SignalMeter
            meterDb={channel.meterDb}
            peakHoldDb={channel.peakHoldDb}
            clipped={channel.clipped}
            isSimulated={isSimulated}
            compact={visuals.compactMeters}
          />
        </div>
      </div>

      {/* Bottom dB Readout */}
      <div className="mt-2.5 flex items-center justify-between rounded bg-[#0A0C10] border border-[#1E242E] px-2 py-1.5">
        <span className="text-[11px] text-slate-500 font-medium">Nível</span>
        <span
          className={`text-xs font-semibold font-mono-tabular ${
            channel.muted
              ? 'text-red-400'
              : channel.faderDb > 0
                ? 'text-amber-300'
                : 'text-slate-100'
          }`}
        >
          {formatDb(channel.faderDb)}
        </span>
      </div>
    </section>
  );
};
