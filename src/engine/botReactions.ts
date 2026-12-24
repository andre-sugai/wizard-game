import { BotPersonality, Card, GameState } from './types';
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

type ReactionCategory = 'FIRST_WIZARD' | 'TRUMP_CUT' | 'JESTER' | 'BUST' | 'EXACT';

const PERSONALITY_LINES: Record<BotPersonality, Record<ReactionCategory, readonly string[]>> = {
  arrojado: {
    FIRST_WIZARD: ['Sai da frente!', 'Essa vaza é minha!', 'Sem piedade!'],
    TRUMP_CUT: ['Corte sem medo!', 'Toma esse trunfo!', 'Arrisquei e levei!'],
    JESTER: ['Já já eu viro!', 'Esquentando as cartas!', 'Só te dando chance!'],
    BUST_LINES: undefined as unknown as readonly string[],
    BUST: ['Fui com sede demais!', 'Valeu a ousadia!', 'Quem não arrisca...'],
    EXACT: ['Falei que ia bater!', 'Na coragem!', 'Domínio total!'],
  } as Record<ReactionCategory, readonly string[]>,
  cauteloso: {
    FIRST_WIZARD: ['Hora certa!', 'Bem calculado.', 'Sem surpresas.'],
    TRUMP_CUT: ['Proteção ativada.', 'Trunfo bem guardado.', 'Segurança primeiro.'],
    JESTER: ['Melhor não arriscar.', 'Joguei no seguro.', 'Passo tranquilo.'],
    BUST: ['Errei a conta...', 'Escapou do plano!', 'Cálculo falhou!'],
    EXACT: ['Tudo no plano.', 'Exatamente previsto.', 'Conta certinha.'],
  },
  blefador: {
    FIRST_WIZARD: ['Surpresa!', 'Não esperava, né?', 'Peguei vocês!'],
    TRUMP_CUT: ['Hehe, surpresinha!', 'Achou que ia levar?', 'Troquei o roteiro!'],
    JESTER: ['Ou será que não?', 'Confia na minha mão!', 'Mistério no ar...'],
    BUST: ['Era tudo teatro!', 'Ou não... ops!', 'Despistei até a mim!'],
    EXACT: ['Caiu no blefe!', 'Li a mesa inteira!', 'Xadrez 4D!'],
  },
};

// Keep literal object clean without stray undefined keys
delete (PERSONALITY_LINES.arrojado as Record<string, unknown>).BUST_LINES;

function pickLineForBot(
  personality: BotPersonality | undefined,
  category: ReactionCategory,
  fallback: readonly string[],
  rng: () => number,
): string {
  const pool = personality ? PERSONALITY_LINES[personality]?.[category] : undefined;
  return pickOne(pool && pool.length > 0 ? pool : fallback, rng);
}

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
      : pickLineForBot(player.personality, 'FIRST_WIZARD', FIRST_WIZARD_LINES, rng);
  }

  if (card.kind === 'jester') {
    return rng() < 0.45
      ? pickLineForBot(player.personality, 'JESTER', JESTER_LINES, rng)
      : null;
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
      return pickLineForBot(player.personality, 'TRUMP_CUT', TRUMP_CUT_LINES, rng);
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
    return {
      playerId: winner.id,
      text: pickLineForBot(winner.personality, 'BUST', BUST_LINES, rng),
    };
  }

  if (winner.tricksWon === winner.bid && winner.bid >= 2) {
    return {
      playerId: winner.id,
      text: pickLineForBot(winner.personality, 'EXACT', EXACT_LINES, rng),
    };
  }

  return null;
}
