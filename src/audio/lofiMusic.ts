import { TableTheme } from '../engine/types';

export type MusicTrackId = 'tavern' | 'arcane' | 'forest' | 'forge' | 'christmas' | 'newyear2027';
export type MusicTrackSelection = 'auto' | MusicTrackId;

export interface MusicTrackMeta {
  id: MusicTrackId;
  title: string;
  subtitle: string;
  bpm: number;
}

type MelodyVoice = 'bell' | 'celesta' | 'flute' | 'chiptune';

interface TrackDefinition extends MusicTrackMeta {
  swingOffset: number;
  vinyl: boolean;
  masterFilterHz: number;
  echoTime: number;
  echoLevel: number;
  chords: number[][];
  bassRoots: number[];
  bassSteps: number[];
  bassWave: OscillatorType;
  kickSteps: number[];
  snareSteps: number[];
  hatSteps: number[];
  harpArpeggio: boolean;
  melodyVoice: MelodyVoice;
  melodyNotes: Record<number, number>;
}

const MUSIC_ENABLED_KEY = 'wizard16bit_music_enabled';
const MUSIC_VOLUME_KEY = 'wizard16bit_music_volume';
const MUSIC_TRACK_KEY = 'wizard16bit_music_track';
const DEFAULT_VOLUME = 0.45;
const DEFAULT_TRACK_ID: MusicTrackId = 'tavern';
const MASTER_SCALE = 0.55;

const SCHEDULE_INTERVAL_MS = 75;
const SCHEDULE_AHEAD_SEC = 0.18;

