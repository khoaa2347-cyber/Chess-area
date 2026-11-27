import { colOf, rowOf, toSquare } from './engine';
import type { Color, PieceType, SquareIndex } from './types';

export interface ShotgunEnemy {
  id: string;
  type: PieceType;
  sq: SquareIndex;
  hp: number;
  maxHp: number;
  tempo: number;
  cooldown: number;
  isBoss?: boolean;
  burning?: boolean;
  stunned?: boolean;
  authorityImmuneUntilTurn?: number;
}

export type WhiteCardId =
  | 'sniper-barrel'
  | 'sawed-off'
  | 'heavy-lead'
  | 'armor-piercing'
  | 'drum-magazine'
  | 'explosive-shells'
  | 'incendiary-shells'
  | 'rapid-reload'
  | 'tactical-recoil'
  | 'knight-spirit'
  | 'spatial-jump'
  | 'run-and-gun'
  | 'royal-shield'
  | 'shell-scavenger'
  | 'royal-authority';

export type BlackCardId =
  | 'general-mobilization'
  | 'cavalry-squad'
  | 'dark-church'
  | 'mobile-fortress'
  | 'royal-bodyguards'
  | 'queen-reborn'
  | 'iron-armor'
  | 'immortal-king'
  | 'magic-shield'
  | 'martyr-zealot'
  | 'thorns-armor'
  | 'kamikaze-pawns'
  | 'gale-pawns'
  | 'rapid-promotion'
  | 'aggressive-black-king';

export type ShotgunCardIconId =
  | 'crosshair'
  | 'flame'
  | 'layers'
  | 'zap'
  | 'wind'
  | 'move-up'
  | 'refresh'
  | 'crown'
  | 'users'
  | 'shield'
  | 'swords'
  | 'castle'
  | 'heart'
  | 'fast-forward'
  | 'skull'
  | 'shield-alert'
  | 'bomb'
  | 'scissors'
  | 'hammer'
  | 'orbit'
  | 'recycle'
  | 'landmark'
  | 'gem'
  | 'shield-check'
  | 'chevrons-up'
  | 'undo'
  | 'sparkles';

export interface ShotgunCardMeta<T extends string> {
  id: T;
  side: 'w' | 'b';
  title: string;
  effect: string;
  icon: ShotgunCardIconId;
  repeatable?: boolean;
}

export interface ShotgunDraftPair {
  id: string;
  white: ShotgunCardMeta<WhiteCardId>;
  black: ShotgunCardMeta<BlackCardId>;
}

export interface AimPoint {
  x: number;
  y: number;
}

export interface PelletRay {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  hitEnemyId?: string;
}

export interface ShotgunHitInfo {
  id: string;
  sq: SquareIndex;
  dmg: number;
  killed: boolean;
}

export interface ShotgunConePreview {
  baseAngle: number;
  pelletLines: PelletRay[];
  hitCounts: Record<string, number>;
  blastSquares: SquareIndex[];
  sectorPath: string;
  arcPath: string;
  arcLeftEnd: AimPoint;
  arcRightEnd: AimPoint;
  arcCenterEnd: AimPoint;
}

export const WHITE_CARDS: Record<WhiteCardId, ShotgunCardMeta<WhiteCardId>> = {
  // [Nhóm Vũ Khí & Đạn Dược]
  'sniper-barrel': {
    id: 'sniper-barrel',
    side: 'w',
    title: 'Nòng Súng Bắn Tỉa',
    effect: '+3 tầm bắn tối đa, thu hẹp góc tỏa xuống còn 15° (bắn cực xa và chụm).',
    icon: 'crosshair',
    repeatable: false,
  },
  'sawed-off': {
    id: 'sawed-off',
    side: 'w',
    title: 'Họng Súng Cưa Nòng',
    effect: '+4 viên đạn con mỗi phát bắn, tăng góc tỏa lên 70°, giảm 1 tầm bắn.',
    icon: 'scissors',
    repeatable: false,
  },
  'heavy-lead': {
    id: 'heavy-lead',
    side: 'w',
    title: 'Đạn Chì Nặng',
    effect: '+1 sát thương cho mỗi viên đạn con, giảm sức chứa băng đạn tối đa đi 1 (tối thiểu 1).',
    icon: 'hammer',
    repeatable: false,
  },
  'armor-piercing': {
    id: 'armor-piercing',
    side: 'w',
    title: 'Đạn Xuyên Giáp',
    effect: 'Đạn xuyên qua mục tiêu đầu tiên, gây 50% sát thương cho mục tiêu đứng ngay phía sau.',
    icon: 'zap',
    repeatable: false,
  },
  'drum-magazine': {
    id: 'drum-magazine',
    side: 'w',
    title: 'Băng Đạn Trống',
    effect: '+3 sức chứa băng đạn tối đa và +4 đạn dự trữ.',
    icon: 'layers',
    repeatable: false,
  },
  'explosive-shells': {
    id: 'explosive-shells',
    side: 'w',
    title: 'Đạn Nổ Lan',
    effect: 'Khi tiêu diệt một quân Đen, gây 1 sát thương lan ra 8 ô xung quanh quân đó.',
    icon: 'bomb',
    repeatable: false,
  },
  'incendiary-shells': {
    id: 'incendiary-shells',
    side: 'w',
    title: 'Đạn Lửa',
    effect: 'Mục tiêu trúng đạn bị thiêu đốt, tự động mất thêm 1 HP vào đầu lượt tiếp theo của Đen.',
    icon: 'flame',
    repeatable: false,
  },

  // [Nhóm Di Chuyển & Nạp Đạn]
  'rapid-reload': {
    id: 'rapid-reload',
    side: 'w',
    title: 'Nạp Đạn Thần Tốc',
    effect: 'Mỗi bước di chuyển nạp 2 viên đạn thay vì 1.',
    icon: 'refresh',
    repeatable: false,
  },
  'tactical-recoil': {
    id: 'tactical-recoil',
    side: 'w',
    title: 'Giật Lùi Chiến Thuật',
    effect: 'Khi bắn súng, Vua Trắng tự động bị đẩy lùi 1 ô về phía sau (nếu ô đó trống và an toàn).',
    icon: 'undo',
    repeatable: false,
  },
  'knight-spirit': {
    id: 'knight-spirit',
    side: 'w',
    title: 'Linh Hồn Kỵ Sĩ',
    effect: 'Vua Trắng có thêm khả năng nhảy hình chữ L như quân Mã (hồi chiêu 3 lượt).',
    icon: 'crown',
    repeatable: false,
  },
  'spatial-jump': {
    id: 'spatial-jump',
    side: 'w',
    title: 'Bước Nhảy Không Gian',
    effect: 'Mỗi màn 1 lần, Vua Trắng có thể dịch chuyển tức thời đến bất kỳ ô trống nào không bị chiếu.',
    icon: 'orbit',
    repeatable: false,
  },
  'run-and-gun': {
    id: 'run-and-gun',
    side: 'w',
    title: 'Bắn Xong Chạy',
    effect: 'Sau khi bắn hạ một quân Đen, Vua Trắng được thưởng thêm 1 lượt di chuyển ngay lập tức.',
    icon: 'wind',
    repeatable: false,
  },

  // [Nhóm Phép Thuật & Chiến Thuật]
  'royal-shield': {
    id: 'royal-shield',
    side: 'w',
    title: 'Khiên Hoàng Gia',
    effect: 'Nhận 1 lớp giáp ảo mỗi màn, chặn đứng 1 lần bị chiếu/ăn quân và đẩy lùi kẻ tấn công.',
    icon: 'shield-check',
    repeatable: false,
  },
  'shell-scavenger': {
    id: 'shell-scavenger',
    side: 'w',
    title: 'Thu Hồi Vỏ Đạn',
    effect: 'Khi tiêu diệt một quân Đen, tự động hồi lại 2 viên đạn vào kho dự trữ.',
    icon: 'recycle',
    repeatable: false,
  },
  'royal-authority': {
    id: 'royal-authority',
    side: 'w',
    title: 'Uy Quyền Đế Vương',
    effect: 'Quân Đen đứng sát (cách 1 ô) Vua Trắng bị choáng, bỏ qua 1 lượt di chuyển/tấn công.',
    icon: 'sparkles',
    repeatable: false,
  },
};

