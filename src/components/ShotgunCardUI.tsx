import React, { useState } from 'react';
import {
  Bomb,
  Castle,
  ChevronsUp,
  Crosshair,
  Crown,
  Dices,
  FastForward,
  Flame,
  Gem,
  Hammer,
  Heart,
  Landmark,
  Layers,
  MoveUp,
  Orbit,
  Recycle,
  RefreshCw,
  Scissors,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Sparkles,
  Swords,
  Undo2,
  Users,
  Wind,
  Zap,
} from 'lucide-react';
import {
  BLACK_CARDS,
  WHITE_CARDS,
  type BlackCardId,
  type ShotgunCardIconId,
  type ShotgunDraftPair,
  type WhiteCardId,
} from '../chess/shotgunKing';

export const ShotgunCardIcon: React.FC<{ icon: ShotgunCardIconId; className?: string }> = ({
  icon,
  className = 'h-4 w-4',
}) => {
  switch (icon) {
    case 'crosshair':
      return <Crosshair className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'wind':
      return <Wind className={className} />;
    case 'move-up':
      return <MoveUp className={className} />;
    case 'refresh':
      return <RefreshCw className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'swords':
      return <Swords className={className} />;
    case 'castle':
      return <Castle className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'fast-forward':
      return <FastForward className={className} />;
    case 'skull':
      return <Skull className={className} />;
    case 'shield-alert':
      return <ShieldAlert className={className} />;
    case 'bomb':
      return <Bomb className={className} />;
    case 'scissors':
      return <Scissors className={className} />;
    case 'hammer':
      return <Hammer className={className} />;
    case 'orbit':
      return <Orbit className={className} />;
    case 'recycle':
      return <Recycle className={className} />;
    case 'landmark':
      return <Landmark className={className} />;
    case 'gem':
      return <Gem className={className} />;
    case 'shield-check':
      return <ShieldCheck className={className} />;
    case 'chevrons-up':
      return <ChevronsUp className={className} />;
    case 'undo':
      return <Undo2 className={className} />;
    default:
      return <Sparkles className={className} />;
  }
};

interface ShotgunDraftModalProps {
  floorCleared: number;
  nextFloor: number;
  nextIsBoss: boolean;
  draftOptions: ShotgunDraftPair[];
  rerollRemaining: number;
  onReroll: () => void;
  onPickPair: (pairId: string) => void;
}