const TRACK_DEFINITIONS: Record<MusicTrackId, TrackDefinition> = {
  tavern: {
    id: 'tavern',
    title: 'Taverna Lo-Fi',
    subtitle: 'Jazz suave com Rhodes e vinil',
    bpm: 74,
    swingOffset: 0.018,
    vinyl: true,
    masterFilterHz: 2600,
    echoTime: 0.28,
    echoLevel: 0.32,
    chords: [
      // Dm9: D3, F3, A3, C4, E4
      [146.83, 174.61, 220.0, 261.63, 329.63],
      // G13: G2, F3, A3, B3, E4
      [98.0, 174.61, 220.0, 246.94, 329.63],
      // Cmaj9: C3, E3, G3, B3, D4
      [130.81, 164.81, 196.0, 246.94, 293.66],
      // Am9: A2, G3, B3, C4, E4
      [110.0, 196.0, 246.94, 261.63, 329.63],
    ],
    bassRoots: [
      73.42, // D2
      49.0,  // G1
      65.41, // C2
      55.0,  // A1
    ],
    bassSteps: [0, 10],
    bassWave: 'sine',
    kickSteps: [0, 7, 10],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    harpArpeggio: false,
    melodyVoice: 'bell',
    // Sparse 8-bar pentatonic bell melody (step index inside 128-step loop -> Hz)
    melodyNotes: {
      // Bar 0 (Dm9)
      0: 659.25,  // E5
      6: 587.33,  // D5
      10: 523.25, // C5
      // Bar 1 (G13)
      18: 493.88, // B4
      24: 587.33, // D5
      // Bar 2 (Cmaj9)
      32: 659.25, // E5
      38: 783.99, // G5
      44: 659.25, // E5
      // Bar 3 (Am9)
      50: 523.25, // C5
      58: 440.0,  // A4
      // Bar 4 (Dm9)
      64: 587.33, // D5
      70: 659.25, // E5
      76: 783.99, // G5
      // Bar 5 (G13)
      82: 659.25, // E5
      90: 587.33, // D5
      // Bar 6 (Cmaj9)
      96: 523.25, // C5
      104: 587.33,// D5
      110: 659.25,// E5
      // Bar 7 (Am9)
      116: 523.25,// C5
      122: 493.88,// B4
    },
  },
  arcane: {
    id: 'arcane',
    title: 'Torre Arcana',
    subtitle: 'Celesta mística em compasso etéreo',
    bpm: 66,
    swingOffset: 0.008,
    vinyl: false,
    masterFilterHz: 3200,
    echoTime: 0.36,
    echoLevel: 0.4,
    chords: [
      // Em9: E3, G3, B3, D4, F#4
      [164.81, 196.0, 246.94, 293.66, 369.99],
      // Cmaj9: C3, E3, G3, B3, D4
      [130.81, 164.81, 196.0, 246.94, 293.66],
      // Am9: A2, C3, E3, G3, B3
      [110.0, 130.81, 164.81, 196.0, 246.94],
      // Bm7: B2, D3, F#3, A3, D4
      [123.47, 146.83, 185.0, 220.0, 293.66],
    ],
    bassRoots: [
      82.41, // E2
      65.41, // C2
      55.0,  // A1
      61.74, // B1
    ],
    bassSteps: [0, 8],
    bassWave: 'sine',
    kickSteps: [0],
    snareSteps: [12],
    hatSteps: [0, 4, 8, 12],
    harpArpeggio: false,
    melodyVoice: 'celesta',
    melodyNotes: {
      // Bar 0 (Em9)
      0: 739.99,  // F#5
      4: 659.25,  // E5
      10: 587.33, // D5
      // Bar 1 (Cmaj9)
      16: 493.88, // B4
      22: 587.33, // D5
      28: 659.25, // E5
      // Bar 2 (Am9)
      32: 523.25, // C5
      38: 493.88, // B4
      44: 440.0,  // A4
      // Bar 3 (Bm7)
      48: 587.33, // D5
      56: 739.99, // F#5
      // Bar 4 (Em9)
      64: 783.99, // G5
      70: 739.99, // F#5
      76: 659.25, // E5
      // Bar 5 (Cmaj9)
      80: 659.25, // E5
      86: 587.33, // D5
      92: 493.88, // B4
      // Bar 6 (Am9)
      96: 523.25, // C5
      102: 659.25,// E5
      108: 587.33,// D5
      // Bar 7 (Bm7)
      112: 493.88,// B4
      120: 587.33,// D5
    },
  },
  forest: {
    id: 'forest',
    title: 'Bosque dos Elfos',
    subtitle: 'Harpa e flauta élfica de RPG 16-bit',
    bpm: 84,
    swingOffset: 0.012,
    vinyl: false,
    masterFilterHz: 3000,
    echoTime: 0.26,
    echoLevel: 0.3,
    chords: [
      // Fmaj9: F3, A3, C4, E4, G4
      [174.61, 220.0, 261.63, 329.63, 392.0],
      // G6: G2, B2, D3, E3, B3
      [98.0, 123.47, 146.83, 164.81, 246.94],
      // Em7: E3, G3, B3, D4, G4
      [164.81, 196.0, 246.94, 293.66, 392.0],
      // Am9: A2, C3, E3, G3, B3
      [110.0, 130.81, 164.81, 196.0, 246.94],
    ],
    bassRoots: [
      87.31, // F2
      98.0,  // G2
      82.41, // E2
      110.0, // A2
    ],
    bassSteps: [0, 6, 12],
    bassWave: 'sine',
    kickSteps: [0, 6],
    snareSteps: [8],
    hatSteps: [0, 4, 8, 12],
    harpArpeggio: true,
    melodyVoice: 'flute',
    melodyNotes: {
      // Bar 0 (Fmaj9)
      0: 523.25,  // C5
      6: 659.25,  // E5
      12: 587.33, // D5
      // Bar 1 (G6)
      16: 493.88, // B4
      22: 587.33, // D5
      28: 659.25, // E5
      // Bar 2 (Em7)
      32: 783.99, // G5
      38: 659.25, // E5
      44: 587.33, // D5
      // Bar 3 (Am9)
      48: 523.25, // C5
      56: 440.0,  // A4
      // Bar 4 (Fmaj9)
      64: 659.25, // E5
      70: 783.99, // G5
      76: 880.0,  // A5
      // Bar 5 (G6)
      80: 783.99, // G5
      86: 659.25, // E5
      92: 587.33, // D5
      // Bar 6 (Em7)
      96: 659.25, // E5
      104: 587.33,// D5
      110: 493.88,// B4
      // Bar 7 (Am9)
      112: 523.25,// C5
      120: 440.0, // A4
    },
  },
  forge: {
    id: 'forge',
    title: 'Duelo na Forja',
    subtitle: 'Groove 16-bit energético para duelos',
    bpm: 94,
    swingOffset: 0.015,
    vinyl: false,
    masterFilterHz: 2900,
    echoTime: 0.22,
    echoLevel: 0.24,
    chords: [
      // Dm7: D3, F3, A3, C4
      [146.83, 174.61, 220.0, 261.63],
      // Fmaj7: F3, A3, C4, E4
      [174.61, 220.0, 261.63, 329.63],
      // Gm7: G2, Bb2, D3, F3
      [98.0, 116.54, 146.83, 174.61],
      // A7sus4: A2, D3, E3, G3
      [110.0, 146.83, 164.81, 196.0],
    ],
    bassRoots: [
      73.42, // D2
      87.31, // F2
      98.0,  // G2
      110.0, // A2
    ],
    bassSteps: [0, 6, 10, 14],
    bassWave: 'triangle',
    kickSteps: [0, 3, 8, 10],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    harpArpeggio: false,
    melodyVoice: 'chiptune',
    melodyNotes: {
      // Bar 0 (Dm7)
      0: 587.33,  // D5
      3: 659.25,  // E5
      6: 698.46,  // F5
      10: 587.33, // D5
      14: 523.25, // C5
      // Bar 1 (Fmaj7)
      16: 698.46, // F5
      20: 659.25, // E5
      24: 587.33, // D5
      28: 523.25, // C5
      // Bar 2 (Gm7)
      32: 466.16, // Bb4
      36: 587.33, // D5
      40: 783.99, // G5
      44: 698.46, // F5
      // Bar 3 (A7sus4)
      48: 659.25, // E5
      52: 587.33, // D5
      56: 440.0,  // A4
      // Bar 4 (Dm7)
      64: 587.33, // D5
      68: 698.46, // F5
      72: 880.0,  // A5
      76: 783.99, // G5
      // Bar 5 (Fmaj7)
      80: 698.46, // F5
      86: 659.25, // E5
      90: 587.33, // D5
      // Bar 6 (Gm7)
      96: 783.99, // G5
      100: 698.46,// F5
      104: 587.33,// D5
      108: 466.16,// Bb4
      // Bar 7 (A7sus4)
      112: 587.33,// D5
      116: 659.25,// E5
      122: 440.0, // A4
    },
  },
  christmas: {
    id: 'christmas',
    title: 'Noite de Natal',
    subtitle: 'Sinos de celesta e harpa natalina',
    bpm: 76,
    swingOffset: 0.01,
    vinyl: false,
    masterFilterHz: 3300,
    echoTime: 0.32,
    echoLevel: 0.36,
    chords: [
      // Fmaj9: F3, A3, C4, E4, G4
      [174.61, 220.0, 261.63, 329.63, 392.0],
      // Dm9: D3, F3, A3, C4, E4
      [146.83, 174.61, 220.0, 261.63, 329.63],
      // Bbmaj7: Bb2, D3, F3, A3, C4
      [116.54, 146.83, 174.61, 220.0, 261.63],
      // C9sus4: C3, F3, G3, Bb3, D4
      [130.81, 174.61, 196.0, 233.08, 293.66],
    ],
    bassRoots: [
      87.31, // F2
      73.42, // D2
      58.27, // Bb1
      65.41, // C2
    ],
    bassSteps: [0, 8],
    bassWave: 'sine',
    kickSteps: [0, 8],
    snareSteps: [12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    harpArpeggio: true,
    melodyVoice: 'celesta',
    melodyNotes: {
      // Bar 0 (Fmaj9)
      0: 698.46,  // F5
      4: 659.25,  // E5
      8: 698.46,  // F5
      12: 523.25, // C5
      // Bar 1 (Dm9)
      16: 587.33, // D5
      22: 659.25, // E5
      28: 698.46, // F5
      // Bar 2 (Bbmaj7)
      32: 783.99, // G5
      36: 880.0,  // A5
      42: 698.46, // F5
      // Bar 3 (C9sus4)
      48: 659.25, // E5
      54: 587.33, // D5
      60: 523.25, // C5
      // Bar 4 (Fmaj9)
      64: 880.0,  // A5
      68: 783.99, // G5
      72: 698.46, // F5
      76: 659.25, // E5
      // Bar 5 (Dm9)
      80: 698.46, // F5
      86: 587.33, // D5
      92: 523.25, // C5
      // Bar 6 (Bbmaj7)
      96: 587.33, // D5
      100: 698.46,// F5
      106: 783.99,// G5
      // Bar 7 (C9sus4)
      112: 659.25,// E5
      118: 587.33,// D5
      122: 698.46,// F5
    },
  },
  newyear2027: {
    id: 'newyear2027',
    title: 'Virada 2027',
    subtitle: 'Ritmo festivo dourado de Ano Novo',
    bpm: 98,
    swingOffset: 0.014,
    vinyl: false,
    masterFilterHz: 3400,
    echoTime: 0.24,
    echoLevel: 0.3,
    chords: [
      // Cmaj9: C3, E3, G3, B3, D4
      [130.81, 164.81, 196.0, 246.94, 293.66],
      // Gmaj7: G2, B2, D3, F#3, A3
      [98.0, 123.47, 146.83, 185.0, 220.0],
      // Am9: A2, C3, E3, G3, B3
      [110.0, 130.81, 164.81, 196.0, 246.94],
      // Fmaj9: F3, A3, C4, E4, G4
      [174.61, 220.0, 261.63, 329.63, 392.0],
    ],
    bassRoots: [
      65.41, // C2
      98.0,  // G2
      110.0, // A2
      87.31, // F2
    ],
    bassSteps: [0, 6, 10, 14],
    bassWave: 'triangle',
    kickSteps: [0, 4, 8, 10],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    harpArpeggio: false,
    melodyVoice: 'bell',
    melodyNotes: {
      // Bar 0 (Cmaj9)
      0: 523.25,  // C5
      3: 659.25,  // E5
      6: 783.99,  // G5
      10: 659.25, // E5
      14: 783.99, // G5
      // Bar 1 (Gmaj7)
      16: 880.0,  // A5
      20: 783.99, // G5
      24: 659.25, // E5
      28: 587.33, // D5
      // Bar 2 (Am9)
      32: 659.25, // E5
      36: 783.99, // G5
      40: 880.0,  // A5
      44: 783.99, // G5
      // Bar 3 (Fmaj9)
      48: 698.46, // F5
      52: 659.25, // E5
      56: 587.33, // D5
      60: 523.25, // C5
      // Bar 4 (Cmaj9)
      64: 783.99, // G5
      68: 880.0,  // A5
      72: 1046.5, // C6
      76: 783.99, // G5
      // Bar 5 (Gmaj7)
      80: 880.0,  // A5
      86: 783.99, // G5
      90: 659.25, // E5
      // Bar 6 (Am9)
      96: 783.99, // G5
      100: 659.25,// E5
      104: 587.33,// D5
      108: 659.25,// E5
      // Bar 7 (Fmaj9)
      112: 698.46,// F5
      116: 783.99,// G5
      122: 1046.5,// C6
    },
  },
};

export const MUSIC_TRACKS: readonly MusicTrackMeta[] = (
  ['tavern', 'arcane', 'forest', 'forge', 'christmas', 'newyear2027'] as const
).map((id) => {
  const { title, subtitle, bpm } = TRACK_DEFINITIONS[id];
  return { id, title, subtitle, bpm };
});

let enabledCache: boolean | null = null;
let volumeCache: number | null = null;
let trackCache: MusicTrackSelection | null = null;
let activeTheme: TableTheme = 'tavern';

let musicCtx: AudioContext | null = null;
let masterFilter: BiquadFilterNode | null = null;
let masterGain: GainNode | null = null;
let echoDelay: DelayNode | null = null;
let echoGain: GainNode | null = null;
let vinylSource: AudioBufferSourceNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let schedulerId: number | null = null;
let playing = false;
let pausedByVisibility = false;
let nextNoteTime = 0;
let currentStep = 0;

export function isValidMusicTrack(value: string): value is MusicTrackId {
  return (
    value === 'tavern' ||
    value === 'arcane' ||
    value === 'forest' ||
    value === 'forge' ||
    value === 'christmas' ||
    value === 'newyear2027'
  );
}

export function isValidMusicTrackSelection(value: string): value is MusicTrackSelection {
  return value === 'auto' || isValidMusicTrack(value);
}

export function resolveTrackForTheme(theme: TableTheme): MusicTrackId {
  if (isValidMusicTrack(theme)) {
    return theme;
  }
  return DEFAULT_TRACK_ID;
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_VOLUME;
  return Math.max(0, Math.min(1, value));
}

export function isMusicEnabled(): boolean {
  if (enabledCache !== null) return enabledCache;
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(MUSIC_ENABLED_KEY);
    enabledCache = raw === null ? true : raw === '1';
  } catch {
    enabledCache = true;
  }
  return enabledCache;
}

