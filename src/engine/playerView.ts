import { GameState, PlayerState } from './types';

/**
 * Returns a sanitized GameState tailored to `localPlayerIndex`:
 * only that player's hand is preserved; opponents have `hand: []` and `handCount`.
 */
export function getPlayerView(state: GameState, localPlayerIndex: number): GameState {
  return {
    ...state,
    players: state.players.map((player, idx) => {
      const handCount = player.hand.length;
      if (idx === localPlayerIndex) {
        return { ...player, handCount };
      }
      return {
        ...player,
        hand: [],
        handCount,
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
