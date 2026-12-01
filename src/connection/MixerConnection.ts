import {
  ChannelState,
  ConnectionMode,
  ConnectionStatus,
  MainBusState,
  MixerSnapshot,
  SignalClassification,
} from '../types/mixer';
import {
  clampFaderDb,
  classifySignal,
  METER_MAX_DB,
  METER_MIN_DB,
} from '../utils/audioMath';
import { DEFAULT_CHANNEL_NAMES } from '../utils/defaultConfig';

/**
 * Interface preparada para futura integração com o protocolo oficial de rede
 * da mesa digital DUONN Axios 24 via Wi-Fi local.
 *
 * IMPORTANTE: Nenhum endpoint, porta ou comando proprietário foi inventado.
 * Implementações reais devem respeitar exclusivamente a documentação oficial
 * do fabricante, sem alterar firmware ou configurações internas da mesa.
 */
export interface IMixerTransport {
  readonly transportName: string;
  connect(ipAddress: string): Promise<void>;
  disconnect(): Promise<void>;
  sendChannelFader(channelId: number, faderDb: number): void;
  sendChannelMute(channelId: number, muted: boolean): void;
  sendChannelSolo(channelId: number, solo: boolean): void;
  sendChannelLabel(channelId: number, label: string): void;
  sendMainLeftFader?(faderDb: number): void;
  sendMainRightFader?(faderDb: number): void;
  sendMainLeftMute?(muted: boolean): void;
  sendMainRightMute?(muted: boolean): void;
  sendMainFader(faderDb: number): void;
  sendMainMute(muted: boolean): void;
}

type SnapshotListener = (snapshot: MixerSnapshot) => void;

interface ChannelSimProfile {
  baseEnergy: number; // 0..1 baseline input energy
  phase: number;
  speed: number;
  burstChance: number;
}

const INITIAL_FADER_PRESETS_DB = [
  -2.5, -6.0, -8.5, -4.0, -5.5, -5.5, -1.5, -7.0,
  -7.0, 0.0, -2.0, -10.5, -12.0, -12.0, -9.0, -8.0,
  -8.0, -14.0, -18.0, -11.0, -6.5, -6.5, -24.0, -80.0,
];

function createInitialChannels(): ChannelState[] {
  return Array.from({ length: 24 }, (_, idx) => {
    const id = idx + 1;
    const faderDb = INITIAL_FADER_PRESETS_DB[idx] ?? 0;
    return {
      id,
      code: `CH${id}`,
      label: DEFAULT_CHANNEL_NAMES[idx] ?? `Canal ${id}`,
      faderDb,
      muted: id === 24,
      solo: false,
      meterDb: METER_MIN_DB,
      peakHoldDb: METER_MIN_DB,
      clipped: false,
      signalStatus: 'low',
    };
  });
}

function createInitialMain(): MainBusState {
  return {
    faderLeftDb: 0.0,
    faderRightDb: 0.0,
    mutedLeft: false,
    mutedRight: false,
    muted: false,
    meterLeftDb: METER_MIN_DB,
    meterRightDb: METER_MIN_DB,
    peakLeftDb: METER_MIN_DB,
    peakRightDb: METER_MIN_DB,
    clippedLeft: false,
    clippedRight: false,
    clipped: false,
    signalStatusLeft: 'low',
    signalStatusRight: 'low',
    signalStatus: 'low',
  };
}

function createSimProfiles(): ChannelSimProfile[] {
  return Array.from({ length: 24 }, (_, idx) => {
    const presetEnergies = [
      0.72, 0.56, 0.48, 0.61, 0.58, 0.57, 0.76, 0.52,
      0.52, 0.84, 0.78, 0.44, 0.36, 0.34, 0.42, 0.50,
      0.49, 0.30, 0.22, 0.46, 0.66, 0.65, 0.16, 0.08,
    ];
    return {
      baseEnergy: presetEnergies[idx] ?? 0.45,
      phase: idx * 0.85,
      speed: 1.4 + (idx % 5) * 0.45,
      burstChance: idx === 9 || idx === 0 ? 0.045 : 0.015,
    };
  });
}

