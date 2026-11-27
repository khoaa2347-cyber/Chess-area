import type { ShotgunGameEndResult } from './shotgunKing';

export type ShotgunBadgeId =
  | 'first-blood'
  | 'floor-clearer'
  | 'king-slayer'
  | 'speed-assassin'
  | 'sharpshooter';

export interface ShotgunBadge {
  id: ShotgunBadgeId;
  name: string;
  description: string;
}

export const SHOTGUN_BADGES: Record<ShotgunBadgeId, ShotgunBadge> = {
  'first-blood': {
    id: 'first-blood',
    name: 'Phát Súng Đầu Tiên',
    description: 'Hạ ít nhất 3 quân Đen trong một lượt chơi Shotgun King.',
  },
  'floor-clearer': {
    id: 'floor-clearer',
    name: 'Công Phá Màn 3',
    description: 'Đặt chân tới Màn 3 trở lên trong chế độ Vô Hạn.',
  },
  'king-slayer': {
    id: 'king-slayer',
    name: 'Chinh Phục Boss 5',
    description: 'Đánh bại Boss Màn 5 và tiến vào Màn 6.',
  },
  'speed-assassin': {
    id: 'speed-assassin',
    name: 'Sát Thủ Tốc Độ',
    description: 'Vượt qua Boss Màn 5 trong 45 lượt trở xuống.',
  },
  sharpshooter: {
    id: 'sharpshooter',
    name: 'Bậc Thầy Thiện Xạ',
    description: 'Hạ từ 12 quân Đen trở lên trong một lần chinh chiến.',
  },
};

export interface ShotgunMetaStats {
  runsPlayed: number;
  wins: number;
  highScore: number;
  bestFloor: number;
  totalKills: number;
  coins: number;
  unlockedBadges: ShotgunBadgeId[];
  bestTurnsWin: number | null;
  lastUpdatedAt: number | null;
}

export interface ShotgunRunReward {
  runScore: number;
  earnedCoins: number;
  isNewHighScore: boolean;
  newlyUnlockedBadges: ShotgunBadge[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export const SHOTGUN_STATS_STORAGE_KEY = 'vuaco_shotgun_stats_v1';

export function createEmptyShotgunStats(): ShotgunMetaStats {
  return {
    runsPlayed: 0,
    wins: 0,
    highScore: 0,
    bestFloor: 0,
    totalKills: 0,
    coins: 0,
    unlockedBadges: [],
    bestTurnsWin: null,
    lastUpdatedAt: null,
  };
}

function getBrowserStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadShotgunStats(storage?: StorageLike): ShotgunMetaStats {
  const target = getBrowserStorage(storage);
  const base = createEmptyShotgunStats();
  if (!target) return base;

  try {
    const raw = target.getItem(SHOTGUN_STATS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<ShotgunMetaStats> | null;
    if (!parsed || typeof parsed !== 'object') return base;

    const validBadges = Array.isArray(parsed.unlockedBadges)
      ? parsed.unlockedBadges.filter((id): id is ShotgunBadgeId => id in SHOTGUN_BADGES)
      : [];

    return {
      runsPlayed: typeof parsed.runsPlayed === 'number' && parsed.runsPlayed >= 0 ? parsed.runsPlayed : 0,
      wins: typeof parsed.wins === 'number' && parsed.wins >= 0 ? parsed.wins : 0,
      highScore: typeof parsed.highScore === 'number' && parsed.highScore >= 0 ? parsed.highScore : 0,
      bestFloor: typeof parsed.bestFloor === 'number' && parsed.bestFloor >= 0 ? parsed.bestFloor : 0,
      totalKills: typeof parsed.totalKills === 'number' && parsed.totalKills >= 0 ? parsed.totalKills : 0,
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? parsed.coins : 0,
      unlockedBadges: Array.from(new Set(validBadges)),
      bestTurnsWin:
        typeof parsed.bestTurnsWin === 'number' && parsed.bestTurnsWin > 0 ? parsed.bestTurnsWin : null,
      lastUpdatedAt: typeof parsed.lastUpdatedAt === 'number' ? parsed.lastUpdatedAt : null,
    };
  } catch {
    return base;
  }
}

export function saveShotgunStats(stats: ShotgunMetaStats, storage?: StorageLike): void {
  const target = getBrowserStorage(storage);
  if (!target) return;
  try {
    target.setItem(SHOTGUN_STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore quota / private browsing errors safely
  }
}

export function computeShotgunRunScore(result: ShotgunGameEndResult): number {
  const killPoints = Math.max(0, result.kills) * 40;
  const floorPoints = Math.max(0, result.floorReached) * 120;
  const bossBonus = Math.floor(Math.max(0, result.floorReached - 1) / 5) * 250;
  const winBonus = result.isWin ? 300 + Math.max(0, 180 - Math.max(0, result.turnsUsed) * 4) : 0;
  return killPoints + floorPoints + bossBonus + winBonus;
}

export function computeShotgunRunCoins(result: ShotgunGameEndResult): number {
  const killCoins = Math.max(0, result.kills) * 12;
  const floorCoins = Math.max(0, result.floorReached) * 30;
  const bossCoins = Math.floor(Math.max(0, result.floorReached - 1) / 5) * 60;
  const winBonus = result.isWin ? 120 : 0;
  return killCoins + floorCoins + bossCoins + winBonus;
}

export function recordShotgunRun(
  stats: ShotgunMetaStats,
  result: ShotgunGameEndResult,
  now = Date.now()
): { stats: ShotgunMetaStats; reward: ShotgunRunReward } {
  const runScore = computeShotgunRunScore(result);
  const earnedCoins = computeShotgunRunCoins(result);
  const isNewHighScore = runScore > stats.highScore;

  const unlockedSet = new Set<ShotgunBadgeId>(stats.unlockedBadges);
  const newlyUnlockedBadges: ShotgunBadge[] = [];

  const maybeUnlock = (id: ShotgunBadgeId, condition: boolean) => {
    if (condition && !unlockedSet.has(id)) {
      unlockedSet.add(id);
      newlyUnlockedBadges.push(SHOTGUN_BADGES[id]);
    }
  };

  maybeUnlock('first-blood', result.kills >= 3);
  maybeUnlock('floor-clearer', result.floorReached >= 3);
  maybeUnlock('king-slayer', result.floorReached >= 6 || (result.isWin && result.floorReached >= 5));
  maybeUnlock(
    'speed-assassin',
    (result.floorReached >= 6 || result.isWin) && result.turnsUsed > 0 && result.turnsUsed <= 45
  );
  maybeUnlock('sharpshooter', result.kills >= 12);

  const nextBestTurns =
    (result.isWin || result.floorReached >= 6) && result.turnsUsed > 0
      ? stats.bestTurnsWin === null
        ? result.turnsUsed
        : Math.min(stats.bestTurnsWin, result.turnsUsed)
      : stats.bestTurnsWin;

  const nextStats: ShotgunMetaStats = {
    runsPlayed: stats.runsPlayed + 1,
    wins: stats.wins + (result.isWin || result.floorReached >= 6 ? 1 : 0),
    highScore: Math.max(stats.highScore, runScore),
    bestFloor: Math.max(stats.bestFloor, result.floorReached),
    totalKills: stats.totalKills + Math.max(0, result.kills),
    coins: stats.coins + earnedCoins,
    unlockedBadges: Array.from(unlockedSet),
    bestTurnsWin: nextBestTurns,
    lastUpdatedAt: now,
  };

  return {
    stats: nextStats,
    reward: {
      runScore,
      earnedCoins,
      isNewHighScore,
      newlyUnlockedBadges,
    },
  };
}
