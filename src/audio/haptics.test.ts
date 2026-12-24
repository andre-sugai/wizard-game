import { describe, expect, it } from 'vitest';
import {
  isHapticsEnabled,
  isHapticsSupported,
  setHapticsEnabled,
  triggerHaptic,
  vibrateExactBid,
  vibrateTrickWin,
  vibrateWizard,
} from './haptics';

describe('haptics controls (Node safe)', () => {
  it('toggles haptics preference and safely no-ops without navigator.vibrate', () => {
    expect(isHapticsSupported()).toBe(false);
    expect(isHapticsEnabled()).toBe(true);

    setHapticsEnabled(false);
    expect(isHapticsEnabled()).toBe(false);
    expect(triggerHaptic(20)).toBe(false);

    setHapticsEnabled(true);
    expect(isHapticsEnabled()).toBe(true);
    expect(vibrateWizard()).toBe(false);
    expect(vibrateTrickWin()).toBe(false);
    expect(vibrateExactBid()).toBe(false);
  });
});
