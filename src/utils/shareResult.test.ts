import { describe, expect, it } from 'vitest';
import { PlayerState, RoundHistoryEntry } from '../engine/types';
import { formatMatchResultText } from './shareResult';

const players: PlayerState[] = [
  { id: 0, name: 'André', isHuman: true, avatarId: 'hero', hand: [], bid: null, tricksWon: 0, score: 90 },
  { id: 1, name: 'Kai', isHuman: true, avatarId: 'bot-lyra', hand: [], bid: null, tricksWon: 0, score: 130 },
  { id: 2, name: 'Deborah', isHuman: true, avatarId: 'bot-morgana', hand: [], bid: null, tricksWon: 0, score: 60 },
  { id: 3, name: 'Maíra', isHuman: false, avatarId: 'bot-bram', hand: [], bid: null, tricksWon: 0, score: 40 },
];

const history: RoundHistoryEntry[] = [
  {
    round: 1,
    trumpSuit: 'red',
    bids: [1, 1, 0, 1],
    tricksWon: [1, 1, 0, 0],
    roundPoints: [30, 30, 20, -10],
    cumulativeScores: [30, 30, 20, -10],
  },
  {
    round: 2,
    trumpSuit: 'blue',
    bids: [1, 2, 1, 1],
    tricksWon: [0, 2, 1, 0],
    roundPoints: [-10, 40, 30, -10],
    cumulativeScores: [20, 70, 50, -20],
  },
];

describe('formatMatchResultText', () => {
  it('ordena o pódio com medalhas, apostas exatas e tags de modo', () => {
    const text = formatMatchResultText({
      players,
      history,
      maxRounds: 5,
      quickMode: true,
      forbidEvenBids: true,
      isOnline: true,
      shareUrl: 'https://wizard-jogo.netlify.app/?sala=79MU',
    });

    expect(text).toContain('Online');
    expect(text).toContain('Rápida (5 rod.)');
    expect(text).toContain('Torneio');
    expect(text).toContain('🥇 *Kai* — 130 pt (2/5 exatas)');
    expect(text).toContain('🥈 André — 90 pt (1/5 exatas)');
    expect(text).toContain('🥉 Deborah — 60 pt (2/5 exatas)');
    expect(text).toContain('4º Maíra — 40 pt (0/5 exatas)');
    expect(text).toContain('Jogue em: https://wizard-jogo.netlify.app/');
    expect(text).not.toContain('sala=79MU');
  });
});
