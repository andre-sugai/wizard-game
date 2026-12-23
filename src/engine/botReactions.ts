import { Card, GameState } from './types';
import { getLedSuit } from './wizardEngine';

export interface BotReaction {
  playerId: number;
  text: string;
  key: number;
}

function pickOne(lines: readonly string[], rng: () => number): string {
  return lines[Math.floor(rng() * lines.length) % lines.length];
}

const DOUBLE_WIZARD_LINES = ['Dois Magos?!', 'O primeiro leva!', 'Belo duelo!'] as const;
const FIRST_WIZARD_LINES = ['Magia pura!', 'Essa é minha!', 'Arcano neles!'] as const;
const TRUMP_CUT_LINES = ['Cortado no trunfo!', 'Trunfo salva!', 'Valeu o trunfo!'] as const;
const JESTER_LINES = ['Passo essa!', 'Só observando...', 'Nada comigo!'] as const;
const BUST_LINES = ['Ops, passei!', 'Não queria essa!', 'Estourado!'] as const;
const EXACT_LINES = ['Na medida!', 'Fechou a conta!', 'Cravado!'] as const;

/**
 * Picks a short 16-bit RPG speech bubble line when a bot plays a notable card.
 */
export function pickBotCardReaction(
  prevState: GameState,
  _nextState: GameState,
  playerIndex: number,
  card: Card,
  rng: () => number = Math.random,
): string | null {
  const player = prevState.players[playerIndex];
  if (!player || player.isHuman) return null;

  const priorTrick = prevState.currentTrick;

  if (card.kind === 'wizard') {
    const alreadyHadWizard = priorTrick.some((e) => e.card.kind === 'wizard');
    return alreadyHadWizard
      ? pickOne(DOUBLE_WIZARD_LINES, rng)
      : pickOne(FIRST_WIZARD_LINES, rng);
  }

  if (card.kind === 'jester') {
    return rng() < 0.45 ? pickOne(JESTER_LINES, rng) : null;
  }

  // Trump card cutting a high off-suit card already played
  const ledSuit = getLedSuit(priorTrick);
  if (
    prevState.trumpSuit !== null &&
    card.suit === prevState.trumpSuit &&
    ledSuit !== null &&
    ledSuit !== prevState.trumpSuit
  ) {
    const highOffSuitPresent = priorTrick.some(
      (e) => e.card.kind === 'suit' && e.card.suit === ledSuit && e.card.value >= 9,
    );
    if (highOffSuitPresent && rng() < 0.85) {
      return pickOne(TRUMP_CUT_LINES, rng);
    }
  }

  return null;
}

/**
 * Picks a reaction when a bot wins a trick and either busts or hits its exact bid.
 */
export function pickBotTrickReaction(
  state: GameState,
  winnerIndex: number,
  rng: () => number = Math.random,
): { playerId: number; text: string } | null {
  const winner = state.players[winnerIndex];
  if (!winner || winner.isHuman || winner.bid === null) return null;

  if (winner.tricksWon === winner.bid + 1) {
    return { playerId: winner.id, text: pickOne(BUST_LINES, rng) };
  }

  if (winner.tricksWon === winner.bid && winner.bid >= 2) {
    return { playerId: winner.id, text: pickOne(EXACT_LINES, rng) };
  }

  return null;
}
