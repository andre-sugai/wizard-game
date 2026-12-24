import { describe, expect, it, vi } from 'vitest';
import {
  isHapticsEnabled,
  isHapticsSupported,
  setHapticsEnabled,
  triggerHaptic,
  vibrateExactBid,
  vibrateTap,
  vibrateTest,
  vibrateTrickWin,
  vibrateWizard,
} from './haptics';

describe('haptics controls (Node safe)', () => {
  it('toggles haptics preference and safely no-ops without navigator.vibrate', () => {
    expect(isHapticsSupported()).toBe(false);
    expect(isHapticsEnabled()).toBe(true);

    setHapticsEnabled(false);
    expect(isHapticsEnabled()).toBe(false);
    expect(triggerHaptic(35)).toBe(false);

    setHapticsEnabled(true);
    expect(isHapticsEnabled()).toBe(true);
    expect(vibrateTap()).toBe(false);
    expect(vibrateTest()).toBe(false);
    expect(vibrateWizard()).toBe(false);
    expect(vibrateTrickWin()).toBe(false);
    expect(vibrateExactBid()).toBe(false);
  });

  it('dispatches reinforced Android patterns when navigator.vibrate is available and enabled', () => {
    const vibrateMock = vi.fn(() => true);
    const descriptor = Object.getOwnPropertyDescriptor(globalThis.navigator, 'vibrate');

    Object.defineProperty(globalThis.navigator, 'vibrate', {
      value: vibrateMock,
      configurable: true,
      writable: true,
    });

    try {
      setHapticsEnabled(true);
      expect(isHapticsSupported()).toBe(true);

      expect(vibrateTap()).toBe(true);
      expect(vibrateMock).toHaveBeenLastCalledWith(35);

      expect(vibrateTest()).toBe(true);
      expect(vibrateMock).toHaveBeenLastCalledWith([60, 50, 100]);

      expect(vibrateTrickWin()).toBe(true);
      expect(vibrateMock).toHaveBeenLastCalledWith(70);

      expect(vibrateWizard()).toBe(true);
      expect(vibrateMock).toHaveBeenLastCalledWith([60, 45, 110]);

      expect(vibrateExactBid()).toBe(true);
      expect(vibrateMock).toHaveBeenLastCalledWith([55, 50, 55, 50, 120]);

      vibrateMock.mockClear();
      setHapticsEnabled(false);
      expect(vibrateTap()).toBe(false);
      expect(vibrateMock).not.toHaveBeenCalled();
    } finally {
      setHapticsEnabled(true);
      if (descriptor) {
        Object.defineProperty(globalThis.navigator, 'vibrate', descriptor);
      } else {
        Reflect.deleteProperty(globalThis.navigator, 'vibrate');
      }
    }
  });
});
