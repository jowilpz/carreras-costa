import type { CarConfig } from '../config/cars';
import type { CarPhysics } from '../game/carPhysics';
import { gearbox } from '../game/gearbox';
import { smooth } from './mixer';

/** Carácter del motor de cada carrocería. */
const engines: Record<CarConfig['body'], { cylinders: number; maxRpm: number; tone: number; uneven: number }> = {
  suv: { cylinders: 8, maxRpm: 6800, tone: 130, uneven: 0.12 },
  hypercar: { cylinders: 12, maxRpm: 8800, tone: 210, uneven: 0.05 },
  muscle: { cylinders: 8, maxRpm: 6000, tone: 95, uneven: 0.4 }, // irregular: el borboteo de un V8 clásico
  rally: { cylinders: 4, maxRpm: 7600, tone: 165, uneven: 0.2 },
};

const RECORDED_RPM = 3600;
const CYCLES = 8; // ciclos grabados: con uno solo sonaría a zumbido
const recordings = new Map<string, AudioBuffer>();

/** "Graba" el motor a 3600 rpm: cada explosión es un golpe grave que se apaga. */
function recordEngine(context: BaseAudioContext, body: CarConfig['body']) {
  const saved = recordings.get(body);
  if (saved) return saved;
  const { cylinders, tone, uneven } = engines[body];
  const { sampleRate } = context;
  const cycle = 120 / RECORDED_RPM; // s: cada cilindro explota una vez cada dos vueltas
  const length = Math.round(cycle * CYCLES * sampleRate);
  const buffer = context.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  for (let k = 0; k < cylinders * CYCLES; k++) {
    const own = Math.sin((k % cylinders) * 2.4); // cada cilindro, siempre un poco distinto de los demás
    const strength = 1 + own * uneven + (Math.random() - 0.5) * 0.12;
    const start = Math.round(((k + own * uneven * 0.35) / cylinders) * cycle * sampleRate) + length;
    for (let i = 0; i < 0.035 * sampleRate; i++) {
      const t = i / sampleRate;
      const boom = Math.sin(2 * Math.PI * tone * t) * Math.exp(-t * 95);
      const rasp = Math.sin(2 * Math.PI * tone * 3.1 * t) * Math.exp(-t * 170) * 0.55;
      const air = (Math.random() * 2 - 1) * Math.exp(-t * 260) * 0.35;
      data[(start + i) % length] += (boom + rasp + air) * strength;
    }
  }
  // Mismo volumen para todos los motores
  const mean = data.reduce((sum, v) => sum + v, 0) / length;
  const loudness = Math.sqrt(data.reduce((sum, v) => sum + (v - mean) ** 2, 0) / length);
  for (let i = 0; i < length; i++) data[i] = ((data[i] - mean) / loudness) * 0.25;
  recordings.set(body, buffer);
  return buffer;
}

/** El motor de un coche, sonando en bucle más rápido o más lento según las revoluciones. */
export class Engine {
  private source: AudioBufferSourceNode;
  private filter: BiquadFilterNode;
  private gain: GainNode;
  private panner: StereoPannerNode;

  constructor(private context: AudioContext, output: AudioNode, private body: CarConfig['body']) {
    this.source = new AudioBufferSourceNode(context, { buffer: recordEngine(context, body), loop: true });
    this.filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: 800, Q: 0.8 });
    this.gain = new GainNode(context, { gain: 0 });
    this.panner = new StereoPannerNode(context);
    this.source.connect(this.filter).connect(this.gain).connect(this.panner).connect(output);
    this.source.start(0, Math.random() * 0.2);
  }

  /** `load` es cuánto se pisa el acelerador; `doppler` sube el tono al acercarse. */
  update(car: CarPhysics, load: number, volume: number, pan = 0, doppler = 1) {
    const { rpm } = gearbox(car.speed, car.topSpeed);
    const turning = Math.max(rpm * engines[this.body].maxRpm, 950);
    smooth(this.source.playbackRate, (turning / RECORDED_RPM) * doppler, this.context, 0.035);
    smooth(this.filter.frequency, 350 + 3400 * rpm * (0.35 + 0.65 * load), this.context);
    smooth(this.gain.gain, volume * (0.45 + 0.3 * rpm + 0.25 * load), this.context);
    smooth(this.panner.pan, pan, this.context);
  }

  stop() {
    this.source.stop();
    this.panner.disconnect();
  }
}
