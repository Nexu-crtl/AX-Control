import {
  MixerAppSettings,
  ShortcutActionType,
  ShortcutBinding,
} from '../types/mixer';

export const DEFAULT_CHANNEL_NAMES: string[] = [
  'Voz Principal',
  'Voz Apoio 1',
  'Voz Apoio 2',
  'Violão',
  'Guitarra L',
  'Guitarra R',
  'Baixo',
  'Teclado L',
  'Teclado R',
  'Bumbo',
  'Caixa',
  'Chimbal',
  'Tom 1',
  'Tom 2',
  'Surdo',
  'Overhead L',
  'Overhead R',
  'Saxofone',
  'Trompete',
  'Percussão',
  'Playback L',
  'Playback R',
  'Microfone Mesa',
  'Reserva',
];

export const DEFAULT_SHORTCUTS: ShortcutBinding[] = [
  {
    id: 'sc-main-mute',
    combo: 'Alt+M',
    action: 'toggle_main_mute',
    enabled: true,
    description: 'Silenciar / reativar saída MAIN',
  },
  {
    id: 'sc-clear-solo',
    combo: 'Alt+C',
    action: 'clear_all_solo',
    enabled: true,
    description: 'Desativar todos os SOLOs',
  },
  {
    id: 'sc-bank-1',
    combo: 'Alt+1',
    action: 'select_bank_1',
    enabled: true,
    description: 'Exibir Grupo 1 (CH1–CH8)',
  },
  {
    id: 'sc-bank-2',
    combo: 'Alt+2',
    action: 'select_bank_2',
    enabled: true,
    description: 'Exibir Grupo 2 (CH9–CH16)',
  },
  {
    id: 'sc-bank-3',
    combo: 'Alt+3',
    action: 'select_bank_3',
    enabled: true,
    description: 'Exibir Grupo 3 (CH17–CH24)',
  },
  {
    id: 'sc-bank-all',
    combo: 'Alt+0',
    action: 'select_bank_all',
    enabled: true,
    description: 'Exibir todos os 24 canais',
  },
  {
    id: 'sc-sel-up',
    combo: 'Shift+Up',
    action: 'selected_channel_up',
    enabled: true,
    description: 'Aumentar volume do canal selecionado',
  },
  {
    id: 'sc-sel-down',
    combo: 'Shift+Down',
    action: 'selected_channel_down',
    enabled: true,
    description: 'Diminuir volume do canal selecionado',
  },
  {
    id: 'sc-reset-clip',
    combo: 'Alt+R',
    action: 'reset_clip_indicators',
    enabled: true,
    description: 'Limpar alertas de clipping',
  },
];

export const SHORTCUT_ACTION_LABELS: Record<ShortcutActionType, string> = {
  toggle_channel_mute: 'Alternar MUTE do canal',
  toggle_channel_solo: 'Alternar SOLO do canal',
  toggle_main_mute: 'Alternar MUTE da saída MASTER (L/R)',
  clear_all_solo: 'Limpar todos os SOLOs',
  select_bank_1: 'Ir para Grupo 1 (CH1–CH8)',
  select_bank_2: 'Ir para Grupo 2 (CH9–CH16)',
  select_bank_3: 'Ir para Grupo 3 (CH17–CH24)',
  select_bank_all: 'Exibir todos os 24 canais',
  selected_channel_up: 'Subir volume do canal selecionado (+1 dB)',
  selected_channel_down: 'Descer volume do canal selecionado (-1 dB)',
  selected_channel_unity: 'Definir canal selecionado em 0.0 dB',
  main_up: 'Subir volume MASTER L e R (+1 dB)',
  main_down: 'Descer volume MASTER L e R (-1 dB)',
  main_left_up: 'Subir volume MASTER L — Retorno (+1 dB)',
  main_left_down: 'Descer volume MASTER L — Retorno (-1 dB)',
  main_right_up: 'Subir volume MASTER R — Principal (+1 dB)',
  main_right_down: 'Descer volume MASTER R — Principal (-1 dB)',
  main_unity_all: 'Redefinir MASTER L e R para 0.0 dB',
  reset_clip_indicators: 'Limpar indicadores de clipping',
};

export function actionRequiresChannel(action: ShortcutActionType): boolean {
  return action === 'toggle_channel_mute' || action === 'toggle_channel_solo';
}

export const DEFAULT_APP_SETTINGS: MixerAppSettings = {
  ipAddress: '192.168.1.100',
  sensitivity: {
    wheelStepDb: 1.0,
    fineWheelStepDb: 0.2,
    enableMouseWheel: true,
    invertMouseWheel: false,
    faderDragPrecision: 'standard',
    peakHoldSeconds: 2.5,
  },
  visuals: {
    showDbScale: true,
    showSignalBadgesOnStrips: true,
    defaultBank: 'group-1',
    compactMeters: false,
    highlightSoloChannels: true,
  },
  shortcuts: DEFAULT_SHORTCUTS,
};
