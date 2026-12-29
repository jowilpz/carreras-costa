import type { CarDesign } from './assemble';
import { exhaust, fin, spoiler } from './assemble';

/** Hypercar original: muy bajo, cabina adelantada y ala trasera. Columnas como en suv.ts. */
export const hypercar: CarDesign = {
  net: [
    // Bajos
    [[0, 0.12, 2.28], [0.62, 0.12, 2.22], [0.92, 0.12, 1.92], [0.98, 0.13, 1.38], [0.93, 0.13, 0.75], [0.9, 0.13, 0.3], [0.9, 0.13, -0.3], [0.93, 0.13, -0.8], [0.99, 0.15, -1.32], [0.92, 0.19, -1.95], [0.62, 0.2, -2.15], [0, 0.2, -2.2]],
    // Paragolpes y taloneras
    [[0, 0.27, 2.32], [0.66, 0.27, 2.25], [0.97, 0.28, 1.93], [1.01, 0.3, 1.38], [0.93, 0.28, 0.75], [0.9, 0.28, 0.3], [0.91, 0.28, -0.3], [0.95, 0.3, -0.8], [1.02, 0.32, -1.32], [0.97, 0.36, -2], [0.66, 0.37, -2.2], [0, 0.37, -2.24]],
    // Puerta muy hundida que dirige el aire a la toma
    [[0, 0.45, 2.28], [0.66, 0.45, 2.2], [0.96, 0.48, 1.88], [1.015, 0.56, 1.38], [0.88, 0.5, 0.72], [0.82, 0.49, 0.3], [0.83, 0.5, -0.3], [0.95, 0.54, -0.8], [1.035, 0.6, -1.32], [0.98, 0.61, -2.02], [0.66, 0.61, -2.2], [0, 0.61, -2.24]],
    // Hombro, con las aletas marcadas
    [[0, 0.55, 2.16], [0.62, 0.55, 2.06], [0.9, 0.63, 1.76], [0.97, 0.835, 1.36], [0.92, 0.72, 0.72], [0.9, 0.7, 0.3], [0.92, 0.73, -0.3], [0.985, 0.8, -0.8], [1.01, 0.875, -1.32], [0.96, 0.84, -2], [0.64, 0.82, -2.22], [0, 0.82, -2.27]],
    // Borde del capó y base de las ventanas
    [[0, 0.59, 2.04], [0.54, 0.595, 1.94], [0.76, 0.69, 1.66], [0.84, 0.89, 1.3], [0.8, 0.79, 0.8], [0.8, 0.79, 0.3], [0.8, 0.82, -0.3], [0.8, 0.87, -0.85], [0.82, 0.93, -1.4], [0.8, 0.885, -1.98], [0.56, 0.86, -2.2], [0, 0.86, -2.26]],
    // Montante y borde del techo
    [[0, 0.595, 2.03], [0.28, 0.605, 1.95], [0.42, 0.68, 1.68], [0.5, 0.77, 1.3], [0.66, 0.82, 0.98], [0.52, 1.06, 0], [0.5, 1.09, -0.4], [0.46, 1.06, -0.95], [0.42, 0.99, -1.5], [0.5, 0.895, -2.02], [0.34, 0.865, -2.22], [0, 0.865, -2.265]],
    // Eje central
    [[0, 0.6, 2.02], [0, 0.61, 1.97], [0, 0.68, 1.7], [0, 0.755, 1.3], [0, 0.83, 1.08], [0, 1.1, 0.08], [0, 1.13, -0.4], [0, 1.1, -1], [0, 1.02, -1.55], [0, 0.905, -2.05], [0, 0.87, -2.24], [0, 0.87, -2.27]],
  ],
  wheel: { radius: 0.355, width: 0.32, x: 0.83, front: 1.38, rear: -1.32 },
  archGap: 0.04,
  cladding: 0.75,
  floor: 0.14,
  mirror: [0.99, 0.93, 0.62],
  regions: (m) => [
    { u: [4.06, 4.95], v: [5.06, 6], material: m.glass },
    { u: [4.3, 6.75], v: [4.1, 4.9], material: m.glass },
    { u: [7.1, 8.85], v: [5.25, 6], material: m.black }, // cubierta del motor
    { u: [0, 0.7], v: [0.7, 1.7], material: m.black },
    { u: [0.95, 1.9], v: [0.7, 1.9], material: m.black },
    { u: [6.35, 7.15], v: [1.1, 2.9], material: m.black }, // toma lateral
    { u: [3.1, 3.6], v: [4.2, 4.75], material: m.black }, // salidas sobre las ruedas
    { u: [9.1, 11], v: [2.05, 2.9], material: m.black },
    { u: [9.05, 11], v: [0, 1.5], material: m.black },
  ],
  details: (body, parts, m) => {
    // Faros en forma de zarpazo y pilotos en doble línea
    for (const shift of [0, 0.22, 0.44]) {
      parts.addMirrored(body.ribbon([[1.15 + shift, 3.1], [1.55 + shift, 3.85]], 0.026, 0.008), m.headlight);
    }
    parts.addMirrored(body.ribbon([[9.05, 2.95], [10, 2.85], [11, 2.85]], 0.022, 0.01), m.taillight);
    parts.addMirrored(body.ribbon([[9.05, 2.75], [9.9, 2.3], [10.2, 2.3]], 0.022, 0.01), m.taillight);
    // Lamas de la cubierta del motor
    for (const u of [7.35, 7.65, 7.95, 8.25, 8.55]) parts.addMirrored(body.ribbon([[u, 5.3], [u, 6]], 0.05, 0.02), m.rim);
    // Juntas de la puerta
    parts.addMirrored(body.ribbon([[4.15, 4], [4.25, 2.5], [4.5, 0.8]], 0.008), m.black);
    parts.addMirrored(body.ribbon([[6.3, 4], [6.25, 2.5], [6.1, 0.8]], 0.008), m.black);

    parts.addMirrored(body.lip(0, 2.1, 0.13, 0.03, 0.03), m.black);
    parts.addMirrored(body.lip(3.7, 7.3, 0.12, 0.04, 0.02), m.black);
    parts.addMirrored(body.lip(9.1, 11, 0.12, 0.05, 0.02), m.black);
    for (const x of [0.15, 0.4, 0.62]) parts.addMirrored(fin(x, 0.12, 0.33, -2.3, -1.95, 0), m.black);
    // Ala trasera con dos soportes
    parts.add(spoiler(1.86, 1.2, -1.83, 0.4, 0.02, 0.06), m.black);
    parts.addMirrored(fin(0.42, 0.88, 1.2, -2.02, -1.8, 0.06), m.black);
    parts.addMirrored(fin(0.93, 1.13, 1.28, -2.24, -1.8, 0.05), m.paint);
    parts.addMirrored(exhaust(0.09, 0.66, -2.25, 0.065), m.metal);
  },
};
