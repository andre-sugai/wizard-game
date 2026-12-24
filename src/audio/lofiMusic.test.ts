import { describe, expect, it } from 'vitest';
import {
  MUSIC_TRACKS,
  MusicTrackSelection,
  clampVolume,
  getMusicTrack,
  getMusicVolume,
  getResolvedMusicTrack,
  isLofiPlaying,
  isMusicEnabled,
  resolveTrackForTheme,
  setMusicEnabled,
  setMusicTrack,
  setMusicVolume,
  syncMusicTheme,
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

  it('exposes 6 distinct background tracks with positive BPMs', () => {
    expect(MUSIC_TRACKS).toHaveLength(6);
    const ids = MUSIC_TRACKS.map((t) => t.id);
    expect(ids).toEqual(['tavern', 'arcane', 'forest', 'forge', 'christmas', 'newyear2027']);
    expect(new Set(ids).size).toBe(6);
    for (const track of MUSIC_TRACKS) {
      expect(track.bpm).toBeGreaterThan(0);
      expect(track.title.length).toBeGreaterThan(0);
      expect(track.subtitle.length).toBeGreaterThan(0);
    }
  });

  it('switches tracks safely including auto mode and falls back to tavern on invalid id', () => {
    expect(getMusicTrack()).toBe('tavern');

    for (const id of ['auto', 'arcane', 'forest', 'forge', 'christmas', 'newyear2027', 'tavern'] as const) {
      expect(setMusicTrack(id)).toBe(id);
      expect(getMusicTrack()).toBe(id);
    }

    expect(setMusicTrack('unknown' as MusicTrackSelection)).toBe('tavern');
    expect(getMusicTrack()).toBe('tavern');
  });

  it('resolves tracks 1:1 from table theme in auto mode', () => {
    expect(resolveTrackForTheme('tavern')).toBe('tavern');
    expect(resolveTrackForTheme('arcane')).toBe('arcane');
    expect(resolveTrackForTheme('forest')).toBe('forest');
    expect(resolveTrackForTheme('forge')).toBe('forge');
    expect(resolveTrackForTheme('christmas')).toBe('christmas');
    expect(resolveTrackForTheme('newyear2027')).toBe('newyear2027');

    setMusicTrack('auto');
    expect(syncMusicTheme('forest')).toBe('forest');
    expect(getResolvedMusicTrack()).toBe('forest');
    expect(syncMusicTheme('arcane')).toBe('arcane');
    expect(getResolvedMusicTrack()).toBe('arcane');
    expect(syncMusicTheme('christmas')).toBe('christmas');
    expect(getResolvedMusicTrack()).toBe('christmas');
    expect(syncMusicTheme('newyear2027')).toBe('newyear2027');
    expect(getResolvedMusicTrack()).toBe('newyear2027');

    setMusicTrack('forge');
    expect(syncMusicTheme('tavern')).toBe('forge');
    expect(getResolvedMusicTrack()).toBe('forge');
  });
});
