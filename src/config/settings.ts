import { cars, type CarId } from './cars';

export type Quality = 'low' | 'medium' | 'high';

/** Interruptores que se pueden apagar en ajustes. */
export const toggles = {
  grading: 'Color de cine',
  relief: 'Relieve',
  shadows: 'Sombras',
  particles: 'Partículas',
  flare: 'Halo solar',
  rays: 'Rayos de luz',
  motionBlur: 'Desenfoque al correr',
  reflections: 'Reflejos en charcos',
  ao: 'Oclusión ambiental',
  autoQuality: 'Calidad automática',
  showFps: 'Mostrar FPS',
};
export type Toggle = keyof typeof toggles;

/** Volúmenes, de 0 (apagado) a 1. */
export const volumes = { effectsVolume: 'Sonido', musicVolume: 'Música' };
export type Volume = keyof typeof volumes;

export interface Preset {
  label: string;
  /** Límite de píxeles por punto de pantalla. */
  pixelRatio: number;
  /** FPS por debajo de los cuales baja la calidad automática. */
  targetFps: number;
  /** Parte de las partículas que se lanzan. */
  particles: number;
  /** Muestras del desenfoque de movimiento. */
  blurSamples: number;
  /** Rayos calculados con las sombras; si no, tiras de luz falsas. */
  volumetric: boolean;
  shadowSize: number;
  /** Metros hasta los que hay sombras. */
  shadowReach: number;
  /** Interruptores que cambia al elegir esta calidad. */
  toggles: Partial<Record<Toggle, boolean>>;
}

/** Efectos baratos, encendidos en todas las calidades. */
const basics = { grading: true, relief: true, shadows: true, particles: true, flare: true };

export const presets: Record<Quality, Preset> = {
  low: { label: 'Baja', pixelRatio: 1, targetFps: 60, particles: 0.5, blurSamples: 5, volumetric: false, shadowSize: 512, shadowReach: 45, toggles: { ...basics, rays: false, motionBlur: false, reflections: false, ao: false } },
  medium: { label: 'Media', pixelRatio: 1.5, targetFps: 60, particles: 0.8, blurSamples: 5, volumetric: false, shadowSize: 1024, shadowReach: 70, toggles: { ...basics, rays: true, motionBlur: true, reflections: false, ao: false } },
  high: { label: 'Alta', pixelRatio: 2, targetFps: 30, particles: 1, blurSamples: 9, volumetric: true, shadowSize: 2048, shadowReach: 100, toggles: { ...basics, rays: true, motionBlur: true, reflections: true, ao: true } },
};

export interface Settings extends Record<Toggle, boolean>, Record<Volume, number> {
  quality: Quality;
  car: CarId;
}

/** Lo que se está dibujando: los ajustes elegidos, o algo menos si el móvil no llega. */
export interface ActiveSettings extends Settings {
  /** Parte de la resolución que se dibuja. */
  scale: number;
}

/** Un escalón menos: primero la calidad y después la resolución. Devuelve null si ya no se puede bajar. */
export function lowerSettings(active: ActiveSettings): ActiveSettings | null {
  if (active.quality === 'low') return active.scale > 0.65 ? { ...active, scale: active.scale - 0.2 } : null;
  const quality = active.quality === 'high' ? 'medium' : 'low';
  const lower = { ...active, quality } as ActiveSettings;
  for (const [name, on] of Object.entries(presets[quality].toggles)) {
    if (!on) lower[name as Toggle] = false; // no enciende lo que el jugador haya apagado
  }
  return lower;
}

const KEY = 'carreras-costa';

export function loadSettings(): Settings {
  const isPhone = matchMedia('(pointer: coarse)').matches;
  const defaults: Settings = { quality: isPhone ? 'medium' : 'high', car: 'suv', effectsVolume: 0.8, musicVolume: 0.7, grading: true, relief: true, shadows: true, particles: true, flare: true, rays: true, motionBlur: true, reflections: !isPhone, ao: !isPhone, autoQuality: true, showFps: true };
  try {
    const saved = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } as Settings;
    // Descarta valores de versiones anteriores que ya no existan
    if (!(saved.car in cars)) saved.car = defaults.car;
    if (!(saved.quality in presets)) saved.quality = defaults.quality;
    return saved;
  } catch {
    return defaults;
  }
}

export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // En navegación privada puede fallar: se juega igual
  }
}
