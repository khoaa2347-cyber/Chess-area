import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Eraser,
  Flag,
  FlipVertical2,
  Handshake,
  Maximize2,
  MessageSquare,
  Minimize2,
  Pause,
  RotateCcw,
  Send,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { analyzeGame } from '../chess/analysis';
import { getCapturedAndMaterial, parseFen } from '../chess/engine';
import { evaluatePositionCentipawns } from '../chess/evalBar';
import { ChessPieceSvg } from '../chess/pieces';
import { BOARD_THEMES, BOT_PROFILES, SOUND_PACKS } from '../chess/themes';
import type { ChatBubble, RoomSnapshot } from '../chess/useMultiplayer';
import type {
  ArrowAnnotation,
  ArrowColor,
  BoardThemeId,
  BotElo,
  BotTaunt,
  ChessState,
  Color,
  GameMode,
  Move,
  MoveQuality,
  ScreenState,
  SoundPackId,
  SquareAnnotation,
  SquareIndex,
} from '../chess/types';
import { ChessBoard } from './ChessBoard';
import { EvalBar } from './EvalBar';

interface GameArenaProps {
  mode: GameMode;
  screenState: ScreenState;
  state: ChessState;
  orientation: Color;
  playerColor: Color;
  botElo: BotElo;
  botThinking: boolean;
  botTaunt: BotTaunt | null;
  themeId: BoardThemeId;
  soundPack: SoundPackId;
  isFullscreen: boolean;
  muted: boolean;
  whiteTimeMs: number;
  blackTimeMs: number;
  isTimed: boolean;
  arrows: ArrowAnnotation[];
  markedSquares: SquareAnnotation[];
  annotationColor: ArrowColor;
  boardNotice: string | null;
  // Multiplayer props
  room: RoomSnapshot | null;
  mpColor: Color | 'spectator' | null;
  chatMessages: ChatBubble[];
  // Handlers
  onMove: (move: Move) => void;
  onIllegalAttempt: (sq: SquareIndex, reason: string) => void;
  onAddArrow: (arrow: ArrowAnnotation, replaceFrom?: boolean) => void;
  onToggleSquareMark: (sq: SquareIndex, color: SquareAnnotation['color']) => void;
  onClearAnnotations: () => void;
  onSelectAnnotationColor: (color: ArrowColor) => void;
  onFlipBoard: () => void;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onChangeSoundPack: (pack: SoundPackId) => void;
  onUndo: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onBackToMenu: () => void;
  onResign: () => void;
  onOfferDraw: () => void;
  onRespondDraw: (accept: boolean) => void;
  onRematch: () => void;
  onSendChat: (text: string) => void;
  onInteractUltraBot: (action: 'challenge' | 'bluff' | 'ask-prediction' | 'tease') => void;
  onChangeTheme: (id: BoardThemeId) => void;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const QUALITY_DOT: Record<MoveQuality, string> = {
  brilliant: '#22D3EE',
  good: '#81B64C',
  inaccuracy: '#FACC15',
  mistake: '#FB923C',
  blunder: '#EF4444',
};

const SOUND_LIST: SoundPackId[] = ['modern', 'classic', 'silent'];

export const GameArena: React.FC<GameArenaProps> = ({
  mode,
  screenState,
  state,
  orientation,
  playerColor,
  botElo,
  botThinking,
  botTaunt,
  themeId,
  soundPack,
  isFullscreen,
  muted,
  whiteTimeMs,
  blackTimeMs,
  isTimed,
  arrows,
  markedSquares,
  annotationColor,
  boardNotice,
  room,
  mpColor,
  chatMessages,
  onMove,
  onIllegalAttempt,
  onAddArrow,
  onToggleSquareMark,
  onClearAnnotations,
  onSelectAnnotationColor,
  onFlipBoard,
  onToggleFullscreen,
  onToggleMute,
  onChangeSoundPack,
  onUndo,
  onPause,
  onResume,
  onRestart,
  onBackToMenu,
  onResign,
  onOfferDraw,
  onRespondDraw,
  onRematch,
  onSendChat,
  onInteractUltraBot,
  onChangeTheme,
}) => {
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [showAnalysisModal, setShowAnalysisModal] = useState(true);
  const [mobileDockOpen, setMobileDockOpen] = useState(false);
  const [showEvalBar, setShowEvalBar] = useState(true);

  // Re-open analysis modal automatically whenever a game transitions into gameover
  useEffect(() => {
    if (screenState === 'gameover') {
      setShowAnalysisModal(true);
    }
  }, [screenState]);

  const theme = BOARD_THEMES[themeId];
  const topColor: Color = orientation === 'w' ? 'b' : 'w';
  const bottomColor: Color = orientation;

  const isViewingHistory = reviewIndex !== null && reviewIndex < state.history.length - 1;
  const displayedHistoryIndex =
    reviewIndex !== null ? Math.min(reviewIndex, state.history.length - 1) : state.history.length - 1;

  const viewOnlyBoard = useMemo(() => {
    if (reviewIndex === null) return null;
    if (reviewIndex === -1) return parseFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1').board;
    const rec = state.history[reviewIndex];
    return rec ? parseFen(rec.fenAfter).board : null;
  }, [reviewIndex, state.history]);

  const viewOnlyMove = useMemo(() => {
    if (reviewIndex === null || reviewIndex < 0) return null;
    return state.history[reviewIndex]?.move ?? null;
  }, [reviewIndex, state.history]);

  const material = useMemo(
    () => getCapturedAndMaterial(viewOnlyBoard ?? state.board),
    [viewOnlyBoard, state.board]
  );

  const liveEvaluation = useMemo(() => {
    if (reviewIndex !== null) {
      if (reviewIndex === -1) {
        const init = parseFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
        return evaluatePositionCentipawns(init);
      }
      const rec = state.history[reviewIndex];
      if (rec) {
        return evaluatePositionCentipawns(parseFen(rec.fenAfter));
      }
    }
    return evaluatePositionCentipawns(state);
  }, [reviewIndex, state]);

  // Post-Game Match Analysis computed for Online, Bot Practice, and Offline 2P
  const analysis = useMemo(() => {
    if (state.status === 'active' || state.history.length === 0) return null;
    return analyzeGame(state);
  }, [state]);

  const canInteract = useMemo(() => {
    if (screenState !== 'playing' || state.status !== 'active' || isViewingHistory) return false;
    if (mode === 'offline-2p') return true;
    if (mode === 'offline-bot') return state.turn === playerColor && !botThinking;
    if (mode === 'multiplayer') {
      if (!room?.players.w || !room?.players.b) return false;
      return mpColor === state.turn;
    }
    return false;
  }, [screenState, state.status, state.turn, isViewingHistory, mode, playerColor, botThinking, room, mpColor]);

  const playerColorFilter: Color | 'both' =
    mode === 'offline-2p'
      ? 'both'
      : mode === 'offline-bot'
        ? playerColor
        : mpColor === 'w' || mpColor === 'b'
          ? mpColor
          : 'w';

  const getPlayerLabel = (color: Color) => {
    if (mode === 'offline-bot') {
      if (color === playerColor) return { name: 'Bạn', sub: color === 'w' ? 'Quân Trắng' : 'Quân Đen' };
      const prof = BOT_PROFILES[botElo];
      return { name: prof.name, sub: prof.badgeText };
    }
    if (mode === 'offline-2p') {
      return {
        name: color === 'w' ? 'Người chơi 1 (Trắng)' : 'Người chơi 2 (Đen)',
        sub: 'Offline 2P',
      };
    }
    const p = room?.players[color];
    return {
      name: p ? p.name : 'Đang chờ đối thủ...',
      sub: color === 'w' ? 'Trắng' : 'Đen',
    };
  };

  const renderPlayerBar = (color: Color, isTop: boolean) => {
    const info = getPlayerLabel(color);
    const isTurn = state.turn === color && state.status === 'active';
    const captured = color === 'w' ? material.capturedByWhite : material.capturedByBlack;
    const adv =
      color === 'w'
        ? material.whiteAdvantage > 0
          ? material.whiteAdvantage
          : 0
        : material.whiteAdvantage < 0
          ? -material.whiteAdvantage
          : 0;
    const timeMs = color === 'w' ? whiteTimeMs : blackTimeMs;
    const isLowTime = isTimed && timeMs > 0 && timeMs < 30_000;

    return (
      <div
        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 sm:px-3 sm:py-2 transition ${
          isTurn
            ? 'border-[#81B64C]/70 bg-[#2A2923]'
            : 'border-white/8 bg-[#22201E]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-md border ${
              color === 'w'
                ? 'border-white/25 bg-[#F5F2EB] text-[#1A1917]'
                : 'border-white/15 bg-[#161513] text-[#FAF8F4]'
            }`}
          >
            <span className="text-xs font-bold">{color === 'w' ? '♔' : '♚'}</span>
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-display text-xs sm:text-sm font-bold text-[#FAF8F4]">
                {info.name}
              </span>
              <span className="text-[11px] text-[#9E988D] whitespace-nowrap">{info.sub}</span>
              {isTop && mode === 'offline-bot' && botThinking && (
                <span className="text-[11px] font-medium text-[#81B64C] whitespace-nowrap">
                  Đang nghĩ...
                </span>
              )}
            </div>
            {captured.length > 0 && (
              <div className="flex h-3.5 items-center gap-0.5">
                {captured.slice(0, 12).map((pt, idx) => (
                  <span key={`${pt}-${idx}`} className="h-3 w-3 opacity-90">
                    <ChessPieceSvg color={color === 'w' ? 'b' : 'w'} type={pt} />
                  </span>
                ))}
                {adv > 0 && (
                  <span className="ml-1 font-mono-nums text-[10px] font-bold text-[#B3ADA2]">
                    +{adv}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {isTimed ? (
          <div
            data-testid={`clock-${color}`}
            className={`font-mono-nums rounded-md px-2 py-0.5 sm:px-2.5 sm:py-1 text-sm sm:text-base font-bold tracking-tight ${
              isTurn
                ? isLowTime
                  ? 'bg-rose-600 text-white'
                  : 'bg-[#F5F2EB] text-[#1A1917]'
                : 'bg-[#171614] text-[#9E988D]'
            }`}
          >
            {formatClock(timeMs)}
          </div>
        ) : (
          <span className="font-mono-nums text-[11px] font-semibold text-[#8E887E]">
            {isTurn ? 'ĐẾN LƯỢT' : 'CHỜ'}
          </span>
        )}
      </div>
    );
  };

  const movePairs = useMemo(() => {
    const pairs: { num: number; w?: string; wIdx?: number; b?: string; bIdx?: number }[] = [];
    state.history.forEach((rec, idx) => {
      const moveNum = Math.floor(idx / 2) + 1;
      if (idx % 2 === 0) {
        pairs.push({ num: moveNum, w: rec.san, wIdx: idx });
      } else {
        const last = pairs[pairs.length - 1];
        if (last) {
          last.b = rec.san;
          last.bIdx = idx;
        }
      }
    });
    return pairs;
  }, [state.history]);

  const gameOverSummary = useMemo(() => {
    if (state.status === 'active') return null;
    let headline = 'Ván cờ kết thúc';
    let detail = '';

    if (state.status === 'checkmate') {
      const winText = state.winner === 'w' ? 'Trắng thắng' : 'Đen thắng';
      if (mode === 'offline-bot') {
        headline = state.winner === playerColor ? 'Chiến thắng!' : 'Thất bại!';
      } else if (mode === 'multiplayer' && (mpColor === 'w' || mpColor === 'b')) {
        headline = state.winner === mpColor ? 'Bạn thắng!' : 'Bạn thua!';
      } else {
        headline = winText;
      }
      detail = `${winText} bằng chiếu hết`;
    } else if (state.status === 'timeout') {
      const winText = state.winner === 'w' ? 'Trắng thắng' : 'Đen thắng';
      headline = winText;
      detail = 'Hết thời gian thi đấu';
    } else if (state.status === 'resigned') {
      const winText = state.winner === 'w' ? 'Trắng thắng' : 'Đen thắng';
      headline = winText;
      detail = 'Đối thủ đã đầu hàng';
    } else if (state.status === 'stalemate') {
      headline = 'Hòa cờ!';
      detail = 'Hết nước đi hợp lệ (Stalemate)';
    } else if (state.status === 'draw-repetition') {
      headline = 'Hòa cờ!';
      detail = 'Lặp lại thế cờ 3 lần';
    } else if (state.status === 'draw-fifty-move') {
      headline = 'Hòa cờ!';
      detail = 'Quy tắc 50 nước';
    } else if (state.status === 'draw-insufficient') {
      headline = 'Hòa cờ!';
      detail = 'Không đủ lực lượng chiếu hết';
    } else if (state.status === 'draw-agreement') {
      headline = 'Hòa cờ!';
      detail = 'Hai bên đồng ý hòa';
    }

    return { headline, detail };
  }, [state.status, state.winner, mode, playerColor, mpColor]);

  const handleCopyCode = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <div
      className={`flex min-h-screen w-full flex-col bg-[#1A1917] text-[#F5F2EB] ${
        isFullscreen ? 'justify-center' : ''
      }`}
    >
      {/* Compact Top Strip */}
      <div
        className={`mx-auto flex w-full items-center justify-between gap-2 px-2.5 pt-2 pb-1 sm:px-6 ${
          isFullscreen ? 'max-w-[1280px]' : 'max-w-[1160px]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBackToMenu}
            aria-label="Quay về menu"
            className="flex h-8 sm:h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-[#242220] px-2.5 text-xs font-semibold text-[#D6D1C7] transition hover:bg-[#2E2B28] whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Menu</span>
          </button>
          <div className="flex min-w-0 items-center gap-1.5 text-xs text-[#A8A298]">
            <span className="truncate font-display font-bold text-[#FAF8F4]">
              {mode === 'offline-bot'
                ? BOT_PROFILES[botElo].title
                : mode === 'offline-2p'
                  ? 'Offline 2 Người'
                  : `Phòng ${room?.code ?? ''}`}
            </span>
            <span aria-hidden="true" className="shrink-0">·</span>
            <span className="font-mono-nums whitespace-nowrap shrink-0">Nước {state.fullMoveNumber}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="toggle-eval-bar"
            onClick={() => setShowEvalBar((v) => !v)}
            aria-label={showEvalBar ? 'Ẩn thanh đánh giá' : 'Hiện thanh đánh giá'}
            aria-pressed={showEvalBar}
            title="Thanh đánh giá thế cờ (Centipawns)"
            className={`flex h-8 sm:h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition whitespace-nowrap ${
              showEvalBar
                ? 'border-[#81B64C]/45 bg-[#2A3222] text-[#D7EBC2]'
                : 'border-white/10 bg-[#242220] text-[#A8A298] hover:bg-[#2E2B28]'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline font-mono-nums">{liveEvaluation.displayText}</span>
          </button>
          {state.status !== 'active' && analysis && (
            <button
              type="button"
              onClick={() => setShowAnalysisModal(true)}
              className="flex h-8 sm:h-9 items-center gap-1.5 rounded-lg border border-[#81B64C]/50 bg-[#2B3323] px-2.5 text-xs font-semibold text-[#CDE8B0] transition hover:bg-[#35402A] whitespace-nowrap"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Phân Tích</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Chế độ toàn màn hình'}
            title="Toàn màn hình (Z)"
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/10 bg-[#242220] text-[#D6D1C7] transition hover:bg-[#2E2B28]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4 text-[#81B64C]" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onFlipBoard}
            aria-label="Lật bàn cờ"
            title="Lật bàn cờ (F)"
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/10 bg-[#242220] text-[#D6D1C7] transition hover:bg-[#2E2B28]"
          >
            <FlipVertical2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            title="Âm thanh (M)"
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/10 bg-[#242220] text-[#D6D1C7] transition hover:bg-[#2E2B28]"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#81B64C]" />
            )}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Tạm dừng"
            title="Tạm dừng (Esc)"
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/10 bg-[#242220] text-[#D6D1C7] transition hover:bg-[#2E2B28]"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Arena Grid */}
      <main
        className={`mx-auto grid w-full flex-1 grid-cols-1 items-start gap-2.5 px-2.5 py-1 sm:gap-5 sm:px-6 sm:py-2 lg:items-center ${
          isFullscreen
            ? 'max-w-[1320px] lg:grid-cols-[minmax(0,722px)_minmax(300px,1fr)]'
            : 'max-w-[1200px] lg:grid-cols-[minmax(0,642px)_minmax(300px,1fr)]'
        }`}
      >
        {/* Board Column */}
        <div
          className={`mx-auto flex w-full flex-col gap-1.5 sm:gap-2 ${
            isFullscreen ? 'max-w-[722px]' : 'max-w-[642px]'
          }`}
        >
          {/* 2000 Ultra Bot Taunt / Prediction Banner */}
          {mode === 'offline-bot' && botElo === 2000 && botTaunt && (
            <div
              data-testid="ultra-bot-taunt"
              className={`animate-pop-in flex items-start justify-between gap-2 rounded-lg border px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs ${
                showEvalBar ? 'lg:ml-[42px]' : ''
              } ${
                botTaunt.mood === 'bluff'
                  ? 'border-amber-500/40 bg-amber-950/35 text-amber-100'
                  : botTaunt.mood === 'mock' || botTaunt.mood === 'trap'
                    ? 'border-rose-500/40 bg-rose-950/35 text-rose-100'
                    : 'border-[#81B64C]/40 bg-[#272D21] text-[#EAF3DF]'
              }`}
            >
              <div className="flex items-start gap-1.5">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                <p className="leading-snug">
                  <strong className="font-bold">Vô Ảnh Ultra: </strong>
                  <span>{botTaunt.text}</span>
                </p>
              </div>
              {botTaunt.predictedSan && (
                <span className="shrink-0 font-mono-nums text-[11px] font-bold text-amber-300">
                  Dự đoán: {botTaunt.predictedSan}
                </span>
              )}
            </div>
          )}

          {/* Board Feedback Toast (Illegal move or Arrow auto-correction) */}
          {boardNotice && (
            <div
              role="status"
              data-testid="board-notice"
              className={`animate-pop-in rounded-lg border border-amber-400/45 bg-[#2A241A] px-3 py-1 text-center text-xs font-semibold text-amber-100 ${
                showEvalBar ? 'lg:ml-[42px]' : ''
              }`}
            >
              {boardNotice}
            </div>
          )}

          {/* Top Player Bar */}
          <div className={showEvalBar ? 'lg:pl-[42px]' : ''}>{renderPlayerBar(topColor, true)}</div>

          {/* Mobile Horizontal Evaluation Bar */}
          {showEvalBar && (
            <EvalBar evaluation={liveEvaluation} orientation={orientation} layout="horizontal" className="lg:hidden" />
          )}

          {/* 8x8 Chessboard + Desktop Vertical Evaluation Bar */}
          <div className={showEvalBar ? 'grid grid-cols-1 lg:grid-cols-[32px_minmax(0,1fr)] lg:gap-2.5' : 'block'}>
            {showEvalBar && (
              <EvalBar
                evaluation={liveEvaluation}
                orientation={orientation}
                layout="vertical"
                className="hidden lg:flex"
              />
            )}
            <div className="min-w-0 w-full">
              <ChessBoard
                state={state}
                orientation={orientation}
                theme={theme}
                canInteract={canInteract}
                playerColorFilter={playerColorFilter}
                arrows={arrows}
                markedSquares={markedSquares}
                annotationColor={annotationColor}
                onAddArrow={onAddArrow}
                onToggleSquareMark={onToggleSquareMark}
                onClearAnnotations={onClearAnnotations}
                onMove={(m) => {
                  setReviewIndex(null);
                  onMove(m);
                }}
                onIllegalAttempt={onIllegalAttempt}
                viewOnlyBoard={viewOnlyBoard}
                viewOnlyMove={viewOnlyMove}
              />
            </div>
          </div>

          {/* Bottom Player Bar */}
          <div className={showEvalBar ? 'lg:pl-[42px]' : ''}>{renderPlayerBar(bottomColor, false)}</div>

          {/* Ultra-Compact Mobile Quick Strip (< lg only) */}
          <div className="flex items-center justify-between gap-1.5 rounded-lg border border-white/10 bg-[#22201E] px-2.5 py-1.5 lg:hidden">
            <div className="flex items-center gap-1.5">
              {mode !== 'multiplayer' && (
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={state.history.length === 0 || state.status !== 'active' || botThinking}
                  aria-label="Đi lại"
                  className="flex h-8 items-center gap-1 rounded bg-[#2E2B28] px-2 text-xs font-semibold text-[#FAF8F4] disabled:opacity-35"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Đi lại
                </button>
              )}
              {state.status === 'active' ? (
                <button
                  type="button"
                  onClick={onResign}
                  aria-label="Đầu hàng"
                  className="flex h-8 items-center gap-1 rounded bg-[#2B2221] px-2 text-xs font-semibold text-rose-200"
                >
                  <Flag className="h-3.5 w-3.5" />
                  Hàng
                </button>
              ) : (
                <button
                  type="button"
                  onClick={mode === 'multiplayer' ? onRematch : onRestart}
                  className="flex h-8 items-center gap-1 rounded bg-[#81B64C] px-2.5 text-xs font-bold text-[#141A0E]"
                >
                  Ván mới
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {arrows.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAnnotations}
                  aria-label="Xóa mũi tên"
                  className="flex h-8 items-center gap-1 rounded bg-[#2E2B28] px-2 text-xs text-amber-200"
                >
                  <Eraser className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setMobileDockOpen((v) => !v)}
                aria-expanded={mobileDockOpen}
                className="flex h-8 items-center gap-1 rounded bg-[#2E2B28] px-2.5 text-xs font-semibold text-[#E5E0D6]"
              >
                <span>Chi tiết</span>
                {mobileDockOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Side Control Dock (Always visible on desktop lg+, collapsible on mobile for clean compact view) */}
        <aside
          className={`mx-auto w-full max-w-[600px] flex-col divide-y divide-white/8 rounded-xl border border-white/10 bg-[#242220] lg:flex lg:max-w-none ${
            mobileDockOpen ? 'flex' : 'hidden'
          }`}
        >
          {/* Multiplayer Room Info & Draw Offer */}
          {mode === 'multiplayer' && room && (
            <div className="flex flex-col gap-2 p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-[#9E988D]">Mã phòng trực tuyến</span>
                  <div className="font-mono-nums text-base font-bold tracking-wider text-[#81B64C]">
                    {room.code}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#2E2B28] px-3 text-xs font-semibold text-[#FAF8F4] transition hover:bg-[#3A3632]"
                >
                  {copiedCode ? <Check className="h-3.5 w-3.5 text-[#81B64C]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedCode ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>
              {(!room.players.w || !room.players.b) && (
                <p className="text-xs text-amber-300">
                  Đang chờ đối thủ... Gửi mã <strong>{room.code}</strong> cho bạn bè!
                </p>
              )}
              {room.drawOfferFrom && room.drawOfferFrom !== mpColor && state.status === 'active' && (
                <div className="flex items-center justify-between gap-2 rounded-md border border-amber-400/35 bg-amber-950/35 px-2.5 py-2 text-xs">
                  <span>Đối thủ đề nghị hòa cờ</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onRespondDraw(true)}
                      className="rounded bg-[#81B64C] px-2.5 py-1 font-bold text-[#141A0E]"
                    >
                      Đồng ý
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondDraw(false)}
                      className="rounded bg-[#34312D] px-2.5 py-1 font-semibold text-[#FAF8F4]"
                    >
                      Từ chối
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Inline Arrow Color & Clear Toolbar (Hold piece -> pick target to draw, auto-returns!) */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3">
            <span className="text-[11px] font-medium text-[#A8A298]">
              Giữ ô/quân rồi chọn ô để vẽ mũi tên
            </span>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5" role="group" aria-label="Màu mũi tên">
                {([
                  ['amber', '#F59E0B', 'Cam'],
                  ['green', '#159E55', 'Xanh lá'],
                  ['red', '#EB6150', 'Đỏ'],
                  ['blue', '#3B82F6', 'Xanh dương'],
                ] as const).map(([c, hex, label]) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Màu ${label}`}
                    onClick={() => onSelectAnnotationColor(c)}
                    className={`h-5 w-5 rounded-full border-2 transition ${
                      annotationColor === c
                        ? 'scale-110 border-white'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={onClearAnnotations}
                disabled={arrows.length === 0 && markedSquares.length === 0}
                aria-label="Xóa mũi tên và ô đánh dấu"
                className="flex min-h-[30px] items-center gap-1 rounded-md bg-[#2E2B28] px-2 text-xs text-[#D6D1C7] transition hover:bg-[#383430] disabled:opacity-35"
              >
                <Eraser className="h-3.5 w-3.5" />
                Xóa
              </button>
            </div>
          </div>

          {/* 2000 Ultra Interactive Mind-Game Buttons */}
          {mode === 'offline-bot' && botElo === 2000 && state.status === 'active' && (
            <div className="flex flex-col gap-1.5 p-3">
              <span className="text-[11px] font-semibold text-[#A8A298]">
                Tương tác tâm lý với 2000 Ultra
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onInteractUltraBot('ask-prediction')}
                  className="min-h-[34px] rounded-md bg-[#2E2B28] px-2.5 text-xs font-medium text-[#E5E0D6] transition hover:bg-[#383430]"
                >
                  Đoán nước đi tôi?
                </button>
                <button
                  type="button"
                  onClick={() => onInteractUltraBot('bluff')}
                  className="min-h-[34px] rounded-md bg-[#2E2B28] px-2.5 text-xs font-medium text-[#E5E0D6] transition hover:bg-[#383430]"
                >
                  Đánh lạc hướng
                </button>
                <button
                  type="button"
                  onClick={() => onInteractUltraBot('challenge')}
                  className="min-h-[34px] rounded-md bg-[#2E2B28] px-2.5 text-xs font-medium text-[#E5E0D6] transition hover:bg-[#383430]"
                >
                  Thách thức
                </button>
                <button
                  type="button"
                  onClick={() => onInteractUltraBot('tease')}
                  className="min-h-[34px] rounded-md bg-[#2E2B28] px-2.5 text-xs font-medium text-[#E5E0D6] transition hover:bg-[#383430]"
                >
                  Khiêu khích
                </button>
              </div>
            </div>
          )}

          {/* Move History & Live Assessment */}
          <div className="flex flex-col">
            {showEvalBar && (
              <div className="flex items-center justify-between border-b border-white/8 bg-[#1E1C1A] px-3 py-2 text-xs">
                <span className="font-medium text-[#A8A298]">Đánh giá động cơ</span>
                <div className="flex items-center gap-2 font-mono-nums">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                      liveEvaluation.favoring === 'b'
                        ? 'bg-[#141311] text-[#FAF8F4] ring-1 ring-white/20'
                        : 'bg-[#F0ECE1] text-[#1A1917]'
                    }`}
                  >
                    {liveEvaluation.displayText}
                  </span>
                  <span className="text-[11px] text-[#D6D1C7]" data-testid="eval-centipawns">
                    {liveEvaluation.centipawnText}
                  </span>
                </div>
              </div>
            )}
            <div className="flex items-center justify-between px-3 pt-2.5 pb-1.5">
              <span className="text-xs font-semibold text-[#D6D1C7]">Biên bản nước đi</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Nước trước"
                  disabled={state.history.length === 0 || displayedHistoryIndex < 0}
                  onClick={() =>
                    setReviewIndex((prev) =>
                      prev === null ? state.history.length - 2 : Math.max(-1, prev - 1)
                    )
                  }
                  className="flex h-7 w-7 items-center justify-center rounded bg-[#2E2B28] text-[#D6D1C7] hover:bg-[#383430] disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Nước sau"
                  disabled={reviewIndex === null}
                  onClick={() =>
                    setReviewIndex((prev) => {
                      if (prev === null) return null;
                      const next = prev + 1;
                      return next >= state.history.length - 1 ? null : next;
                    })
                  }
                  className="flex h-7 w-7 items-center justify-center rounded bg-[#2E2B28] text-[#D6D1C7] hover:bg-[#383430] disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Về hiện tại"
                  disabled={reviewIndex === null}
                  onClick={() => setReviewIndex(null)}
                  className="flex h-7 w-7 items-center justify-center rounded bg-[#2E2B28] text-[#D6D1C7] hover:bg-[#383430] disabled:opacity-30"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div
              data-testid="move-history"
              className="max-h-[170px] min-h-[96px] overflow-y-auto px-3 pb-2.5 font-mono-nums text-xs"
            >
              {movePairs.length === 0 ? (
                <p className="py-5 text-center font-sans text-xs text-[#7B756C]">
                  Chưa có nước đi nào. Chạm hoặc kéo quân để bắt đầu.
                </p>
              ) : (
                <div className="flex flex-col gap-0.5">
                  {movePairs.map((pair) => {
                    const wAnalyzed =
                      pair.wIdx !== undefined ? analysis?.moves[pair.wIdx] : undefined;
                    const bAnalyzed =
                      pair.bIdx !== undefined ? analysis?.moves[pair.bIdx] : undefined;
                    return (
                      <div
                        key={pair.num}
                        className="grid grid-cols-[28px_1fr_1fr] items-center rounded px-1 py-0.5"
                      >
                        <span className="text-[#7B756C]">{pair.num}.</span>
                        {pair.w && pair.wIdx !== undefined && (
                          <button
                            type="button"
                            onClick={() =>
                              setReviewIndex(
                                pair.wIdx === state.history.length - 1 ? null : pair.wIdx!
                              )
                            }
                            className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 text-left transition ${
                              displayedHistoryIndex === pair.wIdx
                                ? 'bg-[#81B64C]/25 font-bold text-[#FAF8F4]'
                                : 'text-[#E5E0D6] hover:bg-white/5'
                            }`}
                          >
                            {wAnalyzed && (
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: QUALITY_DOT[wAnalyzed.quality] }}
                              />
                            )}
                            <span>{pair.w}</span>
                          </button>
                        )}
                        {pair.b && pair.bIdx !== undefined && (
                          <button
                            type="button"
                            onClick={() =>
                              setReviewIndex(
                                pair.bIdx === state.history.length - 1 ? null : pair.bIdx!
                              )
                            }
                            className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 text-left transition ${
                              displayedHistoryIndex === pair.bIdx
                                ? 'bg-[#81B64C]/25 font-bold text-[#FAF8F4]'
                                : 'text-[#E5E0D6] hover:bg-white/5'
                            }`}
                          >
                            {bAnalyzed && (
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: QUALITY_DOT[bAnalyzed.quality] }}
                              />
                            )}
                            <span>{pair.b}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Multiplayer Quick Chat */}
          {mode === 'multiplayer' && (
            <div className="flex flex-col gap-2 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D6D1C7]">
                <MessageSquare className="h-3.5 w-3.5 text-[#81B64C]" />
                Trò chuyện nhanh
              </div>
              <div className="max-h-20 overflow-y-auto space-y-1 text-xs">
                {chatMessages.length === 0 ? (
                  <p className="text-[#7B756C]">Chúc đối thủ ván cờ hay!</p>
                ) : (
                  chatMessages.map((c, idx) => (
                    <div key={`${c.timestamp}-${idx}`} className="text-[#D6D1C7]">
                      <strong className="text-[#FAF8F4]">{c.sender}: </strong>
                      <span>{c.text}</span>
                    </div>
                  ))
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatInput.trim()) return;
                  onSendChat(chatInput);
                  setChatInput('');
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Nhắn tin..."
                  maxLength={140}
                  className="h-8 flex-1 rounded border border-white/10 bg-[#1A1917] px-2.5 text-xs text-[#FAF8F4] placeholder-[#6E6A63] focus:border-[#81B64C] focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Gửi tin nhắn"
                  className="flex h-8 w-8 items-center justify-center rounded bg-[#81B64C] text-[#141A0E]"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2 p-3">
            {mode !== 'multiplayer' && (
              <button
                type="button"
                onClick={onUndo}
                disabled={state.history.length === 0 || state.status !== 'active' || botThinking}
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#2E2B28] px-3 text-xs font-semibold text-[#FAF8F4] transition hover:bg-[#383430] disabled:opacity-35"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Đi lại
              </button>
            )}

            {mode === 'multiplayer' && state.status === 'active' && (
              <button
                type="button"
                onClick={onOfferDraw}
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#2E2B28] px-3 text-xs font-semibold text-[#FAF8F4] transition hover:bg-[#383430]"
              >
                <Handshake className="h-3.5 w-3.5" />
                Xin hòa
              </button>
            )}

            {state.status === 'active' ? (
              <button
                type="button"
                onClick={onResign}
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-rose-500/25 bg-[#2B2221] px-3 text-xs font-semibold text-rose-200 transition hover:bg-rose-950/60"
              >
                <Flag className="h-3.5 w-3.5" />
                Đầu hàng
              </button>
            ) : (
              <button
                type="button"
                onClick={mode === 'multiplayer' ? onRematch : onRestart}
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#81B64C] px-3 text-xs font-bold text-[#141A0E] transition hover:bg-[#8FC657]"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                {mode === 'multiplayer' ? `Tái đấu (${room?.rematchCount ?? 0}/2)` : 'Ván mới'}
              </button>
            )}
          </div>

          {/* Board Theme & Sound Pack Switcher */}
          <div className="flex flex-col gap-2 px-3 py-2.5 text-xs text-[#9E988D]">
            <div className="flex items-center justify-between">
              <span>Màu bàn cờ</span>
              <div className="flex items-center gap-1.5">
                {(['chesscom', 'walnut', 'tournament'] as const).map((tid) => {
                  const t = BOARD_THEMES[tid];
                  return (
                    <button
                      key={tid}
                      type="button"
                      aria-label={`Bàn cờ ${t.name}`}
                      onClick={() => onChangeTheme(tid)}
                      className={`grid h-6 w-6 grid-cols-2 overflow-hidden rounded border-2 ${
                        themeId === tid
                          ? 'border-[#81B64C]'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <span style={{ backgroundColor: t.light }} />
                      <span style={{ backgroundColor: t.dark }} />
                      <span style={{ backgroundColor: t.dark }} />
                      <span style={{ backgroundColor: t.light }} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span>Âm thanh</span>
              <div className="grid grid-cols-3 gap-1 rounded-md bg-[#1A1917] p-0.5">
                {SOUND_LIST.map((packId) => (
                  <button
                    key={packId}
                    type="button"
                    data-arena-sound={packId}
                    onClick={() => onChangeSoundPack(packId)}
                    className={`rounded px-2 py-1 text-[11px] font-semibold transition ${
                      soundPack === packId
                        ? 'bg-[#34312D] text-[#FAF8F4]'
                        : 'text-[#8E887E] hover:text-[#E5E0D6]'
                    }`}
                  >
                    {SOUND_PACKS[packId].name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </main>

      {/* Paused Modal */}
      {screenState === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tạm dừng"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
        >
          <div className="animate-pop-in w-full max-w-sm rounded-xl border border-white/15 bg-[#242220] p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-[#FAF8F4]">Tạm dừng ván cờ</h2>
            <p className="mt-1 text-xs text-[#A8A298]">
              Nước thứ {state.fullMoveNumber} · {state.turn === 'w' ? 'Lượt Trắng' : 'Lượt Đen'}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="min-h-[44px] rounded-lg bg-[#81B64C] px-4 font-display text-sm font-bold text-[#141A0E] hover:bg-[#8FC657]"
              >
                Tiếp tục chơi
              </button>
              {mode !== 'multiplayer' && (
                <button
                  type="button"
                  onClick={onRestart}
                  className="min-h-[44px] rounded-lg bg-[#34312D] px-4 text-sm font-semibold text-[#FAF8F4] hover:bg-[#413D38]"
                >
                  Chơi lại từ đầu
                </button>
              )}
              <button
                type="button"
                onClick={onBackToMenu}
                className="min-h-[44px] rounded-lg border border-white/12 bg-transparent px-4 text-sm font-semibold text-[#D6D1C7] hover:bg-white/5"
              >
                Về màn hình chính
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over + Match Analysis Modal */}
      {screenState === 'gameover' && gameOverSummary && showAnalysisModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Kết quả và phân tích trận đấu"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-4"
        >
          <div
            data-testid="post-game-analysis"
            className="animate-pop-in max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl border border-white/15 bg-[#242220] p-5 sm:p-6 shadow-2xl"
          >
            <div className="text-center">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#FAF8F4]">
                {gameOverSummary.headline}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#B8B2A6]">
                {gameOverSummary.detail} · {state.history.length} nước đi
              </p>
            </div>

            {analysis ? (
              <div className="mt-4 flex flex-col gap-3.5">
                {/* Accuracy & Quality Comparison */}
                <div className="grid grid-cols-2 gap-2.5 rounded-lg bg-[#1A1917] p-3">
                  <div className="flex flex-col gap-1 border-r border-white/8 pr-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#D6D1C7]">Quân Trắng</span>
                      <span className="font-mono-nums text-base font-bold text-[#FAF8F4]">
                        {analysis.white.accuracy}%
                      </span>
                    </div>
                    <div className="text-[11px] text-[#9E988D] font-mono-nums">
                      Tuyệt: {analysis.white.brilliant} · Tốt: {analysis.white.good} · Lỗi:{' '}
                      {analysis.white.mistake + analysis.white.blunder}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 pl-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#D6D1C7]">Quân Đen</span>
                      <span className="font-mono-nums text-base font-bold text-[#FAF8F4]">
                        {analysis.black.accuracy}%
                      </span>
                    </div>
                    <div className="text-[11px] text-[#9E988D] font-mono-nums">
                      Tuyệt: {analysis.black.brilliant} · Tốt: {analysis.black.good} · Lỗi:{' '}
                      {analysis.black.mistake + analysis.black.blunder}
                    </div>
                  </div>
                </div>

                {/* Match Style & Key Moment */}
                <div className="rounded-lg border border-white/8 bg-[#1E1C1A] p-3 text-xs">
                  <div className="flex items-center justify-between text-[#A8A298]">
                    <span className="font-semibold text-[#FAF8F4]">Phân tích trận đấu</span>
                    <span>Giai đoạn: {analysis.phaseReached}</span>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-[#D6D1C7]">{analysis.styleSummary}</p>

                  {analysis.keyMoment && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 rounded bg-[#282522] px-2.5 py-2">
                      <span>
                        Bước ngoặt nước {analysis.keyMoment.moveNumber} (
                        {analysis.keyMoment.color === 'w' ? 'Trắng' : 'Đen'}):{' '}
                        <strong className="font-mono-nums text-[#FAF8F4]">
                          {analysis.keyMoment.san}
                        </strong>
                      </span>
                      {analysis.keyMoment.bestSan !== analysis.keyMoment.san && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewIndex(analysis.keyMoment!.plyIndex);
                            setShowAnalysisModal(false);
                          }}
                          className="shrink-0 font-mono-nums text-[11px] font-bold text-[#81B64C] hover:underline"
                        >
                          Nên đi: {analysis.keyMoment.bestSan}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Recommended Strategy / Cách đánh */}
                <div className="rounded-lg border border-white/8 bg-[#1E1C1A] p-3 text-xs">
                  <div className="font-semibold text-[#FAF8F4]">
                    Cách đánh &amp; cải thiện cho ván sau
                  </div>
                  <ul className="mt-1.5 space-y-1.5 text-[#C6C0B5]">
                    {analysis.recommendations.map((rec, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-relaxed">
                        <span className="mt-0.5 font-mono-nums font-bold text-[#81B64C]">
                          {idx + 1}.
                        </span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-lg bg-[#1A1917] p-3 text-center text-xs text-[#A8A298]">
                Ván đấu kết thúc trước khi có nước đi — hãy bắt đầu ván mới để xem phân tích chi tiết.
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2">
              {state.history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAnalysisModal(false)}
                  className="min-h-[40px] rounded-lg border border-white/15 bg-[#2E2B28] px-4 text-xs font-semibold text-[#FAF8F4] hover:bg-[#383430]"
                >
                  Xem lại bàn cờ từng nước
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-start="true"
                  onClick={mode === 'multiplayer' ? onRematch : onRestart}
                  className="min-h-[44px] rounded-lg bg-[#81B64C] px-4 font-display text-sm font-bold text-[#141A0E] hover:bg-[#8FC657]"
                >
                  {mode === 'multiplayer'
                    ? `Tái đấu (${room?.rematchCount ?? 0}/2)`
                    : 'Chơi lại ngay'}
                </button>
                <button
                  type="button"
                  onClick={onBackToMenu}
                  className="min-h-[44px] rounded-lg border border-white/12 bg-[#2B2825] px-4 text-sm font-semibold text-[#FAF8F4] hover:bg-[#35312D]"
                >
                  Về Menu Chính
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
