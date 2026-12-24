export const ONLINE_EMOTES = [
  { id: 'boa', label: 'Boa!' },
  { id: 'eita', label: 'Eita!' },
  { id: 'cravei', label: 'Cravei!' },
  { id: 'mago', label: 'Mago?!' },
  { id: 'haha', label: 'Haha!' },
  { id: 'calma', label: 'Calma...' },
] as const;

export type OnlineEmoteId = (typeof ONLINE_EMOTES)[number]['id'];

export interface OnlineEmoteEvent {
  seatIndex: number;
  emoteId: OnlineEmoteId;
  text: string;
  sentAt: number;
  key: number;
}

const EMOTE_LABELS = new Map<string, string>(
  ONLINE_EMOTES.map((item) => [item.id, item.label]),
);

export function resolveOnlineEmote(
  emoteId: unknown,
): { id: OnlineEmoteId; label: string } | null {
  if (typeof emoteId !== 'string') return null;
  const label = EMOTE_LABELS.get(emoteId);
  if (!label) return null;
  return { id: emoteId as OnlineEmoteId, label };
}

export function parseOnlineEmotePayload(
  payload: unknown,
): Omit<OnlineEmoteEvent, 'key'> | null {
  if (!payload || typeof payload !== 'object') return null;
  const raw = payload as Record<string, unknown>;
  const seatIndex = raw.seatIndex;
  if (typeof seatIndex !== 'number' || !Number.isInteger(seatIndex) || seatIndex < 0) {
    return null;
  }

  const emote = resolveOnlineEmote(raw.emoteId);
  if (!emote) return null;

  const sentAt =
    typeof raw.sentAt === 'number' && Number.isFinite(raw.sentAt)
      ? raw.sentAt
      : Date.now();

  return {
    seatIndex,
    emoteId: emote.id,
    text: emote.label,
    sentAt,
  };
}
