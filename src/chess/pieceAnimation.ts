import { colOf, rowOf, toSquare } from './engine';
import type { ChessState, Color, Move, PieceType, SquareIndex } from './types';

export interface TrackedPiece {
  id: string;
  sq: SquareIndex;
  color: Color;
  type: PieceType;
}

export interface ReconcileContext {
  move?: Move | null;
  isUndoOrBackward?: boolean;
  forceReset?: boolean;
}

let nextPieceSeq = 1;

function createId(color: Color, type: PieceType): string {
  const id = `${color}${type}-${nextPieceSeq}`;
  nextPieceSeq += 1;
  return id;
}

export function createInitialTrackedPieces(board: ChessState['board']): TrackedPiece[] {
  const result: TrackedPiece[] = [];
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p) {
      result.push({
        id: createId(p.color, p.type),
        sq,
        color: p.color,
        type: p.type,
      });
    }
  }
  return result;
}

function manhattanDistance(a: SquareIndex, b: SquareIndex): number {
  return Math.abs(rowOf(a) - rowOf(b)) + Math.abs(colOf(a) - colOf(b));
}

function getCastlingRookSquares(move: Move): { rookFrom: SquareIndex; rookTo: SquareIndex } | null {
  const fromRow = rowOf(move.from);
  const fromCol = colOf(move.from);
  const toRow = rowOf(move.to);
  const toCol = colOf(move.to);
  if (fromRow !== toRow || Math.abs(toCol - fromCol) !== 2) return null;

  if (toCol > fromCol) {
    // Kingside
    return {
      rookFrom: toSquare(fromRow, 7),
      rookTo: toSquare(fromRow, 5),
    };
  }
  // Queenside
  return {
    rookFrom: toSquare(fromRow, 0),
    rookTo: toSquare(fromRow, 3),
  };
}

/**
 * Reconciles previous tracked pieces against the next chess board so each piece
 * retains a stable React `key` across moves, captures, castling, promotions,
 * history stepping, and Devil cheat moves, enabling smooth CSS `transform` transitions.
 */
export function reconcileTrackedPieces(
  prevPieces: TrackedPiece[],
  nextBoard: ChessState['board'],
  context: ReconcileContext = {}
): TrackedPiece[] {
  if (context.forceReset || prevPieces.length === 0) {
    return createInitialTrackedPieces(nextBoard);
  }

  const prevBySq = new Map<SquareIndex, TrackedPiece>();
  for (const p of prevPieces) {
    prevBySq.set(p.sq, p);
  }

  const assignedBySq = new Map<SquareIndex, TrackedPiece>();
  const usedPrevIds = new Set<string>();

  const claimMapping = (fromSq: SquareIndex, toSq: SquareIndex) => {
    const prev = prevBySq.get(fromSq);
    const next = nextBoard[toSq];
    if (!prev || !next || usedPrevIds.has(prev.id) || assignedBySq.has(toSq)) return false;
    usedPrevIds.add(prev.id);
    assignedBySq.set(toSq, {
      id: prev.id,
      sq: toSq,
      color: next.color,
      type: next.type,
    });
    return true;
  };

  // 1. Apply explicit move hint first (handles promotions, captures, and castling cleanly)
  if (context.move) {
    const m = context.move;
    if (context.isUndoOrBackward) {
      const movingPiece = prevBySq.get(m.to);
      const targetPiece = nextBoard[m.from];
      if (movingPiece && targetPiece && movingPiece.color === targetPiece.color) {
        claimMapping(m.to, m.from);
        if (movingPiece.type === 'k') {
          const castle = getCastlingRookSquares(m);
          if (castle) {
            claimMapping(castle.rookTo, castle.rookFrom);
          }
        }
      }
    } else {
      const movingPiece = prevBySq.get(m.from);
      const targetPiece = nextBoard[m.to];
      if (movingPiece && targetPiece && movingPiece.color === targetPiece.color) {
        claimMapping(m.from, m.to);
        if (movingPiece.type === 'k') {
          const castle = getCastlingRookSquares(m);
          if (castle) {
            claimMapping(castle.rookFrom, castle.rookTo);
          }
        }
      }
    }
  }

  // 2. Keep all stationary pieces that did not change square, color, or type
  for (let sq = 0; sq < 64; sq++) {
    if (assignedBySq.has(sq)) continue;
    const next = nextBoard[sq];
    const prev = prevBySq.get(sq);
    if (
      next &&
      prev &&
      !usedPrevIds.has(prev.id) &&
      prev.color === next.color &&
      prev.type === next.type
    ) {
      usedPrevIds.add(prev.id);
      assignedBySq.set(sq, prev);
    }
  }

  // 3. Match remaining displaced pieces (handles cheat moves, reverse steps, or external FEN transitions)
  const unmatchedNextSqs: SquareIndex[] = [];
  for (let sq = 0; sq < 64; sq++) {
    if (nextBoard[sq] && !assignedBySq.has(sq)) {
      unmatchedNextSqs.push(sq);
    }
  }

  const unmatchedPrev = prevPieces.filter((p) => !usedPrevIds.has(p.id));

  // If almost the entire board changed (e.g., loading a totally different puzzle), snap cleanly with new IDs
  if (unmatchedPrev.length > 6 && unmatchedNextSqs.length > 6) {
    return createInitialTrackedPieces(nextBoard);
  }

  // Prefer exact color + type matches sorted by shortest Manhattan distance
  const exactPairs: { prev: TrackedPiece; toSq: SquareIndex; dist: number }[] = [];
  for (const prev of unmatchedPrev) {
    for (const toSq of unmatchedNextSqs) {
      const next = nextBoard[toSq]!;
      if (prev.color === next.color && prev.type === next.type) {
        exactPairs.push({ prev, toSq, dist: manhattanDistance(prev.sq, toSq) });
      }
    }
  }
  exactPairs.sort((a, b) => a.dist - b.dist);

  for (const pair of exactPairs) {
    if (usedPrevIds.has(pair.prev.id) || assignedBySq.has(pair.toSq)) continue;
    usedPrevIds.add(pair.prev.id);
    assignedBySq.set(pair.toSq, {
      id: pair.prev.id,
      sq: pair.toSq,
      color: nextBoard[pair.toSq]!.color,
      type: nextBoard[pair.toSq]!.type,
    });
  }

  // Fallback for same-color type changes (e.g. promotion or Devil transform without move hint)
  for (const toSq of unmatchedNextSqs) {
    if (assignedBySq.has(toSq)) continue;
    const next = nextBoard[toSq]!;
    const candidates = unmatchedPrev
      .filter((p) => !usedPrevIds.has(p.id) && p.color === next.color)
      .sort((a, b) => manhattanDistance(a.sq, toSq) - manhattanDistance(b.sq, toSq));
    if (candidates.length > 0) {
      const chosen = candidates[0];
      usedPrevIds.add(chosen.id);
      assignedBySq.set(toSq, {
        id: chosen.id,
        sq: toSq,
        color: next.color,
        type: next.type,
      });
    }
  }

  // 4. Create fresh IDs for any newly spawned pieces (e.g., restored captured piece on undo)
  const finalPieces: TrackedPiece[] = [];
  for (let sq = 0; sq < 64; sq++) {
    const next = nextBoard[sq];
    if (!next) continue;
    const existing = assignedBySq.get(sq);
    if (existing) {
      finalPieces.push(existing);
    } else {
      finalPieces.push({
        id: createId(next.color, next.type),
        sq,
        color: next.color,
        type: next.type,
      });
    }
  }

  return finalPieces;
}
