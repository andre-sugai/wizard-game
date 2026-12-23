const MUSIC_ENABLED_KEY = 'wizard16bit_music_enabled';
const MUSIC_VOLUME_KEY = 'wizard16bit_music_volume';
const DEFAULT_VOLUME = 0.45;
const MASTER_SCALE = 0.55;

const BPM = 74;
const SECONDS_PER_BEAT = 60 / BPM;
const SIXTEENTH = SECONDS_PER_BEAT / 4;
const SWING_OFFSET = 0.018;
const SCHEDULE_INTERVAL_MS = 75;
const SCHEDULE_AHEAD_SEC = 0.18;

// Frequencies (Hz)
const CHORDS: number[][] = [
  // Dm9: D3, F3, A3, C4, E4
  [146.83, 174.61, 220.0, 261.63, 329.63],
  // G13: G2, F3, A3, B3, E4
  [98.0, 174.61, 220.0, 246.94, 329.63],
  // Cmaj9: C3, E3, G3, B3, D4
  [130.81, 164.81, 196.0, 246.94, 293.66],
  // Am9: A2, G3, B3, C4, E4
  [110.0, 196.0, 246.94, 261.63, 329.63],
];

const BASS_ROOTS: number[] = [
  73.42, // D2
  49.0,  // G1
  65.41, // C2
  55.0,  // A1
];

// Sparse 8-bar pentatonic bell melody (step index inside 128-step loop -> Hz)
const MELODY_NOTES: Record<number, number> = {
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
};

let enabledCache: boolean | null = null;
let volumeCache: number | null = null;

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

function scheduleBass(ctx: AudioContext, freq: number, startTime: number, duration: number): void {
  if (!masterFilter) return;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, startTime);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(280, startTime);

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(0.18, startTime + 0.025);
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

function scheduleBell(ctx: AudioContext, freq: number, startTime: number): void {
  if (!masterFilter || !echoDelay) return;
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

function scheduleStep(ctx: AudioContext, step: number, baseTime: number): void {
  const swing = step % 2 === 1 ? SWING_OFFSET : 0;
  const t = baseTime + swing;
  const barIn4 = Math.floor(step / 16) % 4;
  const stepInBar = step % 16;

  // Rhodes chord on downbeat of each bar
  if (stepInBar === 0) {
    scheduleChord(ctx, CHORDS[barIn4], t, SECONDS_PER_BEAT * 3.85);
  }

  // Sub-bass on beat 1 and beat 3.5
  if (stepInBar === 0) {
    scheduleBass(ctx, BASS_ROOTS[barIn4], t, SECONDS_PER_BEAT * 1.9);
  } else if (stepInBar === 10) {
    scheduleBass(ctx, BASS_ROOTS[barIn4], t, SECONDS_PER_BEAT * 1.15);
  }

  // Pillowy Lo-Fi kick
  if (stepInBar === 0 || stepInBar === 7 || stepInBar === 10) {
    scheduleKick(ctx, t);
  }

  // Soft rim / snare on beats 2 and 4
  if (stepInBar === 4 || stepInBar === 12) {
    scheduleSnare(ctx, t);
  }

  // Dusty 8th-note hi-hats
  if (stepInBar % 2 === 0) {
    scheduleHat(ctx, t, stepInBar % 4 === 0);
  }

  // Sparse 8-bar bell melody
  const melodyFreq = MELODY_NOTES[step % 128];
  if (melodyFreq !== undefined) {
    scheduleBell(ctx, melodyFreq, t);
  }
}

function tickScheduler(): void {
  if (!musicCtx || !playing) return;
  while (nextNoteTime < musicCtx.currentTime + SCHEDULE_AHEAD_SEC) {
    scheduleStep(musicCtx, currentStep, nextNoteTime);
    nextNoteTime += SIXTEENTH;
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
  startVinylCrackle(ctx);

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
