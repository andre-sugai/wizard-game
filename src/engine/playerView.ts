import { GameState, PlayerState } from './types';

/**
 * Returns true when online simultaneous bidding with Tournament Mode (`forbidEvenBids`)
 * has collected all non-dealer bids and is waiting specifically for the dealer to bid last.
 */
export function isTournamentDealerStage(state: GameState): boolean {
  return (
    Boolean(state.simultaneousBidding) &&
    state.phase === 'BIDDING' &&
    state.config.forbidEvenBids &&
    state.players.every(
      (player, idx) =>
        idx === state.dealerIndex || player.bid !== null || player.bidSubmitted === true,
    )
  );
}

/**
 * Returns true if `playerIndex` is allowed to submit a bid in the current state.
 */
export function canPlayerBidNow(state: GameState, playerIndex: number): boolean {
  if (state.phase !== 'BIDDING') return false;
  const player = state.players[playerIndex];
  if (!player || player.bid !== null || player.bidSubmitted === true) return false;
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

/**
 * Returns a sanitized GameState tailored to `localPlayerIndex`:
 * only that player's hand is preserved; opponents have `hand: []` and `handCount`.
 * During simultaneous hidden bidding, opponents' bid values are masked until revealed.
 */
export function getPlayerView(state: GameState, localPlayerIndex: number): GameState {
  const hideOpponentBids =
    Boolean(state.simultaneousBidding) &&
    state.phase === 'BIDDING' &&
    !isTournamentDealerStage(state);

  return {
    ...state,
    players: state.players.map((player, idx) => {
      const handCount = player.hand.length;
      const bidSubmitted = player.bid !== null || Boolean(player.bidSubmitted);
      if (idx === localPlayerIndex) {
        return { ...player, handCount, bidSubmitted };
      }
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

/**
 * Orders opponents clockwise starting immediately after `localPlayerIndex`.
 */
export function getOrderedOpponents(
  players: PlayerState[],
  localPlayerIndex: number,
): PlayerState[] {
  const count = players.length;
  if (count <= 1) return [];
  const ordered: PlayerState[] = [];
  for (let offset = 1; offset < count; offset += 1) {
    ordered.push(players[(localPlayerIndex + offset) % count]);
  }
  return ordered;
}

/**
 * Computes the trick card entry animation class relative to `localPlayerIndex`.
 */
export function getSeatTrickOriginClass(
  playerIndex: number,
  localPlayerIndex: number,
  playerCount: number,
): string {
  const rel = (playerIndex - localPlayerIndex + playerCount) % playerCount;
  if (rel === 0) return 'trick-slot--from-bottom';
  if (rel === 1) return 'trick-slot--from-top-left';
  if (rel === playerCount - 1) return 'trick-slot--from-top-right';
  return 'trick-slot--from-top';
}
