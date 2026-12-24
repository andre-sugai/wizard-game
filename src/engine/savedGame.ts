import { GameState, TableTheme } from './types';

export const SAVED_GAME_STORAGE_KEY = 'wizard16bit_saved_game_v1';

export interface SavedGameSnapshot {
  version: 1;
  savedAtIso: string;
  tableTheme: TableTheme;
  state: GameState;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isValidSnapshot(value: unknown): value is SavedGameSnapshot {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<SavedGameSnapshot>;
  if (candidate.version !== 1) return false;
  if (typeof candidate.savedAtIso !== 'string') return false;
  if (!candidate.state || typeof candidate.state !== 'object') return false;

  const state = candidate.state;
  if (state.phase === 'GAME_OVER') return false;
  if (!Array.isArray(state.players)) return false;
  if (state.players.length < 3 || state.players.length > 6) return false;
  if (!state.players[0] || state.players[0].isHuman !== true) return false;
  if (typeof state.round !== 'number' || state.round < 1) return false;
  if (typeof state.maxRounds !== 'number' || state.maxRounds < state.round) return false;

  return true;
}

export function loadSavedGame(storage?: StorageLike | null): SavedGameSnapshot | null {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return null;

  try {
    const raw = store.getItem(SAVED_GAME_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveGameSnapshot(
  state: GameState,
  tableTheme: TableTheme,
  storage?: StorageLike | null,
): void {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return;

  if (state.phase === 'GAME_OVER') {
    clearSavedGame(store);
    return;
  }

  const snapshot: SavedGameSnapshot = {
    version: 1,
    savedAtIso: new Date().toISOString(),
    tableTheme,
    state,
  };

  try {
    store.setItem(SAVED_GAME_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSavedGame(storage?: StorageLike | null): void {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return;

  try {
    store.removeItem(SAVED_GAME_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
