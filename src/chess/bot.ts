import {
  applyMove,
  boardKey,
  colOf,
  executeMoveOnBoard,
  getLegalMoves,
  isKingInCheck,
  oppositeColor,
  rowOf,
  squareToAlgebraic,
} from './engine';
import type { BotElo, BotTaunt, ChessState, Color, Move, Piece, PieceType } from './types';

const PIECE_SCORE: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
const PAWN_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5, 5, 10, 27, 27, 10, 5, 5,
  0, 0, 0, 24, 24, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -22, -22, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_PST = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -30, 0, 10, 15, 15, 10, 0, -30,
  -30, 5, 15, 20, 20, 15, 5, -30,
  -30, 0, 15, 20, 20, 15, 0, -30,
  -30, 5, 10, 15, 15, 10, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const BISHOP_PST = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 10, 10, 5, 0, -10,
  -10, 5, 5, 10, 10, 5, 5, -10,
  -10, 0, 10, 10, 10, 10, 0, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 5, 0, 0, 0, 0, 5, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const ROOK_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  5, 10, 10, 10, 10, 10, 10, 5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  0, 0, 0, 5, 5, 0, 0, 0,
];

const QUEEN_PST = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 5, 5, 5, 0, -10,
  -5, 0, 5, 5, 5, 5, 0, -5,
  0, 0, 5, 5, 5, 5, 0, -5,
  -10, 5, 5, 5, 5, 5, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];

const KING_MID_PST = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 30, 10, 0, 0, 10, 30, 20,
];

const KING_END_PST = [
  -50, -40, -30, -20, -20, -30, -40, -50,
  -30, -20, -10, 0, 0, -10, -20, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -30, 0, 0, 0, 0, -30, -30,
  -50, -30, -30, -30, -30, -30, -30, -50,
];

function pstIndex(sq: number, color: Color): number {
  if (color === 'w') return sq;
  const r = 7 - rowOf(sq);
  const c = colOf(sq);
  return r * 8 + c;
}

export function evaluateBoard(board: (Piece | null)[], perspective: Color, richPositional = true): number {
  let score = 0;
  let totalNonKingMaterial = 0;
  let wBishops = 0;
  let bBishops = 0;

  const wPawnFiles = [0, 0, 0, 0, 0, 0, 0, 0];
  const bPawnFiles = [0, 0, 0, 0, 0, 0, 0, 0];

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p) continue;
    if (p.type !== 'k' && p.type !== 'p') {
      totalNonKingMaterial += PIECE_SCORE[p.type];
    }
    if (p.type === 'b') {
      if (p.color === 'w') wBishops++;
      else bBishops++;
    }
    if (p.type === 'p') {
      const col = colOf(sq);
      if (p.color === 'w') wPawnFiles[col]++;
      else bPawnFiles[col]++;
    }
  }

  const isEndgame = totalNonKingMaterial <= 2600;

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p) continue;
    const idx = pstIndex(sq, p.color);
    let val = PIECE_SCORE[p.type];

    switch (p.type) {
      case 'p':
        val += PAWN_PST[idx];
        break;
      case 'n':
        val += KNIGHT_PST[idx];
        break;
      case 'b':
        val += BISHOP_PST[idx];
        break;
      case 'r':
        val += ROOK_PST[idx];
        if (richPositional) {
          const col = colOf(sq);
          const ownPawns = p.color === 'w' ? wPawnFiles[col] : bPawnFiles[col];
          const enemyPawns = p.color === 'w' ? bPawnFiles[col] : wPawnFiles[col];
          if (ownPawns === 0 && enemyPawns === 0) val += 18; // Open file
          else if (ownPawns === 0) val += 10; // Semi-open file
        }
        break;
      case 'q':
        val += QUEEN_PST[idx];
        break;
      case 'k':
        val += isEndgame ? KING_END_PST[idx] : KING_MID_PST[idx];
        break;
    }

    score += p.color === 'w' ? val : -val;
  }

  if (richPositional) {
    if (wBishops >= 2) score += 32;
    if (bBishops >= 2) score -= 32;

    // Doubled & passed pawn awareness
    for (let c = 0; c < 8; c++) {
      if (wPawnFiles[c] > 1) score -= 12 * (wPawnFiles[c] - 1);
      if (bPawnFiles[c] > 1) score += 12 * (bPawnFiles[c] - 1);
    }
  }

  return perspective === 'w' ? score : -score;
}

