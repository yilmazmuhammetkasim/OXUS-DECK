import { BuiltinSoundId } from '../types/oxus';

let sharedAudioCtx: AudioContext | null = null;
const activeAudioElements = new Set<HTMLAudioElement>();
const activeAudioNodes = new Set<AudioScheduledSourceNode>();

function getAudioContext(): AudioContext {
  if (!sharedAudioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume();
  }
  return sharedAudioCtx;
}

export function stopAllSounds(): void {
  activeAudioElements.forEach((audio) => {
    audio.pause();
    audio.currentTime = 0;
  });
  activeAudioElements.clear();

  activeAudioNodes.forEach((node) => {
    try {
      node.stop();
    } catch {
      // already stopped
    }
  });
  activeAudioNodes.clear();
}

export function playCustomSound(dataUrl: string, volumePercent = 85): void {
  const audio = new Audio(dataUrl);
  audio.volume = Math.max(0, Math.min(1, volumePercent / 100));
  activeAudioElements.add(audio);
  audio.addEventListener('ended', () => {
    activeAudioElements.delete(audio);
  });
  audio.play().catch(() => {
    activeAudioElements.delete(audio);
  });
}

function scheduleOsc(
  ctx: AudioContext,
  type: OscillatorType,
  freqStart: number,
  freqEnd: number,
  startTime: number,
  duration: number,
  gainPeak: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, startTime);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
  }
  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.03, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  activeAudioNodes.add(osc);
  osc.onended = () => activeAudioNodes.delete(osc);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

function scheduleNoise(
  ctx: AudioContext,
  startTime: number,
  duration: number,
  gainPeak: number,
  bandpassFreq?: number
) {
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  if (bandpassFreq) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(bandpassFreq, startTime);
    filter.Q.value = 1.2;
    noise.connect(filter);
    filter.connect(gain);
  } else {
    noise.connect(gain);
  }

  gain.connect(ctx.destination);
  activeAudioNodes.add(noise);
  noise.onended = () => activeAudioNodes.delete(noise);
  noise.start(startTime);
  noise.stop(startTime + duration + 0.02);
}

export function playBuiltinSound(soundId: BuiltinSoundId, volumePercent = 85): void {
  const ctx = getAudioContext();
  const now = ctx.currentTime;
  const vol = Math.max(0.05, Math.min(1, volumePercent / 100)) * 0.35;

  switch (soundId) {
    case 'airhorn': {
      // Classic triple-blast detuned sawtooth horn
      [0, 0.16, 0.32].forEach((offset, idx) => {
        const dur = idx === 2 ? 0.65 : 0.13;
        [392, 493.88, 587.33].forEach((freq) => {
          scheduleOsc(ctx, 'sawtooth', freq, freq * 0.985, now + offset, dur, vol * 0.35);
        });
      });
      break;
    }
    case 'applause': {
      for (let i = 0; i < 16; i++) {
        const offset = i * 0.085 + Math.random() * 0.03;
        scheduleNoise(ctx, now + offset, 0.18, vol * (0.4 + Math.random() * 0.5), 1100 + Math.random() * 900);
      }
      break;
    }
    case 'drumroll': {
      for (let i = 0; i < 18; i++) {
        const offset = i * 0.065;
        scheduleNoise(ctx, now + offset, 0.06, vol * (0.25 + i * 0.035), 420);
      }
      scheduleOsc(ctx, 'triangle', 140, 60, now + 1.25, 0.25, vol * 0.9);
      scheduleNoise(ctx, now + 1.25, 0.38, vol * 0.85, 3400);
      break;
    }
    case 'victory': {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        scheduleOsc(ctx, 'triangle', freq, freq, now + i * 0.14, i === 3 ? 0.55 : 0.16, vol * 0.75);
      });
      break;
    }
    case 'notify': {
      scheduleOsc(ctx, 'sine', 660, 660, now, 0.18, vol * 0.7);
      scheduleOsc(ctx, 'sine', 880, 880, now + 0.12, 0.3, vol * 0.75);
      break;
    }
    case 'error_buzz': {
      scheduleOsc(ctx, 'sawtooth', 165, 145, now, 0.22, vol * 0.55);
      scheduleOsc(ctx, 'sawtooth', 130, 110, now + 0.24, 0.32, vol * 0.55);
      break;
    }
    case 'whoosh': {
      scheduleNoise(ctx, now, 0.45, vol * 0.9, 900);
      scheduleOsc(ctx, 'sine', 520, 130, now, 0.4, vol * 0.45);
      break;
    }
    case 'tada': {
      scheduleOsc(ctx, 'triangle', 523.25, 523.25, now, 0.15, vol * 0.65);
      [659.25, 783.99, 1046.5].forEach((freq) => {
        scheduleOsc(ctx, 'triangle', freq, freq, now + 0.16, 0.75, vol * 0.42);
      });
      break;
    }
  }
}
