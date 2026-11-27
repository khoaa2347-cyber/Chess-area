import { algebraicToSquare } from './engine';
import type { Move, PieceType } from './types';

export interface ChessPuzzle {
  id: string;
  title: string;
  theme: string;
  difficulty: 'Cơ bản' | 'Trung bình' | 'Nâng cao';
  fen: string;
  description: string;
  hint: string;
  /** Alternating player move, opponent forced reply, player move... */
  solution: { from: string; to: string; promotion?: Exclude<PieceType, 'p' | 'k'> }[];
}

export const CHESS_PUZZLES: ChessPuzzle[] = [
  {
    id: 'back-rank-1',
    title: 'Chiếu Hết Hàng Đáy',
    theme: 'Chiếu hết 1 nước',
    difficulty: 'Cơ bản',
    fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    description: 'Vua Đen bị giam sau bức tường Tốt. Tìm nước chiếu hết ngay lập tức.',
    hint: 'Đưa Xe lên hàng 8 để khóa chết hàng ngang cuối.',
    solution: [{ from: 'a1', to: 'a8' }],
  },
  {
    id: 'scholars-finish',
    title: 'Đòn Đánh Điểm Yếu f7',
    theme: 'Chiếu hết 1 nước',
    difficulty: 'Cơ bản',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    description: 'Tượng và Hậu đang cùng nhắm vào ô f7 yếu ớt của Đen.',
    hint: 'Hậu ăn vào ô f7 với sự yểm trợ của Tượng c4.',
    solution: [{ from: 'h5', to: 'f7' }],
  },
  {
    id: 'smothered-1',
    title: 'Mã Thắt Cổ Kinh Điển',
    theme: 'Chiếu hết 1 nước',
    difficulty: 'Cơ bản',
    fen: '6rk/6pp/7N/8/8/8/8/6K1 w - - 0 1',
    description: 'Vua Đen đang tự nhốt mình trong góc. Chỉ một bước nhảy Mã là kết thúc!',
    hint: 'Nhảy Mã tới ô f7.',
    solution: [{ from: 'h6', to: 'f7' }],
  },
  {
    id: 'arabian-1',
    title: 'Chiếu Hết Ả Rập',
    theme: 'Chiếu hết 1 nước',
    difficulty: 'Trung bình',
    fen: '7k/8/5N2/8/8/8/6R1/6K1 w - - 0 1',
    description: 'Sự phối hợp tuyệt đẹp giữa Mã và Xe ở góc bàn cờ.',
    hint: 'Mã f6 đã canh sẵn ô g8 và h7 — hãy đưa Xe lên chiếu sát Vua.',
    solution: [{ from: 'g2', to: 'g8' }],
  },
  {
    id: 'promo-mate-1',
    title: 'Phong Cấp Định Đoạt',
    theme: 'Phong cấp chiếu hết',
    difficulty: 'Trung bình',
    fen: '6k1/4Pppp/8/8/8/8/8/4R1K1 w - - 0 1',
    description: 'Quân Tốt thông chỉ cách hàng 8 đúng 1 bước chân.',
    hint: 'Đẩy Tốt e7 lên e8 và chọn phong Hậu!',
    solution: [{ from: 'e7', to: 'e8', promotion: 'q' }],
  },
  {
    id: 'queen-sac-2',
    title: 'Hy Sinh Hậu Phá Thành',
    theme: 'Chiếu hết 2 nước',
    difficulty: 'Trung bình',
    fen: '3q2k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1',
    description: 'Dẫn dụ quân phòng thủ rời vị trí để Xe tung đòn kết liễu hàng đáy.',
    hint: 'Tung Hậu lên e8 chiếu bắt buộc Hậu Đen phải ăn.',
    solution: [
      { from: 'e2', to: 'e8' },
      { from: 'd8', to: 'e8' },
      { from: 'e1', to: 'e8' },
    ],
  },
  {
    id: 'opera-mate-2',
    title: 'Tuyệt Tác Nhà Hát Opera',
    theme: 'Chiếu hết 2 nước',
    difficulty: 'Nâng cao',
    fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1',
    description: 'Thế cờ bất hủ của Paul Morphy: hy sinh Hậu mở cột d cho Xe và Tượng.',
    hint: 'Nước 1: Qb8+ buộc Mã phải ăn về, mở đường cho Xe d1.',
    solution: [
      { from: 'b3', to: 'b8' },
      { from: 'd7', to: 'b8' },
      { from: 'd1', to: 'd8' },
    ],
  },
  {
    id: 'philidor-2',
    title: 'Di Sản Philidor',
    theme: 'Chiếu hết 2 nước',
    difficulty: 'Nâng cao',
    fen: '5r1k/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1',
    description: 'Mã h6 bảo vệ ô g8. Hãy ép Xe Đen tự nhốt Vua của chính mình!',
    hint: 'Đưa Hậu lên g8 chiếu; Vua không thể ăn vì có Mã bảo vệ.',
    solution: [
      { from: 'b3', to: 'g8' },
      { from: 'f8', to: 'g8' },
      { from: 'h6', to: 'f7' },
    ],
  },
  {
    id: 'promo-rook-2',
    title: 'Vua – Hậu – Xe Hợp Lực',
    theme: 'Chiếu hết 2 nước',
    difficulty: 'Trung bình',
    fen: '6k1/4P3/5K2/8/8/8/8/3R4 w - - 0 1',
    description: 'Phong cấp Tốt để dồn Vua Đen vào h7 rồi kết thúc bằng Xe.',
    hint: 'Phong Hậu ở e8+, Vua Đen buộc chạy h7, sau đó Xe d1 sang h1#.',
    solution: [
      { from: 'e7', to: 'e8', promotion: 'q' },
      { from: 'g8', to: 'h7' },
      { from: 'd1', to: 'h1' },
    ],
  },
  {
    id: 'decoy-backrank-2',
    title: 'Đánh Lạc Hướng Hàng 8',
    theme: 'Chiếu hết 2 nước',
    difficulty: 'Nâng cao',
    fen: '6k1/5ppp/8/8/1b6/Q7/4R3/6K1 w - - 0 1',
    description: 'Tượng Đen ở b4 có thể lùi về che chắn hàng ngang số 8. Hãy tung đòn dứt điểm!',
    hint: 'Chiếu thẳng bằng Xe e2 lên e8+, ép Tượng phải lùi về f8 rồi tiêu diệt.',
    solution: [
      { from: 'e2', to: 'e8' },
      { from: 'b4', to: 'f8' },
      { from: 'e8', to: 'f8' },
    ],
  },
];

export function puzzleStepToMove(step: ChessPuzzle['solution'][number]): Move {
  const from = algebraicToSquare(step.from);
  const to = algebraicToSquare(step.to);
  if (from === null || to === null) {
    throw new Error(`Invalid puzzle coordinate: ${step.from} -> ${step.to}`);
  }
  return { from, to, promotion: step.promotion };
}
