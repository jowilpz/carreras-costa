import * as THREE from 'three';
import { GameAudio } from './audio/gameAudio';
import { CarModel } from './cars/carModel';
import { cars, type CarId } from './config/cars';
import { rivals } from './config/race';
import { loadSettings, lowerSettings, presets, saveSettings, type ActiveSettings } from './config/settings';
import { Autopilot } from './game/autopilot';
import { CarPhysics } from './game/carPhysics';
import { ChaseCamera } from './game/chaseCamera';
import { Input } from './game/input';
import { Race, type Racer } from './game/race';
import { showcaseCar } from './game/showcaseCamera';
import { showCarInfo } from './ui/garage';
import { countFps, updateHud } from './ui/hud';
import { Minimap } from './ui/minimap';
import { updateResults } from './ui/results';
import { onActions, showNotice, showScreen, type ScreenName } from './ui/screens';
import { createSettingsPanel } from './ui/settingsPanel';
import { AutoQuality } from './graphics/autoQuality';
import { CarEffects } from './graphics/carEffects';
import { createLightShafts } from './graphics/lightShafts';
import { Particles } from './graphics/particles';
import { PostProcess } from './graphics/postProcess';
import { Reflections } from './graphics/reflections';
import { setRelief } from './graphics/relief';
import { installShaderChunks } from './graphics/shaderChunks';
import { SunFlare } from './graphics/sunFlare';
import { createCircuit } from './world/circuit';
import { createScenery } from './world/scenery';
import { flatness } from './world/puddles';
import { seaTime } from './world/sea';

// --- Escena ---

installShaderChunks();
const settings = loadSettings();
const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const scenery = await createScenery(scene, renderer);
const { track, group: circuit, palmTops } = createCircuit();
scene.add(circuit);

const particles = new Particles();
const flare = new SunFlare(renderer.getContext() as WebGL2RenderingContext);
const shafts = createLightShafts(track, palmTops);
scene.add(particles.points, flare.group, shafts);
const post = new PostProcess(scenery.sun);
const reflections = new Reflections([flare.group, shafts, circuit.getObjectByName('mar')!, circuit.getObjectByName('calzada')!]);

// --- Participantes ---

const race = new Race(track);
const models = new Map<Racer, CarModel>();

for (const [i, rival] of rivals.entries()) {
  const config = { ...cars[rival.car], color: rival.color };
  const autopilot = new Autopilot(track, rival.skill, i % 2 ? 2.4 : -2.4);
  const racer = race.add(rival.name, new CarPhysics(config), autopilot);
  models.set(racer, await CarModel.load(config, true));
}

let loadingCar = false; // un GLB grande puede tardar
const garage = new Map<CarId, CarModel>(); // coches ya cargados, para cambiar al instante
const player = race.add('Tú', new CarPhysics(cars[settings.car]), null);
await selectCar(settings.car);
for (const model of models.values()) scene.add(model.root);

async function selectCar(id: CarId) {
  loadingCar = true;
  settings.car = id;
  showCarInfo(cars[id]);
  const model = garage.get(id) ?? (await CarModel.load(cars[id], false));
  garage.set(id, model);
  if (settings.car !== id) return; // se eligió otro mientras cargaba
  const previous = models.get(player);
  if (previous) scene.remove(previous.root);
  models.set(player, model);
  scene.add(model.root);
  player.car = new CarPhysics(cars[id]);
  loadingCar = false;
  race.reset();
  saveSettings(settings);
}

function changeCar(step: number) {
  const ids = Object.keys(cars) as CarId[];
  selectCar(ids[(ids.indexOf(settings.car) + step + ids.length) % ids.length]);
}

// --- Pantallas ---

const effects = new Map(race.racers.map((racer) => [racer, new CarEffects(particles)]));
const chase = new ChaseCamera(track);
const input = new Input();
const autoQuality = new AutoQuality();
const audio = new GameAudio();
const minimap = new Minimap(track);
let screen: ScreenName = 'menu';
let settingsFrom: ScreenName = 'menu';

