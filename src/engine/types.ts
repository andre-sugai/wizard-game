export type Suit = 'red' | 'yellow' | 'green' | 'blue';

export const SUITS: readonly Suit[] = ['red', 'yellow', 'green', 'blue'] as const;

export interface SuitMeta {
  id: Suit;
  name: string;
  colorName: string;
  shortName: string;
  hex: string;
  light: string;
  dark: string;
  bgTint: string;
}

export const SUIT_INFO: Record<Suit, SuitMeta> = {
  red: {
    id: 'red',
    name: 'Gigantes',
    colorName: 'Vermelho',
    shortName: 'GIG',
    hex: '#d93840',
    light: '#ff7878',
    dark: '#6e161d',
    bgTint: '#3f1519',
  },
  yellow: {
    id: 'yellow',
    name: 'Anões',
    colorName: 'Amarelo',
    shortName: 'ANÕ',
    hex: '#d99a16',
    light: '#ffe066',
    dark: '#6b4706',
    bgTint: '#3a2a0b',
  },
  green: {
    id: 'green',
    name: 'Elfos',
    colorName: 'Verde',
    shortName: 'ELF',
    hex: '#229954',
    light: '#68e396',
    dark: '#0e4d29',
    bgTint: '#113320',
  },
  blue: {
    id: 'blue',
    name: 'Humanos',
    colorName: 'Azul',
    shortName: 'HUM',
    hex: '#2b6cd4',
    light: '#78b4ff',
    dark: '#13316b',
    bgTint: '#142447',
  },
};

export interface SuitCard {
  id: string;
  kind: 'suit';
  suit: Suit;
  value: number; // 1..13
}

export interface WizardCard {
  id: string;
  kind: 'wizard';
  variant: 0 | 1 | 2 | 3;
}

export interface JesterCard {
  id: string;
  kind: 'jester';
  variant: 0 | 1 | 2 | 3;
}

export type Card = SuitCard | WizardCard | JesterCard;

export type Difficulty = 'aprendiz' | 'mago' | 'arquimago';

export type BotPersonality = 'arrojado' | 'cauteloso' | 'blefador';

export interface BotPersonalityMeta {
  id: BotPersonality;
  label: string;
  description: string;
}

export const BOT_PERSONALITY_INFO: Record<BotPersonality, BotPersonalityMeta> = {
  arrojado: {
    id: 'arrojado',
    label: 'Arrojado',
    description: 'Tende a apostar um pouco mais alto e arriscar mais.',
  },
  cauteloso: {
    id: 'cauteloso',
    label: 'Cauteloso',
    description: 'Prefere apostas seguras e evita exageros.',
  },
  blefador: {
    id: 'blefador',
    label: 'Blefador',
    description: 'Alterna apostas imprevisíveis para confundir a mesa.',
  },
};

export type TableTheme = 'tavern' | 'arcane' | 'forge' | 'forest' | 'christmas' | 'newyear2027';

export const TABLE_THEMES: readonly { id: TableTheme; label: string; swatchHex: string }[] = [
  { id: 'tavern', label: 'Taverna', swatchHex: '#1a4437' },
  { id: 'arcane', label: 'Arcana', swatchHex: '#2f215c' },
  { id: 'forge', label: 'Forja', swatchHex: '#4a3228' },
  { id: 'forest', label: 'Bosque', swatchHex: '#1f4d36' },
  { id: 'christmas', label: 'Natal', swatchHex: '#b81d24' },
  { id: 'newyear2027', label: 'Ano Novo 2027', swatchHex: '#d4a72c' },
] as const;

export interface GameConfig {
  playerCount: 3 | 4 | 5 | 6;
  difficulty: Difficulty;
  forbidEvenBids: boolean;
  quickMode: boolean;
  playerName: string;
  playerAvatarId?: string;
}

export interface PlayedCard {
  playerIndex: number;
  card: Card;
}

export interface RoundHistoryEntry {
  round: number;
  trumpSuit: Suit | null;
  bids: number[];
  tricksWon: number[];
  roundPoints: number[];
  cumulativeScores: number[];
}

export interface PlayerState {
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

export type GamePhase =
  | 'CHOOSE_TRUMP'
  | 'BIDDING'
  | 'PLAYING'
  | 'TRICK_RESULT'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER';

export interface GameState {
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

export const COURT_TITLES: Record<number, string> = {
  11: 'Cavaleiro',
  12: 'Rainha',
  13: 'Rei',
};

export function getCardDisplayName(card: Card): string {
  if (card.kind === 'wizard') {
    const names = ['Mago Arcano', 'Mago de Fogo', 'Mago da Mata', 'Mago Solar'];
    return names[card.variant] ?? 'Mago';
  }
  if (card.kind === 'jester') {
    const names = ['Bobo Rubro', 'Bobo Turquesa', 'Bobo Índigo', 'Bobo Âmbar'];
    return names[card.variant] ?? 'Bobo';
  }
  const meta = SUIT_INFO[card.suit];
  const title = COURT_TITLES[card.value];
  return title ? `${meta.name} ${card.value} (${title})` : `${meta.name} ${card.value}`;
}

export function getCardShortLabel(card: Card): string {
  if (card.kind === 'wizard') return 'Mago';
  if (card.kind === 'jester') return 'Bobo';
  const meta = SUIT_INFO[card.suit];
  return `${meta.name} ${card.value}`;
}
