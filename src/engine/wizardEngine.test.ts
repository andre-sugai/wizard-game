import { describe, expect, it } from 'vitest';
import { Card, GameConfig, PlayedCard } from './types';
import {
  BOT_NAMES,
  BOT_PERSONALITIES,
  advanceToNextRound,
  calculateRoundScore,
  chooseTrump,
  createDeck,
  createInitialGame,
  evaluateTrickWinner,
  getForbiddenBid,
  getLedSuit,
  getLegalCards,
  getMaxRounds,
  normalizePlayerName,
  playCard,
  resolveTrick,
  selectBotProfiles,
  startRound,
  submitBid,
} from './wizardEngine';
import { chooseAIBid, chooseAICard, chooseAITrump } from './wizardAI';
import { pickBotCardReaction, pickBotTrickReaction } from './botReactions';

const suitCard = (suit: 'red' | 'yellow' | 'green' | 'blue', value: number): Card => ({
  id: `${suit}-${value}`,
  kind: 'suit',
  suit,
  value,
});

const wizardCard = (variant: 0 | 1 | 2 | 3 = 0): Card => ({
  id: `wizard-${variant}`,
  kind: 'wizard',
  variant,
});

const jesterCard = (variant: 0 | 1 | 2 | 3 = 0): Card => ({
  id: `jester-${variant}`,
  kind: 'jester',
  variant,
});

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Wizard deck & round limits', () => {
  it('creates an exact 60-card Wizard deck', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(60);
    expect(deck.filter((c) => c.kind === 'suit')).toHaveLength(52);
    expect(deck.filter((c) => c.kind === 'wizard')).toHaveLength(4);
    expect(deck.filter((c) => c.kind === 'jester')).toHaveLength(4);
    expect(new Set(deck.map((c) => c.id)).size).toBe(60);
  });

  it('computes official max rounds for 3 to 6 players', () => {
    expect(getMaxRounds(3, false)).toBe(20);
    expect(getMaxRounds(4, false)).toBe(15);
    expect(getMaxRounds(5, false)).toBe(12);
    expect(getMaxRounds(6, false)).toBe(10);
    expect(getMaxRounds(4, true)).toBe(5);
  });
});

describe('Legal card rules & led suit', () => {
  it('skips leading Jesters when determining led suit', () => {
    const trick: PlayedCard[] = [
      { playerIndex: 0, card: jesterCard(0) },
      { playerIndex: 1, card: suitCard('green', 7) },
    ];
    expect(getLedSuit(trick)).toBe('green');
  });

  it('returns null led suit when a Wizard leads or follows only Jesters', () => {
    expect(getLedSuit([{ playerIndex: 0, card: wizardCard(0) }])).toBeNull();
    expect(
      getLedSuit([
        { playerIndex: 0, card: jesterCard(0) },
        { playerIndex: 1, card: wizardCard(1) },
        { playerIndex: 2, card: suitCard('red', 13) },
      ]),
    ).toBeNull();
    expect(
      getLedSuit([
        { playerIndex: 0, card: jesterCard(0) },
        { playerIndex: 1, card: jesterCard(1) },
      ]),
    ).toBeNull();
  });

  it('forces following led suit while always allowing Wizards and Jesters', () => {
    const hand = [
      suitCard('blue', 4),
      suitCard('red', 12),
      wizardCard(0),
      jesterCard(0),
    ];
    const trick: PlayedCard[] = [{ playerIndex: 0, card: suitCard('blue', 9) }];
    const legal = getLegalCards(hand, trick).map((c) => c.id);
    expect(legal).toEqual(['blue-4', 'wizard-0', 'jester-0']);
  });

  it('allows any card when player is void in the led suit', () => {
    const hand = [suitCard('yellow', 3), suitCard('red', 12)];
    const trick: PlayedCard[] = [{ playerIndex: 0, card: suitCard('blue', 9) }];
    expect(getLegalCards(hand, trick)).toHaveLength(2);
  });
});

