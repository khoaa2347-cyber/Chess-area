import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { normalizeAndValidateArrow } from './chess/analysis';
import { respondToPlayerInteraction } from './chess/bot';
import { requestBotMove } from './chess/botClient';
import {
  loadBotStats,
  recordBotOutcome,
  resetBotStats,
  saveBotStats,
  type BotOutcome,
  type BotStatsMap,
} from './chess/botStats';
import { applyMove, createInitialState, oppositeColor, parseFen } from './chess/engine';
import type { ShotgunGameEndResult } from './chess/shotgunKing';
import {
  loadShotgunStats,
  recordShotgunRun,
  saveShotgunStats,
  type ShotgunMetaStats,
  type ShotgunRunReward,
} from './chess/shotgunStats';
import { sfx } from './chess/sfx';
import { BOT_PROFILES, TIME_CONTROLS } from './chess/themes';
import type {
  ArrowAnnotation,
  ArrowColor,
  BoardThemeId,
  BotElo,
  BotTaunt,
  ChessState,
  Color,
  GameMode,
  MinigameId,
  Move,
  ScreenState,
  SoundPackId,
  SquareAnnotation,
  SquareIndex,
} from './chess/types';
import { useMultiplayer } from './chess/useMultiplayer';
import { useOfflineAndInstall } from './chess/useOffline';
import { GameArena } from './components/GameArena';
import { MinigameArena } from './components/MinigameArena';
import { TitleScreen } from './components/TitleScreen';