export const BLACK_CARDS: Record<BlackCardId, ShotgunCardMeta<BlackCardId>> = {
  // [Nhóm Tăng Quân Số]
  'general-mobilization': {
    id: 'general-mobilization',
    side: 'b',
    title: 'Tổng Động Viên',
    effect: 'Thêm 3 quân Tốt Đen xuất hiện ở hàng đầu mỗi màn.',
    icon: 'users',
    repeatable: true,
  },
  'cavalry-squad': {
    id: 'cavalry-squad',
    side: 'b',
    title: 'Đội Kỵ Binh',
    effect: 'Thêm 1 quân Mã Đen vào đội hình địch.',
    icon: 'swords',
    repeatable: true,
  },
  'dark-church': {
    id: 'dark-church',
    side: 'b',
    title: 'Giáo Hội Hắc Ám',
    effect: 'Thêm 1 quân Tượng Đen vào đội hình địch.',
    icon: 'landmark',
    repeatable: true,
  },
  'mobile-fortress': {
    id: 'mobile-fortress',
    side: 'b',
    title: 'Pháo Đài Di Động',
    effect: 'Thêm 1 quân Xe Đen vào đội hình địch.',
    icon: 'castle',
    repeatable: true,
  },
  'royal-bodyguards': {
    id: 'royal-bodyguards',
    side: 'b',
    title: 'Cận Vệ Hoàng Gia',
    effect: 'Vua Đen luôn bắt đầu màn chơi với 2 quân Tốt đứng sát hai bên bảo vệ.',
    icon: 'shield-alert',
    repeatable: false,
  },
  'queen-reborn': {
    id: 'queen-reborn',
    side: 'b',
    title: 'Nữ Hoàng Tái Thế',
    effect: 'Nếu màn chơi chưa có Hậu, thêm 1 Hậu Đen (nếu đã có, thêm 1 Xe và 1 Mã).',
    icon: 'gem',
    repeatable: true,
  },

  // [Nhóm Tăng Chỉ Số & Phòng Thủ]
  'iron-armor': {
    id: 'iron-armor',
    side: 'b',
    title: 'Giáp Sắt Toàn Quân',
    effect: 'Toàn bộ quân Đen (trừ Vua) nhận thêm +1 HP tối đa.',
    icon: 'shield',
    repeatable: false,
  },
  'immortal-king': {
    id: 'immortal-king',
    side: 'b',
    title: 'Vua Bất Tử',
    effect: 'Vua Đen nhận thêm +5 HP tối đa.',
    icon: 'heart',
    repeatable: false,
  },
  'magic-shield': {
    id: 'magic-shield',
    side: 'b',
    title: 'Khiên Phép',
    effect: 'Quân Xe và Hậu Đen miễn nhiễm với 1 viên đạn đầu tiên trúng phải trong mỗi lượt.',
    icon: 'shield-check',
    repeatable: false,
  },
  'martyr-zealot': {
    id: 'martyr-zealot',
    side: 'b',
    title: 'Tử Sĩ',
    effect: 'Mỗi khi một quân Đen bị tiêu diệt, Vua Đen được hồi lại 1 HP.',
    icon: 'skull',
    repeatable: false,
  },
  'thorns-armor': {
    id: 'thorns-armor',
    side: 'b',
    title: 'Lớp Giáp Gai',
    effect: 'Khi Vua Trắng bắn trúng quân Đen ở khoảng cách gần (1 ô), mất 1 viên đạn trong kho dự trữ.',
    icon: 'shield-alert',
    repeatable: false,
  },

  // [Nhóm Đột Biến Luật Cờ]
  'kamikaze-pawns': {
    id: 'kamikaze-pawns',
    side: 'b',
    title: 'Tốt Cảm Tử',
    effect: 'Khi Tốt Đen bị diệt, phát nổ làm Vua Trắng mất 1 lượt nạp đạn nếu đứng ở 8 ô xung quanh.',
    icon: 'bomb',
    repeatable: false,
  },
  'gale-pawns': {
    id: 'gale-pawns',
    side: 'b',
    title: 'Cuồng Phong',
    effect: 'Tốt Đen có thể tiến thẳng 2 ô ở bất kỳ vị trí nào trên bàn cờ (nếu không bị cản).',
    icon: 'fast-forward',
    repeatable: false,
  },
  'rapid-promotion': {
    id: 'rapid-promotion',
    side: 'b',
    title: 'Phong Hậu Thần Tốc',
    effect: 'Tốt Đen chỉ cần tiến đến hàng thứ 5 (thay vì hàng cuối) là được phong thành Hậu.',
    icon: 'chevrons-up',
    repeatable: false,
  },
  'aggressive-black-king': {
    id: 'aggressive-black-king',
    side: 'b',
    title: 'Vua Đen Hiếu Chiến',
    effect: 'Vua Đen có thể di chuyển 2 ô mỗi lượt thay vì 1 ô (không thể ăn quân ở bước thứ 2).',
    icon: 'crown',
    repeatable: false,
  },
};

export interface ShotgunKingState {
  floor: number;
  isBossFloor: boolean;
  bossName: string | null;
  kingSq: SquareIndex;
  hp: number;
  maxHp: number;
  chamber: number;
  chamberMax: number;
  reserve: number;
  reserveMax: number;
  reloadPerMove: number;
  reloadSkipTurns: number;
  firepower: number; // pellets per shot
  pelletDamage: number;
  range: number;
  spreadDeg: number;
  pierce: number;
  freeMoveActive: boolean;
  knightJumpCooldown: number;
  spatialJumpCharges: number;
  royalShieldCharges: number;
  rerollRemaining: number;
  score: number;
  kills: number;
  turnCount: number;
  enemies: ShotgunEnemy[];
  whiteCards: WhiteCardId[];
  blackCards: BlackCardId[];
  draftOptions: ShotgunDraftPair[];
  lastBlastSquares: SquareIndex[];
  lastPelletLines: PelletRay[];
  lastShotFrom: SquareIndex | null;
  lastShotTo: SquareIndex | null;
  lastShotAngle: number;
  lastHits: ShotgunHitInfo[];
  shotSeq: number;
  status: 'playing' | 'upgrade' | 'victory' | 'gameover';
  banner: string;
}

export interface ShotgunGameEndResult {
  isWin: boolean;
  floorReached: number;
  kills: number;
  turnsUsed: number;
}

export const ENEMY_HP: Record<PieceType, number> = {
  p: 2,
  n: 3,
  b: 3,
  r: 4,
  q: 5,
  k: 6,
};

const ENEMY_TEMPO: Record<PieceType, number> = {
  p: 2,
  n: 3,
  b: 3,
  r: 4,
  q: 2,
  k: 2,
};

const BOSS_NAMES = [
  'Đại Đế Hắc Ám',
  'Bạo Chúa Thiết Giáp',
  'Ác Vương Vô Tận',
  'Thống Soái Bóng Đêm',
];

export function isShotgunBossFloor(floor: number): boolean {
  return floor > 0 && floor % 5 === 0;
}

function getBossName(floor: number): string | null {
  if (!isShotgunBossFloor(floor)) return null;
  const idx = (Math.floor(floor / 5) - 1) % BOSS_NAMES.length;
  return BOSS_NAMES[idx];
}

function baseFloorSpec(floor: number): { type: PieceType; sq: SquareIndex }[] {
  if (isShotgunBossFloor(floor)) {
    const bossTier = Math.floor(floor / 5);
    const bossRoster: { type: PieceType; sq: SquareIndex }[] = [
      { type: 'k', sq: toSquare(0, 4) },
      { type: 'q', sq: toSquare(0, 3) },
      { type: 'r', sq: toSquare(0, 0) },
      { type: 'r', sq: toSquare(0, 7) },
      { type: 'n', sq: toSquare(0, 1) },
      { type: 'b', sq: toSquare(0, 5) },
      { type: 'p', sq: toSquare(1, 2) },
      { type: 'p', sq: toSquare(1, 4) },
      { type: 'p', sq: toSquare(1, 6) },
    ];
    if (bossTier >= 2) {
      bossRoster.push({ type: 'n', sq: toSquare(0, 6) });
      bossRoster.push({ type: 'p', sq: toSquare(1, 1) });
    }
    if (bossTier >= 3) {
      bossRoster.push({ type: 'q', sq: toSquare(0, 2) });
    }
    return bossRoster;
  }

  const cyclePos = ((floor - 1) % 5) + 1; // 1..4
  const tier = Math.floor((floor - 1) / 5);

  const spec: { type: PieceType; sq: SquareIndex }[] = [{ type: 'k', sq: toSquare(0, 4) }];

  if (cyclePos === 1) {
    spec.push(
      { type: 'p', sq: toSquare(1, 2) },
      { type: 'p', sq: toSquare(1, 4) },
      { type: 'p', sq: toSquare(1, 6) }
    );
  } else if (cyclePos === 2) {
    spec.push(
      { type: 'n', sq: toSquare(0, 2) },
      { type: 'b', sq: toSquare(0, 5) },
      { type: 'p', sq: toSquare(1, 1) },
      { type: 'p', sq: toSquare(1, 3) },
      { type: 'p', sq: toSquare(1, 5) }
    );
  } else if (cyclePos === 3) {
    spec.push(
      { type: 'r', sq: toSquare(0, 7) },
      { type: 'n', sq: toSquare(0, 1) },
      { type: 'b', sq: toSquare(0, 2) },
      { type: 'p', sq: toSquare(1, 2) },
      { type: 'p', sq: toSquare(1, 4) },
      { type: 'p', sq: toSquare(1, 6) }
    );
  } else {
    spec.push(
      { type: 'q', sq: toSquare(0, 3) },
      { type: 'r', sq: toSquare(0, 7) },
      { type: 'n', sq: toSquare(0, 1) },
      { type: 'b', sq: toSquare(0, 5) },
      { type: 'p', sq: toSquare(1, 1) },
      { type: 'p', sq: toSquare(1, 3) },
      { type: 'p', sq: toSquare(1, 5) }
    );
  }

  const occupied = new Set<SquareIndex>(spec.map((s) => s.sq));
  for (let t = 0; t < Math.min(3, tier); t++) {
    const eliteSq = findFreeBackSquare(occupied, [0, 1]);
    if (eliteSq !== null) {
      occupied.add(eliteSq);
      spec.push({ type: t % 2 === 0 ? 'b' : 'r', sq: eliteSq });
    }
  }
  return spec;
}

