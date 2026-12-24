import { describe, expect, it } from 'vitest';
import { ONLINE_EMOTES, parseOnlineEmotePayload, resolveOnlineEmote } from './emotes';

describe('online emotes', () => {
  it('resolve emotes válidos da whitelist', () => {
    for (const item of ONLINE_EMOTES) {
      expect(resolveOnlineEmote(item.id)).toEqual(item);
    }
  });

  it('rejeita emotes desconhecidos', () => {
    expect(resolveOnlineEmote('desconhecido')).toBeNull();
    expect(resolveOnlineEmote('')).toBeNull();
    expect(resolveOnlineEmote(null)).toBeNull();
  });

  it('faz parse de payload válido de broadcast', () => {
    const parsed = parseOnlineEmotePayload({
      seatIndex: 2,
      emoteId: 'mago',
      sentAt: 1700000000000,
    });
    expect(parsed).toEqual({
      seatIndex: 2,
      emoteId: 'mago',
      text: 'Mago?!',
      sentAt: 1700000000000,
    });
  });

  it('usa fallback numérico para sentAt ausente ou inválido', () => {
    const parsed = parseOnlineEmotePayload({
      seatIndex: 0,
      emoteId: 'boa',
      sentAt: Number.NaN,
    });
    expect(parsed?.seatIndex).toBe(0);
    expect(parsed?.emoteId).toBe('boa');
    expect(Number.isFinite(parsed?.sentAt)).toBe(true);
  });

  it('rejeita seatIndex inválido ou payload não-objeto', () => {
    expect(parseOnlineEmotePayload({ seatIndex: -1, emoteId: 'boa' })).toBeNull();
    expect(parseOnlineEmotePayload({ seatIndex: 1.5, emoteId: 'boa' })).toBeNull();
    expect(parseOnlineEmotePayload({ seatIndex: '1', emoteId: 'boa' })).toBeNull();
    expect(parseOnlineEmotePayload({ seatIndex: 0, emoteId: 'hack' })).toBeNull();
    expect(parseOnlineEmotePayload(null)).toBeNull();
    expect(parseOnlineEmotePayload('boa')).toBeNull();
  });
});
