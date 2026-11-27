import { evaluateBoard } from './bot';
import { executeMoveOnBoard, getLegalMoves, isKingInCheck, oppositeColor } from './engine';
import type { ChessState, Color } from './types';

export interface PositionEval {
  /** Engine score from White's perspective in centipawns (positive = White better, negative = Black better). */
  centipawns: number;
  /** Non-null if forced mate-in-1 is detected (+1 = White mates in 1, -1 = Black mates in 1, 0 = already checkmate). */
  mateIn: number | null;
  /** White's visual fill percentage [0..100] on the graphical evaluation bar. */
  whiteWinPercent: number;
  /** Compact Chess.com-style label (e.g. "0.0", "+1.4", "-3.2", "M1", "1-0"). */
  displayText: string;
  /** Explicit centipawn string (e.g. "0 cp", "+140 cp", "-320 cp", "Chiếu hết"). */
  centipawnText: string;
  favoring: Color | 'equal';
}

export function centipawnsToWhitePercent(centipawns: number): number {
  const clamped = Math.max(-2500, Math.min(2500, centipawns));
  const raw = 50 + 50 * (2 / (1 + Math.exp(-0.00368 * clamped)) - 1);
  return Math.max(4, Math.min(96, Math.round(raw * 10) / 10));
}

export function formatEvalDisplay(centipawns: number, mateIn: number | null, winner?: Color | null): string {
  if (mateIn === 0) {
    if (winner === 'w') return '1-0';
    if (winner === 'b') return '0-1';
    return '½-½';
  }
  if (mateIn !== null) {
    return `M${Math.abs(mateIn)}`;
  }
  const pawns = centipawns / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  const sign = pawns > 0 ? '+' : '-';
  const absPawns = Math.abs(pawns);
  if (absPawns >= 10) return `${sign}${Math.round(absPawns)}`;
  return `${sign}${absPawns.toFixed(1)}`;
}

export function formatCentipawnText(centipawns: number, mateIn: number | null): string {
  if (mateIn === 0) return 'Chiếu hết';
  if (mateIn !== null) return mateIn > 0 ? `Trắng chiếu hết sau ${mateIn} nước` : `Đen chiếu hết sau ${Math.abs(mateIn)} nước`;
  if (Math.abs(centipawns) < 5) return '0 cp';
  return `${centipawns > 0 ? '+' : ''}${Math.round(centipawns)} cp`;
}

/**
 * Evaluates a chess position in centipawns from White's perspective using a fast,
 * bounded tactical 2-ply lookahead (catching mate-in-1 and immediate hanging captures)
 * so the evaluation bar responds dynamically during active games without frame drops.
 */
