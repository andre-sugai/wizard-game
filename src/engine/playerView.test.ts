import { describe, expect, it } from 'vitest';
import { createInitialGame, startRound } from './wizardEngine';
import {
  canPlayerBidNow,
  getOrderedOpponents,
  getPlayerView,
  getSeatTrickOriginClass,
  isTournamentDealerStage,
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

  it('masks opponent bids during simultaneous bidding in Modo Livre while preserving own bid', () => {
    let state = createInitialGame({
      playerCount: 4,
      difficulty: 'mago',
      forbidEvenBids: false,
      quickMode: true,
      playerName: 'André',
    });
    state = {
      ...startRound(state, 3, 0),
      phase: 'BIDDING',
      simultaneousBidding: true,
      players: state.players.map((p, idx) => ({
        ...p,
        bid: idx === 0 ? 1 : idx === 2 ? 2 : null,
      })),
    };

    const view = getPlayerView(state, 0);
    expect(view.players[0].bid).toBe(1);
    expect(view.players[0].bidSubmitted).toBe(true);
    expect(view.players[1].bid).toBeNull();
    expect(view.players[1].bidSubmitted).toBe(false);
    expect(view.players[2].bid).toBeNull();
    expect(view.players[2].bidSubmitted).toBe(true);

    expect(canPlayerBidNow(state, 0)).toBe(false);
    expect(canPlayerBidNow(state, 1)).toBe(true);
    expect(canPlayerBidNow(state, 2)).toBe(false);
    expect(canPlayerBidNow(state, 3)).toBe(true);
  });

  it('enforces two-stage Tournament Mode and reveals bids only when dealer stage begins', () => {
    let state = createInitialGame({
      playerCount: 4,
      difficulty: 'mago',
      forbidEvenBids: true,
      quickMode: true,
      playerName: 'André',
    });
    state = {
      ...startRound(state, 3, 0),
      phase: 'BIDDING',
      dealerIndex: 0,
      simultaneousBidding: true,
      players: state.players.map((p, idx) => ({
        ...p,
        bid: idx === 1 ? 1 : idx === 2 ? 0 : null,
      })),
    };

    // Stage 1: player 3 has not bid yet, so dealer (0) must wait and bids remain hidden
    expect(isTournamentDealerStage(state)).toBe(false);
    expect(canPlayerBidNow(state, 0)).toBe(false);
    expect(canPlayerBidNow(state, 3)).toBe(true);
    expect(getPlayerView(state, 0).players[1].bid).toBeNull();
    expect(getPlayerView(state, 0).players[1].bidSubmitted).toBe(true);

    // Stage 2: all non-dealers ready -> dealer bids last seeing all bids
    state = {
      ...state,
      players: state.players.map((p, idx) => (idx === 3 ? { ...p, bid: 1 } : p)),
    };
    expect(isTournamentDealerStage(state)).toBe(true);
    expect(canPlayerBidNow(state, 0)).toBe(true);
    expect(getPlayerView(state, 0).players[1].bid).toBe(1);
    expect(getPlayerView(state, 0).players[2].bid).toBe(0);
    expect(getPlayerView(state, 0).players[3].bid).toBe(1);
  });
});
