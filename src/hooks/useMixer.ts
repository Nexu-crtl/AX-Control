import { useCallback, useEffect, useState } from 'react';
import { mixerConnection } from '../connection/MixerConnection';
import {
  MixerAppSettings,
  MixerSnapshot,
  SensitivitySettings,
  ShortcutBinding,
  VisualPreferences,
} from '../types/mixer';
import { DEFAULT_APP_SETTINGS } from '../utils/defaultConfig';

const SETTINGS_STORAGE_KEY = 'ax_control_settings_v1';
const LABELS_STORAGE_KEY = 'ax_control_channel_labels_v1';

function loadStoredSettings(): MixerAppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<MixerAppSettings>;
    return {
      ipAddress: parsed.ipAddress ?? DEFAULT_APP_SETTINGS.ipAddress,
      sensitivity: {
        ...DEFAULT_APP_SETTINGS.sensitivity,
        ...(parsed.sensitivity ?? {}),
      },
      visuals: {
        ...DEFAULT_APP_SETTINGS.visuals,
        ...(parsed.visuals ?? {}),
      },
      shortcuts: Array.isArray(parsed.shortcuts)
        ? parsed.shortcuts
        : DEFAULT_APP_SETTINGS.shortcuts,
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

function loadStoredLabels(): Record<number, string> {
  try {
    const raw = localStorage.getItem(LABELS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<number, string>;
  } catch {
    return {};
  }
}

export function useMixer() {
  const [settings, setSettings] = useState<MixerAppSettings>(() => loadStoredSettings());
  const [snapshot, setSnapshot] = useState<MixerSnapshot>(() => mixerConnection.getSnapshot());

  // Initialize connection simulation and hydrate saved channel labels / IP
  useEffect(() => {
    const savedLabels = loadStoredLabels();
    if (Object.keys(savedLabels).length > 0) {
      mixerConnection.hydrateChannelLabels(savedLabels);
    }
    mixerConnection.setIpAddress(settings.ipAddress);
    mixerConnection.setPeakHoldSeconds(settings.sensitivity.peakHoldSeconds);
    mixerConnection.startDemoSimulation();

    const unsubscribe = mixerConnection.subscribe((next) => {
      setSnapshot(next);
    });

    return () => {
      unsubscribe();
    };
    // Run once on mount; subsequent setting syncs happen below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist settings and sync relevant engine parameters
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
    mixerConnection.setIpAddress(settings.ipAddress);
    mixerConnection.setPeakHoldSeconds(settings.sensitivity.peakHoldSeconds);
  }, [settings]);

  const updateChannelLabel = useCallback((channelId: number, label: string) => {
    mixerConnection.setChannelLabel(channelId, label);
    try {
      const current = loadStoredLabels();
      current[channelId] = label;
      localStorage.setItem(LABELS_STORAGE_KEY, JSON.stringify(current));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const updateSensitivity = useCallback((patch: Partial<SensitivitySettings>) => {
    setSettings((prev) => ({
      ...prev,
      sensitivity: { ...prev.sensitivity, ...patch },
    }));
  }, []);

  const updateVisuals = useCallback((patch: Partial<VisualPreferences>) => {
    setSettings((prev) => ({
      ...prev,
      visuals: { ...prev.visuals, ...patch },
    }));
  }, []);

  const updateIpAddress = useCallback((ipAddress: string) => {
    setSettings((prev) => ({
      ...prev,
      ipAddress,
    }));
  }, []);

  const setShortcuts = useCallback((shortcuts: ShortcutBinding[]) => {
    setSettings((prev) => ({
      ...prev,
      shortcuts,
    }));
  }, []);

  const resetAllSettings = useCallback(() => {
    setSettings(DEFAULT_APP_SETTINGS);
  }, []);

  return {
    snapshot,
    settings,
    connection: mixerConnection,
    updateChannelLabel,
    updateSensitivity,
    updateVisuals,
    updateIpAddress,
    setShortcuts,
    resetAllSettings,
  };
}
