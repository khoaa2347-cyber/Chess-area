import type { BoardThemeId, BotElo, MinigameId, SoundPackId, TimeControl } from './types';

export interface SoundPackInfo {
  id: SoundPackId;
  name: string;
  description: string;
}

export const SOUND_PACKS: Record<SoundPackId, SoundPackInfo> = {
  modern: {
    id: 'modern',
    name: 'Modern',
    description: 'Âm gỗ sắc nét, hiện đại kiểu Chess.com',
  },
  classic: {
    id: 'classic',
    name: 'Classic',
    description: 'Âm gỗ trầm ấm, cổ điển trên bàn cờ đại kiện tướng',
  },
  silent: {
    id: 'silent',
    name: 'Silent',
    description: 'Tắt toàn bộ hiệu ứng âm thanh',
  },
};

export interface BoardTheme {
  id: BoardThemeId;
  name: string;
  light: string;
  dark: string;
  lightCoord: string;
  darkCoord: string;
}

export const BOARD_THEMES: Record<BoardThemeId, BoardTheme> = {
  chesscom: {
    id: 'chesscom',
    name: 'Xanh Chuẩn',
    light: '#EEEED2',
    dark: '#769656',
    lightCoord: '#769656',
    darkCoord: '#EEEED2',
  },
  walnut: {
    id: 'walnut',
    name: 'Gỗ Óc Chó',
    light: '#F0D9B5',
    dark: '#B58863',
    lightCoord: '#B58863',
    darkCoord: '#F0D9B5',
  },
  tournament: {
    id: 'tournament',
    name: 'Xanh Đá',
    light: '#DEE3E6',
    dark: '#8CA2AD',
    lightCoord: '#627984',
    darkCoord: '#DEE3E6',
  },
};

export const TIME_CONTROLS: TimeControl[] = [
  { id: 'bullet-3', label: '3 phút', minutes: 3, increment: 0 },
  { id: 'blitz-5', label: '5 phút', minutes: 5, increment: 2 },
  { id: 'rapid-10', label: '10 phút', minutes: 10, increment: 0 },
  { id: 'unlimited', label: 'Không giới hạn', minutes: 0, increment: 0 },
];

export interface BotProfile {
  elo: BotElo;
  name: string;
  title: string;
  description: string;
  badgeText: string;
  accentHex: string;
  thinkingDelayMs: number;
  greeting: string;
}

export const BOT_PROFILES: Record<BotElo, BotProfile> = {
  150: {
    elo: 150,
    name: 'Bé Biết Tuốt',
    title: 'Tân Thủ 150 Elo',
    description: 'Đánh ngẫu hứng, hay bỏ sót quân. Phù hợp làm quen luật cờ.',
    badgeText: '150 ELO',
    accentHex: '#7FA650',
    thinkingDelayMs: 380,
    greeting: 'Chào bạn! Mình mới học đi quân hôm qua thôi, nhẹ tay nhé!',
  },
  600: {
    elo: 600,
    name: 'Minh Chiến',
    title: 'Tập Sự 600 Elo',
    description: 'Suy nghĩ sâu hơn, biết ăn quân hở và bắt đòn chiếu đơn giản.',
    badgeText: '600 ELO',
    accentHex: '#3B82F6',
    thinkingDelayMs: 420,
    greeting: 'Hôm nay tôi sẽ không để mất quân dễ dàng đâu. Vào trận nào!',
  },
  1200: {
    elo: 1200,
    name: 'Hắc Phong',
    title: 'Chiến Thuật Gia 1200 Elo',
    description: 'Tính toán kỹ 3–4 nước, xử lý khai cuộc chuẩn và phản đòn cực nhanh.',
    badgeText: '1200 ELO',
    accentHex: '#F59E0B',
    thinkingDelayMs: 180,
    greeting: 'Khai cuộc chuẩn chỉ, tốc độ chớp nhoáng. Thử sức nào!',
  },
  2000: {
    elo: 2000,
    name: 'Vô Ảnh Ultra',
    title: 'Đại Kiện Tướng 2000 Ultra',
    description: 'Siêu tính toán, đoán trước nước đi của bạn, biết gài bẫy & khiêu khích tâm lý.',
    badgeText: '2000 ULTRA',
    accentHex: '#EF4444',
    thinkingDelayMs: 120,
    greeting: 'Tôi đã tính trước 6 biến khai cuộc của bạn rồi. Dám đi e4 không?',
  },
};

export interface MinigameProfile {
  id: MinigameId;
  name: string;
  tagline: string;
  description: string;
  ctaLabel: string;
  accentHex: string;
}

export const MINIGAME_PROFILES: Record<MinigameId, MinigameProfile> = {
  puzzle: {
    id: 'puzzle',
    name: 'Puzzle Thế Cờ',
    tagline: '10 Thế Cờ Chiến Thuật',
    description: 'Giải đòn chiếu hết 1–2 nước, hy sinh Hậu và phong cấp định đoạt.',
    ctaLabel: 'Chơi Puzzle Thế Cờ',
    accentHex: '#81B64C',
  },
  'shotgun-king': {
    id: 'shotgun-king',
    name: 'Shotgun King',
    tagline: 'Vô Hạn · Boss mỗi 5 màn',
    description: 'Chinh phục màn vô hạn (Boss mỗi 5 màn), chọn cặp Thẻ Trắng/Đen Roguelike qua từng ải.',
    ctaLabel: 'Vào Shotgun King',
    accentHex: '#F59E0B',
  },
  joking: {
    id: 'joking',
    name: 'Joking vs Devil',
    tagline: 'Bắt Gian Lận Bot Devil',
    description: 'Soi từng nước đi của bot Devil, tra Sách Luật #1–#18 và bỏ phiếu vạch trần gian lận.',
    ctaLabel: 'Bắt Gian Lận Devil',
    accentHex: '#EF4444',
  },
  koth: {
    id: 'koth',
    name: 'Chiếm Đỉnh (KOTH)',
    tagline: 'Vua Lên Trung Tâm',
    description: 'Đưa Vua đặt chân vào 1 trong 4 ô đỉnh (d4, e4, d5, e5) hoặc chiếu hết để thắng ngay.',
    ctaLabel: 'Chơi Chiếm Đỉnh',
    accentHex: '#38BDF8',
  },
  'three-check': {
    id: 'three-check',
    name: 'Chiếu 3 Lần',
    tagline: '3-Check Siêu Tốc',
    description: 'Chiếu tướng đối phương đủ 3 lần (hoặc chiếu hết) là giành chiến thắng lập tức.',
    ctaLabel: 'Chơi Chiếu 3 Lần',
    accentHex: '#A78BFA',
  },
};

