import { evaluateBoard } from './bot';
import {
  applyMove,
  colOf,
  executeMoveOnBoard,
  getLegalMoves,
  oppositeColor,
  parseFen,
  rowOf,
  squareToAlgebraic,
  toSquare,
} from './engine';
import type {
  AnalyzedMove,
  ArrowAnnotation,
  ArrowColor,
  ChessState,
  Color,
  GameAnalysis,
  MoveQuality,
  Piece,
  SideAnalysisStats,
  SquareIndex,
} from './types';

export interface ArrowNormalizationResult {
  arrow: ArrowAnnotation;
  corrected: boolean;
  message?: string;
}

function isValidChessLine(dr: number, dc: number): boolean {
  if (dr === 0 && dc === 0) return false;
  if (dr === 0 || dc === 0) return true; // orthogonal
  if (Math.abs(dr) === Math.abs(dc)) return true; // diagonal
  if ((Math.abs(dr) === 2 && Math.abs(dc) === 1) || (Math.abs(dr) === 1 && Math.abs(dc) === 2)) {
    return true; // knight jump
  }
  return false;
}

/**
 * Validates a chess arrow from `from` to `to`.
 * If the arrow has an awkward/invalid off-axis geometry (or slightly misses a piece's natural line),
 * automatically snaps `to` to the nearest valid orthogonal, diagonal, or knight square.
 */
export function normalizeAndValidateArrow(
  board: (Piece | null)[],
  from: SquareIndex,
  to: SquareIndex,
  color: ArrowColor
): ArrowNormalizationResult {
  const fr = rowOf(from);
  const fc = colOf(from);
  const tr = rowOf(to);
  const tc = colOf(to);
  const dr = tr - fr;
  const dc = tc - fc;

  if (dr === 0 && dc === 0) {
    return { arrow: { from, to, color }, corrected: false };
  }

  const originPiece = board[from];

  // Piece-specific sanity auto-correction for sliding/knight pieces when drawn slightly off-axis
  // (or even if valid geometrically for a different piece, e.g. Rook drawn diagonally 1 square off)
  const candidates: SquareIndex[] = [];
  for (let sq = 0; sq < 64; sq++) {
    if (sq === from) continue;
    const r = rowOf(sq);
    const c = colOf(sq);
    const dR = r - fr;
    const dC = c - fc;

    if (!isValidChessLine(dR, dC)) continue;

    if (originPiece?.type === 'n') {
      const isK =
        (Math.abs(dR) === 2 && Math.abs(dC) === 1) ||
        (Math.abs(dR) === 1 && Math.abs(dC) === 2);
      if (isK) candidates.push(sq);
    } else if (originPiece?.type === 'r') {
      if (dR === 0 || dC === 0) candidates.push(sq);
    } else if (originPiece?.type === 'b') {
      if (Math.abs(dR) === Math.abs(dC)) candidates.push(sq);
    } else {
      candidates.push(sq);
    }
  }

  // If origin piece is Rook/Bishop/Knight, check if current target matches that piece's geometry
  const matchesPieceGeometry = (() => {
    if (!originPiece) return isValidChessLine(dr, dc);
    if (originPiece.type === 'n') {
      return (
        (Math.abs(dr) === 2 && Math.abs(dc) === 1) ||
        (Math.abs(dr) === 1 && Math.abs(dc) === 2)
      );
    }
    if (originPiece.type === 'r') return dr === 0 || dc === 0;
    if (originPiece.type === 'b') return Math.abs(dr) === Math.abs(dc);
    return isValidChessLine(dr, dc);
  })();

  if (matchesPieceGeometry) {
    return { arrow: { from, to, color }, corrected: false };
  }

  // Fallback to all valid chess lines if piece-filtered list was empty
  const pool =
    candidates.length > 0
      ? candidates
      : Array.from({ length: 64 }, (_, sq) => sq).filter((sq) => {
          if (sq === from) return false;
          return isValidChessLine(rowOf(sq) - fr, colOf(sq) - fc);
        });

  let bestSq = to;
  let bestDist = Infinity;
  for (const sq of pool) {
    const d = Math.hypot(rowOf(sq) - tr, colOf(sq) - tc);
    // Prefer squares closer to intended destination (tie-break: closer distance from origin)
    const tie = d + Math.hypot(rowOf(sq) - fr, colOf(sq) - fc) * 0.01;
    if (tie < bestDist) {
      bestDist = tie;
      bestSq = sq;
    }
  }

  // Guard: ensure snapped square is valid
  if (bestSq === from) {
    bestSq = toSquare(Math.max(0, Math.min(7, fr + Math.sign(dr))), fc);
  }

  return {
    arrow: { from, to: bestSq, color },
    corrected: bestSq !== to,
    message:
      bestSq !== to
        ? `Đã tự động căn chỉnh mũi tên ${squareToAlgebraic(from)} → ${squareToAlgebraic(bestSq)}`
        : undefined,
  };
}