function go(name: ScreenName) {
  post.reset();
  autoQuality.restartWindow();
  screen = name;
  input.enabled = name === 'race';
  showScreen(name);
}

/** Menú y garaje: solo el coche del jugador, parado en la parrilla. */
function openShowcase(name: 'menu' | 'garage') {
  particles.clear();
  player.autopilot = null;
  race.reset();
  for (const [racer, model] of models) model.root.visible = racer === player;
  go(name);
}

function startRace() {
  if (loadingCar) return;
  particles.clear();
  player.autopilot = null;
  race.reset();
  race.running = true;
  for (const model of models.values()) model.root.visible = true;
  chase.snapTo(player.car);
  go('race');
  if (document.body.classList.contains('touch')) goFullscreen();
}

function pause() {
  if (screen !== 'race' || player.finishTime !== null) return;
  race.running = false;
  go('pause');
}

function resume() {
  race.running = true;
  go('race');
}

/** Tras cruzar la meta el coche sigue solo y, un momento después, salen los resultados. */
function finishRace() {
  player.autopilot = new Autopilot(track, 0.85, 0);
  setTimeout(() => {
    if (screen === 'race' && player.finishTime !== null) go('results');
  }, 1800);
}

/** Pantalla completa y horizontal donde se permita (Android); en iPhone no hace nada. */
async function goFullscreen() {
  try {
    await document.documentElement.requestFullscreen();
    await (window.screen.orientation as unknown as { lock(type: string): Promise<void> }).lock('landscape');
  } catch {
    // Se juega igual sin pantalla completa
  }
}

onActions({
  race: startRace,
  menu: () => openShowcase('menu'),
  garage: () => openShowcase('garage'),
  'previous-car': () => changeCar(-1),
  'next-car': () => changeCar(1),
  pause,
  resume,
  settings: () => {
    settingsFrom = screen;
    go('settings');
  },
  'close-settings': () => go(settingsFrom),
});

input.onReset = () => {
  if (screen !== 'race' || race.time < 0) return;
  player.car.placeOnTrack(track, player.car.trackIndex);
  chase.snapTo(player.car);
};
input.onPause = () => (screen === 'pause' ? resume() : pause());
document.addEventListener('visibilitychange', () => document.hidden && pause());

// --- Ajustes ---

let active: ActiveSettings = { ...settings, scale: 1 };
let beforeLowering = active;
let usePost = false;

/** El jugador ha cambiado algo: se guarda y se empieza desde lo que ha elegido. */
function applySettings() {
  saveSettings(settings);
  autoQuality.reset();
  applyGraphics({ ...settings, scale: 1 });
}

function applyVolumes() {
  saveSettings(settings);
  audio.setVolumes(settings.effectsVolume, settings.musicVolume);
}

function applyGraphics(next: ActiveSettings) {
  active = next;
  const preset = presets[active.quality];
  renderer.toneMapping = active.grading ? THREE.CustomToneMapping : THREE.ACESFilmicToneMapping;
  setRelief(circuit, active.relief);
  scenery.setShadows(active.shadows, preset.shadowSize, preset.shadowReach);
  flare.group.visible = active.flare;
  // La luz volumétrica usa el mapa de sombras: sin él, tiras falsas
  const volumetric = active.rays && preset.volumetric && active.shadows;
  shafts.visible = active.rays && !volumetric;
  post.setOptions({ ao: active.ao, rays: volumetric, blurSamples: active.motionBlur ? preset.blurSamples : 0 });
  usePost = active.ao || volumetric || active.motionBlur;
  if (!active.reflections) reflections.off();
  document.getElementById('fps')!.hidden = !active.showFps;
  resize();
}

