import React from 'react';
import { AppView, ConnectionMode } from '../types/mixer';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  connectionMode: ConnectionMode;
  isSimulatedData: boolean;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'console', label: 'Mesa' },
  { id: 'monitoring', label: 'Monitoramento' },
  { id: 'shortcuts', label: 'Atalhos' },
  { id: 'settings', label: 'Configurações' },
  { id: 'developer', label: 'Desenvolvedor' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onSelectView,
  connectionMode,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-[#232934] bg-[#0B0D11]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-8 px-6 py-3.5">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('console')}
          className="text-left text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
        >
          AX Control
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-6 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded ${
                  isActive
                    ? 'text-sky-400'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-sky-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onSelectView('settings')}
            className="px-4 py-2 text-xs font-semibold text-slate-100 bg-[#1B212C] border border-[#2D3646] rounded-lg hover:bg-[#232B39] hover:border-sky-500/50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {connectionMode === 'demo' ? 'Modo Demonstração' : 'Conexão de Rede'}
          </button>
        </div>
      </div>
    </header>
  );
};
