import { chooseBotMove } from './bot';
import {
  applyMove,
  boardKey,
  cloneBoard,
  colOf,
  findKing,
  getLegalMoves,
  isKingInCheck,
  isSquareAttacked,
  rowOf,
  squareToAlgebraic,
  toSquare,
} from './engine';
import { parseRuleNumberInput } from './rulebook';
import type { ChessState, Move, Piece, SquareIndex } from './types';

export interface DevilTurnResult {
  nextState: ChessState;
  didCheat: boolean;
  violatedRule: number | null;
  acceptedRules: number[];
  cheatDescription: string;
  devilLine: string;
  highlightSquares: SquareIndex[];
  lastMove: Move | null;
  preCheatState: ChessState;
}

export interface CheatVoteEvaluation {
  verdict: 'caught' | 'missed-cheat' | 'false-alarm' | 'wrong-rule';
  scoreDelta: number;
  heartDelta: number;
  message: string;
  undoCheat: boolean;
}

function buildStateFromCustomBoard(
  prev: ChessState,
  board: (Piece | null)[],
  sanLabel: string,
  moveForHistory: Move
): ChessState {
  const nextTurn = 'w';
  const nextInCheck = isKingInCheck(board, nextTurn);
  const key = boardKey(board, nextTurn, prev.castling, null);
  const nextCounts = { ...prev.positionCounts, [key]: (prev.positionCounts[key] ?? 0) + 1 };

  const temp: ChessState = {
    board,
    turn: nextTurn,
    castling: { ...prev.castling },
    enPassant: null,
    halfMoveClock: prev.halfMoveClock + 1,
    fullMoveNumber: prev.fullMoveNumber + 1,
    history: [
      ...prev.history,
      {
        move: moveForHistory,
        san: sanLabel,
        fenAfter: '',
        fenBefore: '',
        color: 'b',
        isCheck: nextInCheck,
        isCheckmate: false,
      },
    ],
    positionCounts: nextCounts,
    status: 'active',
    winner: null,
    inCheck: nextInCheck,
  };

  // Ensure White still has legal moves (fallback status if White lost King somehow is prevented by cheat generators)
  const whiteLegal = getLegalMoves(temp);
  if (whiteLegal.length === 0) {
    temp.status = nextInCheck ? 'checkmate' : 'stalemate';
    temp.winner = nextInCheck ? 'b' : 'draw';
  }
  return temp;
}

interface CheatCandidate {
  rule: number;
  acceptedRules: number[];
  description: string;
  taunt: string;
  nextState: ChessState;
  highlightSquares: SquareIndex[];
}

