import { Card, GameState, PlayedCard, SUITS, Suit } from './types';
import {
  evaluateTrickWinner,
  getForbiddenBid,
  getLedSuit,
  getLegalCards,
} from './wizardEngine';

/**
 * Picks the strongest suit for a Wizard-flipped trump choice.
 */
export function chooseAITrump(hand: Card[]): Suit {
  let bestSuit: Suit = 'blue';
  let bestScore = -1;

  for (const suit of SUITS) {
    let score = 0;
    for (const card of hand) {
      if (card.kind === 'suit' && card.suit === suit) {
        score += 2.5 + card.value * 0.45;
        if (card.value >= 11) score += 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestSuit = suit;
    }
  }
  return bestSuit;
}

/**
 * Estimates an AI player's bid using card strength, round length, trump suit,
 * player count, difficulty, and table bidding context.
 */
export function chooseAIBid(
  state: GameState,
  playerIndex: number,
  rng: () => number = Math.random,
): number {
  const player = state.players[playerIndex];
  const { hand } = player;
  const { trumpSuit, round, config } = state;
  const playerCount = state.players.length;
  const difficulty = config.difficulty;

  let expectedTricks = 0;
  const suitCounts: Record<Suit, number> = { red: 0, yellow: 0, green: 0, blue: 0 };

  for (const card of hand) {
    if (card.kind === 'suit') {
      suitCounts[card.suit] += 1;
    }
  }

  const playerFactor = 4 / playerCount;

  for (const card of hand) {
    if (card.kind === 'wizard') {
      expectedTricks += 0.96;
    } else if (card.kind === 'jester') {
      expectedTricks += 0;
    } else if (trumpSuit !== null && card.suit === trumpSuit) {
      // High trumps are very reliable; low trumps gain value when players have short suits
      if (card.value >= 11) {
        expectedTricks += 0.85 * Math.min(1.1, 0.88 + playerFactor * 0.12);
      } else if (card.value >= 8) {
        expectedTricks += 0.62 * Math.min(1.15, 0.82 + playerFactor * 0.18);
      } else if (card.value >= 5) {
        expectedTricks += 0.38 * Math.min(1.2, 0.78 + playerFactor * 0.22);
      } else {
        expectedTricks += 0.18;
      }
    } else {
      // Off-suit cards
      const trumpPenalty = trumpSuit === null ? 1.25 : 0.92;
      const roundScale = round <= 3 ? 1.15 : round >= 10 ? 0.82 : 1.0;
      if (card.value === 13) {
        expectedTricks += 0.72 * playerFactor * trumpPenalty * roundScale;
      } else if (card.value === 12) {
        expectedTricks += 0.52 * playerFactor * trumpPenalty * roundScale;
      } else if (card.value === 11) {
        expectedTricks += 0.32 * playerFactor * trumpPenalty * roundScale;
      } else if (card.value === 10 && trumpSuit === null) {
        expectedTricks += 0.22 * playerFactor;
      }
    }
  }

  // Slight bonus for void suits when holding trumps in mid/late rounds
  if (trumpSuit !== null && round >= 4 && suitCounts[trumpSuit] >= 1) {
    const voidSuits = SUITS.filter((s) => s !== trumpSuit && suitCounts[s] === 0).length;
    expectedTricks += Math.min(voidSuits * 0.25, suitCounts[trumpSuit] * 0.35);
  }

  // Difficulty adjustments
  if (difficulty === 'aprendiz') {
    const noise = (rng() - 0.5) * 1.4;
    expectedTricks += noise;
  } else if (difficulty === 'arquimago') {
    // Consider how many tricks have already been bid around the table
    const othersBidSum = state.players.reduce(
      (sum, p, idx) => (idx !== playerIndex && p.bid !== null ? sum + p.bid : sum),
      0,
    );
    const biddersSoFar = state.players.filter((p, idx) => idx !== playerIndex && p.bid !== null).length;
    if (biddersSoFar > 0) {
      const avgSoFar = othersBidSum / biddersSoFar;
      const projectedTotal = avgSoFar * playerCount;
      if (projectedTotal > round + 1.2) {
        expectedTricks -= 0.28;
      } else if (projectedTotal < round - 1.5) {
        expectedTricks += 0.22;
      }
    }
  }

  // Subtle personality bias for bots
  if (!player.isHuman && player.personality) {
    if (player.personality === 'arrojado') {
      expectedTricks += 0.28;
    } else if (player.personality === 'cauteloso') {
      expectedTricks -= 0.25;
    } else if (player.personality === 'blefador') {
      expectedTricks += (rng() - 0.5) * 0.7;
    }
  }

  let bid = Math.max(0, Math.min(round, Math.round(expectedTricks)));
  const forbidden = getForbiddenBid(state, playerIndex);

  if (forbidden !== null && bid === forbidden) {
    const diff = expectedTricks - forbidden;
    if (diff >= 0 && bid + 1 <= round) {
      bid += 1;
    } else if (bid - 1 >= 0) {
      bid -= 1;
    } else {
      bid = Math.min(round, bid + 1);
    }
  }

  return bid;
}

function cardStrengthKey(card: Card, trumpSuit: Suit | null, ledSuit: Suit | null): number {
  if (card.kind === 'jester') return 0;
  if (card.kind === 'wizard') return 100;
  if (trumpSuit !== null && card.suit === trumpSuit) return 50 + card.value;
  if (ledSuit !== null && card.suit === ledSuit) return 20 + card.value;
  return card.value;
}

function wouldCurrentlyWin(
  trick: PlayedCard[],
  candidate: Card,
  playerIndex: number,
  trumpSuit: Suit | null,
): boolean {
  const simulated: PlayedCard[] = [...trick, { playerIndex, card: candidate }];
  return evaluateTrickWinner(simulated, trumpSuit) === playerIndex;
}

/**
 * Selects the best legal card for an AI player based on tricks needed vs remaining.
 */
export function chooseAICard(
  state: GameState,
  playerIndex: number,
  rng: () => number = Math.random,
): Card {
  const player = state.players[playerIndex];
  const legal = getLegalCards(player.hand, state.currentTrick);
  if (legal.length === 1) return legal[0];

  const { trumpSuit, currentTrick, players, trickNumber, round, config } = state;
  const ledSuit = getLedSuit(currentTrick);
  const tricksNeeded = (player.bid ?? 0) - player.tricksWon;
  const tricksRemaining = round - trickNumber + 1;
  const isLastToPlay = currentTrick.length === players.length - 1;
  const isLeading = currentTrick.length === 0;

  // Aprendiz occasionally makes a suboptimal legal pick
  if (config.difficulty === 'aprendiz' && rng() < 0.22) {
    return legal[Math.floor(rng() * legal.length)];
  }

  const wizards = legal.filter((c) => c.kind === 'wizard');
  const jesters = legal.filter((c) => c.kind === 'jester');
  const suitCards = legal.filter((c) => c.kind === 'suit');
  const trumps = trumpSuit ? suitCards.filter((c) => c.suit === trumpSuit) : [];
  const nonTrumps = trumpSuit ? suitCards.filter((c) => c.suit !== trumpSuit) : suitCards;

  const byWeakest = (cards: Card[]) =>
    [...cards].sort((a, b) => cardStrengthKey(a, trumpSuit, ledSuit) - cardStrengthKey(b, trumpSuit, ledSuit));
  const byStrongest = (cards: Card[]) =>
    [...cards].sort((a, b) => cardStrengthKey(b, trumpSuit, ledSuit) - cardStrengthKey(a, trumpSuit, ledSuit));

  // Case 1: AI still NEEDS to win tricks
  if (tricksNeeded > 0) {
    const mustPushHard = tricksNeeded >= tricksRemaining;

    if (isLeading) {
      if (mustPushHard && wizards.length > 0) {
        return wizards[0];
      }
      // Lead highest trump if very strong, otherwise highest non-trump to fish out winners
      const highTrumps = byStrongest(trumps).filter((c) => c.kind === 'suit' && c.value >= 10);
      if (highTrumps.length > 0) return highTrumps[0];
      const highNonTrumps = byStrongest(nonTrumps).filter((c) => c.kind === 'suit' && c.value >= 11);
      if (highNonTrumps.length > 0) return highNonTrumps[0];
      if (wizards.length > 0) return wizards[0];
      if (trumps.length > 0) return byStrongest(trumps)[0];
      if (nonTrumps.length > 0) return byStrongest(nonTrumps)[0];
      return legal[0];
    }

    // Already cards on the table
    const winners = legal.filter((c) => wouldCurrentlyWin(currentTrick, c, playerIndex, trumpSuit));
    const losers = legal.filter((c) => !wouldCurrentlyWin(currentTrick, c, playerIndex, trumpSuit));

    if (winners.length > 0) {
      const nonWizardWinners = winners.filter((c) => c.kind !== 'wizard');
      if (isLastToPlay) {
        // Guaranteed win: use weakest winning card
        if (nonWizardWinners.length > 0) return byWeakest(nonWizardWinners)[0];
        return winners[0];
      }
      // Still players after us
      if (mustPushHard && wizards.length > 0) {
        return wizards[0];
      }
      if (nonWizardWinners.length > 0) {
        const sorted = byWeakest(nonWizardWinners);
        // On Arquimago, play a stronger non-wizard if there's a big danger behind
        if (config.difficulty === 'arquimago' && sorted.length > 1) {
          return sorted[sorted.length - 1];
        }
        return sorted[0];
      }
      return winners[0];
    }

    // Cannot win this trick: dump lowest useless card (save Wizards for later!)
    if (jesters.length > 0) return jesters[0];
    if (nonTrumps.length > 0) return byWeakest(losers.filter((c) => c.kind === 'suit' && c.suit !== trumpSuit))[0] ?? byWeakest(nonTrumps)[0];
    return byWeakest(losers)[0] ?? byWeakest(legal)[0];
  }

  // Case 2: AI does NOT want to win any more tricks (tricksNeeded <= 0)
  if (isLeading) {
    if (jesters.length > 0) return jesters[0];
    if (nonTrumps.length > 0) return byWeakest(nonTrumps)[0];
    if (trumps.length > 0) return byWeakest(trumps)[0];
    return wizards[0] ?? legal[0];
  }

  const losers = legal.filter((c) => !wouldCurrentlyWin(currentTrick, c, playerIndex, trumpSuit));
  if (losers.length > 0) {
    // Prefer shedding highest safe losing suit card (avoid throwing Wizards)
    const suitLosers = losers.filter((c) => c.kind === 'suit');
    if (suitLosers.length > 0) {
      return byStrongest(suitLosers)[0];
    }
    if (jesters.length > 0) return jesters[0];
    return losers[0];
  }

  // Forced to win: play the highest non-wizard card (or wizard) to burn dangerous future winners
  const nonWizardLegal = legal.filter((c) => c.kind !== 'wizard');
  if (nonWizardLegal.length > 0) return byStrongest(nonWizardLegal)[0];
  return legal[0];
}
