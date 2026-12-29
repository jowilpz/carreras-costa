import type { CarId } from './cars';

export const LAPS = 3;

export interface RivalConfig {
  name: string;
  car: CarId;
  color: string;
  /** Destreza: 1 va al límite en curvas y rectas; 0,9 es claramente más lento. */
  skill: number;
}

/** Rivales en orden de salida. El jugador sale el último. */
export const rivals: RivalConfig[] = [
  { name: 'Iria', car: 'hypercar', color: '#c3161c', skill: 0.95 },
  { name: 'Bastián', car: 'muscle', color: '#1746a8', skill: 0.96 },
  { name: 'Nerea', car: 'rally', color: '#eceff1', skill: 0.91 },
  { name: 'Tadeo', car: 'suv', color: '#3a4148', skill: 0.92 },
  { name: 'Vega', car: 'hypercar', color: '#1f8f6b', skill: 0.87 },
];

/** Cuánto se ajusta el ritmo de los rivales para que la carrera esté reñida (0 = nada). */
export const CATCH_UP = 0.07;