function findFreeBackSquare(occupied: Set<SquareIndex>, preferredRows: number[]): SquareIndex | null {
  const cols = [3, 4, 2, 5, 1, 6, 0, 7];
  for (const r of preferredRows) {
    for (const c of cols) {
      const sq = toSquare(r, c);
      if (!occupied.has(sq)) return sq;
    }
  }
  return null;
}

function buildEnemiesForFloor(floor: number, blackCards: BlackCardId[]): ShotgunEnemy[] {
  const spec = [...baseFloorSpec(floor)];
  const occupied = new Set<SquareIndex>(spec.map((s) => s.sq));
  const bossFloor = isShotgunBossFloor(floor);
  const bossTier = Math.floor(floor / 5);

  // "Cận Vệ Hoàng Gia": 2 Black Pawns standing immediately on left & right of Black King
  const bodyguardCount = blackCards.filter((c) => c === 'royal-bodyguards').length;
  if (bodyguardCount > 0) {
    const kingSpec = spec.find((s) => s.type === 'k');
    if (kingSpec) {
      const kr = rowOf(kingSpec.sq);
      const kc = colOf(kingSpec.sq);
      const flankCandidates: SquareIndex[] = [];
      for (const dc of [-1, 1]) {
        if (kc + dc >= 0 && kc + dc < 8) flankCandidates.push(toSquare(kr, kc + dc));
      }
      for (const dr of [1, -1]) {
        for (const dc of [-1, 0, 1]) {
          const nr = kr + dr;
          const nc = kc + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) flankCandidates.push(toSquare(nr, nc));
        }
      }
      let placed = 0;
      const targetBodyguards = bodyguardCount * 2;
      for (const sq of flankCandidates) {
        if (placed >= targetBodyguards) break;
        if (!occupied.has(sq)) {
          occupied.add(sq);
          spec.push({ type: 'p', sq });
          placed++;
        }
      }
    }
  }

  // "Tổng Động Viên": +3 Black Pawns in front rows each floor (repeatable)
  const mobilizationCount = blackCards.filter((c) => c === 'general-mobilization').length;
  for (let i = 0; i < mobilizationCount * 3; i++) {
    const sq = findFreeBackSquare(occupied, [1, 2, 0]);
    if (sq !== null) {
      occupied.add(sq);
      spec.push({ type: 'p', sq });
    }
  }

  // "Đội Kỵ Binh": +1 Black Knight (repeatable)
  const extraKnights = blackCards.filter((c) => c === 'cavalry-squad').length;
  for (let i = 0; i < extraKnights; i++) {
    const sq = findFreeBackSquare(occupied, [0, 1, 2]);
    if (sq !== null) {
      occupied.add(sq);
      spec.push({ type: 'n', sq });
    }
  }

  // "Giáo Hội Hắc Ám": +1 Black Bishop (repeatable)
  const extraBishops = blackCards.filter((c) => c === 'dark-church').length;
  for (let i = 0; i < extraBishops; i++) {
    const sq = findFreeBackSquare(occupied, [0, 1, 2]);
    if (sq !== null) {
      occupied.add(sq);
      spec.push({ type: 'b', sq });
    }
  }

  // "Pháo Đài Di Động": +1 Black Rook (repeatable)
  const extraRooks = blackCards.filter((c) => c === 'mobile-fortress').length;
  for (let i = 0; i < extraRooks; i++) {
    const sq = findFreeBackSquare(occupied, [0, 1, 2]);
    if (sq !== null) {
      occupied.add(sq);
      spec.push({ type: 'r', sq });
    }
  }

  // "Nữ Hoàng Tái Thế": If floor has no Queen yet, add 1 Queen; if already has Queen, add 1 Rook & 1 Knight (repeatable)
  const queenRebornCount = blackCards.filter((c) => c === 'queen-reborn').length;
  for (let i = 0; i < queenRebornCount; i++) {
    const hasQueen = spec.some((s) => s.type === 'q');
    if (!hasQueen) {
      const sq = findFreeBackSquare(occupied, [0, 1, 2]);
      if (sq !== null) {
        occupied.add(sq);
        spec.push({ type: 'q', sq });
      }
    } else {
      const sqR = findFreeBackSquare(occupied, [0, 1, 2]);
      if (sqR !== null) {
        occupied.add(sqR);
        spec.push({ type: 'r', sq: sqR });
      }
      const sqN = findFreeBackSquare(occupied, [0, 1, 2]);
      if (sqN !== null) {
        occupied.add(sqN);
        spec.push({ type: 'n', sq: sqN });
      }
    }
  }

  const ironArmorBonus = blackCards.filter((c) => c === 'iron-armor').length;
  const immortalKingCount = blackCards.filter((c) => c === 'immortal-king').length;

  return spec.map((e, idx) => {
    const isBoss = bossFloor && e.type === 'k';
    const baseHp = isBoss
      ? 10 + bossTier * 4 + immortalKingCount * 5
      : ENEMY_HP[e.type] +
        (e.type === 'k'
          ? Math.floor((floor - 1) * 0.8) + immortalKingCount * 5
          : ironArmorBonus);

    let tempo = ENEMY_TEMPO[e.type];
    if (isBoss) {
      tempo = bossTier >= 2 ? 1 : 2;
    }

    const cooldown = e.type === 'k' ? tempo : (idx % tempo) + 1;

    return {
      id: `f${floor}-${e.type}-${idx}`,
      type: e.type,
      sq: e.sq,
      hp: baseHp,
      maxHp: baseHp,
      tempo,
      cooldown,
      isBoss,
    };
  });
}

export function getEligibleWhitePool(ownedWhite: WhiteCardId[]): WhiteCardId[] {
  const allWhite = Object.keys(WHITE_CARDS) as WhiteCardId[];
  const fresh = allWhite.filter((w) => WHITE_CARDS[w].repeatable || !ownedWhite.includes(w));
  if (fresh.length >= 2) return fresh;
  if (fresh.length === 1) {
    const fallback = allWhite.find((w) => w !== fresh[0])!;
    return [fresh[0], fallback];
  }
  return allWhite;
}

export function getEligibleBlackPool(ownedBlack: BlackCardId[]): BlackCardId[] {
  const allBlack = Object.keys(BLACK_CARDS) as BlackCardId[];
  const fresh = allBlack.filter((b) => BLACK_CARDS[b].repeatable || !ownedBlack.includes(b));
  if (fresh.length >= 2) return fresh;
  if (fresh.length === 1) {
    const fallback = allBlack.find((b) => b !== fresh[0])!;
    return [fresh[0], fallback];
  }
  return allBlack;
}

function buildDraftOptions(
  floor: number,
  ownedWhite: WhiteCardId[],
  ownedBlack: BlackCardId[],
  seedDelta = 0,
  avoidIds?: { white: WhiteCardId[]; black: BlackCardId[] }
): ShotgunDraftPair[] {
  const baseWhitePool = getEligibleWhitePool(ownedWhite);
  const baseBlackPool = getEligibleBlackPool(ownedBlack);

  const avoidedWhite = avoidIds
    ? baseWhitePool.filter((w) => !avoidIds.white.includes(w))
    : baseWhitePool;
  const whitePool = avoidedWhite.length >= 2 ? avoidedWhite : baseWhitePool;

  const avoidedBlack = avoidIds
    ? baseBlackPool.filter((b) => !avoidIds.black.includes(b))
    : baseBlackPool;
  const blackPool = avoidedBlack.length >= 2 ? avoidedBlack : baseBlackPool;

  const seed = Math.abs(floor * 11 + ownedWhite.length * 5 + ownedBlack.length * 7 + seedDelta * 13);
  const wIdx1 = seed % whitePool.length;
  const wStep = 1 + ((seed + 3) % Math.max(1, whitePool.length - 1));
  const wIdx2 = (wIdx1 + wStep) % whitePool.length;

  const bIdx1 = (seed + 4) % blackPool.length;
  const bStep = 1 + ((seed + 5) % Math.max(1, blackPool.length - 1));
  const bIdx2 = (bIdx1 + bStep) % blackPool.length;

  const w1 = whitePool[wIdx1];
  const w2 = whitePool[wIdx2 === wIdx1 ? (wIdx1 + 1) % whitePool.length : wIdx2];
  const b1 = blackPool[bIdx1];
  const b2 = blackPool[bIdx2 === bIdx1 ? (bIdx1 + 1) % blackPool.length : bIdx2];

  return [
    {
      id: `draft-left-${floor}-${seedDelta}`,
      white: WHITE_CARDS[w1],
      black: BLACK_CARDS[b1],
    },
    {
      id: `draft-right-${floor}-${seedDelta}`,
      white: WHITE_CARDS[w2],
      black: BLACK_CARDS[b2],
    },
  ];
}

