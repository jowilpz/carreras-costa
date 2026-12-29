import type { CarDesign } from './assemble';
import { exhaust, fin, spoiler } from './assemble';

/**
 * SUV deportivo original: ancho, bajo y con caída de techo tipo cupé.
 * Columnas de la red: 0 centro del morro · 1-2 esquina · 3 eje delantero · 4 base del parabrisas ·
 * 5 techo delantero · 6 puertas · 7 techo trasero · 8 eje trasero · 9-10 esquina · 11 centro de la zaga
 */
export const suv: CarDesign = {
  net: [
    // Bajos
    [[0, 0.25, 2.34], [0.6, 0.25, 2.28], [0.9, 0.26, 2], [0.98, 0.27, 1.48], [0.96, 0.27, 0.8], [0.95, 0.27, 0.3], [0.95, 0.27, -0.4], [0.96, 0.27, -0.95], [0.99, 0.29, -1.48], [0.9, 0.33, -2.06], [0.6, 0.35, -2.28], [0, 0.35, -2.34]],
    // Paragolpes y taloneras
    [[0, 0.42, 2.45], [0.66, 0.42, 2.38], [0.97, 0.43, 2.05], [1.045, 0.44, 1.48], [0.98, 0.43, 0.8], [0.965, 0.43, 0.3], [0.965, 0.43, -0.4], [0.98, 0.44, -0.95], [1.055, 0.46, -1.48], [0.98, 0.5, -2.12], [0.66, 0.51, -2.38], [0, 0.51, -2.44]],
    // Mitad de la puerta, hundida para marcar las aletas
    [[0, 0.705, 2.46], [0.66, 0.705, 2.39], [0.97, 0.705, 2.04], [1.065, 0.735, 1.48], [0.955, 0.715, 0.78], [0.925, 0.715, 0.3], [0.925, 0.725, -0.4], [0.96, 0.745, -0.95], [1.085, 0.765, -1.48], [0.98, 0.795, -2.1], [0.66, 0.805, -2.34], [0, 0.805, -2.4]],
    // Hombro, lo más ancho
    [[0, 0.905, 2.4], [0.64, 0.905, 2.32], [0.92, 0.935, 1.96], [1.035, 0.99, 1.46], [0.975, 0.985, 0.78], [0.965, 0.985, 0.3], [0.97, 1, -0.4], [1, 1.02, -0.95], [1.075, 1.04, -1.46], [0.97, 1.045, -2.06], [0.64, 1.035, -2.35], [0, 1.035, -2.42]],
    // Borde del capó y base de las ventanas
    [[0, 0.97, 2.31], [0.58, 0.98, 2.22], [0.8, 1.025, 1.88], [0.87, 1.08, 1.42], [0.87, 1.09, 0.85], [0.875, 1.1, 0.3], [0.875, 1.12, -0.4], [0.885, 1.15, -1], [0.9, 1.175, -1.55], [0.84, 1.15, -2.05], [0.58, 1.13, -2.33], [0, 1.13, -2.4]],
    // Montante y borde del techo
    [[0, 0.975, 2.305], [0.3, 0.995, 2.24], [0.46, 1.045, 1.9], [0.56, 1.1, 1.42], [0.74, 1.12, 0.98], [0.62, 1.54, 0.08], [0.61, 1.585, -0.5], [0.59, 1.55, -1.2], [0.58, 1.45, -1.72], [0.72, 1.17, -2.17], [0.4, 1.135, -2.35], [0, 1.135, -2.405]],
    // Eje central
    [[0, 0.98, 2.3], [0, 1, 2.26], [0, 1.06, 1.93], [0, 1.125, 1.42], [0, 1.145, 1.1], [0, 1.6, 0.16], [0, 1.645, -0.5], [0, 1.61, -1.25], [0, 1.505, -1.8], [0, 1.19, -2.26], [0, 1.14, -2.38], [0, 1.14, -2.41]],
  ],
  wheel: { radius: 0.44, width: 0.33, x: 0.885, front: 1.48, rear: -1.48 },
  archGap: 0.055,
  cladding: 0.9,
  floor: 0.27,
  mirror: [1.07, 1.19, 0.6],
  regions: (m) => [
    { u: [4.06, 4.94], v: [5.07, 6], material: m.glass }, // parabrisas
    { u: [4.35, 5.9], v: [4.1, 4.86], material: m.glass }, // ventana delantera
    { u: [6.0, 7.7], v: [4.1, 4.86], material: m.glass }, // ventana trasera
    { u: [8.06, 8.92], v: [5.08, 6], material: m.glass }, // luneta
    { u: [0, 0.98], v: [1.0, 1.95], material: m.black }, // boca inferior
    { u: [0, 0.8], v: [2.5, 2.8], material: m.black }, // toma superior
    { u: [1.15, 1.95], v: [0.9, 2.1], material: m.black }, // tomas laterales
    { u: [0.95, 2.0], v: [2.72, 3.3], material: m.glass }, // faros
    { u: [9.0, 11], v: [2.75, 3.3], material: m.glass }, // moldura de pilotos
    { u: [9.6, 11], v: [0, 1.5], material: m.black }, // difusor
    { u: [2.9, 3.5], v: [5.25, 5.42], material: m.black }, // salidas de aire del capó
  ],
  details: (body, parts, m) => {
    // Luces: una línea fina que cruza el morro y otra la zaga
    parts.addMirrored(body.ribbon([[0, 2.98], [0.85, 2.98]], 0.014, 0.008), m.headlight);
    parts.addMirrored(body.ribbon([[0.95, 2.82], [1.4, 2.95], [2, 3.24]], 0.03, 0.008), m.headlight);
    parts.addMirrored(body.ribbon([[1.3, 2.8], [1.85, 2.95]], 0.022, 0.006), m.headlight);
    parts.addMirrored(body.ribbon([[9.05, 3.08], [10, 3.05], [11, 3.05]], 0.035, 0.008), m.taillight);
    // Lamas de la boca y colmillos del color de la carrocería
    for (const v of [1.25, 1.5, 1.75]) parts.addMirrored(body.ribbon([[0, v], [0.8, v]], 0.016, 0.012), m.rim);
    parts.addMirrored(body.ribbon([[0.66, 1.0], [0.8, 1.5], [0.98, 1.95]], 0.07, 0.02), m.paint);
    // Juntas del capó, puertas y portón
    parts.addMirrored(body.ribbon([[4.05, 4.0], [4.12, 3], [4.2, 2], [4.22, 0.95]], 0.008), m.black);
    parts.addMirrored(body.ribbon([[5.95, 4.0], [5.95, 0.95]], 0.008), m.black);
    parts.addMirrored(body.ribbon([[7.25, 4.0], [7.2, 3], [6.95, 2], [6.9, 0.95]], 0.008), m.black);
    parts.addMirrored(body.ribbon([[2.0, 4.25], [3, 4.2], [4, 4.3]], 0.008), m.black);
    // Tiradores
    parts.addMirrored(body.ribbon([[5.5, 3.25], [5.8, 3.25]], 0.022, 0.012), m.black);
    parts.addMirrored(body.ribbon([[6.75, 3.25], [7.05, 3.25]], 0.022, 0.012), m.black);

    // Aerodinámica
    parts.addMirrored(body.lip(0, 2.05, 0.1, 0.035, 0.04), m.black);
    parts.addMirrored(body.lip(3.75, 7.2, 0.1, 0.05, 0.03), m.black);
    parts.addMirrored(body.lip(9.1, 11, 0.07, 0.05, 0.03), m.black);
    for (const x of [0.12, 0.36]) parts.addMirrored(fin(x, 0.24, 0.4, -2.45, -2.15, 0), m.black);
    parts.add(spoiler(1.24, 1.54, -1.7, 0.34, 0.07), m.black);
    for (const x of [0.56, 0.72]) parts.addMirrored(exhaust(x, 0.43, -2.36, 0.055), m.metal);
  },
};
