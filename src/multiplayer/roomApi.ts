import { GameConfig } from '../engine/types';
import { OnlineEmoteEvent, OnlineEmoteId, parseOnlineEmotePayload } from './emotes';
import { getSupabaseClient } from './supabaseClient';
import { OnlineActionPayload, OnlineConnectionStatus, OnlineRoomSnapshot } from './types';

const PLAYER_TOKEN_KEY = 'wizard16bit_online_player_token';
const ACTIVE_ROOM_KEY = 'wizard16bit_online_room_code';

function createRandomToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tok-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function getOrCreatePlayerToken(): string {
  if (typeof window === 'undefined') return 'ssr-token';
  try {
    const existing = window.localStorage.getItem(PLAYER_TOKEN_KEY);
    if (existing && existing.length >= 8) return existing;
    const token = createRandomToken();
    window.localStorage.setItem(PLAYER_TOKEN_KEY, token);
    return token;
  } catch {
    return createRandomToken();
  }
}

export function getStoredOnlineRoomCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const code = window.localStorage.getItem(ACTIVE_ROOM_KEY);
    return code && code.length >= 4 ? code : null;
  } catch {
    return null;
  }
}

export function saveStoredOnlineRoomCode(code: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (code) {
      window.localStorage.setItem(ACTIVE_ROOM_KEY, code.toUpperCase());
    } else {
      window.localStorage.removeItem(ACTIVE_ROOM_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function buildRoomInviteUrl(code: string): string {
  if (typeof window === 'undefined') return `?sala=${code.toUpperCase()}`;
  const url = new URL(window.location.href);
  url.searchParams.set('sala', code.toUpperCase());
  return url.toString();
}

export function readRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = new URLSearchParams(window.location.search).get('sala');
    if (!raw) return null;
    const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    return cleaned.length >= 4 ? cleaned : null;
  } catch {
    return null;
  }
}

export function clearRoomCodeFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('sala')) {
      url.searchParams.delete('sala');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // ignore history errors
  }
}

async function invokeRoomFunction<T>(body: Record<string, unknown>): Promise<T> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase não configurado neste ambiente.');
  }

  const playerToken = getOrCreatePlayerToken();
  const { data, error } = await client.functions.invoke<T & { error?: string }>('wizard-room', {
    body: { ...body, playerToken },
  });

  if (error) {
    const message =
      (typeof data === 'object' && data && 'error' in data && typeof data.error === 'string'
        ? data.error
        : null) ??
      error.message ??
      'Erro de comunicação com o servidor multiplayer.';
    throw new Error(message);
  }

  if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
    throw new Error(data.error);
  }

  return data as T;
}

export async function createOnlineRoom(config: GameConfig): Promise<OnlineRoomSnapshot> {
  const snapshot = await invokeRoomFunction<OnlineRoomSnapshot>({
    op: 'create_room',
    config,
    playerName: config.playerName.trim() || 'Anfitrião',
    avatarId: config.playerAvatarId || 'hero',
  });
  saveStoredOnlineRoomCode(snapshot.room.code);
  return snapshot;
}

export async function joinOnlineRoom(
  code: string,
  playerName: string,
  avatarId: string,
): Promise<OnlineRoomSnapshot> {
  const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const snapshot = await invokeRoomFunction<OnlineRoomSnapshot>({
    op: 'join_room',
    code: cleanCode,
    playerName: playerName.trim() || 'Jogador',
    avatarId: avatarId || 'hero',
  });
  saveStoredOnlineRoomCode(snapshot.room.code);
  return snapshot;
}

export async function fetchOnlineRoomState(code: string): Promise<OnlineRoomSnapshot> {
  return invokeRoomFunction<OnlineRoomSnapshot>({
    op: 'get_state',
    code: code.trim().toUpperCase(),
  });
}

export async function leaveOnlineRoom(code: string): Promise<void> {
  saveStoredOnlineRoomCode(null);
  await invokeRoomFunction<{ ok: boolean }>({
    op: 'leave_room',
    code: code.trim().toUpperCase(),
  }).catch(() => {});
}

export async function startOnlineGame(
  code: string,
  fillWithBots: boolean,
): Promise<OnlineRoomSnapshot> {
  return invokeRoomFunction<OnlineRoomSnapshot>({
    op: 'start_game',
    code: code.trim().toUpperCase(),
    fillWithBots,
  });
}