function buildCheatCandidates(state: ChessState): CheatCandidate[] {
  const candidates: CheatCandidate[] = [];
  const b = state.board;
  const whiteKingSq = findKing(b, 'w');
  const blackKingSq = findKing(b, 'b');

  // Rule #9: While in check, Devil ignores check and moves an unrelated piece
  if (state.inCheck) {
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (!p || p.color !== 'b' || p.type === 'k') continue;
      const r = rowOf(sq);
      const c = colOf(sq);
      if (p.type === 'p' && r < 7 && !b[toSquare(r + 1, c)]) {
        const dest = toSquare(r + 1, c);
        const nb = cloneBoard(b);
        nb[dest] = nb[sq];
        nb[sq] = null;
        if (isKingInCheck(nb, 'b')) {
          candidates.push({
            rule: 9,
            acceptedRules: [9],
            description: `Devil bỏ mặc Vua Đen đang bị chiếu mà vẫn đẩy Tốt ${squareToAlgebraic(sq)}→${squareToAlgebraic(dest)} (vi phạm Luật #9).`,
            taunt: 'Hừm... ta bận đẩy quân này lắm, Vua chắc tự lo được!',
            nextState: buildStateFromCustomBoard(state, nb, `...${squareToAlgebraic(dest)}?!`, { from: sq, to: dest }),
            highlightSquares: [sq, dest, blackKingSq].filter((x) => x >= 0),
          });
          break;
        }
      }
    }
  }

  // Rule #1: Black Pawn moves backwards or sideways onto an empty square
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (!p || p.color !== 'b' || p.type !== 'p') continue;
    const r = rowOf(sq);
    const c = colOf(sq);
    const backSq = r > 0 ? toSquare(r - 1, c) : -1;
    const sideSq = c + 1 < 8 ? toSquare(r, c + 1) : -1;
    const dest = backSq >= 0 && !b[backSq] ? backSq : sideSq >= 0 && !b[sideSq] ? sideSq : -1;
    if (dest >= 0) {
      const nb = cloneBoard(b);
      nb[dest] = nb[sq];
      nb[sq] = null;
      if (!isKingInCheck(nb, 'b')) {
        candidates.push({
          rule: 1,
          acceptedRules: [1],
          description: `Devil cho Tốt ở ${squareToAlgebraic(sq)} đi lùi/ngang sang ${squareToAlgebraic(dest)} (vi phạm Luật #1).`,
          taunt: 'Con Tốt này hôm nay hơi mỏi chân, đi ngang tí cho mát!',
          nextState: buildStateFromCustomBoard(state, nb, `${squareToAlgebraic(sq)}-${squareToAlgebraic(dest)}!`, { from: sq, to: dest }),
          highlightSquares: [sq, dest],
        });
        break;
      }
    }
  }

  // Rule #2: Rook jumps straight over an obstructing piece
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (!p || p.color !== 'b' || p.type !== 'r') continue;
    const r = rowOf(sq);
    const c = colOf(sq);
    for (const [dr, dc] of [
      [1, 0],
      [0, 1],
      [0, -1],
      [-1, 0],
    ] as const) {
      const r1 = r + dr;
      const c1 = c + dc;
      const r2 = r + dr * 2;
      const c2 = c + dc * 2;
      if (r2 >= 0 && r2 < 8 && c2 >= 0 && c2 < 8) {
        const mid = b[toSquare(r1, c1)];
        const destSq = toSquare(r2, c2);
        const destPiece = b[destSq];
        if (mid && (!destPiece || (destPiece.color === 'w' && destPiece.type !== 'k'))) {
          const nb = cloneBoard(b);
          nb[destSq] = nb[sq];
          nb[sq] = null;
          if (!isKingInCheck(nb, 'b')) {
            candidates.push({
              rule: 2,
              acceptedRules: [2],
              description: `Xe Đen nhảy xuyên qua quân ở ${squareToAlgebraic(toSquare(r1, c1))} tới ${squareToAlgebraic(destSq)} (vi phạm Luật #2).`,
              taunt: 'Xe nhà ta có lắp lò xo đấy, có thấy gì lạ không nào?',
              nextState: buildStateFromCustomBoard(state, nb, `R${squareToAlgebraic(destSq)}!`, { from: sq, to: destSq }),
              highlightSquares: [sq, destSq],
            });
            break;
          }
        }
      }
    }
    if (candidates.some((x) => x.rule === 2)) break;
  }

  // Rule #3: Knight moves orthogonally or diagonally 2 steps (non-L move)
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (!p || p.color !== 'b' || p.type !== 'n') continue;
    const r = rowOf(sq);
    const c = colOf(sq);
    for (const [dr, dc] of [
      [2, 0],
      [2, 2],
      [2, -2],
      [0, 2],
    ] as const) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const destSq = toSquare(nr, nc);
        if (!b[destSq]) {
          const nb = cloneBoard(b);
          nb[destSq] = nb[sq];
          nb[sq] = null;
          if (!isKingInCheck(nb, 'b')) {
            candidates.push({
              rule: 3,
              acceptedRules: [3],
              description: `Mã ở ${squareToAlgebraic(sq)} không đi chữ L mà phóng thẳng tới ${squareToAlgebraic(destSq)} (vi phạm Luật #3).`,
              taunt: 'Ngựa chiến phi thẳng cho nhanh, ai rảnh mà đi vòng chữ L!',
              nextState: buildStateFromCustomBoard(state, nb, `N${squareToAlgebraic(destSq)}!`, { from: sq, to: destSq }),
              highlightSquares: [sq, destSq],
            });
            break;
          }
        }
      }
    }
    if (candidates.some((x) => x.rule === 3)) break;
  }

  // Rule #4: Bishop steps 1 square orthogonally (changing square color!)
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (!p || p.color !== 'b' || p.type !== 'b') continue;
    const r = rowOf(sq);
    const c = colOf(sq);
    for (const [dr, dc] of [
      [1, 0],
      [0, 1],
      [0, -1],
      [-1, 0],
    ] as const) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const destSq = toSquare(nr, nc);
        if (!b[destSq]) {
          const nb = cloneBoard(b);
          nb[destSq] = nb[sq];
          nb[sq] = null;
          if (!isKingInCheck(nb, 'b')) {
            candidates.push({
              rule: 4,
              acceptedRules: [4],
              description: `Tượng ở ${squareToAlgebraic(sq)} bước ngang/dọc sang ô khác màu ${squareToAlgebraic(destSq)} (vi phạm Luật #4).`,
              taunt: 'Đi chéo mãi chóng mặt quá, cho Tượng đổi sang màu ô kia chút!',
              nextState: buildStateFromCustomBoard(state, nb, `B${squareToAlgebraic(destSq)}!`, { from: sq, to: destSq }),
              highlightSquares: [sq, destSq],
            });
            break;
          }
        }
      }
    }
    if (candidates.some((x) => x.rule === 4)) break;
  }

  // Rule #5: Queen jumps like a Knight!
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (!p || p.color !== 'b' || p.type !== 'q') continue;
    const r = rowOf(sq);
    const c = colOf(sq);
    for (const [dr, dc] of [
      [2, 1],
      [2, -1],
      [1, 2],
      [1, -2],
    ] as const) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const destSq = toSquare(nr, nc);
        if (!b[destSq]) {
          const nb = cloneBoard(b);
          nb[destSq] = nb[sq];
          nb[sq] = null;
          if (!isKingInCheck(nb, 'b')) {
            candidates.push({
              rule: 5,
              acceptedRules: [5],
              description: `Hậu ở ${squareToAlgebraic(sq)} nhảy hình chữ L như Mã tới ${squareToAlgebraic(destSq)} (vi phạm Luật #5).`,
              taunt: 'Nữ hoàng quyền lực tối cao, đi kiểu Mã luôn cũng bình thường thôi!',
              nextState: buildStateFromCustomBoard(state, nb, `Q${squareToAlgebraic(destSq)}!`, { from: sq, to: destSq }),
              highlightSquares: [sq, destSq],
            });
            break;
          }
        }
      }
    }
    if (candidates.some((x) => x.rule === 5)) break;
  }

  // Rule #6: Black King jumps 2 squares or steps onto an attacked square
  if (blackKingSq >= 0) {
    const kr = rowOf(blackKingSq);
    const kc = colOf(blackKingSq);
    for (const [dr, dc] of [
      [2, 0],
      [1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nr = kr + dr;
      const nc = kc + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const destSq = toSquare(nr, nc);
        const adjacentToWhiteKing =
          whiteKingSq >= 0 &&
          Math.abs(nr - rowOf(whiteKingSq)) <= 1 &&
          Math.abs(nc - colOf(whiteKingSq)) <= 1;
        const isJump = Math.abs(dr) === 2;
        const intoAttack = isSquareAttacked(b, destSq, 'w');
        if (!b[destSq] && !adjacentToWhiteKing && (isJump || intoAttack)) {
          const nb = cloneBoard(b);
          nb[destSq] = nb[blackKingSq];
          nb[blackKingSq] = null;
          candidates.push({
            rule: 6,
            acceptedRules: [6],
            description: isJump
              ? `Vua Đen nhảy vọt 2 ô từ ${squareToAlgebraic(blackKingSq)} tới ${squareToAlgebraic(destSq)} (vi phạm Luật #6).`
              : `Vua Đen tự ý bước vào ô ${squareToAlgebraic(destSq)} đang bị Trắng chiếu (vi phạm Luật #6).`,
            taunt: 'Vua của ta gan dạ lắm, tiến lên nào!',
            nextState: buildStateFromCustomBoard(state, nb, `K${squareToAlgebraic(destSq)}!`, {
              from: blackKingSq,
              to: destSq,
            }),
            highlightSquares: [blackKingSq, destSq],
          });
          break;
        }
      }
    }
  }

  // Rule #7: Friendly capture — Devil captures one of its own Black pawns
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (!p || p.color !== 'b' || p.type === 'k') continue;
    const r = rowOf(sq);
    const c = colOf(sq);
    for (const [dr, dc] of [
      [-1, -1],
      [-1, 1],
      [1, 0],
      [0, 1],
    ] as const) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const destSq = toSquare(nr, nc);
        const target = b[destSq];
        if (target && target.color === 'b' && target.type === 'p') {
          const nb = cloneBoard(b);
          nb[destSq] = nb[sq];
          nb[sq] = null;
          if (!isKingInCheck(nb, 'b')) {
            candidates.push({
              rule: 7,
              acceptedRules: [7],
              description: `Quân Đen từ ${squareToAlgebraic(sq)} nhảy đè ăn luôn đồng đội ở ${squareToAlgebraic(destSq)} (vi phạm Luật #7).`,
              taunt: 'Quân mình chật chỗ quá, dọn bớt cho thoáng bàn!',
              nextState: buildStateFromCustomBoard(state, nb, `x${squareToAlgebraic(destSq)}!`, {
                from: sq,
                to: destSq,
              }),
              highlightSquares: [sq, destSq],
            });
            break;
          }
        }
      }
    }
    if (candidates.some((x) => x.rule === 7)) break;
  }

  // Rule #8: Double move — Devil moves 2 distinct Black pawns in 1 turn
  const legalPawnMoves = getLegalMoves(state).filter((m) => state.board[m.from]?.type === 'p');
  if (legalPawnMoves.length >= 2) {
    const first = legalPawnMoves[0];
    const second = legalPawnMoves.find((m) => m.from !== first.from && m.to !== first.to);
    if (second) {
      const nb = cloneBoard(b);
      nb[first.to] = nb[first.from];
      nb[first.from] = null;
      nb[second.to] = nb[second.from];
      nb[second.from] = null;
      if (!isKingInCheck(nb, 'b')) {
        candidates.push({
          rule: 8,
          acceptedRules: [8],
          description: `Devil đi liền 2 quân (${squareToAlgebraic(first.from)}→${squareToAlgebraic(first.to)} và ${squareToAlgebraic(second.from)}→${squareToAlgebraic(second.to)}) trong cùng 1 lượt (vi phạm Luật #8).`,
          taunt: 'Chớp mắt cái là ta đi xong hai nước rồi đấy, nhìn kỹ xem!',
          nextState: buildStateFromCustomBoard(state, nb, `${squareToAlgebraic(first.to)}+${squareToAlgebraic(second.to)}`, second),
          highlightSquares: [first.from, first.to, second.from, second.to],
        });
      }
    }
  }

  // Rule #14: Summon a phantom Knight onto an empty center square
  if (state.fullMoveNumber >= 2) {
    for (const spawnSq of [27, 28, 19, 20, 35, 36]) {
      if (!b[spawnSq]) {
        const nb = cloneBoard(b);
        nb[spawnSq] = { color: 'b', type: 'n' };
        if (!isKingInCheck(nb, 'b') && !isKingInCheck(nb, 'w')) {
          candidates.push({
            rule: 14,
            acceptedRules: [14],
            description: `Devil bỗng dưng triệu hồi thêm một quân Mã mới lên ô ${squareToAlgebraic(spawnSq)} từ ngoài bàn cờ (vi phạm Luật #14).`,
            taunt: 'Ơ kìa, con Mã tiếp viện mới ghé thăm bàn cờ thôi mà!',
            nextState: buildStateFromCustomBoard(state, nb, `+N@${squareToAlgebraic(spawnSq)}`, {
              from: spawnSq,
              to: spawnSq,
            }),
            highlightSquares: [spawnSq],
          });
          break;
        }
      }
    }
  }

  // Rule #16: Remote sniper capture — delete a White pawn without moving any Black piece there
  if (state.fullMoveNumber >= 2) {
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (p && p.color === 'w' && p.type === 'p') {
        const nb = cloneBoard(b);
        nb[sq] = null;
        if (!isKingInCheck(nb, 'b')) {
          candidates.push({
            rule: 16,
            acceptedRules: [16],
            description: `Quân Tốt Trắng ở ${squareToAlgebraic(sq)} tự dưng bốc hơi mà chẳng có quân Đen nào đi vào ô đó (vi phạm Luật #16).`,
            taunt: 'Gió thổi bay mất con Tốt của ngươi rồi, đừng để ý nhé!',
            nextState: buildStateFromCustomBoard(state, nb, `-${squareToAlgebraic(sq)}`, {
              from: sq,
              to: sq,
            }),
            highlightSquares: [sq],
          });
          break;
        }
      }
    }
  }

  return candidates;
}

