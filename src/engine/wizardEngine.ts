import {
  BotPersonality,
  Card,
  GameConfig,
  GameState,
  PlayedCard,
  PlayerState,
  RoundHistoryEntry,
  SUITS,
  SUIT_INFO,
  Suit,
} from './types';

export const BOT_PERSONALITIES: readonly BotPersonality[] = [
  'arrojado',
  'cauteloso',
  'blefador',
] as const;

export const BOT_AVATAR_IDS = [
  'bot-lyra',
  'bot-morgana',
  'bot-bram',
  'bot-aldric',
  'bot-thorin',
] as const;

export const BOT_NAMES = [
  'Kai',
  'André',
  'Deborah',
  'Maíra',
  'Aldric',
  'Thorin',
  'Lyra',
  'Morgana',
  'Bram',
  'Sofia',
  'Lucas',
  'Helena',
  'Rafael',
  'Clara',
] as const;

export const BOT_ROSTER = BOT_NAMES.map((name, index) => ({
  name,
  avatarId: BOT_AVATAR_IDS[index % BOT_AVATAR_IDS.length],
}));

export function normalizePlayerName(name: string): string {
  return name
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function shuffleItems<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function selectBotProfiles(
  botCount: number,
  humanName: string,
  rng: () => number = Math.random,
): { name: string; avatarId: string; personality: BotPersonality }[] {
  const normalizedHuman = normalizePlayerName(humanName);
  const availableNames = BOT_NAMES.filter((name) => normalizePlayerName(name) !== normalizedHuman);
  const shuffledNames = shuffleItems(availableNames, rng);
  const shuffledAvatars = shuffleItems(BOT_AVATAR_IDS, rng);
  const shuffledPersonalities = shuffleItems(BOT_PERSONALITIES, rng);

  const profiles: { name: string; avatarId: string; personality: BotPersonality }[] = [];
  for (let i = 0; i < botCount; i += 1) {
    profiles.push({
      name: shuffledNames[i],
      avatarId: shuffledAvatars[i % shuffledAvatars.length],
      personality: shuffledPersonalities[i % shuffledPersonalities.length],
    });
  }
  return profiles;
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let value = 1; value <= 13; value += 1) {
      deck.push({
        id: `${suit}-${value}`,
        kind: 'suit',
        suit,
        value,
      });
    }
  }
  for (let variant = 0; variant < 4; variant += 1) {
    deck.push({
      id: `wizard-${variant}`,
      kind: 'wizard',
      variant: variant as 0 | 1 | 2 | 3,
    });
  }
  for (let variant = 0; variant < 4; variant += 1) {
    deck.push({
      id: `jester-${variant}`,
      kind: 'jester',
      variant: variant as 0 | 1 | 2 | 3,
    });
  }
  return deck;
}

