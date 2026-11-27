import React from 'react';
import type { PositionEval } from '../chess/evalBar';
import type { Color } from '../chess/types';

interface EvalBarProps {
  evaluation: PositionEval;
  orientation: Color;
  layout: 'vertical' | 'horizontal';
  className?: string;
}

export const EvalBar: React.FC<EvalBarProps> = ({
  evaluation,
  orientation,
  layout,
  className = '',
}) => {
  const { centipawns, whiteWinPercent, displayText, centipawnText, favoring } = evaluation;
  const whiteTop = orientation === 'b';
  const showTextOnWhite = favoring === 'w' || favoring === 'equal';

  if (layout === 'horizontal') {
    return (
      <div
        data-testid="eval-bar-mobile"
        data-centipawns={centipawns}
        data-white-percent={whiteWinPercent}
        role="meter"
        aria-label="Thanh đánh giá thế cờ"
        aria-valuemin={-2500}
        aria-valuemax={2500}
        aria-valuenow={Math.max(-2500, Math.min(2500, centipawns))}
        aria-valuetext={centipawnText}
        title={`Đánh giá: ${centipawnText}`}
        className={`flex items-center gap-2 rounded-lg border border-white/10 bg-[#22201E] px-2.5 py-1.5 ${className}`}
      >
        <div className="relative h-3.5 flex-1 overflow-hidden rounded-full border border-white/15 bg-[#2A2724]">
          <div
            className="h-full bg-[#F0ECE1] transition-[width] duration-300 ease-out"
            style={{ width: `${whiteWinPercent}%` }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-amber-400/55"
          />
        </div>
        <div className="flex shrink-0 items-center gap-1.5 font-mono-nums text-[11px] font-bold">
          <span
            className={`rounded px-1.5 py-0.5 leading-none ${
              favoring === 'b'
                ? 'bg-[#171614] text-[#FAF8F4] ring-1 ring-white/20'
                : 'bg-[#F0ECE1] text-[#1A1917]'
            }`}
          >
            {displayText}
          </span>
          <span className="text-[#ABA59A]">{centipawnText}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="eval-bar"
      data-centipawns={centipawns}
      data-white-percent={whiteWinPercent}
      role="meter"
      aria-label="Thanh đánh giá thế cờ"
      aria-valuemin={-2500}
      aria-valuemax={2500}
      aria-valuenow={Math.max(-2500, Math.min(2500, centipawns))}
      aria-valuetext={centipawnText}
      title={`Đánh giá động cơ: ${centipawnText}`}
      className={`relative flex w-8 shrink-0 self-stretch select-none flex-col overflow-hidden rounded-md border border-white/15 bg-[#2B2825] shadow-inner ${className}`}
    >
      {/* Top fill */}
      <div
        className={`relative w-full transition-[height] duration-300 ease-out ${
          whiteTop ? 'bg-[#F0ECE1]' : 'bg-[#2B2825]'
        }`}
        style={{ height: `${whiteTop ? whiteWinPercent : 100 - whiteWinPercent}%` }}
      />

      {/* Bottom fill */}
      <div
        className={`relative w-full transition-[height] duration-300 ease-out ${
          whiteTop ? 'bg-[#2B2825]' : 'bg-[#F0ECE1]'
        }`}
        style={{ height: `${whiteTop ? 100 - whiteWinPercent : whiteWinPercent}%` }}
      />

      {/* Center 0.0 equilibrium tick */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-0 left-0 h-[1.5px] -translate-y-1/2 bg-amber-400/50"
      />

      {/* Score text anchored inside the favored side */}
      <span
        className={`pointer-events-none absolute right-0 left-0 text-center font-mono-nums text-[10px] font-extrabold leading-none tracking-tight ${
          showTextOnWhite
            ? whiteTop
              ? 'top-1.5 text-[#1A1917]'
              : 'bottom-1.5 text-[#1A1917]'
            : whiteTop
              ? 'bottom-1.5 text-[#FAF8F4]'
              : 'top-1.5 text-[#FAF8F4]'
        }`}
      >
        {displayText}
      </span>
    </div>
  );
};