export function createShotgunFloor(
  floor = 1,
  carry?: Partial<
    Pick<
      ShotgunKingState,
      | 'hp'
      | 'maxHp'
      | 'chamberMax'
      | 'reserveMax'
      | 'reloadPerMove'
      | 'firepower'
      | 'pelletDamage'
      | 'range'
      | 'spreadDeg'
      | 'pierce'
      | 'rerollRemaining'
      | 'score'
      | 'kills'
      | 'turnCount'
      | 'whiteCards'
      | 'blackCards'
    >
  >
): ShotgunKingState {
  const maxHp = carry?.maxHp ?? 2;
  const chamberMax = Math.max(1, carry?.chamberMax ?? 2);
  const reserveMax = carry?.reserveMax ?? 6;
  const whiteCards = carry?.whiteCards ?? [];
  const blackCards = carry?.blackCards ?? [];
  const bossFloor = isShotgunBossFloor(floor);
  const bossName = getBossName(floor);
  const enemies = buildEnemiesForFloor(floor, blackCards);
  const bossEnemy = bossFloor ? enemies.find((e) => e.isBoss) : undefined;

  return {
    floor,
    isBossFloor: bossFloor,
    bossName,
    kingSq: toSquare(7, 4),
    hp: carry?.hp ?? maxHp,
    maxHp,
    chamber: chamberMax,
    chamberMax,
    reserve: reserveMax,
    reserveMax,
    reloadPerMove: carry?.reloadPerMove ?? 1,
    reloadSkipTurns: 0,
    firepower: carry?.firepower ?? 4,
    pelletDamage: carry?.pelletDamage ?? 1,
    range: carry?.range ?? 3,
    spreadDeg: carry?.spreadDeg ?? 45,
    pierce: carry?.pierce ?? 0,
    freeMoveActive: false,
    knightJumpCooldown: 0,
    spatialJumpCharges: whiteCards.filter((c) => c === 'spatial-jump').length,
    royalShieldCharges: whiteCards.filter((c) => c === 'royal-shield').length,
    rerollRemaining: carry?.rerollRemaining ?? 1,
    score: carry?.score ?? 0,
    kills: carry?.kills ?? 0,
    turnCount: carry?.turnCount ?? 0,
    enemies,
    whiteCards,
    blackCards,
    draftOptions: [],
    lastBlastSquares: [],
    lastPelletLines: [],
    lastShotFrom: null,
    lastShotTo: null,
    lastShotAngle: -Math.PI / 2,
    lastHits: [],
    shotSeq: 0,
    status: 'playing',
    banner: bossFloor
      ? `🔥 MÀN BOSS ${floor}: ${bossName} (${bossEnemy?.maxHp ?? 14} HP) xuất trận!`
      : floor === 1
        ? 'Màn 1: Chế độ Vô Hạn (Boss mỗi 5 màn)! Ngắm bắn hoặc di chuyển để nạp đạn.'
        : `Màn ${floor}: Hạ Vua Đen để chọn nâng cấp! (Boss ở Màn ${Math.ceil(floor / 5) * 5})`,
  };
}

export function toBoardFromShotgun(gs: ShotgunKingState): ({ color: Color; type: PieceType } | null)[] {
  const board: ({ color: Color; type: PieceType } | null)[] = Array(64).fill(null);
  board[gs.kingSq] = { color: 'w', type: 'k' };
  for (const e of gs.enemies) {
    board[e.sq] = { color: 'b', type: e.type };
  }
  return board;
}

export function getEnemyAttackedSquares(gs: ShotgunKingState): Set<SquareIndex> {
  const attacked = new Set<SquareIndex>();
  const occupied = new Set<SquareIndex>(gs.enemies.map((e) => e.sq));
  occupied.add(gs.kingSq);

  for (const e of gs.enemies) {
    const r = rowOf(e.sq);
    const c = colOf(e.sq);
    if (e.type === 'p') {
      for (const dc of [-1, 1]) {
        if (r + 1 < 8 && c + dc >= 0 && c + dc < 8) {
          attacked.add(toSquare(r + 1, c + dc));
        }
      }
    } else if (e.type === 'n') {
      for (const [dr, dc] of [
        [-2, -1],
        [-2, 1],
        [-1, -2],
        [-1, 2],
        [1, -2],
        [1, 2],
        [2, -1],
        [2, 1],
      ]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) attacked.add(toSquare(nr, nc));
      }
    } else if (e.type === 'k') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) attacked.add(toSquare(nr, nc));
        }
      }
    } else {
      const dirs =
        e.type === 'b'
          ? [
              [-1, -1],
              [-1, 1],
              [1, -1],
              [1, 1],
            ]
          : e.type === 'r'
            ? [
                [-1, 0],
                [1, 0],
                [0, -1],
                [0, 1],
              ]
            : [
                [-1, -1],
                [-1, 1],
                [1, -1],
                [1, 1],
                [-1, 0],
                [1, 0],
                [0, -1],
                [0, 1],
              ];
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const sq = toSquare(nr, nc);
          attacked.add(sq);
          if (occupied.has(sq)) break;
          nr += dr;
          nc += dc;
        }
      }
    }
  }
  return attacked;
}

function enemyAttacksSquare(e: ShotgunEnemy, targetSq: SquareIndex, occupied: Set<SquareIndex>): boolean {
  const er = rowOf(e.sq);
  const ec = colOf(e.sq);
  const tr = rowOf(targetSq);
  const tc = colOf(targetSq);
  const dr = tr - er;
  const dc = tc - ec;

  if (e.type === 'p') {
    return dr === 1 && Math.abs(dc) === 1;
  }
  if (e.type === 'n') {
    return (Math.abs(dr) === 2 && Math.abs(dc) === 1) || (Math.abs(dr) === 1 && Math.abs(dc) === 2);
  }
  if (e.type === 'k') {
    return Math.max(Math.abs(dr), Math.abs(dc)) === 1;
  }
  const isOrtho = dr === 0 || dc === 0;
  const isDiag = Math.abs(dr) === Math.abs(dc);
  if (e.type === 'r' && !isOrtho) return false;
  if (e.type === 'b' && !isDiag) return false;
  if (e.type === 'q' && !isOrtho && !isDiag) return false;

  const stepR = dr === 0 ? 0 : dr > 0 ? 1 : -1;
  const stepC = dc === 0 ? 0 : dc > 0 ? 1 : -1;
  let r = er + stepR;
  let c = ec + stepC;
  while (r !== tr || c !== tc) {
    if (occupied.has(toSquare(r, c))) return false;
    r += stepR;
    c += stepC;
  }
  return true;
}

export function getKnightJumpMoves(gs: ShotgunKingState): SquareIndex[] {
  if (gs.status !== 'playing') return [];
  if (!gs.whiteCards.includes('knight-spirit') || gs.knightJumpCooldown > 0) return [];
  const attacked = getEnemyAttackedSquares(gs);
  const enemySqs = new Set(gs.enemies.map((e) => e.sq));
  const kr = rowOf(gs.kingSq);
  const kc = colOf(gs.kingSq);
  const jumps: SquareIndex[] = [];

  for (const [dr, dc] of [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ]) {
    const nr = kr + dr;
    const nc = kc + dc;
    if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
    const sq = toSquare(nr, nc);
    if (!enemySqs.has(sq) && !attacked.has(sq)) {
      jumps.push(sq);
    }
  }
  return jumps;
}

export function getSpatialJumpMoves(gs: ShotgunKingState): SquareIndex[] {
  if (gs.status !== 'playing' || gs.spatialJumpCharges <= 0) return [];
  const attacked = getEnemyAttackedSquares(gs);
  const enemySqs = new Set(gs.enemies.map((e) => e.sq));
  const squares: SquareIndex[] = [];
  for (let sq = 0; sq < 64; sq++) {
    if (sq !== gs.kingSq && !enemySqs.has(sq) && !attacked.has(sq)) {
      squares.push(sq);
    }
  }
  return squares;
}

export function getSafeKingMoves(gs: ShotgunKingState): SquareIndex[] {
  if (gs.status !== 'playing') return [];
  const attacked = getEnemyAttackedSquares(gs);
  const enemySqs = new Set(gs.enemies.map((e) => e.sq));
  const kr = rowOf(gs.kingSq);
  const kc = colOf(gs.kingSq);
  const moves: SquareIndex[] = [];

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = kr + dr;
      const nc = kc + dc;
      if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
      const sq = toSquare(nr, nc);
      if (!enemySqs.has(sq) && !attacked.has(sq)) {
        moves.push(sq);
      }
    }
  }

  for (const jumpSq of getKnightJumpMoves(gs)) {
    if (!moves.includes(jumpSq)) {
      moves.push(jumpSq);
    }
  }

  return moves;
}