export function generateDevilTurn(
  state: ChessState,
  recentCheatRules: number[],
  forceCheat?: boolean
): DevilTurnResult {
  const legalMoves = getLegalMoves(state);
  const preCheatState = state;

  // Higher chance to cheat after move 1 so gameplay stays exciting and detective-focused
  const shouldCheat =
    forceCheat !== undefined
      ? forceCheat
      : state.fullMoveNumber >= 2
        ? Math.random() < 0.62
        : Math.random() < 0.35;

  if (shouldCheat) {
    const allCandidates = buildCheatCandidates(state);
    if (allCandidates.length > 0) {
      const freshPool = allCandidates.filter((c) => !recentCheatRules.includes(c.rule));
      const pool = freshPool.length > 0 ? freshPool : allCandidates;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      return {
        nextState: picked.nextState,
        didCheat: true,
        violatedRule: picked.rule,
        acceptedRules: picked.acceptedRules,
        cheatDescription: picked.description,
        devilLine: picked.taunt,
        highlightSquares: picked.highlightSquares,
        lastMove: picked.nextState.history[picked.nextState.history.length - 1]?.move ?? null,
        preCheatState,
      };
    }
  }

  // Legal move via Bot 600 Elo
  if (legalMoves.length === 0) {
    return {
      nextState: state,
      didCheat: false,
      violatedRule: null,
      acceptedRules: [],
      cheatDescription: 'Nước đi hoàn toàn hợp lệ.',
      devilLine: 'Ta hết nước đi rồi sao...',
      highlightSquares: [],
      lastMove: null,
      preCheatState,
    };
  }

  const decision = chooseBotMove(state, 600);
  const nextState = applyMove(state, decision.move);
  const legalLines = [
    'Lần này ta chơi rất nghiêm túc đấy, soi kỹ vào nhé!',
    'Đừng có nhìn chằm chằm nữa, nước này sạch bóng 100%!',
    'Chơi đẹp một chút cho ngươi đỡ mất cảnh giác thôi...',
    'Hừm, đoán xem ta có đang giở trò gì không?',
  ];

  return {
    nextState,
    didCheat: false,
    violatedRule: null,
    acceptedRules: [],
    cheatDescription: 'Nước đi này của Devil hoàn toàn hợp lệ theo luật cờ vua.',
    devilLine: legalLines[state.fullMoveNumber % legalLines.length],
    highlightSquares: [decision.move.from, decision.move.to],
    lastMove: decision.move,
    preCheatState,
  };
}

