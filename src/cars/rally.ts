import * as THREE from 'three';
import type { CarDesign } from './assemble';
import { exhaust, fin, roundLamp, spoiler } from './assemble';

/** Compacto de rally original: corto, aletas anchas, faros auxiliares y alerón. Columnas como en suv.ts. */
export const rally: CarDesign = {
  net: [
    // Bajos
    [[0, 0.24, 1.98], [0.62, 0.24, 1.94], [0.86, 0.24, 1.72], [0.93, 0.25, 1.27], [0.88, 0.25, 0.6], [0.87, 0.25, 0.2], [0.87, 0.25, -0.3], [0.89, 0.25, -0.7], [0.95, 0.27, -1.25], [0.86, 0.3, -1.72], [0.62, 0.31, -1.92], [0, 0.31, -1.96]],
    // Paragolpes y taloneras
    [[0, 0.4, 2.08], [0.68, 0.4, 2.03], [0.93, 0.4, 1.76], [1, 0.42, 1.27], [0.9, 0.41, 0.6], [0.885, 0.41, 0.2], [0.885, 0.41, -0.3], [0.92, 0.42, -0.7], [1.02, 0.44, -1.25], [0.94, 0.48, -1.78], [0.68, 0.49, -2], [0, 0.49, -2.04]],
    // Mitad de la puerta; las aletas sobresalen
    [[0, 0.62, 2.09], [0.68, 0.62, 2.04], [0.93, 0.62, 1.75], [1.015, 0.66, 1.27], [0.89, 0.65, 0.58], [0.87, 0.65, 0.2], [0.87, 0.66, -0.3], [0.92, 0.68, -0.7], [1.035, 0.7, -1.25], [0.94, 0.74, -1.78], [0.68, 0.74, -1.98], [0, 0.74, -2.02]],
    // Hombro
    [[0, 0.8, 2.02], [0.64, 0.8, 1.96], [0.88, 0.84, 1.68], [0.965, 0.905, 1.25], [0.91, 0.895, 0.6], [0.9, 0.895, 0.2], [0.905, 0.905, -0.3], [0.925, 0.925, -0.7], [0.975, 0.95, -1.25], [0.9, 0.955, -1.76], [0.66, 0.955, -1.97], [0, 0.955, -2.01]],
    // Borde del capó y base de las ventanas
    [[0, 0.87, 1.94], [0.56, 0.88, 1.86], [0.76, 0.93, 1.6], [0.82, 0.975, 1.2], [0.82, 0.985, 0.68], [0.82, 0.995, 0.2], [0.82, 1.015, -0.3], [0.82, 1.035, -0.75], [0.83, 1.055, -1.3], [0.8, 1.065, -1.72], [0.58, 1.065, -1.92], [0, 1.065, -1.96]],
    // Montante y borde del techo
    [[0, 0.875, 1.935], [0.3, 0.895, 1.87], [0.44, 0.945, 1.62], [0.54, 0.985, 1.2], [0.7, 1.01, 0.82], [0.61, 1.36, 0.1], [0.61, 1.4, -0.35], [0.6, 1.385, -0.9], [0.58, 1.34, -1.5], [0.66, 1.1, -1.82], [0.42, 1.075, -1.94], [0, 1.075, -1.97]],
    // Eje central
    [[0, 0.88, 1.93], [0, 0.9, 1.88], [0, 0.955, 1.64], [0, 1, 1.2], [0, 1.02, 0.92], [0, 1.41, 0.16], [0, 1.455, -0.35], [0, 1.44, -0.95], [0, 1.39, -1.56], [0, 1.11, -1.88], [0, 1.08, -1.96], [0, 1.08, -1.98]],
  ],
  wheel: { radius: 0.355, width: 0.25, x: 0.85, front: 1.27, rear: -1.25 },
  archGap: 0.055,
  cladding: 0.85,
  floor: 0.25,
  mirror: [0.99, 1.08, 0.5],
  accent: '#d9261c',
  regions: (m) => [
    { u: [4.07, 4.93], v: [5.07, 6], material: m.glass },
    { u: [4.4, 5.9], v: [4.12, 4.86], material: m.glass },
    { u: [6.0, 7.6], v: [4.12, 4.86], material: m.glass },
    { u: [8.1, 8.9], v: [5.1, 6], material: m.glass },
    { u: [0, 0.95], v: [0.95, 1.9], material: m.black },
    { u: [0, 0.75], v: [2.55, 2.9], material: m.black },
    { u: [1.0, 1.95], v: [2.65, 3.4], material: m.glass },
    { u: [9.0, 9.9], v: [2.7, 3.9], material: m.black },
    { u: [9.6, 11], v: [0, 1.4], material: m.black },
    { u: [1, 4], v: [5.3, 6], material: m.accent }, // franja central
    { u: [5, 8], v: [5.3, 6], material: m.accent },
  ],
  details: (body, parts, m) => {
    // Faros y cuatro auxiliares redondos
    parts.addMirrored(body.ribbon([[1.1, 3.0], [1.85, 3.1]], 0.05, 0.008), m.headlight);
    for (const u of [0.24, 0.66]) {
      const lamp = roundLamp(body, u, 2.35, 0.1, 0.07);
      parts.addMirrored(lamp.housing, m.black);
      parts.addMirrored(lamp.glass, m.headlight);
    }
    parts.addMirrored(body.ribbon([[9.45, 2.85], [9.45, 3.75]], 0.09, 0.01), m.taillight);
    // Franjas diagonales en las puertas
    parts.addMirrored(body.ribbon([[4.5, 1.0], [6.1, 3.7]], 0.15, 0.01), m.accent);
    parts.addMirrored(body.ribbon([[4.95, 1.0], [6.55, 3.7]], 0.05, 0.01), m.black);
    // Juntas
    parts.addMirrored(body.ribbon([[4.1, 4], [4.15, 2.5], [4.2, 0.9]], 0.008), m.black);
    parts.addMirrored(body.ribbon([[7.0, 4], [6.95, 2.5], [6.75, 0.9]], 0.008), m.black);
    // Toma de aire del techo
    parts.add(new THREE.SphereGeometry(1, 16, 10).scale(0.17, 0.1, 0.32).translate(0, 1.45, -0.15), m.black);

    parts.addMirrored(body.lip(0, 2.1, 0.08, 0.04, 0.03), m.black);
    parts.addMirrored(body.lip(3.8, 7.2, 0.06, 0.05, 0.02), m.black);
    parts.add(spoiler(1.4, 1.52, -1.5, 0.42, 0.05, 0.08), m.black);
    parts.addMirrored(fin(0.5, 1.3, 1.53, -1.75, -1.5, 0.08), m.black);
    // Faldillas detrás de las ruedas
    for (const z of [0.78, -1.74]) parts.addMirrored(new THREE.BoxGeometry(0.24, 0.24, 0.015).translate(0.84, 0.22, z), m.accent);
    parts.add(exhaust(0.45, 0.33, -1.97, 0.06), m.metal);
  },
};
