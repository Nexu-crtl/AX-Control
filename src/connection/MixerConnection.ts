import {
  ChannelState,
  ConnectionMode,
  ConnectionStatus,
  MainBusState,
  MixerSnapshot,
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
    faderDb: 0.0,
    muted: false,
    meterLeftDb: METER_MIN_DB,
    meterRightDb: METER_MIN_DB,
    peakLeftDb: METER_MIN_DB,
    peakRightDb: METER_MIN_DB,
    clipped: false,
    signalStatus: 'low',
  };
}

function createSimProfiles(): ChannelSimProfile[] {
  return Array.from({ length: 24 }, (_, idx) => {
    // Spread realistic signal behaviors across channels:
    // some strong/adequate, a couple quiet, occasional elevated transient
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

    // Modo de espera para comunicação futura via rede Wi-Fi local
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

    // Sem protocolo oficial configurado: zera medidores para nunca exibir dados simulados como reais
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
        clipped: false,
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
    // Retorna explicitamente que o adaptador de protocolo ainda não está integrado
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
    // Se estiver em -Inf (-80), subir um passo coloca em -60 dB para resposta ágil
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

  // --- Controles da Saída Principal (MAIN) ---

  public setMainFader(faderDb: number): void {
    const clamped = clampFaderDb(faderDb);
    this.snapshot = {
      ...this.snapshot,
      main: { ...this.snapshot.main, faderDb: clamped },
    };
    this.externalTransport?.sendMainFader(clamped);
    this.emit();
  }

  public adjustMainFader(deltaDb: number): void {
    const base =
      this.snapshot.main.faderDb <= -79.5 && deltaDb > 0
        ? -60
        : this.snapshot.main.faderDb;
    this.setMainFader(base + deltaDb);
  }

  public setMainMute(muted: boolean): void {
    this.snapshot = {
      ...this.snapshot,
      main: { ...this.snapshot.main, muted },
    };
    this.externalTransport?.sendMainMute(muted);
    this.emit();
  }

  public toggleMainMute(): void {
    this.setMainMute(!this.snapshot.main.muted);
  }

  // --- Utilitários de Monitoramento (Modo Demonstração) ---

  public resetClipIndicators(): void {
    const channels = this.snapshot.channels.map((ch) => ({
      ...ch,
      clipped: false,
      peakHoldDb: ch.meterDb,
      signalStatus: classifySignal(ch.meterDb, false),
    }));
    this.snapshot = {
      ...this.snapshot,
      channels,
      main: {
        ...this.snapshot.main,
        clipped: false,
        peakLeftDb: this.snapshot.main.meterLeftDb,
        peakRightDb: this.snapshot.main.meterRightDb,
        signalStatus: classifySignal(
          Math.max(this.snapshot.main.meterLeftDb, this.snapshot.main.meterRightDb),
          false
        ),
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

    let sumLinearPower = 0;

    const channels = this.snapshot.channels.map((ch, idx) => {
      const profile = this.simProfiles[idx];
      const waveA = Math.sin(t * profile.speed + profile.phase);
      const waveB = Math.cos(t * (profile.speed * 0.63) + profile.phase * 1.7);
      const jitter = (Math.random() - 0.5) * 0.18;
      const burst = Math.random() < profile.burstChance ? 0.24 : 0;

      // Raw simulated preamp signal before fader
      const rawEnergy = Math.max(
        0.02,
        Math.min(1.06, profile.baseEnergy + waveA * 0.14 + waveB * 0.09 + jitter + burst)
      );

      // Map energy to dBFS (-68 to 0) and reflect fader attenuation/boost subtly
      // When channel is muted, post-fader level drops; still show subtle floor so user knows simulation runs
      const faderInfluence = ch.muted ? -50 : Math.max(-45, Math.min(8, ch.faderDb * 0.65));
      const rawDb = -52 + rawEnergy * 48 + faderInfluence * 0.38;
      const targetMeterDb = Math.max(METER_MIN_DB, Math.min(METER_MAX_DB, rawDb));

      // Smooth ballistics (fast attack, natural release)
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

      // Contribute to MAIN bus if not muted (and respects solo state)
      const contributesToMain = !ch.muted && (!anySolo || ch.solo) && ch.faderDb > -79;
      if (contributesToMain) {
        const channelPostDb = smoothedDb + ch.faderDb * 0.25;
        sumLinearPower += Math.pow(10, channelPostDb / 20) * 0.16;
      }

      return {
        ...ch,
        meterDb: Math.round(smoothedDb * 10) / 10,
        peakHoldDb: Math.round(peakHoldDb * 10) / 10,
        clipped,
        signalStatus,
      };
    });

    // Compute simulated MAIN L/R meters
    const mainMuted = this.snapshot.main.muted;
    const baseMainDb =
      mainMuted || sumLinearPower <= 0.0001
        ? METER_MIN_DB
        : 20 * Math.log10(sumLinearPower) + this.snapshot.main.faderDb * 0.75;

    const targetLeft = Math.max(
      METER_MIN_DB,
      Math.min(METER_MAX_DB, baseMainDb + (Math.random() - 0.5) * 1.4)
    );
    const targetRight = Math.max(
      METER_MIN_DB,
      Math.min(METER_MAX_DB, baseMainDb + (Math.random() - 0.5) * 1.4)
    );

    const prevMain = this.snapshot.main;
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

    const maxMainDb = Math.max(meterLeftDb, meterRightDb);
    const mainClipped = prevMain.clipped || maxMainDb >= -0.6;

    this.snapshot = {
      ...this.snapshot,
      channels,
      main: {
        ...prevMain,
        meterLeftDb: Math.round(meterLeftDb * 10) / 10,
        meterRightDb: Math.round(meterRightDb * 10) / 10,
        peakLeftDb: Math.round(peakLeftDb * 10) / 10,
        peakRightDb: Math.round(peakRightDb * 10) / 10,
        clipped: mainClipped,
        signalStatus: classifySignal(maxMainDb, mainClipped),
      },
    };
    this.emit();
  }
}

export const mixerConnection = new MixerConnection();