// Compact opening book (SAN move sequences -> next move algebraic from-to)
const OPENING_BOOK: Record<string, string[]> = {
  '': ['e2e4', 'd2d4', 'c2c4', 'g1f3'],
  'e2e4': ['c7c5', 'e7e5', 'e7e6', 'c7c6'],
  'd2d4': ['d7d5', 'g8f6', 'e7e6'],
  'e2e4 e7e5': ['g1f3', 'f1c4', 'b1c3'],
  'e2e4 c7c5': ['g1f3', 'b1c3', 'c2c3'],
  'e2e4 e7e5 g1f3': ['b8c6', 'g8f6'],
  'e2e4 e7e5 g1f3 b8c6': ['f1b5', 'f1c4', 'd2d4'],
  'd2d4 d7d5': ['c2c4', 'g1f3', 'c1f4'],
  'd2d4 g8f6': ['c2c4', 'g1f3', 'c1f4'],
  'd2d4 d7d5 c2c4': ['e7e6', 'c7c6', 'd5c4'],
};

function moveSignature(m: Move): string {
  return `${squareToAlgebraic(m.from)}${squareToAlgebraic(m.to)}${m.promotion ?? ''}`;
}

interface SearchContext {
  deadline: number;
  aborted: boolean;
  nodes: number;
  tt: Map<string, { depth: number; score: number; flag: 'exact' | 'lower' | 'upper'; bestMove?: string }>;
  killers: Map<number, string[]>;
}

function scoreMoveOrder(
  move: Move,
  board: (Piece | null)[],
  ttBestSig?: string,
  killerSigs?: string[]
): number {
  const sig = moveSignature(move);
  if (ttBestSig && sig === ttBestSig) return 1_000_000;
  let score = 0;
  if (move.captured) {
    const attacker = board[move.from]?.type ?? 'p';
    score += 100_000 + PIECE_SCORE[move.captured] * 10 - PIECE_SCORE[attacker];
  }
  if (move.promotion) {
    score += 90_000 + PIECE_SCORE[move.promotion];
  }
  if (killerSigs && killerSigs.includes(sig)) {
    score += 50_000;
  }
  if (move.isCastleKing || move.isCastleQueen) score += 4_000;
  return score;
}

function quiescence(
  state: Pick<ChessState, 'board' | 'turn' | 'castling' | 'enPassant'>,
  alpha: number,
  beta: number,
  ctx: SearchContext,
  qDepth: number
): number {
  ctx.nodes++;
  if ((ctx.nodes & 511) === 0 && Date.now() >= ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }

  const standPat = evaluateBoard(state.board, state.turn, true);
  if (qDepth <= 0) return standPat;
  if (standPat >= beta) return beta;
  if (alpha < standPat) alpha = standPat;

  const legal = getLegalMoves(state).filter((m) => m.captured || m.promotion);
  legal.sort((a, b) => scoreMoveOrder(b, state.board) - scoreMoveOrder(a, state.board));

  for (const move of legal) {
    // Delta pruning
    const capVal = move.captured ? PIECE_SCORE[move.captured] : 0;
    if (standPat + capVal + 200 < alpha && !move.promotion) continue;

    const nextBoard = executeMoveOnBoard(state.board, move, state.turn);
    const nextState = {
      board: nextBoard,
      turn: oppositeColor(state.turn),
      castling: state.castling,
      enPassant: null,
    };
    const score = -quiescence(nextState, -beta, -alpha, ctx, qDepth - 1);
    if (ctx.aborted) return 0;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }

  return alpha;
}