export function setMusicEnabled(enabled: boolean): void {
  enabledCache = enabled;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MUSIC_ENABLED_KEY, enabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }
  if (enabled) {
    startLofiMusic();
  } else {
    stopLofiMusic();
  }
}

export function getMusicVolume(): number {
  if (volumeCache !== null) return volumeCache;
  if (typeof window === 'undefined') return DEFAULT_VOLUME;
  try {
    const raw = window.localStorage.getItem(MUSIC_VOLUME_KEY);
    volumeCache = raw === null ? DEFAULT_VOLUME : clampVolume(parseFloat(raw));
  } catch {
    volumeCache = DEFAULT_VOLUME;
  }
  return volumeCache;
}

export function setMusicVolume(volume: number): number {
  const clamped = clampVolume(volume);
  volumeCache = clamped;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MUSIC_VOLUME_KEY, clamped.toFixed(2));
    } catch {
      // ignore storage errors
    }
  }
  if (musicCtx && masterGain && playing) {
    masterGain.gain.setTargetAtTime(Math.max(0.0001, clamped * MASTER_SCALE), musicCtx.currentTime, 0.04);
  }
  return clamped;
}

export function getMusicTrack(): MusicTrackSelection {
  if (trackCache !== null) return trackCache;
  if (typeof window === 'undefined') return DEFAULT_TRACK_ID;
  try {
    const raw = window.localStorage.getItem(MUSIC_TRACK_KEY);
    trackCache = raw && isValidMusicTrackSelection(raw) ? raw : DEFAULT_TRACK_ID;
  } catch {
    trackCache = DEFAULT_TRACK_ID;
  }
  return trackCache;
}

