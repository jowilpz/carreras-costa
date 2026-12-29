import { createNoise } from './mixer';

const BPM = 112;
const BEAT = 60 / BPM;
const BARS = 16;
const TAIL = 2; // s: lo que sigue sonando tras la última nota

/** Un acorde por compás, en notas MIDI (57 = la). */
const chords = [
  [57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67],
  [57, 60, 64, 67], [53, 57, 60, 64], [50, 57, 60, 65], [52, 56, 59, 64],
];
/** Melodía de la segunda mitad: [pulso, nota, duración en pulsos]. */
const lead = [
  [0, 76, 1.5], [1.5, 74, 0.5], [2, 72, 2], [4, 69, 1.5], [5.5, 72, 0.5], [6, 77, 2],
  [8, 76, 1.5], [9.5, 79, 0.5], [10, 72, 2], [12, 74, 3], [15, 71, 1],
  [16, 76, 1.5], [17.5, 74, 0.5], [18, 72, 2], [20, 81, 1.5], [21.5, 79, 0.5], [22, 77, 2],
  [24, 77, 1], [25, 76, 1], [26, 74, 2], [28, 76, 2], [30, 80, 2],
];

const hertz = (note: number) => 440 * 2 ** ((note - 69) / 12);

/**
 * Compone y graba la canción una sola vez, de fondo, y devuelve un bucle.
 * Así durante la carrera solo hay que reproducirla.
 */
export async function recordMusic() {
  const sampleRate = 32000;
  const duration = BARS * 4 * BEAT;
  const context = new OfflineAudioContext(2, Math.ceil((duration + TAIL) * sampleRate), sampleRate);
  compose(context);
  const recording = await context.startRendering();

  // La cola del final se suma al principio: el bucle no tiene corte
  const length = Math.round(duration * sampleRate);
  const loop = new AudioBuffer({ numberOfChannels: 2, length, sampleRate });
  for (const channel of [0, 1]) {
    const from = recording.getChannelData(channel);
    const to = loop.getChannelData(channel);
    to.set(from.subarray(0, length));
    for (let i = length; i < from.length; i++) to[i - length] += from[i];
  }
  return loop;
}

function compose(context: OfflineAudioContext) {
  const noise = createNoise(context);

  /** Una nota con ataque y caída. */
  const play = (type: OscillatorType, note: number, start: number, length: number, volume: number, output: AudioNode, detune = 0) => {
    const tone = new OscillatorNode(context, { type, frequency: hertz(note), detune });
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + Math.min(0.02, length / 4));
    gain.gain.setTargetAtTime(0, start + length * 0.7, length * 0.15);
    tone.connect(gain).connect(output);
    tone.start(start);
    tone.stop(start + length * 1.6);
  };
  const hit = (start: number, length: number, volume: number, frequency: number) => {
    const source = new AudioBufferSourceNode(context, { buffer: noise });
    const filter = new BiquadFilterNode(context, { type: 'highpass', frequency });
    const gain = new GainNode(context, { gain: volume });
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(start, (start * 7) % 1.5, length);
  };
  const channel = (volume: number, cutoff: number, pan = 0) => {
    const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: cutoff });
    const gain = new GainNode(context, { gain: volume });
    filter.connect(gain).connect(new StereoPannerNode(context, { pan })).connect(context.destination);
    return filter;
  };

  const bass = channel(0.26, 420);
  const pad = channel(0.05, 1500);
  const pluck = channel(0.1, 2600, -0.25);
  const voice = channel(0.11, 3200, 0.15);
  // Eco de tres corcheas para el arpegio y la melodía
  const echo = new DelayNode(context, { delayTime: BEAT * 0.75 });
  const feedback = new GainNode(context, { gain: 0.35 });
  pluck.connect(echo);
  voice.connect(echo);
  echo.connect(feedback).connect(echo);
  echo.connect(new GainNode(context, { gain: 0.045 })).connect(context.destination);

  for (let bar = 0; bar < BARS; bar++) {
    const start = bar * 4 * BEAT;
    const chord = chords[bar % chords.length];
    const second = bar >= BARS / 2;

    for (const note of chord) {
      for (const detune of [-8, 8]) play('sawtooth', note, start, 4 * BEAT, 0.5, pad, detune);
    }
    for (let i = 0; i < 8; i++) play('sawtooth', chord[0] - (i % 4 === 3 ? 12 : 24), start + (i * BEAT) / 2, BEAT * 0.42, 0.9, bass);
    for (let i = 0; i < 16; i++) play('square', chord[(i * 3) % 4] + (i % 8 > 4 ? 24 : 12), start + (i * BEAT) / 4, BEAT * 0.2, 0.4, pluck);

    for (let beat = 0; beat < 4; beat++) {
      const at = start + beat * BEAT;
      kick(context, at);
      if (beat % 2) hit(at, 0.16, 0.2, 1500);
      hit(at + BEAT / 2, 0.06, second ? 0.09 : 0.06, 7000);
    }
  }
  const half = (BARS / 2) * 4 * BEAT;
  for (const [beat, note, length] of lead) play('sawtooth', note, half + beat * BEAT, length * BEAT, 0.7, voice);
}

function kick(context: OfflineAudioContext, start: number) {
  const tone = new OscillatorNode(context, { frequency: 130 });
  const gain = new GainNode(context, { gain: 0 });
  tone.frequency.setValueAtTime(130, start);
  tone.frequency.exponentialRampToValueAtTime(42, start + 0.12);
  gain.gain.setValueAtTime(0.42, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
  tone.connect(gain).connect(context.destination);
  tone.start(start);
  tone.stop(start + 0.3);
}