function negamax(
  state: Pick<ChessState, 'board' | 'turn' | 'castling' | 'enPassant'>,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  ctx: SearchContext,
  useQuiescence: boolean
): number {
  ctx.nodes++;
  if ((ctx.nodes & 511) === 0 && Date.now() >= ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }

  const inCheck = isKingInCheck(state.board, state.turn);
  if (inCheck && depth <= 0 && useQuiescence) {
    depth = 1; // Check extension
  }

  if (depth <= 0) {
    return useQuiescence
      ? quiescence(state, alpha, beta, ctx, 4)
      : evaluateBoard(state.board, state.turn, false);
  }

  const key = boardKey(state.board, state.turn, state.castling, state.enPassant);
  const ttEntry = ctx.tt.get(key);
  if (ttEntry && ttEntry.depth >= depth) {
    if (ttEntry.flag === 'exact') return ttEntry.score;
    if (ttEntry.flag === 'lower' && ttEntry.score >= beta) return ttEntry.score;
    if (ttEntry.flag === 'upper' && ttEntry.score <= alpha) return ttEntry.score;
  }

  const legal = getLegalMoves(state);
  if (legal.length === 0) {
    if (inCheck) return -900_000 + ply * 100; // Prefer faster mates
    return 0; // Stalemate
  }

  const killers = ctx.killers.get(ply);
  legal.sort(
    (a, b) =>
      scoreMoveOrder(b, state.board, ttEntry?.bestMove, killers) -
      scoreMoveOrder(a, state.board, ttEntry?.bestMove, killers)
  );

  let bestScore = -Infinity;
  let bestMoveSig: string | undefined;
  const origAlpha = alpha;

  for (let i = 0; i < legal.length; i++) {
    const move = legal[i];
    const nextBoard = executeMoveOnBoard(state.board, move, state.turn);
    const movingPiece = state.board[move.from];
    const nextCastling = { ...state.castling };
    if (movingPiece?.type === 'k') {
      if (state.turn === 'w') {
        nextCastling.wK = false;
        nextCastling.wQ = false;
      } else {
        nextCastling.bK = false;
        nextCastling.bQ = false;
      }
    }
    let nextEp: number | null = null;
    if (movingPiece?.type === 'p' && Math.abs(rowOf(move.to) - rowOf(move.from)) === 2) {
      nextEp = ((rowOf(move.from) + rowOf(move.to)) / 2) * 8 + colOf(move.from);
    }

    const nextState = {
      board: nextBoard,
      turn: oppositeColor(state.turn),
      castling: nextCastling,
      enPassant: nextEp,
    };

    // Late Move Reduction for quiet moves on deeper searches
    let score: number;
    if (depth >= 3 && i >= 4 && !inCheck && !move.captured && !move.promotion) {
      score = -negamax(nextState, depth - 2, ply + 1, -alpha - 1, -alpha, ctx, useQuiescence);
      if (!ctx.aborted && score > alpha) {
        score = -negamax(nextState, depth - 1, ply + 1, -beta, -alpha, ctx, useQuiescence);
      }
    } else {
      score = -negamax(nextState, depth - 1, ply + 1, -beta, -alpha, ctx, useQuiescence);
    }

    if (ctx.aborted) return 0;

    if (score > bestScore) {
      bestScore = score;
      bestMoveSig = moveSignature(move);
    }
    if (score > alpha) alpha = score;
    if (alpha >= beta) {
      if (!move.captured) {
        const list = ctx.killers.get(ply) ?? [];
        const sig = moveSignature(move);
        if (!list.includes(sig)) {
          ctx.killers.set(ply, [sig, ...list].slice(0, 2));
        }
      }
      break;
    }
  }

  const flag: 'exact' | 'lower' | 'upper' =
    bestScore <= origAlpha ? 'upper' : bestScore >= beta ? 'lower' : 'exact';
  if (ctx.tt.size < 40_000) {
    ctx.tt.set(key, { depth, score: bestScore, flag, bestMove: bestMoveSig });
  }

  return bestScore;
}