describe('Trick winner resolution', () => {
  it('gives victory to the FIRST Wizard played when multiple Wizards appear', () => {
    const trick: PlayedCard[] = [
      { playerIndex: 0, card: suitCard('red', 13) },
      { playerIndex: 1, card: wizardCard(0) },
      { playerIndex: 2, card: wizardCard(1) },
      { playerIndex: 3, card: suitCard('blue', 13) },
    ];
    expect(evaluateTrickWinner(trick, 'red')).toBe(1);
  });

  it('gives victory to the FIRST Jester when all players play Jesters', () => {
    const trick: PlayedCard[] = [
      { playerIndex: 2, card: jesterCard(0) },
      { playerIndex: 3, card: jesterCard(1) },
      { playerIndex: 0, card: jesterCard(2) },
      { playerIndex: 1, card: jesterCard(3) },
    ];
    expect(evaluateTrickWinner(trick, 'green')).toBe(2);
  });

  it('lets highest trump beat any higher led-suit card', () => {
    const trick: PlayedCard[] = [
      { playerIndex: 0, card: suitCard('blue', 13) },
      { playerIndex: 1, card: suitCard('green', 1) },
      { playerIndex: 2, card: suitCard('green', 4) },
      { playerIndex: 3, card: suitCard('red', 13) },
    ];
    expect(evaluateTrickWinner(trick, 'green')).toBe(2);
  });

  it('resolves by highest led suit when no trump is active or played', () => {
    const trick: PlayedCard[] = [
      { playerIndex: 0, card: jesterCard(0) },
      { playerIndex: 1, card: suitCard('yellow', 5) },
      { playerIndex: 2, card: suitCard('red', 13) },
      { playerIndex: 3, card: suitCard('yellow', 11) },
    ];
    expect(evaluateTrickWinner(trick, null)).toBe(3);
  });
});

describe('Scoring & tournament bidding rule', () => {
  it('calculates exact and missed bids according to original Wizard rules', () => {
    expect(calculateRoundScore(0, 0)).toBe(20);
    expect(calculateRoundScore(1, 1)).toBe(30);
    expect(calculateRoundScore(4, 4)).toBe(60);
    expect(calculateRoundScore(2, 0)).toBe(-20);
    expect(calculateRoundScore(1, 4)).toBe(-30);
  });

  it('enforces forbidden dealer bid when forbidEvenBids is enabled', () => {
    const config: GameConfig = {
      playerCount: 4,
      difficulty: 'mago',
      forbidEvenBids: true,
      quickMode: true,
      playerName: 'Teste',
    };
    let state = createInitialGame(config, seededRng(10));
    state = startRound(state, 3, 3, seededRng(10));
    if (state.phase === 'CHOOSE_TRUMP') {
      state = chooseTrump(state, 'blue');
    }
    // Order: 0, 1, 2, then dealer 3
    state = submitBid(state, 0, 1);
    state = submitBid(state, 1, 0);
    state = submitBid(state, 2, 1);
    expect(getForbiddenBid(state, 3)).toBe(1);

    // Forbidden bid should be ignored
    const rejected = submitBid(state, 3, 1);
    expect(rejected.phase).toBe('BIDDING');
    expect(rejected.players[3].bid).toBeNull();

    // Valid bid should advance to PLAYING
    const accepted = submitBid(state, 3, 2);
    expect(accepted.phase).toBe('PLAYING');
    expect(accepted.players[3].bid).toBe(2);
  });

  it('handles no-trump on the final round when all 60 cards are dealt', () => {
    const config: GameConfig = {
      playerCount: 4,
      difficulty: 'mago',
      forbidEvenBids: false,
      quickMode: false,
      playerName: 'Teste',
    };
    const base = createInitialGame(config, seededRng(42));
    const finalRound = startRound(base, 15, 0, seededRng(42));
    expect(finalRound.trumpCard).toBeNull();
    expect(finalRound.trumpSuit).toBeNull();
    expect(finalRound.phase).toBe('BIDDING');
    expect(finalRound.players.every((p) => p.hand.length === 15)).toBe(true);
  });
});