/** Baja la calidad si no se llega a los FPS previstos. No cambia los ajustes guardados. */
function checkSpeed(dt: number) {
  const advice = autoQuality.update(dt, presets[active.quality].targetFps);
  if (advice === 'undo') applyGraphics(beforeLowering);
  if (advice !== 'lower') return;
  const lower = lowerSettings(active);
  if (!lower) return;
  beforeLowering = active;
  applyGraphics(lower);
  showNotice(lower.scale < 1 ? 'Resolución reducida para ir más fluido' : `Calidad ${presets[lower.quality].label.toLowerCase()} para ir más fluido`);
}

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, presets[active.quality].pixelRatio) * active.scale);
  renderer.setSize(innerWidth, innerHeight, false);
  resizeEffects();
  chase.camera.aspect = innerWidth / innerHeight;
  chase.camera.updateProjectionMatrix();
}

function resizeEffects() {
  const { width, height } = renderer.domElement;
  post.setSize(width, height);
  reflections.setSize(width, height);
}
addEventListener('resize', resize);
createSettingsPanel(settings, applySettings, applyVolumes);
applySettings();
applyVolumes();
openShowcase('menu');

// --- Bucle ---

const MAX_STEP = 1 / 120;
let showcaseTime = 0;

/** Avanza el juego. Divide los fotogramas largos para que la física sea estable. */
function update(dt: number) {
  audio.update(race, player, screen, track.insideTunnel(player.car.trackIndex) > 0.5, input.controls.brake && !player.car.driftSide);
  const paused = screen === 'pause' || (screen === 'settings' && settingsFrom === 'pause');
  if (paused) return;

  const steps = Math.ceil(dt / MAX_STEP);
  for (let i = 0; i < steps; i++) race.update(player, input.controls, dt / steps);
  if (player.finishTime !== null && !player.autopilot) finishRace();
  for (const [racer, model] of models) model.update(racer.car, dt);
  followCar();
  if (active.particles) emitParticles(dt);
  particles.update(dt, renderer.domElement.height);

  if (screen === 'race' || screen === 'results') {
    chase.update(player.car, dt);
    updateHud(race, player);
    minimap.draw(race, player);
    if (screen === 'results') updateResults(race, player);
  } else {
    showcaseTime += dt;
    showcaseCar(chase.camera, player.car, showcaseTime, screen === 'garage');
  }
}

/** Los rivales lejanos lanzan menos partículas: apenas se distinguen. */
function emitParticles(dt: number) {
  const { car } = player;
  for (const [racer, effect] of effects) {
    const distance = Math.hypot(racer.car.x - car.x, racer.car.z - car.z);
    if (distance > 90) continue;
    effect.update(racer.car, dt, presets[active.quality].particles * (racer === player ? 1 : 0.5));
  }
}

function followCar() {
  seaTime.value = performance.now() / 1000;
  scenery.follow(models.get(player)!.root.position, track.insideTunnel(player.car.trackIndex));
}

/** Si hay calzada llana (la única con charcos) a la vista de la cámara. */
function puddlesInView() {
  const { trackIndex } = player.car;
  for (let step = -4; step < 60; step += 8) {
    if (flatness(track.at(track.points, trackIndex + step).y) > 0) return true;
  }
  return false;
}

function draw(dt = 1 / 60) {
  if (active.reflections) {
    if (puddlesInView()) reflections.render(renderer, scene, chase.camera);
    else reflections.off();
  }
  if (!usePost) return renderer.render(scene, chase.camera);
  post.render(renderer, scene, chase.camera, models.get(player)!.root, player.car.config.length, dt);
}

let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(Math.max((now - last) / 1000, 0.001), 0.1);
  last = now;
  input.update();
  update(dt);
  if (active.flare) flare.update(chase.camera, dt);
  draw(dt);
  countFps();
  if (screen === 'race' && settings.autoQuality) checkSpeed(dt);
});

// Acceso desde la consola para pruebas; no se incluye en la versión publicada
if (import.meta.env.DEV) {
  const { createDevTools } = await import('./dev/pose');
  Object.assign(window, {
    game: {
      ...createDevTools({ renderer, race, player, track, chase, models, follow: followCar, draw }),
      draw, followCar, particles, effects, flare, post, reflections, resizeEffects, THREE, track, chase, models, renderer, scene, input, race, player, update, settings, cars, CarModel, CarPhysics, Autopilot, checkSpeed,
      active: () => active, audio,
    },
  });
}