export function getResolvedMusicTrack(theme: TableTheme = activeTheme): MusicTrackId {
  const selection = getMusicTrack();
  return selection === 'auto' ? resolveTrackForTheme(theme) : selection;
}

function getActiveTrack(): TrackDefinition {
  return TRACK_DEFINITIONS[getResolvedMusicTrack()];
}

function applyTrackAudioSettings(ctx: AudioContext, track: TrackDefinition): void {
  const now = ctx.currentTime;
  if (masterFilter) {
    masterFilter.frequency.setTargetAtTime(track.masterFilterHz, now, 0.08);
  }
  if (echoDelay) {
    echoDelay.delayTime.setTargetAtTime(track.echoTime, now, 0.08);
  }
  if (echoGain) {
    echoGain.gain.setTargetAtTime(track.echoLevel, now, 0.08);
  }
  if (track.vinyl) {
    startVinylCrackle(ctx);
  } else {
    stopVinylCrackle();
  }
}

export function setMusicTrack(selection: MusicTrackSelection): MusicTrackSelection {
  const normalized: MusicTrackSelection = isValidMusicTrackSelection(selection)
    ? selection
    : DEFAULT_TRACK_ID;
  trackCache = normalized;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MUSIC_TRACK_KEY, normalized);
    } catch {
      // ignore storage errors
    }
  }
  if (musicCtx && playing) {
    applyTrackAudioSettings(musicCtx, getActiveTrack());
    currentStep = 0;
    nextNoteTime = musicCtx.currentTime + 0.06;
  }
  return normalized;
}