function quickEval2Ply(state: Pick<ChessState, 'board' | 'turn' | 'castling' | 'enPassant'>): number {
  const legal = getLegalMoves(state);
  if (legal.length === 0) {
    // checkmate or stalemate
    const tempBoard = state.board;
    // Check king in check via evaluate fallback
    return evaluateBoard(tempBoard, state.turn, true) < 0 ? -90000 : 0;
  }

  let best = -Infinity;
  for (const m of legal) {
    const nextBoard = executeMoveOnBoard(state.board, m, state.turn);
    // Shallow 1-ply reply check for immediate blunders (hanging pieces)
    const oppMoves = getLegalMoves({
      board: nextBoard,
      turn: oppositeColor(state.turn),
      castling: state.castling,
      enPassant: null,
    });
    let worstAfterReply: number;
    if (oppMoves.length === 0) {
      worstAfterReply = 90000;
    } else {
      worstAfterReply = Infinity;
      // Check captures & checks first to keep analysis ultra-fast (<50ms for whole game)
      const tacticalReplies = oppMoves.filter((om) => om.captured || om.promotion);
      const sampleReplies = tacticalReplies.length > 0 ? tacticalReplies : oppMoves.slice(0, 8);
      for (const om of sampleReplies) {
        const b2 = executeMoveOnBoard(nextBoard, om, oppositeColor(state.turn));
        const sc = evaluateBoard(b2, state.turn, true);
        if (sc < worstAfterReply) worstAfterReply = sc;
      }
      if (tacticalReplies.length > 0) {
        const quietStand = evaluateBoard(nextBoard, state.turn, true);
        if (quietStand < worstAfterReply) worstAfterReply = quietStand;
      }
    }
    if (worstAfterReply > best) best = worstAfterReply;
  }
  return best;
}

function classifyMove(cpLoss: number, isCheckmate: boolean, isCaptureOrCheck: boolean): MoveQuality {
  if (isCheckmate || (cpLoss <= 0 && isCaptureOrCheck)) return 'brilliant';
  if (cpLoss <= 35) return 'good';
  if (cpLoss <= 105) return 'inaccuracy';
  if (cpLoss <= 240) return 'mistake';
  return 'blunder';
}