function readInitialQueryParams() {
  if (typeof window === 'undefined') {
    return {
      autostart: false,
      mode: 'offline-bot' as GameMode,
      bot: 600 as BotElo,
      minigame: 'puzzle' as MinigameId,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const autostart = params.get('autostart') === '1';
  const modeParam = params.get('mode');
  const botParam = Number(params.get('bot'));
  const mgParam = params.get('minigame');
  const mode: GameMode =
    modeParam === 'offline-2p' ||
    modeParam === 'multiplayer' ||
    modeParam === 'offline-bot' ||
    modeParam === 'mini-game'
      ? modeParam
      : 'offline-bot';
  const bot: BotElo =
    botParam === 150 || botParam === 600 || botParam === 1200 || botParam === 2000
      ? botParam
      : 600;
  const minigame: MinigameId =
    mgParam === 'puzzle' ||
    mgParam === 'shotgun-king' ||
    mgParam === 'joking' ||
    mgParam === 'koth' ||
    mgParam === 'three-check'
      ? mgParam
      : 'puzzle';
  return { autostart, mode, bot, minigame };
}

export default function App() {
  const initialParams = useMemo(() => readInitialQueryParams(), []);

  const [screenState, setScreenState] = useState<ScreenState>(
    initialParams.autostart ? 'playing' : 'title'
  );
  const [selectedMode, setSelectedMode] = useState<GameMode>(initialParams.mode);
  const [selectedBotElo, setSelectedBotElo] = useState<BotElo>(initialParams.bot);
  const [selectedMinigame, setSelectedMinigame] = useState<MinigameId>(initialParams.minigame);
  const [playerColorPref, setPlayerColorPref] = useState<Color | 'random'>('w');
  const [selectedTimeId, setSelectedTimeId] = useState<string>('rapid-10');
  const [selectedThemeId, setSelectedThemeId] = useState<BoardThemeId>('chesscom');
  const [soundPack, setSoundPack] = useState<SoundPackId>(() => {
    if (typeof window === 'undefined') return 'modern';
    const saved = window.localStorage.getItem('vuaco_sound_pack');
    return saved === 'classic' || saved === 'silent' || saved === 'modern' ? saved : 'modern';
  });
  const lastActiveSoundPackRef = useRef<Exclude<SoundPackId, 'silent'>>(
    soundPack === 'silent' ? 'modern' : soundPack
  );
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Active local game state
  const [localState, setLocalState] = useState<ChessState>(() => createInitialState());
  const [playerColor, setPlayerColor] = useState<Color>('w');
  const [orientation, setOrientation] = useState<Color>('w');
  const [whiteTimeMs, setWhiteTimeMs] = useState(10 * 60 * 1000);
  const [blackTimeMs, setBlackTimeMs] = useState(10 * 60 * 1000);

  // Bot interaction state
  const [botThinking, setBotThinking] = useState(false);
  const [botTaunt, setBotTaunt] = useState<BotTaunt | null>(() =>
    initialParams.autostart && initialParams.bot === 2000
      ? {
          id: 'init',
          text: BOT_PROFILES[2000].greeting,
          mood: 'greeting',
          timestamp: Date.now(),
        }
      : null
  );
  const predictedRepliesRef = useRef<string[]>([]);
  const lastEvalRef = useRef<number>(0);
  const [botStats, setBotStats] = useState<BotStatsMap>(() => loadBotStats());
  const recordedBotGameRef = useRef(false);
  const [shotgunStats, setShotgunStats] = useState<ShotgunMetaStats>(() => loadShotgunStats());
  const [lastShotgunReward, setLastShotgunReward] = useState<ShotgunRunReward | null>(null);

  // Annotations
  const [arrows, setArrows] = useState<ArrowAnnotation[]>([]);
  const [markedSquares, setMarkedSquares] = useState<SquareAnnotation[]>([]);
  const [annotationColor, setAnnotationColor] = useState<ArrowColor>('amber');
  const [boardNotice, setBoardNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  // Multiplayer state
  const mp = useMultiplayer();
  const [playerName, setPlayerName] = useState('Kỳ Thủ');
  const [joinCode, setJoinCode] = useState('');
  const prevMpHistoryLenRef = useRef(0);
  const prevMpStatusRef = useRef<string>('active');

  const {
    isOnline,
    canInstall,
    isIOS,
    showInstallGuide,
    setShowInstallGuide,
    triggerInstall,
  } = useOfflineAndInstall();

  const timeControl = useMemo(
    () => TIME_CONTROLS.find((t) => t.id === selectedTimeId) ?? TIME_CONTROLS[2],
    [selectedTimeId]
  );

  const muted = soundPack === 'silent';

  // Sync soundPack to SFX engine & localStorage
  useEffect(() => {
    sfx.setSoundPack(soundPack);
    if (soundPack !== 'silent') {
      lastActiveSoundPackRef.current = soundPack;
    }
    try {
      window.localStorage.setItem('vuaco_sound_pack', soundPack);
    } catch {
      // ignore storage quota errors
    }
  }, [soundPack]);

  // Mirror screenState to document.body.dataset.state & fullscreen dataset
  useEffect(() => {
    document.body.dataset.state = screenState;
  }, [screenState]);

  useEffect(() => {
    document.body.dataset.fullscreen = isFullscreen ? 'true' : 'false';
  }, [isFullscreen]);

  // Sync native fullscreen change events
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen((prev) => (prev ? false : prev));
      } else {
        setIsFullscreen(true);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Unlock WebAudio on first user gesture
  useEffect(() => {
    const unlock = () => sfx.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const showNotice = useCallback((msg: string) => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setBoardNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => {
      setBoardNotice(null);
      noticeTimerRef.current = null;
    }, 2100);
  }, []);

  const activeState =
    selectedMode === 'multiplayer' && mp.room ? mp.room.state : localState;

  const playSoundForMoveRecord = useCallback((stateAfter: ChessState) => {
    const last = stateAfter.history[stateAfter.history.length - 1];
    if (!last) return;
    if (last.isCheckmate || last.isCheck) {
      sfx.playCheck();
    } else if (last.move.promotion) {
      sfx.playPromote();
    } else if (last.move.isCastleKing || last.move.isCastleQueen) {
      sfx.playCastle();
    } else if (last.move.captured || last.move.isEnPassant) {
      sfx.playCapture();
    } else {
      sfx.playMove();
    }
  }, []);

  const startLocalGame = useCallback(
    (modeOverride?: GameMode) => {
      const targetMode = modeOverride ?? selectedMode;
      const chosenColor: Color =
        targetMode === 'offline-2p'
          ? 'w'
          : playerColorPref === 'random'
            ? Math.random() < 0.5
              ? 'w'
              : 'b'
            : playerColorPref;

      const fresh = createInitialState();
      const startMs = timeControl.minutes * 60 * 1000;
      recordedBotGameRef.current = false;
      setLocalState(fresh);
      setPlayerColor(chosenColor);
      setOrientation(chosenColor);
      setWhiteTimeMs(startMs);
      setBlackTimeMs(startMs);
      setArrows([]);
      setMarkedSquares([]);
      setBotThinking(false);
      predictedRepliesRef.current = [];
      lastEvalRef.current = 0;

      if (targetMode === 'offline-bot' && selectedBotElo === 2000) {
        setBotTaunt({
          id: `greet-${Date.now()}`,
          text: BOT_PROFILES[2000].greeting,
          mood: 'greeting',
          timestamp: Date.now(),
        });
      } else {
        setBotTaunt(null);
      }

      setScreenState('playing');
      sfx.unlock();
      sfx.playGameStart();
    },
    [selectedMode, playerColorPref, timeControl.minutes, selectedBotElo]
  );

  // Record finished offline-bot match outcomes once into localStorage
  useEffect(() => {
    if (
      selectedMode !== 'offline-bot' ||
      localState.status === 'active' ||
      recordedBotGameRef.current ||
      (screenState !== 'playing' && screenState !== 'gameover')
    ) {
      return;
    }
    recordedBotGameRef.current = true;
    const outcome: BotOutcome =
      localState.winner === 'draw'
        ? 'draw'
        : localState.winner === playerColor
          ? 'win'
          : 'loss';
    setBotStats((prev) => {
      const next = recordBotOutcome(prev, selectedBotElo, outcome);
      saveBotStats(next);
      return next;
    });
  }, [
    selectedMode,
    screenState,
    localState.status,
    localState.winner,
    playerColor,
    selectedBotElo,
  ]);

  const handleResetBotStats = useCallback(() => {
    sfx.playUiTick();
    setBotStats(resetBotStats());
  }, []);

  // Sync multiplayer state transitions & SFX
  useEffect(() => {
    if (selectedMode !== 'multiplayer' || !mp.room) return;

    if (screenState === 'title') {
      setScreenState('playing');
      if (mp.myColor === 'b') setOrientation('b');
      else setOrientation('w');
      setWhiteTimeMs(mp.room.whiteTimeMs);
      setBlackTimeMs(mp.room.blackTimeMs);
      prevMpHistoryLenRef.current = mp.room.state.history.length;
      prevMpStatusRef.current = mp.room.state.status;
      sfx.playGameStart();
      return;
    }

    setWhiteTimeMs(mp.room.whiteTimeMs);
    setBlackTimeMs(mp.room.blackTimeMs);

    const newLen = mp.room.state.history.length;
    if (newLen > prevMpHistoryLenRef.current) {
      playSoundForMoveRecord(mp.room.state);
      setArrows([]);
      setMarkedSquares([]);
    }
    prevMpHistoryLenRef.current = newLen;

    if (mp.room.state.status !== 'active' && prevMpStatusRef.current === 'active') {
      const w = mp.room.state.winner;
      const outcome = w === 'draw' ? 'draw' : w === mp.myColor ? 'win' : 'loss';
      sfx.playGameEnd(outcome);
      setScreenState('gameover');
    } else if (mp.room.state.status === 'active' && prevMpStatusRef.current !== 'active') {
      setScreenState('playing');
      if (mp.myColor === 'b') setOrientation('b');
      else setOrientation('w');
      sfx.playGameStart();
    }
    prevMpStatusRef.current = mp.room.state.status;
  }, [selectedMode, mp.room, mp.myColor, screenState, playSoundForMoveRecord]);

  // Local Clock Tick
  useEffect(() => {
    if (screenState !== 'playing' || timeControl.minutes === 0) return;
    if (selectedMode === 'multiplayer') {
      if (
        !mp.room ||
        mp.room.state.status !== 'active' ||
        mp.room.state.history.length === 0 ||
        !mp.room.players.w ||
        !mp.room.players.b
      ) {
        return;
      }
      const timer = window.setInterval(() => {
        if (mp.room?.state.turn === 'w') {
          setWhiteTimeMs((t) => Math.max(0, t - 100));
        } else {
          setBlackTimeMs((t) => Math.max(0, t - 100));
        }
      }, 100);
      return () => window.clearInterval(timer);
    }

    if (localState.status !== 'active' || localState.history.length === 0) return;

    const timer = window.setInterval(() => {
      if (localState.turn === 'w') {
        setWhiteTimeMs((prev) => {
          const next = Math.max(0, prev - 100);
          if (next === 0) {
            setLocalState((s) => ({ ...s, status: 'timeout', winner: 'b' }));
            sfx.playGameEnd(selectedMode === 'offline-bot' && playerColor === 'w' ? 'loss' : 'win');
            setScreenState('gameover');
          }
          return next;
        });
      } else {
        setBlackTimeMs((prev) => {
          const next = Math.max(0, prev - 100);
          if (next === 0) {
            setLocalState((s) => ({ ...s, status: 'timeout', winner: 'w' }));
            sfx.playGameEnd(selectedMode === 'offline-bot' && playerColor === 'b' ? 'loss' : 'win');
            setScreenState('gameover');
          }
          return next;
        });
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [
    screenState,
    timeControl.minutes,
    selectedMode,
    localState.status,
    localState.history.length,
    localState.turn,
    playerColor,
    mp.room,
  ]);

  // Bot Turn Execution
  useEffect(() => {
    if (
      screenState !== 'playing' ||
      selectedMode !== 'offline-bot' ||
      localState.status !== 'active' ||
      localState.turn === playerColor
    ) {
      return;
    }

    let cancelled = false;
    setBotThinking(true);
    const delay = BOT_PROFILES[selectedBotElo].thinkingDelayMs;

    const timer = window.setTimeout(async () => {
      try {
        const decision = await requestBotMove(
          localState,
          selectedBotElo,
          predictedRepliesRef.current
        );
        if (cancelled) return;

        const nextState = applyMove(localState, decision.move);
        if (timeControl.minutes > 0 && timeControl.increment > 0) {
          if (localState.turn === 'w') {
            setWhiteTimeMs((t) => t + timeControl.increment * 1000);
          } else {
            setBlackTimeMs((t) => t + timeControl.increment * 1000);
          }
        }

        predictedRepliesRef.current = decision.predictedPlayerReplies;
        lastEvalRef.current = decision.evalCp;
        if (decision.taunt) {
          setBotTaunt(decision.taunt);
          if (nextState.status === 'active') {
            setTimeout(() => sfx.playTaunt(), 180);
          }
        }

        setLocalState(nextState);
        playSoundForMoveRecord(nextState);

        if (nextState.status !== 'active') {
          const outcome =
            nextState.winner === 'draw'
              ? 'draw'
              : nextState.winner === playerColor
                ? 'win'
                : 'loss';
          setTimeout(() => {
            sfx.playGameEnd(outcome);
            setScreenState('gameover');
          }, 360);
        }
      } finally {
        if (!cancelled) setBotThinking(false);
      }
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    screenState,
    selectedMode,
    localState,
    playerColor,
    selectedBotElo,
    timeControl.minutes,
    timeControl.increment,
    playSoundForMoveRecord,
  ]);

  const handlePlayerMove = useCallback(
    (move: Move) => {
      if (selectedMode === 'multiplayer') {
        mp.sendMove(move);
        return;
      }

      try {
        const next = applyMove(localState, move);
        if (timeControl.minutes > 0 && timeControl.increment > 0 && localState.history.length > 0) {
          if (localState.turn === 'w') {
            setWhiteTimeMs((t) => t + timeControl.increment * 1000);
          } else {
            setBlackTimeMs((t) => t + timeControl.increment * 1000);
          }
        }

        setLocalState(next);
        setArrows([]);
        setMarkedSquares([]);
        playSoundForMoveRecord(next);

        if (next.status !== 'active') {
          const outcome =
            next.winner === 'draw'
              ? 'draw'
              : selectedMode === 'offline-bot'
                ? next.winner === playerColor
                  ? 'win'
                  : 'loss'
                : 'win';
          setTimeout(() => {
            sfx.playGameEnd(outcome);
            setScreenState('gameover');
          }, 360);
        }
      } catch {
        sfx.playIllegal();
      }
    },
    [
      selectedMode,
      mp,
      localState,
      timeControl.minutes,
      timeControl.increment,
      playSoundForMoveRecord,
      playerColor,
    ]
  );

  const handleIllegalAttempt = useCallback(
    (_sq: SquareIndex, reason: string) => {
      sfx.playIllegal();
      showNotice(reason);
    },
    [showNotice]
  );

  const handleAddArrow = useCallback(
    (rawArrow: ArrowAnnotation, replaceFrom = false) => {
      const normalized = normalizeAndValidateArrow(
        activeState.board,
        rawArrow.from,
        rawArrow.to,
        rawArrow.color
      );
      const arrow = normalized.arrow;

      if (normalized.corrected && normalized.message) {
        showNotice(normalized.message);
      }
      sfx.playArrowTick();

      setArrows((prev) => {
        const exactIdx = prev.findIndex((a) => a.from === arrow.from && a.to === arrow.to);
        if (exactIdx >= 0) {
          return prev.filter((_, i) => i !== exactIdx);
        }
        if (replaceFrom) {
          const filtered = prev.filter((a) => a.from !== arrow.from);
          return [...filtered, arrow];
        }
        return [...prev, arrow];
      });
    },
    [activeState.board, showNotice]
  );

  const handleToggleSquareMark = useCallback(
    (sq: SquareIndex, color: SquareAnnotation['color']) => {
      sfx.playArrowTick();
      setMarkedSquares((prev) => {
        const idx = prev.findIndex((m) => m.square === sq);
        if (idx >= 0) {
          return prev.filter((_, i) => i !== idx);
        }
        return [...prev, { square: sq, color }];
      });
    },
    []
  );

  const handleClearAnnotations = useCallback(() => {
    setArrows([]);
    setMarkedSquares([]);
  }, []);

  const handleSelectSoundPack = useCallback((pack: SoundPackId) => {
    setSoundPack(pack);
    sfx.setSoundPack(pack);
    if (pack !== 'silent') {
      sfx.unlock();
      sfx.playMove();
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    setSoundPack((prev) => {
      const next: SoundPackId = prev === 'silent' ? lastActiveSoundPackRef.current : 'silent';
      sfx.setSoundPack(next);
      if (next !== 'silent') {
        sfx.unlock();
        sfx.playUiTick();
      }
      return next;
    });
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    sfx.playUiTick();
    setIsFullscreen((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    if (selectedMode === 'multiplayer' || localState.history.length === 0) return;
    const stepsBack =
      selectedMode === 'offline-bot' && localState.turn === playerColor && localState.history.length >= 2
        ? 2
        : 1;
    const targetIdx = localState.history.length - stepsBack;
    if (targetIdx === 0) {
      setLocalState(createInitialState());
    } else {
      const targetRec = localState.history[targetIdx - 1];
      const restored = parseFen(targetRec.fenAfter);
      restored.history = localState.history.slice(0, targetIdx);
      setLocalState(restored);
    }
    sfx.playUiTick();
  }, [selectedMode, localState, playerColor]);

  const handleResign = useCallback(() => {
    if (selectedMode === 'multiplayer') {
      mp.resignRoom();
      return;
    }
    const loser = selectedMode === 'offline-bot' ? playerColor : localState.turn;
    setLocalState((prev) => ({
      ...prev,
      status: 'resigned',
      winner: oppositeColor(loser),
    }));
    sfx.playGameEnd('loss');
    setScreenState('gameover');
  }, [selectedMode, mp, playerColor, localState.turn]);

  const handleBackToMenu = useCallback(() => {
    if (selectedMode === 'multiplayer') {
      mp.leaveRoom();
    }
    setBotThinking(false);
    setScreenState('title');
  }, [selectedMode, mp]);

  const handleInteractUltraBot = useCallback(
    (action: 'challenge' | 'bluff' | 'ask-prediction' | 'tease') => {
      const reply = respondToPlayerInteraction(
        action,
        predictedRepliesRef.current[0],
        lastEvalRef.current
      );
      setBotTaunt(reply);
      sfx.playTaunt();
    },
    []
  );

  // Global keyboard shortcuts (F, M, Z, Esc, P)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
      } else if (e.key === 'z' || e.key === 'Z') {
        handleToggleFullscreen();
      } else if (e.key === 'f' || e.key === 'F') {
        if (screenState === 'playing') {
          setOrientation((o) => oppositeColor(o));
          sfx.playUiTick();
        }
      } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (screenState === 'playing') {
          setScreenState('paused');
        } else if (screenState === 'paused') {
          setScreenState('playing');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screenState, handleToggleMute, handleToggleFullscreen]);

  const handleShotgunGameEnd = useCallback((result: ShotgunGameEndResult) => {
    setShotgunStats((prev) => {
      const { stats: next, reward } = recordShotgunRun(prev, result);
      saveShotgunStats(next);
      setLastShotgunReward(reward);
      return next;
    });
  }, []);

  if (screenState === 'title') {
    return (
      <TitleScreen
        selectedMode={selectedMode}
        onSelectMode={(m) => {
          sfx.playUiTick();
          setSelectedMode(m);
        }}
        selectedBotElo={selectedBotElo}
        onSelectBotElo={(elo) => {
          sfx.playUiTick();
          setSelectedBotElo(elo);
        }}
        selectedMinigame={selectedMinigame}
        onSelectMinigame={(mgId) => {
          sfx.playUiTick();
          setSelectedMinigame(mgId);
        }}
        playerColorPref={playerColorPref}
        onSelectColorPref={(c) => {
          sfx.playUiTick();
          setPlayerColorPref(c);
        }}
        selectedTimeId={selectedTimeId}
        onSelectTimeId={(id) => {
          sfx.playUiTick();
          setSelectedTimeId(id);
        }}
        selectedThemeId={selectedThemeId}
        onSelectThemeId={(id) => {
          sfx.playUiTick();
          setSelectedThemeId(id);
        }}
        selectedSoundPack={soundPack}
        onSelectSoundPack={handleSelectSoundPack}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        muted={muted}
        onToggleMute={handleToggleMute}
        isOnline={isOnline}
        canInstall={canInstall}
        isIOS={isIOS}
        showInstallGuide={showInstallGuide}
        onCloseInstallGuide={() => setShowInstallGuide(false)}
        onInstallApp={triggerInstall}
        playerName={playerName}
        onChangePlayerName={setPlayerName}
        joinCode={joinCode}
        onChangeJoinCode={setJoinCode}
        openRooms={mp.openRooms}
        mpError={mp.error}
        onRefreshRooms={() => {
          if (isOnline) mp.refreshOpenRooms();
        }}
        onCreateRoom={() => {
          if (!isOnline) {
            showNotice('Cần kết nối WiFi để tạo phòng Online.');
            return;
          }
          sfx.unlock();
          void mp.createRoom({
            name: playerName || 'Kỳ Thủ',
            minutes: timeControl.minutes,
            increment: timeControl.increment,
            color: playerColorPref,
            isPublic: true,
          });
        }}
        onQuickMatch={() => {
          if (!isOnline) {
            showNotice('Cần kết nối WiFi để ghép trận Online.');
            return;
          }
          sfx.unlock();
          void mp.quickMatch({
            name: playerName || 'Kỳ Thủ',
            minutes: timeControl.minutes,
            increment: timeControl.increment,
          });
        }}
        onJoinRoom={(code) => {
          if (!isOnline) {
            showNotice('Cần kết nối WiFi để vào phòng Online.');
            return;
          }
          sfx.unlock();
          void mp.joinRoom(code, playerName || 'Kỳ Thủ');
        }}
        botStats={botStats}
        onResetBotStats={handleResetBotStats}
        onStartLocal={() => startLocalGame()}
      />
    );
  }

  if (selectedMode === 'mini-game') {
    return (
      <MinigameArena
        minigameId={selectedMinigame}
        themeId={selectedThemeId}
        soundPack={soundPack}
        isFullscreen={isFullscreen}
        muted={muted}
        shotgunStats={shotgunStats}
        lastShotgunReward={lastShotgunReward}
        onGameEnd={handleShotgunGameEnd}
        onSelectMinigame={(id) => setSelectedMinigame(id)}
        onChangeTheme={(id) => {
          sfx.playUiTick();
          setSelectedThemeId(id);
        }}
        onChangeSoundPack={handleSelectSoundPack}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleMute={handleToggleMute}
        onBackToMenu={handleBackToMenu}
      />
    );
  }

  return (
    <GameArena
      mode={selectedMode}
      screenState={screenState}
      state={activeState}
      orientation={orientation}
      playerColor={playerColor}
      botElo={selectedBotElo}
      botThinking={botThinking}
      botTaunt={botTaunt}
      themeId={selectedThemeId}
      soundPack={soundPack}
      isFullscreen={isFullscreen}
      muted={muted}
      whiteTimeMs={whiteTimeMs}
      blackTimeMs={blackTimeMs}
      isTimed={
        selectedMode === 'multiplayer' && mp.room
          ? mp.room.minutes > 0
          : timeControl.minutes > 0
      }
      arrows={arrows}
      markedSquares={markedSquares}
      annotationColor={annotationColor}
      boardNotice={boardNotice}
      room={mp.room}
      mpColor={mp.myColor}
      chatMessages={mp.chatMessages}
      onMove={handlePlayerMove}
      onIllegalAttempt={handleIllegalAttempt}
      onAddArrow={handleAddArrow}
      onToggleSquareMark={handleToggleSquareMark}
      onClearAnnotations={handleClearAnnotations}
      onSelectAnnotationColor={(c) => {
        sfx.playUiTick();
        setAnnotationColor(c);
      }}
      onFlipBoard={() => {
        sfx.playUiTick();
        setOrientation((o) => oppositeColor(o));
      }}
      onToggleFullscreen={handleToggleFullscreen}
      onToggleMute={handleToggleMute}
      onChangeSoundPack={handleSelectSoundPack}
      onUndo={handleUndo}
      onPause={() => setScreenState('paused')}
      onResume={() => setScreenState('playing')}
      onRestart={() => startLocalGame()}
      onBackToMenu={handleBackToMenu}
      onResign={handleResign}
      onOfferDraw={mp.offerDraw}
      onRespondDraw={mp.respondDraw}
      onRematch={mp.requestRematch}
      onSendChat={mp.sendChat}
      onInteractUltraBot={handleInteractUltraBot}
      onChangeTheme={(id) => {
        sfx.playUiTick();
        setSelectedThemeId(id);
      }}
    />
  );
}
