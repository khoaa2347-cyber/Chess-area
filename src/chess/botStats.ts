import type { BotElo } from './types';

export type BotOutcome = 'win' | 'loss' | 'draw';

export interface BotDifficultyRecord {
  wins: number;
  losses: number;
  draws: number;
  currentStreak: number;
  bestStreak: number;
  lastPlayedAt: number | null;
}

export type BotStatsMap = Record<BotElo, BotDifficultyRecord>;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export const BOT_STATS_STORAGE_KEY = 'vuaco_bot_stats_v1';
export const BOT_ELOS: BotElo[] = [150, 600, 1200, 2000];

function createEmptyRecord(): BotDifficultyRecord {
  return {
    wins: 0,
    losses: 0,
    draws: 0,
    currentStreak: 0,
    bestStreak: 0,
    lastPlayedAt: null,
  };
}

export function createEmptyBotStats(): BotStatsMap {
  return {
    150: createEmptyRecord(),
    600: createEmptyRecord(),
    1200: createEmptyRecord(),
    2000: createEmptyRecord(),
  };
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : 0;
}

export function loadBotStats(storage: StorageLike | null = getDefaultStorage()): BotStatsMap {
  const base = createEmptyBotStats();
  if (!storage) return base;

  try {
    const raw = storage.getItem(BOT_STATS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Record<string, Partial<BotDifficultyRecord> | undefined>;
    if (!parsed || typeof parsed !== 'object') return base;

    for (const elo of BOT_ELOS) {
      const entry = parsed[String(elo)];
      if (entry && typeof entry === 'object') {
        base[elo] = {
          wins: sanitizeCount(entry.wins),
          losses: sanitizeCount(entry.losses),
          draws: sanitizeCount(entry.draws),
          currentStreak: sanitizeCount(entry.currentStreak),
          bestStreak: sanitizeCount(entry.bestStreak),
          lastPlayedAt:
            typeof entry.lastPlayedAt === 'number' && Number.isFinite(entry.lastPlayedAt)
              ? entry.lastPlayedAt
              : null,
        };
      }
    }
  } catch {
    return createEmptyBotStats();
  }

  return base;
}

export function saveBotStats(
  stats: BotStatsMap,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(BOT_STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function recordBotOutcome(
  stats: BotStatsMap,
  elo: BotElo,
  outcome: BotOutcome,
  timestamp = Date.now()
): BotStatsMap {
  const prev = stats[elo] ?? createEmptyRecord();
  const nextStreak = outcome === 'win' ? prev.currentStreak + 1 : 0;
  const updated: BotDifficultyRecord = {
    wins: prev.wins + (outcome === 'win' ? 1 : 0),
    losses: prev.losses + (outcome === 'loss' ? 1 : 0),
    draws: prev.draws + (outcome === 'draw' ? 1 : 0),
    currentStreak: nextStreak,
    bestStreak: Math.max(prev.bestStreak, nextStreak),
    lastPlayedAt: timestamp,
  };

  return {
    ...stats,
    [elo]: updated,
  };
}

export function resetBotStats(storage: StorageLike | null = getDefaultStorage()): BotStatsMap {
  const empty = createEmptyBotStats();
  if (storage) {
    try {
      if (storage.removeItem) {
        storage.removeItem(BOT_STATS_STORAGE_KEY);
      } else {
        storage.setItem(BOT_STATS_STORAGE_KEY, JSON.stringify(empty));
      }
    } catch {
      // Ignore storage errors
    }
  }
  return empty;
}

export interface BotStatsSummary {
  totalGames: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
}

export function getDifficultyTotalGames(rec: BotDifficultyRecord): number {
  return rec.wins + rec.losses + rec.draws;
}

export function getDifficultyWinRate(rec: BotDifficultyRecord): number {
  const total = getDifficultyTotalGames(rec);
  if (total === 0) return 0;
  return Math.round((rec.wins / total) * 100);
}

export function summarizeBotStats(stats: BotStatsMap): BotStatsSummary {
  let wins = 0;
  let losses = 0;
  let draws = 0;
  for (const elo of BOT_ELOS) {
    const rec = stats[elo];
    if (!rec) continue;
    wins += rec.wins;
    losses += rec.losses;
    draws += rec.draws;
  }
  const totalGames = wins + losses + draws;
  const winRate = totalGames === 0 ? 0 : Math.round((wins / totalGames) * 100);
  return { totalGames, wins, losses, draws, winRate };
}
