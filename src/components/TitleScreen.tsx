import React, { useEffect } from 'react';
import {
  Bot,
  Cpu,
  Crosshair,
  Crown,
  Download,
  Flame,
  Gamepad2,
  Globe,
  Maximize2,
  Minimize2,
  Puzzle,
  RefreshCw,
  RotateCcw,
  Share,
  Smartphone,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  getDifficultyTotalGames,
  getDifficultyWinRate,
  summarizeBotStats,
  type BotStatsMap,
} from '../chess/botStats';
import { createInitialState } from '../chess/engine';
import { ChessPieceSvg } from '../chess/pieces';
import { BOARD_THEMES, BOT_PROFILES, MINIGAME_PROFILES, SOUND_PACKS, TIME_CONTROLS } from '../chess/themes';
import type { PublicRoomSummary } from '../chess/useMultiplayer';
import type { BoardThemeId, BotElo, Color, GameMode, MinigameId, SoundPackId } from '../chess/types';

interface TitleScreenProps {
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  selectedBotElo: BotElo;
  onSelectBotElo: (elo: BotElo) => void;
  selectedMinigame: MinigameId;
  onSelectMinigame: (id: MinigameId) => void;
  playerColorPref: Color | 'random';
  onSelectColorPref: (color: Color | 'random') => void;
  selectedTimeId: string;
  onSelectTimeId: (id: string) => void;
  selectedThemeId: BoardThemeId;
  onSelectThemeId: (id: BoardThemeId) => void;
  selectedSoundPack: SoundPackId;
  onSelectSoundPack: (pack: SoundPackId) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  muted: boolean;
  onToggleMute: () => void;
  isOnline: boolean;
  canInstall: boolean;
  isIOS: boolean;
  showInstallGuide: boolean;
  onCloseInstallGuide: () => void;
  onInstallApp: () => void;
  playerName: string;
  onChangePlayerName: (name: string) => void;
  joinCode: string;
  onChangeJoinCode: (code: string) => void;
  openRooms: PublicRoomSummary[];
  mpError: string | null;
  onRefreshRooms: () => void;
  onCreateRoom: () => void;
  onQuickMatch: () => void;
  onJoinRoom: (code: string) => void;
  botStats: BotStatsMap;
  onResetBotStats: () => void;
  onStartLocal: () => void;
}

