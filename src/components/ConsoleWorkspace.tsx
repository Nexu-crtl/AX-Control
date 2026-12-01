import React from 'react';
import {
  BankSelection,
  ChannelState,
  MainBusState,
  MixerSnapshot,
  SensitivitySettings,
  VisualPreferences,
} from '../types/mixer';
import { ChannelStrip } from './ChannelStrip';
import { MainSection } from './MainSection';

interface ConsoleWorkspaceProps {
  snapshot: MixerSnapshot;
  activeBank: BankSelection;
  selectedChannelId: number;
  shiftPressed: boolean;
  sensitivity: SensitivitySettings;
  visuals: VisualPreferences;
  onSelectBank: (bank: BankSelection) => void;
  onSelectChannel: (channelId: number) => void;
  onChangeChannelFader: (channelId: number, db: number) => void;
  onAdjustChannelFader: (channelId: number, deltaDb: number) => void;
  onToggleChannelMute: (channelId: number) => void;
  onToggleChannelSolo: (channelId: number) => void;
  onUpdateChannelLabel: (channelId: number, label: string) => void;
  onChangeMainLeftFader: (db: number) => void;
  onAdjustMainLeftFader: (deltaDb: number) => void;
  onChangeMainRightFader: (db: number) => void;
  onAdjustMainRightFader: (deltaDb: number) => void;
  onToggleMainLeftMute: () => void;
  onToggleMainRightMute: () => void;
  onToggleMainMute: () => void;
  onResetBothMains: () => void;
  onClearAllSolo: () => void;
  onResetClip: () => void;
}

const BANK_TABS: { id: BankSelection; label: string; range: string }[] = [
  { id: 'group-1', label: 'Grupo 1', range: 'CH1–CH8' },
  { id: 'group-2', label: 'Grupo 2', range: 'CH9–CH16' },
  { id: 'group-3', label: 'Grupo 3', range: 'CH17–CH24' },
  { id: 'all', label: 'Todos', range: '24 Canais' },
];

