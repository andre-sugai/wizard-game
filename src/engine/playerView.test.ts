import { describe, expect, it } from 'vitest';
import { createInitialGame, startRound } from './wizardEngine';
import {
  getOrderedOpponents,
  getPlayerView,
  getSeatTrickOriginClass,
} from './playerView';

describe('playerView (multiplayer hand privacy & seat rotation)', () => {
  it('exposes only the requested player hand and masks every opponent hand', () => {
    let state = createInitialGame({
      playerCount: 4,
      difficulty: 'mago',
      forbidEvenBids: false,
      quickMode: true,
      playerName: 'André',
    });
    state = startRound(state, 3, 0);

    const viewSeat2 = getPlayerView(state, 2);
    expect(viewSeat2.players[2].hand).toHaveLength(3);
    expect(viewSeat2.players[2].handCount).toBe(3);

    for (const idx of [0, 1, 3]) {
      expect(viewSeat2.players[idx].hand).toEqual([]);
      expect(viewSeat2.players[idx].handCount).toBe(3);
    }

    // Original authoritative state must remain untouched
    expect(state.players[0].hand).toHaveLength(3);
    expect(state.players[1].hand).toHaveLength(3);
    expect(state.players[3].hand).toHaveLength(3);
  });

  it('orders opponents clockwise starting after localPlayerIndex', () => {
    const state = createInitialGame({
      playerCount: 4,
      difficulty: 'mago',
      forbidEvenBids: false,
      quickMode: true,
      playerName: 'André',
    });

    expect(getOrderedOpponents(state.players, 0).map((p) => p.id)).toEqual([1, 2, 3]);
    expect(getOrderedOpponents(state.players, 2).map((p) => p.id)).toEqual([3, 0, 1]);
    expect(getOrderedOpponents(state.players, 3).map((p) => p.id)).toEqual([0, 1, 2]);
  });

  it('maps trick animation origin relative to local seat', () => {
    expect(getSeatTrickOriginClass(2, 2, 4)).toBe('trick-slot--from-bottom');
    expect(getSeatTrickOriginClass(3, 2, 4)).toBe('trick-slot--from-top-left');
    expect(getSeatTrickOriginClass(0, 2, 4)).toBe('trick-slot--from-top');
    expect(getSeatTrickOriginClass(1, 2, 4)).toBe('trick-slot--from-top-right');
  });
});
