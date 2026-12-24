import { describe, expect, it } from 'vitest';
import { createInitialGame } from './wizardEngine';
import {
  SAVED_GAME_STORAGE_KEY,
  clearSavedGame,
  loadSavedGame,
  saveGameSnapshot,
} from './savedGame';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

describe('savedGame persistence', () => {
  it('saves and loads an active game snapshot', () => {
    const store = createMemoryStorage();
    const state = createInitialGame({
      playerCount: 4,
      difficulty: 'mago',
      forbidEvenBids: false,
      quickMode: true,
      playerName: 'André',
    });

    saveGameSnapshot(state, 'forge', store);
    const loaded = loadSavedGame(store);

    expect(loaded).not.toBeNull();
    expect(loaded?.version).toBe(1);
    expect(loaded?.tableTheme).toBe('forge');
    expect(loaded?.state.round).toBe(1);
    expect(loaded?.state.players[0].name).toBe('André');
  });

  it('clears saved game when phase reaches GAME_OVER', () => {
    const store = createMemoryStorage();
    const state = createInitialGame({
      playerCount: 4,
      difficulty: 'mago',
      forbidEvenBids: false,
      quickMode: true,
      playerName: 'André',
    });

    saveGameSnapshot(state, 'tavern', store);
    expect(loadSavedGame(store)).not.toBeNull();

    saveGameSnapshot({ ...state, phase: 'GAME_OVER' }, 'tavern', store);
    expect(loadSavedGame(store)).toBeNull();
  });

  it('returns null for corrupted or invalid snapshots and clears cleanly', () => {
    const store = createMemoryStorage();
    store.setItem(SAVED_GAME_STORAGE_KEY, '{not-json');
    expect(loadSavedGame(store)).toBeNull();

    store.setItem(SAVED_GAME_STORAGE_KEY, JSON.stringify({ version: 99, state: {} }));
    expect(loadSavedGame(store)).toBeNull();

    clearSavedGame(store);
    expect(store.getItem(SAVED_GAME_STORAGE_KEY)).toBeNull();
  });
});