export const ShotgunDraftModal: React.FC<ShotgunDraftModalProps> = ({
  floorCleared,
  nextFloor,
  nextIsBoss,
  draftOptions,
  rerollRemaining,
  onReroll,
  onPickPair,
}) => {
  return (
    <div
      data-testid="shotgun-draft-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shotgun-draft-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-6"
    >
      <div className="animate-pop-in max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-amber-400/35 bg-[#1B1917]/95 p-4 shadow-[0_24px_60px_rgba(0,0,0,0.75)] sm:p-6">
        <div className="text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-0.5 font-mono-nums text-[11px] font-bold text-amber-200">
            <span>Đã hạ Vua Đen Màn {floorCleared}</span>
            <span>·</span>
            <span className={nextIsBoss ? 'text-rose-300' : 'text-emerald-300'}>
              {nextIsBoss ? `⚠️ Màn ${nextFloor}: BOSS XUẤT TRẬN!` : `Tiến tới Màn ${nextFloor}`}
            </span>
          </div>
          <h3
            id="shotgun-draft-title"
            className="mt-2 font-display text-base font-extrabold tracking-wide text-[#FAF8F4] sm:text-xl"
          >
            CHỌN NÂNG CẤP CHO MÀN TIẾP THEO
          </h3>
          <p className="mt-1 text-xs text-[#ABA59A]">
            Chọn 1 trong 2 cột bên dưới — bạn sẽ nhận{' '}
            <strong className="text-emerald-300">Thẻ Buff Vua Trắng</strong> ở trên kèm{' '}
            <strong className="text-rose-300">Thẻ Buff Quân Đen</strong> ở dưới.
          </p>
        </div>

        {/* 2 Parallel Columns: Left Choice & Right Choice */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-4">
          {draftOptions.map((pair, colIdx) => {
            const colLabel = colIdx === 0 ? 'Lựa chọn Trái' : 'Lựa chọn Phải';
            return (
              <button
                key={pair.id}
                type="button"
                data-shotgun-draft={pair.id}
                data-draft-column={colIdx === 0 ? 'left' : 'right'}
                onClick={() => onPickPair(pair.id)}
                className="group relative flex flex-col gap-2 rounded-2xl border-2 border-white/15 bg-[#121110]/90 p-2 text-left transition-all duration-200 hover:-translate-y-1 hover:border-amber-300/90 hover:bg-[#1E1C19] hover:shadow-[0_14px_34px_rgba(251,191,36,0.22)] focus-visible:outline-none focus-visible:-translate-y-1 focus-visible:border-amber-300 focus-visible:ring-2 focus-visible:ring-amber-300/60 sm:gap-3 sm:p-3"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="font-display text-[11px] font-bold uppercase tracking-wider text-[#B8B2A6] transition-colors group-hover:text-amber-300 group-focus-visible:text-amber-300 sm:text-xs">
                    {colLabel}
                  </span>
                  <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] font-semibold text-[#D6D1C7] opacity-80 transition-all group-hover:bg-amber-400 group-hover:text-[#141A0E] group-hover:opacity-100 group-focus-visible:bg-amber-400 group-focus-visible:text-[#141A0E] group-focus-visible:opacity-100">
                    Nhận cả 2
                  </span>
                </div>

                {/* Top Card: White/Green border -> Buff Vua Trắng */}
                <div
                  data-draft-card="white"
                  className="flex flex-1 flex-col justify-between rounded-xl border-2 border-emerald-400/75 bg-gradient-to-br from-[#F4FAF3] via-[#EBF5EA] to-[#DCEFD9] p-2.5 text-[#142016] shadow-sm transition-all duration-200 group-hover:border-white group-hover:shadow-[0_0_20px_rgba(110,231,183,0.45)] group-focus-visible:border-white group-focus-visible:shadow-[0_0_20px_rgba(110,231,183,0.45)] sm:p-3.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white sm:text-[10px]">
                        Vua Trắng
                      </span>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-700/12 text-emerald-800 transition-transform duration-200 group-hover:scale-110">
                        <ShotgunCardIcon icon={pair.white.icon} className="h-4 w-4" />
                      </span>
                    </div>
                    <h4 className="mt-2 font-display text-xs font-extrabold leading-tight text-[#0F2414] sm:text-sm">
                      {pair.white.title}
                    </h4>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-snug text-[#27412D] sm:text-xs">
                    {pair.white.effect}
                  </p>
                </div>

                {/* Bottom Card: Red/Black border -> Buff Quân Đen */}
                <div
                  data-draft-card="black"
                  className="flex flex-1 flex-col justify-between rounded-xl border-2 border-rose-500/80 bg-gradient-to-br from-[#1C1214] via-[#130D0F] to-[#0B0809] p-2.5 text-[#F9E6E8] shadow-sm transition-all duration-200 group-hover:border-rose-400 group-hover:shadow-[0_0_20px_rgba(244,63,94,0.42)] group-focus-visible:border-rose-400 group-focus-visible:shadow-[0_0_20px_rgba(244,63,94,0.42)] sm:p-3.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-md bg-rose-600/90 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white sm:text-[10px]">
                        Quân Đen
                      </span>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-500/20 text-rose-300 transition-transform duration-200 group-hover:scale-110">
                        <ShotgunCardIcon icon={pair.black.icon} className="h-4 w-4" />
                      </span>
                    </div>
                    <h4 className="mt-2 font-display text-xs font-extrabold leading-tight text-rose-100 sm:text-sm">
                      {pair.black.title}
                    </h4>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-snug text-rose-200/85 sm:text-xs">
                    {pair.black.effect}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* One-time-per-run Reroll Button */}
        <div className="mt-4 flex flex-col items-center justify-center gap-1.5 border-t border-white/10 pt-3">
          <button
            type="button"
            data-testid="shotgun-reroll-btn"
            disabled={rerollRemaining <= 0}
            onClick={onReroll}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold transition sm:text-sm ${
              rerollRemaining > 0
                ? 'border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 active:scale-[0.98]'
                : 'cursor-not-allowed border-white/10 bg-[#141311] text-[#6E6960]'
            }`}
          >
            <Dices className="h-4 w-4" />
            <span>
              Đổi bài (Reroll){' '}
              <span className="font-mono-nums text-[11px] opacity-90">
                {rerollRemaining > 0 ? `(Còn ${rerollRemaining} lần/trận)` : '(Đã dùng hết)'}
              </span>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface OwnedRailProps {
  side: 'w' | 'b';
  cardIds: (WhiteCardId | BlackCardId)[];
  compact?: boolean;
}

export const ShotgunOwnedCardRail: React.FC<OwnedRailProps> = ({
  side,
  cardIds,
  compact = false,
}) => {
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const grouped = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const id of cardIds) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([id, count]) => ({
        meta: side === 'w' ? WHITE_CARDS[id as WhiteCardId] : BLACK_CARDS[id as BlackCardId],
        count,
      }))
      .filter((item) => Boolean(item.meta));
  }, [cardIds, side]);

  const isWhite = side === 'w';
  const heading = isWhite ? 'Thẻ Vua Trắng' : 'Thẻ Quân Đen';

  return (
    <div
      data-testid={isWhite ? 'owned-white-cards-rail' : 'owned-black-cards-rail'}
      className={`rounded-xl border p-2 ${
        isWhite
          ? 'border-emerald-400/25 bg-[#1B221D]/90'
          : 'border-rose-500/25 bg-[#211819]/90'
      }`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-1 px-0.5">
        <span
          className={`font-display text-[10px] font-extrabold uppercase tracking-wider ${
            isWhite ? 'text-emerald-300' : 'text-rose-300'
          }`}
        >
          {heading}
        </span>
        <span className="rounded bg-black/35 px-1.5 py-0.5 font-mono-nums text-[10px] font-bold text-[#D6D1C7]">
          {cardIds.length}
        </span>
      </div>

      {grouped.length === 0 ? (
        <div className="rounded-lg border border-dashed border-white/10 px-2 py-2 text-center text-[10px] text-[#8E887E]">
          Chưa có thẻ
        </div>
      ) : (
        <div className={compact ? 'flex flex-wrap gap-1.5' : 'flex flex-col gap-1.5'}>
          {grouped.map(({ meta, count }) => {
            const isOpen = activeKey === meta.id;
            return (
              <div
                key={meta.id}
                className="relative"
                onMouseEnter={() => setActiveKey(meta.id)}
                onMouseLeave={() => setActiveKey((prev) => (prev === meta.id ? null : prev))}
              >
                <button
                  type="button"
                  data-owned-card={meta.id}
                  onFocus={() => setActiveKey(meta.id)}
                  onBlur={() => setActiveKey((prev) => (prev === meta.id ? null : prev))}
                  onClick={() => setActiveKey(meta.id)}
                  aria-describedby={isOpen ? `tooltip-${side}-${meta.id}` : undefined}
                  className={`flex min-h-[44px] sm:min-h-[36px] w-full items-center justify-between gap-1.5 rounded-lg border px-2 py-1 text-left text-[11px] font-semibold transition ${
                    isWhite
                      ? 'border-emerald-400/40 bg-emerald-950/55 text-emerald-100 hover:border-emerald-300 hover:bg-emerald-900/65'
                      : 'border-rose-500/40 bg-rose-950/55 text-rose-100 hover:border-rose-400 hover:bg-rose-900/65'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <ShotgunCardIcon
                      icon={meta.icon}
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isWhite ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    />
                    <span className="truncate">{meta.title}</span>
                  </span>
                  {count > 1 && (
                    <span className="shrink-0 rounded bg-black/45 px-1 font-mono-nums text-[10px] font-bold text-amber-300">
                      ×{count}
                    </span>
                  )}
                </button>

                {isOpen && (
                  <div
                    id={`tooltip-${side}-${meta.id}`}
                    role="tooltip"
                    data-testid="shotgun-card-tooltip"
                    className={`animate-pop-in pointer-events-none absolute z-50 w-52 rounded-lg border p-2.5 text-left shadow-2xl ${
                      compact
                        ? 'bottom-full left-0 mb-1.5'
                        : isWhite
                          ? 'top-full left-0 mt-1.5'
                          : 'top-full right-0 mt-1.5'
                    } ${
                      isWhite
                        ? 'border-emerald-300/60 bg-[#132018] text-emerald-50'
                        : 'border-rose-400/60 bg-[#231215] text-rose-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-display text-xs font-extrabold">{meta.title}</span>
                      {count > 1 && (
                        <span className="font-mono-nums text-[10px] font-bold text-amber-300">
                          ×{count}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug opacity-90">{meta.effect}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
