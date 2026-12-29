/** Datos de cada coche. Cambia estos números para ajustar cómo se conduce. */
export interface CarConfig {
  name: string;
  /** Velocidad máxima con nitro, en km/h. Sin nitro llega al 90 %. */
  topSpeed: number;
  /** Aceleración al arrancar, en m/s². */
  acceleration: number;
  /** Agarre en curva, en m/s². Más alto = gira más cerrado a alta velocidad. */
  handling: number;
  /** Peso en kg. Más peso = responde más lento al volante, frena menos y aguanta mejor los choques. */
  weight: number;
  color: string;
  /** Largo en metros. Un GLB propio se escala a esta medida. */
  length: number;
  /** Carrocería creada por código. */
  body: 'suv' | 'hypercar' | 'muscle' | 'rally';
  /** null = usa `body`. Para usar un GLB: 'models/mi-coche.glb' (carpeta public/models). */
  model: string | null;
}

export const cars = {
  suv: {
    name: 'Kaldera Brío',
    topSpeed: 290,
    acceleration: 13,
    handling: 25,
    weight: 2100,
    color: '#ffc400',
    length: 4.9,
    body: 'suv',
    model: null,
  },
  hypercar: {
    name: 'Zerua Vela',
    topSpeed: 320,
    acceleration: 15,
    handling: 24,
    weight: 1450,
    color: '#d8dde3',
    length: 4.6,
    body: 'hypercar',
    model: null,
  },
  muscle: {
    name: 'Brannock Rampart',
    topSpeed: 305,
    acceleration: 14.5,
    handling: 22.5,
    weight: 1800,
    color: '#1746a8',
    length: 4.95,
    body: 'muscle',
    model: null,
  },
  rally: {
    name: 'Tormo Zarza',
    topSpeed: 265,
    acceleration: 16,
    handling: 31,
    weight: 1250,
    color: '#eceff1',
    length: 4.15,
    body: 'rally',
    model: null,
  },
} satisfies Record<string, CarConfig>;

export type CarId = keyof typeof cars;