export interface BotDecision {
  move: Move;
  evalCp: number; // from bot's perspective
  predictedPlayerReplies: string[]; // SAN moves predicted for player's next turn
  depthReached: number;
  taunt?: BotTaunt;
}

export function chooseBotMove(
  state: ChessState,
  elo: BotElo,
  lastPredictedReplies: string[] = []
): BotDecision {
  const legal = getLegalMoves(state);
  if (legal.length === 0) {
    throw new Error('No legal moves available for bot');
  }

  // Opening book check for 1200 & 2000
  const historyKey = state.history.map((h) => moveSignature(h.move)).join(' ');
  const bookChoices = OPENING_BOOK[historyKey];
  if (bookChoices && (elo === 1200 || elo === 2000)) {
    const validBookMoves = legal.filter((m) => bookChoices.includes(moveSignature(m)));
    if (validBookMoves.length > 0 && (elo === 1200 || Math.random() < 0.75)) {
      const picked = validBookMoves[Math.floor(Math.random() * validBookMoves.length)];
      const after = applyMove(state, picked);
      const predicted = predictTopPlayerReplies(after, 2);
      return {
        move: picked,
        evalCp: 20,
        predictedPlayerReplies: predicted,
        depthReached: 1,
        taunt:
          elo === 2000
            ? createUltraTaunt(state, after, 20, predicted, lastPredictedReplies)
            : undefined,
      };
    }
  }

  // 150 Elo: Shallow chaotic beginner with intentional blunders
  if (elo === 150) {
    const scored = legal.map((move) => {
      const nextBoard = executeMoveOnBoard(state.board, move, state.turn);
      const base = -evaluateBoard(nextBoard, oppositeColor(state.turn), false);
      const noise = (Math.random() - 0.5) * 480;
      return { move, score: base + noise };
    });
    scored.sort((a, b) => b.score - a.score);
    const poolSize = Math.min(scored.length, Math.random() < 0.45 ? 5 : 2);
    const picked = scored[Math.floor(Math.random() * poolSize)];
    return {
      move: picked.move,
      evalCp: Math.round(picked.score),
      predictedPlayerReplies: [],
      depthReached: 1,
    };
  }

  // 600 Elo: Depth 2 with moderate tactical feel & occasional misses
  if (elo === 600) {
    const ctx: SearchContext = {
      deadline: Date.now() + 250,
      aborted: false,
      nodes: 0,
      tt: new Map(),
      killers: new Map(),
    };
    const scored = legal.map((move) => {
      const nextBoard = executeMoveOnBoard(state.board, move, state.turn);
      const s = -negamax(
        {
          board: nextBoard,
          turn: oppositeColor(state.turn),
          castling: state.castling,
          enPassant: null,
        },
        1,
        1,
        -1_000_000,
        1_000_000,
        ctx,
        false
      );
      return { move, score: s + (Math.random() - 0.5) * 85 };
    });
    scored.sort((a, b) => b.score - a.score);
    const pickIdx = Math.random() < 0.78 || scored.length === 1 ? 0 : 1;
    return {
      move: scored[pickIdx].move,
      evalCp: Math.round(scored[pickIdx].score),
      predictedPlayerReplies: [],
      depthReached: 2,
    };
  }

  // 1200 Elo & 2000 Ultra: Iterative Deepening with Quiescence & Transposition Table
  const timeBudgetMs = elo === 1200 ? 320 : 950;
  const maxDepth = elo === 1200 ? 4 : 6;
  const ctx: SearchContext = {
    deadline: Date.now() + timeBudgetMs,
    aborted: false,
    nodes: 0,
    tt: new Map(),
    killers: new Map(),
  };

  let bestMove = legal[0];
  let bestEval = 0;
  let depthReached = 1;

  for (let depth = 1; depth <= maxDepth; depth++) {
    ctx.aborted = false;
    let currentBestMove = bestMove;
    let currentBestScore = -Infinity;
    let alpha = -1_000_000;
    const beta = 1_000_000;

    // Order root moves with previous iteration's best move first
    const bestSig = moveSignature(bestMove);
    const ordered = [...legal].sort(
      (a, b) =>
        scoreMoveOrder(b, state.board, bestSig) - scoreMoveOrder(a, state.board, bestSig)
    );

    for (const move of ordered) {
      const nextBoard = executeMoveOnBoard(state.board, move, state.turn);
      const nextState = {
        board: nextBoard,
        turn: oppositeColor(state.turn),
        castling: state.castling,
        enPassant: null,
      };
      const score = -negamax(nextState, depth - 1, 1, -beta, -alpha, ctx, true);
      if (ctx.aborted) break;
      if (score > currentBestScore) {
        currentBestScore = score;
        currentBestMove = move;
      }
      if (score > alpha) alpha = score;
    }

    if (ctx.aborted) break;

    bestMove = currentBestMove;
    bestEval = currentBestScore;
    depthReached = depth;

    // Found forced checkmate, stop early
    if (bestEval > 800_000) break;
  }

  const afterState = applyMove(state, bestMove);
  const predictedPlayerReplies =
    elo === 2000 ? predictTopPlayerReplies(afterState, 2) : [];

  const taunt =
    elo === 2000
      ? createUltraTaunt(state, afterState, bestEval, predictedPlayerReplies, lastPredictedReplies)
      : undefined;

  return {
    move: bestMove,
    evalCp: Math.round(bestEval),
    predictedPlayerReplies,
    depthReached,
    taunt,
  };
}