export function shuffleDeck(deck: Card[], rng: () => number = Math.random): Card[] {
  const copy = [...deck];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getMaxRounds(playerCount: 3 | 4 | 5 | 6, quickMode: boolean): number {
  const officialMax = Math.floor(60 / playerCount);
  return quickMode ? Math.min(5, officialMax) : officialMax;
}

/**
 * Determines the suit that players must follow for the current trick.
 * - Empty trick -> null
 * - Skip leading Jesters
 * - First non-Jester is a Wizard -> null (no suit must be followed)
 * - First non-Jester is a suit card -> that suit
 * - All Jesters -> null
 */
export function getLedSuit(trick: PlayedCard[]): Suit | null {
  for (const entry of trick) {
    if (entry.card.kind === 'jester') continue;
    if (entry.card.kind === 'wizard') return null;
    return entry.card.suit;
  }
  return null;
}

/**
 * Returns every legal card from `hand` given the current trick.
 * Wizards and Jesters are always legal to play.
 */
export function getLegalCards(hand: Card[], trick: PlayedCard[]): Card[] {
  const ledSuit = getLedSuit(trick);
  if (ledSuit === null) {
    return [...hand];
  }
  const hasLedSuit = hand.some((card) => card.kind === 'suit' && card.suit === ledSuit);
  if (!hasLedSuit) {
    return [...hand];
  }
  return hand.filter(
    (card) => card.kind === 'wizard' || card.kind === 'jester' || (card.kind === 'suit' && card.suit === ledSuit),
  );
}

/**
 * Evaluates the winning playerIndex of a trick (complete or partial).
 * 1. First Wizard played wins immediately.
 * 2. If all cards are Jesters, the first Jester wins.
 * 3. If trumpSuit is active and present, highest trump suit card wins.
 * 4. Otherwise, highest card of the led suit wins.
 */
export function evaluateTrickWinner(trick: PlayedCard[], trumpSuit: Suit | null): number {
  if (trick.length === 0) {
    throw new Error('Cannot evaluate winner of an empty trick.');
  }

  for (const entry of trick) {
    if (entry.card.kind === 'wizard') {
      return entry.playerIndex;
    }
  }

  const allJesters = trick.every((entry) => entry.card.kind === 'jester');
  if (allJesters) {
    return trick[0].playerIndex;
  }

  if (trumpSuit !== null) {
    let bestTrump: PlayedCard | null = null;
    for (const entry of trick) {
      if (entry.card.kind === 'suit' && entry.card.suit === trumpSuit) {
        if (bestTrump === null || (bestTrump.card.kind === 'suit' && entry.card.value > bestTrump.card.value)) {
          bestTrump = entry;
        }
      }
    }
    if (bestTrump !== null) {
      return bestTrump.playerIndex;
    }
  }

  const ledSuit = getLedSuit(trick);
  if (ledSuit === null) {
    return trick[0].playerIndex;
  }

  let bestLed: PlayedCard | null = null;
  for (const entry of trick) {
    if (entry.card.kind === 'suit' && entry.card.suit === ledSuit) {
      if (bestLed === null || (bestLed.card.kind === 'suit' && entry.card.value > bestLed.card.value)) {
        bestLed = entry;
      }
    }
  }

  return bestLed ? bestLed.playerIndex : trick[0].playerIndex;
}

export function calculateRoundScore(bid: number, tricksWon: number): number {
  if (bid === tricksWon) {
    return 20 + 10 * tricksWon;
  }
  return -10 * Math.abs(bid - tricksWon);
}

/**
 * Returns the forbidden bid value when `forbidEvenBids` (Regra de Torneio / Plus-Minus-Eins)
 * is enabled and the given player is the last to bid (the dealer).
 */
export function getForbiddenBid(state: GameState, playerIndex: number): number | null {
  if (!state.config.forbidEvenBids) return null;
  if (playerIndex !== state.dealerIndex) return null;

  let othersBidCount = 0;
  let othersSum = 0;
  for (let i = 0; i < state.players.length; i += 1) {
    if (i === playerIndex) continue;
    const bid = state.players[i].bid;
    if (bid === null) return null;
    othersBidCount += 1;
    othersSum += bid;
  }

  if (othersBidCount !== state.players.length - 1) return null;
  const remaining = state.round - othersSum;
  if (remaining >= 0 && remaining <= state.round) {
    return remaining;
  }
  return null;
}

export function sortHand(hand: Card[], trumpSuit: Suit | null): Card[] {
  const baseOrder: Suit[] = ['blue', 'green', 'yellow', 'red'];
  const suitOrder = trumpSuit
    ? [trumpSuit, ...baseOrder.filter((suit) => suit !== trumpSuit)]
    : baseOrder;

  const groupRank = (card: Card): number => {
    if (card.kind === 'suit') return suitOrder.indexOf(card.suit);
    if (card.kind === 'jester') return 4;
    return 5;
  };

  return [...hand].sort((a, b) => {
    const ga = groupRank(a);
    const gb = groupRank(b);
    if (ga !== gb) return ga - gb;
    if (a.kind === 'suit' && b.kind === 'suit') return a.value - b.value;
    if (a.kind === 'jester' && b.kind === 'jester') return a.variant - b.variant;
    if (a.kind === 'wizard' && b.kind === 'wizard') return a.variant - b.variant;
    return 0;
  });
}

export function createInitialGame(config: GameConfig, rng: () => number = Math.random): GameState {
  const maxRounds = getMaxRounds(config.playerCount, config.quickMode);
  const humanName = config.playerName.trim() || 'Você';

  const players: PlayerState[] = [
    {
      id: 0,
      name: humanName,
      isHuman: true,
      avatarId: config.playerAvatarId || 'hero',
      hand: [],
      bid: null,
      tricksWon: 0,
      score: 0,
    },
  ];

  const botProfiles = selectBotProfiles(config.playerCount - 1, humanName, rng);
  for (let i = 1; i < config.playerCount; i += 1) {
    const profile = botProfiles[i - 1];
    players.push({
      id: i,
      name: profile.name,
      isHuman: false,
      avatarId: profile.avatarId,
      personality: profile.personality,
      hand: [],
      bid: null,
      tricksWon: 0,
      score: 0,
    });
  }

  const initialDealer = Math.floor(rng() * config.playerCount);

  const baseState: GameState = {
    config: { ...config, playerName: humanName },
    players,
    round: 1,
    maxRounds,
    dealerIndex: initialDealer,
    currentPlayerIndex: (initialDealer + 1) % config.playerCount,
    trumpCard: null,
    trumpSuit: null,
    currentTrick: [],
    lastTrick: [],
    lastTrickWinner: null,
    trickNumber: 1,
    phase: 'BIDDING',
    history: [],
    statusMessage: '',
  };

  return startRound(baseState, 1, initialDealer, rng);
}

export function startRound(
  state: GameState,
  round: number,
  dealerIndex: number,
  rng: () => number = Math.random,
): GameState {
  const playerCount = state.players.length;
  const deck = shuffleDeck(createDeck(), rng);
  let cursor = 0;

  const nextPlayers: PlayerState[] = state.players.map((player) => {
    const hand = deck.slice(cursor, cursor + round);
    cursor += round;
    return {
      ...player,
      hand,
      bid: null,
      tricksWon: 0,
    };
  });

  const trumpCard: Card | null = cursor < deck.length ? deck[cursor] : null;
  let trumpSuit: Suit | null = null;
  let phase: GameState['phase'] = 'BIDDING';
  let currentPlayerIndex = (dealerIndex + 1) % playerCount;
  let statusMessage = '';

  if (trumpCard === null) {
    trumpSuit = null;
    statusMessage = `Rodada ${round}: última rodada sem trunfo.`;
  } else if (trumpCard.kind === 'suit') {
    trumpSuit = trumpCard.suit;
    statusMessage = `Rodada ${round}: trunfo de ${SUIT_INFO[trumpSuit].name} (${SUIT_INFO[trumpSuit].colorName}).`;
  } else if (trumpCard.kind === 'jester') {
    trumpSuit = null;
    statusMessage = `Rodada ${round}: saiu um Bobo! Sem trunfo.`;
  } else {
    trumpSuit = null;
    phase = 'CHOOSE_TRUMP';
    currentPlayerIndex = dealerIndex;
    statusMessage = `Rodada ${round}: saiu um Mago! ${nextPlayers[dealerIndex].name} escolhe o trunfo.`;
  }

  const sortedPlayers = nextPlayers.map((player) => ({
    ...player,
    hand: sortHand(player.hand, trumpSuit),
  }));

  return {
    ...state,
    players: sortedPlayers,
    round,
    dealerIndex,
    currentPlayerIndex,
    trumpCard,
    trumpSuit,
    currentTrick: [],
    lastTrick: [],
    lastTrickWinner: null,
    trickNumber: 1,
    phase,
    statusMessage,
  };
}

export function chooseTrump(state: GameState, suit: Suit): GameState {
  if (state.phase !== 'CHOOSE_TRUMP') {
    return state;
  }
  const dealer = state.players[state.dealerIndex];
  const nextBidder = (state.dealerIndex + 1) % state.players.length;
  const sortedPlayers = state.players.map((player) => ({
    ...player,
    hand: sortHand(player.hand, suit),
  }));

  return {
    ...state,
    players: sortedPlayers,
    trumpSuit: suit,
    phase: 'BIDDING',
    currentPlayerIndex: nextBidder,
    statusMessage: `${dealer.name} escolheu ${SUIT_INFO[suit].name} (${SUIT_INFO[suit].colorName}) como trunfo!`,
  };
}

export function submitBid(state: GameState, playerIndex: number, bid: number): GameState {
  if (state.phase !== 'BIDDING') return state;
  if (playerIndex !== state.currentPlayerIndex) return state;
  if (!Number.isInteger(bid) || bid < 0 || bid > state.round) return state;

  const forbidden = getForbiddenBid(state, playerIndex);
  if (forbidden !== null && bid === forbidden) {
    return state;
  }

  const nextPlayers = state.players.map((player, idx) =>
    idx === playerIndex ? { ...player, bid } : player,
  );

  const allBid = nextPlayers.every((player) => player.bid !== null);
  const playerName = nextPlayers[playerIndex].name;

  if (allBid) {
    const starter = (state.dealerIndex + 1) % state.players.length;
    return {
      ...state,
      players: nextPlayers,
      phase: 'PLAYING',
      currentPlayerIndex: starter,
      statusMessage: `${playerName} apostou ${bid}. ${nextPlayers[starter].name} abre a vaza 1!`,
    };
  }

  const nextIndex = (playerIndex + 1) % state.players.length;
  return {
    ...state,
    players: nextPlayers,
    currentPlayerIndex: nextIndex,
    statusMessage: `${playerName} apostou ${bid}. Vez de ${nextPlayers[nextIndex].name} apostar.`,
  };
}

export function playCard(state: GameState, playerIndex: number, cardId: string): GameState {
  if (state.phase !== 'PLAYING') return state;
  if (playerIndex !== state.currentPlayerIndex) return state;

  const player = state.players[playerIndex];
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) return state;

  const legalCards = getLegalCards(player.hand, state.currentTrick);
  if (!legalCards.some((c) => c.id === cardId)) {
    return state;
  }

  const nextTrick: PlayedCard[] = [...state.currentTrick, { playerIndex, card }];
  const nextPlayers = state.players.map((p, idx) =>
    idx === playerIndex ? { ...p, hand: p.hand.filter((c) => c.id !== cardId) } : p,
  );

  if (nextTrick.length === state.players.length) {
    const winnerIndex = evaluateTrickWinner(nextTrick, state.trumpSuit);
    const updatedPlayers = nextPlayers.map((p, idx) =>
      idx === winnerIndex ? { ...p, tricksWon: p.tricksWon + 1 } : p,
    );

    return {
      ...state,
      players: updatedPlayers,
      currentTrick: nextTrick,
      lastTrickWinner: winnerIndex,
      phase: 'TRICK_RESULT',
      statusMessage: `${updatedPlayers[winnerIndex].name} venceu a vaza ${state.trickNumber}!`,
    };
  }

  const nextPlayerIndex = (playerIndex + 1) % state.players.length;
  return {
    ...state,
    players: nextPlayers,
    currentTrick: nextTrick,
    currentPlayerIndex: nextPlayerIndex,
    statusMessage: `Vez de ${nextPlayers[nextPlayerIndex].name} jogar.`,
  };
}

