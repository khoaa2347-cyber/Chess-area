import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Coins,
  Crosshair,
  Crown,
  Flame,
  FlipVertical2,
  Heart,
  Lightbulb,
  Maximize2,
  Minimize2,
  Orbit,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { requestBotMove } from '../chess/botClient';
import {
  algebraicToSquare,
  applyMove,
  colOf,
  createInitialState,
  oppositeColor,
  parseFen,
  rowOf,
  squareToAlgebraic,
  toSquare,
} from '../chess/engine';
import { evaluateCheatVote, generateDevilTurn, type DevilTurnResult } from '../chess/joking';
import { ChessPieceSvg } from '../chess/pieces';
import { CHESS_PUZZLES, puzzleStepToMove } from '../chess/puzzles';
import {
  applyShotgunDraftPair,
  createShotgunFloor,
  fireShotgunAt,
  getEnemyAttackedSquares,
  getKnightJumpMoves,
  getSafeKingMoves,
  getShotgunTargets,
  getSpatialJumpMoves,
  moveShotgunKing,
  previewShotgunCone,
  rerollShotgunDraft,
  type AimPoint,
  type ShotgunGameEndResult,
  type ShotgunKingState,
} from '../chess/shotgunKing';
import {
  SHOTGUN_BADGES,
  type ShotgunMetaStats,
  type ShotgunRunReward,
} from '../chess/shotgunStats';
import { sfx } from '../chess/sfx';
import { BOARD_THEMES, MINIGAME_PROFILES, SOUND_PACKS } from '../chess/themes';
import type {
  ArrowAnnotation,
  ArrowColor,
  BoardThemeId,
  ChessState,
  Color,
  MinigameId,
  Move,
  SoundPackId,
  SquareAnnotation,
  SquareIndex,
} from '../chess/types';
import { ChessBoard } from './ChessBoard';
import { RulebookModal } from './RulebookModal';
import { ShotgunDraftModal, ShotgunOwnedCardRail } from './ShotgunCardUI';
import { ShotgunFxOverlay } from './ShotgunFxOverlay';

interface MinigameArenaProps {
  minigameId: MinigameId;
  themeId: BoardThemeId;
  soundPack: SoundPackId;
  isFullscreen: boolean;
  muted: boolean;
  shotgunStats?: ShotgunMetaStats;
  lastShotgunReward?: ShotgunRunReward | null;
  onGameEnd?: (result: ShotgunGameEndResult) => void;
  onSelectMinigame: (id: MinigameId) => void;
  onChangeTheme: (id: BoardThemeId) => void;
  onChangeSoundPack: (pack: SoundPackId) => void;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onBackToMenu: () => void;
}

const KOTH_HILL_SQUARES = new Set<SquareIndex>([
  algebraicToSquare('d4')!,
  algebraicToSquare('e4')!,
  algebraicToSquare('d5')!,
  algebraicToSquare('e5')!,
]);

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const SOUND_LIST: SoundPackId[] = ['modern', 'classic', 'silent'];
const MINIGAME_IDS: MinigameId[] = ['puzzle', 'shotgun-king', 'joking', 'koth', 'three-check'];

