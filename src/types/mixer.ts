export type AppView = 'console' | 'monitoring' | 'shortcuts' | 'settings' | 'developer';

export type BankSelection = 'group-1' | 'group-2' | 'group-3' | 'all';

export type SignalClassification = 'low' | 'adequate' | 'high' | 'clipping';

export type ConnectionMode = 'demo' | 'network_standby';

export type ConnectionStatus =
  | 'demo_active'
  | 'standby_unconfigured'
  | 'connecting_unavailable'
  | 'disconnected';

export interface ChannelState {
  id: number; // 1..24
  code: string; // CH1..CH24
  label: string; // Custom scribble strip label
  faderDb: number; // -80 (effectively -Inf) to +10.0
  muted: boolean;
  solo: boolean;
  meterDb: number; // Simulated/future input meter in dBFS (-72..0)
  peakHoldDb: number; // Peak hold in dBFS
  clipped: boolean; // Latched clipping warning
  signalStatus: SignalClassification;
}

export interface MainBusState {
  faderLeftDb: number; // -80 to +10.0 (MASTER L - Retorno)
  faderRightDb: number; // -80 to +10.0 (MASTER R - Caixas Principais)
  mutedLeft: boolean;
  mutedRight: boolean;
  muted: boolean; // Master mute (true quando ambos L e R estão mutados)
  meterLeftDb: number;
  meterRightDb: number;
  peakLeftDb: number;
  peakRightDb: number;
  clippedLeft: boolean;
  clippedRight: boolean;
  clipped: boolean;
  signalStatusLeft: SignalClassification;
  signalStatusRight: SignalClassification;
  signalStatus: SignalClassification;
}

export interface MixerSnapshot {
  mode: ConnectionMode;
  status: ConnectionStatus;
  ipAddress: string;
  simulationRunning: boolean;
  isSimulatedData: boolean;
  channels: ChannelState[];
  main: MainBusState;
  lastUpdatedAt: number;
}

export interface SensitivitySettings {
  wheelStepDb: number; // Normal mouse wheel step in dB (e.g., 1.0)
  fineWheelStepDb: number; // Shift + mouse wheel step in dB (e.g., 0.2)
  enableMouseWheel: boolean;
  invertMouseWheel: boolean;
  faderDragPrecision: 'standard' | 'fine';
  peakHoldSeconds: number;
}

export interface VisualPreferences {
  showDbScale: boolean;
  showSignalBadgesOnStrips: boolean;
  defaultBank: BankSelection;
  compactMeters: boolean;
  highlightSoloChannels: boolean;
}

export type ShortcutActionType =
  | 'toggle_channel_mute'
  | 'toggle_channel_solo'
  | 'toggle_main_mute'
  | 'clear_all_solo'
  | 'select_bank_1'
  | 'select_bank_2'
  | 'select_bank_3'
  | 'select_bank_all'
  | 'selected_channel_up'
  | 'selected_channel_down'
  | 'selected_channel_unity'
  | 'main_up'
  | 'main_down'
  | 'main_left_up'
  | 'main_left_down'
  | 'main_right_up'
  | 'main_right_down'
  | 'main_unity_all'
  | 'reset_clip_indicators';

export interface ShortcutBinding {
  id: string;
  combo: string; // Normalized string e.g. "Alt+M", "Ctrl+Shift+1"
  action: ShortcutActionType;
  channelId?: number; // 1..24 for channel-specific actions
  enabled: boolean;
  description?: string;
}

export interface MixerAppSettings {
  ipAddress: string;
  sensitivity: SensitivitySettings;
  visuals: VisualPreferences;
  shortcuts: ShortcutBinding[];
}
