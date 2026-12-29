import type { Mixer } from './mixer';

interface NoiseHit {
  duration: number;
  volume: number;
  type?: BiquadFilterType;
  /** Hz del filtro al empezar y al acabar. */
  from: number;
  to: number;
}

function playNoise({ context, noise, effects }: Mixer, { duration, volume, type = 'lowpass', from, to }: NoiseHit) {
  const now = context.currentTime;
  const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
  const filter = new BiquadFilterNode(context, { type, frequency: from });
  const gain = new GainNode(context, { gain: volume });
  filter.frequency.exponentialRampToValueAtTime(to, now + duration);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  source.connect(filter).connect(gain).connect(effects);
  source.start(now, Math.random());
  source.stop(now + duration);
}

function playTone({ context, interface: output }: Mixer, frequency: number, delay: number, duration: number, volume: number) {
  const start = context.currentTime + delay;
  const tone = new OscillatorNode(context, { type: 'triangle', frequency });
  const gain = new GainNode(context, { gain: 0 });
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  tone.connect(gain).connect(output);
  tone.start(start);
  tone.stop(start + duration);
}

const melody = (mixer: Mixer, notes: number[], step: number, length: number) =>
  notes.forEach((note, i) => playTone(mixer, note, i * step, length, 0.3));

/** Sonidos sueltos: suenan una vez y desaparecen. */
export const oneShots = {
  /** `force` de 0 a 1. */
  crash(mixer: Mixer, force: number) {
    playNoise(mixer, { duration: 0.35, volume: 0.8 + force * 1.6, from: 900, to: 60 });
    playNoise(mixer, { duration: 0.22, volume: 0.6 * force, type: 'bandpass', from: 3200, to: 1400 });
  },
  splash(mixer: Mixer, force: number) {
    playNoise(mixer, { duration: 0.4, volume: 0.9 * force, type: 'bandpass', from: 2600, to: 700 });
  },
  nitro(mixer: Mixer) {
    playNoise(mixer, { duration: 0.5, volume: 1.2, type: 'bandpass', from: 300, to: 3500 });
  },
  click: (mixer: Mixer) => playTone(mixer, 880, 0, 0.07, 0.12),
  countdown: (mixer: Mixer) => playTone(mixer, 440, 0, 0.3, 0.35),
  go: (mixer: Mixer) => playTone(mixer, 880, 0, 0.8, 0.4),
  lap: (mixer: Mixer) => melody(mixer, [659, 988], 0.11, 0.35),
  lastLap: (mixer: Mixer) => melody(mixer, [659, 988, 659, 988], 0.13, 0.35),
  win: (mixer: Mixer) => melody(mixer, [523, 659, 784, 1047, 784, 1047], 0.14, 0.7),
  finish: (mixer: Mixer) => melody(mixer, [523, 659, 784], 0.16, 0.7),
};