function worstSignalStatus(
  a: SignalClassification,
  b: SignalClassification
): SignalClassification {
  const rank: Record<SignalClassification, number> = {
    low: 0,
    adequate: 1,
    high: 2,
    clipping: 3,
  };
  return rank[a] >= rank[b] ? a : b;
}

/**
 * Camada independente responsável pela comunicação e estado da mesa DUONN Axios 24.
 * Opera em Modo Demonstração com dados simulados enquanto o driver oficial de rede
 * local Wi-Fi não estiver conectado.
 */
export class MixerConnection {
  private snapshot: MixerSnapshot;
  private listeners: Set<SnapshotListener> = new Set();
  private simProfiles: ChannelSimProfile[] = createSimProfiles();
  private simTimer: number | null = null;
  private peakHoldTimestamps: number[] = Array(24).fill(0);
  private mainPeakTimestampLeft = 0;
  private mainPeakTimestampRight = 0;
  private peakHoldDurationMs = 2500;
  private externalTransport: IMixerTransport | null = null;
  private simTickCount = 0;

  constructor(initialIp = '192.168.1.100') {
    this.snapshot = {
      mode: 'demo',
      status: 'demo_active',
      ipAddress: initialIp,
      simulationRunning: true,
      isSimulatedData: true,
      channels: createInitialChannels(),
      main: createInitialMain(),
      lastUpdatedAt: Date.now(),
    };
  }

  /**
   * Registra uma implementação futura de transporte de rede real para a DUONN Axios 24.
   */
  public registerTransport(transport: IMixerTransport | null): void {
    this.externalTransport = transport;
  }

