import { wrapAngle, type CarPhysics } from './carPhysics';

const WIDTH = 2.15; // m entre centros al tocarse de lado

/** Choques entre coches: los separa según su peso y reparte la velocidad. */
export function collideCars(cars: CarPhysics[]) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) collidePair(cars[i], cars[j]);
  }
}

function collidePair(a: CarPhysics, b: CarPhysics) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  if (dx * dx + dz * dz > 30) return;

  // Distancia a lo largo y a lo ancho, vista desde la dirección media de los dos
  const heading = a.course + wrapAngle(b.course - a.course) / 2;
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const long = dx * sin + dz * cos;
  const wide = -dx * cos + dz * sin; // positivo: b está a la derecha de a
  const overlapLong = (a.config.length + b.config.length) / 2 - Math.abs(long);
  const overlapWide = WIDTH - Math.abs(wide);
  if (overlapLong <= 0 || overlapWide <= 0) return;

  const shareA = b.config.weight / (a.config.weight + b.config.weight); // el ligero se mueve más
  const shareB = 1 - shareA;

  if (overlapWide < overlapLong) {
    // Roce lateral: se empujan y se abren un poco
    const side = wide < 0 ? -1 : 1;
    const push = overlapWide * 0.4 * side;
    move(a, cos * push * shareA, -sin * push * shareA);
    move(b, -cos * push * shareB, sin * push * shareB);
    a.course += side * 0.012 * shareA;
    b.course -= side * 0.012 * shareB;
    bump(a, b, 0.12);
  } else {
    // Golpe por detrás: el de atrás pierde velocidad y el de delante la gana
    const [rear, front, shareRear] = long > 0 ? [a, b, shareA] : [b, a, shareB];
    const push = overlapLong * 0.4;
    move(rear, -sin * push * shareRear, -cos * push * shareRear);
    move(front, sin * push * (1 - shareRear), cos * push * (1 - shareRear));
    const closing = rear.speed - front.speed;
    if (closing <= 0) return;
    rear.speed = Math.max(rear.speed - closing * 1.25 * shareRear, 0);
    front.speed += closing * 1.25 * (1 - shareRear);
    bump(a, b, closing / 20);
  }
}

function move(car: CarPhysics, x: number, z: number) {
  car.x += x;
  car.z += z;
}

function bump(a: CarPhysics, b: CarPhysics, force: number) {
  a.hit = Math.max(a.hit, Math.min(force, 1));
  b.hit = Math.max(b.hit, Math.min(force, 1));
}