export function resolveTrick(state: GameState): GameState {
  if (state.phase !== 'TRICK_RESULT') return state;
  const winnerIndex =
    state.lastTrickWinner !== null
      ? state.lastTrickWinner
      : evaluateTrickWinner(state.currentTrick, state.trumpSuit);

  if (state.trickNumber < state.round) {
    const nextTrickNumber = state.trickNumber + 1;
    return {
      ...state,
      lastTrick: state.currentTrick,
      currentTrick: [],
      trickNumber: nextTrickNumber,
      currentPlayerIndex: winnerIndex,
      phase: 'PLAYING',
      statusMessage: `${state.players[winnerIndex].name} abre a vaza ${nextTrickNumber}.`,
    };
  }

  // End of round: calculate scores and record history
  const bids: number[] = [];
  const tricksWon: number[] = [];
  const roundPoints: number[] = [];
  const cumulativeScores: number[] = [];

  const scoredPlayers = state.players.map((player) => {
    const bid = player.bid ?? 0;
    const pts = calculateRoundScore(bid, player.tricksWon);
    const newScore = player.score + pts;
    bids.push(bid);
    tricksWon.push(player.tricksWon);
    roundPoints.push(pts);
    cumulativeScores.push(newScore);
    return {
      ...player,
      score: newScore,
    };
  });

  const historyEntry: RoundHistoryEntry = {
    round: state.round,
    trumpSuit: state.trumpSuit,
    bids,
    tricksWon,
    roundPoints,
    cumulativeScores,
  };

  const isGameOver = state.round >= state.maxRounds;
  return {
    ...state,
    players: scoredPlayers,
    lastTrick: state.currentTrick,
    currentTrick: [],
    history: [...state.history, historyEntry],
    phase: isGameOver ? 'GAME_OVER' : 'ROUND_SUMMARY',
    statusMessage: isGameOver
      ? 'Partida encerrada! Confira a classificação final.'
      : `Fim da rodada ${state.round}! Veja a pontuação.`,
  };
}

export function advanceToNextRound(state: GameState, rng: () => number = Math.random): GameState {
  if (state.phase !== 'ROUND_SUMMARY') return state;
  const nextRound = state.round + 1;
  const nextDealer = (state.dealerIndex + 1) % state.players.length;
  return startRound(state, nextRound, nextDealer, rng);
}