  public getSnapshot(): MixerSnapshot {
    return this.snapshot;
  }

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    this.snapshot = {
      ...this.snapshot,
      lastUpdatedAt: Date.now(),
    };
    this.listeners.forEach((listener) => listener(this.snapshot));
  }

  public startDemoSimulation(): void {
    if (this.simTimer !== null) return;
    this.snapshot = {
      ...this.snapshot,
      mode: 'demo',
      status: 'demo_active',
      simulationRunning: true,
      isSimulatedData: true,
    };
    this.simTimer = window.setInterval(() => this.tickSimulation(), 90);
    this.emit();
  }

  public stopDemoSimulation(): void {
    if (this.simTimer !== null) {
      window.clearInterval(this.simTimer);
      this.simTimer = null;
    }
    this.snapshot = {
      ...this.snapshot,
      simulationRunning: false,
    };
    this.emit();
  }

  public setSimulationRunning(running: boolean): void {
    if (this.snapshot.mode !== 'demo') return;
    if (running) {
      this.startDemoSimulation();
    } else {
      this.stopDemoSimulation();
    }
  }

  public setPeakHoldSeconds(seconds: number): void {
    this.peakHoldDurationMs = Math.max(500, seconds * 1000);
  }

  public setIpAddress(ipAddress: string): void {
    this.snapshot = {
      ...this.snapshot,
      ipAddress: ipAddress.trim(),
    };
    this.emit();
  }

  /**
   * Alterna entre o Modo Demonstração (simulado) e o modo de espera de rede local.
   * Sem um transporte oficial registrado, não simula conexão real com a mesa.
   */
  public async setConnectionMode(mode: ConnectionMode): Promise<void> {
    if (mode === 'demo') {
      this.snapshot = {
        ...this.snapshot,
        mode: 'demo',
        status: 'demo_active',
        isSimulatedData: true,
      };
      this.startDemoSimulation();
      return;
    }

    if (this.simTimer !== null) {
      window.clearInterval(this.simTimer);
      this.simTimer = null;
    }

    if (this.externalTransport) {
      this.snapshot = {
        ...this.snapshot,
        mode: 'network_standby',
        status: 'connecting_unavailable',
        simulationRunning: false,
        isSimulatedData: false,
      };
      this.emit();
      await this.externalTransport.connect(this.snapshot.ipAddress);
      return;
    }

    const clearedChannels = this.snapshot.channels.map((ch) => ({
      ...ch,
      meterDb: METER_MIN_DB,
      peakHoldDb: METER_MIN_DB,
      clipped: false,
      signalStatus: 'low' as const,
    }));

    this.snapshot = {
      ...this.snapshot,
      mode: 'network_standby',
      status: 'standby_unconfigured',
      simulationRunning: false,
      isSimulatedData: false,
      channels: clearedChannels,
      main: {
        ...this.snapshot.main,
        meterLeftDb: METER_MIN_DB,
        meterRightDb: METER_MIN_DB,
        peakLeftDb: METER_MIN_DB,
        peakRightDb: METER_MIN_DB,
        clippedLeft: false,
        clippedRight: false,
        clipped: false,
        signalStatusLeft: 'low',
        signalStatusRight: 'low',
        signalStatus: 'low',
      },
    };
    this.emit();
  }

  public async testOrAttemptNetworkConnection(): Promise<ConnectionStatus> {
    if (this.externalTransport) {
      await this.externalTransport.connect(this.snapshot.ipAddress);
      return this.snapshot.status;
    }
    return 'standby_unconfigured';
  }

  // --- Controles dos Canais (CH1..CH24) ---

  public setChannelFader(channelId: number, faderDb: number): void {
    const clamped = clampFaderDb(faderDb);
    const channels = this.snapshot.channels.map((ch) =>
      ch.id === channelId ? { ...ch, faderDb: clamped } : ch
    );
    this.snapshot = { ...this.snapshot, channels };
    this.externalTransport?.sendChannelFader(channelId, clamped);
    this.emit();
  }

  public adjustChannelFader(channelId: number, deltaDb: number): void {
    const target = this.snapshot.channels.find((c) => c.id === channelId);
    if (!target) return;
    const base = target.faderDb <= -79.5 && deltaDb > 0 ? -60 : target.faderDb;
    this.setChannelFader(channelId, base + deltaDb);
  }

  public setChannelMute(channelId: number, muted: boolean): void {
    const channels = this.snapshot.channels.map((ch) =>
      ch.id === channelId ? { ...ch, muted } : ch
    );
    this.snapshot = { ...this.snapshot, channels };
    this.externalTransport?.sendChannelMute(channelId, muted);
    this.emit();
  }

  public toggleChannelMute(channelId: number): void {
    const target = this.snapshot.channels.find((c) => c.id === channelId);
    if (!target) return;
    this.setChannelMute(channelId, !target.muted);
  }

  public setChannelSolo(channelId: number, solo: boolean): void {
    const channels = this.snapshot.channels.map((ch) =>
      ch.id === channelId ? { ...ch, solo } : ch
    );
    this.snapshot = { ...this.snapshot, channels };
    this.externalTransport?.sendChannelSolo(channelId, solo);
    this.emit();
  }

  public toggleChannelSolo(channelId: number): void {
    const target = this.snapshot.channels.find((c) => c.id === channelId);
    if (!target) return;
    this.setChannelSolo(channelId, !target.solo);
  }

  public clearAllSolo(): void {
    const channels = this.snapshot.channels.map((ch) =>
      ch.solo ? { ...ch, solo: false } : ch
    );
    this.snapshot = { ...this.snapshot, channels };
    this.emit();
  }

  public setChannelLabel(channelId: number, label: string): void {
    const clean = label.slice(0, 22);
    const channels = this.snapshot.channels.map((ch) =>
      ch.id === channelId ? { ...ch, label: clean } : ch
    );
    this.snapshot = { ...this.snapshot, channels };
    this.externalTransport?.sendChannelLabel(channelId, clean);
    this.emit();
  }

  public hydrateChannelLabels(labels: Record<number, string>): void {
    const channels = this.snapshot.channels.map((ch) =>
      labels[ch.id] !== undefined ? { ...ch, label: labels[ch.id] } : ch
    );
    this.snapshot = { ...this.snapshot, channels };
    this.emit();
  }

  // --- Controles Independentes da Saída Principal (MASTER L e MASTER R) ---

  public setMainLeftFader(faderDb: number): void {
    const clamped = clampFaderDb(faderDb);
    this.snapshot = {
      ...this.snapshot,
      main: { ...this.snapshot.main, faderLeftDb: clamped },
    };
    this.externalTransport?.sendMainLeftFader?.(clamped);
    this.emit();
  }

  public adjustMainLeftFader(deltaDb: number): void {
    const base =
      this.snapshot.main.faderLeftDb <= -79.5 && deltaDb > 0
        ? -60
        : this.snapshot.main.faderLeftDb;
    this.setMainLeftFader(base + deltaDb);
  }

  public setMainRightFader(faderDb: number): void {
    const clamped = clampFaderDb(faderDb);
    this.snapshot = {
      ...this.snapshot,
      main: { ...this.snapshot.main, faderRightDb: clamped },
    };
    this.externalTransport?.sendMainRightFader?.(clamped);
    this.emit();
  }

  public adjustMainRightFader(deltaDb: number): void {
    const base =
      this.snapshot.main.faderRightDb <= -79.5 && deltaDb > 0
        ? -60
        : this.snapshot.main.faderRightDb;
    this.setMainRightFader(base + deltaDb);
  }

  public resetBothMainsToUnity(): void {
    this.snapshot = {
      ...this.snapshot,
      main: {
        ...this.snapshot.main,
        faderLeftDb: 0.0,
        faderRightDb: 0.0,
      },
    };
    this.externalTransport?.sendMainLeftFader?.(0.0);
    this.externalTransport?.sendMainRightFader?.(0.0);
    this.externalTransport?.sendMainFader(0.0);
    this.emit();
  }

  public setMainLeftMute(muted: boolean): void {
    const mutedRight = this.snapshot.main.mutedRight;
    this.snapshot = {
      ...this.snapshot,
      main: {
        ...this.snapshot.main,
        mutedLeft: muted,
        muted: muted && mutedRight,
      },
    };
    this.externalTransport?.sendMainLeftMute?.(muted);
    this.emit();
  }

  public toggleMainLeftMute(): void {
    this.setMainLeftMute(!this.snapshot.main.mutedLeft);
  }

  public setMainRightMute(muted: boolean): void {
    const mutedLeft = this.snapshot.main.mutedLeft;
    this.snapshot = {
      ...this.snapshot,
      main: {
        ...this.snapshot.main,
        mutedRight: muted,
        muted: mutedLeft && muted,
      },
    };
    this.externalTransport?.sendMainRightMute?.(muted);
    this.emit();
  }

  public toggleMainRightMute(): void {
    this.setMainRightMute(!this.snapshot.main.mutedRight);
  }

  // Métodos combinados mantidos para compatibilidade de atalhos e transporte legado
  public setMainFader(faderDb: number): void {
    const clamped = clampFaderDb(faderDb);
    this.snapshot = {
      ...this.snapshot,
      main: {
        ...this.snapshot.main,
        faderLeftDb: clamped,
        faderRightDb: clamped,
      },
    };
    this.externalTransport?.sendMainFader(clamped);
    this.emit();
  }

  public adjustMainFader(deltaDb: number): void {
    this.adjustMainLeftFader(deltaDb);
    this.adjustMainRightFader(deltaDb);
  }

  public setMainMute(muted: boolean): void {
    this.snapshot = {
      ...this.snapshot,
      main: {
        ...this.snapshot.main,
        mutedLeft: muted,
        mutedRight: muted,
        muted,
      },
    };
    this.externalTransport?.sendMainMute(muted);
    this.emit();
  }

  public toggleMainMute(): void {
    const anyUnmuted =
      !this.snapshot.main.mutedLeft || !this.snapshot.main.mutedRight;
    this.setMainMute(anyUnmuted);
  }

  // --- Utilitários de Monitoramento (Modo Demonstração) ---

  public resetClipIndicators(): void {
    const channels = this.snapshot.channels.map((ch) => ({
      ...ch,
      clipped: false,
      peakHoldDb: ch.meterDb,
      signalStatus: classifySignal(ch.meterDb, false),
    }));
    const statusLeft = classifySignal(this.snapshot.main.meterLeftDb, false);
    const statusRight = classifySignal(this.snapshot.main.meterRightDb, false);

    this.snapshot = {
      ...this.snapshot,
      channels,
      main: {
        ...this.snapshot.main,
        clippedLeft: false,
        clippedRight: false,
        clipped: false,
        peakLeftDb: this.snapshot.main.meterLeftDb,
        peakRightDb: this.snapshot.main.meterRightDb,
        signalStatusLeft: statusLeft,
        signalStatusRight: statusRight,
        signalStatus: worstSignalStatus(statusLeft, statusRight),
      },
    };
    this.emit();
  }

  public triggerSimulatedPeakTest(channelId?: number): void {
    if (this.snapshot.mode !== 'demo') return;
    const now = Date.now();
    const targetId = channelId ?? 1;
    const channels = this.snapshot.channels.map((ch, idx) => {
      if (ch.id === targetId) {
        this.peakHoldTimestamps[idx] = now;
        return {
          ...ch,
          meterDb: -0.2,
          peakHoldDb: -0.2,
          clipped: true,
          signalStatus: 'clipping' as const,
        };
      }
      return ch;
    });
    this.snapshot = { ...this.snapshot, channels };
    this.emit();
  }

  private tickSimulation(): void {
    if (this.snapshot.mode !== 'demo' || !this.snapshot.simulationRunning) {
      return;
    }

    this.simTickCount += 1;
    const now = Date.now();
    const t = this.simTickCount * 0.14;
    const anySolo = this.snapshot.channels.some((c) => c.solo);

    let sumLinearPowerLeft = 0;
    let sumLinearPowerRight = 0;

    const channels = this.snapshot.channels.map((ch, idx) => {
      const profile = this.simProfiles[idx];
      const waveA = Math.sin(t * profile.speed + profile.phase);
      const waveB = Math.cos(t * (profile.speed * 0.63) + profile.phase * 1.7);
      const jitter = (Math.random() - 0.5) * 0.18;
      const burst = Math.random() < profile.burstChance ? 0.24 : 0;

      const rawEnergy = Math.max(
        0.02,
        Math.min(1.06, profile.baseEnergy + waveA * 0.14 + waveB * 0.09 + jitter + burst)
      );

      const faderInfluence = ch.muted ? -50 : Math.max(-45, Math.min(8, ch.faderDb * 0.65));
      const rawDb = -52 + rawEnergy * 48 + faderInfluence * 0.38;
      const targetMeterDb = Math.max(METER_MIN_DB, Math.min(METER_MAX_DB, rawDb));

      const smoothedDb =
        targetMeterDb > ch.meterDb
          ? ch.meterDb + (targetMeterDb - ch.meterDb) * 0.72
          : ch.meterDb + (targetMeterDb - ch.meterDb) * 0.32;

      let peakHoldDb = ch.peakHoldDb;
      if (smoothedDb >= peakHoldDb || now - this.peakHoldTimestamps[idx] > this.peakHoldDurationMs) {
        peakHoldDb = smoothedDb;
        this.peakHoldTimestamps[idx] = now;
      }

      const isClippingNow = smoothedDb >= -0.6;
      const clipped = ch.clipped || isClippingNow;
      const signalStatus = classifySignal(smoothedDb, clipped);

      const contributesToMain = !ch.muted && (!anySolo || ch.solo) && ch.faderDb > -79;
      if (contributesToMain) {
        const channelPostDb = smoothedDb + ch.faderDb * 0.25;
        const linearContribution = Math.pow(10, channelPostDb / 20) * 0.16;
        // Pequena variação estéreo simulada para refletir independência entre barramentos L e R
        sumLinearPowerLeft += linearContribution * (idx % 2 === 0 ? 1.04 : 0.94);
        sumLinearPowerRight += linearContribution * (idx % 2 === 1 ? 1.04 : 0.96);
      }

      return {
        ...ch,
        meterDb: Math.round(smoothedDb * 10) / 10,
        peakHoldDb: Math.round(peakHoldDb * 10) / 10,
        clipped,
        signalStatus,
      };
    });

    const prevMain = this.snapshot.main;

    // Cálculo independente do barramento MASTER L (Retorno)
    const rawLeftDb =
      prevMain.mutedLeft || prevMain.faderLeftDb <= -79.5 || sumLinearPowerLeft <= 0.0001
        ? METER_MIN_DB
        : 20 * Math.log10(sumLinearPowerLeft) +
          prevMain.faderLeftDb * 0.78 +
          (Math.random() - 0.5) * 1.4;

    // Cálculo independente do barramento MASTER R (Caixas Principais)
    const rawRightDb =
      prevMain.mutedRight || prevMain.faderRightDb <= -79.5 || sumLinearPowerRight <= 0.0001
        ? METER_MIN_DB
        : 20 * Math.log10(sumLinearPowerRight) +
          prevMain.faderRightDb * 0.78 +
          (Math.random() - 0.5) * 1.4;

    const targetLeft = Math.max(METER_MIN_DB, Math.min(METER_MAX_DB, rawLeftDb));
    const targetRight = Math.max(METER_MIN_DB, Math.min(METER_MAX_DB, rawRightDb));

    const meterLeftDb =
      targetLeft > prevMain.meterLeftDb
        ? prevMain.meterLeftDb + (targetLeft - prevMain.meterLeftDb) * 0.7
        : prevMain.meterLeftDb + (targetLeft - prevMain.meterLeftDb) * 0.35;
    const meterRightDb =
      targetRight > prevMain.meterRightDb
        ? prevMain.meterRightDb + (targetRight - prevMain.meterRightDb) * 0.7
        : prevMain.meterRightDb + (targetRight - prevMain.meterRightDb) * 0.35;

    let peakLeftDb = prevMain.peakLeftDb;
    if (meterLeftDb >= peakLeftDb || now - this.mainPeakTimestampLeft > this.peakHoldDurationMs) {
      peakLeftDb = meterLeftDb;
      this.mainPeakTimestampLeft = now;
    }

    let peakRightDb = prevMain.peakRightDb;
    if (meterRightDb >= peakRightDb || now - this.mainPeakTimestampRight > this.peakHoldDurationMs) {
      peakRightDb = meterRightDb;
      this.mainPeakTimestampRight = now;
    }

    const clippedLeft = prevMain.clippedLeft || meterLeftDb >= -0.6;
    const clippedRight = prevMain.clippedRight || meterRightDb >= -0.6;
    const signalStatusLeft = classifySignal(meterLeftDb, clippedLeft);
    const signalStatusRight = classifySignal(meterRightDb, clippedRight);

    this.snapshot = {
      ...this.snapshot,
      channels,
      main: {
        ...prevMain,
        meterLeftDb: Math.round(meterLeftDb * 10) / 10,
        meterRightDb: Math.round(meterRightDb * 10) / 10,
        peakLeftDb: Math.round(peakLeftDb * 10) / 10,
        peakRightDb: Math.round(peakRightDb * 10) / 10,
        clippedLeft,
        clippedRight,
        clipped: clippedLeft || clippedRight,
        signalStatusLeft,
        signalStatusRight,
        signalStatus: worstSignalStatus(signalStatusLeft, signalStatusRight),
      },
    };
    this.emit();
  }
}

export const mixerConnection = new MixerConnection();