export const ConsoleWorkspace: React.FC<ConsoleWorkspaceProps> = ({
  snapshot,
  activeBank,
  selectedChannelId,
  shiftPressed,
  sensitivity,
  visuals,
  onSelectBank,
  onSelectChannel,
  onChangeChannelFader,
  onAdjustChannelFader,
  onToggleChannelMute,
  onToggleChannelSolo,
  onUpdateChannelLabel,
  onChangeMainLeftFader,
  onAdjustMainLeftFader,
  onChangeMainRightFader,
  onAdjustMainRightFader,
  onToggleMainLeftMute,
  onToggleMainRightMute,
  onToggleMainMute,
  onResetBothMains,
  onClearAllSolo,
  onResetClip,
}) => {
  const activeSoloCount = snapshot.channels.filter((c) => c.solo).length;
  const anyClipped =
    snapshot.main.clipped || snapshot.channels.some((c) => c.clipped);

  const groups: { title: string; channels: ChannelState[] }[] = [
    { title: 'Grupo 1 · CH1 a CH8', channels: snapshot.channels.slice(0, 8) },
    { title: 'Grupo 2 · CH9 a CH16', channels: snapshot.channels.slice(8, 16) },
    { title: 'Grupo 3 · CH17 a CH24', channels: snapshot.channels.slice(16, 24) },
  ];

  const visibleGroups =
    activeBank === 'group-1'
      ? [groups[0]]
      : activeBank === 'group-2'
        ? [groups[1]]
        : activeBank === 'group-3'
          ? [groups[2]]
          : groups;

  const selectedChannel = snapshot.channels.find((c) => c.id === selectedChannelId);

  return (
    <div className="mx-auto max-w-[1680px] px-4 sm:px-6 py-4 space-y-4">
      {/* Workspace Toolbar: Bank Selection + Demo Notice + Live Modifiers */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-lg border border-[#232934] bg-[#11151C] px-4 py-3">
        {/* Bank Selector Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Grupos de 8 canais"
            className="inline-flex items-center gap-1 rounded-lg bg-[#0A0C10] p-1 border border-[#1E242E]"
          >
            {BANK_TABS.map((tab) => {
              const active = activeBank === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectBank(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    active
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-[#171C24]'
                  }`}
                >
                  {tab.label} ({tab.range})
                </button>
              );
            })}
          </div>

          {selectedChannel && (
            <span className="text-xs text-slate-400 whitespace-nowrap">
              Selecionado:{' '}
              <strong className="font-mono-tabular text-slate-200">
                {selectedChannel.code}
              </strong>{' '}
              · {selectedChannel.label}
            </span>
          )}
        </div>

        {/* Right Side: Shift Fine-Control Feedback, Utilities & Demo Transparency */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          {shiftPressed && (
            <span className="font-semibold text-sky-400 font-mono-tabular">
              Ajuste fino ativo (SHIFT · ±{sensitivity.fineWheelStepDb.toFixed(1)} dB)
            </span>
          )}

          {activeSoloCount > 0 && (
            <button
              type="button"
              onClick={onClearAllSolo}
              className="px-2.5 py-1.5 font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/35 rounded hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0"
            >
              Limpar SOLO ({activeSoloCount})
            </button>
          )}

          {anyClipped && (
            <button
              type="button"
              onClick={onResetClip}
              className="px-2.5 py-1.5 font-semibold text-red-300 bg-red-500/10 border border-red-500/35 rounded hover:bg-red-500/20 transition-colors whitespace-nowrap shrink-0"
            >
              Limpar Clipping
            </button>
          )}

          <div className="flex items-center gap-2 text-slate-400">
            <span>DUONN Axios 24</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-300/90 font-medium">
              {snapshot.isSimulatedData
                ? 'Demonstração (medidores simulados)'
                : 'Aguardando rede Wi-Fi local'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Console Layout: 24 Channels (groups of 8) + MASTER L/R Output */}
      <div className="flex flex-col xl:flex-row items-stretch gap-4">
        {/* Channel Banks Area */}
        <div className="flex-1 min-w-0 space-y-5">
          {visibleGroups.map((group) => (
            <div
              key={group.title}
              className="rounded-lg border border-[#212732] bg-[#0F1319] p-3"
            >
              <div className="mb-2.5 flex items-center justify-between px-1">
                <h2 className="text-xs font-semibold text-slate-300 tracking-wide">
                  {group.title}
                </h2>
                <span className="text-[11px] text-slate-500">
                  Rodinha do mouse altera volume · SHIFT para ajuste fino · Duplo clique = 0 dB
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                {group.channels.map((channel) => (
                  <ChannelStrip
                    key={channel.id}
                    channel={channel}
                    isSelected={channel.id === selectedChannelId}
                    isSimulated={snapshot.isSimulatedData}
                    sensitivity={sensitivity}
                    visuals={visuals}
                    onSelect={onSelectChannel}
                    onChangeFader={onChangeChannelFader}
                    onAdjustFader={onAdjustChannelFader}
                    onToggleMute={onToggleChannelMute}
                    onToggleSolo={onToggleChannelSolo}
                    onUpdateLabel={onUpdateChannelLabel}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Dedicated MASTER L/R Section */}
        <div className="w-full xl:w-[285px] shrink-0">
          <div className="xl:sticky xl:top-[76px]">
            <MainSection
              main={snapshot.main as MainBusState}
              isSimulated={snapshot.isSimulatedData}
              sensitivity={sensitivity}
              visuals={visuals}
              activeSoloCount={activeSoloCount}
              onChangeLeftFader={onChangeMainLeftFader}
              onAdjustLeftFader={onAdjustMainLeftFader}
              onChangeRightFader={onChangeMainRightFader}
              onAdjustRightFader={onAdjustMainRightFader}
              onToggleLeftMute={onToggleMainLeftMute}
              onToggleRightMute={onToggleMainRightMute}
              onToggleMasterMute={onToggleMainMute}
              onResetBothToUnity={onResetBothMains}
              onClearAllSolo={onClearAllSolo}
              onResetClip={onResetClip}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
