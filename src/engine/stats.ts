import { Difficulty } from './types';

export const STATS_STORAGE_KEY = 'wizard16bit_stats_v1';
const MAX_HISTORY = 12;

export interface MatchRecord {
  id: number;
  dateIso: string;
  score: number;
  rank: number;
  playerCount: number;
  maxRounds: number;
  exactBids: number;
  difficulty: Difficulty;
  forbidEvenBids: boolean;
}

export interface PlayerStats {
  gamesPlayed: number;
  wins: number;
  highScore: number;
  roundsPlayed: number;
  exactBids: number;
  currentExactStreak: number;
  bestExactStreak: number;
  unlockedAchievements: string[];
  recentMatches: MatchRecord[];
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'first_match',
    title: 'Estreia na Taverna',
    description: 'Complete sua primeira partida.',
  },
  {
    id: 'first_win',
    title: 'Campeão da Mesa',
    description: 'Vença uma partida contra o computador.',
  },
  {
    id: 'prophet_3',
    title: 'Vidente',
    description: 'Acerte 3 apostas exatas seguidas.',
  },
  {
    id: 'prophet_5',
    title: 'Profeta Arcano',
    description: 'Acerte 5 apostas exatas seguidas.',
  },
  {
    id: 'zero_master',
    title: 'Mestre do Zero',
    description: 'Acerte aposta 0 em uma rodada 4 ou maior.',
  },
  {
    id: 'high_roller',
    title: 'Lenda de Ouro',
    description: 'Faça 200 pontos ou mais em uma partida.',
  },
  {
    id: 'archmage_win',
    title: 'Além do Arquimago',
    description: 'Vença uma partida no nível Arquimago.',
  },
  {
    id: 'tournament_win',
    title: 'Alma de Torneio',
    description: 'Vença com a Regra de torneio ativada.',
  },
] as const;

export function createEmptyStats(): PlayerStats {
  return {
    gamesPlayed: 0,
    wins: 0,
    highScore: 0,
    roundsPlayed: 0,
    exactBids: 0,
    currentExactStreak: 0,
    bestExactStreak: 0,
    unlockedAchievements: [],
    recentMatches: [],
  };
}

export function loadStats(): PlayerStats {
  if (typeof window === 'undefined') return createEmptyStats();
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return createEmptyStats();
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      gamesPlayed: Number(parsed.gamesPlayed) || 0,
      wins: Number(parsed.wins) || 0,
      highScore: Number(parsed.highScore) || 0,
      roundsPlayed: Number(parsed.roundsPlayed) || 0,
      exactBids: Number(parsed.exactBids) || 0,
      currentExactStreak: Number(parsed.currentExactStreak) || 0,
      bestExactStreak: Number(parsed.bestExactStreak) || 0,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements.filter((id): id is string => typeof id === 'string')
        : [],
      recentMatches: Array.isArray(parsed.recentMatches) ? parsed.recentMatches.slice(0, MAX_HISTORY) : [],
    };
  } catch {
    return createEmptyStats();
  }
}

export function saveStats(stats: PlayerStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

export function resetStats(): PlayerStats {
  const empty = createEmptyStats();
  saveStats(empty);
  return empty;
}

function unlock(
  current: string[],
  candidates: string[],
): { unlockedAchievements: string[]; newlyUnlocked: AchievementDef[] } {
  const set = new Set(current);
  const newlyUnlocked: AchievementDef[] = [];
  for (const id of candidates) {
    if (!set.has(id)) {
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) {
        set.add(id);
        newlyUnlocked.push(def);
      }
    }
  }
  return {
    unlockedAchievements: Array.from(set),
    newlyUnlocked,
  };
}

export function recordRoundOutcome(
  stats: PlayerStats,
  outcome: { round: number; bid: number; tricksWon: number },
): { nextStats: PlayerStats; newlyUnlocked: AchievementDef[] } {
  const isExact = outcome.bid === outcome.tricksWon;
  const currentExactStreak = isExact ? stats.currentExactStreak + 1 : 0;
  const bestExactStreak = Math.max(stats.bestExactStreak, currentExactStreak);

  const candidates: string[] = [];
  if (currentExactStreak >= 3) candidates.push('prophet_3');
  if (currentExactStreak >= 5) candidates.push('prophet_5');
  if (isExact && outcome.bid === 0 && outcome.round >= 4) candidates.push('zero_master');

  const { unlockedAchievements, newlyUnlocked } = unlock(stats.unlockedAchievements, candidates);

  return {
    nextStats: {
      ...stats,
      roundsPlayed: stats.roundsPlayed + 1,
      exactBids: stats.exactBids + (isExact ? 1 : 0),
      currentExactStreak,
      bestExactStreak,
      unlockedAchievements,
    },
    newlyUnlocked,
  };
}

export function recordMatchCompletion(
  stats: PlayerStats,
  match: {
    score: number;
    rank: number;
    playerCount: number;
    maxRounds: number;
    exactBids: number;
    difficulty: Difficulty;
    forbidEvenBids: boolean;
    dateIso?: string;
    id?: number;
  },
): { nextStats: PlayerStats; newlyUnlocked: AchievementDef[] } {
  const isWin = match.rank === 1;
  const candidates: string[] = ['first_match'];
  if (isWin) candidates.push('first_win');
  if (match.score >= 200) candidates.push('high_roller');
  if (isWin && match.difficulty === 'arquimago') candidates.push('archmage_win');
  if (isWin && match.forbidEvenBids) candidates.push('tournament_win');

  const { unlockedAchievements, newlyUnlocked } = unlock(stats.unlockedAchievements, candidates);

  const record: MatchRecord = {
    id: match.id ?? Date.now(),
    dateIso: match.dateIso ?? new Date().toISOString(),
    score: match.score,
    rank: match.rank,
    playerCount: match.playerCount,
    maxRounds: match.maxRounds,
    exactBids: match.exactBids,
    difficulty: match.difficulty,
    forbidEvenBids: match.forbidEvenBids,
  };

  return {
    nextStats: {
      ...stats,
      gamesPlayed: stats.gamesPlayed + 1,
      wins: stats.wins + (isWin ? 1 : 0),
      highScore: Math.max(stats.highScore, match.score),
      unlockedAchievements,
      recentMatches: [record, ...stats.recentMatches].slice(0, MAX_HISTORY),
    },
    newlyUnlocked,
  };
}

export function getAccuracyPercent(stats: PlayerStats): number {
  if (stats.roundsPlayed === 0) return 0;
  return Math.round((stats.exactBids / stats.roundsPlayed) * 100);
}