export function resolveAimCoordinates(
  kingSq: SquareIndex,
  aimTarget: SquareIndex | AimPoint
): { fromX: number; fromY: number; toX: number; toY: number; valid: boolean } {
  const fromX = colOf(kingSq) + 0.5;
  const fromY = rowOf(kingSq) + 0.5;
  if (typeof aimTarget === 'number') {
    const toX = colOf(aimTarget) + 0.5;
    const toY = rowOf(aimTarget) + 0.5;
    return { fromX, fromY, toX, toY, valid: aimTarget !== kingSq };
  }
  const dx = aimTarget.x - fromX;
  const dy = aimTarget.y - fromY;
  return {
    fromX,
    fromY,
    toX: aimTarget.x,
    toY: aimTarget.y,
    valid: dx * dx + dy * dy > 0.04,
  };
}

export function previewShotgunCone(
  gs: ShotgunKingState,
  aimTarget: SquareIndex | AimPoint
): ShotgunConePreview {
  const { fromX, fromY, toX, toY, valid } = resolveAimCoordinates(gs.kingSq, aimTarget);
  if (!valid) {
    return {
      baseAngle: gs.lastShotAngle,
      pelletLines: [],
      hitCounts: {},
      blastSquares: [],
      sectorPath: '',
      arcPath: '',
      arcLeftEnd: { x: fromX, y: fromY },
      arcRightEnd: { x: fromX, y: fromY },
      arcCenterEnd: { x: fromX, y: fromY },
    };
  }

  const baseAngle = Math.atan2(toY - fromY, toX - fromX);
  const halfSpread = ((gs.spreadDeg * Math.PI) / 180) / 2;
  const pelletCount = Math.max(1, gs.firepower);
  const maxDist = gs.range + 0.5;

  const startAngle = baseAngle - halfSpread;
  const endAngle = baseAngle + halfSpread;
  const arcX1 = fromX + Math.cos(startAngle) * maxDist;
  const arcY1 = fromY + Math.sin(startAngle) * maxDist;
  const arcX2 = fromX + Math.cos(endAngle) * maxDist;
  const arcY2 = fromY + Math.sin(endAngle) * maxDist;
  const centerX = fromX + Math.cos(baseAngle) * maxDist;
  const centerY = fromY + Math.sin(baseAngle) * maxDist;
  const largeArc = gs.spreadDeg > 180 ? 1 : 0;
  const sectorPath = `M ${fromX.toFixed(3)} ${fromY.toFixed(3)} L ${arcX1.toFixed(3)} ${arcY1.toFixed(3)} A ${maxDist.toFixed(3)} ${maxDist.toFixed(3)} 0 ${largeArc} 1 ${arcX2.toFixed(3)} ${arcY2.toFixed(3)} Z`;
  const arcPath = `M ${arcX1.toFixed(3)} ${arcY1.toFixed(3)} A ${maxDist.toFixed(3)} ${maxDist.toFixed(3)} 0 ${largeArc} 1 ${arcX2.toFixed(3)} ${arcY2.toFixed(3)}`;

  const pelletLines: PelletRay[] = [];
  const primaryHitCounts: Record<string, number> = {};
  const piercedHitCounts: Record<string, number> = {};
  const blastSet = new Set<SquareIndex>();

  for (let i = 0; i < pelletCount; i++) {
    const t = pelletCount === 1 ? 0 : (i / (pelletCount - 1)) * 2 - 1;
    const angle = baseAngle + t * halfSpread;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);

    let endX = fromX;
    let endY = fromY;
    let lastHitId: string | undefined;
    const hitByThisPellet = new Set<string>();

    for (let d = 0.25; d <= maxDist; d += 0.14) {
      const px = fromX + dx * d;
      const py = fromY + dy * d;
      if (px < 0.02 || px > 7.98 || py < 0.02 || py > 7.98) break;

      endX = px;
      endY = py;
      const sq = toSquare(Math.floor(py), Math.floor(px));
      if (sq !== gs.kingSq) blastSet.add(sq);

      let stopRay = false;
      for (const e of gs.enemies) {
        if (hitByThisPellet.has(e.id)) continue;
        const ex = colOf(e.sq) + 0.5;
        const ey = rowOf(e.sq) + 0.5;
        const distSq = (px - ex) * (px - ex) + (py - ey) * (py - ey);
        if (distSq <= 0.42 * 0.42) {
          const hitIndex = hitByThisPellet.size; // 0 = primary, >=1 = pierced
          hitByThisPellet.add(e.id);
          if (hitIndex === 0) {
            primaryHitCounts[e.id] = (primaryHitCounts[e.id] ?? 0) + 1;
          } else {
            piercedHitCounts[e.id] = (piercedHitCounts[e.id] ?? 0) + 1;
          }
          lastHitId = e.id;
          if (hitByThisPellet.size > gs.pierce) {
            stopRay = true;
            break;
          }
        }
      }
      if (stopRay) break;
    }

    pelletLines.push({
      fromX,
      fromY,
      toX: endX,
      toY: endY,
      hitEnemyId: lastHitId,
    });
  }

  // Convert raw primary & pierced pellet counts into integer damage per enemy
  const hasMagicShield = gs.blackCards.includes('magic-shield');
  const hitCounts: Record<string, number> = {};
  for (const e of gs.enemies) {
    const pHits = primaryHitCounts[e.id] ?? 0;
    const xHits = piercedHitCounts[e.id] ?? 0;
    if (pHits === 0 && xHits === 0) continue;

    let rawDmg = pHits * gs.pelletDamage + xHits * gs.pelletDamage * 0.5;
    if (hasMagicShield && (e.type === 'r' || e.type === 'q')) {
      // Immune to the 1st pellet that hits this Rook or Queen each turn
      const blockedDmg = pHits > 0 ? gs.pelletDamage : gs.pelletDamage * 0.5;
      rawDmg = Math.max(0, rawDmg - blockedDmg);
    }

    if (rawDmg > 0) {
      hitCounts[e.id] = Math.max(1, Math.round(rawDmg));
    }
  }

  return {
    baseAngle,
    pelletLines,
    hitCounts,
    blastSquares: Array.from(blastSet),
    sectorPath,
    arcPath,
    arcLeftEnd: { x: arcX1, y: arcY1 },
    arcRightEnd: { x: arcX2, y: arcY2 },
    arcCenterEnd: { x: centerX, y: centerY },
  };
}

export function getShotgunTargets(gs: ShotgunKingState): SquareIndex[] {
  if (gs.status !== 'playing' || gs.chamber <= 0) return [];
  const kr = rowOf(gs.kingSq);
  const kc = colOf(gs.kingSq);
  return gs.enemies
    .filter((e) => {
      const dist = Math.max(Math.abs(rowOf(e.sq) - kr), Math.abs(colOf(e.sq) - kc));
      return dist <= gs.range;
    })
    .map((e) => e.sq);
}

function findPushAwaySquare(
  fromSq: SquareIndex,
  awayFromSq: SquareIndex,
  occupied: Set<SquareIndex>
): SquareIndex | null {
  const er = rowOf(fromSq);
  const ec = colOf(fromSq);
  const kr = rowOf(awayFromSq);
  const kc = colOf(awayFromSq);
  const dr = Math.sign(er - kr);
  const dc = Math.sign(ec - kc);

  const candidates: SquareIndex[] = [];
  for (const step of [2, 1]) {
    const r = er + dr * step;
    const c = ec + dc * step;
    if (r >= 0 && r < 8 && c >= 0 && c < 8) {
      candidates.push(toSquare(r, c));
    }
  }
  // Fallback: any adjacent empty square maximizing distance from King
  const adj: SquareIndex[] = [];
  for (let ar = -1; ar <= 1; ar++) {
    for (let ac = -1; ac <= 1; ac++) {
      if (ar === 0 && ac === 0) continue;
      const nr = er + ar;
      const nc = ec + ac;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        adj.push(toSquare(nr, nc));
      }
    }
  }
  adj.sort((a, b) => {
    const da = Math.abs(rowOf(a) - kr) + Math.abs(colOf(a) - kc);
    const db = Math.abs(rowOf(b) - kr) + Math.abs(colOf(b) - kc);
    return db - da;
  });
  candidates.push(...adj);

  for (const sq of candidates) {
    if (!occupied.has(sq)) return sq;
  }
  return null;
}