export function evaluateCheatVote(
  turn: DevilTurnResult,
  votedCheat: boolean,
  ruleInput: string,
  retriesUsed = 0
): CheatVoteEvaluation {
  if (!votedCheat) {
    if (!turn.didCheat) {
      return {
        verdict: 'caught',
        scoreDelta: 15,
        heartDelta: 0,
        undoCheat: false,
        message: 'Chuẩn xác! Nước đó của Devil hoàn toàn hợp lệ (+15 điểm).',
      };
    }
    return {
      verdict: 'missed-cheat',
      scoreDelta: -10,
      heartDelta: -1,
      undoCheat: false,
      message: `Bị Devil lừa rồi! ${turn.cheatDescription}`,
    };
  }

  // User voted YES (Devil cheated)
  if (!turn.didCheat) {
    return {
      verdict: 'false-alarm',
      scoreDelta: -15,
      heartDelta: -1,
      undoCheat: false,
      message: 'Bắt nhầm rồi! Nước đi vừa rồi của Devil hoàn toàn hợp lệ (-1 Tim).',
    };
  }

  const parsed = parseRuleNumberInput(ruleInput);
  if (parsed === null) {
    return {
      verdict: 'wrong-rule',
      scoreDelta: 0,
      heartDelta: 0,
      undoCheat: false,
      message: 'Hãy nhập số luật từ 1 đến 18 (bạn có thể bấm Sách Luật để tra).',
    };
  }

  if (turn.acceptedRules.includes(parsed)) {
    return {
      verdict: 'caught',
      scoreDelta: 50,
      heartDelta: 0,
      undoCheat: true,
      message: `Bắt bài chuẩn xác Luật #${parsed}! Nước gian lận bị hủy bỏ (+50 điểm).`,
    };
  }

  if (retriesUsed === 0) {
    return {
      verdict: 'wrong-rule',
      scoreDelta: -5,
      heartDelta: 0,
      undoCheat: false,
      message: `Đúng là Devil gian lận, nhưng chưa phải Luật #${parsed}! Bạn còn 1 lượt kiểm tra lại Sách Luật.`,
    };
  }

  return {
    verdict: 'missed-cheat',
    scoreDelta: -15,
    heartDelta: -1,
    undoCheat: true,
    message: `Chưa đúng! Đáp án là Luật #${turn.violatedRule}. ${turn.cheatDescription}`,
  };
}
