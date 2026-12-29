import { cars, type CarConfig } from '../config/cars';

const types = { suv: 'SUV deportivo', hypercar: 'Hypercar', muscle: 'Muscle', rally: 'Rally' };

const stats: { label: string; value: (car: CarConfig) => number; unit: string }[] = [
  { label: 'Velocidad', value: (car) => car.topSpeed, unit: 'km/h' },
  { label: 'Aceleración', value: (car) => car.acceleration, unit: 'm/s²' },
  { label: 'Manejo', value: (car) => car.handling, unit: 'm/s²' },
  { label: 'Peso', value: (car) => car.weight, unit: 'kg' },
];

/** Escribe el nombre y las barras de un coche, comparadas con el resto. */
export function showCarInfo(car: CarConfig) {
  document.getElementById('garage-name')!.textContent = car.name;
  document.getElementById('garage-type')!.textContent = types[car.body];
  document.getElementById('garage-stats')!.innerHTML = stats
    .map(({ label, value, unit }) => {
      const all = Object.values(cars).map(value);
      const lowest = Math.min(...all);
      const share = 0.35 + (0.65 * (value(car) - lowest)) / (Math.max(...all) - lowest || 1);
      return `<dt>${label}</dt>
        <div class="bar"><i style="transform:scaleX(${share})"></i></div>
        <dd>${value(car).toLocaleString('es')} ${unit}</dd>`;
    })
    .join('');
}
