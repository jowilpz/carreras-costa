import * as THREE from 'three';
import type { CarDesign } from './assemble';
import { exhaust, spoiler } from './assemble';

/** Muscle original: capó largo, morro vertical y franja central. Columnas como en suv.ts. */
export const muscle: CarDesign = {
  net: [
    // Bajos
    [[0, 0.2, 2.3], [0.72, 0.2, 2.28], [0.9, 0.2, 2.1], [0.93, 0.21, 1.5], [0.92, 0.21, 0.6], [0.91, 0.21, 0.1], [0.91, 0.21, -0.4], [0.92, 0.21, -0.8], [0.95, 0.23, -1.35], [0.88, 0.27, -2.15], [0.7, 0.28, -2.36], [0, 0.28, -2.4]],
    // Paragolpes y taloneras
    [[0, 0.38, 2.38], [0.78, 0.38, 2.36], [0.95, 0.38, 2.15], [0.97, 0.39, 1.5], [0.94, 0.38, 0.6], [0.93, 0.38, 0.1], [0.93, 0.38, -0.4], [0.95, 0.39, -0.8], [1, 0.41, -1.35], [0.94, 0.45, -2.2], [0.76, 0.46, -2.42], [0, 0.46, -2.45]],
    // Mitad de la puerta
    [[0, 0.62, 2.42], [0.78, 0.62, 2.4], [0.95, 0.62, 2.17], [0.98, 0.65, 1.5], [0.92, 0.63, 0.6], [0.91, 0.63, 0.1], [0.91, 0.64, -0.4], [0.95, 0.66, -0.8], [1.01, 0.69, -1.35], [0.95, 0.72, -2.2], [0.77, 0.72, -2.43], [0, 0.72, -2.46]],
    // Hombro recto de lado a lado
    [[0, 0.86, 2.46], [0.78, 0.86, 2.44], [0.93, 0.87, 2.2], [0.965, 0.895, 1.5], [0.945, 0.895, 0.6], [0.94, 0.895, 0.1], [0.945, 0.905, -0.4], [0.965, 0.93, -0.8], [1, 0.965, -1.35], [0.94, 0.94, -2.2], [0.77, 0.93, -2.46], [0, 0.93, -2.5]],
    // Borde del capó y base de las ventanas
    [[0, 0.93, 2.38], [0.7, 0.935, 2.34], [0.83, 0.95, 2.1], [0.86, 0.975, 1.45], [0.85, 0.975, 0.6], [0.85, 0.98, 0.1], [0.85, 0.995, -0.4], [0.85, 1.025, -0.85], [0.86, 1.055, -1.45], [0.82, 1, -2.15], [0.7, 0.985, -2.4], [0, 0.985, -2.45]],
    // Montante y borde del techo
    [[0, 0.94, 2.37], [0.36, 0.955, 2.36], [0.44, 0.98, 2.12], [0.48, 1, 1.45], [0.72, 1.01, 0.72], [0.62, 1.3, -0.1], [0.6, 1.335, -0.55], [0.58, 1.31, -1], [0.58, 1.2, -1.5], [0.66, 1.03, -2], [0.42, 0.995, -2.42], [0, 0.995, -2.46]],
    // Eje central
    [[0, 0.945, 2.36], [0, 0.97, 2.37], [0, 1.01, 2.14], [0, 1.04, 1.45], [0, 1.04, 0.82], [0, 1.345, -0.05], [0, 1.38, -0.55], [0, 1.355, -1.05], [0, 1.24, -1.6], [0, 1.045, -2.08], [0, 1, -2.43], [0, 1, -2.47]],
  ],
  wheel: { radius: 0.37, width: 0.29, x: 0.81, front: 1.5, rear: -1.35 },
  archGap: 0.045,
  cladding: 0.6,
  floor: 0.22,
  mirror: [1.02, 1.08, 0.42],
  accent: '#0d0e10',
  regions: (m) => [
    { u: [4.07, 4.93], v: [5.07, 6], material: m.glass },
    { u: [4.4, 7.2], v: [4.12, 4.86], material: m.glass },
    { u: [8.07, 8.9], v: [5.1, 6], material: m.glass },
    { u: [0, 1.0], v: [2.0, 2.95], material: m.black }, // calandra de lado a lado
    { u: [0, 0.8], v: [0.7, 1.4], material: m.black },
    { u: [9.9, 11], v: [2.05, 2.9], material: m.black },
    // Franja central ancha sobre capó, techo y maletero
    { u: [1, 4], v: [5.62, 6], material: m.accent },
    { u: [5, 8], v: [5.62, 6], material: m.accent },
    { u: [9, 10], v: [5.62, 6], material: m.accent },
  ],
  details: (body, parts, m) => {
    // Faros: dos barras apiladas que se abren hacia la esquina
    parts.addMirrored(body.ribbon([[0.6, 2.62], [1, 2.66], [1.45, 2.8]], 0.05, 0.012), m.headlight);
    parts.addMirrored(body.ribbon([[0.7, 2.3], [1, 2.32], [1.25, 2.4]], 0.035, 0.012), m.headlight);
    for (const v of [2.25, 2.45, 2.65]) parts.addMirrored(body.ribbon([[0, v], [0.52, v]], 0.014, 0.012), m.metal);
    // Pilotos: una flecha tumbada en cada lado
    parts.addMirrored(body.ribbon([[9.5, 2.75], [10.45, 2.5], [9.9, 2.2]], 0.04, 0.014), m.taillight);
    parts.addMirrored(body.ribbon([[0, 1.75], [1, 1.75], [1.9, 1.75]], 0.05, 0.02), m.metal);
    parts.addMirrored(body.ribbon([[9.1, 1.75], [10, 1.75], [11, 1.75]], 0.05, 0.02), m.metal);
    // Juntas
    parts.addMirrored(body.ribbon([[4.1, 4], [4.15, 2.5], [4.15, 0.7]], 0.008), m.black);
    parts.addMirrored(body.ribbon([[6.6, 4], [6.55, 2.5], [6.5, 0.7]], 0.008), m.black);
    parts.addMirrored(body.ribbon([[1.9, 4.2], [3, 4.2], [4, 4.3]], 0.008), m.black);
    parts.addMirrored(body.ribbon([[6.2, 3.2], [6.45, 3.2]], 0.022, 0.012), m.metal);
    // Toma de aire del capó
    parts.add(new THREE.SphereGeometry(1, 20, 10).scale(0.24, 0.085, 0.42).translate(0, 1.045, 1.15), m.accent);

    parts.addMirrored(body.lip(0, 2.1, 0.08, 0.035, 0.03), m.black);
    parts.addMirrored(body.lip(3.8, 7.2, 0.05, 0.05, 0.02), m.black);
    parts.add(spoiler(1.6, 1.045, -2.2, 0.27, 0.03, 0.07), m.paint);
    for (const x of [0.5, 0.63]) parts.addMirrored(exhaust(x, 0.3, -2.42, 0.045), m.metal);
  },
};