export const MinigameArena: React.FC<MinigameArenaProps> = ({
  minigameId,
  themeId,
  soundPack,
  isFullscreen,
  muted,
  shotgunStats,
  lastShotgunReward,
  onGameEnd,
  onSelectMinigame,
  onChangeTheme,
  onChangeSoundPack,
  onToggleFullscreen,
  onToggleMute,
  onBackToMenu,
}) => {
  const theme = BOARD_THEMES[themeId];
  const profile = MINIGAME_PROFILES[minigameId];

  const [orientation, setOrientation] = useState<Color>('w');
  const [arrows, setArrows] = useState<ArrowAnnotation[]>([]);
  const [markedSquares, setMarkedSquares] = useState<SquareAnnotation[]>([]);
  const [annotationColor, setAnnotationColor] = useState<ArrowColor>('amber');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  // Rulebook modal (always reachable in Joking & other modes)
  const [rulebookOpen, setRulebookOpen] = useState(false);

  // ---------------- 1. PUZZLE STATE ----------------
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [puzzleState, setPuzzleState] = useState<ChessState>(() =>
    parseFen(CHESS_PUZZLES[0].fen)
  );
  const [puzzleStep, setPuzzleStep] = useState(0);
  const [puzzleSolved, setPuzzleSolved] = useState(false);
  const [puzzleStreak, setPuzzleStreak] = useState(0);
  const [puzzleShowHint, setPuzzleShowHint] = useState(false);

  const loadPuzzle = useCallback((idx: number) => {
    const safeIdx = ((idx % CHESS_PUZZLES.length) + CHESS_PUZZLES.length) % CHESS_PUZZLES.length;
    setPuzzleIdx(safeIdx);
    setPuzzleState(parseFen(CHESS_PUZZLES[safeIdx].fen));
    setPuzzleStep(0);
    setPuzzleSolved(false);
    setPuzzleShowHint(false);
    setArrows([]);
    setMarkedSquares([]);
  }, []);

  // ---------------- 2. SHOTGUN KING STATE ----------------
  const [shotgunState, setShotgunState] = useState<ShotgunKingState>(() => createShotgunFloor(1));
  const [shotgunHoverSq, setShotgunHoverSq] = useState<SquareIndex | null>(null);
  const [shotgunAimPoint, setShotgunAimPoint] = useState<AimPoint | null>(null);
  const [shotgunAimMode, setShotgunAimMode] = useState(false);
  const [shotgunSpatialMode, setShotgunSpatialMode] = useState(false);
  const [shotgunShiftHeld, setShotgunShiftHeld] = useState(false);
  const [shotRecoilActive, setShotRecoilActive] = useState(false);
  const [boardShakeActive, setBoardShakeActive] = useState(false);
  const [reloadFx, setReloadFx] = useState<{ sq: SquareIndex | null; seq: number }>({
    sq: null,
    seq: 0,
  });
  const shotgunBoardRef = useRef<HTMLDivElement | null>(null);
  const touchAimDraggingRef = useRef(false);
  const justTouchFiredRef = useRef(false);
  const recoilTimerRef = useRef<number | null>(null);
  const boardShakeTimerRef = useRef<number | null>(null);
  const shotgunGameEndedRef = useRef(false);

  // ---------------- 3. JOKING VS DEVIL STATE ----------------
  const [jokingState, setJokingState] = useState<ChessState>(() => createInitialState());
  const [devilThinking, setDevilThinking] = useState(false);
  const [pendingDevilTurn, setPendingDevilTurn] = useState<DevilTurnResult | null>(null);
  const [voteStage, setVoteStage] = useState<'idle' | 'choose' | 'enter-rule'>('idle');
  const [ruleInput, setRuleInput] = useState('');
  const [voteRetries, setVoteRetries] = useState(0);
  const [jokingScore, setJokingScore] = useState(0);
  const [jokingHearts, setJokingHearts] = useState(3);
  const [jokingCaught, setJokingCaught] = useState(0);
  const [devilQuote, setDevilQuote] = useState(
    'Ta là Devil! Cứ đi nước đầu tiên đi, rồi nhớ để mắt tới từng quân của ta đấy!'
  );
  const [jokingOutcome, setJokingOutcome] = useState<string | null>(null);
  const recentCheatRulesRef = useRef<number[]>([]);

  const resetJoking = useCallback(() => {
    setJokingState(createInitialState());
    setDevilThinking(false);
    setPendingDevilTurn(null);
    setVoteStage('idle');
    setRuleInput('');
    setVoteRetries(0);
    setJokingScore(0);
    setJokingHearts(3);
    setJokingCaught(0);
    setDevilQuote(
      'Ta là Devil! Cứ đi nước đầu tiên đi, rồi nhớ để mắt tới từng quân của ta đấy!'
    );
    setJokingOutcome(null);
    recentCheatRulesRef.current = [];
    setArrows([]);
    setMarkedSquares([]);
  }, []);

  // ---------------- 4 & 5. KOTH & 3-CHECK VARIANT STATE ----------------
  const [variantState, setVariantState] = useState<ChessState>(() => createInitialState());
  const [variantThinking, setVariantThinking] = useState(false);
  const [variantChecks, setVariantChecks] = useState<{ w: number; b: number }>({ w: 0, b: 0 });
  const [variantResult, setVariantResult] = useState<{
    winner: Color | 'draw';
    reason: string;
  } | null>(null);

  const resetVariant = useCallback(() => {
    setVariantState(createInitialState());
    setVariantThinking(false);
    setVariantChecks({ w: 0, b: 0 });
    setVariantResult(null);
    setArrows([]);
    setMarkedSquares([]);
  }, []);

  // Reset relevant minigame when switching minigameId
  useEffect(() => {
    setOrientation('w');
    setArrows([]);
    setMarkedSquares([]);
    setStatusBanner(null);
    if (minigameId === 'puzzle') loadPuzzle(0);
    if (minigameId === 'shotgun-king') {
      setShotgunAimMode(false);
      setShotgunSpatialMode(false);
      setShotgunHoverSq(null);
      setShotgunAimPoint(null);
      setShotRecoilActive(false);
      setBoardShakeActive(false);
      setReloadFx({ sq: null, seq: 0 });
      shotgunGameEndedRef.current = false;
      setShotgunState(createShotgunFloor(1));
    }
    if (minigameId === 'joking') resetJoking();
    if (minigameId === 'koth' || minigameId === 'three-check') resetVariant();
  }, [minigameId, loadPuzzle, resetJoking, resetVariant]);

  // Trigger external onGameEnd callback once when a Shotgun King run finishes (3 floors win or loss)
  useEffect(() => {
    if (minigameId !== 'shotgun-king') return;
    if (shotgunState.status === 'victory' || shotgunState.status === 'gameover') {
      if (!shotgunGameEndedRef.current) {
        shotgunGameEndedRef.current = true;
        onGameEnd?.({
          isWin: shotgunState.status === 'victory',
          floorReached: shotgunState.floor,
          kills: shotgunState.kills,
          turnsUsed: shotgunState.turnCount,
        });
      }
    } else if (shotgunState.status === 'playing' && shotgunState.floor === 1 && shotgunState.turnCount === 0) {
      shotgunGameEndedRef.current = false;
    }
  }, [
    minigameId,
    shotgunState.status,
    shotgunState.floor,
    shotgunState.kills,
    shotgunState.turnCount,
    onGameEnd,
  ]);

  // Shotgun King quick mode toggle (Q / Space) & Shift hold-to-aim shortcuts
  useEffect(() => {
    if (minigameId !== 'shotgun-king') {
      setShotgunShiftHeld(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setShotgunShiftHeld(true);
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'q' || e.key === 'Q' || e.key === ' ') {
        e.preventDefault();
        sfx.playUiTick();
        setShotgunSpatialMode(false);
        setShotgunAimMode((v) => !v);
      } else if ((e.key === 't' || e.key === 'T') && shotgunState.spatialJumpCharges > 0) {
        e.preventDefault();
        sfx.playUiTick();
        setShotgunAimMode(false);
        setShotgunSpatialMode((v) => !v);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShotgunShiftHeld(false);
    };
    const onBlur = () => setShotgunShiftHeld(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [minigameId]);

  const showToast = useCallback((msg: string) => {
    if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
    setStatusBanner(msg);
    bannerTimerRef.current = window.setTimeout(() => {
      setStatusBanner(null);
      bannerTimerRef.current = null;
    }, 3200);
  }, []);

  const handleAddArrow = useCallback((arrow: ArrowAnnotation, replaceFrom = false) => {
    sfx.playArrowTick();
    setArrows((prev) => {
      const idx = prev.findIndex((a) => a.from === arrow.from && a.to === arrow.to);
      if (idx >= 0) return prev.filter((_, i) => i !== idx);
      if (replaceFrom) return [...prev.filter((a) => a.from !== arrow.from), arrow];
      return [...prev, arrow];
    });
  }, []);

  const handleToggleSquareMark = useCallback((sq: SquareIndex, color: SquareAnnotation['color']) => {
    sfx.playArrowTick();
    setMarkedSquares((prev) => {
      const idx = prev.findIndex((m) => m.square === sq);
      if (idx >= 0) return prev.filter((_, i) => i !== idx);
      return [...prev, { square: sq, color }];
    });
  }, []);

  // ---------------- PUZZLE HANDLERS ----------------
  const currentPuzzle = CHESS_PUZZLES[puzzleIdx];

  const handlePuzzleMove = useCallback(
    (move: Move) => {
      if (puzzleSolved) return;
      const expectedStep = currentPuzzle.solution[puzzleStep];
      if (!expectedStep) return;
      const expected = puzzleStepToMove(expectedStep);

      const matches =
        move.from === expected.from &&
        move.to === expected.to &&
        (expected.promotion ? move.promotion === expected.promotion : true);

      if (!matches) {
        sfx.playIllegal();
        setPuzzleStreak(0);
        showToast('Chưa chuẩn xác! Hãy tìm đòn mạnh hơn hoặc bấm Gợi ý.');
        return;
      }

      const afterPlayer = applyMove(puzzleState, move);
      setPuzzleState(afterPlayer);
      setArrows([]);
      setMarkedSquares([]);
      sfx.playCorrect();

      const nextStepIdx = puzzleStep + 1;
      if (nextStepIdx >= currentPuzzle.solution.length) {
        setPuzzleSolved(true);
        setPuzzleStreak((s) => s + 1);
        sfx.playGameEnd('win');
        showToast(`Tuyệt vời! Bạn đã giải xong "${currentPuzzle.title}".`);
        return;
      }

      // Auto-play forced opponent reply
      const replyStep = currentPuzzle.solution[nextStepIdx];
      const replyMove = puzzleStepToMove(replyStep);
      setPuzzleStep(nextStepIdx + 1);
      window.setTimeout(() => {
        setPuzzleState((prev) => {
          const afterReply = applyMove(prev, replyMove);
          sfx.playMove();
          return afterReply;
        });
      }, 320);
    },
    [puzzleSolved, currentPuzzle, puzzleStep, puzzleState, showToast]
  );

  const handleTogglePuzzleHint = () => {
    const step = currentPuzzle.solution[puzzleStep];
    if (!step) return;
    const m = puzzleStepToMove(step);
    setPuzzleShowHint(true);
    setArrows([{ from: m.from, to: m.to, color: 'amber' }]);
    sfx.playUiTick();
  };

  // ---------------- SHOTGUN KING HANDLERS ----------------
  const shotgunSafeMoves = useMemo(() => getSafeKingMoves(shotgunState), [shotgunState]);
  const shotgunKnightMoves = useMemo(() => getKnightJumpMoves(shotgunState), [shotgunState]);
  const shotgunSpatialMoves = useMemo(() => getSpatialJumpMoves(shotgunState), [shotgunState]);
  const shotgunTargets = useMemo(() => getShotgunTargets(shotgunState), [shotgunState]);
  const shotgunDangerSet = useMemo(() => getEnemyAttackedSquares(shotgunState), [shotgunState]);
  const effectiveShotgunAim = (shotgunAimMode || shotgunShiftHeld) && !shotgunSpatialMode;

  const getBoardCoordsFromPointer = useCallback(
    (clientX: number, clientY: number): AimPoint | null => {
      const el = shotgunBoardRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const x = Math.max(0.05, Math.min(7.95, ((clientX - rect.left) / rect.width) * 8));
      const y = Math.max(0.05, Math.min(7.95, ((clientY - rect.top) / rect.height) * 8));
      return { x, y };
    },
    []
  );

  const shotgunPreviewCone = useMemo(() => {
    if (minigameId !== 'shotgun-king' || shotgunState.status !== 'playing' || shotgunState.chamber <= 0) {
      return null;
    }
    const aimTarget: SquareIndex | AimPoint | null =
      shotgunAimPoint ?? shotgunHoverSq;
    if (aimTarget === null) return null;

    if (typeof aimTarget === 'number') {
      if (aimTarget === shotgunState.kingSq) return null;
      const dist = Math.max(
        Math.abs(rowOf(aimTarget) - rowOf(shotgunState.kingSq)),
        Math.abs(colOf(aimTarget) - colOf(shotgunState.kingSq))
      );
      const isMoveDot = !effectiveShotgunAim && shotgunSafeMoves.includes(aimTarget);
      if (!effectiveShotgunAim && (isMoveDot || dist > shotgunState.range)) return null;
      return previewShotgunCone(shotgunState, aimTarget);
    }

    const hoveredSq = toSquare(
      Math.max(0, Math.min(7, Math.floor(aimTarget.y))),
      Math.max(0, Math.min(7, Math.floor(aimTarget.x)))
    );
    if (hoveredSq === shotgunState.kingSq) return null;
    const dist = Math.max(
      Math.abs(rowOf(hoveredSq) - rowOf(shotgunState.kingSq)),
      Math.abs(colOf(hoveredSq) - colOf(shotgunState.kingSq))
    );
    const isMoveDot = !effectiveShotgunAim && shotgunSafeMoves.includes(hoveredSq);
    if (!effectiveShotgunAim && (isMoveDot || dist > shotgunState.range)) return null;
    return previewShotgunCone(shotgunState, aimTarget);
  }, [minigameId, shotgunState, shotgunAimPoint, shotgunHoverSq, effectiveShotgunAim, shotgunSafeMoves]);

  const shotgunGunAngle = useMemo(() => {
    const kx = colOf(shotgunState.kingSq) + 0.5;
    const ky = rowOf(shotgunState.kingSq) + 0.5;
    if (shotgunAimPoint) {
      const dx = shotgunAimPoint.x - kx;
      const dy = shotgunAimPoint.y - ky;
      if (dx * dx + dy * dy > 0.04) {
        return Math.atan2(dy, dx);
      }
    }
    if (shotgunHoverSq !== null && shotgunHoverSq !== shotgunState.kingSq) {
      return Math.atan2(
        rowOf(shotgunHoverSq) - rowOf(shotgunState.kingSq),
        colOf(shotgunHoverSq) - colOf(shotgunState.kingSq)
      );
    }
    return shotgunState.lastShotAngle;
  }, [shotgunAimPoint, shotgunHoverSq, shotgunState.kingSq, shotgunState.lastShotAngle]);

  const executeShotgunFire = (aimTarget: SquareIndex | AimPoint) => {
    if (shotgunState.status !== 'playing') return;
    if (typeof aimTarget === 'number' && aimTarget === shotgunState.kingSq) return;
    if (shotgunState.chamber <= 0) {
      sfx.playIllegal();
      showToast('Hết đạn trong nòng! Di chuyển Vua sang ô xanh lá để nạp +1 viên.');
      return;
    }
    const next = fireShotgunAt(shotgunState, aimTarget);
    if (next) {
      sfx.playShotgun();
      setShotgunState(next);
      setShotgunHoverSq(null);
      setShotRecoilActive(true);
      if (recoilTimerRef.current !== null) window.clearTimeout(recoilTimerRef.current);
      recoilTimerRef.current = window.setTimeout(() => setShotRecoilActive(false), 140);

      // Subtle scoped board-frame shake (only shakes the chessboard, not the whole page)
      if (boardShakeTimerRef.current !== null) window.clearTimeout(boardShakeTimerRef.current);
      setBoardShakeActive(false);
      window.requestAnimationFrame(() => {
        setBoardShakeActive(true);
        boardShakeTimerRef.current = window.setTimeout(() => setBoardShakeActive(false), 200);
      });

      if (next.status === 'victory') sfx.playGameEnd('win');
      if (next.status === 'gameover') sfx.playGameEnd('loss');
    }
  };

  const resetShotgunRun = useCallback(() => {
    shotgunGameEndedRef.current = false;
    setShotgunAimMode(false);
    setShotgunSpatialMode(false);
    setShotgunHoverSq(null);
    setShotgunAimPoint(null);
    setShotRecoilActive(false);
    setBoardShakeActive(false);
    setReloadFx({ sq: null, seq: 0 });
    setShotgunState(createShotgunFloor(1));
  }, []);

  const handleShotgunSquareClick = (sq: SquareIndex, forceShoot = false) => {
    if (justTouchFiredRef.current) {
      justTouchFiredRef.current = false;
      return;
    }
    if (shotgunState.status !== 'playing') return;

    if (shotgunSpatialMode && shotgunState.spatialJumpCharges > 0) {
      if (shotgunSpatialMoves.includes(sq)) {
        const next = moveShotgunKing(shotgunState, sq, { isSpatialJump: true });
        if (next) {
          sfx.playMove();
          if (next.chamber > shotgunState.chamber) {
            sfx.playShotgunReload();
            setReloadFx((prev) => ({ sq: next.kingSq, seq: prev.seq + 1 }));
          }
          setShotgunState(next);
          setShotgunSpatialMode(false);
          setShotgunHoverSq(null);
          if (next.status === 'gameover') sfx.playGameEnd('loss');
        }
        return;
      }
      sfx.playIllegal();
      showToast('Chọn một ô trống không bị chiếu để dịch chuyển tức thời!');
      return;
    }

    const canFreeBonusMove =
      shotgunState.freeMoveActive && !forceShoot && shotgunSafeMoves.includes(sq);

    const shouldShoot =
      !canFreeBonusMove &&
      (forceShoot || effectiveShotgunAim || shotgunTargets.includes(sq));

    if (shouldShoot && sq !== shotgunState.kingSq) {
      executeShotgunFire(shotgunAimPoint ?? sq);
      return;
    }

    if (shotgunSafeMoves.includes(sq)) {
      const next = moveShotgunKing(shotgunState, sq);
      if (next) {
        sfx.playMove();
        if (next.chamber > shotgunState.chamber) {
          sfx.playShotgunReload();
          setReloadFx((prev) => ({ sq: next.kingSq, seq: prev.seq + 1 }));
        }
        setShotgunState(next);
        setShotgunHoverSq(null);
        if (next.status === 'gameover') sfx.playGameEnd('loss');
      }
      return;
    }

    const enemy = shotgunState.enemies.find((e) => e.sq === sq);
    if (enemy && shotgunState.chamber === 0) {
      sfx.playIllegal();
      showToast('Hết đạn trong nòng! Di chuyển Vua sang ô xanh lá để nạp +1 viên.');
    } else if (enemy) {
      sfx.playIllegal();
      showToast(`Ngoài tầm bắn (${shotgunState.range} ô)! Tiến lại gần hoặc chuyển sang Ngắm bắn (Q).`);
    } else if (shotgunDangerSet.has(sq)) {
      sfx.playIllegal();
      showToast('Ô đỏ đang bị quân Đen kiểm soát — Vua không thể bước vào!');
    }
  };

  // ---------------- JOKING VS DEVIL HANDLERS ----------------
  const triggerDevilMove = useCallback((stateAfterWhite: ChessState) => {
    if (stateAfterWhite.status !== 'active') {
      setJokingOutcome(
        stateAfterWhite.winner === 'w'
          ? 'Bạn đã chiếu hết Devil ngay trên bàn cờ!'
          : 'Ván đấu hòa với Devil!'
      );
      sfx.playGameEnd(stateAfterWhite.winner === 'w' ? 'win' : 'draw');
      return;
    }

    setDevilThinking(true);
    window.setTimeout(() => {
      const result = generateDevilTurn(stateAfterWhite, recentCheatRulesRef.current);
      if (result.didCheat && result.violatedRule) {
        recentCheatRulesRef.current = [...recentCheatRulesRef.current.slice(-4), result.violatedRule];
      }
      setJokingState(result.nextState);
      setPendingDevilTurn(result);
      setVoteStage('choose');
      setRuleInput('');
      setVoteRetries(0);
      setDevilQuote(result.devilLine);
      setDevilThinking(false);
      sfx.playMove();
    }, 440);
  }, []);

  const handleJokingPlayerMove = useCallback(
    (move: Move) => {
      if (jokingOutcome || devilThinking || pendingDevilTurn) return;
      const next = applyMove(jokingState, move);
      setJokingState(next);
      setArrows([]);
      setMarkedSquares([]);
      sfx.playMove();
      triggerDevilMove(next);
    },
    [jokingOutcome, devilThinking, pendingDevilTurn, jokingState, triggerDevilMove]
  );

  const finalizeDevilResolution = (
    evalRes: ReturnType<typeof evaluateCheatVote>,
    turn: DevilTurnResult
  ) => {
    const nextHearts = Math.max(0, jokingHearts + evalRes.heartDelta);
    setJokingScore((s) => Math.max(0, s + evalRes.scoreDelta));
    setJokingHearts(nextHearts);
    if (evalRes.verdict === 'caught' && turn.didCheat) {
      setJokingCaught((c) => c + 1);
    }
    showToast(evalRes.message);

    if (evalRes.verdict === 'caught') {
      sfx.playCorrect();
    } else if (evalRes.heartDelta < 0) {
      sfx.playAlert();
    } else {
      sfx.playUiTick();
    }

    if (nextHearts <= 0) {
      setPendingDevilTurn(null);
      setVoteStage('idle');
      setJokingOutcome('Bạn đã hết Tim! Devil cười khoái trá với những trò gian lận.');
      sfx.playGameEnd('loss');
      return;
    }

    if (evalRes.undoCheat && turn.didCheat) {
      // Revert Devil's cheat move and force Devil to play a real legal move
      const restored = turn.preCheatState;
      const cleanRetry = generateDevilTurn(restored, recentCheatRulesRef.current, false);
      setJokingState(cleanRetry.nextState);
      setDevilQuote('Grrr... bị tóm rồi! Được, lần này ta đi nước hợp lệ lại vậy!');
    } else if (turn.nextState.status !== 'active') {
      setJokingOutcome(
        turn.nextState.winner === 'b'
          ? 'Devil đã thắng trên bàn cờ!'
          : 'Ván đấu hòa với Devil!'
      );
      sfx.playGameEnd('draw');
    }

    setPendingDevilTurn(null);
    setVoteStage('idle');
    setRuleInput('');
    setVoteRetries(0);
  };

  const handleVoteNo = () => {
    if (!pendingDevilTurn) return;
    const res = evaluateCheatVote(pendingDevilTurn, false, '', 0);
    finalizeDevilResolution(res, pendingDevilTurn);
  };

  const handleVoteYesClick = () => {
    if (!pendingDevilTurn) return;
    setVoteStage('enter-rule');
    sfx.playUiTick();
  };

  const handleSubmitCheatRule = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!pendingDevilTurn) return;
    const res = evaluateCheatVote(pendingDevilTurn, true, ruleInput, voteRetries);
    if (res.verdict === 'wrong-rule') {
      sfx.playIllegal();
      setVoteRetries((r) => r + 1);
      setJokingScore((s) => Math.max(0, s + res.scoreDelta));
      showToast(res.message);
      return;
    }
    finalizeDevilResolution(res, pendingDevilTurn);
  };

  // ---------------- KOTH & 3-CHECK HANDLERS ----------------
  const checkVariantEnd = useCallback(
    (nextState: ChessState, mover: Color, updatedChecks: { w: number; b: number }) => {
      if (minigameId === 'koth') {
        for (let sq = 0; sq < 64; sq++) {
          const p = nextState.board[sq];
          if (p && p.type === 'k' && p.color === mover && KOTH_HILL_SQUARES.has(sq)) {
            return {
              winner: mover,
              reason: `${mover === 'w' ? 'Vua Trắng' : 'Vua Đen'} đã chiếm đỉnh trung tâm ${squareToAlgebraic(sq)}!`,
            };
          }
        }
      }
      if (minigameId === 'three-check') {
        if (updatedChecks[mover] >= 3) {
          return {
            winner: mover,
            reason: `${mover === 'w' ? 'Bạn' : 'Bot'} đã chiếu đủ 3 lần (3-Check)!`,
          };
        }
      }
      if (nextState.status !== 'active') {
        return {
          winner: nextState.winner ?? 'draw',
          reason:
            nextState.status === 'checkmate'
              ? 'Chiếu hết chuẩn mực!'
              : 'Ván đấu hòa cờ.',
        };
      }
      return null;
    },
    [minigameId]
  );

  const handleVariantMove = useCallback(
    (move: Move) => {
      if (variantResult || variantThinking || variantState.turn !== 'w') return;
      const next = applyMove(variantState, move);
      const last = next.history[next.history.length - 1];
      const nextChecks = {
        ...variantChecks,
        w: variantChecks.w + (last?.isCheck ? 1 : 0),
      };
      setVariantState(next);
      setVariantChecks(nextChecks);
      setArrows([]);
      setMarkedSquares([]);
      if (last?.isCheck) sfx.playCheck();
      else sfx.playMove();

      const ended = checkVariantEnd(next, 'w', nextChecks);
      if (ended) {
        setVariantResult(ended);
        sfx.playGameEnd(ended.winner === 'w' ? 'win' : ended.winner === 'draw' ? 'draw' : 'loss');
        return;
      }

      setVariantThinking(true);
      window.setTimeout(async () => {
        try {
          const decision = await requestBotMove(next, 600, []);
          const afterBot = applyMove(next, decision.move);
          const botLast = afterBot.history[afterBot.history.length - 1];
          const botChecks = {
            ...nextChecks,
            b: nextChecks.b + (botLast?.isCheck ? 1 : 0),
          };
          setVariantState(afterBot);
          setVariantChecks(botChecks);
          if (botLast?.isCheck) sfx.playCheck();
          else sfx.playMove();

          const botEnded = checkVariantEnd(afterBot, 'b', botChecks);
          if (botEnded) {
            setVariantResult(botEnded);
            sfx.playGameEnd(
              botEnded.winner === 'w' ? 'win' : botEnded.winner === 'draw' ? 'draw' : 'loss'
            );
          }
        } finally {
          setVariantThinking(false);
        }
      }, 360);
    },
    [variantResult, variantThinking, variantState, variantChecks, checkVariantEnd]
  );

  // Compute board marks for special modes (e.g., KOTH gold crown center squares)
  const effectiveMarkedSquares = useMemo(() => {
    if (minigameId !== 'koth') return markedSquares;
    const base = [...markedSquares];
    for (const hSq of KOTH_HILL_SQUARES) {
      if (!base.some((m) => m.square === hSq)) {
        base.push({ square: hSq, color: 'yellow' });
      }
    }
    return base;
  }, [minigameId, markedSquares]);

  const activeStandardState =
    minigameId === 'puzzle'
      ? puzzleState
      : minigameId === 'joking'
        ? jokingState
        : variantState;

  const canInteractStandard =
    minigameId === 'puzzle'
      ? !puzzleSolved
      : minigameId === 'joking'
        ? !jokingOutcome && !devilThinking && pendingDevilTurn === null && jokingState.turn === 'w'
        : !variantResult && !variantThinking && variantState.turn === 'w';

  return (
    <div
      className={`flex min-h-screen w-full flex-col bg-[#1A1917] text-[#F5F2EB] ${
        isFullscreen ? 'justify-center' : ''
      }`}
    >
      {/* Compact Top Bar */}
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
            <span className="truncate font-display font-bold text-[#FAF8F4]">{profile.name}</span>
            <span aria-hidden="true" className="shrink-0">·</span>
            <span className="truncate whitespace-nowrap">{profile.tagline}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {minigameId === 'joking' && (
            <button
              type="button"
              data-testid="open-rulebook-btn"
              onClick={() => {
                sfx.playUiTick();
                setRulebookOpen(true);
              }}
              className="flex h-8 sm:h-9 items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Sách Luật</span>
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
          {minigameId !== 'shotgun-king' && (
            <button
              type="button"
              onClick={() => {
                sfx.playUiTick();
                setOrientation((o) => oppositeColor(o));
              }}
              aria-label="Lật bàn cờ"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/10 bg-[#242220] text-[#D6D1C7] transition hover:bg-[#2E2B28]"
            >
              <FlipVertical2 className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-white/10 bg-[#242220] text-[#D6D1C7] transition hover:bg-[#2E2B28]"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#81B64C]" />
            )}
          </button>
        </div>
      </div>

      {/* Minigame Switcher Strip */}
      <div
        className={`mx-auto flex w-full items-center gap-1.5 overflow-x-auto px-2.5 py-1 sm:px-6 ${
          isFullscreen ? 'max-w-[1280px]' : 'max-w-[1160px]'
        }`}
      >
        {MINIGAME_IDS.map((id) => {
          const p = MINIGAME_PROFILES[id];
          const active = minigameId === id;
          return (
            <button
              key={id}
              type="button"
              data-minigame-tab={id}
              onClick={() => {
                sfx.playUiTick();
                onSelectMinigame(id);
              }}
              className={`min-h-[34px] shrink-0 rounded-lg border px-3 text-xs font-semibold transition whitespace-nowrap ${
                active
                  ? 'border-[#81B64C] bg-[#303528] text-[#FAF8F4]'
                  : 'border-white/8 bg-[#22201E] text-[#A8A298] hover:text-[#FAF8F4]'
              }`}
            >
              {p.name}
            </button>
          );
        })}
      </div>

      {/* Main Layout */}
      <main
        className={`mx-auto grid w-full flex-1 grid-cols-1 items-start gap-3 px-2.5 py-1.5 sm:gap-5 sm:px-6 lg:items-center ${
          minigameId === 'shotgun-king'
            ? isFullscreen
              ? 'max-w-[1360px] lg:grid-cols-[minmax(0,880px)_minmax(300px,1fr)]'
              : 'max-w-[1260px] lg:grid-cols-[minmax(0,810px)_minmax(290px,1fr)]'
            : isFullscreen
              ? 'max-w-[1280px] lg:grid-cols-[minmax(0,680px)_minmax(310px,1fr)]'
              : 'max-w-[1160px] lg:grid-cols-[minmax(0,600px)_minmax(310px,1fr)]'
        }`}
      >
        {/* Left Column: Board + Interactive Vote Bar */}
        <div
          className={`mx-auto flex w-full flex-col gap-2 ${
            minigameId === 'shotgun-king'
              ? isFullscreen
                ? 'max-w-[880px]'
                : 'max-w-[810px]'
              : isFullscreen
                ? 'max-w-[680px]'
                : 'max-w-[600px]'
          }`}
        >
          {/* Mode-Specific Top HUD Strip */}
          {minigameId === 'joking' && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-[#271F1E] px-3 py-2 text-xs">
              <div className="flex min-w-0 items-start gap-2">
                <Flame className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <div className="min-w-0">
                  <div className="font-display font-bold text-[#FAF8F4]">
                    Bot Devil {devilThinking ? '· Đang tính mưu...' : ''}
                  </div>
                  <p className="text-[11px] leading-snug text-rose-100/90">{devilQuote}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3 font-mono-nums">
                <span className="flex items-center gap-1 font-bold text-rose-300" aria-label={`Còn ${jokingHearts} tim`}>
                  <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                  {jokingHearts}/3
                </span>
                <span className="font-bold text-[#81B64C]">{jokingScore}đ</span>
              </div>
            </div>
          )}

          {minigameId === 'shotgun-king' && (
            <div
              data-testid="shotgun-hud"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-[#242019] px-3 py-2 text-xs shadow-sm"
            >
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 font-mono-nums">
                <span
                  data-testid="shotgun-floor-badge"
                  className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 font-display font-bold ring-1 ${
                    shotgunState.isBossFloor
                      ? 'bg-rose-950/80 text-amber-200 ring-amber-400/60'
                      : 'bg-[#191714] text-[#FAF8F4] ring-white/10'
                  }`}
                >
                  <span>Màn {shotgunState.floor}</span>
                  {shotgunState.isBossFloor ? (
                    <span className="rounded bg-rose-600 px-1 py-0.5 text-[9px] font-black uppercase text-white">
                      BOSS
                    </span>
                  ) : (
                    <span className="text-[10px] font-normal text-[#A8A298]">
                      (Boss {Math.ceil(shotgunState.floor / 5) * 5})
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-1 font-bold text-rose-300" title="Máu Vua Trắng">
                  <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                  {shotgunState.hp}/{shotgunState.maxHp}
                </span>
                <div
                  data-testid="shotgun-ammo-badge"
                  className="flex items-center gap-1.5 rounded bg-[#191714] px-2 py-0.5 ring-1 ring-amber-500/25"
                  title="Đạn trong nòng / Đạn dự trữ"
                >
                  <span className="flex items-center gap-1">
                    {Array.from({ length: shotgunState.chamberMax }, (_, i) => (
                      <span
                        key={i}
                        className={`inline-block h-3 w-1.5 rounded-sm transition ${
                          i < shotgunState.chamber
                            ? 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.7)]'
                            : 'bg-white/15'
                        }`}
                      />
                    ))}
                  </span>
                  <span className="font-bold text-amber-300">
                    {shotgunState.chamber}/{shotgunState.chamberMax}
                  </span>
                  <span className="text-[#ABA59A]">
                    · Kho {shotgunState.reserve}/{shotgunState.reserveMax}
                  </span>
                </div>

                {shotgunState.royalShieldCharges > 0 && (
                  <span
                    data-testid="shotgun-shield-pill"
                    className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-2 py-0.5 text-[11px] font-bold text-sky-200 ring-1 ring-sky-400/50"
                    title="Khiên Hoàng Gia: Chặn 1 đòn chiếu/ăn quân trong màn này"
                  >
                    <ShieldCheck className="h-3 w-3" />
                    Khiên ({shotgunState.royalShieldCharges})
                  </span>
                )}

                {shotgunState.freeMoveActive && (
                  <span
                    data-testid="shotgun-wind-boots-pill"
                    className="inline-flex items-center gap-1 rounded bg-cyan-500/20 px-2 py-0.5 text-[11px] font-bold text-cyan-200 ring-1 ring-cyan-400/50"
                  >
                    <Wind className="h-3 w-3" />
                    Bắn Xong Chạy!
                  </span>
                )}

                {shotgunState.whiteCards.includes('knight-spirit') && (
                  <span
                    data-testid="shotgun-knight-spirit-pill"
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold ring-1 ${
                      shotgunState.knightJumpCooldown === 0
                        ? 'bg-violet-500/20 text-violet-200 ring-violet-400/50'
                        : 'bg-[#191714] text-[#9E988D] ring-white/10'
                    }`}
                  >
                    <Crown className="h-3 w-3" />
                    {shotgunState.knightJumpCooldown === 0
                      ? 'Nhảy Mã sẵn sàng'
                      : `Nhảy Mã: ${shotgunState.knightJumpCooldown} lượt`}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {shotgunState.spatialJumpCharges > 0 && (
                  <button
                    type="button"
                    data-testid="shotgun-spatial-jump-btn"
                    onClick={() => {
                      sfx.playUiTick();
                      setShotgunAimMode(false);
                      setShotgunSpatialMode((v) => !v);
                    }}
                    title="Bước Nhảy Không Gian: Dịch chuyển đến ô trống an toàn bất kỳ (Phím T)"
                    className={`flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition whitespace-nowrap ${
                      shotgunSpatialMode
                        ? 'border-indigo-300 bg-indigo-500/30 text-indigo-100 ring-1 ring-indigo-300/60'
                        : 'border-indigo-400/45 bg-indigo-950/50 text-indigo-200 hover:bg-indigo-900/60'
                    }`}
                  >
                    <Orbit className="h-3.5 w-3.5" />
                    <span>{shotgunSpatialMode ? 'Chọn ô...' : 'Dịch chuyển'}</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="shotgun-mode-toggle"
                  onClick={() => {
                    sfx.playUiTick();
                    setShotgunSpatialMode(false);
                    setShotgunAimMode((v) => !v);
                  }}
                  title="Chuyển nhanh Di chuyển / Ngắm bắn (Phím Q hoặc Space)"
                  className={`flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border px-3 sm:px-2.5 text-xs font-bold transition whitespace-nowrap ${
                    effectiveShotgunAim
                      ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                      : 'border-[#81B64C]/50 bg-[#2C3523] text-[#D9F0BF] hover:bg-[#36422A]'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>{effectiveShotgunAim ? 'Ngắm bắn' : 'Di chuyển'}</span>
                  <span className="hidden rounded bg-black/35 px-1 py-0.5 font-mono-nums text-[10px] text-white/75 sm:inline">
                    Q
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="shotgun-mute-btn"
                  onClick={onToggleMute}
                  aria-label={muted ? 'Bật âm thanh Shotgun King' : 'Tắt âm thanh Shotgun King'}
                  title="Tắt/Bật âm thanh (M)"
                  className={`flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition whitespace-nowrap ${
                    muted
                      ? 'border-rose-500/40 bg-rose-950/35 text-rose-200 hover:bg-rose-950/55'
                      : 'border-white/12 bg-[#1A1815] text-[#D9F0BF] hover:bg-[#2D2A26]'
                  }`}
                >
                  {muted ? (
                    <VolumeX className="h-3.5 w-3.5 text-rose-400" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-[#81B64C]" />
                  )}
                  <span className="hidden sm:inline">{muted ? 'Tắt âm' : 'Âm thanh'}</span>
                </button>
                <button
                  type="button"
                  data-testid="shotgun-restart-btn"
                  onClick={() => {
                    sfx.playUiTick();
                    resetShotgunRun();
                  }}
                  aria-label="Chơi lại Shotgun King"
                  className="flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-lg border border-white/12 bg-[#1A1815] px-3 sm:px-2.5 text-xs font-semibold text-[#E5E0D6] transition hover:bg-[#2D2A26] whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Chơi lại</span>
                </button>
              </div>
            </div>
          )}

          {minigameId === 'puzzle' && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#242220] px-3 py-2 text-xs">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono-nums font-bold text-[#81B64C]">
                    #{puzzleIdx + 1}/{CHESS_PUZZLES.length}
                  </span>
                  <span className="truncate font-display font-bold text-[#FAF8F4]">
                    {currentPuzzle.title}
                  </span>
                </div>
                <p className="truncate text-[11px] text-[#ABA59A]">
                  {currentPuzzle.theme} · {currentPuzzle.difficulty}
                </p>
              </div>
              <span className="shrink-0 font-mono-nums text-xs font-bold text-amber-300">
                Chuỗi: {puzzleStreak}
              </span>
            </div>
          )}

          {(minigameId === 'koth' || minigameId === 'three-check') && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#242220] px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                {minigameId === 'koth' ? (
                  <Crown className="h-4 w-4 text-amber-300" />
                ) : (
                  <Zap className="h-4 w-4 text-violet-300" />
                )}
                <span className="font-semibold text-[#FAF8F4]">
                  {minigameId === 'koth'
                    ? 'Đưa Vua lên ô vàng trung tâm (d4, e4, d5, e5) để thắng!'
                    : 'Chiếu tướng 3 lần hoặc chiếu hết để thắng!'}
                </span>
              </div>
              {minigameId === 'three-check' && (
                <span className="shrink-0 font-mono-nums font-bold text-violet-200">
                  Bạn {variantChecks.w}/3 · Bot {variantChecks.b}/3
                </span>
              )}
            </div>
          )}

          {/* Status Feedback Banner */}
          {(statusBanner || (minigameId === 'shotgun-king' && shotgunState.banner)) && (
            <div
              role="status"
              data-testid="minigame-banner"
              className="animate-pop-in rounded-lg border border-amber-400/35 bg-[#28241C] px-3 py-1.5 text-center text-xs font-semibold text-amber-100"
            >
              {statusBanner ?? shotgunState.banner}
            </div>
          )}

          {/* Board Surface: Custom Interactive Board for Shotgun King (+ Flanking Owned Card Rails), Standard ChessBoard for others */}
          {minigameId === 'shotgun-king' ? (
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-1 items-start gap-2.5 lg:grid-cols-[166px_minmax(0,1fr)_166px]">
                {/* Desktop Left Rail: Thẻ Vua Trắng */}
                <div className="hidden lg:block">
                  <ShotgunOwnedCardRail side="w" cardIds={shotgunState.whiteCards} />
                </div>

                {/* Center Board */}
                <div
                  ref={shotgunBoardRef}
                  data-testid="shotgun-board"
                  onPointerDown={(e) => {
                    const pt = getBoardCoordsFromPointer(e.clientX, e.clientY);
                    if (pt) setShotgunAimPoint(pt);
                    if (e.pointerType === 'touch' && effectiveShotgunAim && shotgunState.status === 'playing') {
                      touchAimDraggingRef.current = true;
                    }
                  }}
                  onPointerMove={(e) => {
                    const pt = getBoardCoordsFromPointer(e.clientX, e.clientY);
                    if (pt) setShotgunAimPoint(pt);
                  }}
                  onPointerUp={(e) => {
                    if (touchAimDraggingRef.current) {
                      touchAimDraggingRef.current = false;
                      const pt = getBoardCoordsFromPointer(e.clientX, e.clientY) ?? shotgunAimPoint;
                      if (pt) {
                        justTouchFiredRef.current = true;
                        window.setTimeout(() => {
                          justTouchFiredRef.current = false;
                        }, 80);
                        executeShotgunFire(pt);
                      }
                    }
                  }}
                  onPointerCancel={() => {
                    touchAimDraggingRef.current = false;
                  }}
                  onMouseLeave={() => {
                    setShotgunHoverSq(null);
                    setShotgunAimPoint(null);
                  }}
                  className={`relative aspect-square w-full touch-none select-none overflow-hidden rounded-md shadow-[0_14px_38px_rgba(0,0,0,0.48)] ${
                    shotgunState.isBossFloor
                      ? 'ring-2 ring-rose-500/80'
                      : 'ring-1 ring-black/40'
                  } ${boardShakeActive ? 'animate-shotgun-board-shake' : ''}`}
                >
                  <div className="grid h-full w-full grid-cols-8 grid-rows-8">
                    {Array.from({ length: 64 }, (_, sq) => {
                      const r = rowOf(sq);
                      const c = colOf(sq);
                      const alg = squareToAlgebraic(sq);
                      const isLight = (r + c) % 2 === 0;
                      const baseBg = isLight ? theme.light : theme.dark;
                      const coordColor = isLight ? theme.lightCoord : theme.darkCoord;
                      const enemy = shotgunState.enemies.find((e) => e.sq === sq);
                      const isSpatialTarget =
                        shotgunSpatialMode && shotgunSpatialMoves.includes(sq);
                      const isKnightJump =
                        !shotgunSpatialMode &&
                        (!effectiveShotgunAim || shotgunState.freeMoveActive) &&
                        shotgunKnightMoves.includes(sq);
                      const isSafeMove =
                        !shotgunSpatialMode &&
                        (!effectiveShotgunAim || shotgunState.freeMoveActive) &&
                        shotgunSafeMoves.includes(sq);
                      const isShootable =
                        !shotgunSpatialMode &&
                        (shotgunTargets.includes(sq) ||
                          (effectiveShotgunAim && shotgunState.chamber > 0 && sq !== shotgunState.kingSq));
                      const isDanger = shotgunDangerSet.has(sq);
                      const isBlast = shotgunState.lastBlastSquares.includes(sq);
                      const isPreviewConeSq =
                        !shotgunSpatialMode && (shotgunPreviewCone?.blastSquares.includes(sq) ?? false);

                      return (
                        <button
                          key={alg}
                          type="button"
                          data-square={alg}
                          onMouseEnter={() => setShotgunHoverSq(sq)}
                          onClick={(e) => handleShotgunSquareClick(sq, e.shiftKey)}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            executeShotgunFire(shotgunAimPoint ?? sq);
                          }}
                          aria-label={
                            enemy
                              ? `Ô ${alg} - Địch ${enemy.type} còn ${enemy.hp}/${enemy.maxHp} máu, ${enemy.cooldown} lượt`
                              : sq === shotgunState.kingSq
                                ? `Ô ${alg} - Vua Shotgun`
                                : `Ô ${alg}`
                          }
                          className={`relative aspect-square w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                            effectiveShotgunAim && !shotgunState.freeMoveActive && sq !== shotgunState.kingSq
                              ? 'cursor-crosshair'
                              : ''
                          }`}
                          style={{ backgroundColor: baseBg }}
                        >
                          {isPreviewConeSq && (
                            <span className="pointer-events-none absolute inset-0 bg-amber-400/20" />
                          )}
                          {isBlast && (
                            <span className="pointer-events-none absolute inset-0 bg-amber-500/42" />
                          )}
                          {isDanger && !isShootable && (
                            <span
                              className="pointer-events-none absolute inset-0"
                              style={{ backgroundColor: 'rgba(224, 62, 54, 0.36)' }}
                            />
                          )}
                          {isShootable && enemy && (
                            <span
                              data-shotgun-target={alg}
                              className="pointer-events-none absolute inset-0.5 rounded-sm border-2 border-amber-400 bg-rose-600/25"
                            />
                          )}
                          {(isSafeMove || isSpatialTarget) && (
                            <span
                              data-shotgun-move={alg}
                              data-knight-jump={isKnightJump ? 'true' : undefined}
                              data-spatial-jump={isSpatialTarget ? 'true' : undefined}
                              className="pointer-events-none absolute inset-0 flex items-center justify-center"
                            >
                              {isSpatialTarget ? (
                                <span className="h-[46%] w-[46%] rounded-full border-2 border-indigo-200 bg-indigo-500/75 shadow-[0_0_10px_rgba(129,140,248,0.85)]" />
                              ) : isKnightJump ? (
                                <span className="h-[42%] w-[42%] rounded-md border-2 border-violet-200 bg-violet-500/80 shadow-[0_0_8px_rgba(167,139,250,0.8)]" />
                              ) : (
                                <span
                                  className={`h-[32%] w-[32%] rounded-full border-2 border-[#141A0E]/50 ${
                                    shotgunState.freeMoveActive
                                      ? 'bg-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.85)]'
                                      : 'bg-[#81B64C]/85'
                                  }`}
                                />
                              )}
                            </span>
                          )}

                          {c === 0 && (
                            <span
                              className="pointer-events-none absolute top-0.5 left-1 font-mono-nums text-[10px] font-bold leading-none"
                              style={{ color: coordColor }}
                            >
                              {8 - r}
                            </span>
                          )}
                          {r === 7 && (
                            <span
                              className="pointer-events-none absolute right-1 bottom-0.5 font-mono-nums text-[10px] font-bold leading-none"
                              style={{ color: coordColor }}
                            >
                              {FILES[c]}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* GPU-accelerated piece layer for smooth Shotgun King & enemy transitions */}
                  <div className="pointer-events-none absolute inset-0 z-10" aria-hidden="true">
                    {shotgunState.enemies.map((enemy) => {
                      const er = rowOf(enemy.sq);
                      const ec = colOf(enemy.sq);
                      const predictedDmg = shotgunPreviewCone?.hitCounts[enemy.id] ?? 0;
                      return (
                        <div
                          key={enemy.id}
                          data-piece-id={enemy.id}
                          data-piece-square={squareToAlgebraic(enemy.sq)}
                          data-enemy-boss={enemy.isBoss ? 'true' : undefined}
                          className="chess-piece-transition pointer-events-none absolute top-0 left-0 flex items-center justify-center p-[1%]"
                          style={{
                            width: '12.5%',
                            height: '12.5%',
                            transform: `translate3d(${ec * 100}%, ${er * 100}%, 0)`,
                          }}
                        >
                          {enemy.isBoss && (
                            <span className="pointer-events-none absolute inset-1 rounded-full bg-rose-600/30 ring-2 ring-amber-400/90 shadow-[0_0_14px_rgba(251,191,36,0.75)]" />
                          )}
                          {shotgunState.blackCards.includes('magic-shield') &&
                            (enemy.type === 'r' || enemy.type === 'q') && (
                              <span
                                data-enemy-magic-shield="true"
                                className="pointer-events-none absolute inset-1 rounded-full ring-2 ring-violet-400/80"
                              />
                            )}
                          <ChessPieceSvg color="b" type={enemy.type} />
                          {enemy.isBoss && (
                            <span className="pointer-events-none absolute top-0.5 left-0.5 rounded bg-gradient-to-r from-rose-600 to-amber-500 px-1 font-display text-[8px] font-black uppercase leading-tight text-white shadow">
                              BOSS
                            </span>
                          )}
                          {enemy.burning && (
                            <span
                              data-enemy-burning="true"
                              className="pointer-events-none absolute bottom-2 left-0.5 rounded bg-orange-600/90 px-0.5 text-[8px] font-black leading-tight text-amber-100 shadow"
                            >
                              🔥
                            </span>
                          )}
                          {enemy.stunned && (
                            <span
                              data-enemy-stunned="true"
                              className="pointer-events-none absolute bottom-2 right-0.5 rounded bg-amber-400 px-0.5 font-display text-[7px] font-black uppercase leading-tight text-[#141A0E] shadow"
                            >
                              CHOÁNG
                            </span>
                          )}
                          <span
                            title={`Còn ${enemy.cooldown} lượt nữa sẽ đi`}
                            className={`pointer-events-none absolute top-0.5 right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono-nums text-[9px] font-extrabold leading-none shadow ${
                              enemy.cooldown <= 1
                                ? 'bg-rose-600 text-white ring-1 ring-amber-300'
                                : 'bg-[#1A1917]/90 text-[#E5E0D6] ring-1 ring-white/25'
                            }`}
                          >
                            {enemy.cooldown}
                          </span>
                          {predictedDmg > 0 && !enemy.isBoss && (
                            <span className="pointer-events-none absolute top-0.5 left-0.5 rounded bg-amber-400 px-1 font-mono-nums text-[9px] font-black leading-tight text-[#141A0E] shadow">
                              -{predictedDmg}
                            </span>
                          )}
                          {predictedDmg > 0 && enemy.isBoss && (
                            <span className="pointer-events-none absolute top-4 left-0.5 rounded bg-amber-400 px-1 font-mono-nums text-[9px] font-black leading-tight text-[#141A0E] shadow">
                              -{predictedDmg}
                            </span>
                          )}
                          <span
                            data-enemy-hp={`${enemy.hp}/${enemy.maxHp}`}
                            className="pointer-events-none absolute right-1 bottom-0.5 left-1 flex h-[5px] gap-[1px] overflow-hidden rounded-full bg-black/85 p-[0.5px] ring-1 ring-black/60"
                          >
                            {Array.from({ length: enemy.maxHp }, (_, segIdx) => (
                              <span
                                key={segIdx}
                                className={`h-full flex-1 rounded-[1px] transition-colors ${
                                  segIdx < enemy.hp
                                    ? enemy.hp <= Math.ceil(enemy.maxHp / 3)
                                      ? 'bg-rose-500'
                                      : enemy.hp <= Math.ceil((enemy.maxHp * 2) / 3)
                                        ? 'bg-amber-400'
                                        : 'bg-emerald-400'
                                    : 'bg-white/10'
                                }`}
                              />
                            ))}
                          </span>
                        </div>
                      );
                    })}

                <div
                  key="shotgun-king"
                  data-piece-id="shotgun-king"
                  data-piece-square={squareToAlgebraic(shotgunState.kingSq)}
                  className="chess-piece-transition pointer-events-none absolute top-0 left-0 z-20 flex items-center justify-center p-[0.75%]"
                  style={{
                    width: '12.5%',
                    height: '12.5%',
                    transform: `translate3d(${colOf(shotgunState.kingSq) * 100}%, ${rowOf(shotgunState.kingSq) * 100}%, 0)`,
                  }}
                >
                  {shotgunState.royalShieldCharges > 0 && (
                    <span className="pointer-events-none absolute inset-1 rounded-full bg-sky-400/15 ring-2 ring-sky-300/85 shadow-[0_0_12px_rgba(56,189,248,0.65)]" />
                  )}
                  <ChessPieceSvg color="w" type="k" />
                  {/* 360-degree rotating shotgun barrel following aim direction */}
                  <div
                    data-testid="shotgun-gun-pivot"
                    data-gun-angle={Math.round((shotgunGunAngle * 180) / Math.PI)}
                    className="pointer-events-none absolute inset-0 flex items-center justify-center"
                    style={{
                      transform: `rotate(${((shotgunGunAngle * 180) / Math.PI).toFixed(1)}deg)`,
                    }}
                  >
                    <div
                      className="flex h-full w-full items-center justify-center transition-transform duration-100 ease-out"
                      style={{
                        transform: `translateX(${shotRecoilActive ? -5 : 0}px)`,
                      }}
                    >
                      <svg
                        viewBox="0 0 48 22"
                        className="h-[44%] w-[94%] translate-x-[24%] drop-shadow-[0_2px_3px_rgba(0,0,0,0.88)]"
                        style={{
                          transform: Math.cos(shotgunGunAngle) < 0 ? 'scaleY(-1)' : undefined,
                        }}
                        aria-hidden="true"
                      >
                        <path
                          d="M4 13 L14 10.5 L16 15.5 L7 18 Z"
                          fill="#8B5A2B"
                          stroke="#18120D"
                          strokeWidth="1.3"
                          strokeLinejoin="round"
                        />
                        <rect
                          x="13"
                          y="8"
                          width="12"
                          height="5"
                          rx="1.2"
                          fill="#52525B"
                          stroke="#111111"
                          strokeWidth="1.2"
                        />
                        <rect
                          x="24"
                          y="6.8"
                          width="21"
                          height="2.8"
                          rx="0.8"
                          fill="#27272A"
                          stroke="#09090B"
                          strokeWidth="1"
                        />
                        <rect
                          x="24"
                          y="9.8"
                          width="20"
                          height="2.6"
                          rx="0.8"
                          fill="#3F3F46"
                          stroke="#09090B"
                          strokeWidth="1"
                        />
                        <rect
                          x="25"
                          y="12.2"
                          width="10.5"
                          height="2.6"
                          rx="0.9"
                          fill="#92400E"
                          stroke="#18120D"
                          strokeWidth="1"
                        />
                        <circle cx="44" cy="6.6" r="1.2" fill="#FBBF24" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>

              {/* 360-degree Curved Aim Arc + Animated Bullet Flight, Muzzle Flash, Shatter & Reload FX */}
              <ShotgunFxOverlay
                previewCone={shotgunPreviewCone}
                lastPelletLines={shotgunState.lastPelletLines}
                lastHits={shotgunState.lastHits}
                lastShotFrom={shotgunState.lastShotFrom}
                lastShotAngle={shotgunState.lastShotAngle}
                shotSeq={shotgunState.shotSeq}
                reloadKingSq={reloadFx.sq}
                reloadSeq={reloadFx.seq}
              />

                  {/* End Modal (Infinite Run Over) */}
                  {(shotgunState.status === 'victory' || shotgunState.status === 'gameover') && (
                    <div
                      data-testid="shotgun-end-modal"
                      className="absolute inset-0 z-20 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
                    >
                      <div className="animate-pop-in w-full max-w-xs rounded-xl border border-amber-400/30 bg-[#242220] p-5 text-center shadow-2xl">
                        <h3 className="font-display text-xl font-extrabold text-[#FAF8F4]">
                          {shotgunState.status === 'victory'
                            ? 'Chiến Thắng Tuyệt Đối!'
                            : 'Vua Shotgun Ngã Xuống!'}
                        </h3>
                        <p className="mt-1 font-mono-nums text-xs text-[#B8B2A6]">
                          Đạt Màn {shotgunState.floor} · Hạ {shotgunState.kills} quân · {shotgunState.turnCount} lượt
                        </p>

                        {lastShotgunReward && (
                          <div className="mt-3 rounded-lg border border-white/10 bg-[#181614] p-2.5 text-xs">
                            <div className="flex items-center justify-between font-mono-nums">
                              <span className="text-[#ABA59A]">Điểm tổng kết:</span>
                              <span className="font-bold text-amber-300">
                                {lastShotgunReward.runScore}
                                {lastShotgunReward.isNewHighScore && (
                                  <span className="ml-1.5 rounded bg-amber-500/20 px-1 py-0.5 text-[10px] text-amber-200">
                                    Kỷ lục mới!
                                  </span>
                                )}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center justify-between font-mono-nums">
                              <span className="text-[#ABA59A]">Thưởng Xu:</span>
                              <span className="flex items-center gap-1 font-bold text-[#81B64C]">
                                <Coins className="h-3.5 w-3.5" />+{lastShotgunReward.earnedCoins} xu
                              </span>
                            </div>
                            {lastShotgunReward.newlyUnlockedBadges.length > 0 && (
                              <div className="mt-2 border-t border-white/10 pt-1.5 text-left">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                                  Huy hiệu mới mở khóa
                                </div>
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {lastShotgunReward.newlyUnlockedBadges.map((b) => (
                                    <span
                                      key={b.id}
                                      className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200"
                                    >
                                      <Award className="h-3 w-3" />
                                      {b.name}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        <button
                          type="button"
                          data-testid="shotgun-play-again-btn"
                          onClick={() => {
                            sfx.playGameStart();
                            resetShotgunRun();
                          }}
                          className="mt-4 min-h-[44px] w-full rounded-lg bg-[#81B64C] px-4 font-display text-sm font-bold text-[#141A0E] hover:bg-[#8FC657]"
                        >
                          Chơi Lại Từ Màn 1
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Desktop Right Rail: Thẻ Quân Đen */}
                <div className="hidden lg:block">
                  <ShotgunOwnedCardRail side="b" cardIds={shotgunState.blackCards} />
                </div>
              </div>

              {/* Mobile & Tablet Owned Cards Strip (below board on < lg) */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:hidden">
                <ShotgunOwnedCardRail side="w" cardIds={shotgunState.whiteCards} compact />
                <ShotgunOwnedCardRail side="b" cardIds={shotgunState.blackCards} compact />
              </div>

              {/* Authentic 2-Column Roguelike Card Draft Modal */}
              {shotgunState.status === 'upgrade' && (
                <ShotgunDraftModal
                  floorCleared={shotgunState.floor}
                  nextFloor={shotgunState.floor + 1}
                  nextIsBoss={(shotgunState.floor + 1) % 5 === 0}
                  draftOptions={shotgunState.draftOptions}
                  rerollRemaining={shotgunState.rerollRemaining}
                  onReroll={() => {
                    sfx.playUiTick();
                    setShotgunState((prev) => rerollShotgunDraft(prev) ?? prev);
                  }}
                  onPickPair={(pairId) => {
                    sfx.playCorrect();
                    setShotgunSpatialMode(false);
                    setShotgunState((prev) => applyShotgunDraftPair(prev, pairId));
                  }}
                />
              )}
            </div>
          ) : (
            <ChessBoard
              state={activeStandardState}
              orientation={orientation}
              theme={theme}
              canInteract={canInteractStandard}
              playerColorFilter="w"
              arrows={arrows}
              markedSquares={effectiveMarkedSquares}
              annotationColor={annotationColor}
              onAddArrow={handleAddArrow}
              onToggleSquareMark={handleToggleSquareMark}
              onClearAnnotations={() => {
                setArrows([]);
                setMarkedSquares([]);
              }}
              onMove={
                minigameId === 'puzzle'
                  ? handlePuzzleMove
                  : minigameId === 'joking'
                    ? handleJokingPlayerMove
                    : handleVariantMove
              }
              onIllegalAttempt={(_sq, reason) => {
                sfx.playIllegal();
                showToast(reason);
              }}
            />
          )}

          {/* JOKING MODE: Cheat Detection Vote Bar RIGHT BELOW the board! */}
          {minigameId === 'joking' && pendingDevilTurn && voteStage !== 'idle' && (
            <div
              data-testid="joking-vote-bar"
              data-devil-cheated={pendingDevilTurn.didCheat ? 'true' : 'false'}
              data-devil-rule={pendingDevilTurn.violatedRule ?? ''}
              className="animate-pop-in rounded-xl border border-amber-400/45 bg-[#27221B] p-3 shadow-lg"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className="text-xs sm:text-sm font-bold text-[#FAF8F4]">
                    Devil vừa đi xong! Có đánh gian lận không?
                  </span>
                </div>

                {voteStage === 'choose' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="vote-cheat-yes"
                      onClick={handleVoteYesClick}
                      className="min-h-[38px] rounded-lg bg-rose-600 px-4 text-xs font-bold text-white transition hover:bg-rose-500 whitespace-nowrap"
                    >
                      Có (Yes)
                    </button>
                    <button
                      type="button"
                      data-testid="vote-cheat-no"
                      onClick={handleVoteNo}
                      className="min-h-[38px] rounded-lg bg-[#81B64C] px-4 text-xs font-bold text-[#141A0E] transition hover:bg-[#8FC657] whitespace-nowrap"
                    >
                      Không (No)
                    </button>
                  </div>
                )}
              </div>

              {voteStage === 'enter-rule' && (
                <form
                  onSubmit={handleSubmitCheatRule}
                  className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2.5"
                >
                  <label htmlFor="cheat-rule-input" className="text-xs font-medium text-amber-100">
                    Số luật bị vi phạm:
                  </label>
                  <input
                    id="cheat-rule-input"
                    data-testid="cheat-rule-input"
                    type="text"
                    inputMode="numeric"
                    value={ruleInput}
                    onChange={(e) => setRuleInput(e.target.value)}
                    placeholder="Số 1–18"
                    autoFocus
                    className="h-9 w-32 rounded-lg border border-amber-400/50 bg-[#171512] px-3 font-mono-nums text-sm font-bold text-[#FAF8F4] placeholder-[#7B756C] focus:border-amber-300 focus:outline-none"
                  />
                  <button
                    type="submit"
                    data-testid="submit-cheat-rule"
                    className="min-h-[36px] rounded-lg bg-amber-400 px-3.5 text-xs font-bold text-[#1A1610] transition hover:bg-amber-300 whitespace-nowrap"
                  >
                    Xác nhận
                  </button>
                  <button
                    type="button"
                    onClick={() => setRulebookOpen(true)}
                    className="min-h-[36px] rounded-lg border border-amber-400/35 bg-[#312A1F] px-3 text-xs font-semibold text-amber-200 transition hover:bg-[#3D3426] whitespace-nowrap"
                  >
                    Mở Sách Luật
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoteStage('choose')}
                    className="min-h-[36px] rounded-lg px-2.5 text-xs text-[#ABA59A] hover:text-white"
                  >
                    Quay lại
                  </button>
                </form>
              )}
            </div>
          )}

          {/* JOKING Outcome Banner */}
          {minigameId === 'joking' && jokingOutcome && (
            <div className="rounded-xl border border-white/15 bg-[#242220] p-4 text-center">
              <p className="font-display text-base font-bold text-[#FAF8F4]">{jokingOutcome}</p>
              <p className="mt-1 font-mono-nums text-xs text-[#ABA59A]">
                Tổng điểm: {jokingScore} · Số lần bắt bài Devil: {jokingCaught}
              </p>
              <button
                type="button"
                onClick={resetJoking}
                className="mt-3 min-h-[40px] rounded-lg bg-[#81B64C] px-5 text-xs font-bold text-[#141A0E] hover:bg-[#8FC657]"
              >
                Đấu Lại Với Devil
              </button>
            </div>
          )}

          {/* Variant Outcome Banner (KOTH / 3-Check) */}
          {(minigameId === 'koth' || minigameId === 'three-check') && variantResult && (
            <div className="rounded-xl border border-[#81B64C]/40 bg-[#242220] p-4 text-center">
              <p className="font-display text-base font-bold text-[#FAF8F4]">
                {variantResult.winner === 'w'
                  ? 'Bạn Chiến Thắng!'
                  : variantResult.winner === 'draw'
                    ? 'Hòa Cờ!'
                    : 'Bot Chiến Thắng!'}
              </p>
              <p className="mt-1 text-xs text-[#B8B2A6]">{variantResult.reason}</p>
              <button
                type="button"
                onClick={resetVariant}
                className="mt-3 min-h-[40px] rounded-lg bg-[#81B64C] px-5 text-xs font-bold text-[#141A0E] hover:bg-[#8FC657]"
              >
                Chơi Lại Ván Mới
              </button>
            </div>
          )}
        </div>

        {/* Right Side Panel: Mode Controls & Info */}
        <aside className="mx-auto flex w-full max-w-[600px] flex-col divide-y divide-white/8 rounded-xl border border-white/10 bg-[#242220] lg:max-w-none">
          <div className="p-3.5">
            <h2 className="font-display text-base font-bold text-[#FAF8F4]">{profile.name}</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#ABA59A]">
              {minigameId === 'puzzle'
                ? currentPuzzle.description
                : profile.description}
            </p>
          </div>

          {/* Puzzle Controls & Picker */}
          {minigameId === 'puzzle' && (
            <div className="flex flex-col gap-3 p-3.5">
              {puzzleShowHint && (
                <div className="rounded-lg border border-amber-400/35 bg-amber-950/30 p-2.5 text-xs text-amber-100">
                  <strong>Gợi ý:</strong> {currentPuzzle.hint}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleTogglePuzzleHint}
                  disabled={puzzleSolved}
                  className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#2E2B28] px-3 text-xs font-semibold text-amber-200 hover:bg-[#3A3632] disabled:opacity-40"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  Gợi ý nước
                </button>
                <button
                  type="button"
                  onClick={() => loadPuzzle(puzzleIdx)}
                  className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#2E2B28] px-3 text-xs font-semibold text-[#FAF8F4] hover:bg-[#3A3632]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Thử lại
                </button>
              </div>
              {puzzleSolved && (
                <button
                  type="button"
                  onClick={() => loadPuzzle(puzzleIdx + 1)}
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#81B64C] px-4 font-display text-sm font-bold text-[#141A0E] hover:bg-[#8FC657]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Câu Tiếp Theo
                </button>
              )}
              <div>
                <span className="mb-1.5 block text-[11px] font-medium text-[#9E988D]">
                  Chọn thế cờ (1–10)
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {CHESS_PUZZLES.map((pz, idx) => (
                    <button
                      key={pz.id}
                      type="button"
                      onClick={() => loadPuzzle(idx)}
                      className={`h-8 rounded font-mono-nums text-xs font-bold transition ${
                        idx === puzzleIdx
                          ? 'bg-[#81B64C] text-[#141A0E]'
                          : 'bg-[#1A1917] text-[#B8B2A6] hover:bg-[#2E2B28]'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Shotgun King Guide, Aim Toggle, Active Cards & Reset */}
          {minigameId === 'shotgun-king' && (
            <div className="flex flex-col gap-2.5 p-3.5 text-xs">
              <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#1A1917] p-2 text-center font-mono-nums">
                <div>
                  <div className="text-[10px] text-[#8E887E]">Hỏa lực</div>
                  <div className="font-bold text-amber-300">
                    {shotgunState.firepower} bi × {shotgunState.pelletDamage}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#8E887E]">Tầm / Góc</div>
                  <div className="font-bold text-[#FAF8F4]">{shotgunState.range} ô · {shotgunState.spreadDeg}°</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#8E887E]">Lượt / Hạ</div>
                  <div className="font-bold text-[#81B64C]">{shotgunState.turnCount} · {shotgunState.kills}</div>
                </div>
              </div>

              {shotgunStats && (
                <div
                  data-testid="shotgun-meta-stats"
                  className="rounded-lg border border-amber-500/20 bg-[#1A1917] p-2.5"
                >
                  <div className="flex items-center justify-between font-mono-nums text-[11px]">
                    <span className="flex items-center gap-1 font-bold text-amber-300">
                      <Trophy className="h-3.5 w-3.5" />
                      Kỷ lục: {shotgunStats.highScore}
                    </span>
                    <span className="flex items-center gap-1 font-bold text-[#81B64C]">
                      <Coins className="h-3.5 w-3.5" />
                      {shotgunStats.coins} xu
                    </span>
                  </div>
                  {shotgunStats.unlockedBadges.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {shotgunStats.unlockedBadges.map((id) => (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200"
                        >
                          <Award className="h-2.5 w-2.5" />
                          {SHOTGUN_BADGES[id].name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1.5 text-[#C6C0B5]">
                <p>
                  <strong className="text-amber-300">Vô hạn &amp; Boss mỗi 5 màn:</strong> Hạ Vua Đen để chọn cặp thẻ nâng cấp. Cứ đến Màn 5, 10, 15... sẽ chạm trán <strong className="text-rose-300">Boss Đế Vương</strong>!
                </p>
                <p>
                  <strong className="text-amber-300">Ngắm bắn ({shotgunState.spreadDeg}° · {shotgunState.range} ô):</strong> Rê chuột/ngón tay quanh Vua Trắng để xoay súng, nhấp (hoặc <strong>Shift + Click</strong> / <strong>Chuột phải</strong>) để bắn {shotgunState.firepower} viên bi.
                </p>
                <p>
                  <strong className="text-[#81B64C]">Nạp đạn (+{shotgunState.reloadPerMove}/bước):</strong> Đi sang ô xanh lá để né đòn và tự nạp đạn từ kho ({shotgunState.reserveMax} viên) vào nòng ({shotgunState.chamberMax} viên).
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="shotgun-aim-toggle"
                  onClick={() => {
                    sfx.playUiTick();
                    setShotgunAimMode((v) => !v);
                  }}
                  className={`flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition ${
                    effectiveShotgunAim
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-white/10 bg-[#2E2B28] text-[#FAF8F4] hover:bg-[#3A3632]'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  {effectiveShotgunAim ? 'Đang Ngắm (Q)' : 'Ngắm Bắn (Q)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playUiTick();
                    resetShotgunRun();
                  }}
                  className="flex min-h-[44px] sm:min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#2E2B28] px-2.5 text-xs font-semibold text-[#FAF8F4] hover:bg-[#3A3632]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Chơi lại Màn 1
                </button>
              </div>
            </div>
          )}

          {/* Joking vs Devil Guide + Rulebook Button */}
          {minigameId === 'joking' && (
            <div className="flex flex-col gap-2.5 p-3.5 text-xs">
              <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#1A1917] p-2.5 text-center font-mono-nums">
                <div>
                  <div className="text-[10px] text-[#8E887E]">Điểm</div>
                  <div className="text-sm font-bold text-[#81B64C]">{jokingScore}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#8E887E]">Tim</div>
                  <div className="text-sm font-bold text-rose-400">{jokingHearts}/3</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#8E887E]">Bắt bài</div>
                  <div className="text-sm font-bold text-amber-300">{jokingCaught}</div>
                </div>
              </div>

              <p className="leading-relaxed text-[#C6C0B5]">
                Mỗi lượt Devil đi xong sẽ hiện bảng bỏ phiếu bên dưới bàn cờ. Nếu nghi ngờ Devil phạm luật, chọn <strong className="text-rose-300">Có (Yes)</strong> rồi điền đúng số luật trong Sách Luật để lật tẩy và thu hồi nước gian lận!
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRulebookOpen(true)}
                  className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Mở Sách Luật
                </button>
                <button
                  type="button"
                  onClick={resetJoking}
                  className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#2E2B28] px-3 text-xs font-semibold text-[#FAF8F4] hover:bg-[#3A3632]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Ván Mới
                </button>
              </div>
            </div>
          )}

          {/* KOTH / 3-Check Restart */}
          {(minigameId === 'koth' || minigameId === 'three-check') && (
            <div className="flex flex-col gap-2.5 p-3.5 text-xs">
              <div className="flex items-center justify-between text-[#D6D1C7]">
                <span>{variantThinking ? 'Bot đang suy nghĩ...' : 'Đến lượt bạn (Quân Trắng)'}</span>
                <Sparkles className="h-4 w-4 text-[#81B64C]" />
              </div>
              <button
                type="button"
                onClick={resetVariant}
                className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#2E2B28] px-3 text-xs font-semibold text-[#FAF8F4] hover:bg-[#3A3632]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Chơi Lại Ván Mới
              </button>
            </div>
          )}

          {/* Arrow Colors + Sound Pack */}
          <div className="flex flex-col gap-2 px-3.5 py-2.5 text-xs text-[#9E988D]">
            {minigameId !== 'shotgun-king' && (
              <div className="flex items-center justify-between gap-2">
                <span>Màu mũi tên</span>
                <div className="flex items-center gap-1.5">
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
                      onClick={() => setAnnotationColor(c)}
                      className={`h-4 w-4 rounded-full border-2 ${
                        annotationColor === c ? 'border-white scale-110' : 'border-transparent opacity-70'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span>Âm thanh</span>
              <div className="grid grid-cols-3 gap-1 rounded-md bg-[#1A1917] p-0.5">
                {SOUND_LIST.map((packId) => (
                  <button
                    key={packId}
                    type="button"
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

            <div className="flex items-center justify-between gap-2">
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
                      className={`grid h-5 w-5 grid-cols-2 overflow-hidden rounded border-2 ${
                        themeId === tid ? 'border-[#81B64C]' : 'border-transparent opacity-70'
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
          </div>
        </aside>
      </main>

      {/* Pocket Chess Rulebook Modal (#1 - #18) */}
      <RulebookModal
        open={rulebookOpen}
        onClose={() => setRulebookOpen(false)}
        canPickRuleNumber={minigameId === 'joking' && pendingDevilTurn !== null}
        onSelectRuleNumber={(num) => {
          setVoteStage('enter-rule');
          setRuleInput(String(num));
        }}
      />
    </div>
  );
};