function advanceEnemies(gs: ShotgunKingState): ShotgunKingState {
  if (gs.status !== 'playing') return gs;

  const kr = rowOf(gs.kingSq);
  const kc = colOf(gs.kingSq);
  const galePawns = gs.blackCards.includes('gale-pawns');
  const promoRow = gs.blackCards.includes('rapid-promotion') ? 4 : 7;
  const aggressiveKing = gs.blackCards.includes('aggressive-black-king');
  const hasAuthority = gs.whiteCards.includes('royal-authority');

  // Step 1: "Đạn Lửa" (Incendiary Burn) ticks at the start of Black's turn
  let burnKills = 0;
  let burnNonKingKills = 0;
  let burnScoreDelta = 0;
  let burnKingDefeated = false;
  const burnSurviving: ShotgunEnemy[] = [];

  for (const e of gs.enemies) {
    if (e.burning) {
      const nextHp = e.hp - 1;
      if (nextHp <= 0) {
        burnKills++;
        if (e.type !== 'k') burnNonKingKills++;
        burnScoreDelta += e.type === 'k' ? (e.isBoss ? 300 : 120) : e.type === 'q' ? 75 : 30;
        if (e.type === 'k') burnKingDefeated = true;
        continue;
      }
      burnSurviving.push({ ...e, hp: nextHp });
    } else {
      burnSurviving.push({ ...e });
    }
  }

  if (burnNonKingKills > 0 && !burnKingDefeated && gs.blackCards.includes('martyr-zealot')) {
    const heal = burnNonKingKills;
    for (const enemy of burnSurviving) {
      if (enemy.type === 'k' && enemy.hp < enemy.maxHp) {
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + heal);
      }
    }
  }

  if (burnKingDefeated) {
    return {
      ...gs,
      enemies: burnSurviving,
      kills: gs.kills + burnKills,
      score: gs.score + burnScoreDelta,
      freeMoveActive: false,
      status: 'upgrade',
      draftOptions: buildDraftOptions(
        gs.floor,
        gs.whiteCards,
        gs.blackCards,
        gs.kills + burnKills
      ),
      banner: `🔥 Đạn Lửa thiêu rụi Vua Đen Màn ${gs.floor}! Chọn cặp thẻ nâng cấp cho màn ${gs.floor + 1}.`,
    };
  }

  // Step 2: Apply "Uy Quyền Đế Vương" stun to adjacent enemies about to act + decrement cooldowns
  let stunnedNotice = false;
  const updatedEnemies: ShotgunEnemy[] = burnSurviving.map((e) => {
    const chebDist = Math.max(Math.abs(rowOf(e.sq) - kr), Math.abs(colOf(e.sq) - kc));
    const canStun =
      hasAuthority &&
      chebDist <= 1 &&
      e.cooldown <= 1 &&
      (e.authorityImmuneUntilTurn ?? 0) <= gs.turnCount;

    if (canStun) {
      stunnedNotice = true;
      return {
        ...e,
        stunned: true,
        cooldown: Math.max(1, e.cooldown),
        authorityImmuneUntilTurn: gs.turnCount + 3,
      };
    }

    return {
      ...e,
      stunned: false,
      cooldown: Math.max(0, e.cooldown - 1),
    };
  });

  const occupied = new Set<SquareIndex>(updatedEnemies.map((e) => e.sq));
  occupied.add(gs.kingSq);

  // Step 3: Check if any ready (non-stunned, cooldown === 0) enemy threatens White King
  const threateningReady = updatedEnemies.find(
    (e) => !e.stunned && e.cooldown === 0 && enemyAttacksSquare(e, gs.kingSq, occupied)
  );

  if (threateningReady) {
    threateningReady.cooldown = threateningReady.tempo;

    // "Khiên Hoàng Gia": Block 1 capture/check per floor and push attacker away!
    if (gs.royalShieldCharges > 0) {
      const pushSq = findPushAwaySquare(threateningReady.sq, gs.kingSq, occupied);
      if (pushSq !== null) {
        occupied.delete(threateningReady.sq);
        occupied.add(pushSq);
        threateningReady.sq = pushSq;
      }
      return {
        ...gs,
        enemies: updatedEnemies,
        kills: gs.kills + burnKills,
        score: gs.score + burnScoreDelta,
        royalShieldCharges: gs.royalShieldCharges - 1,
        banner: '🛡️ Khiên Hoàng Gia chặn đứng đòn chiếu & đẩy lùi quân Đen!',
      };
    }

    const nextHp = gs.hp - 1;
    if (nextHp <= 0) {
      return {
        ...gs,
        hp: 0,
        enemies: updatedEnemies,
        kills: gs.kills + burnKills,
        score: gs.score + burnScoreDelta,
        status: 'gameover',
        banner: 'CHIẾU BÍ! Vua Trắng đã bị quân Đen hạ gục!',
      };
    }
    return {
      ...gs,
      hp: nextHp,
      enemies: updatedEnemies,
      kills: gs.kills + burnKills,
      score: gs.score + burnScoreDelta,
      banner: 'Nguy hiểm! Quân Đen áp sát tấn công (-1 Tim)! Hãy di chuyển né hoặc bắn hạ ngay!',
    };
  }

  // Step 4: Move ONE ready, non-stunned enemy closest to White King
  const readySorted = updatedEnemies
    .map((e, idx) => ({
      idx,
      dist: Math.abs(rowOf(e.sq) - kr) + Math.abs(colOf(e.sq) - kc),
      priority: e.type === 'q' ? 0 : e.type === 'r' ? 1 : e.type === 'b' || e.type === 'n' ? 2 : e.type === 'p' ? 3 : 4,
    }))
    .filter(({ idx }) => !updatedEnemies[idx].stunned && updatedEnemies[idx].cooldown === 0)
    .sort((a, b) => a.dist - b.dist || a.priority - b.priority);

  let promotionBanner: string | null = null;

  for (const { idx } of readySorted) {
    const enemy = updatedEnemies[idx];
    const er = rowOf(enemy.sq);
    const ec = colOf(enemy.sq);
    let candidateSquares: SquareIndex[] = [];

    if (enemy.type === 'p') {
      if (er + 1 < 8) {
        const fwd1 = toSquare(er + 1, ec);
        if (!occupied.has(fwd1)) {
          candidateSquares.push(fwd1);
          if (galePawns && er + 2 < 8) {
            const fwd2 = toSquare(er + 2, ec);
            if (!occupied.has(fwd2)) candidateSquares.push(fwd2);
          }
        }
      }
    } else if (enemy.type === 'n') {
      for (const [dr, dc] of [
        [-2, -1],
        [-2, 1],
        [-1, -2],
        [-1, 2],
        [1, -2],
        [1, 2],
        [2, -1],
        [2, 1],
      ]) {
        const nr = er + dr;
        const nc = ec + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const sq = toSquare(nr, nc);
          if (!occupied.has(sq)) candidateSquares.push(sq);
        }
      }
    } else if (enemy.type === 'k') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = er + dr;
          const nc = ec + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const sq = toSquare(nr, nc);
            if (!occupied.has(sq)) candidateSquares.push(sq);
          }
        }
      }
    } else {
      const dirs =
        enemy.type === 'b'
          ? [
              [-1, -1],
              [-1, 1],
              [1, -1],
              [1, 1],
            ]
          : enemy.type === 'r'
            ? [
                [-1, 0],
                [1, 0],
                [0, -1],
                [0, 1],
              ]
            : [
                [-1, -1],
                [-1, 1],
                [1, -1],
                [1, 1],
                [-1, 0],
                [1, 0],
                [0, -1],
                [0, 1],
              ];
      for (const [dr, dc] of dirs) {
        for (let step = 1; step <= 2; step++) {
          const nr = er + dr * step;
          const nc = ec + dc * step;
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) break;
          const sq = toSquare(nr, nc);
          if (occupied.has(sq)) break;
          candidateSquares.push(sq);
        }
      }
    }

    if (candidateSquares.length > 0) {
      candidateSquares.sort((a, b) => {
        const da = Math.abs(rowOf(a) - kr) + Math.abs(colOf(a) - kc);
        const db = Math.abs(rowOf(b) - kr) + Math.abs(colOf(b) - kc);
        if (enemy.type === 'k' && !enemy.isBoss && !aggressiveKing && enemy.hp <= 3) return db - da;
        return da - db;
      });
      occupied.delete(enemy.sq);
      enemy.sq = candidateSquares[0];
      occupied.add(enemy.sq);
      enemy.cooldown = enemy.tempo;

      // "Vua Đen Hiếu Chiến": Black King takes a 2nd 1-square step (cannot capture on step 2)
      if (enemy.type === 'k' && aggressiveKing) {
        const er2 = rowOf(enemy.sq);
        const ec2 = colOf(enemy.sq);
        const step2Candidates: SquareIndex[] = [];
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = er2 + dr;
            const nc = ec2 + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
              const sq2 = toSquare(nr, nc);
              if (!occupied.has(sq2) && sq2 !== gs.kingSq) {
                step2Candidates.push(sq2);
              }
            }
          }
        }
        if (step2Candidates.length > 0) {
          step2Candidates.sort((a, b) => {
            const da = Math.abs(rowOf(a) - kr) + Math.abs(colOf(a) - kc);
            const db = Math.abs(rowOf(b) - kr) + Math.abs(colOf(b) - kc);
            return da - db;
          });
          const curDist = Math.abs(er2 - kr) + Math.abs(ec2 - kc);
          const bestDist = Math.abs(rowOf(step2Candidates[0]) - kr) + Math.abs(colOf(step2Candidates[0]) - kc);
          if (bestDist < curDist) {
            occupied.delete(enemy.sq);
            enemy.sq = step2Candidates[0];
            occupied.add(enemy.sq);
          }
        }
      }

      // Pawn promotion to Queen ("Phong Hậu Thần Tốc" promotes at row >= 4, otherwise row 7)
      if (enemy.type === 'p' && rowOf(enemy.sq) >= promoRow) {
        enemy.type = 'q';
        enemy.hp = Math.max(enemy.hp, ENEMY_HP.q);
        enemy.maxHp = Math.max(enemy.maxHp, ENEMY_HP.q);
        enemy.tempo = ENEMY_TEMPO.q;
        enemy.cooldown = ENEMY_TEMPO.q;
        promotionBanner =
          promoRow < 7
            ? 'Cảnh báo! Tốt Đen tiến đến hàng 5 và Phong Hậu Thần Tốc!'
            : 'Cảnh báo! Tốt Đen đã xuống cuối bàn và phong thành Hậu!';
      }
      break;
    }
  }

  let nextBanner = gs.banner;
  if (promotionBanner) {
    nextBanner = promotionBanner;
  } else if (stunnedNotice) {
    nextBanner = `${gs.banner} · ⚡ Uy Quyền Đế Vương làm choáng quân Đen áp sát!`;
  } else if (burnKills > 0) {
    nextBanner = `🔥 Đạn Lửa thiêu rụi ${burnKills} quân Đen!`;
  }

  return {
    ...gs,
    enemies: updatedEnemies,
    kills: gs.kills + burnKills,
    score: gs.score + burnScoreDelta,
    banner: nextBanner,
  };
}