export function syncMusicTheme(theme: TableTheme): MusicTrackId {
  const prevResolved = getResolvedMusicTrack(activeTheme);
  activeTheme = theme;
  const nextResolved = getResolvedMusicTrack(theme);

  if (getMusicTrack() === 'auto' && musicCtx && playing && prevResolved !== nextResolved) {
    applyTrackAudioSettings(musicCtx, TRACK_DEFINITIONS[nextResolved]);
    currentStep = 0;
    nextNoteTime = musicCtx.currentTime + 0.06;
  }

  return nextResolved;
}

export function isLofiPlaying(): boolean {
  return playing;
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!musicCtx) {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;

    musicCtx = new AudioCtor();

    masterFilter = musicCtx.createBiquadFilter();
    masterFilter.type = 'lowpass';
    masterFilter.frequency.value = 2600;
    masterFilter.Q.value = 0.7;

    masterGain = musicCtx.createGain();
    masterGain.gain.value = 0.0001;

    echoDelay = musicCtx.createDelay(1.0);
    echoDelay.delayTime.value = 0.28;

    echoGain = musicCtx.createGain();
    echoGain.gain.value = 0.32;

    masterFilter.connect(masterGain);
    masterGain.connect(musicCtx.destination);

    echoDelay.connect(echoGain);
    echoGain.connect(masterFilter);
  }
  return musicCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function createVinylBuffer(ctx: AudioContext): AudioBuffer {
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    // Soft pink-ish bed
    last = (last + 0.04 * white) / 1.04;
    let sample = last * 0.65;
    // Sparse tiny dust ticks
    if (Math.random() < 0.0006) {
      sample += (Math.random() * 2 - 1) * 0.38;
    }
    data[i] = sample;
  }
  return buffer;
}

