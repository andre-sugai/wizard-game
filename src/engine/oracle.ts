import { GameState, SUIT_INFO, Suit, getCardDisplayName } from './types';
import { canPlayerBidNow } from './playerView';
import { chooseAIBid, chooseAICard, chooseAITrump } from './wizardAI';
import { evaluateTrickWinner, getForbiddenBid, getLedSuit } from './wizardEngine';

export interface OracleAdvice {
  headline: string;
  reason: string;
  recommendedSuit?: Suit;
  recommendedBid?: number;
  recommendedCardId?: string;
}

const DETERMINISTIC_RNG = () => 0.5;

/**
 * Generates deterministic, Arquimago-level strategy guidance for the local human player.
 */
export function getOracleAdvice(
  state: GameState,
  playerIndex: number = 0,
): OracleAdvice | null {
  const isAllowedTurn =
    state.phase === 'BIDDING'
      ? canPlayerBidNow(state, playerIndex)
      : state.currentPlayerIndex === playerIndex;
  if (!isAllowedTurn) return null;
  const human = state.players[playerIndex];
  if (!human || !human.isHuman) return null;

  const archmageState: GameState = {
    ...state,
    config: { ...state.config, difficulty: 'arquimago' },
  };

  if (state.phase === 'CHOOSE_TRUMP') {
    const suit = chooseAITrump(human.hand);
    const count = human.hand.filter((c) => c.kind === 'suit' && c.suit === suit).length;
    return {
      headline: `Escolha ${SUIT_INFO[suit].name} (${SUIT_INFO[suit].colorName})`,
      reason:
        count > 0
          ? `É o seu naipe mais forte agora (${count} ${count === 1 ? 'carta' : 'cartas'} na mão).`
          : 'Nenhuma carta de naipe favorece claramente; este é o mais equilibrado.',
      recommendedSuit: suit,
    };
  }

  if (state.phase === 'BIDDING') {
    const bid = chooseAIBid(archmageState, playerIndex, DETERMINISTIC_RNG);
    const wizards = human.hand.filter((c) => c.kind === 'wizard').length;
    const trumps = state.trumpSuit
      ? human.hand.filter((c) => c.kind === 'suit' && c.suit === state.trumpSuit).length
      : 0;
    const highCards = human.hand.filter(
      (c) => c.kind === 'suit' && c.value >= 11 && c.suit !== state.trumpSuit,
    ).length;
    const forbidden = getForbiddenBid(state, playerIndex);

    const parts: string[] = [];
    if (wizards > 0) parts.push(`${wizards} ${wizards === 1 ? 'Mago' : 'Magos'}`);
    if (trumps > 0) parts.push(`${trumps} ${trumps === 1 ? 'trunfo' : 'trunfos'}`);
    if (highCards > 0) parts.push(`${highCards} ${highCards === 1 ? 'carta alta' : 'cartas altas'}`);

    let reason =
      parts.length > 0
        ? `Baseado em ${parts.join(', ')} na sua mão.`
        : 'Sua mão é fraca nesta rodada, então vale mirar baixo.';
    if (forbidden !== null) {
      reason += ` (Aposta ${forbidden} bloqueada pela regra de torneio.)`;
    }

    return {
      headline: `Sugestão: apostar ${bid}`,
      reason,
      recommendedBid: bid,
    };
  }

  if (state.phase === 'PLAYING') {
    const card = chooseAICard(archmageState, playerIndex, DETERMINISTIC_RNG);
    const tricksNeeded = (human.bid ?? 0) - human.tricksWon;
    const cardName = getCardDisplayName(card);
    const ledSuit = getLedSuit(state.currentTrick);

    let reason = '';
    if (state.currentTrick.length === 0) {
      reason =
        tricksNeeded > 0
          ? `Você ainda precisa de ${tricksNeeded} ${tricksNeeded === 1 ? 'vaza' : 'vazas'}; abra pressionando a mesa.`
          : 'Sua aposta já está segura; abra com a carta mais fraca para evitar sobras.';
    } else {
      const winsNow =
        evaluateTrickWinner(
          [...state.currentTrick, { playerIndex, card }],
          state.trumpSuit,
        ) === playerIndex;
      if (tricksNeeded > 0 && winsNow) {
        reason = `Ajuda a buscar sua aposta (${tricksNeeded === 1 ? 'falta 1' : `faltam ${tricksNeeded}`}) assumindo a liderança da vaza.`;
      } else if (tricksNeeded > 0 && !winsNow) {
        reason = 'Não vence agora; economiza cartas fortes para as próximas vazas.';
      } else if (tricksNeeded <= 0 && !winsNow) {
        reason =
          card.kind === 'jester'
            ? 'Você já bateu a meta; o Bobo garante perder esta vaza.'
            : 'Você já bateu a meta; descarta uma carta segura sem levar a vaza.';
      } else {
        reason =
          ledSuit && card.kind === 'suit' && card.suit === ledSuit
            ? 'Você é obrigado a seguir o naipe; esta reduz o risco nas próximas rodadas.'
            : 'Esta é a opção mais segura para controlar sua aposta.';
      }
    }

    return {
      headline: `Sugestão: ${cardName}`,
      reason,
      recommendedCardId: card.id,
    };
  }

  return null;
}