function buildSideStats(moves: AnalyzedMove[], color: Color): SideAnalysisStats {
  const sideMoves = moves.filter((m) => m.color === color);
  if (sideMoves.length === 0) {
    return { accuracy: 100, brilliant: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
  }
  let brilliant = 0;
  let good = 0;
  let inaccuracy = 0;
  let mistake = 0;
  let blunder = 0;
  let totalPenalty = 0;

  for (const m of sideMoves) {
    if (m.quality === 'brilliant') brilliant++;
    else if (m.quality === 'good') good++;
    else if (m.quality === 'inaccuracy') inaccuracy++;
    else if (m.quality === 'mistake') mistake++;
    else blunder++;
    totalPenalty += Math.min(350, m.cpLoss);
  }

  const avgLoss = totalPenalty / sideMoves.length;
  const accuracy = Math.max(12, Math.min(99, Math.round(100 * Math.exp(-0.0038 * avgLoss))));
  return { accuracy, brilliant, good, inaccuracy, mistake, blunder };
}

export function analyzeGame(state: ChessState): GameAnalysis {
  const analyzed: AnalyzedMove[] = [];

  for (let i = 0; i < state.history.length; i++) {
    const rec = state.history[i];
    const beforeState = parseFen(rec.fenBefore);
    const legal = getLegalMoves(beforeState);

    let bestMove = rec.move;
    let bestScore = -Infinity;
    let playedScore = -Infinity;

    for (const m of legal) {
      const nextBoard = executeMoveOnBoard(beforeState.board, m, beforeState.turn);
      const nextState = {
        board: nextBoard,
        turn: oppositeColor(beforeState.turn),
        castling: beforeState.castling,
        enPassant: null,
      };
      const score = -quickEval2Ply(nextState);
      if (score > bestScore) {
        bestScore = score;
        bestMove = m;
      }
      if (
        m.from === rec.move.from &&
        m.to === rec.move.to &&
        (m.promotion ?? undefined) === (rec.move.promotion ?? undefined)
      ) {
        playedScore = score;
      }
    }

    if (playedScore === -Infinity) {
      playedScore = evaluateBoard(parseFen(rec.fenAfter).board, rec.color, true);
    }
    if (bestScore === -Infinity) {
      bestScore = playedScore;
    }

    const cpLoss = Math.max(0, Math.round(bestScore - playedScore));
    const bestApplied = applyMove(beforeState, bestMove);
    const bestSan = bestApplied.history[bestApplied.history.length - 1]?.san ?? rec.san;

    const quality = classifyMove(
      cpLoss,
      rec.isCheckmate,
      Boolean(rec.move.captured || rec.isCheck)
    );

    const whiteAfterEval = rec.color === 'w' ? playedScore : -playedScore;

    analyzed.push({
      plyIndex: i,
      moveNumber: Math.floor(i / 2) + 1,
      color: rec.color,
      san: rec.san,
      bestSan,
      evalCpAfter: Math.round(whiteAfterEval),
      cpLoss,
      quality,
    });
  }

  const white = buildSideStats(analyzed, 'w');
  const black = buildSideStats(analyzed, 'b');

  // Key moment: largest blunder/mistake, or checkmate/brilliant strike
  let keyMoment: AnalyzedMove | null = null;
  let maxImpact = -1;
  for (const m of analyzed) {
    const impact = m.cpLoss + (m.quality === 'brilliant' ? 120 : 0);
    if (impact > maxImpact) {
      maxImpact = impact;
      keyMoment = m;
    }
  }

  // Phase reached
  let pieceCount = 0;
  for (const p of state.board) {
    if (p && p.type !== 'p' && p.type !== 'k') pieceCount++;
  }
  const phaseReached: GameAnalysis['phaseReached'] =
    state.history.length <= 16 ? 'Khai cuộc' : pieceCount <= 6 ? 'Tàn cuộc' : 'Trung cuộc';

  // Style summary & tailored strategy advice
  const totalBlunders = white.blunder + black.blunder;
  const totalMistakes = white.mistake + black.mistake;

  let styleSummary = 'Ván cờ cân bằng, kiểm soát thế trận chặt chẽ.';
  if (state.history.length <= 12 && state.status === 'checkmate') {
    styleSummary = 'Kết thúc chớp nhoáng ngay từ khai cuộc với đòn tấn công trực diện vào Vua.';
  } else if (totalBlunders >= 3) {
    styleSummary = 'Trận đấu đôi công quyết liệt với nhiều bước ngoặt chiến thuật.';
  } else if (white.accuracy >= 85 && black.accuracy >= 85) {
    styleSummary = 'Trình độ cao, cả hai bên triển khai quân chắc chắn và ít sai sót.';
  } else if (phaseReached === 'Tàn cuộc') {
    styleSummary = 'Cuộc đấu trí bền bỉ kéo dài tới tàn cuộc kỹ thuật.';
  }

  const recommendations: string[] = [];

  if (totalBlunders > 0 && keyMoment && keyMoment.cpLoss > 150) {
    const sideName = keyMoment.color === 'w' ? 'Trắng' : 'Đen';
    recommendations.push(
      `Lưu ý bước ngoặt ở nước ${keyMoment.moveNumber} (${sideName} đi ${keyMoment.san}): nên ưu tiên ${keyMoment.bestSan} để giữ lợi thế và tránh mất quân.`
    );
  }

  const whiteCastled = state.history.some((h) => h.color === 'w' && (h.move.isCastleKing || h.move.isCastleQueen));
  const blackCastled = state.history.some((h) => h.color === 'b' && (h.move.isCastleKing || h.move.isCastleQueen));
  if (state.history.length >= 16 && (!whiteCastled || !blackCastled)) {
    recommendations.push(
      'Nhớ nhập thành sớm (O-O hoặc O-O-O) trong 10 nước đầu để bảo vệ Vua và đưa Xe vào trung lộ.'
    );
  }

  if (totalMistakes + totalBlunders >= 2) {
    recommendations.push(
      'Trước khi đi quân, hãy kiểm tra 3 yếu tố: quân có đang bị treo không, đối thủ có đòn chiếu/bắt đôi không, và Vua có an toàn không.'
    );
  } else {
    recommendations.push(
      'Kiểm soát tốt trung tâm (e4, d4, e5, d5) và liên kết song Xe ở cột mở sẽ giúp tạo ưu thế lớn ở trung cuộc.'
    );
  }

  if (phaseReached === 'Tàn cuộc') {
    recommendations.push(
      'Trong tàn cuộc, hãy tích cực đưa Vua lên trung tâm hỗ trợ Tốt thông tiến phong cấp.'
    );
  }

  return {
    white,
    black,
    moves: analyzed,
    keyMoment,
    phaseReached,
    styleSummary,
    recommendations: recommendations.slice(0, 3),
  };
}