function startVinylCrackle(ctx: AudioContext): void {
  if (!masterFilter || vinylSource) return;
  const src = ctx.createBufferSource();
  src.buffer = createVinylBuffer(ctx);
  src.loop = true;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.value = 2400;
  bandpass.Q.value = 0.9;

  const gain = ctx.createGain();
  gain.gain.value = 0.022;

  src.connect(bandpass);
  bandpass.connect(gain);
  gain.connect(masterFilter);
  src.start();
  vinylSource = src;
}

function stopVinylCrackle(): void {
  if (vinylSource) {
    try {
      vinylSource.stop();
      vinylSource.disconnect();
    } catch {
      // ignore if already stopped
    }
    vinylSource = null;
  }
}

function scheduleChord(ctx: AudioContext, freqs: number[], startTime: number, duration: number): void {
  if (!masterFilter) return;
  freqs.forEach((freq, idx) => {
    const time = startTime + idx * 0.018;
    const oscTri = ctx.createOscillator();
    const oscSine = ctx.createOscillator();
    const env = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    oscTri.type = 'triangle';
    oscTri.frequency.setValueAtTime(freq, time);
    oscTri.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 3.5, time);

    oscSine.type = 'sine';
    oscSine.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, time);
    filter.frequency.exponentialRampToValueAtTime(620, time + duration);

    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.052, time + 0.06);
    env.gain.exponentialRampToValueAtTime(0.024, time + duration * 0.45);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    oscTri.connect(filter);
    oscSine.connect(filter);
    filter.connect(env);
    env.connect(masterFilter!);

    oscTri.start(time);
    oscSine.start(time);
    oscTri.stop(time + duration + 0.04);
    oscSine.stop(time + duration + 0.04);
  });
}

function scheduleHarpPluck(ctx: AudioContext, freq: number, startTime: number): void {
  if (!masterFilter || !echoDelay) return;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq * 2, startTime);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2200, startTime);
  filter.frequency.exponentialRampToValueAtTime(750, startTime + 0.42);

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(0.036, startTime + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.44);

  osc.connect(filter);
  filter.connect(env);
  env.connect(masterFilter);
  env.connect(echoDelay);

  osc.start(startTime);
  osc.stop(startTime + 0.46);
}

