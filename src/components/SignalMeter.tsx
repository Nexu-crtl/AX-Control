import React from 'react';
import { meterDbToPercent } from '../utils/audioMath';

interface SignalMeterProps {
  meterDb: number;
  peakHoldDb: number;
  clipped: boolean;
  isSimulated: boolean;
  compact?: boolean;
  widthClass?: string;
}

const SEGMENTS = 22;

export const SignalMeter: React.FC<SignalMeterProps> = ({
  meterDb,
  peakHoldDb,
  clipped,
  isSimulated,
  compact = false,
  widthClass = 'w-3',
}) => {
  const fillPercent = meterDbToPercent(meterDb);
  const peakPercent = meterDbToPercent(peakHoldDb);

  const activeSegments = Math.round((fillPercent / 100) * SEGMENTS);
  const peakSegmentIndex = Math.max(
    0,
    Math.min(SEGMENTS - 1, Math.round((peakPercent / 100) * SEGMENTS) - 1)
  );

  return (
    <div
      className={`flex flex-col items-center gap-1 select-none ${compact ? 'h-full' : 'h-full'}`}
      aria-label={`Medidor de sinal ${isSimulated ? 'simulado' : ''} em ${Math.round(meterDb)} dBFS`}
    >
      {/* Top Clip Indicator LED */}
      <div
        title={clipped ? 'Possível clipping detectado' : 'Sem clipping'}
        className={`h-2 ${widthClass} rounded-[2px] transition-colors duration-75 ${
          clipped
            ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]'
            : 'bg-[#1D222C]'
        }`}
      />

      {/* Segmented LED Bar */}
      <div
        className={`relative flex-1 ${widthClass} flex flex-col-reverse justify-between gap-[2px] rounded-[3px] bg-[#080A0D] p-[2px] border border-[#1E242E]`}
      >
        {Array.from({ length: SEGMENTS }, (_, index) => {
          const isLit = index < activeSegments;
          const isPeak = peakPercent > 2 && index === peakSegmentIndex;

          // Segment zone thresholds:
          // Top 2 (~ -3 to 0 dBFS): Red
          // Next 4 (~ -12 to -3 dBFS): Amber
          // Bottom 16: Green (lowest 4 slightly muted blue-green for low signal visual cue)
          let activeColor = 'bg-emerald-500';
          let dimColor = 'bg-emerald-950/35';

          if (index >= SEGMENTS - 2) {
            activeColor = 'bg-red-500';
            dimColor = 'bg-red-950/35';
          } else if (index >= SEGMENTS - 6) {
            activeColor = 'bg-amber-400';
            dimColor = 'bg-amber-950/35';
          } else if (index < 4) {
            activeColor = 'bg-sky-400';
            dimColor = 'bg-sky-950/30';
          }

          return (
            <div
              key={index}
              className={`w-full flex-1 rounded-[1px] transition-colors duration-75 ${
                isLit || isPeak ? activeColor : dimColor
              }`}
            />
          );
        })}
      </div>
    </div>
  );
};