export function evaluatePositionCentipawns(
  state: Pick<ChessState, 'board' | 'turn' | 'castling' | 'enPassant' | 'status' | 'winner'>
): PositionEval {
  if (state.status === 'checkmate') {
    const checkmateWinner: Color | null =
      state.winner === 'w' || state.winner === 'b' ? state.winner : null;
    const cp = checkmateWinner === 'w' ? 10000 : -10000;
    return {
      centipawns: cp,
      mateIn: 0,
      whiteWinPercent: checkmateWinner === 'w' ? 100 : 0,
      displayText: formatEvalDisplay(cp, 0, checkmateWinner),
      centipawnText: formatCentipawnText(cp, 0),
      favoring: checkmateWinner ?? 'equal',
    };
  }

  if (state.status !== 'active') {
    return {
      centipawns: 0,
      mateIn: null,
      whiteWinPercent: 50,
      displayText: '0.0',
      centipawnText: '0 cp',
      favoring: 'equal',
    };
  }

  const legal = getLegalMoves(state);
  if (legal.length === 0) {
    const inCheck = isKingInCheck(state.board, state.turn);
    if (inCheck) {
      const winner = oppositeColor(state.turn);
      const cp = winner === 'w' ? 10000 : -10000;
      return {
        centipawns: cp,
        mateIn: 0,
        whiteWinPercent: winner === 'w' ? 100 : 0,
        displayText: formatEvalDisplay(cp, 0, winner),
        centipawnText: formatCentipawnText(cp, 0),
        favoring: winner,
      };
    }
    return {
      centipawns: 0,
      mateIn: null,
      whiteWinPercent: 50,
      displayText: '0.0',
      centipawnText: '0 cp',
      favoring: 'equal',
    };
  }

  const side = state.turn;
  const opp = oppositeColor(side);

  // Order captures/promotions first to find tactical swings & M1 within a tiny CPU budget
  const ordered = [...legal].sort((a, b) => {
    const sa = (a.captured ? 10 : 0) + (a.promotion ? 8 : 0);
    const sb = (b.captured ? 10 : 0) + (b.promotion ? 8 : 0);
    return sb - sa;
  });

  const staticWhiteCp = evaluateBoard(state.board, 'w', true);
  let bestFromMoverPerspective = -Infinity;

  // Evaluate candidate moves with shallow tactical reply check
  const maxRootMoves = Math.min(ordered.length, 28);
  for (let i = 0; i < maxRootMoves; i++) {
    const m = ordered[i];
    const nextBoard = executeMoveOnBoard(state.board, m, side);
    const nextOppInCheck = isKingInCheck(nextBoard, opp);
    const oppMoves = getLegalMoves({
      board: nextBoard,
      turn: opp,
      castling: state.castling,
      enPassant: null,
    });

    if (oppMoves.length === 0) {
      if (nextOppInCheck) {
        // Forced mate in 1 for side to move!
        const mateIn = side === 'w' ? 1 : -1;
        const cp = side === 'w' ? 9500 : -9500;
        return {
          centipawns: cp,
          mateIn,
          whiteWinPercent: side === 'w' ? 98 : 2,
          displayText: formatEvalDisplay(cp, mateIn),
          centipawnText: formatCentipawnText(cp, mateIn),
          favoring: side,
        };
      }
      // Stalemate line
      if (0 > bestFromMoverPerspective) bestFromMoverPerspective = 0;
      continue;
    }

    const quietScore = evaluateBoard(nextBoard, side, true) + (nextOppInCheck ? 22 : 0);
    let worstAfterReply = quietScore;

    // Inspect opponent's tactical captures/promotions (up to 6) + first few quiet replies if under check
    const tacticalReplies = oppMoves.filter((om) => om.captured || om.promotion);
    const replyPool =
      tacticalReplies.length > 0
        ? tacticalReplies.slice(0, 6)
        : nextOppInCheck
          ? oppMoves.slice(0, 4)
          : [];

    for (const om of replyPool) {
      const b2 = executeMoveOnBoard(nextBoard, om, opp);
      const sc = evaluateBoard(b2, side, true);
      if (sc < worstAfterReply) worstAfterReply = sc;
    }

    if (worstAfterReply > bestFromMoverPerspective) {
      bestFromMoverPerspective = worstAfterReply;
    }
  }

  // Blend static board evaluation with 2-ply tactical lookahead so natural positional drift
  // and hanging-piece blunders both reflect cleanly without erratic jumps.
  const tacticalWhiteCp =
    bestFromMoverPerspective === -Infinity
      ? staticWhiteCp
      : side === 'w'
        ? bestFromMoverPerspective
        : -bestFromMoverPerspective;

  const blendedCp = Math.round(staticWhiteCp * 0.35 + tacticalWhiteCp * 0.65);
  const whiteWinPercent = centipawnsToWhitePercent(blendedCp);
  const favoring: Color | 'equal' =
    Math.abs(blendedCp) < 15 ? 'equal' : blendedCp > 0 ? 'w' : 'b';

  return {
    centipawns: blendedCp,
    mateIn: null,
    whiteWinPercent,
    displayText: formatEvalDisplay(blendedCp, null),
    centipawnText: formatCentipawnText(blendedCp, null),
    favoring,
  };
}
