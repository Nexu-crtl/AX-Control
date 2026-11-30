import { SignalClassification } from '../types/mixer';

export const MIN_FADER_DB = -80;
export const MAX_FADER_DB = 10;
export const METER_MIN_DB = -72;
export const METER_MAX_DB = 0;

/**
 * Converts a fader value in dB (-80 to +10) to normalized linear slider position (0.0 to 1.0)
 * using a pro-audio console taper where 0.0 dB sits at 75% travel.
 */
export function dbToFaderPosition(db: number): number {
  if (db <= MIN_FADER_DB) return 0;
  if (db >= MAX_FADER_DB) return 1;

  // Piecewise console taper:
  // +10 to 0 dB -> 1.00 to 0.75 (25% travel for top 10 dB precision)
  // 0 to -20 dB -> 0.75 to 0.38 (37% travel for critical mix zone)
  // -20 to -50 dB -> 0.38 to 0.12
  // -50 to -80 dB -> 0.12 to 0.00
  if (db >= 0) {
    return 0.75 + (db / 10) * 0.25;
  }
  if (db >= -20) {
    return 0.38 + ((db + 20) / 20) * 0.37;
  }
  if (db >= -50) {
    return 0.12 + ((db + 50) / 30) * 0.26;
  }
  return ((db + 80) / 30) * 0.12;
}

/**
 * Converts a normalized fader position (0.0 to 1.0) back to dB (-80 to +10).
 */
export function faderPositionToDb(pos: number): number {
  const p = Math.max(0, Math.min(1, pos));
  if (p <= 0.002) return MIN_FADER_DB;
  if (p >= 0.998) return MAX_FADER_DB;

  let db: number;
  if (p >= 0.75) {
    db = ((p - 0.75) / 0.25) * 10;
  } else if (p >= 0.38) {
    db = -20 + ((p - 0.38) / 0.37) * 20;
  } else if (p >= 0.12) {
    db = -50 + ((p - 0.12) / 0.26) * 30;
  } else {
    db = -80 + (p / 0.12) * 30;
  }

  return Math.round(db * 10) / 10;
}

export function clampFaderDb(db: number): number {
  if (db <= MIN_FADER_DB) return MIN_FADER_DB;
  if (db >= MAX_FADER_DB) return MAX_FADER_DB;
  return Math.round(db * 10) / 10;
}

export function formatDb(db: number, includeUnit = true): string {
  if (db <= MIN_FADER_DB + 0.05) {
    return includeUnit ? '-∞ dB' : '-∞';
  }
  const rounded = Math.round(db * 10) / 10;
  const sign = rounded > 0 ? '+' : '';
  const text = `${sign}${rounded.toFixed(1)}`;
  return includeUnit ? `${text} dB` : text;
}

export function formatMeterDb(db: number): string {
  if (db <= METER_MIN_DB + 0.5) return '-∞';
  return `${Math.round(db)}`;
}

/**
 * Normalizes a dBFS meter reading (-72..0) into a 0..100 percentage height.
 */
export function meterDbToPercent(db: number): number {
  if (db <= METER_MIN_DB) return 0;
  if (db >= METER_MAX_DB) return 100;
  // Slightly weighted towards upper range for readable pro meter ballistics
  const linear = (db - METER_MIN_DB) / (METER_MAX_DB - METER_MIN_DB);
  return Math.pow(linear, 1.35) * 100;
}

/**
 * Classifies signal level into the 4 required monitoring states.
 */
export function classifySignal(meterDb: number, clipped: boolean): SignalClassification {
  if (clipped || meterDb >= -0.6) {
    return 'clipping';
  }
  if (meterDb >= -6.0) {
    return 'high';
  }
  if (meterDb >= -34.0) {
    return 'adequate';
  }
  return 'low';
}

export function getSignalLabel(status: SignalClassification): string {
  switch (status) {
    case 'clipping':
      return 'Possível clipping';
    case 'high':
      return 'Sinal elevado';
    case 'adequate':
      return 'Sinal adequado';
    case 'low':
      return 'Sinal baixo';
  }
}

export function getSignalShortLabel(status: SignalClassification): string {
  switch (status) {
    case 'clipping':
      return 'CLIP';
    case 'high':
      return 'ALTO';
    case 'adequate':
      return 'OK';
    case 'low':
      return 'BAIXO';
  }
}

export function isValidIPv4(ip: string): boolean {
  const trimmed = ip.trim();
  const ipv4Regex =
    /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
  return ipv4Regex.test(trimmed);
}

/**
 * Normalizes a KeyboardEvent into a canonical shortcut string like "Ctrl+Shift+M".
 */
export function eventToShortcutCombo(e: KeyboardEvent): string | null {
  const ignoredKeys = new Set(['Control', 'Shift', 'Alt', 'Meta', 'CapsLock', 'Tab']);
  if (ignoredKeys.has(e.key)) {
    return null;
  }

  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  if (e.metaKey) parts.push('Meta');

  let keyName = e.key;
  if (keyName === ' ') keyName = 'Space';
  else if (keyName.length === 1) keyName = keyName.toUpperCase();
  else if (keyName === 'ArrowUp') keyName = 'Up';
  else if (keyName === 'ArrowDown') keyName = 'Down';
  else if (keyName === 'ArrowLeft') keyName = 'Left';
  else if (keyName === 'ArrowRight') keyName = 'Right';

  parts.push(keyName);
  return parts.join('+');
}
