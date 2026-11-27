import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  colOf,
  getKingIllegalAttackedSquares,
  getLegalMoves,
  rowOf,
  squareToAlgebraic,
  toSquare,
} from '../chess/engine';
import {
  createInitialTrackedPieces,
  reconcileTrackedPieces,
  type TrackedPiece,
} from '../chess/pieceAnimation';
import { ChessPieceSvg } from '../chess/pieces';
import { sfx } from '../chess/sfx';
import type { BoardTheme } from '../chess/themes';
import type {
  ArrowAnnotation,
  ArrowColor,
  ChessState,
  Color,
  Move,
  PieceType,
  SquareAnnotation,
  SquareIndex,
} from '../chess/types';

interface ChessBoardProps {
  state: ChessState;
  orientation: Color;
  theme: BoardTheme;
  canInteract: boolean;
  playerColorFilter?: Color | 'both';
  arrows: ArrowAnnotation[];
  markedSquares: SquareAnnotation[];
  annotationColor: ArrowColor;
  onAddArrow: (arrow: ArrowAnnotation, replaceFrom?: boolean) => void;
  onToggleSquareMark: (sq: SquareIndex, color: SquareAnnotation['color']) => void;
  onClearAnnotations: () => void;
  onMove: (move: Move) => void;
  onIllegalAttempt: (sq: SquareIndex, reason: string) => void;
  viewOnlyBoard?: ChessState['board'] | null;
  viewOnlyMove?: Move | null;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const LONG_PRESS_MS = 360;

const PIECE_VN_NAME: Record<PieceType, string> = {
  p: 'Tốt',
  n: 'Mã',
  b: 'Tượng',
  r: 'Xe',
  q: 'Hậu',
  k: 'Vua',
};

const ARROW_HEX: Record<ArrowColor, string> = {
  amber: 'rgba(245, 158, 11, 0.88)',
  green: 'rgba(21, 158, 85, 0.88)',
  red: 'rgba(235, 97, 80, 0.90)',
  blue: 'rgba(59, 130, 246, 0.88)',
};

const MARK_BG: Record<SquareAnnotation['color'], string> = {
  red: 'rgba(235, 97, 80, 0.72)',
  yellow: 'rgba(246, 246, 105, 0.68)',
  green: 'rgba(21, 158, 85, 0.62)',
  blue: 'rgba(59, 130, 246, 0.62)',
};

function resolveArrowColorFromEvent(
  e: { shiftKey?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean },
  fallback: ArrowColor
): ArrowColor {
  if (e.shiftKey) return 'green';
  if (e.altKey) return 'blue';
  if (e.ctrlKey || e.metaKey) return 'red';
  return fallback;
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  state,
  orientation,
  theme,
  canInteract,
  playerColorFilter = 'both',
  arrows,
  markedSquares,
  annotationColor,
  onAddArrow,
  onToggleSquareMark,
  onClearAnnotations,
  onMove,
  onIllegalAttempt,
  viewOnlyBoard,
  viewOnlyMove,
}) => {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [selectedSq, setSelectedSq] = useState<SquareIndex | null>(null);
  const [arrowAnchorSq, setArrowAnchorSq] = useState<SquareIndex | null>(null);
  const [illegalFlashSq, setIllegalFlashSq] = useState<SquareIndex | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: SquareIndex;
    to: SquareIndex;
    color: Color;
  } | null>(null);

  const [dragPiece, setDragPiece] = useState<{
    from: SquareIndex;
    x: number;
    y: number;
    size: number;
  } | null>(null);

  const [arrowDraft, setArrowDraft] = useState<{
    from: SquareIndex;
    to: SquareIndex;
    color: ArrowColor;
  } | null>(null);

  const longPressTimerRef = useRef<number | null>(null);
  const suppressNextClickMoveRef = useRef(false);
  const trackedPiecesRef = useRef<TrackedPiece[] | null>(null);
  const prevBoardRef = useRef<ChessState['board'] | null>(null);
  const prevHistoryLenRef = useRef<number>(state.history.length);
  const prevOrientationRef = useRef<Color>(orientation);
  const instantSnapSqRef = useRef<SquareIndex | null>(null);

  const dragStartRef = useRef<{
    sq: SquareIndex;
    clientX: number;
    clientY: number;
    isRightDrag: boolean;
    isHoldArrow: boolean;
    color: ArrowColor;
    moved: boolean;
  } | null>(null);

  const activeBoard = viewOnlyBoard ?? state.board;
  const isViewingHistory = Boolean(viewOnlyBoard);

  useEffect(() => {
    setSelectedSq(null);
    setPendingPromotion(null);
    setDragPiece(null);
    setArrowAnchorSq(null);
  }, [state.history.length, state.turn, isViewingHistory]);

  const clearLongPressTimer = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearLongPressTimer, [clearLongPressTimer]);

  const legalMovesForSelected = useMemo(() => {
    if (selectedSq === null || isViewingHistory || !canInteract || arrowAnchorSq !== null) return [];
    const p = state.board[selectedSq];
    if (!p || p.color !== state.turn) return [];
    if (playerColorFilter !== 'both' && p.color !== playerColorFilter) return [];
    return getLegalMoves(state, selectedSq);
  }, [selectedSq, state, isViewingHistory, canInteract, playerColorFilter, arrowAnchorSq]);

  const legalTargetSet = useMemo(() => {
    const map = new Map<SquareIndex, Move[]>();
    for (const m of legalMovesForSelected) {
      const existing = map.get(m.to) ?? [];
      existing.push(m);
      map.set(m.to, existing);
    }
    return map;
  }, [legalMovesForSelected]);

  const kingDangerSquares = useMemo(() => {
    if (isViewingHistory || arrowAnchorSq !== null) return new Set<SquareIndex>();
    const activePiece = selectedSq !== null ? state.board[selectedSq] : null;
    if (activePiece && activePiece.type === 'k' && activePiece.color === state.turn) {
      return new Set(getKingIllegalAttackedSquares(state.board, state.turn));
    }
    return new Set<SquareIndex>();
  }, [selectedSq, state.board, state.turn, isViewingHistory, arrowAnchorSq]);

  const checkedKingSquare = useMemo(() => {
    if (isViewingHistory || !state.inCheck) return -1;
    for (let i = 0; i < 64; i++) {
      const p = state.board[i];
      if (p && p.type === 'k' && p.color === state.turn) return i;
    }
    return -1;
  }, [state.board, state.inCheck, state.turn, isViewingHistory]);

  const lastMove = useMemo(() => {
    if (viewOnlyMove) return viewOnlyMove;
    if (state.history.length === 0) return null;
    return state.history[state.history.length - 1].move;
  }, [state.history, viewOnlyMove]);

  const isOrientationFlip = prevOrientationRef.current !== orientation;
  const trackedPieces = useMemo(() => {
    if (trackedPiecesRef.current === null) {
      const initial = createInitialTrackedPieces(activeBoard);
      trackedPiecesRef.current = initial;
      prevBoardRef.current = activeBoard;
      prevHistoryLenRef.current = state.history.length;
      return initial;
    }
    if (prevBoardRef.current === activeBoard) {
      return trackedPiecesRef.current;
    }
    const isUndoOrBackward = !isViewingHistory && state.history.length < prevHistoryLenRef.current;
    const next = reconcileTrackedPieces(trackedPiecesRef.current, activeBoard, {
      move: lastMove,
      isUndoOrBackward,
    });
    trackedPiecesRef.current = next;
    prevBoardRef.current = activeBoard;
    prevHistoryLenRef.current = state.history.length;
    return next;
  }, [activeBoard, lastMove, isViewingHistory, state.history.length]);

  useEffect(() => {
    prevOrientationRef.current = orientation;
    instantSnapSqRef.current = null;
  }, [orientation, activeBoard]);

  const triggerIllegalFeedback = useCallback(
    (sq: SquareIndex, reason: string) => {
      setIllegalFlashSq(sq);
      onIllegalAttempt(sq, reason);
      setTimeout(() => {
        setIllegalFlashSq((prev) => (prev === sq ? null : prev));
      }, 480);
    },
    [onIllegalAttempt]
  );

  const clientPointToSquare = useCallback(
    (clientX: number, clientY: number): SquareIndex | null => {
      const el = boardRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const relX = (clientX - rect.left) / rect.width;
      const relY = (clientY - rect.top) / rect.height;
      const visualCol = Math.min(7, Math.max(0, Math.floor(relX * 8)));
      const visualRow = Math.min(7, Math.max(0, Math.floor(relY * 8)));
      const col = orientation === 'w' ? visualCol : 7 - visualCol;
      const row = orientation === 'w' ? visualRow : 7 - visualRow;
      return toSquare(row, col);
    },
    [orientation]
  );

  const attemptExecuteMove = useCallback(
    (from: SquareIndex, to: SquareIndex) => {
      const candidates = getLegalMoves(state, from).filter((m) => m.to === to);
      if (candidates.length === 0) {
        const piece = state.board[from];
        if (piece?.type === 'k' && kingDangerSquares.has(to)) {
          triggerIllegalFeedback(to, 'Vua không thể đi vào ô đang bị chiếu!');
        } else if (state.inCheck) {
          triggerIllegalFeedback(to, 'Vua đang bị chiếu — phải giải chiếu!');
        } else {
          triggerIllegalFeedback(to, 'Nước đi không hợp lệ.');
        }
        return false;
      }

      const promoMoves = candidates.filter((m) => m.promotion);
      if (promoMoves.length > 0) {
        setPendingPromotion({ from, to, color: state.turn });
        return true;
      }

      onMove(candidates[0]);
      setSelectedSq(null);
      return true;
    },
    [state, kingDangerSquares, triggerIllegalFeedback, onMove]
  );

  const handlePointerDown = (e: React.PointerEvent, sq: SquareIndex) => {
    if (pendingPromotion) return;

    // Right-click arrow/square marking (desktop Chess.com)
    if (e.button === 2) {
      e.preventDefault();
      clearLongPressTimer();
      const color = resolveArrowColorFromEvent(e, annotationColor);
      dragStartRef.current = {
        sq,
        clientX: e.clientX,
        clientY: e.clientY,
        isRightDrag: true,
        isHoldArrow: false,
        color,
        moved: false,
      };
      setArrowDraft({ from: sq, to: sq, color });
      return;
    }

    if (e.button !== 0) return;

    // If user already anchored an arrow via hold-on-square, tapping target draws arrow & returns to normal!
    if (arrowAnchorSq !== null) {
      e.preventDefault();
      if (sq === arrowAnchorSq) {
        setArrowAnchorSq(null);
        return;
      }
      const hadOutgoing = arrows.some((a) => a.from === arrowAnchorSq);
      onAddArrow({ from: arrowAnchorSq, to: sq, color: annotationColor }, hadOutgoing);
      setArrowAnchorSq(null);
      setSelectedSq(null);
      return;
    }

    // Start long-press timer: holding on any square (with or without piece) activates inline arrow drawing
    clearLongPressTimer();
    const holdColor = resolveArrowColorFromEvent(e, annotationColor);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      suppressNextClickMoveRef.current = true;
      setDragPiece(null);
      setSelectedSq(null);
      setArrowAnchorSq(sq);
      sfx.playArrowTick();
      if (dragStartRef.current) {
        dragStartRef.current.isHoldArrow = true;
        dragStartRef.current.color = holdColor;
      }
      setArrowDraft({ from: sq, to: sq, color: holdColor });
    }, LONG_PRESS_MS);

    if (isViewingHistory || !canInteract || state.status !== 'active') {
      dragStartRef.current = {
        sq,
        clientX: e.clientX,
        clientY: e.clientY,
        isRightDrag: false,
        isHoldArrow: false,
        color: holdColor,
        moved: false,
      };
      return;
    }

    const clickedPiece = state.board[sq];
    const isOwnPiece =
      clickedPiece &&
      clickedPiece.color === state.turn &&
      (playerColorFilter === 'both' || clickedPiece.color === playerColorFilter);

    // If a piece is already selected and user clicks a destination
    if (selectedSq !== null && selectedSq !== sq) {
      if (legalTargetSet.has(sq)) {
        clearLongPressTimer();
        if (arrows.length > 0 || markedSquares.length > 0) {
          onClearAnnotations();
        }
        attemptExecuteMove(selectedSq, sq);
        return;
      }
      if (!isOwnPiece) {
        const selPiece = state.board[selectedSq];
        if (selPiece?.type === 'k' && kingDangerSquares.has(sq)) {
          clearLongPressTimer();
          triggerIllegalFeedback(sq, 'Ô đỏ: Vua không thể đi vào ô bị tấn công!');
          return;
        }
        const dr = Math.abs(rowOf(sq) - rowOf(selectedSq));
        const dc = Math.abs(colOf(sq) - colOf(selectedSq));
        if (selPiece?.type === 'k' && dr <= 1 && dc <= 1) {
          clearLongPressTimer();
          triggerIllegalFeedback(sq, 'Ô đỏ: Vua không thể đi vào ô này!');
          return;
        }
      }
    }

    if (isOwnPiece) {
      setSelectedSq(sq);
      const rect = boardRef.current?.getBoundingClientRect();
      const squareSize = rect ? rect.width / 8 : 64;
      dragStartRef.current = {
        sq,
        clientX: e.clientX,
        clientY: e.clientY,
        isRightDrag: false,
        isHoldArrow: false,
        color: holdColor,
        moved: false,
      };
      setDragPiece({
        from: sq,
        x: e.clientX,
        y: e.clientY,
        size: squareSize,
      });
    } else {
      setSelectedSq(null);
      dragStartRef.current = {
        sq,
        clientX: e.clientX,
        clientY: e.clientY,
        isRightDrag: false,
        isHoldArrow: false,
        color: holdColor,
        moved: false,
      };
    }
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      const dist = Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY);
      if (dist > 7) {
        start.moved = true;
        if (!start.isHoldArrow && !start.isRightDrag) {
          clearLongPressTimer();
        }
      }

      if (start.isRightDrag || start.isHoldArrow) {
        const hoverSq = clientPointToSquare(e.clientX, e.clientY);
        if (hoverSq !== null) {
          setArrowDraft({ from: start.sq, to: hoverSq, color: start.color });
        }
      } else {
        setDragPiece((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : null));
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      clearLongPressTimer();
      const start = dragStartRef.current;
      if (!start) return;
      dragStartRef.current = null;

      if (start.isRightDrag) {
        const endSq = clientPointToSquare(e.clientX, e.clientY);
        setArrowDraft(null);
        if (endSq === null) return;
        if (endSq === start.sq) {
          const markColor: SquareAnnotation['color'] =
            start.color === 'green'
              ? 'green'
              : start.color === 'blue'
                ? 'blue'
                : 'red';
          onToggleSquareMark(endSq, markColor);
        } else {
          onAddArrow({ from: start.sq, to: endSq, color: start.color });
        }
        return;
      }

      if (start.isHoldArrow) {
        const endSq = clientPointToSquare(e.clientX, e.clientY);
        setArrowDraft(null);
        if (endSq !== null && endSq !== start.sq && start.moved) {
          // User held AND dragged directly to destination -> draw & immediately return to normal!
          const hadOutgoing = arrows.some((a) => a.from === start.sq);
          onAddArrow({ from: start.sq, to: endSq, color: start.color }, hadOutgoing);
          setArrowAnchorSq(null);
        }
        // If user held & released in place, keep `arrowAnchorSq` active so they can tap destination square next!
        return;
      }

      setDragPiece(null);
      if (suppressNextClickMoveRef.current) {
        suppressNextClickMoveRef.current = false;
        return;
      }

      if (start.moved && canInteract && !isViewingHistory && state.status === 'active') {
        const dropSq = clientPointToSquare(e.clientX, e.clientY);
        if (dropSq !== null && dropSq !== start.sq) {
          if (arrows.length > 0 || markedSquares.length > 0) {
            onClearAnnotations();
          }
          instantSnapSqRef.current = dropSq;
          if (!attemptExecuteMove(start.sq, dropSq)) {
            instantSnapSqRef.current = null;
          }
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [
    clearLongPressTimer,
    clientPointToSquare,
    onAddArrow,
    onToggleSquareMark,
    onClearAnnotations,
    attemptExecuteMove,
    arrows,
    markedSquares.length,
    canInteract,
    isViewingHistory,
    state.status,
  ]);

  const visualCoords = useCallback(
    (sq: SquareIndex): { vx: number; vy: number } => {
      const r = rowOf(sq);
      const c = colOf(sq);
      const vx = orientation === 'w' ? c : 7 - c;
      const vy = orientation === 'w' ? r : 7 - r;
      return { vx, vy };
    },
    [orientation]
  );

  const renderArrowSvg = (arrow: ArrowAnnotation, key: string, isDraft = false) => {
    const start = visualCoords(arrow.from);
    const end = visualCoords(arrow.to);
    const x1 = start.vx * 100 + 50;
    const y1 = start.vy * 100 + 50;
    const x2 = end.vx * 100 + 50;
    const y2 = end.vy * 100 + 50;

    const dx = end.vx - start.vx;
    const dy = end.vy - start.vy;
    const isKnight =
      (Math.abs(dx) === 2 && Math.abs(dy) === 1) ||
      (Math.abs(dx) === 1 && Math.abs(dy) === 2);

    const strokeColor = ARROW_HEX[arrow.color];
    const opacity = isDraft ? 0.62 : 0.9;

    if (isKnight) {
      const elbowX = Math.abs(dx) === 2 ? x2 : x1;
      const elbowY = Math.abs(dx) === 2 ? y1 : y2;
      const endAngle = Math.atan2(y2 - elbowY, x2 - elbowX);
      const tipInset = 18;
      const tx = x2 - Math.cos(endAngle) * tipInset;
      const ty = y2 - Math.sin(endAngle) * tipInset;
      const sx = x1 + Math.sign(elbowX - x1) * (elbowX === x1 ? 0 : 18);
      const sy = y1 + Math.sign(elbowY - y1) * (elbowY === y1 ? 0 : 18);
      const headLen = 28;
      const headAngle = 0.56;
      const h1x = tx - headLen * Math.cos(endAngle - headAngle);
      const h1y = ty - headLen * Math.sin(endAngle - headAngle);
      const h2x = tx - headLen * Math.cos(endAngle + headAngle);
      const h2y = ty - headLen * Math.sin(endAngle + headAngle);
      const lineEndX = tx - Math.cos(endAngle) * 14;
      const lineEndY = ty - Math.sin(endAngle) * 14;

      return (
        <g key={key} opacity={opacity}>
          <path
            d={`M ${sx} ${sy} L ${elbowX} ${elbowY} L ${lineEndX} ${lineEndY}`}
            fill="none"
            stroke={strokeColor}
            strokeWidth="17"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polygon points={`${tx},${ty} ${h1x},${h1y} ${h2x},${h2y}`} fill={strokeColor} />
        </g>
      );
    }

    const angle = Math.atan2(y2 - y1, x2 - x1);
    const startInset = 22;
    const tipInset = 15;
    const sx = x1 + Math.cos(angle) * startInset;
    const sy = y1 + Math.sin(angle) * startInset;
    const tx = x2 - Math.cos(angle) * tipInset;
    const ty = y2 - Math.sin(angle) * tipInset;
    const lineEndX = tx - Math.cos(angle) * 18;
    const lineEndY = ty - Math.sin(angle) * 18;
    const headLen = 31;
    const headAngle = 0.56;
    const h1x = tx - headLen * Math.cos(angle - headAngle);
    const h1y = ty - headLen * Math.sin(angle - headAngle);
    const h2x = tx - headLen * Math.cos(angle + headAngle);
    const h2y = ty - headLen * Math.sin(angle + headAngle);

    return (
      <g key={key} opacity={opacity}>
        <line
          x1={sx}
          y1={sy}
          x2={lineEndX}
          y2={lineEndY}
          stroke={strokeColor}
          strokeWidth="17"
          strokeLinecap="round"
        />
        <polygon points={`${tx},${ty} ${h1x},${h1y} ${h2x},${h2y}`} fill={strokeColor} />
      </g>
    );
  };

  const renderedSquares = [];
  for (let vRow = 0; vRow < 8; vRow++) {
    for (let vCol = 0; vCol < 8; vCol++) {
      const row = orientation === 'w' ? vRow : 7 - vRow;
      const col = orientation === 'w' ? vCol : 7 - vCol;
      const sq = toSquare(row, col);
      const alg = squareToAlgebraic(sq);
      const isLight = (row + col) % 2 === 0;
      const baseBg = isLight ? theme.light : theme.dark;
      const coordColor = isLight ? theme.lightCoord : theme.darkCoord;

      const piece = activeBoard[sq];
      const isOriginSelected = selectedSq === sq;
      const isArrowAnchor = arrowAnchorSq === sq;
      const isLastMoveSq = lastMove && (lastMove.from === sq || lastMove.to === sq);
      const isCheckedKing = checkedKingSquare === sq;
      const isKingDanger = kingDangerSquares.has(sq);
      const isIllegalFlash = illegalFlashSq === sq;
      const isLegalTarget = legalTargetSet.has(sq);
      const mark = markedSquares.find((m) => m.square === sq);

      let overlayStyle: string | undefined;
      if (isOriginSelected || isLastMoveSq) {
        overlayStyle = 'rgba(246, 246, 105, 0.58)';
      }
      if (mark) {
        overlayStyle = MARK_BG[mark.color];
      }
      if (isIllegalFlash) {
        overlayStyle = 'rgba(235, 64, 52, 0.85)';
      }

      const isBeingDragged = dragPiece?.from === sq;
      const showRank = vCol === 0;
      const showFile = vRow === 7;

      const ariaLabel = piece
        ? `Ô ${alg} - ${PIECE_VN_NAME[piece.type]} ${piece.color === 'w' ? 'Trắng' : 'Đen'}`
        : `Ô ${alg}`;

      renderedSquares.push(
        <button
          key={alg}
          type="button"
          data-square={alg}
          data-arrow-anchor={isArrowAnchor ? alg : undefined}
          aria-label={ariaLabel}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => handlePointerDown(e, sq)}
          className={`relative aspect-square w-full select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-300 ${
            isIllegalFlash ? 'animate-illegal-shake' : ''
          }`}
          style={{ backgroundColor: baseBg }}
        >
          {overlayStyle && (
            <span
              className="pointer-events-none absolute inset-0 transition-opacity duration-150"
              style={{ backgroundColor: overlayStyle }}
            />
          )}

          {/* Hold-to-Draw Arrow Anchor Ring */}
          {isArrowAnchor && (
            <span
              className="pointer-events-none absolute inset-0.5 rounded-sm border-[3px] border-amber-400 bg-amber-400/20 shadow-[inset_0_0_12px_rgba(245,158,11,0.5)]"
            />
          )}

          {/* King in Check crimson glow */}
          {isCheckedKing && (
            <span
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,68,58,0.95) 0%, rgba(215,34,24,0.82) 55%, rgba(215,34,24,0) 78%)',
              }}
            />
          )}

          {/* Red King danger square */}
          {isKingDanger && (
            <span
              data-king-danger={alg}
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
              style={{ backgroundColor: 'rgba(224, 62, 54, 0.42)' }}
            >
              <span className="h-[34%] w-[34%] rounded-full border-2 border-[#FF8A80] bg-[#D92B22]/70 shadow-sm" />
            </span>
          )}

          {showRank && (
            <span
              className="pointer-events-none absolute top-0.5 left-1 text-[10px] sm:text-[11px] font-bold leading-none font-mono-nums"
              style={{ color: coordColor }}
            >
              {8 - row}
            </span>
          )}
          {showFile && (
            <span
              className="pointer-events-none absolute bottom-0.5 right-1 text-[10px] sm:text-[11px] font-bold leading-none font-mono-nums"
              style={{ color: coordColor }}
            >
              {FILES[col]}
            </span>
          )}

          {isLegalTarget && !piece && (
            <span
              data-legal-target={alg}
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <span className="h-[30%] w-[30%] rounded-full bg-black/22" />
            </span>
          )}
          {isLegalTarget && piece && (
            <span
              data-legal-target={alg}
              className="pointer-events-none absolute inset-[6%] z-20 rounded-full border-[5px] sm:border-[6px] border-black/22"
            />
          )}
        </button>
      );
    }
  }

  return (
    <div className="relative w-full">
      {/* Subtle non-blocking prompt when holding a piece/square to pick arrow target */}
      {arrowAnchorSq !== null && (
        <div
          role="status"
          className="pointer-events-none absolute -top-8 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md border border-amber-400/50 bg-[#242220]/95 px-2.5 py-1 text-[11px] font-semibold text-amber-200 shadow-lg"
        >
          Chọn ô đích để vẽ mũi tên từ {squareToAlgebraic(arrowAnchorSq)} · Chạm lại để hủy
        </div>
      )}

      <div
        ref={boardRef}
        data-testid="chess-board"
        onContextMenu={(e) => e.preventDefault()}
        className="relative aspect-square w-full select-none overflow-hidden rounded-md shadow-[0_14px_38px_rgba(0,0,0,0.48)] ring-1 ring-black/40 touch-none"
      >
        <div className="grid h-full w-full grid-cols-8 grid-rows-8">{renderedSquares}</div>

        {/* GPU-accelerated chess piece layer for smooth CSS transform transitions between squares */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {trackedPieces.map((tp) => {
            const { vx, vy } = visualCoords(tp.sq);
            const isBeingDragged = dragPiece?.from === tp.sq;
            const isInstant = isOrientationFlip || instantSnapSqRef.current === tp.sq;
            const isMovingTarget = lastMove?.to === tp.sq;
            return (
              <div
                key={tp.id}
                data-piece-id={tp.id}
                data-piece-square={squareToAlgebraic(tp.sq)}
                className={`pointer-events-none absolute top-0 left-0 flex items-center justify-center p-[0.75%] ${
                  isInstant ? 'chess-piece-instant' : 'chess-piece-transition'
                } ${isMovingTarget ? 'z-20' : 'z-10'} ${isBeingDragged ? 'opacity-0' : 'opacity-100'}`}
                style={{
                  width: '12.5%',
                  height: '12.5%',
                  transform: `translate3d(${vx * 100}%, ${vy * 100}%, 0)`,
                }}
              >
                <ChessPieceSvg color={tp.color} type={tp.type} />
              </div>
            );
          })}
        </div>

        <svg
          viewBox="0 0 800 800"
          className="pointer-events-none absolute inset-0 z-30 h-full w-full"
          aria-hidden="true"
        >
          {arrows.map((a, idx) => renderArrowSvg(a, `${a.from}-${a.to}-${idx}`))}
          {arrowDraft &&
            arrowDraft.from !== arrowDraft.to &&
            renderArrowSvg(arrowDraft, 'draft-arrow', true)}
        </svg>

        {dragPiece && state.board[dragPiece.from] && (
          <div
            className="pointer-events-none fixed z-50"
            style={{
              left: dragPiece.x - dragPiece.size * 0.52,
              top: dragPiece.y - dragPiece.size * 0.52,
              width: dragPiece.size * 1.04,
              height: dragPiece.size * 1.04,
            }}
          >
            <ChessPieceSvg
              color={state.board[dragPiece.from]!.color}
              type={state.board[dragPiece.from]!.type}
            />
          </div>
        )}

        {pendingPromotion && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55">
            <div className="animate-pop-in rounded-lg border border-white/15 bg-[#242220] p-3 shadow-2xl">
              <p className="mb-2 text-center text-xs font-semibold text-[#D6D1C7]">
                Chọn quân phong cấp
              </p>
              <div className="flex items-center gap-2">
                {(['q', 'r', 'b', 'n'] as const).map((promoType) => (
                  <button
                    key={promoType}
                    type="button"
                    aria-label={`Phong cấp ${PIECE_VN_NAME[promoType]}`}
                    onClick={() => {
                      onMove({
                        from: pendingPromotion.from,
                        to: pendingPromotion.to,
                        promotion: promoType,
                      });
                      setPendingPromotion(null);
                      setSelectedSq(null);
                    }}
                    className="flex h-14 w-14 items-center justify-center rounded-md bg-[#34312D] p-1.5 transition hover:bg-[#81B64C]/30 focus-visible:ring-2 focus-visible:ring-[#81B64C]"
                  >
                    <ChessPieceSvg color={pendingPromotion.color} type={promoType} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