function scheduleBass(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  wave: OscillatorType,
): void {
  if (!masterFilter) return;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();

  osc.type = wave;
  osc.frequency.setValueAtTime(freq, startTime);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(wave === 'triangle' ? 380 : 280, startTime);

  const peak = wave === 'triangle' ? 0.14 : 0.18;
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(peak, startTime + 0.025);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(filter);
  filter.connect(env);
  env.connect(masterFilter);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.03);
}

function scheduleKick(ctx: AudioContext, startTime: number): void {
  if (!masterFilter) return;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(115, startTime);
  osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.14);

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(0.22, startTime + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.22);

  osc.connect(env);
  env.connect(masterFilter);

  osc.start(startTime);
  osc.stop(startTime + 0.24);
}

function scheduleSnare(ctx: AudioContext, startTime: number): void {
  if (!masterFilter) return;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(1350, startTime);
  bandpass.Q.setValueAtTime(1.1, startTime);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(0.085, startTime + 0.005);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.11);

  src.connect(bandpass);
  bandpass.connect(env);
  env.connect(masterFilter);

  src.start(startTime);
  src.stop(startTime + 0.13);
}

function scheduleHat(ctx: AudioContext, startTime: number, strong: boolean): void {
  if (!masterFilter) return;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.setValueAtTime(5200, startTime);

  const env = ctx.createGain();
  const peak = strong ? 0.028 : 0.016;
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(peak, startTime + 0.003);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.045);

  src.connect(highpass);
  highpass.connect(env);
  env.connect(masterFilter);

  src.start(startTime);
  src.stop(startTime + 0.055);
}

function scheduleMelody(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  voice: MelodyVoice,
): void {
  if (!masterFilter || !echoDelay) return;

  if (voice === 'celesta') {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const env = ctx.createGain();
    const overEnv = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(0.046, startTime + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.85);

    overEnv.gain.setValueAtTime(0.0001, startTime);
    overEnv.gain.linearRampToValueAtTime(0.018, startTime + 0.008);
    overEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.45);

    osc.connect(env);
    overtone.connect(overEnv);
    overEnv.connect(env);
    env.connect(masterFilter);
    env.connect(echoDelay);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + 0.88);
    overtone.stop(startTime + 0.48);
    return;
  }

  if (voice === 'flute') {
    const osc = ctx.createOscillator();
    const breath = ctx.createOscillator();
    const breathGain = ctx.createGain();
    const env = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    breath.type = 'triangle';
    breath.frequency.setValueAtTime(freq, startTime);
    breathGain.gain.setValueAtTime(0.16, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(0.052, startTime + 0.065);
    env.gain.exponentialRampToValueAtTime(0.03, startTime + 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.68);

    osc.connect(env);
    breath.connect(breathGain);
    breathGain.connect(env);
    env.connect(masterFilter);
    env.connect(echoDelay);

    osc.start(startTime);
    breath.start(startTime);
    osc.stop(startTime + 0.72);
    breath.stop(startTime + 0.72);
    return;
  }

  if (voice === 'chiptune') {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(0.032, startTime + 0.008);
    env.gain.exponentialRampToValueAtTime(0.012, startTime + 0.14);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.28);

    osc.connect(filter);
    filter.connect(env);
    env.connect(masterFilter);
    env.connect(echoDelay);

    osc.start(startTime);
    osc.stop(startTime + 0.3);
    return;
  }

  // Default: soft tavern bell
  const osc = ctx.createOscillator();
  const env = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, startTime);

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(0.048, startTime + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.55);

  osc.connect(env);
  env.connect(masterFilter);
  env.connect(echoDelay);

  osc.start(startTime);
  osc.stop(startTime + 0.58);
}

