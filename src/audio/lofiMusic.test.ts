import { describe, expect, it } from 'vitest';
import {
  clampVolume,
  getMusicVolume,
  isLofiPlaying,
  isMusicEnabled,
  setMusicEnabled,
  setMusicVolume,
} from './lofiMusic';

describe('Lo-Fi music controls (Node safe)', () => {
  it('clamps volume strictly between 0 and 1', () => {
    expect(clampVolume(-0.4)).toBe(0);
    expect(clampVolume(0)).toBe(0);
    expect(clampVolume(0.6)).toBe(0.6);
    expect(clampVolume(1)).toBe(1);
    expect(clampVolume(1.8)).toBe(1);
    expect(clampVolume(Number.NaN)).toBeCloseTo(0.45);
  });

  it('toggles music enabled state and updates cached volume safely without AudioContext', () => {
    setMusicVolume(0.75);
    expect(getMusicVolume()).toBe(0.75);
    expect(setMusicVolume(2.5)).toBe(1);
    expect(getMusicVolume()).toBe(1);

    setMusicEnabled(false);
    expect(isMusicEnabled()).toBe(false);
    expect(isLofiPlaying()).toBe(false);

    setMusicEnabled(true);
    expect(isMusicEnabled()).toBe(true);
    // In Node there is no window/AudioContext, so playback remains false without throwing
    expect(isLofiPlaying()).toBe(false);
  });
});