function predictTopPlayerReplies(afterBotState: ChessState, count: number): string[] {
  if (afterBotState.status !== 'active') return [];
  const legal = getLegalMoves(afterBotState);
  if (legal.length === 0) return [];

  const ctx: SearchContext = {
    deadline: Date.now() + 180,
    aborted: false,
    nodes: 0,
    tt: new Map(),
    killers: new Map(),
  };

  const evaluated = legal.map((move) => {
    const nextBoard = executeMoveOnBoard(afterBotState.board, move, afterBotState.turn);
    const score = -negamax(
      {
        board: nextBoard,
        turn: oppositeColor(afterBotState.turn),
        castling: afterBotState.castling,
        enPassant: null,
      },
      1,
      1,
      -1_000_000,
      1_000_000,
      ctx,
      true
    );
    return { move, score };
  });

  evaluated.sort((a, b) => b.score - a.score);
  return evaluated.slice(0, count).map((e) => {
    const applied = applyMove(afterBotState, e.move);
    return applied.history[applied.history.length - 1].san;
  });
}

function createUltraTaunt(
  beforeBotState: ChessState,
  afterBotState: ChessState,
  evalCp: number,
  predictedReplies: string[],
  lastPredictedReplies: string[]
): BotTaunt {
  const lastPlayerRecord = beforeBotState.history[beforeBotState.history.length - 1];
  const botRecord = afterBotState.history[afterBotState.history.length - 1];
  const playerMatchedPrediction =
    lastPlayerRecord && lastPredictedReplies.includes(lastPlayerRecord.san);

  const nextHint = predictedReplies[0];
  let text = '';
  let mood: BotTaunt['mood'] = 'confident';

  if (afterBotState.status === 'checkmate') {
    text = 'Chiếu hết! Tôi đã tính trước biến này từ 5 nước trước rồi.';
    mood = 'mock';
  } else if (evalCp > 800_000) {
    text = 'Bạn không còn cửa thoát nữa đâu. Đếm ngược đến chiếu hết!';
    mood = 'mock';
  } else if (botRecord?.isCheck) {
    text = `Chiếu tướng (${botRecord.san})! Vua của bạn trông hơi chật chội đấy.`;
    mood = 'confident';
  } else if (playerMatchedPrediction && lastPlayerRecord) {
    mood = 'confident';
    const lines = [
      `Đúng như tôi dự đoán (${lastPlayerRecord.san}). Mọi nước đi của bạn đều nằm trong tầm kiểm soát.${nextHint ? ` Bước tới bạn định đi ${nextHint} à?` : ''}`,
      `Tôi biết ngay bạn sẽ đi ${lastPlayerRecord.san} mà!${nextHint ? ` Để xem bạn có dám đi ${nextHint} không.` : ''}`,
    ];
    text = lines[afterBotState.fullMoveNumber % lines.length];
  } else if (evalCp >= 350) {
    mood = 'mock';
    const lines = [
      'Thế trận này nghiêng hẳn về phía tôi rồi. Bạn còn chiêu gì nữa không?',
      'Cẩn thận quân của bạn kìa, một sai lầm nhỏ nữa là sập bẫy ngay.',
      'Chắc chắn với nước đi vừa rồi chứ? Bàn cờ đang mở toang cho tôi đấy.',
    ];
    text = lines[afterBotState.fullMoveNumber % lines.length];
  } else if (evalCp <= -200) {
    // Behind, so 2000 Ultra tries to bluff / intimidate!
    mood = 'bluff';
    const lines = [
      'Hừm... bạn tưởng mình đang thắng sao? Coi chừng sập bẫy phản công của tôi đấy!',
      'Nước vừa rồi thú vị đấy, nhưng liệu bạn có nhìn ra đòn ngầm phía sau không?',
      'Đừng vội mừng, phần hay nhất của ván cờ mới chỉ bắt đầu thôi.',
    ];
    text = lines[afterBotState.fullMoveNumber % lines.length];
  } else if (botRecord?.move.captured) {
    mood = 'trap';
    text = `Cảm ơn món quà (${botRecord.san}) nhé!${nextHint ? ` Giờ tôi đoán bạn sẽ phản ứng bằng ${nextHint}.` : ''}`;
  } else {
    mood = 'confident';
    const lines = [
      nextHint
        ? `Thú vị đấy. Nếu tôi đoán không nhầm, nước tiếp theo của bạn là ${nextHint}.`
        : 'Từng bước một, lưới vây đang khép lại.',
      'Hãy suy nghĩ thật kỹ trước khi chạm vào quân cờ tiếp theo.',
      'Tôi đã đọc xong 6 biến tiếp theo của bạn. Tới lượt bạn đấy!',
    ];
    text = lines[afterBotState.fullMoveNumber % lines.length];
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text,
    mood,
    predictedSan: nextHint,
    timestamp: Date.now(),
  };
}