describe('Full 15-round 4-player AI simulation', () => {
  it('completes a full official game cleanly to GAME_OVER with valid scoring', () => {
    const rng = seededRng(20261222);
    const config: GameConfig = {
      playerCount: 4,
      difficulty: 'arquimago',
      forbidEvenBids: true,
      quickMode: false,
      playerName: 'Hero',
    };

    let state = createInitialGame(config, rng);
    let safety = 0;

    while (state.phase !== 'GAME_OVER') {
      safety += 1;
      expect(safety).toBeLessThan(2000);

      if (state.phase === 'CHOOSE_TRUMP') {
        const suit = chooseAITrump(state.players[state.dealerIndex].hand);
        state = chooseTrump(state, suit);
      } else if (state.phase === 'BIDDING') {
        const idx = state.currentPlayerIndex;
        const bid = chooseAIBid(state, idx, rng);
        expect(bid).not.toBe(getForbiddenBid(state, idx));
        const next = submitBid(state, idx, bid);
        expect(next.players[idx].bid).toBe(bid);
        state = next;
      } else if (state.phase === 'PLAYING') {
        const idx = state.currentPlayerIndex;
        const card = chooseAICard(state, idx, rng);
        const next = playCard(state, idx, card.id);
        expect(next).not.toBe(state);
        state = next;
      } else if (state.phase === 'TRICK_RESULT') {
        state = resolveTrick(state);
      } else if (state.phase === 'ROUND_SUMMARY') {
        state = advanceToNextRound(state, rng);
      }
    }

    expect(state.history).toHaveLength(15);
    for (let p = 0; p < 4; p += 1) {
      const summed = state.history.reduce((acc, entry) => acc + entry.roundPoints[p], 0);
      expect(state.players[p].score).toBe(summed);
    }
    // Check total tricks per round equals round number
    for (const entry of state.history) {
      const totalTricks = entry.tricksWon.reduce((a, b) => a + b, 0);
      expect(totalTricks).toBe(entry.round);
    }
  });
});

describe('Bot name randomization & deduplication', () => {
  it('includes the core names inside a varied pool', () => {
    expect(BOT_NAMES.length).toBeGreaterThanOrEqual(12);
    expect(BOT_NAMES).toContain('Kai');
    expect(BOT_NAMES).toContain('André');
    expect(BOT_NAMES).toContain('Deborah');
    expect(BOT_NAMES).toContain('Maíra');
  });

  it('never duplicates the human name (ignoring case, spaces, and accents) and keeps bot names/avatars unique', () => {
    const humanNames = ['Kai', 'kai', '  André  ', 'Andre', 'Maira', 'deborah'];

    for (const humanName of humanNames) {
      const normalizedHuman = normalizePlayerName(humanName);
      for (let seed = 1; seed <= 10; seed += 1) {
        const profiles = selectBotProfiles(5, humanName, seededRng(seed * 97));
        expect(profiles).toHaveLength(5);

        const normalizedBotNames = profiles.map((p) => normalizePlayerName(p.name));
        expect(normalizedBotNames).not.toContain(normalizedHuman);
        expect(new Set(normalizedBotNames).size).toBe(5);
        expect(new Set(profiles.map((p) => p.avatarId)).size).toBe(5);
      }
    }
  });

  it('produces varied bot name combinations across different seeds in 4-player games', () => {
    const seenLineups = new Set<string>();
    for (let seed = 1; seed <= 12; seed += 1) {
      const state = createInitialGame(
        {
          playerCount: 4,
          difficulty: 'mago',
          forbidEvenBids: false,
          quickMode: true,
          playerName: 'Kai',
        },
        seededRng(seed * 31337),
      );
      const bots = state.players.slice(1);
      expect(bots).toHaveLength(3);
      expect(bots.map((b) => normalizePlayerName(b.name))).not.toContain('kai');
      seenLineups.add(bots.map((b) => b.name).join(','));
    }
    expect(seenLineups.size).toBeGreaterThan(1);
  });

  it('assigns valid personalities to bots and produces personality-specific reactions and legal bids', () => {
    const rng = seededRng(1234);
    const state = createInitialGame(
      {
        playerCount: 4,
        difficulty: 'mago',
        forbidEvenBids: false,
        quickMode: true,
        playerName: 'André',
      },
      rng,
    );

    const bots = state.players.slice(1);
    expect(bots.every((b) => b.personality && BOT_PERSONALITIES.includes(b.personality))).toBe(true);
    expect(new Set(bots.map((b) => b.personality)).size).toBe(3);

    const botWithWizard = {
      ...state,
      players: state.players.map((p, idx) =>
        idx === 1 ? { ...p, personality: 'blefador' as const, bid: 2, tricksWon: 2 } : p,
      ),
    };
    const cardLine = pickBotCardReaction(botWithWizard, botWithWizard, 1, wizardCard(0), () => 0);
    expect(cardLine).toBe('Surpresa!');

    const trickLine = pickBotTrickReaction(botWithWizard, 1, () => 0);
    expect(trickLine).toEqual({ playerId: 1, text: 'Caiu no blefe!' });

    const bid = chooseAIBid(botWithWizard, 1, () => 0.5);
    expect(bid).toBeGreaterThanOrEqual(0);
    expect(bid).toBeLessThanOrEqual(botWithWizard.round);
  });
});
