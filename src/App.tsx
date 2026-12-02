/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ConsoleWorkspace } from './components/ConsoleWorkspace';
import { DeveloperView } from './components/DeveloperView';
import { MonitoringView } from './components/MonitoringView';
import { SettingsView } from './components/SettingsView';
import { ShortcutsView } from './components/ShortcutsView';
import { TopBar } from './components/TopBar';
import { useMixer } from './hooks/useMixer';
import { AppView, BankSelection, ShortcutBinding } from './types/mixer';
import { eventToShortcutCombo } from './utils/audioMath';
import { SHORTCUT_ACTION_LABELS } from './utils/defaultConfig';

export default function App() {
  const {
    snapshot,
    settings,
    connection,
    updateChannelLabel,
    updateSensitivity,
    updateVisuals,
    updateIpAddress,
    setShortcuts,
    resetAllSettings,
  } = useMixer();

  const [activeView, setActiveView] = useState<AppView>('console');
  const [activeBank, setActiveBank] = useState<BankSelection>(
    settings.visuals.defaultBank
  );
  const [selectedChannelId, setSelectedChannelId] = useState<number>(1);
  const [shiftPressed, setShiftPressed] = useState(false);
  const [shortcutFeedback, setShortcutFeedback] = useState<string | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const showShortcutFeedback = useCallback((message: string) => {
    setShortcutFeedback(message);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setShortcutFeedback(null);
    }, 2200);
  }, []);

  const executeShortcut = useCallback(
    (binding: ShortcutBinding) => {
      const step = settings.sensitivity.wheelStepDb || 1.0;

      switch (binding.action) {
        case 'toggle_channel_mute': {
          const targetId = binding.channelId ?? selectedChannelId;
          connection.toggleChannelMute(targetId);
          showShortcutFeedback(`Atalho ${binding.combo}: MUTE CH${targetId}`);
          break;
        }
        case 'toggle_channel_solo': {
          const targetId = binding.channelId ?? selectedChannelId;
          connection.toggleChannelSolo(targetId);
          showShortcutFeedback(`Atalho ${binding.combo}: SOLO CH${targetId}`);
          break;
        }
        case 'toggle_main_mute':
          connection.toggleMainMute();
          showShortcutFeedback(`Atalho ${binding.combo}: MUTE MAIN`);
          break;
        case 'clear_all_solo':
          connection.clearAllSolo();
          showShortcutFeedback(`Atalho ${binding.combo}: Todos os SOLOs limpos`);
          break;
        case 'select_bank_1':
          setActiveBank('group-1');
          setActiveView('console');
          showShortcutFeedback(`Atalho ${binding.combo}: Grupo 1 (CH1–CH8)`);
          break;
        case 'select_bank_2':
          setActiveBank('group-2');
          setActiveView('console');
          showShortcutFeedback(`Atalho ${binding.combo}: Grupo 2 (CH9–CH16)`);
          break;
        case 'select_bank_3':
          setActiveBank('group-3');
          setActiveView('console');
          showShortcutFeedback(`Atalho ${binding.combo}: Grupo 3 (CH17–CH24)`);
          break;
        case 'select_bank_all':
          setActiveBank('all');
          setActiveView('console');
          showShortcutFeedback(`Atalho ${binding.combo}: Todos os 24 canais`);
          break;
        case 'selected_channel_up':
          connection.adjustChannelFader(selectedChannelId, step);
          showShortcutFeedback(
            `Atalho ${binding.combo}: CH${selectedChannelId} (+${step.toFixed(1)} dB)`
          );
          break;
        case 'selected_channel_down':
          connection.adjustChannelFader(selectedChannelId, -step);
          showShortcutFeedback(
            `Atalho ${binding.combo}: CH${selectedChannelId} (-${step.toFixed(1)} dB)`
          );
          break;
        case 'selected_channel_unity':
          connection.setChannelFader(selectedChannelId, 0);
          showShortcutFeedback(`Atalho ${binding.combo}: CH${selectedChannelId} em 0.0 dB`);
          break;
        case 'main_up':
          connection.adjustMainFader(step);
          showShortcutFeedback(
            `Atalho ${binding.combo}: MASTER L/R (+${step.toFixed(1)} dB)`
          );
          break;
        case 'main_down':
          connection.adjustMainFader(-step);
          showShortcutFeedback(
            `Atalho ${binding.combo}: MASTER L/R (-${step.toFixed(1)} dB)`
          );
          break;
        case 'main_left_up':
          connection.adjustMainLeftFader(step);
          showShortcutFeedback(
            `Atalho ${binding.combo}: MASTER L (+${step.toFixed(1)} dB)`
          );
          break;
        case 'main_left_down':
          connection.adjustMainLeftFader(-step);
          showShortcutFeedback(
            `Atalho ${binding.combo}: MASTER L (-${step.toFixed(1)} dB)`
          );
          break;
        case 'main_right_up':
          connection.adjustMainRightFader(step);
          showShortcutFeedback(
            `Atalho ${binding.combo}: MASTER R (+${step.toFixed(1)} dB)`
          );
          break;
        case 'main_right_down':
          connection.adjustMainRightFader(-step);
          showShortcutFeedback(
            `Atalho ${binding.combo}: MASTER R (-${step.toFixed(1)} dB)`
          );
          break;
        case 'main_unity_all':
          connection.resetBothMainsToUnity();
          showShortcutFeedback(`Atalho ${binding.combo}: MASTER L/R em 0.0 dB`);
          break;
        case 'reset_clip_indicators':
          connection.resetClipIndicators();
          showShortcutFeedback(
            `Atalho ${binding.combo}: ${SHORTCUT_ACTION_LABELS[binding.action]}`
          );
          break;
      }
    },
    [
      connection,
      selectedChannelId,
      settings.sensitivity.wheelStepDb,
      showShortcutFeedback,
    ]
  );

  // Track SHIFT modifier and execute global custom shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift' || e.shiftKey) {
        setShiftPressed(true);
      }

      const target = e.target as HTMLElement | null;
      const isEditingField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isEditingField) return;

      const combo = eventToShortcutCombo(e);
      if (!combo) return;

      const matched = settings.shortcuts.find(
        (s) => s.enabled && s.combo.toLowerCase() === combo.toLowerCase()
      );
      if (matched) {
        e.preventDefault();
        executeShortcut(matched);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift' || !e.shiftKey) {
        setShiftPressed(false);
      }
    };

    const handleWindowBlur = () => {
      setShiftPressed(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [settings.shortcuts, executeShortcut]);

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0C0F] text-[#F1F5F9]">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        connectionMode={snapshot.mode}
        isSimulatedData={snapshot.isSimulatedData}
      />

      <main className="flex-1">
        {activeView === 'console' && (
          <ConsoleWorkspace
            snapshot={snapshot}
            activeBank={activeBank}
            selectedChannelId={selectedChannelId}
            shiftPressed={shiftPressed}
            sensitivity={settings.sensitivity}
            visuals={settings.visuals}
            onSelectBank={setActiveBank}
            onSelectChannel={setSelectedChannelId}
            onChangeChannelFader={(id, db) => connection.setChannelFader(id, db)}
            onAdjustChannelFader={(id, delta) =>
              connection.adjustChannelFader(id, delta)
            }
            onToggleChannelMute={(id) => connection.toggleChannelMute(id)}
            onToggleChannelSolo={(id) => connection.toggleChannelSolo(id)}
            onUpdateChannelLabel={updateChannelLabel}
            onChangeMainLeftFader={(db) => connection.setMainLeftFader(db)}
            onAdjustMainLeftFader={(delta) =>
              connection.adjustMainLeftFader(delta)
            }
            onChangeMainRightFader={(db) => connection.setMainRightFader(db)}
            onAdjustMainRightFader={(delta) =>
              connection.adjustMainRightFader(delta)
            }
            onToggleMainLeftMute={() => connection.toggleMainLeftMute()}
            onToggleMainRightMute={() => connection.toggleMainRightMute()}
            onToggleMainMute={() => connection.toggleMainMute()}
            onResetBothMains={() => connection.resetBothMainsToUnity()}
            onClearAllSolo={() => connection.clearAllSolo()}
            onResetClip={() => connection.resetClipIndicators()}
          />
        )}

        {activeView === 'monitoring' && (
          <MonitoringView
            snapshot={snapshot}
            onToggleSimulation={(running) =>
              connection.setSimulationRunning(running)
            }
            onResetClip={() => connection.resetClipIndicators()}
            onTriggerPeakTest={(channelId) =>
              connection.triggerSimulatedPeakTest(channelId)
            }
          />
        )}

        {activeView === 'shortcuts' && (
          <ShortcutsView
            shortcuts={settings.shortcuts}
            channelLabels={snapshot.channels.map((c) => ({
              id: c.id,
              code: c.code,
              label: c.label,
            }))}
            onChangeShortcuts={setShortcuts}
          />
        )}

        {activeView === 'settings' && (
          <SettingsView
            snapshot={snapshot}
            settings={settings}
            onUpdateIp={updateIpAddress}
            onChangeMode={(mode) => {
              void connection.setConnectionMode(mode);
            }}
            onUpdateSensitivity={updateSensitivity}
            onUpdateVisuals={updateVisuals}
            onNavigateView={setActiveView}
            onResetAllSettings={() => {
              resetAllSettings();
              setActiveBank('group-1');
            }}
          />
        )}

        {activeView === 'developer' && <DeveloperView />}
      </main>

      {shortcutFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 rounded-lg border border-sky-500/40 bg-[#141A24] px-4 py-2.5 text-xs font-semibold text-sky-200 shadow-lg"
        >
          {shortcutFeedback}
        </div>
      )}
    </div>
  );
}