export function respondToPlayerInteraction(
  action: 'challenge' | 'bluff' | 'ask-prediction' | 'tease',
  predictedSan?: string,
  evalAdvantageBot = 0
): BotTaunt {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  switch (action) {
    case 'challenge':
      return {
        id,
        mood: 'mock',
        text:
          evalAdvantageBot > 150
            ? 'Tự tin ghê! Vậy cứ đi nước mạnh nhất của bạn đi, tôi đợi.'
            : 'Khẩu khí lớn đấy. Đừng để bị chiếu bí trong 10 nước tới nhé!',
        timestamp: Date.now(),
      };
    case 'bluff':
      return {
        id,
        mood: 'bluff',
        text: 'Định đánh lừa tôi à? Tôi đã quét hết mọi đòn chiến thuật trên bàn cờ này rồi.',
        timestamp: Date.now(),
      };
    case 'ask-prediction':
      return {
        id,
        mood: 'confident',
        text: predictedSan
          ? `Muốn biết tôi nghĩ gì sao? Tôi đoán bạn đang cân nhắc nước ${predictedSan} — đúng không nào?`
          : 'Bạn đang do dự giữa phòng thủ và phản công. Đi đi, tôi đang quan sát!',
        predictedSan,
        timestamp: Date.now(),
      };
    case 'tease':
      return {
        id,
        mood: 'trap',
        text: 'Cứ cười đi khi còn có thể. Một giây lơ là là mất hậu như chơi đấy!',
        timestamp: Date.now(),
      };
  }
}
