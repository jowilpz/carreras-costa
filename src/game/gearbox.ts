/** Parte de la velocidad máxima en la que acaba cada marcha. */
const GEARS = [0.13, 0.26, 0.4, 0.55, 0.7, 0.85, 1];

/** Marcha (1 a 7) y revoluciones (0 a 1) que corresponden a una velocidad. No afecta a la física. */
export function gearbox(speed: number, topSpeed: number) {
  const ratio = Math.min(speed / topSpeed, 1);
  const index = GEARS.findIndex((end) => ratio <= end);
  const start = index === 0 ? 0 : GEARS[index - 1];
  const progress = (ratio - start) / (GEARS[index] - start);
  // La primera arranca desde el ralentí; las demás entran ya altas de vueltas
  const lowest = index === 0 ? 0.15 : 0.5;
  return { gear: index + 1, rpm: lowest + (1 - lowest) * progress };
}
