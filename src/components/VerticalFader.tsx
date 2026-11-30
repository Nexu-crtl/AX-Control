import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  clampFaderDb,
  dbToFaderPosition,
  faderPositionToDb,
} from '../utils/audioMath';

interface VerticalFaderProps {
  valueDb: number;
  onChangeDb: (nextDb: number) => void;
  onAdjustDb: (deltaDb: number) => void;
  enableMouseWheel: boolean;
  invertMouseWheel: boolean;
  wheelStepDb: number;
  fineWheelStepDb: number;
  dragPrecision: 'standard' | 'fine';
  showScale?: boolean;
  isMain?: boolean;
  heightClass?: string;
  ariaLabel: string;
}

const SCALE_MARKS = [
  { label: '+10', db: 10 },
  { label: '+5', db: 5 },
  { label: '0', db: 0 },
  { label: '-5', db: -5 },
  { label: '-10', db: -10 },
  { label: '-20', db: -20 },
  { label: '-40', db: -40 },
  { label: '-∞', db: -80 },
];

export const VerticalFader: React.FC<VerticalFaderProps> = ({
  valueDb,
  onChangeDb,
  onAdjustDb,
  enableMouseWheel,
  invertMouseWheel,
  wheelStepDb,
  fineWheelStepDb,
  dragPrecision,
  showScale = true,
  isMain = false,
  heightClass = 'h-56',
  ariaLabel,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const dragStartRef = useRef<{ y: number; startPos: number } | null>(null);

  const normalizedPos = dbToFaderPosition(valueDb);
  const thumbPercentFromBottom = normalizedPos * 100;

  const updateFromClientY = useCallback(
    (clientY: number, isShiftHeld: boolean) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();

      if (dragStartRef.current && (isShiftHeld || dragPrecision === 'fine')) {
        const deltaY = dragStartRef.current.y - clientY;
        const sensitivityFactor = isShiftHeld ? 0.25 : 0.55;
        const deltaPos = (deltaY / rect.height) * sensitivityFactor;
        const nextPos = Math.max(0, Math.min(1, dragStartRef.current.startPos + deltaPos));
        onChangeDb(faderPositionToDb(nextPos));
      } else {
        const rawPos = 1 - (clientY - rect.top) / rect.height;
        const clampedPos = Math.max(0, Math.min(1, rawPos));
        onChangeDb(faderPositionToDb(clampedPos));
      }
    },
    [dragPrecision, onChangeDb]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      y: e.clientY,
      startPos: normalizedPos,
    };
    updateFromClientY(e.clientY, e.shiftKey);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateFromClientY(e.clientY, e.shiftKey);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    dragStartRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // Non-passive wheel listener to smoothly control fader without scrolling the viewport
  useEffect(() => {
    const el = trackRef.current;
    if (!el || !enableMouseWheel) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (Math.abs(e.deltaY) < 0.01) return;

      const direction = e.deltaY < 0 ? 1 : -1;
      const finalDirection = invertMouseWheel ? -direction : direction;
      const step = e.shiftKey ? fineWheelStepDb : wheelStepDb;

      onAdjustDb(finalDirection * step);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [
    enableMouseWheel,
    invertMouseWheel,
    wheelStepDb,
    fineWheelStepDb,
    onAdjustDb,
  ]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? fineWheelStepDb : wheelStepDb;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      onAdjustDb(step);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onAdjustDb(-step);
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChangeDb(0);
    }
  };

  const handleDoubleClick = () => {
    onChangeDb(0.0);
  };

  return (
    <div
      className={`relative flex items-center justify-center ${heightClass} select-none`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Optional dB scale markings */}
      {showScale && (
        <div
          aria-hidden="true"
          className="relative h-full w-6 mr-1.5 text-[9px] font-mono-tabular text-slate-500 select-none"
        >
          {SCALE_MARKS.map((mark) => {
            const pct = dbToFaderPosition(mark.db) * 100;
            return (
              <div
                key={mark.label}
                style={{ bottom: `${pct}%` }}
                className="absolute right-0 flex items-center gap-0.5 translate-y-1/2"
              >
                <span className={mark.db === 0 ? 'text-sky-400 font-semibold' : ''}>
                  {mark.label}
                </span>
                <span
                  className={`h-[1px] w-1 ${
                    mark.db === 0 ? 'bg-sky-400/80' : 'bg-slate-600/70'
                  }`}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive Fader Track */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={-80}
        aria-valuemax={10}
        aria-valuenow={clampFaderDb(valueDb)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onKeyDown={handleKeyDown}
        title="Arraste ou use a rodinha do mouse (SHIFT para ajuste fino · Duplo clique para 0.0 dB)"
        className="relative h-full w-10 flex items-center justify-center cursor-ns-resize touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
      >
        {/* Unity 0 dB horizontal reference tick */}
        <div
          aria-hidden="true"
          style={{ bottom: `${dbToFaderPosition(0) * 100}%` }}
          className="absolute inset-x-1 h-[1px] bg-sky-500/40 pointer-events-none"
        />

        {/* Recessed Track Groove */}
        <div className="fader-groove relative h-full w-2 rounded-full border border-[#1E242E]">
          {/* Active Level Fill */}
          <div
            style={{ height: `${thumbPercentFromBottom}%` }}
            className={`absolute bottom-0 inset-x-0 rounded-full transition-colors ${
              isMain ? 'bg-sky-400/55' : 'bg-sky-500/40'
            }`}
          />
        </div>

        {/* Tactile Anodized Fader Cap */}
        <div
          style={{ bottom: `${thumbPercentFromBottom}%` }}
          className={`absolute left-1/2 -translate-x-1/2 translate-y-1/2 w-9 h-7 rounded-[4px] border transition-colors pointer-events-none flex items-center justify-center ${
            isMain ? 'fader-cap-main' : 'fader-cap'
          } ${
            isDragging
              ? 'border-sky-400 ring-2 ring-sky-400/30'
              : isHovered
                ? 'border-slate-400/70'
                : 'border-[#394252]'
          }`}
        >
          {/* Center Precision Indicator Line */}
          <span
            className={`w-full h-[2px] ${
              isMain
                ? 'bg-sky-300 shadow-[0_0_6px_rgba(56,189,248,0.8)]'
                : isDragging
                  ? 'bg-sky-400'
                  : 'bg-slate-200/85'
            }`}
          />
        </div>
      </div>
    </div>
  );
};
