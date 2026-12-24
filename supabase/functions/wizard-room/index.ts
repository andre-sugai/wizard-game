import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

type Suit = 'red' | 'yellow' | 'green' | 'blue';
type Difficulty = 'aprendiz' | 'mago' | 'arquimago';
type BotPersonality = 'arrojado' | 'cauteloso' | 'blefador';
type GamePhase =
  | 'CHOOSE_TRUMP'
  | 'BIDDING'
  | 'PLAYING'
  | 'TRICK_RESULT'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER';

interface SuitCard {
  id: string;
  kind: 'suit';
  suit: Suit;
  value: number;
}
interface WizardCard {
  id: string;
  kind: 'wizard';
  variant: 0 | 1 | 2 | 3;
}
interface JesterCard {
  id: string;
  kind: 'jester';
  variant: 0 | 1 | 2 | 3;
}
type Card = SuitCard | WizardCard | JesterCard;

interface PlayedCard {
  playerIndex: number;
  card: Card;
}

interface RoundHistoryEntry {
  round: number;
  trumpSuit: Suit | null;
  bids: number[];
  tricksWon: number[];
  roundPoints: number[];
  cumulativeScores: number[];
}

interface GameConfig {
  playerCount: 3 | 4 | 5 | 6;
  difficulty: Difficulty;
  forbidEvenBids: boolean;
  quickMode: boolean;
  playerName: string;
  playerAvatarId?: string;
}

interface PlayerState {
  id: number;
  name: string;
  isHuman: boolean;
  avatarId: string;
  personality?: BotPersonality;
  hand: Card[];
  handCount?: number;
  bid: number | null;
  bidSubmitted?: boolean;
  tricksWon: number;
  score: number;
}

interface GameState {
  config: GameConfig;
  players: PlayerState[];
  round: number;
  maxRounds: number;
  dealerIndex: number;
  currentPlayerIndex: number;
  trumpCard: Card | null;
  trumpSuit: Suit | null;
  currentTrick: PlayedCard[];
  lastTrick: PlayedCard[];
  lastTrickWinner: number | null;
  trickNumber: number;
  phase: GamePhase;
  history: RoundHistoryEntry[];
  statusMessage: string;
  simultaneousBidding?: boolean;
}

interface RoomRow {
  id: string;
  code: string;
  status: 'lobby' | 'playing' | 'finished';
  config: GameConfig;
  host_token: string;
  state: GameState | null;
  version: number;
  trick_ended_at: string | null;
}

interface RoomPlayerRow {
  id: string;
  room_id: string;
  seat_index: number;
  name: string;
  avatar_id: string;
  is_bot: boolean;
  player_token: string;
  joined_at: string;
}

const SUITS: readonly Suit[] = ['red', 'yellow', 'green', 'blue'];
const SUIT_INFO: Record<Suit, { name: string; colorName: string }> = {
  red: { name: 'Gigantes', colorName: 'Vermelho' },
  yellow: { name: 'Anões', colorName: 'Amarelo' },
  green: { name: 'Elfos', colorName: 'Verde' },
  blue: { name: 'Humanos', colorName: 'Azul' },
};

const BOT_AVATAR_IDS = ['bot-lyra', 'bot-morgana', 'bot-bram', 'bot-aldric', 'bot-thorin'] as const;
const BOT_NAMES = [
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
const BOT_PERSONALITIES: readonly BotPersonality[] = ['arrojado', 'cauteloso', 'blefador'];
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function normalizeName(name: string): string {
  return name
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function sanitizeName(raw: unknown, fallback = 'Jogador'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().slice(0, 16);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeAvatar(raw: unknown): string {
  if (typeof raw !== 'string') return 'hero';
  const cleaned = raw.trim().slice(0, 24);
  return cleaned.length > 0 ? cleaned : 'hero';
}

function sanitizeCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

function sanitizeConfig(raw: unknown): GameConfig {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<GameConfig>;
  const count = Number(input.playerCount);
  const playerCount: 3 | 4 | 5 | 6 =
    count === 3 || count === 4 || count === 5 || count === 6 ? count : 4;
  const difficulty: Difficulty =
    input.difficulty === 'aprendiz' ||
    input.difficulty === 'mago' ||
    input.difficulty === 'arquimago'
      ? input.difficulty
      : 'mago';
  return {
    playerCount,
    difficulty,
    forbidEvenBids: Boolean(input.forbidEvenBids),
    quickMode: Boolean(input.quickMode),
    playerName: sanitizeName(input.playerName, 'Host'),
    playerAvatarId: sanitizeAvatar(input.playerAvatarId),
  };
}

function generateRoomCode(len = 4): string {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < len; i += 1) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return code;
}

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let value = 1; value <= 13; value += 1) {
      deck.push({ id: `${suit}-${value}`, kind: 'suit', suit, value });
    }
  }
  for (let variant = 0; variant < 4; variant += 1) {
    deck.push({ id: `wizard-${variant}`, kind: 'wizard', variant: variant as 0 | 1 | 2 | 3 });
  }
  for (let variant = 0; variant < 4; variant += 1) {
    deck.push({ id: `jester-${variant}`, kind: 'jester', variant: variant as 0 | 1 | 2 | 3 });
  }
  return deck;
}

function getMaxRounds(playerCount: 3 | 4 | 5 | 6, quickMode: boolean): number {
  const officialMax = Math.floor(60 / playerCount);
  return quickMode ? Math.min(5, officialMax) : officialMax;
}

function getLedSuit(trick: PlayedCard[]): Suit | null {
  for (const entry of trick) {
    if (entry.card.kind === 'jester') continue;
    if (entry.card.kind === 'wizard') return null;
    return entry.card.suit;
  }
  return null;
}

function getLegalCards(hand: Card[], trick: PlayedCard[]): Card[] {
  const ledSuit = getLedSuit(trick);
  if (ledSuit === null) return [...hand];
  const hasLedSuit = hand.some((card) => card.kind === 'suit' && card.suit === ledSuit);
  if (!hasLedSuit) return [...hand];
  return hand.filter(
    (card) =>
      card.kind === 'wizard' ||
      card.kind === 'jester' ||
      (card.kind === 'suit' && card.suit === ledSuit),
  );
}

