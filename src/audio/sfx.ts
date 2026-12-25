const MUTE_KEY = 'wizard16bit_muted';

let audioCtx: AudioContext | null = null;
let mutedCache: boolean | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    audioCtx = new AudioCtor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  if (mutedCache !== null) return mutedCache;
  if (typeof window === 'undefined') return false;
  try {
    mutedCache = window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    mutedCache = false;
  }
  return mutedCache;
}

export function setSoundMuted(muted: boolean): void {
  mutedCache = muted;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

interface ToneOptions {
  freq: number;
  endFreq?: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
}

function playTone({ freq, endFreq, duration, type = 'square', gain = 0.06, delay = 0 }: ToneOptions): void {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }

  vol.gain.setValueAtTime(0.0001, now);
  vol.gain.linearRampToValueAtTime(gain, now + 0.01);
  vol.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(vol);
  vol.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playClick(): void {
  playTone({ freq: 520, endFreq: 680, duration: 0.055, type: 'square', gain: 0.04 });
}

export function playTurnAlert(): void {
  playTone({ freq: 783.99, duration: 0.09, type: 'triangle', gain: 0.055, delay: 0 });
  playTone({ freq: 1046.5, duration: 0.16, type: 'triangle', gain: 0.055, delay: 0.08 });
}

export function playCard(): void {
  playTone({ freq: 260, endFreq: 160, duration: 0.06, type: 'triangle', gain: 0.09 });
}

export function playDeal(): void {
  playTone({ freq: 340, endFreq: 520, duration: 0.07, type: 'triangle', gain: 0.05 });
  playTone({ freq: 440, endFreq: 620, duration: 0.07, type: 'triangle', gain: 0.05, delay: 0.07 });
}

export function playWizard(): void {
  playTone({ freq: 523.25, duration: 0.09, type: 'square', gain: 0.045, delay: 0 });
  playTone({ freq: 659.25, duration: 0.09, type: 'square', gain: 0.045, delay: 0.07 });
  playTone({ freq: 783.99, duration: 0.12, type: 'square', gain: 0.05, delay: 0.14 });
  playTone({ freq: 1046.5, duration: 0.18, type: 'triangle', gain: 0.06, delay: 0.21 });
}

export function playJester(): void {
  playTone({ freq: 620, endFreq: 420, duration: 0.08, type: 'square', gain: 0.04, delay: 0 });
  playTone({ freq: 460, endFreq: 310, duration: 0.1, type: 'square', gain: 0.04, delay: 0.08 });
}

export function playTrickWin(): void {
  playTone({ freq: 440, duration: 0.08, type: 'square', gain: 0.045, delay: 0 });
  playTone({ freq: 554.37, duration: 0.08, type: 'square', gain: 0.045, delay: 0.07 });
  playTone({ freq: 659.25, duration: 0.14, type: 'triangle', gain: 0.06, delay: 0.14 });
}

export function playTrickLose(): void {
  playTone({ freq: 330, duration: 0.09, type: 'triangle', gain: 0.05, delay: 0 });
  playTone({ freq: 260, endFreq: 200, duration: 0.14, type: 'triangle', gain: 0.05, delay: 0.08 });
}

export function playRoundSuccess(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, i) => {
    playTone({ freq: n, duration: 0.11, type: 'square', gain: 0.045, delay: i * 0.08 });
  });
}

export function playRoundFail(): void {
  playTone({ freq: 293.66, duration: 0.12, type: 'sawtooth', gain: 0.03, delay: 0 });
  playTone({ freq: 246.94, endFreq: 196, duration: 0.22, type: 'sawtooth', gain: 0.03, delay: 0.11 });
}

export function playVictory(): void {
  const fanfare = [
    { f: 523.25, d: 0.1, t: 0 },
    { f: 523.25, d: 0.1, t: 0.12 },
    { f: 523.25, d: 0.1, t: 0.24 },
    { f: 659.25, d: 0.2, t: 0.36 },
    { f: 587.33, d: 0.14, t: 0.58 },
    { f: 783.99, d: 0.34, t: 0.74 },
  ];
  for (const note of fanfare) {
    playTone({ freq: note.f, duration: note.d, type: 'square', gain: 0.05, delay: note.t });
  }
}
