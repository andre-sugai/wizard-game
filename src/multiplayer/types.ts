import { GameConfig, GameState, Suit } from '../engine/types';
import { OnlineEmoteEvent, OnlineEmoteId } from './emotes';

export interface OnlineRoomMeta {
  code: string;
  status: 'lobby' | 'playing' | 'finished';
  config: GameConfig;
  version: number;
  trickEndedAt: string | null;
}

export interface OnlineRoomPlayer {
  seatIndex: number;
  name: string;
  avatarId: string;
  isBot: boolean;
}

export interface OnlineRoomSnapshot {
  room: OnlineRoomMeta;
  players: OnlineRoomPlayer[];
  mySeatIndex: number | null;
  isHost: boolean;
  gameView: GameState | null;
}

export type OnlineActionPayload =
  | { actionType: 'CHOOSE_TRUMP'; suit: Suit }
  | { actionType: 'SUBMIT_BID'; bid: number }
  | { actionType: 'PLAY_CARD'; cardId: string }
  | { actionType: 'RESOLVE_TRICK' }
  | { actionType: 'NEXT_ROUND' };

export type OnlineConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export interface OnlineGameBridge {
  roomCode: string;
  seatIndex: number;
  isHost: boolean;
  version: number;
  busy: boolean;
  incomingEmote: OnlineEmoteEvent | null;
  onlineSeatIndexes: number[];
  presenceSynced: boolean;
  connectionStatus: OnlineConnectionStatus;
  error: string | null;
  onAction: (payload: OnlineActionPayload) => Promise<void>;
  onBotStep: () => Promise<void>;
  onReplaceWithBot: (seatIndex: number) => Promise<void>;
  onRematch: () => Promise<void>;
  onSendEmote: (emoteId: OnlineEmoteId) => Promise<void>;
  onLeaveRoom: () => Promise<void>;
}