function evaluateTrickWinner(trick: PlayedCard[], trumpSuit: Suit | null): number {
  for (const entry of trick) {
    if (entry.card.kind === 'wizard') return entry.playerIndex;
  }
  if (trick.every((entry) => entry.card.kind === 'jester')) {
    return trick[0].playerIndex;
  }
  if (trumpSuit !== null) {
    const trumps = trick.filter(
      (entry): entry is PlayedCard & { card: SuitCard } =>
        entry.card.kind === 'suit' && entry.card.suit === trumpSuit,
    );
    if (trumps.length > 0) {
      return trumps.reduce((best, curr) =>
        curr.card.value > best.card.value ? curr : best,
      ).playerIndex;
    }
  }
  const ledSuit = getLedSuit(trick);
  const matching = trick.filter(
    (entry): entry is PlayedCard & { card: SuitCard } =>
      entry.card.kind === 'suit' && entry.card.suit === ledSuit,
  );
  return matching.reduce((best, curr) =>
    curr.card.value > best.card.value ? curr : best,
  ).playerIndex;
}

function calculateRoundScore(bid: number, tricksWon: number): number {
  if (bid === tricksWon) return 20 + 10 * tricksWon;
  return -10 * Math.abs(bid - tricksWon);
}

function getForbiddenBid(state: GameState, playerIndex: number): number | null {
  if (!state.config.forbidEvenBids || state.phase !== 'BIDDING') return null;
  let othersSum = 0;
  let othersBidCount = 0;
  for (let i = 0; i < state.players.length; i += 1) {
    if (i === playerIndex) continue;
    const bid = state.players[i].bid;
    if (bid === null) return null;
    othersBidCount += 1;
    othersSum += bid;
  }
  if (othersBidCount !== state.players.length - 1) return null;
  const remaining = state.round - othersSum;
  return remaining >= 0 && remaining <= state.round ? remaining : null;
}

