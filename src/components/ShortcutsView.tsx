import React, { useEffect, useState } from 'react';
import { Keyboard, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { ShortcutActionType, ShortcutBinding } from '../types/mixer';
import { eventToShortcutCombo } from '../utils/audioMath';
import {
  actionRequiresChannel,
  DEFAULT_SHORTCUTS,
  SHORTCUT_ACTION_LABELS,
} from '../utils/defaultConfig';

interface ShortcutsViewProps {
  shortcuts: ShortcutBinding[];
  channelLabels: { id: number; code: string; label: string }[];
  onChangeShortcuts: (shortcuts: ShortcutBinding[]) => void;
}

export const ShortcutsView: React.FC<ShortcutsViewProps> = ({
  shortcuts,
  channelLabels,
  onChangeShortcuts,
}) => {
  const [capturing, setCapturing] = useState(false);
  const [newCombo, setNewCombo] = useState('');
  const [newAction, setNewAction] = useState<ShortcutActionType>('toggle_channel_mute');
  const [newChannelId, setNewChannelId] = useState<number>(1);
  const [newDescription, setNewDescription] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!capturing) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        setCapturing(false);
        return;
      }

      const combo = eventToShortcutCombo(e);
      if (combo) {
        setNewCombo(combo);
        setCapturing(false);
        setErrorMsg('');
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [capturing]);

  const handleAddShortcut = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCombo.trim()) {
      setErrorMsg('Capture uma combinação de teclas antes de salvar.');
      return;
    }

    const duplicate = shortcuts.find(
      (s) => s.combo.toLowerCase() === newCombo.trim().toLowerCase()
    );
    if (duplicate) {
      setErrorMsg(
        `A combinação "${newCombo}" já está associada a outro comando. Remova ou escolha outra tecla.`
      );
      return;
    }

    const requiresChannel = actionRequiresChannel(newAction);
    const channelObj = channelLabels.find((c) => c.id === newChannelId);
    const autoDescription =
      newDescription.trim() ||
      (requiresChannel && channelObj
        ? `${SHORTCUT_ACTION_LABELS[newAction]} (${channelObj.code} · ${channelObj.label})`
        : SHORTCUT_ACTION_LABELS[newAction]);

    const item: ShortcutBinding = {
      id: `sc-${Date.now()}`,
      combo: newCombo.trim(),
      action: newAction,
      channelId: requiresChannel ? newChannelId : undefined,
      enabled: true,
      description: autoDescription,
    };

    onChangeShortcuts([item, ...shortcuts]);
    setNewCombo('');
    setNewDescription('');
    setErrorMsg('');
  };

  const handleToggleEnabled = (id: string) => {
    onChangeShortcuts(
      shortcuts.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s))
    );
  };

  const handleDelete = (id: string) => {
    onChangeShortcuts(shortcuts.filter((s) => s.id !== id));
  };

  const handleRestoreDefaults = () => {
    onChangeShortcuts(DEFAULT_SHORTCUTS);
    setErrorMsg('');
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#232934] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">
            Atalhos Personalizáveis
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Cadastre combinações de teclado para acionar funções rapidamente durante a operação ao vivo.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRestoreDefaults}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#171C24] border border-[#2C3545] text-slate-200 hover:border-sky-400/60 transition-colors self-start"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Restaurar Padrões
        </button>
      </div>

      {/* Add New Shortcut Form */}
      <form
        onSubmit={handleAddShortcut}
        className="rounded-lg border border-[#232934] bg-[#12161D] p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-slate-100">
          Cadastrar novo atalho
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          {/* Key Combination Capture */}
          <div className="md:col-span-4 space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">
              Combinação de teclas
            </label>
            <button
              type="button"
              onClick={() => setCapturing(true)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-sm font-mono-tabular transition-colors ${
                capturing
                  ? 'bg-sky-500/15 border-sky-400 text-sky-300'
                  : 'bg-[#0B0E13] border-[#293140] text-slate-200 hover:border-slate-500'
              }`}
            >
              <span className="truncate">
                {capturing
                  ? 'Pressione a combinação (Esc cancela)...'
                  : newCombo || 'Clique para capturar teclas'}
              </span>
              <Keyboard className="w-4 h-4 shrink-0 ml-2 text-slate-400" />
            </button>
          </div>

          {/* Action Selector */}
          <div className="md:col-span-4 space-y-1.5">
            <label
              htmlFor="shortcut-action"
              className="block text-xs font-medium text-slate-300"
            >
              Função associada
            </label>
            <select
              id="shortcut-action"
              value={newAction}
              onChange={(e) => setNewAction(e.target.value as ShortcutActionType)}
              className="w-full rounded-lg bg-[#0B0E13] border border-[#293140] px-3 py-2.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
            >
              {Object.entries(SHORTCUT_ACTION_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {/* Channel Selector (when applicable) */}
          {actionRequiresChannel(newAction) ? (
            <div className="md:col-span-2 space-y-1.5">
              <label
                htmlFor="shortcut-channel"
                className="block text-xs font-medium text-slate-300"
              >
                Canal alvo
              </label>
              <select
                id="shortcut-channel"
                value={newChannelId}
                onChange={(e) => setNewChannelId(Number(e.target.value))}
                className="w-full rounded-lg bg-[#0B0E13] border border-[#293140] px-3 py-2.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              >
                {channelLabels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.code} — {ch.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="md:col-span-2 space-y-1.5">
              <label
                htmlFor="shortcut-desc"
                className="block text-xs font-medium text-slate-300"
              >
                Nota (opcional)
              </label>
              <input
                id="shortcut-desc"
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Ex: Corte rápido"
                className="w-full rounded-lg bg-[#0B0E13] border border-[#293140] px-3 py-2.5 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </div>
          )}

          {/* Save Button */}
          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 text-slate-950 font-semibold text-sm hover:bg-sky-400 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Adicionar
            </button>
          </div>
        </div>

        {errorMsg && (
          <p className="text-xs font-medium text-red-400">{errorMsg}</p>
        )}
      </form>

      {/* Registered Shortcuts Table */}
      <div className="rounded-lg border border-[#232934] bg-[#12161D] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#232934] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">
            Atalhos configurados ({shortcuts.length})
          </h2>
          <span className="text-xs text-slate-400">
            Atalhos não disparam enquanto você edita campos de texto.
          </span>
        </div>

        {shortcuts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            Nenhum atalho cadastrado. Utilize o formulário acima para criar uma combinação.
          </div>
        ) : (
          <div className="divide-y divide-[#1E242E]">
            {shortcuts.map((sc) => {
              const targetCh = sc.channelId
                ? channelLabels.find((c) => c.id === sc.channelId)
                : null;

              return (
                <div
                  key={sc.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-[#161B24] transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <kbd className="px-2.5 py-1.5 rounded bg-[#0A0C10] border border-[#2E3748] text-xs font-bold font-mono-tabular text-sky-300 shrink-0">
                      {sc.combo}
                    </kbd>

                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-100 truncate">
                        {SHORTCUT_ACTION_LABELS[sc.action]}
                        {targetCh ? ` · ${targetCh.code} (${targetCh.label})` : ''}
                      </p>
                      {sc.description && (
                        <p className="text-xs text-slate-400 truncate">
                          {sc.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleEnabled(sc.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded border transition-colors ${
                        sc.enabled
                          ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                          : 'bg-[#191E28] border-[#2C3545] text-slate-400'
                      }`}
                    >
                      {sc.enabled ? 'Ativo' : 'Pausado'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(sc.id)}
                      aria-label={`Remover atalho ${sc.combo}`}
                      className="p-2 rounded text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
