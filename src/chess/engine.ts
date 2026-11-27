import type {
  CastlingRights,
  ChessState,
  Color,
  GameStatus,
  Move,
  MoveRecord,
  Piece,
  PieceType,
  SquareIndex,
} from './types';

export const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export function rowOf(sq: SquareIndex): number {
  return Math.floor(sq / 8);
}

export function colOf(sq: SquareIndex): number {
  return sq % 8;
}

export function toSquare(row: number, col: number): SquareIndex {
  return row * 8 + col;
}

export function squareToAlgebraic(sq: SquareIndex): string {
  const f = FILES[colOf(sq)];
  const r = 8 - rowOf(sq);
  return `${f}${r}`;
}

export function algebraicToSquare(alg: string): SquareIndex | null {
  if (alg.length !== 2) return null;
  const col = FILES.indexOf(alg[0] as (typeof FILES)[number]);
  const rank = Number(alg[1]);
  if (col < 0 || Number.isNaN(rank) || rank < 1 || rank > 8) return null;
  return toSquare(8 - rank, col);
}

export function oppositeColor(c: Color): Color {
  return c === 'w' ? 'b' : 'w';
}

export function cloneBoard(board: (Piece | null)[]): (Piece | null)[] {
  return board.map((p) => (p ? { ...p } : null));
}

export function boardKey(
  board: (Piece | null)[],
  turn: Color,
  castling: CastlingRights,
  enPassant: SquareIndex | null
): string {
  let rows = '';
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = board[r * 8 + c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          rows += String(empty);
          empty = 0;
        }
        const ch = p.color === 'w' ? p.type.toUpperCase() : p.type;
        rows += ch;
      }
    }
    if (empty > 0) rows += String(empty);
    if (r < 7) rows += '/';
  }
  const cStr =
    (castling.wK ? 'K' : '') +
      (castling.wQ ? 'Q' : '') +
      (castling.bK ? 'k' : '') +
      (castling.bQ ? 'q' : '') || '-';
  const epStr = enPassant !== null ? squareToAlgebraic(enPassant) : '-';
  return `${rows} ${turn} ${cStr} ${epStr}`;
}

export function stateToFen(state: Pick<ChessState, 'board' | 'turn' | 'castling' | 'enPassant' | 'halfMoveClock' | 'fullMoveNumber'>): string {
  return `${boardKey(state.board, state.turn, state.castling, state.enPassant)} ${state.halfMoveClock} ${state.fullMoveNumber}`;
}

export function parseFen(fen: string): ChessState {
  const parts = fen.trim().split(/\s+/);
  const [placement, turnStr = 'w', castlingStr = '-', epStr = '-', halfStr = '0', fullStr = '1'] = parts;
  const board: (Piece | null)[] = Array(64).fill(null);

  const ranks = placement.split('/');
  for (let r = 0; r < 8 && r < ranks.length; r++) {
    let c = 0;
    for (const ch of ranks[r]) {
      if (ch >= '1' && ch <= '8') {
        c += Number(ch);
      } else {
        const lower = ch.toLowerCase() as PieceType;
        const color: Color = ch === ch.toUpperCase() ? 'w' : 'b';
        if (c < 8) {
          board[r * 8 + c] = { color, type: lower };
          c++;
        }
      }
    }
  }

  const turn: Color = turnStr === 'b' ? 'b' : 'w';
  const castling: CastlingRights = {
    wK: castlingStr.includes('K'),
    wQ: castlingStr.includes('Q'),
    bK: castlingStr.includes('k'),
    bQ: castlingStr.includes('q'),
  };
  const enPassant = epStr !== '-' ? algebraicToSquare(epStr) : null;
  const halfMoveClock = Number(halfStr) || 0;
  const fullMoveNumber = Number(fullStr) || 1;

  const key = boardKey(board, turn, castling, enPassant);
  const inCheck = isKingInCheck(board, turn);

  const baseState: ChessState = {
    board,
    turn,
    castling,
    enPassant,
    halfMoveClock,
    fullMoveNumber,
    history: [],
    positionCounts: { [key]: 1 },
    status: 'active',
    winner: null,
    inCheck,
  };

  const legal = getLegalMoves(baseState);
  if (legal.length === 0) {
    baseState.status = inCheck ? 'checkmate' : 'stalemate';
    baseState.winner = inCheck ? oppositeColor(turn) : 'draw';
  } else if (isInsufficientMaterial(board)) {
    baseState.status = 'draw-insufficient';
    baseState.winner = 'draw';
  }

  return baseState;
}

