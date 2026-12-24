const HAPTICS_ENABLED_KEY = 'wizard16bit_haptics_enabled';

let enabledCache: boolean | null = null;

export function isHapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function isHapticsEnabled(): boolean {
  if (enabledCache !== null) return enabledCache;
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(HAPTICS_ENABLED_KEY);
    enabledCache = raw === null ? true : raw === '1';
  } catch {
    enabledCache = true;
  }
  return enabledCache;
}

export function setHapticsEnabled(enabled: boolean): void {
  enabledCache = enabled;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(HAPTICS_ENABLED_KEY, enabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }
}

export function triggerHaptic(pattern: number | number[]): boolean {
  if (!isHapticsEnabled() || !isHapticsSupported()) return false;
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}

export function vibrateWizard(): boolean {
  return triggerHaptic([24, 30, 42]);
}

export function vibrateTrickWin(): boolean {
  return triggerHaptic(22);
}

export function vibrateExactBid(): boolean {
  return triggerHaptic([18, 35, 18, 35, 36]);
}
