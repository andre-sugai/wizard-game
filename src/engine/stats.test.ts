import { describe, expect, it } from 'vitest';
import {
  createEmptyStats,
  getAccuracyPercent,
  recordMatchCompletion,
  recordRoundOutcome,
} from './stats';

describe('Stats & achievements engine', () => {
  it('tracks exact bid streaks and unlocks prophet_3, prophet_5 and zero_master', () => {
    let stats = createEmptyStats();

    for (let r = 1; r <= 3; r += 1) {
      const res = recordRoundOutcome(stats, { round: r, bid: 1, tricksWon: 1 });
      stats = res.nextStats;
      if (r === 3) {
        expect(res.newlyUnlocked.map((a) => a.id)).toContain('prophet_3');
      }
    }

    const r4 = recordRoundOutcome(stats, { round: 4, bid: 0, tricksWon: 0 });
    stats = r4.nextStats;
    expect(r4.newlyUnlocked.map((a) => a.id)).toContain('zero_master');
    expect(stats.currentExactStreak).toBe(4);

    const r5 = recordRoundOutcome(stats, { round: 5, bid: 2, tricksWon: 2 });
    stats = r5.nextStats;
    expect(r5.newlyUnlocked.map((a) => a.id)).toContain('prophet_5');
    expect(stats.bestExactStreak).toBe(5);
    expect(getAccuracyPercent(stats)).toBe(100);

    // Missed bid resets current streak but keeps best streak
    const r6 = recordRoundOutcome(stats, { round: 6, bid: 2, tricksWon: 1 });
    stats = r6.nextStats;
    expect(stats.currentExactStreak).toBe(0);
    expect(stats.bestExactStreak).toBe(5);
    expect(getAccuracyPercent(stats)).toBe(83);
  });

  it('records match completions and unlocks win/difficulty/tournament/high-score medals once', () => {
    let stats = createEmptyStats();

    const first = recordMatchCompletion(stats, {
      score: 240,
      rank: 1,
      playerCount: 4,
      maxRounds: 15,
      exactBids: 9,
      difficulty: 'arquimago',
      forbidEvenBids: true,
      id: 1,
      dateIso: '2026-12-23T00:00:00.000Z',
    });
    stats = first.nextStats;
    const ids = first.newlyUnlocked.map((a) => a.id);
    expect(ids).toContain('first_match');
    expect(ids).toContain('first_win');
    expect(ids).toContain('high_roller');
    expect(ids).toContain('archmage_win');
    expect(ids).toContain('tournament_win');
    expect(stats.highScore).toBe(240);
    expect(stats.wins).toBe(1);
    expect(stats.recentMatches).toHaveLength(1);

    // Second matching win should not re-unlock existing achievements
    const second = recordMatchCompletion(stats, {
      score: 210,
      rank: 1,
      playerCount: 4,
      maxRounds: 15,
      exactBids: 8,
      difficulty: 'arquimago',
      forbidEvenBids: true,
      id: 2,
      dateIso: '2026-12-23T00:10:00.000Z',
    });
    expect(second.newlyUnlocked).toHaveLength(0);
    expect(second.nextStats.highScore).toBe(240);
    expect(second.nextStats.gamesPlayed).toBe(2);
    expect(second.nextStats.recentMatches).toHaveLength(2);
  });
});