function scheduleStep(
  ctx: AudioContext,
  track: TrackDefinition,
  step: number,
  baseTime: number,
  secondsPerBeat: number,
): void {
  const swing = step % 2 === 1 ? track.swingOffset : 0;
  const t = baseTime + swing;
  const barIn4 = Math.floor(step / 16) % 4;
  const stepInBar = step % 16;
  const chord = track.chords[barIn4];

  // Chord pad on downbeat of each bar
  if (stepInBar === 0) {
    scheduleChord(ctx, chord, t, secondsPerBeat * 3.85);
  }

  // Plucked harp arpeggio on forest track
  if (track.harpArpeggio && stepInBar % 4 === 0) {
    const arpIdx = Math.floor(stepInBar / 4) % chord.length;
    scheduleHarpPluck(ctx, chord[arpIdx], t);
  }

  // Bassline
  if (track.bassSteps.includes(stepInBar)) {
    const duration = stepInBar === 0 ? secondsPerBeat * 1.9 : secondsPerBeat * 1.15;
    scheduleBass(ctx, track.bassRoots[barIn4], t, duration, track.bassWave);
  }

  // Kick
  if (track.kickSteps.includes(stepInBar)) {
    scheduleKick(ctx, t);
  }

  // Soft snare / rim
  if (track.snareSteps.includes(stepInBar)) {
    scheduleSnare(ctx, t);
  }

  // Hi-hats
  if (track.hatSteps.includes(stepInBar)) {
    scheduleHat(ctx, t, stepInBar % 4 === 0);
  }

  // 8-bar melody
  const melodyFreq = track.melodyNotes[step % 128];
  if (melodyFreq !== undefined) {
    scheduleMelody(ctx, melodyFreq, t, track.melodyVoice);
  }
}

function tickScheduler(): void {
  if (!musicCtx || !playing) return;
  const track = getActiveTrack();
  const secondsPerBeat = 60 / track.bpm;
  const sixteenth = secondsPerBeat / 4;

  while (nextNoteTime < musicCtx.currentTime + SCHEDULE_AHEAD_SEC) {
    scheduleStep(musicCtx, track, currentStep, nextNoteTime, secondsPerBeat);
    nextNoteTime += sixteenth;
    currentStep = (currentStep + 1) % 128;
  }
}

export function startLofiMusic(): void {
  if (!isMusicEnabled()) return;
  const ctx = ensureContext();
  if (!ctx || !masterGain) return;

  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }

  pausedByVisibility = false;
  if (playing) {
    masterGain.gain.setTargetAtTime(Math.max(0.0001, getMusicVolume() * MASTER_SCALE), ctx.currentTime, 0.05);
    return;
  }

  playing = true;
  currentStep = 0;
  nextNoteTime = ctx.currentTime + 0.06;
  masterGain.gain.setTargetAtTime(Math.max(0.0001, getMusicVolume() * MASTER_SCALE), ctx.currentTime, 0.12);
  applyTrackAudioSettings(ctx, getActiveTrack());

  if (schedulerId === null) {
    schedulerId = window.setInterval(tickScheduler, SCHEDULE_INTERVAL_MS);
  }
}

export function stopLofiMusic(): void {
  playing = false;
  pausedByVisibility = false;
  if (schedulerId !== null) {
    window.clearInterval(schedulerId);
    schedulerId = null;
  }
  stopVinylCrackle();
  if (musicCtx && masterGain) {
    masterGain.gain.setTargetAtTime(0.0001, musicCtx.currentTime, 0.06);
  }
}

export function pauseLofiForHiddenTab(): void {
  if (!playing) return;
  pausedByVisibility = true;
  if (schedulerId !== null) {
    window.clearInterval(schedulerId);
    schedulerId = null;
  }
  if (musicCtx && masterGain) {
    masterGain.gain.setTargetAtTime(0.0001, musicCtx.currentTime, 0.05);
  }
}

export function resumeLofiForVisibleTab(): void {
  if (!pausedByVisibility || !isMusicEnabled()) return;
  pausedByVisibility = false;
  if (!musicCtx || !masterGain) return;
  if (musicCtx.state === 'suspended') {
    void musicCtx.resume().catch(() => {});
  }
  nextNoteTime = musicCtx.currentTime + 0.08;
  masterGain.gain.setTargetAtTime(Math.max(0.0001, getMusicVolume() * MASTER_SCALE), musicCtx.currentTime, 0.12);
  if (schedulerId === null) {
    schedulerId = window.setInterval(tickScheduler, SCHEDULE_INTERVAL_MS);
  }
}