export function moveShotgunKing(
  gs: ShotgunKingState,
  toSq: SquareIndex,
  options?: { isSpatialJump?: boolean }
): ShotgunKingState | null {
  const isSpatialJump = Boolean(options?.isSpatialJump);
  if (isSpatialJump) {
    const spatialMoves = getSpatialJumpMoves(gs);
    if (!spatialMoves.includes(toSq)) return null;
  } else {
    const safeMoves = getSafeKingMoves(gs);
    if (!safeMoves.includes(toSq)) return null;
  }

  const isKnightJump =
    !isSpatialJump &&
    Math.max(Math.abs(rowOf(toSq) - rowOf(gs.kingSq)), Math.abs(colOf(toSq) - colOf(gs.kingSq))) > 1;

  let nextChamber = gs.chamber;
  let nextReserve = gs.reserve;
  let nextReloadSkipTurns = gs.reloadSkipTurns;
  let msg = isSpatialJump
    ? '🌌 Bước Nhảy Không Gian: Vua đã dịch chuyển tức thời!'
    : gs.freeMoveActive
      ? '💨 Bắn Xong Chạy: Vua di chuyển thêm 1 bước miễn phí!'
      : isKnightJump
        ? 'Linh Hồn Kỵ Sĩ: Vua nhảy chữ L né đòn!'
        : 'Vua đã đổi vị trí an toàn.';

  if (nextReloadSkipTurns > 0) {
    nextReloadSkipTurns -= 1;
    msg = '💥 Tốt Cảm Tử làm choáng — mất 1 lượt nạp đạn khi di chuyển!';
  } else if (nextChamber < gs.chamberMax) {
    const reloadCap = Math.min(gs.reloadPerMove, gs.chamberMax - nextChamber);
    if (nextReserve > 0) {
      const loaded = Math.min(reloadCap, nextReserve);
      nextChamber += loaded;
      nextReserve -= loaded;
      msg = `${
        isSpatialJump
          ? 'Dịch chuyển & nạp'
          : gs.freeMoveActive
            ? 'Bắn Xong Chạy & nạp'
            : 'Di chuyển & nạp'
      } +${loaded} viên (${nextChamber}/${gs.chamberMax}, dự trữ ${nextReserve}).`;
    } else if (nextChamber === 0) {
      nextChamber += 1;
      msg = `Hết đạn dự trữ — nhặt 1 viên khẩn cấp (${nextChamber}/${gs.chamberMax})!`;
    }
  }

  const nextKnightCooldown = isKnightJump
    ? 3
    : Math.max(0, gs.knightJumpCooldown - 1);

  const movedState: ShotgunKingState = {
    ...gs,
    kingSq: toSq,
    chamber: nextChamber,
    reserve: nextReserve,
    reloadSkipTurns: nextReloadSkipTurns,
    spatialJumpCharges: isSpatialJump ? Math.max(0, gs.spatialJumpCharges - 1) : gs.spatialJumpCharges,
    freeMoveActive: false,
    knightJumpCooldown: nextKnightCooldown,
    turnCount: gs.turnCount + 1,
    lastBlastSquares: [],
    lastPelletLines: [],
    lastShotFrom: null,
    lastShotTo: null,
    lastHits: [],
    banner: msg,
  };

  return advanceEnemies(movedState);
}

