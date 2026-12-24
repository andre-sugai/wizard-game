import { describe, expect, it } from 'vitest';
import { Card, GameConfig } from './types';
import {
  chooseTrump,
  createInitialGame,
  getForbiddenBid,
  getLegalCards,
  startRound,
  submitBid,
} from './wizardEngine';
import { getOracleAdvice } from './oracle';

const suitCard = (suit: 'red' | 'yellow' | 'green' | 'blue', value: number): Card => ({
  id: `${suit}-${value}`,
  kind: 'suit',
  suit,
  value,
});

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Oracle strategy hint engine', () => {
  it('returns null when it is not the human turn', () => {
    const config: GameConfig = {
      playerCount: 4,
      difficulty: 'mago',
      forbidEvenBids: false,
      quickMode: true,
      playerName: 'Merlin',
    };
    const state = { ...createInitialGame(config, seededRng(1)), currentPlayerIndex: 2 };
    expect(getOracleAdvice(state)).toBeNull();
  });

  it('recommends strongest suit during CHOOSE_TRUMP', () => {
    const config: GameConfig = {
      playerCount: 4,
      difficulty: 'mago',
      forbidEvenBids: false,
      quickMode: true,
      playerName: 'Merlin',
    };
    let state = createInitialGame(config, seededRng(2));
    state = {
      ...state,
      phase: 'CHOOSE_TRUMP',
      dealerIndex: 0,
      currentPlayerIndex: 0,
      players: state.players.map((p, idx) =>
        idx === 0 ? { ...p, hand: [suitCard('green', 13), suitCard('green', 11), suitCard('red', 2)] } : p,
      ),
    };
    const advice = getOracleAdvice(state);
    expect(advice?.recommendedSuit).toBe('green');
  });

  it('respects forbidEvenBids during BIDDING', () => {
    const config: GameConfig = {
      playerCount: 4,
      difficulty: 'mago',
      forbidEvenBids: true,
      quickMode: true,
      playerName: 'Merlin',
    };
    let state = startRound(createInitialGame(config, seededRng(3)), 2, 0, seededRng(3));
    if (state.phase === 'CHOOSE_TRUMP') state = chooseTrump(state, 'blue');
    // Players 1, 2, 3 bid first when dealer is 0
    state = submitBid(state, 1, 1);
    state = submitBid(state, 2, 0);
    state = submitBid(state, 3, 1);
    const forbidden = getForbiddenBid(state, 0);
    const advice = getOracleAdvice(state);
    expect(advice?.recommendedBid).toBeDefined();
    expect(advice?.recommendedBid).not.toBe(forbidden);
  });

  it('always recommends a strictly legal card during PLAYING', () => {
    const config: GameConfig = {
      playerCount: 4,
      difficulty: 'mago',
      forbidEvenBids: false,
      quickMode: true,
      playerName: 'Merlin',
    };
    let state = startRound(createInitialGame(config, seededRng(4)), 3, 3, seededRng(4));
    if (state.phase === 'CHOOSE_TRUMP') state = chooseTrump(state, 'red');
    state = {
      ...state,
      phase: 'PLAYING',
      currentPlayerIndex: 0,
      trumpSuit: 'red',
      currentTrick: [{ playerIndex: 3, card: suitCard('blue', 10) }],
      players: state.players.map((p, idx) =>
        idx === 0
          ? {
              ...p,
              bid: 1,
              tricksWon: 0,
              hand: [suitCard('blue', 4), suitCard('red', 12), { id: 'w0', kind: 'wizard', variant: 0 }],
            }
          : p,
      ),
    };
    const legalIds = new Set(getLegalCards(state.players[0].hand, state.currentTrick).map((c) => c.id));
    const advice = getOracleAdvice(state);
    expect(advice?.recommendedCardId).toBeDefined();
    expect(legalIds.has(advice!.recommendedCardId!)).toBe(true);
  });

  it('supports multiplayer seat indexes other than 0', () => {
    const config: GameConfig = {
      playerCount: 4,
      difficulty: 'mago',
      forbidEvenBids: false,
      quickMode: true,
      playerName: 'Merlin',
    };
    let state = createInitialGame(config, seededRng(9));
    state = {
      ...state,
      phase: 'CHOOSE_TRUMP',
      dealerIndex: 2,
      currentPlayerIndex: 2,
      players: state.players.map((p, idx) =>
        idx === 2
          ? {
              ...p,
              isHuman: true,
              hand: [suitCard('yellow', 13), suitCard('yellow', 10), suitCard('blue', 3)],
            }
          : p,
      ),
    };
    expect(getOracleAdvice(state, 0)).toBeNull();
    const advice = getOracleAdvice(state, 2);
    expect(advice?.recommendedSuit).toBe('yellow');
  });

  it('gives bid advice during simultaneous bidding even when currentPlayerIndex is another seat', () => {
    const config: GameConfig = {
      playerCount: 4,
      difficulty: 'mago',
      forbidEvenBids: false,
      quickMode: true,
      playerName: 'Merlin',
    };
    let state = startRound(createInitialGame(config, seededRng(11)), 3, 0, seededRng(11));
    if (state.phase === 'CHOOSE_TRUMP') state = chooseTrump(state, 'blue');
    state = {
      ...state,
      simultaneousBidding: true,
      currentPlayerIndex: 1,
      players: state.players.map((p, idx) =>
        idx === 2
          ? { ...p, isHuman: true, bid: null, hand: [{ id: 'w0', kind: 'wizard', variant: 0 }, suitCard('blue', 12), suitCard('red', 2)] }
          : { ...p, bid: null },
      ),
    };
    const advice = getOracleAdvice(state, 2);
    expect(advice?.recommendedBid).toBeDefined();
    expect(advice!.recommendedBid).toBeGreaterThanOrEqual(0);
    expect(advice!.recommendedBid).toBeLessThanOrEqual(3);
  });
});