export async function rematchOnlineGame(code: string): Promise<OnlineRoomSnapshot> {
  return invokeRoomFunction<OnlineRoomSnapshot>({
    op: 'rematch',
    code: code.trim().toUpperCase(),
  });
}

export async function replaceSeatWithBot(
  code: string,
  seatIndex: number,
): Promise<OnlineRoomSnapshot> {
  return invokeRoomFunction<OnlineRoomSnapshot>({
    op: 'replace_with_bot',
    code: code.trim().toUpperCase(),
    seatIndex,
  });
}

export async function sendOnlineAction(
  code: string,
  expectedVersion: number,
  payload: OnlineActionPayload,
): Promise<OnlineRoomSnapshot> {
  return invokeRoomFunction<OnlineRoomSnapshot>({
    op: 'action',
    code: code.trim().toUpperCase(),
    expectedVersion,
    ...payload,
  });
}

export async function sendOnlineBotStep(
  code: string,
  expectedVersion: number,
): Promise<OnlineRoomSnapshot> {
  return invokeRoomFunction<OnlineRoomSnapshot>({
    op: 'bot_step',
    code: code.trim().toUpperCase(),
    expectedVersion,
  });
}

export interface OnlineRoomSubscription {
  sendEmote: (seatIndex: number, emoteId: OnlineEmoteId) => Promise<void>;
  trackSeat: (seatIndex: number) => Promise<void>;
  unsubscribe: () => void;
}

export function subscribeToOnlineRoom(
  code: string,
  onRoomUpdated: () => void,
  onEmote?: (emote: Omit<OnlineEmoteEvent, 'key'>) => void,
  onPresenceChange?: (seatIndexes: number[]) => void,
  onConnectionChange?: (status: OnlineConnectionStatus) => void,
): OnlineRoomSubscription {
  const client = getSupabaseClient();
  if (!client) {
    return {
      sendEmote: async () => {},
      trackSeat: async () => {},
      unsubscribe: () => {},
    };
  }

  const cleanCode = code.trim().toUpperCase();
  let trackedSeat: number | null = null;
  let subscribed = false;

  const channel = client
    .channel(`wizard-room:${cleanCode}`, {
      config: {
        broadcast: { self: false },
        presence: { key: getOrCreatePlayerToken() },
      },
    })
    .on('broadcast', { event: 'room_updated' }, () => {
      onRoomUpdated();
    })
    .on('broadcast', { event: 'player_emote' }, (message: { payload?: unknown }) => {
      const parsed = parseOnlineEmotePayload(message.payload);
      if (parsed) onEmote?.(parsed);
    })
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState() as Record<string, Array<{ seatIndex?: unknown }>>;
      const seats = new Set<number>();
      for (const metas of Object.values(state)) {
        for (const meta of metas) {
          if (typeof meta?.seatIndex === 'number' && Number.isInteger(meta.seatIndex) && meta.seatIndex >= 0) {
            seats.add(meta.seatIndex);
          }
        }
      }
      onPresenceChange?.(Array.from(seats));
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        subscribed = true;
        onConnectionChange?.('connected');
        if (trackedSeat !== null) {
          void channel.track({ seatIndex: trackedSeat, onlineAt: Date.now() }).catch(() => {});
        }
      } else if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR') {
        subscribed = false;
        onConnectionChange?.('reconnecting');
      } else if (status === 'CLOSED') {
        subscribed = false;
        onConnectionChange?.('disconnected');
      }
    });

  return {
    sendEmote: async (seatIndex: number, emoteId: OnlineEmoteId) => {
      try {
        await channel.send({
          type: 'broadcast',
          event: 'player_emote',
          payload: { seatIndex, emoteId, sentAt: Date.now() },
        });
      } catch {
        // non-fatal broadcast error
      }
    },
    trackSeat: async (seatIndex: number) => {
      trackedSeat = seatIndex;
      if (!subscribed) return;
      try {
        await channel.track({ seatIndex, onlineAt: Date.now() });
      } catch {
        // non-fatal presence error
      }
    },
    unsubscribe: () => {
      subscribed = false;
      void client.removeChannel(channel);
    },
  };
}
