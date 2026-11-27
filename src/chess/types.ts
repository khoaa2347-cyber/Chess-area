export type Color = 'w' | 'b';

export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface Piece {
  color: Color;
  type: PieceType;
}

export type SquareIndex = number; // 0..63 where 0 = a8, 7 = h8, 56 = a1, 63 = h1

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface Move {
  from: SquareIndex;
  to: SquareIndex;
  promotion?: Exclude<PieceType, 'p' | 'k'>;
  isCastleKing?: boolean;
  isCastleQueen?: boolean;
  isEnPassant?: boolean;
  captured?: PieceType;
}

export interface MoveRecord {
  move: Move;
  san: string;
  fenAfter: string;
  fenBefore: string;
  color: Color;
  isCheck: boolean;
  isCheckmate: boolean;
}

export type GameStatus =
  | 'active'
  | 'checkmate'
  | 'stalemate'
  | 'draw-repetition'
  | 'draw-fifty-move'
  | 'draw-insufficient'
  | 'draw-agreement'
  | 'resigned'
  | 'timeout';

export interface ChessState {
  board: (Piece | null)[];
  turn: Color;
  castling: CastlingRights;
  enPassant: SquareIndex | null;
  halfMoveClock: number;
  fullMoveNumber: number;
  history: MoveRecord[];
  positionCounts: Record<string, number>;
  status: GameStatus;
  winner: Color | 'draw' | null;
  inCheck: boolean;
}

export type BotElo = 150 | 600 | 1200 | 2000;

export type GameMode = 'multiplayer' | 'offline-2p' | 'offline-bot' | 'mini-game';

export type MinigameId = 'puzzle' | 'shotgun-king' | 'joking' | 'koth' | 'three-check';

export type ScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type ArrowColor = 'amber' | 'green' | 'red' | 'blue';

export interface ArrowAnnotation {
  from: SquareIndex;
  to: SquareIndex;
  color: ArrowColor;
}

export interface SquareAnnotation {
  square: SquareIndex;
  color: 'red' | 'yellow' | 'green' | 'blue';
}

export type BoardThemeId = 'chesscom' | 'walnut' | 'tournament';

export type SoundPackId = 'modern' | 'classic' | 'silent';

export type MoveQuality = 'brilliant' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

export interface AnalyzedMove {
  plyIndex: number;
  moveNumber: number;
  color: Color;
  san: string;
  bestSan: string;
  evalCpAfter: number; // from White's perspective
  cpLoss: number;
  quality: MoveQuality;
}

export interface SideAnalysisStats {
  accuracy: number;
  brilliant: number;
  good: number;
  inaccuracy: number;
  mistake: number;
  blunder: number;
}

export interface GameAnalysis {
  white: SideAnalysisStats;
  black: SideAnalysisStats;
  moves: AnalyzedMove[];
  keyMoment: AnalyzedMove | null;
  phaseReached: 'Khai cuộc' | 'Trung cuộc' | 'Tàn cuộc';
  styleSummary: string;
  recommendations: string[];
}

export interface TimeControl {
  id: string;
  label: string;
  minutes: number; // 0 = unlimited
  increment: number; // seconds
}

export interface BotTaunt {
  id: string;
  text: string;
  mood: 'confident' | 'bluff' | 'mock' | 'impressed' | 'nervous' | 'trap' | 'greeting';
  predictedSan?: string;
  timestamp: number;
}