export function fireShotgunAt(
  gs: ShotgunKingState,
  aimTarget: SquareIndex | AimPoint
): ShotgunKingState | null {
  if (gs.status !== 'playing' || gs.chamber <= 0) return null;
  const resolved = resolveAimCoordinates(gs.kingSq, aimTarget);
  if (!resolved.valid) return null;

  const preview = previewShotgunCone(gs, aimTarget);
  const hasExplosive = gs.whiteCards.includes('explosive-shells');
  const hasIncendiary = gs.whiteCards.includes('incendiary-shells');
  const hasThorns = gs.blackCards.includes('thorns-armor');
  const hasKamikaze = gs.blackCards.includes('kamikaze-pawns');
  const hasScavenger = gs.whiteCards.includes('shell-scavenger');
  const hasRecoil = gs.whiteCards.includes('tactical-recoil');
  const hasRunAndGun = gs.whiteCards.includes('run-and-gun');

  let killsDelta = 0;
  let nonKingKills = 0;
  let scoreDelta = 0;
  let blackKingDefeated = false;
  let closeRangeHit = false;
  let kamikazeTriggered = false;
  const lastHits: ShotgunHitInfo[] = [];

  const kr = rowOf(gs.kingSq);
  const kc = colOf(gs.kingSq);

  const damageMap = new Map<string, number>();
  for (const e of gs.enemies) {
    const d = preview.hitCounts[e.id] ?? 0;
    if (d > 0) {
      damageMap.set(e.id, d);
      if (Math.max(Math.abs(rowOf(e.sq) - kr), Math.abs(colOf(e.sq) - kc)) <= 1) {
        closeRangeHit = true;
      }
    }
  }

  // Resolve primary damage + "Đạn Nổ Lan" splash chain
  const workingEnemies = gs.enemies.map((e) => ({ ...e }));
  const deadIds = new Set<string>();
  const explosionQueue: SquareIndex[] = [];

  for (const enemy of workingEnemies) {
    const dmg = damageMap.get(enemy.id) ?? 0;
    if (dmg <= 0) continue;
    enemy.hp -= dmg;
    if (enemy.hp <= 0) {
      deadIds.add(enemy.id);
      if (hasExplosive) explosionQueue.push(enemy.sq);
    }
  }

  while (explosionQueue.length > 0) {
    const centerSq = explosionQueue.shift()!;
    const cr = rowOf(centerSq);
    const cc = colOf(centerSq);
    for (const other of workingEnemies) {
      if (deadIds.has(other.id)) continue;
      const cheb = Math.max(Math.abs(rowOf(other.sq) - cr), Math.abs(colOf(other.sq) - cc));
      if (cheb === 1) {
        damageMap.set(other.id, (damageMap.get(other.id) ?? 0) + 1);
        other.hp -= 1;
        if (other.hp <= 0) {
          deadIds.add(other.id);
          if (hasExplosive) explosionQueue.push(other.sq);
        }
      }
    }
  }

  const surviving: ShotgunEnemy[] = [];
  for (const enemy of workingEnemies) {
    const totalDmg = damageMap.get(enemy.id) ?? 0;
    if (deadIds.has(enemy.id)) {
      killsDelta++;
      if (enemy.type !== 'k') nonKingKills++;
      scoreDelta += enemy.type === 'k' ? (enemy.isBoss ? 300 : 120) : enemy.type === 'q' ? 75 : 30;
      lastHits.push({ id: enemy.id, sq: enemy.sq, dmg: totalDmg, killed: true });
      if (enemy.type === 'k') blackKingDefeated = true;
      if (
        hasKamikaze &&
        enemy.type === 'p' &&
        Math.max(Math.abs(rowOf(enemy.sq) - kr), Math.abs(colOf(enemy.sq) - kc)) <= 1
      ) {
        kamikazeTriggered = true;
      }
    } else {
      if (totalDmg > 0) {
        if (hasIncendiary) enemy.burning = true;
        lastHits.push({ id: enemy.id, sq: enemy.sq, dmg: totalDmg, killed: false });
      }
      surviving.push(enemy);
    }
  }

  // "Tử Sĩ": When any Black enemy is killed, surviving Black King heals +1 HP per kill
  let martyrHealed = 0;
  if (nonKingKills > 0 && !blackKingDefeated && gs.blackCards.includes('martyr-zealot')) {
    const zealotStacks = gs.blackCards.filter((c) => c === 'martyr-zealot').length;
    const healTotal = nonKingKills * zealotStacks;
    for (const enemy of surviving) {
      if (enemy.type === 'k' && enemy.hp < enemy.maxHp) {
        const before = enemy.hp;
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + healTotal);
        martyrHealed += enemy.hp - before;
      }
    }
  }

  // "Thu Hồi Vỏ Đạn": +2 reserve shells per kill (otherwise reserve stays as-is)
  const reserveGained = hasScavenger ? killsDelta * 2 : 0;
  let nextReserve = Math.min(gs.reserveMax, gs.reserve + reserveGained);

  // "Lớp Giáp Gai": Close-range shot (1 tile) costs 1 shell from reserve
  let thornsLost = 0;
  if (hasThorns && closeRangeHit && nextReserve > 0) {
    nextReserve = Math.max(0, nextReserve - 1);
    thornsLost = 1;
  }

  // "Giật Lùi Chiến Thuật": Push White King 1 tile opposite the shot direction if empty & safe
  let nextKingSq = gs.kingSq;
  let didRecoil = false;
  if (hasRecoil && !blackKingDefeated) {
    const backDr = Math.round(-Math.sin(preview.baseAngle));
    const backDc = Math.round(-Math.cos(preview.baseAngle));
    const recR = kr + backDr;
    const recC = kc + backDc;
    if ((backDr !== 0 || backDc !== 0) && recR >= 0 && recR < 8 && recC >= 0 && recC < 8) {
      const candidateSq = toSquare(recR, recC);
      const occupiedBySurvivor = surviving.some((e) => e.sq === candidateSq);
      if (!occupiedBySurvivor) {
        const attackedAtCandidate = getEnemyAttackedSquares({
          ...gs,
          kingSq: candidateSq,
          enemies: surviving,
        });
        if (!attackedAtCandidate.has(candidateSq)) {
          nextKingSq = candidateSq;
          didRecoil = true;
        }
      }
    }
  }

  const totalHits = Array.from(damageMap.values()).reduce((a, b) => a + b, 0);
  const clampedTargetSq = toSquare(
    Math.max(0, Math.min(7, Math.floor(resolved.toY))),
    Math.max(0, Math.min(7, Math.floor(resolved.toX)))
  );

  // "Bắn Xong Chạy": Grant 1 bonus move immediately after killing a Black piece
  const triggerRunAndGun = !blackKingDefeated && hasRunAndGun && killsDelta > 0;

  let bannerMsg =
    killsDelta > 0
      ? reserveGained > 0
        ? `ĐOÀNG! Hạ ${killsDelta} quân (+${reserveGained} đạn dự trữ)!`
        : `ĐOÀNG! Hạ ${killsDelta} quân Đen!`
      : totalHits > 0
        ? `ĐOÀNG! Găm ${totalHits} sát thương vào quân Đen.`
        : 'ĐOÀNG! Phát bắn trượt mục tiêu — di chuyển để nạp lại đạn!';

  if (didRecoil) bannerMsg += ' ↩️ Giật lùi an toàn!';
  if (thornsLost > 0) bannerMsg += ' 🌵 Giáp Gai (-1 đạn dự trữ)!';
  if (kamikazeTriggered) bannerMsg += ' 💥 Tốt Cảm Tử nổ (-1 lượt nạp đạn)!';
  if (martyrHealed > 0) bannerMsg += ` (Tử Sĩ: Vua Đen hồi +${martyrHealed} HP!)`;
  if (triggerRunAndGun) bannerMsg += ' 💨 Bắn Xong Chạy: Di chuyển thêm 1 lượt!';

  const afterShot: ShotgunKingState = {
    ...gs,
    kingSq: nextKingSq,
    chamber: gs.chamber - 1,
    reserve: nextReserve,
    reloadSkipTurns: gs.reloadSkipTurns + (kamikazeTriggered ? 1 : 0),
    enemies: surviving,
    kills: gs.kills + killsDelta,
    score: gs.score + scoreDelta,
    turnCount: gs.turnCount + 1,
    freeMoveActive: triggerRunAndGun,
    knightJumpCooldown: Math.max(0, gs.knightJumpCooldown - 1),
    lastBlastSquares: preview.blastSquares,
    lastPelletLines: preview.pelletLines,
    lastShotFrom: gs.kingSq,
    lastShotTo: typeof aimTarget === 'number' ? aimTarget : clampedTargetSq,
    lastShotAngle: preview.baseAngle,
    lastHits,
    shotSeq: gs.shotSeq + 1,
    banner: bannerMsg,
  };

  if (blackKingDefeated) {
    return {
      ...afterShot,
      freeMoveActive: false,
      status: 'upgrade',
      draftOptions: buildDraftOptions(gs.floor, gs.whiteCards, gs.blackCards, gs.kills + killsDelta),
      banner: gs.isBossFloor
        ? `🏆 ĐÃ HẠ BOSS ${gs.bossName ?? 'HẮC ÁM'} (Màn ${gs.floor})! Chọn cặp thẻ nâng cấp cho màn ${gs.floor + 1}.`
        : `Đã hạ Vua Đen Màn ${gs.floor}! Chọn cặp thẻ nâng cấp cho màn ${gs.floor + 1}.`,
    };
  }

  if (triggerRunAndGun) {
    return afterShot;
  }

  return advanceEnemies(afterShot);
}

export function rerollShotgunDraft(gs: ShotgunKingState): ShotgunKingState | null {
  if (gs.status !== 'upgrade' || gs.rerollRemaining <= 0) return null;

  const currentWhite = gs.draftOptions.map((d) => d.white.id);
  const currentBlack = gs.draftOptions.map((d) => d.black.id);

  const nextDrafts = buildDraftOptions(
    gs.floor,
    gs.whiteCards,
    gs.blackCards,
    gs.kills + gs.turnCount + 97,
    { white: currentWhite, black: currentBlack }
  );

  return {
    ...gs,
    rerollRemaining: gs.rerollRemaining - 1,
    draftOptions: nextDrafts,
    banner: '🎲 Đã đổi bộ 2 cặp thẻ mới! Hãy chọn nâng cấp cho màn tiếp theo.',
  };
}

export function applyShotgunDraftPair(
  gs: ShotgunKingState,
  pairId: string
): ShotgunKingState {
  const chosen = gs.draftOptions.find((p) => p.id === pairId) ?? gs.draftOptions[0];
  if (!chosen) {
    return createShotgunFloor(gs.floor + 1);
  }

  let hp = gs.hp;
  const maxHp = gs.maxHp;
  let chamberMax = gs.chamberMax;
  let reserveMax = gs.reserveMax;
  let reloadPerMove = gs.reloadPerMove;
  let firepower = gs.firepower;
  let pelletDamage = gs.pelletDamage;
  let range = gs.range;
  let spreadDeg = gs.spreadDeg;
  let pierce = gs.pierce;

  switch (chosen.white.id) {
    case 'sniper-barrel':
      range = Math.min(8, range + 3);
      spreadDeg = 15;
      break;
    case 'sawed-off':
      firepower += 4;
      spreadDeg = Math.max(spreadDeg, 70);
      range = Math.max(1, range - 1);
      break;
    case 'heavy-lead':
      pelletDamage += 1;
      chamberMax = Math.max(1, chamberMax - 1);
      break;
    case 'armor-piercing':
      pierce += 1;
      break;
    case 'drum-magazine':
      chamberMax += 3;
      reserveMax += 4;
      break;
    case 'rapid-reload':
      reloadPerMove += 1;
      break;
    // Passive / triggered cards checked dynamically via whiteCards:
    case 'explosive-shells':
    case 'incendiary-shells':
    case 'tactical-recoil':
    case 'knight-spirit':
    case 'spatial-jump':
    case 'run-and-gun':
    case 'royal-shield':
    case 'shell-scavenger':
    case 'royal-authority':
      break;
  }

  const bossClearBonusScore = gs.isBossFloor ? 150 : 60;
  if (gs.isBossFloor) {
    hp = Math.min(maxHp, hp + 1);
  }

  return createShotgunFloor(gs.floor + 1, {
    hp,
    maxHp,
    chamberMax,
    reserveMax,
    reloadPerMove,
    firepower,
    pelletDamage,
    range,
    spreadDeg,
    pierce,
    rerollRemaining: gs.rerollRemaining,
    score: gs.score + bossClearBonusScore,
    kills: gs.kills,
    turnCount: gs.turnCount,
    whiteCards: [...gs.whiteCards, chosen.white.id],
    blackCards: [...gs.blackCards, chosen.black.id],
  });
}