export function createInitialState(): ChessState {
  return parseFen(INITIAL_FEN);
}

export function findKing(board: (Piece | null)[], color: Color): SquareIndex {
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.color === color && p.type === 'k') return i;
  }
  return -1;
}

const KNIGHT_DELTAS = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
] as const;

const KING_DELTAS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
] as const;

const BISHOP_DIRS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
] as const;

const ROOK_DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

export function isSquareAttacked(
  board: (Piece | null)[],
  targetSq: SquareIndex,
  byColor: Color
): boolean {
  const tr = rowOf(targetSq);
  const tc = colOf(targetSq);

  // Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1; // square where attacking pawn sits
  const pr = tr + pawnDir;
  if (pr >= 0 && pr < 8) {
    for (const dc of [-1, 1]) {
      const pc = tc + dc;
      if (pc >= 0 && pc < 8) {
        const p = board[pr * 8 + pc];
        if (p && p.color === byColor && p.type === 'p') return true;
      }
    }
  }

  // Knight attacks
  for (const [dr, dc] of KNIGHT_DELTAS) {
    const nr = tr + dr;
    const nc = tc + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // King attacks
  for (const [dr, dc] of KING_DELTAS) {
    const kr = tr + dr;
    const kc = tc + dc;
    if (kr >= 0 && kr < 8 && kc >= 0 && kc < 8) {
      const p = board[kr * 8 + kc];
      if (p && p.color === byColor && p.type === 'k') return true;
    }
  }

  // Bishop / Queen diagonal rays
  for (const [dr, dc] of BISHOP_DIRS) {
    let r = tr + dr;
    let c = tc + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const p = board[r * 8 + c];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Rook / Queen orthogonal rays
  for (const [dr, dc] of ROOK_DIRS) {
    let r = tr + dr;
    let c = tc + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const p = board[r * 8 + c];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

export function isKingInCheck(board: (Piece | null)[], color: Color): boolean {
  const kSq = findKing(board, color);
  if (kSq < 0) return false;
  return isSquareAttacked(board, kSq, oppositeColor(color));
}

/**
 * Returns adjacent squares around the `color` King that the King CANNOT step onto
 * because they are attacked by the opponent (Chess.com red danger squares for the King).
 */
export function getKingIllegalAttackedSquares(
  board: (Piece | null)[],
  color: Color
): SquareIndex[] {
  const kSq = findKing(board, color);
  if (kSq < 0) return [];
  const kr = rowOf(kSq);
  const kc = colOf(kSq);
  const enemy = oppositeColor(color);
  const dangerSquares: SquareIndex[] = [];

  // Temporarily remove own king so sliding rays through the king square are checked accurately!
  const testBoard = board.slice();
  testBoard[kSq] = null;

  for (const [dr, dc] of KING_DELTAS) {
    const nr = kr + dr;
    const nc = kc + dc;
    if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
    const sq = toSquare(nr, nc);
    const occupant = board[sq];
    if (occupant && occupant.color === color) continue; // blocked by own piece, not an attacked-square error
    if (isSquareAttacked(testBoard, sq, enemy)) {
      dangerSquares.push(sq);
    }
  }

  return dangerSquares;
}

export function generatePseudoLegalMoves(
  state: Pick<ChessState, 'board' | 'turn' | 'castling' | 'enPassant'>,
  onlyFrom?: SquareIndex
): Move[] {
  const { board, turn, castling, enPassant } = state;
  const moves: Move[] = [];
  const start = onlyFrom !== undefined ? onlyFrom : 0;
  const end = onlyFrom !== undefined ? onlyFrom + 1 : 64;

  for (let sq = start; sq < end; sq++) {
    const p = board[sq];
    if (!p || p.color !== turn) continue;
    const r = rowOf(sq);
    const c = colOf(sq);

    if (p.type === 'p') {
      const dir = turn === 'w' ? -1 : 1;
      const startRow = turn === 'w' ? 6 : 1;
      const promoRow = turn === 'w' ? 0 : 7;

      const oneStepR = r + dir;
      if (oneStepR >= 0 && oneStepR < 8) {
        const oneSq = toSquare(oneStepR, c);
        if (!board[oneSq]) {
          if (oneStepR === promoRow) {
            for (const promo of ['q', 'r', 'b', 'n'] as const) {
              moves.push({ from: sq, to: oneSq, promotion: promo });
            }
          } else {
            moves.push({ from: sq, to: oneSq });
            if (r === startRow) {
              const twoSq = toSquare(r + dir * 2, c);
              if (!board[twoSq]) {
                moves.push({ from: sq, to: twoSq });
              }
            }
          }
        }
      }

      for (const dc of [-1, 1]) {
        const nc = c + dc;
        const nr = r + dir;
        if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
        const capSq = toSquare(nr, nc);
        const target = board[capSq];
        if (target && target.color !== turn) {
          if (nr === promoRow) {
            for (const promo of ['q', 'r', 'b', 'n'] as const) {
              moves.push({ from: sq, to: capSq, promotion: promo, captured: target.type });
            }
          } else {
            moves.push({ from: sq, to: capSq, captured: target.type });
          }
        } else if (enPassant === capSq) {
          moves.push({ from: sq, to: capSq, isEnPassant: true, captured: 'p' });
        }
      }
    } else if (p.type === 'n') {
      for (const [dr, dc] of KNIGHT_DELTAS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
        const to = toSquare(nr, nc);
        const target = board[to];
        if (!target || target.color !== turn) {
          moves.push({ from: sq, to, captured: target?.type });
        }
      }
    } else if (p.type === 'b' || p.type === 'r' || p.type === 'q') {
      const dirs =
        p.type === 'b'
          ? BISHOP_DIRS
          : p.type === 'r'
            ? ROOK_DIRS
            : [...BISHOP_DIRS, ...ROOK_DIRS];
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const to = toSquare(nr, nc);
          const target = board[to];
          if (!target) {
            moves.push({ from: sq, to });
          } else {
            if (target.color !== turn) {
              moves.push({ from: sq, to, captured: target.type });
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (p.type === 'k') {
      for (const [dr, dc] of KING_DELTAS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
        const to = toSquare(nr, nc);
        const target = board[to];
        if (!target || target.color !== turn) {
          moves.push({ from: sq, to, captured: target?.type });
        }
      }

      // Castling
      const homeRow = turn === 'w' ? 7 : 0;
      const kingHome = toSquare(homeRow, 4);
      if (sq === kingHome) {
        const enemy = oppositeColor(turn);
        const canK = turn === 'w' ? castling.wK : castling.bK;
        const canQ = turn === 'w' ? castling.wQ : castling.bQ;

        if (canK) {
          const fSq = toSquare(homeRow, 5);
          const gSq = toSquare(homeRow, 6);
          const rookSq = toSquare(homeRow, 7);
          const rook = board[rookSq];
          if (
            rook?.color === turn &&
            rook?.type === 'r' &&
            !board[fSq] &&
            !board[gSq] &&
            !isSquareAttacked(board, kingHome, enemy) &&
            !isSquareAttacked(board, fSq, enemy) &&
            !isSquareAttacked(board, gSq, enemy)
          ) {
            moves.push({ from: sq, to: gSq, isCastleKing: true });
          }
        }

        if (canQ) {
          const dSq = toSquare(homeRow, 3);
          const cSq = toSquare(homeRow, 2);
          const bSq = toSquare(homeRow, 1);
          const rookSq = toSquare(homeRow, 0);
          const rook = board[rookSq];
          if (
            rook?.color === turn &&
            rook?.type === 'r' &&
            !board[dSq] &&
            !board[cSq] &&
            !board[bSq] &&
            !isSquareAttacked(board, kingHome, enemy) &&
            !isSquareAttacked(board, dSq, enemy) &&
            !isSquareAttacked(board, cSq, enemy)
          ) {
            moves.push({ from: sq, to: cSq, isCastleQueen: true });
          }
        }
      }
    }
  }

  return moves;
}

export function executeMoveOnBoard(
  board: (Piece | null)[],
  move: Move,
  turn: Color
): (Piece | null)[] {
  const next = board.slice();
  const moving = next[move.from];
  if (!moving) return next;

  next[move.from] = null;

  if (move.isEnPassant) {
    const capRow = rowOf(move.from);
    const capCol = colOf(move.to);
    next[toSquare(capRow, capCol)] = null;
  }

  if (move.isCastleKing) {
    const row = rowOf(move.from);
    next[toSquare(row, 5)] = next[toSquare(row, 7)];
    next[toSquare(row, 7)] = null;
  } else if (move.isCastleQueen) {
    const row = rowOf(move.from);
    next[toSquare(row, 3)] = next[toSquare(row, 0)];
    next[toSquare(row, 0)] = null;
  }

  next[move.to] = move.promotion
    ? { color: turn, type: move.promotion }
    : { ...moving };

  return next;
}

export function getLegalMoves(
  state: Pick<ChessState, 'board' | 'turn' | 'castling' | 'enPassant'>,
  onlyFrom?: SquareIndex
): Move[] {
  const pseudo = generatePseudoLegalMoves(state, onlyFrom);
  return pseudo.filter((move) => {
    const nextBoard = executeMoveOnBoard(state.board, move, state.turn);
    return !isKingInCheck(nextBoard, state.turn);
  });
}

export function isInsufficientMaterial(board: (Piece | null)[]): boolean {
  const pieces: { color: Color; type: PieceType; sq: SquareIndex }[] = [];
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.type !== 'k') {
      pieces.push({ color: p.color, type: p.type, sq: i });
    }
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0].type === 'n' || pieces[0].type === 'b')) return true;
  if (
    pieces.length === 2 &&
    pieces[0].type === 'b' &&
    pieces[1].type === 'b' &&
    pieces[0].color !== pieces[1].color
  ) {
    const sameSquareColor =
      (rowOf(pieces[0].sq) + colOf(pieces[0].sq)) % 2 ===
      (rowOf(pieces[1].sq) + colOf(pieces[1].sq)) % 2;
    if (sameSquareColor) return true;
  }
  return false;
}

export function moveToSan(
  state: Pick<ChessState, 'board' | 'turn' | 'castling' | 'enPassant'>,
  move: Move,
  isCheck: boolean,
  isCheckmate: boolean
): string {
  if (move.isCastleKing) return isCheckmate ? 'O-O#' : isCheck ? 'O-O+' : 'O-O';
  if (move.isCastleQueen) return isCheckmate ? 'O-O-O#' : isCheck ? 'O-O-O+' : 'O-O-O';

  const piece = state.board[move.from];
  if (!piece) return squareToAlgebraic(move.to);

  const isCapture = Boolean(move.captured || move.isEnPassant);
  const dest = squareToAlgebraic(move.to);
  let san = '';

  if (piece.type === 'p') {
    if (isCapture) {
      san += FILES[colOf(move.from)] + 'x';
    }
    san += dest;
    if (move.promotion) {
      san += '=' + move.promotion.toUpperCase();
    }
  } else {
    san += piece.type.toUpperCase();
    // Disambiguation among legal moves of same piece type & color to same dest
    const legal = getLegalMoves(state).filter(
      (m) =>
        m.to === move.to &&
        m.from !== move.from &&
        state.board[m.from]?.type === piece.type &&
        state.board[m.from]?.color === piece.color
    );
    if (legal.length > 0) {
      const sameFile = legal.some((m) => colOf(m.from) === colOf(move.from));
      const sameRank = legal.some((m) => rowOf(m.from) === rowOf(move.from));
      if (!sameFile) {
        san += FILES[colOf(move.from)];
      } else if (!sameRank) {
        san += String(8 - rowOf(move.from));
      } else {
        san += squareToAlgebraic(move.from);
      }
    }
    if (isCapture) san += 'x';
    san += dest;
  }

  if (isCheckmate) san += '#';
  else if (isCheck) san += '+';
  return san;
}

export function applyMove(state: ChessState, move: Move): ChessState {
  const legalMoves = getLegalMoves(state, move.from);
  const matched = legalMoves.find(
    (m) =>
      m.from === move.from &&
      m.to === move.to &&
      (m.promotion ?? undefined) === (move.promotion ?? undefined)
  );
  if (!matched) {
    throw new Error(`Illegal move: ${squareToAlgebraic(move.from)} -> ${squareToAlgebraic(move.to)}`);
  }

  const movingPiece = state.board[matched.from]!;
  const nextBoard = executeMoveOnBoard(state.board, matched, state.turn);
  const nextTurn = oppositeColor(state.turn);

  // Castling rights update
  const nextCastling: CastlingRights = { ...state.castling };
  if (movingPiece.type === 'k') {
    if (state.turn === 'w') {
      nextCastling.wK = false;
      nextCastling.wQ = false;
    } else {
      nextCastling.bK = false;
      nextCastling.bQ = false;
    }
  }
  if (movingPiece.type === 'r') {
    if (matched.from === 63) nextCastling.wK = false;
    if (matched.from === 56) nextCastling.wQ = false;
    if (matched.from === 7) nextCastling.bK = false;
    if (matched.from === 0) nextCastling.bQ = false;
  }
  // If a rook is captured on its home square
  if (matched.to === 63) nextCastling.wK = false;
  if (matched.to === 56) nextCastling.wQ = false;
  if (matched.to === 7) nextCastling.bK = false;
  if (matched.to === 0) nextCastling.bQ = false;

  // En passant square
  let nextEnPassant: SquareIndex | null = null;
  if (movingPiece.type === 'p' && Math.abs(rowOf(matched.to) - rowOf(matched.from)) === 2) {
    nextEnPassant = toSquare((rowOf(matched.from) + rowOf(matched.to)) / 2, colOf(matched.from));
  }

  const halfMoveClock =
    movingPiece.type === 'p' || matched.captured ? 0 : state.halfMoveClock + 1;
  const fullMoveNumber =
    state.turn === 'b' ? state.fullMoveNumber + 1 : state.fullMoveNumber;

  const nextInCheck = isKingInCheck(nextBoard, nextTurn);
  const nextProbe = {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassant: nextEnPassant,
  };
  const nextLegalCount = getLegalMoves(nextProbe).length;
  const isCheckmate = nextLegalCount === 0 && nextInCheck;
  const isStalemate = nextLegalCount === 0 && !nextInCheck;

  const key = boardKey(nextBoard, nextTurn, nextCastling, nextEnPassant);
  const nextCounts = { ...state.positionCounts };
  nextCounts[key] = (nextCounts[key] || 0) + 1;

  let status: GameStatus = 'active';
  let winner: Color | 'draw' | null = null;

  if (isCheckmate) {
    status = 'checkmate';
    winner = state.turn;
  } else if (isStalemate) {
    status = 'stalemate';
    winner = 'draw';
  } else if (nextCounts[key] >= 3) {
    status = 'draw-repetition';
    winner = 'draw';
  } else if (halfMoveClock >= 100) {
    status = 'draw-fifty-move';
    winner = 'draw';
  } else if (isInsufficientMaterial(nextBoard)) {
    status = 'draw-insufficient';
    winner = 'draw';
  }

  const fenBefore = stateToFen(state);
  const fenAfter = stateToFen({
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassant: nextEnPassant,
    halfMoveClock,
    fullMoveNumber,
  });

  const san = moveToSan(state, matched, nextInCheck, isCheckmate);

  const record: MoveRecord = {
    move: matched,
    san,
    fenAfter,
    fenBefore,
    color: state.turn,
    isCheck: nextInCheck,
    isCheckmate,
  };

  return {
    board: nextBoard,
    turn: nextTurn,
    castling: nextCastling,
    enPassant: nextEnPassant,
    halfMoveClock,
    fullMoveNumber,
    history: [...state.history, record],
    positionCounts: nextCounts,
    status,
    winner,
    inCheck: nextInCheck,
  };
}

const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export function getCapturedAndMaterial(board: (Piece | null)[]) {
  const startCounts: Record<Color, Record<Exclude<PieceType, 'k'>, number>> = {
    w: { q: 1, r: 2, b: 2, n: 2, p: 8 },
    b: { q: 1, r: 2, b: 2, n: 2, p: 8 },
  };
  const currentCounts: Record<Color, Record<Exclude<PieceType, 'k'>, number>> = {
    w: { q: 0, r: 0, b: 0, n: 0, p: 0 },
    b: { q: 0, r: 0, b: 0, n: 0, p: 0 },
  };

  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (const p of board) {
    if (!p || p.type === 'k') continue;
    currentCounts[p.color][p.type]++;
    if (p.color === 'w') whiteMaterial += PIECE_VALUES[p.type];
    else blackMaterial += PIECE_VALUES[p.type];
  }

  const capturedByWhite: Exclude<PieceType, 'k'>[] = [];
  const capturedByBlack: Exclude<PieceType, 'k'>[] = [];

  for (const t of ['q', 'r', 'b', 'n', 'p'] as const) {
    const missingBlack = Math.max(0, startCounts.b[t] - currentCounts.b[t]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(t);
    const missingWhite = Math.max(0, startCounts.w[t] - currentCounts.w[t]);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(t);
  }

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: whiteMaterial - blackMaterial,
  };
}
