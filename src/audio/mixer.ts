/** Cambia un valor de audio poco a poco, para que no haga "clic". */
export function smooth(param: AudioParam, value: number, context: BaseAudioContext, time = 0.05) {
  param.setTargetAtTime(value, context.currentTime, time);
}

/** Dos segundos de ruido blanco: la base del viento, los neumáticos y los golpes. */
export function createNoise(context: BaseAudioContext) {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/**
 * Mesa de mezclas: efectos y música por separado, y un compresor al final para que no sature.
 *
 *   effects ─┬──────────────┐
 *            └─ eco (túnel) ─┼─ compresor ─ altavoz
 *   music ── filtro ─────────┘
 */
export class Mixer {
  readonly context = new AudioContext({ latencyHint: 'interactive' });
  readonly noise = createNoise(this.context);
  /** Aquí se conectan los sonidos de la carrera. */
  readonly effects = this.context.createGain();
  /** Aquí se conectan los avisos y botones, que suenan también en los menús. */
  readonly interface = this.context.createGain();
  readonly music = this.context.createGain();
  readonly output = this.context.createDynamicsCompressor();
  private musicFilter = new BiquadFilterNode(this.context, { type: 'lowpass', frequency: 900 });
  private echo = this.context.createGain();
  private volume = 1;

  constructor() {
    const { context } = this;
    this.effects.gain.value = 0;
    this.echo.gain.value = 0;
    const tunnel = new ConvolverNode(context, { buffer: this.tunnelImpulse() });
    this.effects.connect(this.output);
    this.effects.connect(this.echo).connect(tunnel).connect(this.output);
    this.interface.connect(this.output);
    this.music.connect(this.musicFilter).connect(this.output);
    this.output.threshold.value = -14;
    this.output.ratio.value = 5;
    this.output.connect(context.destination);
  }

  /** Volúmenes de 0 a 1. Al cuadrado, porque así el control se nota uniforme al oído. */
  setVolumes(effects: number, music: number) {
    this.volume = effects ** 2;
    smooth(this.interface.gain, this.volume, this.context);
    smooth(this.music.gain, music ** 2, this.context);
  }

  /** En carrera suena todo; en los menús, solo la música y más apagada. */
  update(racing: boolean, tunnel: boolean) {
    smooth(this.effects.gain, racing ? this.volume : 0, this.context, 0.08);
    smooth(this.echo.gain, tunnel ? 1.3 : 0, this.context, 0.15);
    smooth(this.musicFilter.frequency, racing ? 14000 : 900, this.context, 0.3);
  }

  /** Eco de paredes de hormigón: ruido que se apaga. */
  private tunnelImpulse() {
    const { sampleRate } = this.context;
    const buffer = this.context.createBuffer(2, sampleRate * 1.3, sampleRate);
    for (const channel of [0, 1]) {
      const data = buffer.getChannelData(channel);
      let low = 0;
      for (let i = 0; i < data.length; i++) {
        const t = i / sampleRate;
        low += (Math.random() * 2 - 1 - low) * 0.25; // sin agudos, como el hormigón
        data[i] = low * Math.exp(-t * 4.5);
      }
    }
    return buffer;
  }
}