function sortHand(hand: Card[], trumpSuit: Suit | null): Card[] {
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

function isTournamentDealerStage(state: GameState): boolean {
  return (
    Boolean(state.simultaneousBidding) &&
    state.phase === 'BIDDING' &&
    state.config.forbidEvenBids &&
    state.players.every((p, idx) => idx === state.dealerIndex || p.bid !== null)
  );
}

function canPlayerBidNow(state: GameState, playerIndex: number): boolean {
  if (state.phase !== 'BIDDING') return false;
  const player = state.players[playerIndex];
  if (!player || player.bid !== null) return false;
  if (!state.simultaneousBidding) {
    return state.currentPlayerIndex === playerIndex;
  }
  if (!state.config.forbidEvenBids) {
    return true;
  }
  if (playerIndex === state.dealerIndex) {
    return isTournamentDealerStage(state);
  }
  return true;
}

function finalizeSimultaneousBiddingState(state: GameState): GameState {
  if (state.phase !== 'BIDDING') return state;

  if (state.players.every((p) => p.bid !== null)) {
    const starter = (state.dealerIndex + 1) % state.players.length;
    return {
      ...state,
      phase: 'PLAYING',
      currentPlayerIndex: starter,
      statusMessage: `Apostas reveladas! ${state.players[starter].name} abre a vaza 1!`,
    };
  }

  if (isTournamentDealerStage(state)) {
    const dealer = state.players[state.dealerIndex];
    return {
      ...state,
      currentPlayerIndex: state.dealerIndex,
      statusMessage: `Todos apostaram! Carteador (${dealer.name}) fecha as apostas.`,
    };
  }

  const nextWaiting = state.players.findIndex(
    (p, idx) =>
      p.bid === null && (!state.config.forbidEvenBids || idx !== state.dealerIndex),
  );
  const readyCount = state.players.filter((p) => p.bid !== null).length;
  return {
    ...state,
    currentPlayerIndex: nextWaiting >= 0 ? nextWaiting : state.dealerIndex,
    statusMessage: `Apostas simultâneas: ${readyCount}/${state.players.length} prontos.`,
  };
}

function autoBidPendingBots(state: GameState): GameState {
  if (!state.simultaneousBidding || state.phase !== 'BIDDING') return state;

  let current = state;
  for (let iter = 0; iter < current.players.length; iter += 1) {
    if (current.phase !== 'BIDDING') break;
    const botIdx = current.players.findIndex(
      (p, idx) => !p.isHuman && canPlayerBidNow(current, idx),
    );
    if (botIdx === -1) break;

    const bid = chooseAIBid(current, botIdx);
    const nextPlayers = current.players.map((p, idx) =>
      idx === botIdx ? { ...p, bid } : p,
    );
    current = finalizeSimultaneousBiddingState({
      ...current,
      players: nextPlayers,
    });
  }

  return current;
}

function startRound(state: GameState, round: number, dealerIndex: number): GameState {
  const playerCount = state.players.length;
  const deck = shuffle(createDeck());
  let cursor = 0;

  const nextPlayers: PlayerState[] = state.players.map((player) => {
    const hand = deck.slice(cursor, cursor + round);
    cursor += round;
    return { ...player, hand, bid: null, tricksWon: 0 };
  });

  const trumpCard: Card | null = cursor < deck.length ? deck[cursor] : null;
  let trumpSuit: Suit | null = null;
  let phase: GamePhase = 'BIDDING';
  let currentPlayerIndex = (dealerIndex + 1) % playerCount;
  let statusMessage = '';

  if (trumpCard === null) {
    statusMessage = `Rodada ${round}: última rodada sem trunfo.`;
  } else if (trumpCard.kind === 'suit') {
    trumpSuit = trumpCard.suit;
    statusMessage = `Rodada ${round}: trunfo de ${SUIT_INFO[trumpSuit].name} (${SUIT_INFO[trumpSuit].colorName}).`;
  } else if (trumpCard.kind === 'jester') {
    statusMessage = `Rodada ${round}: saiu um Bobo! Sem trunfo.`;
  } else {
    phase = 'CHOOSE_TRUMP';
    currentPlayerIndex = dealerIndex;
    statusMessage = `Rodada ${round}: saiu um Mago! ${nextPlayers[dealerIndex].name} escolhe o trunfo.`;
  }

  const started: GameState = {
    ...state,
    players: nextPlayers.map((p) => ({ ...p, hand: sortHand(p.hand, trumpSuit) })),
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

  if (started.simultaneousBidding && started.phase === 'BIDDING') {
    return autoBidPendingBots(finalizeSimultaneousBiddingState(started));
  }
  return started;
}

function chooseTrump(state: GameState, suit: Suit): GameState {
  if (state.phase !== 'CHOOSE_TRUMP') return state;
  const dealer = state.players[state.dealerIndex];
  const nextBidder = (state.dealerIndex + 1) % state.players.length;
  const next: GameState = {
    ...state,
    players: state.players.map((p) => ({ ...p, hand: sortHand(p.hand, suit) })),
    trumpSuit: suit,
    phase: 'BIDDING',
    currentPlayerIndex: nextBidder,
    statusMessage: `${dealer.name} escolheu ${SUIT_INFO[suit].name} (${SUIT_INFO[suit].colorName}) como trunfo!`,
  };
  if (next.simultaneousBidding) {
    return autoBidPendingBots(finalizeSimultaneousBiddingState(next));
  }
  return next;
}

function submitBid(state: GameState, playerIndex: number, bid: number): GameState {
  if (state.phase !== 'BIDDING') return state;
  if (!Number.isInteger(bid) || bid < 0 || bid > state.round) return state;

  if (state.simultaneousBidding) {
    if (!canPlayerBidNow(state, playerIndex)) return state;
    const forbidden = getForbiddenBid(state, playerIndex);
    if (forbidden !== null && bid === forbidden) return state;

    const nextPlayers = state.players.map((p, idx) =>
      idx === playerIndex ? { ...p, bid } : p,
    );
    return autoBidPendingBots(
      finalizeSimultaneousBiddingState({
        ...state,
        players: nextPlayers,
      }),
    );
  }

  if (playerIndex !== state.currentPlayerIndex) return state;
  const forbidden = getForbiddenBid(state, playerIndex);
  if (forbidden !== null && bid === forbidden) return state;

  const nextPlayers = state.players.map((p, idx) => (idx === playerIndex ? { ...p, bid } : p));
  const allBid = nextPlayers.every((p) => p.bid !== null);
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

function playCard(state: GameState, playerIndex: number, cardId: string): GameState {
  if (state.phase !== 'PLAYING' || playerIndex !== state.currentPlayerIndex) return state;
  const player = state.players[playerIndex];
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) return state;
  const legal = getLegalCards(player.hand, state.currentTrick);
  if (!legal.some((c) => c.id === cardId)) return state;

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

function resolveTrick(state: GameState): GameState {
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
    return { ...player, score: newScore };
  });

  const isGameOver = state.round >= state.maxRounds;
  return {
    ...state,
    players: scoredPlayers,
    lastTrick: state.currentTrick,
    currentTrick: [],
    history: [
      ...state.history,
      { round: state.round, trumpSuit: state.trumpSuit, bids, tricksWon, roundPoints, cumulativeScores },
    ],
    phase: isGameOver ? 'GAME_OVER' : 'ROUND_SUMMARY',
    statusMessage: isGameOver
      ? 'Partida encerrada! Confira a classificação final.'
      : `Fim da rodada ${state.round}! Veja a pontuação.`,
  };
}

function advanceToNextRound(state: GameState): GameState {
  if (state.phase !== 'ROUND_SUMMARY') return state;
  return startRound(state, state.round + 1, (state.dealerIndex + 1) % state.players.length);
}

function chooseAITrump(hand: Card[]): Suit {
  let bestSuit: Suit = 'blue';
  let bestScore = -1;
  for (const suit of SUITS) {
    let score = 0;
    for (const card of hand) {
      if (card.kind === 'suit' && card.suit === suit) {
        score += 2.5 + card.value * 0.45 + (card.value >= 11 ? 2 : 0);
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestSuit = suit;
    }
  }
  return bestSuit;
}

function chooseAIBid(state: GameState, playerIndex: number): number {
  const player = state.players[playerIndex];
  const { hand } = player;
  const { trumpSuit, round, config } = state;
  const playerCount = state.players.length;
  const playerFactor = 4 / playerCount;

  let expectedTricks = 0;
  const suitCounts: Record<Suit, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
  for (const card of hand) {
    if (card.kind === 'suit') suitCounts[card.suit] += 1;
  }

  for (const card of hand) {
    if (card.kind === 'wizard') {
      expectedTricks += 0.96;
    } else if (card.kind === 'jester') {
      expectedTricks += 0;
    } else if (trumpSuit !== null && card.suit === trumpSuit) {
      if (card.value >= 11) expectedTricks += 0.85 * Math.min(1.1, 0.88 + playerFactor * 0.12);
      else if (card.value >= 8) expectedTricks += 0.62 * Math.min(1.15, 0.82 + playerFactor * 0.18);
      else if (card.value >= 5) expectedTricks += 0.38 * Math.min(1.2, 0.78 + playerFactor * 0.22);
      else expectedTricks += 0.18;
    } else {
      const trumpPenalty = trumpSuit === null ? 1.25 : 0.92;
      const roundScale = round <= 3 ? 1.15 : round >= 10 ? 0.82 : 1.0;
      if (card.value === 13) expectedTricks += 0.72 * playerFactor * trumpPenalty * roundScale;
      else if (card.value === 12) expectedTricks += 0.52 * playerFactor * trumpPenalty * roundScale;
      else if (card.value === 11) expectedTricks += 0.32 * playerFactor * trumpPenalty * roundScale;
      else if (card.value === 10 && trumpSuit === null) expectedTricks += 0.22 * playerFactor;
    }
  }

  if (trumpSuit !== null && round >= 4 && suitCounts[trumpSuit] >= 1) {
    const voidSuits = SUITS.filter((s) => s !== trumpSuit && suitCounts[s] === 0).length;
    expectedTricks += Math.min(voidSuits * 0.25, suitCounts[trumpSuit] * 0.35);
  }

  if (config.difficulty === 'aprendiz') {
    expectedTricks += (Math.random() - 0.5) * 1.4;
  } else if (config.difficulty === 'arquimago') {
    const othersBidSum = state.players.reduce(
      (sum, p, idx) => (idx !== playerIndex && p.bid !== null ? sum + p.bid : sum),
      0,
    );
    const biddersSoFar = state.players.filter((p, idx) => idx !== playerIndex && p.bid !== null).length;
    if (biddersSoFar > 0) {
      const projectedTotal = (othersBidSum / biddersSoFar) * playerCount;
      if (projectedTotal > round + 1.2) expectedTricks -= 0.28;
      else if (projectedTotal < round - 1.5) expectedTricks += 0.22;
    }
  }

  if (!player.isHuman && player.personality) {
    if (player.personality === 'arrojado') expectedTricks += 0.28;
    else if (player.personality === 'cauteloso') expectedTricks -= 0.25;
    else if (player.personality === 'blefador') expectedTricks += (Math.random() - 0.5) * 0.7;
  }

  let bid = Math.max(0, Math.min(round, Math.round(expectedTricks)));
  const forbidden = getForbiddenBid(state, playerIndex);
  if (forbidden !== null && bid === forbidden) {
    if (expectedTricks - forbidden >= 0 && bid + 1 <= round) bid += 1;
    else if (bid - 1 >= 0) bid -= 1;
    else bid = Math.min(round, bid + 1);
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
  return evaluateTrickWinner([...trick, { playerIndex, card: candidate }], trumpSuit) === playerIndex;
}

function chooseAICard(state: GameState, playerIndex: number): Card {
  const player = state.players[playerIndex];
  const legal = getLegalCards(player.hand, state.currentTrick);
  if (legal.length === 1) return legal[0];

  const { trumpSuit, currentTrick, players, trickNumber, round, config } = state;
  const ledSuit = getLedSuit(currentTrick);
  const tricksNeeded = (player.bid ?? 0) - player.tricksWon;
  const tricksRemaining = round - trickNumber + 1;
  const isLastToPlay = currentTrick.length === players.length - 1;
  const isLeading = currentTrick.length === 0;

  if (config.difficulty === 'aprendiz' && Math.random() < 0.22) {
    return legal[Math.floor(Math.random() * legal.length)];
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

  if (tricksNeeded > 0) {
    const mustPushHard = tricksNeeded >= tricksRemaining;
    if (isLeading) {
      if (mustPushHard && wizards.length > 0) return wizards[0];
      const highTrumps = byStrongest(trumps).filter((c) => c.kind === 'suit' && c.value >= 10);
      if (highTrumps.length > 0) return highTrumps[0];
      const highNonTrumps = byStrongest(nonTrumps).filter((c) => c.kind === 'suit' && c.value >= 11);
      if (highNonTrumps.length > 0) return highNonTrumps[0];
      if (wizards.length > 0) return wizards[0];
      if (trumps.length > 0) return byStrongest(trumps)[0];
      if (nonTrumps.length > 0) return byStrongest(nonTrumps)[0];
      return legal[0];
    }

    const winners = legal.filter((c) => wouldCurrentlyWin(currentTrick, c, playerIndex, trumpSuit));
    const losers = legal.filter((c) => !wouldCurrentlyWin(currentTrick, c, playerIndex, trumpSuit));
    if (winners.length > 0) {
      const nonWizardWinners = winners.filter((c) => c.kind !== 'wizard');
      if (isLastToPlay) return nonWizardWinners.length > 0 ? byWeakest(nonWizardWinners)[0] : winners[0];
      if (mustPushHard && wizards.length > 0) return wizards[0];
      if (nonWizardWinners.length > 0) {
        const sorted = byWeakest(nonWizardWinners);
        return config.difficulty === 'arquimago' && sorted.length > 1 ? sorted[sorted.length - 1] : sorted[0];
      }
      return winners[0];
    }
    if (jesters.length > 0) return jesters[0];
    if (nonTrumps.length > 0) {
      return byWeakest(losers.filter((c) => c.kind === 'suit' && c.suit !== trumpSuit))[0] ?? byWeakest(nonTrumps)[0];
    }
    return byWeakest(losers)[0] ?? byWeakest(legal)[0];
  }

  if (isLeading) {
    if (jesters.length > 0) return jesters[0];
    if (nonTrumps.length > 0) return byWeakest(nonTrumps)[0];
    if (trumps.length > 0) return byWeakest(trumps)[0];
    return wizards[0] ?? legal[0];
  }
  const losers = legal.filter((c) => !wouldCurrentlyWin(currentTrick, c, playerIndex, trumpSuit));
  if (losers.length > 0) {
    const suitLosers = losers.filter((c) => c.kind === 'suit');
    if (suitLosers.length > 0) return byStrongest(suitLosers)[0];
    if (jesters.length > 0) return jesters[0];
    return losers[0];
  }
  const nonWizardLegal = legal.filter((c) => c.kind !== 'wizard');
  return nonWizardLegal.length > 0 ? byStrongest(nonWizardLegal)[0] : legal[0];
}

function getPlayerView(state: GameState, localPlayerIndex: number): GameState {
  const hideOpponentBids =
    Boolean(state.simultaneousBidding) &&
    state.phase === 'BIDDING' &&
    !isTournamentDealerStage(state);

  return {
    ...state,
    players: state.players.map((player, idx) => {
      const handCount = player.hand.length;
      const bidSubmitted = player.bid !== null;
      if (idx === localPlayerIndex) return { ...player, handCount, bidSubmitted };
      return {
        ...player,
        hand: [],
        handCount,
        bid: hideOpponentBids ? null : player.bid,
        bidSubmitted,
      };
    }),
  };
}

function createMultiplayerGame(config: GameConfig, seats: RoomPlayerRow[]): GameState {
  const ordered = [...seats].sort((a, b) => a.seat_index - b.seat_index);
  const playerCount = ordered.length as 3 | 4 | 5 | 6;
  const maxRounds = getMaxRounds(playerCount, config.quickMode);
  const shuffledPersonalities = shuffle(BOT_PERSONALITIES);

  const players: PlayerState[] = ordered.map((seat, idx) => ({
    id: idx,
    name: seat.name,
    isHuman: !seat.is_bot,
    avatarId: seat.avatar_id,
    personality: seat.is_bot ? shuffledPersonalities[idx % shuffledPersonalities.length] : undefined,
    hand: [],
    bid: null,
    tricksWon: 0,
    score: 0,
  }));

  const initialDealer = Math.floor(Math.random() * playerCount);
  const baseState: GameState = {
    config: { ...config, playerCount },
    players,
    round: 1,
    maxRounds,
    dealerIndex: initialDealer,
    currentPlayerIndex: (initialDealer + 1) % playerCount,
    trumpCard: null,
    trumpSuit: null,
    currentTrick: [],
    lastTrick: [],
    lastTrickWinner: null,
    trickNumber: 1,
    phase: 'BIDDING',
    history: [],
    statusMessage: '',
    simultaneousBidding: true,
  };

  return startRound(baseState, 1, initialDealer);
}

async function broadcastRoomUpdate(supabase: SupabaseClient, code: string, version: number): Promise<void> {
  try {
    const channel = supabase.channel(`wizard-room:${code}`);
    if (typeof (channel as unknown as { httpSend?: unknown }).httpSend === 'function') {
      await (channel as unknown as {
        httpSend: (event: string, payload: Record<string, unknown>) => Promise<unknown>;
      }).httpSend('room_updated', { code, version });
    } else {
      await channel.send({ type: 'broadcast', event: 'room_updated', payload: { code, version } });
    }
    await supabase.removeChannel(channel);
  } catch {
    // Non-fatal: clients also have a periodic visibility-aware poll fallback
  }
}

async function buildSnapshot(
  supabase: SupabaseClient,
  room: RoomRow,
  playerToken: string,
) {
  const { data: playersData } = await supabase
    .from('room_players')
    .select('*')
    .eq('room_id', room.id)
    .order('seat_index', { ascending: true });

  const players = (playersData ?? []) as RoomPlayerRow[];
  const me = players.find((p) => p.player_token === playerToken) ?? null;

  return {
    room: {
      code: room.code,
      status: room.status,
      config: room.config,
      version: room.version,
      trickEndedAt: room.trick_ended_at,
    },
    players: players.map((p) => ({
      seatIndex: p.seat_index,
      name: p.name,
      avatarId: p.avatar_id,
      isBot: p.is_bot,
    })),
    mySeatIndex: me ? me.seat_index : null,
    isHost: Boolean(room.host_token === playerToken),
    gameView: room.state && me ? getPlayerView(room.state, me.seat_index) : null,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Servidor Supabase não configurado.' }, 500);
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const op = String(body.op ?? '');
    const playerToken = typeof body.playerToken === 'string' ? body.playerToken.trim() : '';

    if (!playerToken || playerToken.length < 8) {
      return jsonResponse({ error: 'Token de jogador inválido.' }, 400);
    }

    if (op === 'create_room') {
      const config = sanitizeConfig(body.config);
      const name = sanitizeName(body.playerName ?? config.playerName, 'Host');
      const avatarId = sanitizeAvatar(body.avatarId ?? config.playerAvatarId);

      let createdRoom: RoomRow | null = null;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const code = generateRoomCode(4);
        const { data, error } = await supabase
          .from('rooms')
          .insert({
            code,
            status: 'lobby',
            config: { ...config, playerName: name, playerAvatarId: avatarId },
            host_token: playerToken,
            version: 1,
          })
          .select('*')
          .single();

        if (!error && data) {
          createdRoom = data as RoomRow;
          break;
        }
      }

      if (!createdRoom) {
        return jsonResponse({ error: 'Não foi possível gerar uma sala agora.' }, 500);
      }

      const { error: seatError } = await supabase.from('room_players').insert({
        room_id: createdRoom.id,
        seat_index: 0,
        name,
        avatar_id: avatarId,
        is_bot: false,
        player_token: playerToken,
      });

      if (seatError) {
        await supabase.from('rooms').delete().eq('id', createdRoom.id);
        return jsonResponse({ error: 'Erro ao criar cadeira do anfitrião.' }, 500);
      }

      await broadcastRoomUpdate(supabase, createdRoom.code, createdRoom.version);
      return jsonResponse(await buildSnapshot(supabase, createdRoom, playerToken));
    }

    const code = sanitizeCode(body.code);
    if (!code) {
      return jsonResponse({ error: 'Código de sala inválido.' }, 400);
    }

    const { data: roomData, error: roomErr } = await supabase
      .from('rooms')
      .select('*')
      .eq('code', code)
      .maybeSingle();

    if (roomErr || !roomData) {
      return jsonResponse({ error: 'Sala não encontrada.' }, 404);
    }

    const room = roomData as RoomRow;

    if (op === 'get_state') {
      return jsonResponse(await buildSnapshot(supabase, room, playerToken));
    }

    if (op === 'join_room') {
      const { data: existingPlayers } = await supabase
        .from('room_players')
        .select('*')
        .eq('room_id', room.id)
        .order('seat_index', { ascending: true });

      const seats = (existingPlayers ?? []) as RoomPlayerRow[];
      const already = seats.find((p) => p.player_token === playerToken);
      if (already) {
        return jsonResponse(await buildSnapshot(supabase, room, playerToken));
      }

      if (room.status !== 'lobby') {
        return jsonResponse({ error: 'Esta partida já começou.' }, 409);
      }

      const maxPlayers = room.config.playerCount;
      if (seats.length >= maxPlayers) {
        return jsonResponse({ error: 'Esta sala já está cheia.' }, 409);
      }

      const usedSeats = new Set(seats.map((s) => s.seat_index));
      let freeSeat = 0;
      while (usedSeats.has(freeSeat) && freeSeat < maxPlayers) freeSeat += 1;

      const requestedName = sanitizeName(body.playerName, `Jogador ${freeSeat + 1}`);
      const takenNames = new Set(seats.map((s) => normalizeName(s.name)));
      let finalName = requestedName;
      if (takenNames.has(normalizeName(finalName))) {
        finalName = `${requestedName.slice(0, 13)} ${freeSeat + 1}`;
      }

      const avatarId = sanitizeAvatar(body.avatarId);
      const { error: joinErr } = await supabase.from('room_players').insert({
        room_id: room.id,
        seat_index: freeSeat,
        name: finalName,
        avatar_id: avatarId,
        is_bot: false,
        player_token: playerToken,
      });

      if (joinErr) {
        return jsonResponse({ error: 'Não foi possível entrar na sala. Tente novamente.' }, 409);
      }

      const nextVersion = room.version + 1;
      await supabase
        .from('rooms')
        .update({ version: nextVersion, updated_at: new Date().toISOString() })
        .eq('id', room.id);

      const updatedRoom: RoomRow = { ...room, version: nextVersion };
      await broadcastRoomUpdate(supabase, room.code, nextVersion);
      return jsonResponse(await buildSnapshot(supabase, updatedRoom, playerToken));
    }

    if (op === 'leave_room') {
      const { data: playersData } = await supabase
        .from('room_players')
        .select('*')
        .eq('room_id', room.id)
        .order('seat_index', { ascending: true });

      const seats = (playersData ?? []) as RoomPlayerRow[];
      const me = seats.find((p) => p.player_token === playerToken);
      if (!me) {
        return jsonResponse({ ok: true });
      }

      if (room.status === 'lobby') {
        await supabase.from('room_players').delete().eq('id', me.id);
        const remainingHumans = seats.filter((s) => s.id !== me.id && !s.is_bot);
        if (remainingHumans.length === 0) {
          await supabase.from('rooms').delete().eq('id', room.id);
          return jsonResponse({ ok: true, deleted: true });
        }
        const nextHost =
          room.host_token === playerToken ? remainingHumans[0].player_token : room.host_token;
        const nextVersion = room.version + 1;
        await supabase
          .from('rooms')
          .update({
            host_token: nextHost,
            version: nextVersion,
            updated_at: new Date().toISOString(),
          })
          .eq('id', room.id);
        await broadcastRoomUpdate(supabase, room.code, nextVersion);
        return jsonResponse({ ok: true });
      }

      // Game in progress: convert seat to bot so match keeps flowing
      const nextPlayersState = room.state
        ? room.state.players.map((p, idx) =>
            idx === me.seat_index
              ? { ...p, isHuman: false, personality: p.personality ?? 'cauteloso' }
              : p,
          )
        : null;
      let nextState = room.state && nextPlayersState ? { ...room.state, players: nextPlayersState } : room.state;
      if (nextState && nextState.simultaneousBidding && nextState.phase === 'BIDDING') {
        nextState = autoBidPendingBots(nextState);
      }

      const remainingHumans = seats.filter((s) => s.id !== me.id && !s.is_bot);
      const nextHost =
        room.host_token === playerToken && remainingHumans.length > 0
          ? remainingHumans[0].player_token
          : room.host_token;
      const nextVersion = room.version + 1;

      await supabase
        .from('room_players')
        .update({ is_bot: true, player_token: `bot-${crypto.randomUUID()}` })
        .eq('id', me.id);

      await supabase
        .from('rooms')
        .update({
          host_token: nextHost,
          state: nextState,
          version: nextVersion,
          updated_at: new Date().toISOString(),
        })
        .eq('id', room.id);

      await broadcastRoomUpdate(supabase, room.code, nextVersion);
      return jsonResponse({ ok: true });
    }

    if (op === 'start_game') {
      if (room.host_token !== playerToken) {
        return jsonResponse({ error: 'Apenas o anfitrião pode iniciar a partida.' }, 403);
      }
      if (room.status !== 'lobby') {
        return jsonResponse(await buildSnapshot(supabase, room, playerToken));
      }

      const fillWithBots = body.fillWithBots !== false;
      const { data: playersData } = await supabase
        .from('room_players')
        .select('*')
        .eq('room_id', room.id)
        .order('seat_index', { ascending: true });

      const seats = (playersData ?? []) as RoomPlayerRow[];
      const targetCount = room.config.playerCount;

      if (!fillWithBots && seats.length < 3) {
        return jsonResponse({ error: 'São necessários pelo menos 3 jogadores.' }, 400);
      }

      const finalSeats = [...seats];
      if (fillWithBots && finalSeats.length < targetCount) {
        const usedSeats = new Set(finalSeats.map((s) => s.seat_index));
        const usedNames = new Set(finalSeats.map((s) => normalizeName(s.name)));
        const botNames = shuffle(BOT_NAMES.filter((n) => !usedNames.has(normalizeName(n))));
        const botAvatars = shuffle(BOT_AVATAR_IDS);
        let botCursor = 0;

        for (let seat = 0; seat < targetCount; seat += 1) {
          if (usedSeats.has(seat)) continue;
          const botName = botNames[botCursor % botNames.length] ?? `Bot ${seat + 1}`;
          const botAvatar = botAvatars[botCursor % botAvatars.length];
          botCursor += 1;

          const { data: insertedBot } = await supabase
            .from('room_players')
            .insert({
              room_id: room.id,
              seat_index: seat,
              name: botName,
              avatar_id: botAvatar,
              is_bot: true,
              player_token: `bot-${crypto.randomUUID()}`,
            })
            .select('*')
            .single();

          if (insertedBot) finalSeats.push(insertedBot as RoomPlayerRow);
        }
      }

      if (finalSeats.length < 3) {
        return jsonResponse({ error: 'São necessários pelo menos 3 jogadores.' }, 400);
      }

      const nextState = createMultiplayerGame(room.config, finalSeats);
      const nextVersion = room.version + 1;

      const { data: updated, error: updErr } = await supabase
        .from('rooms')
        .update({
          status: 'playing',
          state: nextState,
          version: nextVersion,
          trick_ended_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', room.id)
        .eq('version', room.version)
        .select('*')
        .single();

      if (updErr || !updated) {
        return jsonResponse({ error: 'Conflito ao iniciar partida, tente novamente.' }, 409);
      }

      await broadcastRoomUpdate(supabase, room.code, nextVersion);
      return jsonResponse(await buildSnapshot(supabase, updated as RoomRow, playerToken));
    }

    if (op === 'rematch') {
      if (room.host_token !== playerToken) {
        return jsonResponse({ error: 'Apenas o anfitrião pode iniciar a revanche.' }, 403);
      }
      if (room.status === 'playing' && room.state?.phase !== 'GAME_OVER') {
        return jsonResponse(await buildSnapshot(supabase, room, playerToken));
      }

      const { data: playersData } = await supabase
        .from('room_players')
        .select('*')
        .eq('room_id', room.id)
        .order('seat_index', { ascending: true });

      const seats = (playersData ?? []) as RoomPlayerRow[];
      if (seats.length < 3) {
        return jsonResponse({ error: 'São necessários pelo menos 3 jogadores para a revanche.' }, 400);
      }

      const nextState = createMultiplayerGame(room.config, seats);
      const nextVersion = room.version + 1;

      const { data: updated } = await supabase
        .from('rooms')
        .update({
          status: 'playing',
          state: nextState,
          version: nextVersion,
          trick_ended_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', room.id)
        .eq('version', room.version)
        .select('*')
        .single();

      if (!updated) {
        const { data: latest } = await supabase
          .from('rooms')
          .select('*')
          .eq('id', room.id)
          .single();
        return jsonResponse(await buildSnapshot(supabase, latest as RoomRow, playerToken));
      }

      await broadcastRoomUpdate(supabase, room.code, nextVersion);
      return jsonResponse(await buildSnapshot(supabase, updated as RoomRow, playerToken));
    }

    if (op === 'replace_with_bot') {
      if (room.host_token !== playerToken) {
        return jsonResponse({ error: 'Apenas o anfitrião pode assumir uma vaga com bot.' }, 403);
      }
      const seatIndex = Number(body.seatIndex);
      if (!Number.isInteger(seatIndex) || !room.state) {
        return jsonResponse({ error: 'Cadeira inválida.' }, 400);
      }

      const targetPlayer = room.state.players[seatIndex];
      if (!targetPlayer || !targetPlayer.isHuman) {
        return jsonResponse(await buildSnapshot(supabase, room, playerToken));
      }

      await supabase
        .from('room_players')
        .update({ is_bot: true, player_token: `bot-${crypto.randomUUID()}` })
        .eq('room_id', room.id)
        .eq('seat_index', seatIndex);

      let nextState: GameState = {
        ...room.state,
        players: room.state.players.map((p, idx) =>
          idx === seatIndex ? { ...p, isHuman: false, personality: p.personality ?? 'cauteloso' } : p,
        ),
        statusMessage: `${targetPlayer.name} agora está sendo controlado por um bot.`,
      };
      if (nextState.simultaneousBidding && nextState.phase === 'BIDDING') {
        nextState = autoBidPendingBots(nextState);
      }
      const nextVersion = room.version + 1;

      const { data: updated } = await supabase
        .from('rooms')
        .update({
          state: nextState,
          version: nextVersion,
          updated_at: new Date().toISOString(),
        })
        .eq('id', room.id)
        .eq('version', room.version)
        .select('*')
        .single();

      if (updated) {
        await broadcastRoomUpdate(supabase, room.code, nextVersion);
        return jsonResponse(await buildSnapshot(supabase, updated as RoomRow, playerToken));
      }
      return jsonResponse(await buildSnapshot(supabase, room, playerToken));
    }

    if (op === 'action' || op === 'bot_step') {
      if (!room.state || room.status !== 'playing') {
        return jsonResponse({ error: 'A partida não está em andamento.' }, 409);
      }

      // Race-safe retry loop for concurrent simultaneous bids
      if (
        op === 'action' &&
        String(body.actionType ?? '') === 'SUBMIT_BID' &&
        room.state.simultaneousBidding
      ) {
        const { data: playersData } = await supabase
          .from('room_players')
          .select('*')
          .eq('room_id', room.id)
          .order('seat_index', { ascending: true });
        const seats = (playersData ?? []) as RoomPlayerRow[];
        const me = seats.find((s) => s.player_token === playerToken);
        if (!me) {
          return jsonResponse({ error: 'Você não faz parte desta sala.' }, 403);
        }

        const bid = Number(body.bid);
        let currentRoom: RoomRow = room;
        for (let attempt = 0; attempt < 5; attempt += 1) {
          if (attempt > 0) {
            const { data: refetched } = await supabase
              .from('rooms')
              .select('*')
              .eq('id', room.id)
              .single();
            if (!refetched) break;
            currentRoom = refetched as RoomRow;
          }

          if (
            !currentRoom.state ||
            currentRoom.status !== 'playing' ||
            currentRoom.state.phase !== 'BIDDING'
          ) {
            return jsonResponse(await buildSnapshot(supabase, currentRoom, playerToken));
          }
          if (!canPlayerBidNow(currentRoom.state, me.seat_index)) {
            return jsonResponse(await buildSnapshot(supabase, currentRoom, playerToken));
          }

          const nextState = submitBid(currentRoom.state, me.seat_index, bid);
          if (nextState === currentRoom.state) {
            return jsonResponse(await buildSnapshot(supabase, currentRoom, playerToken));
          }

          const nextVersion = currentRoom.version + 1;
          const { data: updated } = await supabase
            .from('rooms')
            .update({
              status: nextState.phase === 'GAME_OVER' ? 'finished' : 'playing',
              state: nextState,
              version: nextVersion,
              trick_ended_at: null,
              updated_at: new Date().toISOString(),
            })
            .eq('id', room.id)
            .eq('version', currentRoom.version)
            .select('*')
            .single();

          if (updated) {
            await broadcastRoomUpdate(supabase, room.code, nextVersion);
            return jsonResponse(await buildSnapshot(supabase, updated as RoomRow, playerToken));
          }
        }

        const { data: latest } = await supabase
          .from('rooms')
          .select('*')
          .eq('id', room.id)
          .single();
        return jsonResponse(await buildSnapshot(supabase, (latest ?? room) as RoomRow, playerToken));
      }

      const expectedVersion = Number(body.expectedVersion);
      if (Number.isInteger(expectedVersion) && expectedVersion !== room.version) {
        return jsonResponse(await buildSnapshot(supabase, room, playerToken));
      }

      const { data: playersData } = await supabase
        .from('room_players')
        .select('*')
        .eq('room_id', room.id)
        .order('seat_index', { ascending: true });
      const seats = (playersData ?? []) as RoomPlayerRow[];
      const me = seats.find((s) => s.player_token === playerToken);
      if (!me) {
        return jsonResponse({ error: 'Você não faz parte desta sala.' }, 403);
      }

      let nextState = room.state;

      if (op === 'bot_step') {
        if (room.state.simultaneousBidding && room.state.phase === 'BIDDING') {
          nextState = autoBidPendingBots(room.state);
        } else {
          const current = room.state.players[room.state.currentPlayerIndex];
          if (!current || current.isHuman) {
            return jsonResponse(await buildSnapshot(supabase, room, playerToken));
          }

          if (room.state.phase === 'CHOOSE_TRUMP') {
            nextState = chooseTrump(room.state, chooseAITrump(current.hand));
          } else if (room.state.phase === 'BIDDING') {
            nextState = submitBid(room.state, room.state.currentPlayerIndex, chooseAIBid(room.state, room.state.currentPlayerIndex));
          } else if (room.state.phase === 'PLAYING') {
            const card = chooseAICard(room.state, room.state.currentPlayerIndex);
            nextState = playCard(room.state, room.state.currentPlayerIndex, card.id);
          } else {
            return jsonResponse(await buildSnapshot(supabase, room, playerToken));
          }
        }
      } else {
        const actionType = String(body.actionType ?? '');
        if (actionType === 'CHOOSE_TRUMP') {
          if (room.state.currentPlayerIndex !== me.seat_index) {
            return jsonResponse({ error: 'Não é a sua vez de escolher o trunfo.' }, 403);
          }
          const suit = body.suit as Suit;
          if (!SUITS.includes(suit)) return jsonResponse({ error: 'Naipe inválido.' }, 400);
          nextState = chooseTrump(room.state, suit);
        } else if (actionType === 'SUBMIT_BID') {
          if (room.state.currentPlayerIndex !== me.seat_index) {
            return jsonResponse({ error: 'Não é a sua vez de apostar.' }, 403);
          }
          const bid = Number(body.bid);
          nextState = submitBid(room.state, me.seat_index, bid);
        } else if (actionType === 'PLAY_CARD') {
          if (room.state.currentPlayerIndex !== me.seat_index) {
            return jsonResponse({ error: 'Não é a sua vez de jogar.' }, 403);
          }
          const cardId = String(body.cardId ?? '');
          nextState = playCard(room.state, me.seat_index, cardId);
        } else if (actionType === 'RESOLVE_TRICK') {
          if (room.state.phase !== 'TRICK_RESULT') {
            return jsonResponse(await buildSnapshot(supabase, room, playerToken));
          }
          const isWinner = room.state.lastTrickWinner === me.seat_index;
          const isHost = room.host_token === playerToken;
          const elapsedMs = room.trick_ended_at
            ? Date.now() - new Date(room.trick_ended_at).getTime()
            : 3000;
          if (!isWinner && !isHost && elapsedMs < 2000) {
            return jsonResponse(await buildSnapshot(supabase, room, playerToken));
          }
          nextState = resolveTrick(room.state);
        } else if (actionType === 'NEXT_ROUND') {
          if (room.state.phase !== 'ROUND_SUMMARY') {
            return jsonResponse(await buildSnapshot(supabase, room, playerToken));
          }
          nextState = advanceToNextRound(room.state);
        } else {
          return jsonResponse({ error: 'Ação inválida.' }, 400);
        }
      }

      if (nextState === room.state) {
        return jsonResponse(await buildSnapshot(supabase, room, playerToken));
      }

      const nextStatus = nextState.phase === 'GAME_OVER' ? 'finished' : 'playing';
      const nextTrickEndedAt =
        nextState.phase === 'TRICK_RESULT' ? new Date().toISOString() : null;
      const nextVersion = room.version + 1;

      const { data: updated } = await supabase
        .from('rooms')
        .update({
          status: nextStatus,
          state: nextState,
          version: nextVersion,
          trick_ended_at: nextTrickEndedAt,
          updated_at: new Date().toISOString(),
        })
        .eq('id', room.id)
        .eq('version', room.version)
        .select('*')
        .single();

      if (!updated) {
        const { data: latest } = await supabase
          .from('rooms')
          .select('*')
          .eq('id', room.id)
          .single();
        return jsonResponse(await buildSnapshot(supabase, latest as RoomRow, playerToken));
      }

      await broadcastRoomUpdate(supabase, room.code, nextVersion);
      return jsonResponse(await buildSnapshot(supabase, updated as RoomRow, playerToken));
    }

    return jsonResponse({ error: `Operação desconhecida: ${op}` }, 400);
  } catch (err) {
    console.error('wizard-room error:', err);
    return jsonResponse({ error: 'Erro interno na sala multiplayer.' }, 500);
  }
});