const PREVIEW_BOARD = createInitialState().board;
const BOT_LIST: BotElo[] = [150, 600, 1200, 2000];
const MINIGAME_LIST: MinigameId[] = ['puzzle', 'shotgun-king', 'joking', 'koth', 'three-check'];
const SOUND_LIST: SoundPackId[] = ['modern', 'classic', 'silent'];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedMode,
  onSelectMode,
  selectedBotElo,
  onSelectBotElo,
  selectedMinigame,
  onSelectMinigame,
  playerColorPref,
  onSelectColorPref,
  selectedTimeId,
  onSelectTimeId,
  selectedThemeId,
  onSelectThemeId,
  selectedSoundPack,
  onSelectSoundPack,
  isFullscreen,
  onToggleFullscreen,
  muted,
  onToggleMute,
  isOnline,
  canInstall,
  isIOS,
  showInstallGuide,
  onCloseInstallGuide,
  onInstallApp,
  playerName,
  onChangePlayerName,
  joinCode,
  onChangeJoinCode,
  openRooms,
  mpError,
  onRefreshRooms,
  onCreateRoom,
  onQuickMatch,
  onJoinRoom,
  botStats,
  onResetBotStats,
  onStartLocal,
}) => {
  const theme = BOARD_THEMES[selectedThemeId];
  const botSummary = summarizeBotStats(botStats);

  useEffect(() => {
    if (selectedMode === 'multiplayer' && isOnline) {
      onRefreshRooms();
    }
  }, [selectedMode, isOnline, onRefreshRooms]);

  // Enter / Space shortcut to start from title screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showInstallGuide) {
        if (e.key === 'Escape') onCloseInstallGuide();
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (selectedMode === 'multiplayer') {
          if (isOnline) onQuickMatch();
        } else {
          onStartLocal();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedMode, isOnline, showInstallGuide, onCloseInstallGuide, onQuickMatch, onStartLocal]);

  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between bg-[#1A1917] px-4 py-4 text-[#F5F2EB] sm:px-8 sm:py-5">
      {/* Subtle architectural board-grid ambient gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{
          background:
            'radial-gradient(circle at 78% 35%, rgba(129, 182, 76, 0.16), transparent 50%), radial-gradient(circle at 18% 82%, rgba(246, 246, 105, 0.06), transparent 45%)',
        }}
      />

      {/* Top compact utility strip */}
      <div className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
        {/* Bespoke inline SVG Title Emblem */}
        <div className="flex items-center gap-3">
          <svg
            viewBox="0 0 44 44"
            className="h-10 w-10 shrink-0"
            aria-hidden="true"
          >
            <rect width="44" height="44" rx="10" fill="#282522" stroke="#81B64C" strokeWidth="1.5" />
            <path
              d="M22 9c5.2.6 8.4 4.2 8.2 14H15c0-4 4.5-4 4.8-7.4 0 0-1.6 1-2.8 1.2-1.3.2-2.6-.5-2.8-1.6-.3-1.1 1.3-2.9 2.3-3.9.3-.3.1-2 1-2.7.7-.5 1.7 0 2.5.4Z"
              fill="#FAF8F4"
              stroke="#81B64C"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <rect x="13" y="31.5" width="18" height="3.2" rx="1.2" fill="#81B64C" />
          </svg>
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-[#FAF8F4] sm:text-2xl">
              Vua Cờ Arena
            </h1>
            <p className="text-xs text-[#A8A298]">
              {isOnline ? 'Sẵn sàng Trực tuyến & Offline' : 'Đang ngoại tuyến · Chơi 2P & Bot mượt mà'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isOnline && (
            <span
              data-testid="offline-badge"
              className="flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 whitespace-nowrap"
            >
              <WifiOff className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Offline · Luyện tập, 2P &amp; Mini Game sẵn sàng</span>
              <span className="sm:hidden">Offline</span>
            </span>
          )}
          {canInstall && (
            <button
              type="button"
              data-testid="pwa-install-btn"
              onClick={onInstallApp}
              className="flex min-h-[40px] items-center gap-2 rounded-lg border border-[#81B64C]/55 bg-[#2A3321] px-3 py-2 text-xs font-semibold text-[#F5F2EB] transition hover:bg-[#354229] whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4 text-[#81B64C]" />
              <span>Tải Về Máy</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Chế độ toàn màn hình'}
            title="Toàn màn hình (Z)"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/12 bg-[#282522] text-[#E5E0D6] transition hover:bg-[#34302C] focus-visible:ring-2 focus-visible:ring-[#81B64C]"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4 text-[#81B64C]" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/12 bg-[#282522] text-[#E5E0D6] transition hover:bg-[#34302C] focus-visible:ring-2 focus-visible:ring-[#81B64C]"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-[#81B64C]" />}
          </button>
        </div>
      </div>

      {/* Main Split Showcase */}
      <main className="relative z-10 mx-auto my-3 grid w-full max-w-6xl grid-cols-1 items-center gap-6 lg:grid-cols-12">
        {/* Left: Mode Selection & Configuration */}
        <section className="flex flex-col gap-3.5 lg:col-span-7">
          <div>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-[#FAF8F4] sm:text-4xl text-balance">
              Chọn chế độ thi đấu
            </h2>
            <p className="mt-1.5 text-sm text-[#B3ADA2]">
              Đánh dấu mũi tên · Ô vàng nước đi · Ô đỏ cảnh báo Vua · Âm thanh gỗ chân thực
            </p>
          </div>

          {/* 4 Primary Game Modes */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="tablist" aria-label="Chế độ chơi">
            <button
              type="button"
              role="tab"
              aria-selected={selectedMode === 'offline-bot'}
              onClick={() => onSelectMode('offline-bot')}
              className={`flex min-h-[48px] flex-col items-start justify-center gap-0.5 rounded-xl border p-2.5 text-left transition sm:p-3 ${
                selectedMode === 'offline-bot'
                  ? 'border-[#81B64C] bg-[#81B64C]/16 text-[#FAF8F4]'
                  : 'border-white/10 bg-[#242220] text-[#B8B2A6] hover:border-white/20 hover:bg-[#2C2926]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Bot className={`h-4 w-4 shrink-0 ${selectedMode === 'offline-bot' ? 'text-[#81B64C]' : ''}`} />
                <span className="font-display text-xs font-bold sm:text-sm whitespace-nowrap">Luyện Tập</span>
              </div>
              <span className="text-[10px] text-[#9E988D] sm:text-[11px]">Bot Offline</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={selectedMode === 'offline-2p'}
              onClick={() => onSelectMode('offline-2p')}
              className={`flex min-h-[48px] flex-col items-start justify-center gap-0.5 rounded-xl border p-2.5 text-left transition sm:p-3 ${
                selectedMode === 'offline-2p'
                  ? 'border-[#81B64C] bg-[#81B64C]/16 text-[#FAF8F4]'
                  : 'border-white/10 bg-[#242220] text-[#B8B2A6] hover:border-white/20 hover:bg-[#2C2926]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Users className={`h-4 w-4 shrink-0 ${selectedMode === 'offline-2p' ? 'text-[#81B64C]' : ''}`} />
                <span className="font-display text-xs font-bold sm:text-sm whitespace-nowrap">Offline 2P</span>
              </div>
              <span className="text-[10px] text-[#9E988D] sm:text-[11px]">Cùng thiết bị</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={selectedMode === 'multiplayer'}
              onClick={() => onSelectMode('multiplayer')}
              className={`flex min-h-[48px] flex-col items-start justify-center gap-0.5 rounded-xl border p-2.5 text-left transition sm:p-3 ${
                selectedMode === 'multiplayer'
                  ? 'border-[#81B64C] bg-[#81B64C]/16 text-[#FAF8F4]'
                  : 'border-white/10 bg-[#242220] text-[#B8B2A6] hover:border-white/20 hover:bg-[#2C2926]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Globe className={`h-4 w-4 shrink-0 ${selectedMode === 'multiplayer' ? 'text-[#81B64C]' : ''}`} />
                <span className="font-display text-xs font-bold sm:text-sm whitespace-nowrap">Multiplayer</span>
              </div>
              <span className="text-[10px] text-[#9E988D] sm:text-[11px]">Đấu trực tuyến</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={selectedMode === 'mini-game'}
              onClick={() => onSelectMode('mini-game')}
              className={`flex min-h-[48px] flex-col items-start justify-center gap-0.5 rounded-xl border p-2.5 text-left transition sm:p-3 ${
                selectedMode === 'mini-game'
                  ? 'border-[#81B64C] bg-[#81B64C]/16 text-[#FAF8F4]'
                  : 'border-white/10 bg-[#242220] text-[#B8B2A6] hover:border-white/20 hover:bg-[#2C2926]'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Gamepad2 className={`h-4 w-4 shrink-0 ${selectedMode === 'mini-game' ? 'text-[#81B64C]' : ''}`} />
                <span className="font-display text-xs font-bold sm:text-sm whitespace-nowrap">Mini Game</span>
              </div>
              <span className="text-[10px] text-[#9E988D] sm:text-[11px]">5 chế độ đặc biệt</span>
            </button>
          </div>

          {/* Mode-Specific Panel */}
          <div className="rounded-xl border border-white/10 bg-[#242220] p-4 sm:p-5">
            {selectedMode === 'offline-bot' && (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#A8A298]">
                    Chọn cấp độ Bot (Hoạt động Offline)
                  </span>
                  <span className="text-xs text-[#81B64C]">150 · 600 · 1200 · 2000 Ultra</span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {BOT_LIST.map((elo) => {
                    const prof = BOT_PROFILES[elo];
                    const active = selectedBotElo === elo;
                    return (
                      <button
                        key={elo}
                        type="button"
                        data-bot-elo={elo}
                        onClick={() => onSelectBotElo(elo)}
                        className={`flex flex-col gap-1.5 rounded-lg border p-3 text-left transition ${
                          active
                            ? 'border-[#81B64C] bg-[#303528]'
                            : 'border-white/10 bg-[#1E1C1A] hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-[#FAF8F4]">
                            {prof.name}
                          </span>
                          <span
                            className="font-mono-nums text-xs font-bold"
                            style={{ color: prof.accentHex }}
                          >
                            {prof.badgeText}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#ABA59A]">{prof.description}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Color & Time row */}
                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-[#A8A298]">Quân của bạn</span>
                    <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#1A1917] p-1">
                      {([
                        ['w', 'Trắng'],
                        ['random', 'Ngẫu nhiên'],
                        ['b', 'Đen'],
                      ] as const).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => onSelectColorPref(val)}
                          className={`min-h-[36px] rounded-md px-2 text-xs font-semibold transition whitespace-nowrap ${
                            playerColorPref === val
                              ? 'bg-[#34312D] text-[#FAF8F4]'
                              : 'text-[#9E988D] hover:text-[#E5E0D6]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-[#A8A298]">Thời gian</span>
                    <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#1A1917] p-1">
                      {TIME_CONTROLS.map((tc) => (
                        <button
                          key={tc.id}
                          type="button"
                          onClick={() => onSelectTimeId(tc.id)}
                          className={`min-h-[36px] rounded-md px-1.5 text-xs font-semibold transition whitespace-nowrap ${
                            selectedTimeId === tc.id
                              ? 'bg-[#34312D] text-[#FAF8F4]'
                              : 'text-[#9E988D] hover:text-[#E5E0D6]'
                          }`}
                        >
                          {tc.minutes === 0 ? 'Vô hạn' : `${tc.minutes}p`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Bot Win / Loss / Draw Record Dashboard (localStorage) */}
                <div
                  data-testid="bot-stats-dashboard"
                  className="rounded-xl border border-white/10 bg-[#1B1917] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Trophy className="h-4 w-4 shrink-0 text-amber-400" />
                      <span className="font-display text-xs font-bold uppercase tracking-wider text-[#FAF8F4]">
                        Thành Tích Đấu Bot
                      </span>
                      <span
                        data-testid="bot-stats-summary"
                        className="rounded-md bg-[#282522] px-2 py-0.5 font-mono-nums text-[11px] font-semibold text-[#D6D1C7]"
                      >
                        {botSummary.totalGames > 0
                          ? `${botSummary.wins}T · ${botSummary.draws}H · ${botSummary.losses}B (${botSummary.winRate}%)`
                          : 'Chưa có trận nào'}
                      </span>
                    </div>
                    <button
                      type="button"
                      data-testid="reset-bot-stats-btn"
                      disabled={botSummary.totalGames === 0}
                      onClick={onResetBotStats}
                      className="flex min-h-[28px] items-center gap-1 rounded-md border border-white/10 bg-[#262320] px-2 py-1 text-[11px] font-medium text-[#B8B2A6] transition hover:border-rose-400/40 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Đặt lại
                    </button>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {BOT_LIST.map((elo) => {
                      const rec = botStats[elo];
                      const prof = BOT_PROFILES[elo];
                      const total = getDifficultyTotalGames(rec);
                      const winRate = getDifficultyWinRate(rec);
                      const wPct = total > 0 ? (rec.wins / total) * 100 : 0;
                      const dPct = total > 0 ? (rec.draws / total) * 100 : 0;
                      const lPct = total > 0 ? (rec.losses / total) * 100 : 0;

                      return (
                        <div
                          key={elo}
                          data-bot-stat-row={elo}
                          className={`flex flex-col justify-between rounded-lg border px-2.5 py-2 ${
                            selectedBotElo === elo
                              ? 'border-[#81B64C]/45 bg-[#262A20]'
                              : 'border-white/8 bg-[#22201D]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className="font-mono-nums text-[11px] font-bold"
                              style={{ color: prof.accentHex }}
                            >
                              {elo === 2000 ? '2000★' : `${elo} Elo`}
                            </span>
                            <span className="font-mono-nums text-[10px] text-[#9E988D]">
                              {total > 0 ? `${winRate}%` : '—'}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between font-mono-nums text-[11px] font-semibold">
                            <span className="text-[#81B64C]" title="Thắng">
                              {rec.wins}T
                            </span>
                            <span className="text-amber-300" title="Hòa">
                              {rec.draws}H
                            </span>
                            <span className="text-rose-400" title="Thua">
                              {rec.losses}B
                            </span>
                          </div>
                          <div className="mt-1.5 flex h-1 w-full overflow-hidden rounded-full bg-black/50">
                            {total > 0 && (
                              <>
                                <span className="h-full bg-[#81B64C]" style={{ width: `${wPct}%` }} />
                                <span className="h-full bg-amber-400" style={{ width: `${dPct}%` }} />
                                <span className="h-full bg-rose-500" style={{ width: `${lPct}%` }} />
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {selectedMode === 'offline-2p' && (
              <div className="flex flex-col gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-[#FAF8F4]">
                    Chơi 2 người trên cùng thiết bị
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#ABA59A]">
                    Trắng đi trước, Đen đi sau. Hỗ trợ kéo thả, chạm chọn trên màn hình cảm ứng và xoay bàn cờ linh hoạt. Chơi hoàn toàn Offline không cần Internet.
                  </p>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-[#A8A298]">Đồng hồ mỗi bên</span>
                  <div className="grid grid-cols-4 gap-1.5 rounded-lg bg-[#1A1917] p-1">
                    {TIME_CONTROLS.map((tc) => (
                      <button
                        key={tc.id}
                        type="button"
                        onClick={() => onSelectTimeId(tc.id)}
                        className={`min-h-[40px] rounded-md px-2 text-xs font-semibold transition whitespace-nowrap ${
                          selectedTimeId === tc.id
                            ? 'bg-[#34312D] text-[#FAF8F4]'
                            : 'text-[#9E988D] hover:text-[#E5E0D6]'
                        }`}
                      >
                        {tc.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {selectedMode === 'multiplayer' && (
              <div className="flex flex-col gap-4">
                {!isOnline && (
                  <div
                    data-testid="mp-offline-notice"
                    className="flex items-start gap-2.5 rounded-lg border border-amber-400/40 bg-amber-500/12 p-3 text-xs text-amber-100"
                  >
                    <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    <div>
                      <div className="font-bold text-amber-200">
                        Chế độ Online cần kết nối WiFi / Internet
                      </div>
                      <p className="mt-0.5 text-amber-100/85">
                        Bạn đang ngoại tuyến. Hãy chuyển sang <strong>Luyện Tập</strong>, <strong>Offline 2P</strong> hoặc <strong>Mini Game</strong> để chơi không cần mạng!
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="mp-name" className="mb-1 block text-xs font-medium text-[#A8A298]">
                      Tên kỳ thủ
                    </label>
                    <input
                      id="mp-name"
                      type="text"
                      value={playerName}
                      onChange={(e) => onChangePlayerName(e.target.value)}
                      placeholder="Nhập tên của bạn..."
                      maxLength={24}
                      disabled={!isOnline}
                      className="h-10 w-full rounded-lg border border-white/12 bg-[#1A1917] px-3 text-sm text-[#FAF8F4] placeholder-[#6E6A63] focus:border-[#81B64C] focus:outline-none disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label htmlFor="mp-code" className="mb-1 block text-xs font-medium text-[#A8A298]">
                      Vào phòng bằng mã
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="mp-code"
                        type="text"
                        value={joinCode}
                        onChange={(e) => onChangeJoinCode(e.target.value.toUpperCase())}
                        placeholder="VD: K9F4M2"
                        maxLength={8}
                        disabled={!isOnline}
                        className="h-10 w-full rounded-lg border border-white/12 bg-[#1A1917] px-3 font-mono-nums text-sm uppercase text-[#FAF8F4] placeholder-[#6E6A63] focus:border-[#81B64C] focus:outline-none disabled:opacity-50"
                      />
                      <button
                        type="button"
                        disabled={!isOnline || !joinCode.trim()}
                        onClick={() => onJoinRoom(joinCode)}
                        className="h-10 rounded-lg bg-[#34312D] px-3.5 text-xs font-bold text-[#FAF8F4] transition hover:bg-[#433F3A] disabled:opacity-40 whitespace-nowrap shrink-0"
                      >
                        Vào
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={onCreateRoom}
                    className="min-h-[40px] rounded-lg border border-white/15 bg-[#2E2B28] px-4 py-2 text-xs font-bold text-[#FAF8F4] transition hover:bg-[#3A3632] disabled:opacity-40 whitespace-nowrap"
                  >
                    Tạo Phòng Riêng / Mới
                  </button>
                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={onRefreshRooms}
                    className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#1E1C1A] px-3 py-2 text-xs font-medium text-[#B8B2A6] transition hover:text-[#FAF8F4] disabled:opacity-40 whitespace-nowrap"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Làm mới phòng chờ
                  </button>
                </div>

                {mpError && (
                  <p className="rounded-lg border border-rose-500/35 bg-rose-500/12 px-3 py-2 text-xs font-medium text-rose-200">
                    {mpError}
                  </p>
                )}

                {openRooms.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-[#A8A298]">Phòng đang chờ đối thủ</span>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {openRooms.map((r) => (
                        <button
                          key={r.code}
                          type="button"
                          onClick={() => onJoinRoom(r.code)}
                          className="flex min-h-[40px] items-center justify-between rounded-lg border border-white/10 bg-[#1A1917] px-3 py-2 text-left text-xs transition hover:border-[#81B64C]"
                        >
                          <span className="truncate font-semibold text-[#FAF8F4]">{r.hostName}</span>
                          <span className="font-mono-nums text-[#81B64C]">
                            {r.code} · {r.minutes === 0 ? '∞' : `${r.minutes}p`}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {selectedMode === 'mini-game' && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#A8A298]">
                    Chọn chế độ Mini Game đặc biệt
                  </span>
                  <span className="text-xs text-[#81B64C]">Puzzle · Shotgun · Joking · KOTH · 3-Check</span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {MINIGAME_LIST.map((mgId) => {
                    const mg = MINIGAME_PROFILES[mgId];
                    const active = selectedMinigame === mgId;
                    const Icon =
                      mgId === 'puzzle'
                        ? Puzzle
                        : mgId === 'shotgun-king'
                          ? Crosshair
                          : mgId === 'joking'
                            ? Flame
                            : mgId === 'koth'
                              ? Crown
                              : Zap;
                    return (
                      <button
                        key={mgId}
                        type="button"
                        data-minigame-card={mgId}
                        onClick={() => onSelectMinigame(mgId)}
                        className={`flex flex-col gap-1 rounded-lg border p-3 text-left transition ${
                          active
                            ? 'border-[#81B64C] bg-[#303528]'
                            : 'border-white/10 bg-[#1E1C1A] hover:border-white/20'
                        } ${mgId === 'joking' ? 'sm:col-span-2' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Icon className="h-4 w-4 shrink-0" style={{ color: mg.accentHex }} />
                            <span className="font-display text-sm font-bold text-[#FAF8F4]">
                              {mg.name}
                            </span>
                          </div>
                          <span
                            className="text-[11px] font-bold"
                            style={{ color: mg.accentHex }}
                          >
                            {mg.tagline}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#ABA59A]">{mg.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Board Theme & Sound Pack Settings */}
            <div className="mt-4 flex flex-col gap-3 border-t border-white/8 pt-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-xs font-medium text-[#A8A298]">Giao diện bàn cờ</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['chesscom', 'walnut', 'tournament'] as const).map((tid) => {
                    const t = BOARD_THEMES[tid];
                    const active = selectedThemeId === tid;
                    return (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => onSelectThemeId(tid)}
                        className={`flex min-h-[34px] items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? 'border-[#81B64C] bg-[#303528] text-[#FAF8F4]'
                            : 'border-white/10 bg-[#1A1917] text-[#B3ADA2] hover:border-white/20'
                        }`}
                      >
                        <span className="grid h-3.5 w-3.5 grid-cols-2 overflow-hidden rounded-sm">
                          <span style={{ backgroundColor: t.light }} />
                          <span style={{ backgroundColor: t.dark }} />
                          <span style={{ backgroundColor: t.dark }} />
                          <span style={{ backgroundColor: t.light }} />
                        </span>
                        <span className="whitespace-nowrap">{t.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-xs font-medium text-[#A8A298]">Gói âm thanh</span>
                <div
                  role="group"
                  aria-label="Chọn gói âm thanh"
                  className="grid grid-cols-3 gap-1 rounded-lg bg-[#1A1917] p-1"
                >
                  {SOUND_LIST.map((packId) => {
                    const pack = SOUND_PACKS[packId];
                    const active = selectedSoundPack === packId;
                    return (
                      <button
                        key={packId}
                        type="button"
                        data-sound-pack={packId}
                        title={pack.description}
                        onClick={() => onSelectSoundPack(packId)}
                        className={`min-h-[32px] rounded-md px-3 text-xs font-semibold transition whitespace-nowrap ${
                          active
                            ? 'bg-[#34312D] text-[#FAF8F4]'
                            : 'text-[#9E988D] hover:text-[#E5E0D6]'
                        }`}
                      >
                        {pack.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Primary Start CTA */}
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              data-start="true"
              disabled={selectedMode === 'multiplayer' && !isOnline}
              onClick={selectedMode === 'multiplayer' ? onQuickMatch : onStartLocal}
              className="flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl bg-[#81B64C] px-8 py-3 font-display text-base font-bold text-[#141A0E] shadow-[0_6px_0_#537B2D] transition active:translate-y-[2px] active:shadow-[0_3px_0_#537B2D] hover:bg-[#8FC657] focus-visible:ring-2 focus-visible:ring-white disabled:opacity-45 disabled:shadow-none disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Cpu className="h-5 w-5" />
              {selectedMode === 'multiplayer'
                ? isOnline
                  ? 'Ghép Trận Nhanh Online'
                  : 'Cần WiFi để chơi Online'
                : selectedMode === 'offline-2p'
                  ? 'Bắt Đầu Ván 2 Người'
                  : selectedMode === 'mini-game'
                    ? MINIGAME_PROFILES[selectedMinigame].ctaLabel
                    : `Đấu Với Bot ${selectedBotElo === 2000 ? '2000 Ultra' : `${selectedBotElo} Elo`}`}
            </button>
            <span className="text-xs text-[#9E988D]">
              Hoặc nhấn phím <strong className="font-semibold text-[#D6D1C7]">Enter</strong> để vào ván ngay
            </span>
          </div>
        </section>

        {/* Right: Hero Showcase Chessboard */}
        <section className="hidden lg:flex lg:col-span-5 lg:justify-center">
          <div className="w-full max-w-[430px] rounded-xl border border-white/10 bg-[#242220] p-3.5 shadow-2xl">
            <div className="mb-2.5 flex items-center justify-between text-xs text-[#ABA59A]">
              <span className="font-semibold text-[#FAF8F4]">
                {selectedMode === 'offline-bot'
                  ? BOT_PROFILES[selectedBotElo].title
                  : selectedMode === 'offline-2p'
                    ? 'Bàn Cờ Offline 2 Người'
                    : selectedMode === 'mini-game'
                      ? MINIGAME_PROFILES[selectedMinigame].name
                      : 'Đấu Trường Trực Tuyến'}
              </span>
              <span className="font-mono-nums">{theme.name}</span>
            </div>
            <div className="relative aspect-square w-full overflow-hidden rounded-md ring-1 ring-black/50">
              <div className="grid h-full w-full grid-cols-8 grid-rows-8">
                {PREVIEW_BOARD.map((piece, idx) => {
                  const r = Math.floor(idx / 8);
                  const c = idx % 8;
                  const isLight = (r + c) % 2 === 0;
                  // Showcase Chess.com yellow origin/dest squares on e2->e4 & red danger example
                  const isSampleYellow = idx === 52 || idx === 36;
                  return (
                    <div
                      key={idx}
                      className="relative flex items-center justify-center p-[6%]"
                      style={{
                        backgroundColor: isLight ? theme.light : theme.dark,
                      }}
                    >
                      {isSampleYellow && (
                        <span
                          className="absolute inset-0"
                          style={{ backgroundColor: 'rgba(246, 246, 105, 0.55)' }}
                        />
                      )}
                      {piece && (
                        <div className="relative z-10 h-full w-full">
                          <ChessPieceSvg color={piece.color} type={piece.type} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              {/* Showcase Arrow e2 -> e4 */}
              <svg viewBox="0 0 800 800" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                <line
                  x1="450"
                  y1="625"
                  x2="450"
                  y2="480"
                  stroke="rgba(245, 158, 11, 0.85)"
                  strokeWidth="18"
                  strokeLinecap="round"
                />
                <polygon points="450,445 426,490 474,490" fill="rgba(245, 158, 11, 0.85)" />
              </svg>
            </div>
          </div>
        </section>
      </main>

      {/* Bottom single-line flat control hint */}
      <footer className="relative z-10 mx-auto w-full max-w-6xl text-center text-xs text-[#8E887E]">
        Nhấp hoặc kéo quân · Nhấn giữ quân rồi chọn ô (hoặc chuột phải) để vẽ mũi tên · Phím F lật bàn · Phím Z toàn màn hình · Esc tạm dừng
      </footer>

      {/* PWA Install Guide Modal (Android Chrome / iOS Safari / Offline Ready) */}
      {showInstallGuide && (
        <div
          data-testid="pwa-install-guide"
          role="dialog"
          aria-modal="true"
          aria-label="Tải ứng dụng về điện thoại"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="animate-pop-in w-full max-w-md rounded-2xl border border-white/15 bg-[#22201E] p-5 text-[#FAF8F4] shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#81B64C]/20 text-[#81B64C]">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold">
                    Tải Vua Cờ Arena về điện thoại
                  </h3>
                  <p className="text-xs text-[#ABA59A]">
                    Chơi không cần WiFi ở Luyện Tập, 2 Người &amp; Mini Game
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng hướng dẫn tải"
                onClick={onCloseInstallGuide}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#ABA59A] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs text-[#D6D1C7]">
              {isIOS ? (
                <div className="rounded-xl border border-white/10 bg-[#181715] p-3.5">
                  <div className="flex items-center gap-2 font-bold text-[#FAF8F4]">
                    <Share className="h-4 w-4 text-[#81B64C]" />
                    Trên iPhone / iPad (Safari):
                  </div>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4 leading-relaxed">
                    <li>
                      Nhấn nút <strong>Chia sẻ (Share)</strong> ở thanh dưới trình duyệt Safari.
                    </li>
                    <li>
                      Cuộn xuống và chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong>.
                    </li>
                    <li>
                      Mở biểu tượng <strong>Vua Cờ</strong> từ màn hình chính — chơi mượt ngay cả khi tắt WiFi!
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-xl border border-white/10 bg-[#181715] p-3.5">
                  <div className="flex items-center gap-2 font-bold text-[#FAF8F4]">
                    <Download className="h-4 w-4 text-[#81B64C]" />
                    Trên Android / Google Chrome:
                  </div>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4 leading-relaxed">
                    <li>
                      Mở link bằng trình duyệt <strong>Google Chrome</strong> (thoát cửa sổ nhúng nếu có).
                    </li>
                    <li>
                      Nhấn biểu tượng <strong>⋮ (Menu)</strong> góc trên bên phải và chọn{' '}
                      <strong>Cài đặt ứng dụng</strong> hoặc <strong>Thêm vào màn hình chính</strong>.
                    </li>
                    <li>
                      Sau khi cài xong, chế độ <strong>Luyện Tập</strong>, <strong>Offline 2P</strong> và{' '}
                      <strong>Mini Game</strong> hoạt động hoàn toàn không cần WiFi!
                    </li>
                  </ol>
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#181715] px-3 py-2">
              <span className="truncate font-mono text-[11px] text-[#ABA59A]">
                {typeof window !== 'undefined' ? window.location.origin : ''}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined' && navigator.clipboard) {
                    void navigator.clipboard.writeText(window.location.origin);
                  }
                }}
                className="shrink-0 rounded-lg border border-white/15 bg-[#282522] px-2.5 py-1 text-[11px] font-semibold text-[#FAF8F4] hover:bg-[#34302C]"
              >
                Sao chép link
              </button>
            </div>

            <button
              type="button"
              onClick={onCloseInstallGuide}
              className="mt-4 min-h-[42px] w-full rounded-xl bg-[#81B64C] font-display text-sm font-bold text-[#141A0E] hover:bg-[#8FC657]"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
