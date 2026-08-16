import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

import { buildAssets, makeMaterials, tex, PALETTE } from './assets.js';
import { Sky } from './sky.js';
import { heightAt, makeGround, makeGrounds, ROAD_LOOP, ROAD_SPUR, WALKS } from './terrain.js';
import * as B from './buildings.js';
import { memorialStadium, theHill } from './stadium.js';
import * as P from './props.js';
import { LANDMARKS, TOUR_ORDER } from './landmarks.js';

const V2 = (x, y) => new THREE.Vector2(x, y);

/* ------------------------------------------------------------- renderer */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.5, 8000);
camera.position.copy(LANDMARKS.campus.cam.pos);

const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.dampingFactor = 0.06;
orbit.maxPolarAngle = Math.PI * 0.492;
orbit.minDistance = 12;
orbit.maxDistance = 1800;
orbit.target.copy(LANDMARKS.campus.cam.target);

/* --------------------------------------------------------------- assets */
buildAssets();
const mats = makeMaterials();
const sky = new Sky(scene);

/* ---------------------------------------------------------------- world */
makeGround(scene);
const grounds = makeGrounds(scene, mats);
const water = grounds.children.find(c => c.userData.water);

const pickables = [];
/* Footprints the first-person camera cannot walk through: [x, z, halfW, halfD]. */
const solids = [];
function solid(x, z, hw, hd) { solids.push([x, z, hw, hd]); }

function place(group, x, z, rotY = 0, key = null) {
  B.mergeStatic(group);
  group.position.set(x, heightAt(x, z), z);
  group.rotation.y = rotY;
  if (key) group.userData.landmark = key;
  const lm = group.userData.landmark;
  if (lm) group.traverse(o => { if (o.isMesh) o.userData.landmark = o.userData.landmark || lm; });
  group.traverse(o => { if (o.isMesh) pickables.push(o); });
  scene.add(group);
  return group;
}

/* --- academic core ------------------------------------------------------ */
const tillman = place(B.tillmanHall(mats), 0, -10);
P.reserve(0, -10, 62, 26); solid(0, -10, 58, 16);

place(B.sikesHall(mats), -215, 40, 0.18);           P.reserve(-215, 40, 32, 20); solid(-215, 40, 27, 13);
place(B.cooperLibrary(mats), 240, -80);             P.reserve(240, -80, 46, 36); solid(240, -80, 40, 30);
place(B.innovationCenter(mats), 150, -180, -0.25);  P.reserve(150, -180, 32, 22); solid(150, -180, 29, 19);
place(B.studentCenter(mats), -160, 215, 0.1);       P.reserve(-160, 215, 40, 34); solid(-160, 215, 33, 21);
place(B.littlejohn(mats), -330, -60);               P.reserve(-330, -60, 68, 68); solid(-330, -60, 60, 60);
place(B.fortHill(mats), 330, 150, -0.35);           P.reserve(330, 150, 30, 26); solid(330, 150, 21, 14);
place(B.amphitheater(mats), -150, 120, Math.PI);    P.reserve(-150, 120, 60, 60);
const carillonG = place(B.carillon(mats), 178, 205);P.reserve(178, 205, 10, 10); solid(178, 205, 5, 5);

/* --- fill: halls, labs and residence blocks ----------------------------- */
const FILL = [
  [-120, -105, 62, 30, 4, { }],
  [ -30, -140, 52, 28, 3, { gable: true }],
  [  70, -125, 58, 30, 4, { }],
  [ 160,  -60, 46, 30, 3, { pale: true }],
  [-330, -190, 54, 30, 3, { pale: true }],
  [-290,  175, 56, 28, 4, { redRoof: true }],
  [ -80,  315, 84, 26, 5, { flat: true, pale: true }],
  [  70,  330, 74, 26, 5, { flat: true, pale: true }],
  [ 215,  265, 70, 26, 5, { flat: true, pale: true }],
  [ 330,  -70, 48, 32, 3, { }],
  [ 250, -320, 54, 30, 4, { pale: true }],
  [-270,  120, 58, 30, 3, { }],
];
FILL.forEach(([x, z, w, d, f, o]) => {
  const g = B.genericHall(mats, w, d, f, o);
  place(g, x, z, (Math.random() - .5) * 0.5);
  P.reserve(x, z, w / 2 + 6, d / 2 + 6);
  solid(x, z, w / 2 + 1, d / 2 + 1);
});

/* --- Memorial Stadium & The Hill ---------------------------------------- */
const STADIUM = new THREE.Vector3(-40, 0, -430);
const stadium = place(memorialStadium(mats), STADIUM.x, STADIUM.z);
P.reserve(STADIUM.x, STADIUM.z, 175, 145);

const hill = place(theHill(mats), STADIUM.x + 109, STADIUM.z, Math.PI / 2);
solid(STADIUM.x, STADIUM.z, 134, 110);          // the stadium's outer wall
const ROCK = new THREE.Vector3(STADIUM.x + 109 + 26, 22, STADIUM.z);
P.reserve(STADIUM.x + 109, STADIUM.z, 40, 60);

/* --- landscape & life --------------------------------------------------- */
P.reserve(0, 120, 118, 88);        // keep Bowman Field open
P.reserve(240, 40, 98, 58);        // reflection pond and its terrace
P.reserve(0, 34, 62, 20);          // plaza

const walkRoutes = WALKS.map(w => w.map(([x, z]) => V2(x, z)));
P.scatterTrees(scene, 1000);
const lamps = P.lampPosts(scene, walkRoutes);
P.benches(scene, [
  [-26, 44, 0], [26, 44, 0], [-26, 96, 0.3], [26, 96, -0.3],
  [168, 82, 0], [212, 82, 0], [268, 82, 0], [312, 82, 0],
  [168, -2, Math.PI], [222, -2, Math.PI], [278, -2, Math.PI],
  [-60, 150, 1.2], [60, 150, -1.2], [170, 190, 0.6],
]);
P.hedges(scene, [
  [-19, 9, 18, 0], [19, 9, 18, 0],                          // between Tillman's tower and its wings
  [240, -46, 76, 0],                                        // library forecourt
  [240, 100, 130, 0],                                       // north edge of the pond terrace
  [-215, 56, 40, 0],                                        // Sikes
  [-200, 240, 30, 0], [-120, 240, 30, 0],                   // either side of the Hendrix rotunda
  [330, 180, 40, 0],                                        // Fort Hill lawn
  [178, 192, 18, 0],                                        // carillon garden
]);
const flagMat = P.flagpole(scene, -44, 44, 30);
const crowdWalkers = P.students(scene, walkRoutes, 140);

const roadLoop = ROAD_LOOP.map(([x, z]) => V2(x, z));
const cars = P.traffic(scene, roadLoop, 18);
const shuttle = P.traffic(scene, ROAD_SPUR.map(([x, z]) => V2(x, z)), 4);
const balloons = P.balloonRelease(scene, new THREE.Vector3(STADIUM.x, 30, STADIUM.z), 900);

/* Landmarks that are ground features rather than buildings. */
function proxy(key, x, z, w, h, d, y = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ visible: false }));
  m.position.set(x, y + h / 2, z);
  m.userData.landmark = key;
  scene.add(m); pickables.push(m);
  return m;
}
proxy('bowman', 0, 120, 220, 2, 160);
proxy('pond', 240, 40, 150, 3, 74);
proxy('paw', 0, 34, 26, 2, 26);

/* Collect every material that should glow after dark. */
const litMaterials = [];
scene.traverse(o => {
  if (o.isMesh && o.material && o.material.userData && o.material.userData.lit) {
    litMaterials.push(o.material);
  }
});
const stadiumLights = stadium.userData.lightFixtures;
const fieldLight = stadium.userData.fieldLight;
const crowdUniforms = stadium.userData.crowd.material.userData.uniforms;

/* ------------------------------------------------------------------- UI */
const $ = id => document.getElementById(id);
const card = $('card');
let activeKey = null;

function showCard(key) {
  const L = LANDMARKS[key];
  if (!L) return;
  activeKey = key;
  $('card-kicker').textContent = L.kicker;
  $('card-title').textContent = L.title;
  $('card-year').textContent = L.year || '';
  $('card-body').textContent = L.body;
  card.classList.add('show');
}
$('card-close').onclick = () => { card.classList.remove('show'); activeKey = null; };

// tour buttons
const tourWrap = $('tour');
TOUR_ORDER.forEach(key => {
  const b = document.createElement('button');
  b.textContent = LANDMARKS[key].tour;
  b.onclick = () => { setMode('orbit'); flyTo(key); showCard(key); };
  tourWrap.appendChild(b);
});

const banner = $('banner');
let bannerTimer = 0;
function say(text, ms = 2600) {
  banner.textContent = text;
  banner.classList.add('show');
  bannerTimer = ms / 1000;
}

/* --------------------------------------------------------- camera flight */
let flight = null;
const tmpV = new THREE.Vector3();

function flyTo(key) {
  const L = LANDMARKS[key];
  if (!L) return;
  flight = {
    t: 0, dur: 1.7,
    fromPos: camera.position.clone(), toPos: L.cam.pos.clone(),
    fromTgt: orbit.target.clone(), toTgt: L.cam.target.clone(),
  };
}
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/* Scripted run down The Hill. */
let hillRun = null;
function runTheHill() {
  setMode('orbit');
  const s = STADIUM;
  hillRun = {
    t: 0, dur: 12,
    keys: [
      { t: 0.00, p: new THREE.Vector3(ROCK.x + 26, ROCK.y + 16, ROCK.z + 22), l: ROCK.clone() },
      { t: 0.16, p: new THREE.Vector3(ROCK.x + 5, ROCK.y + 3.2, ROCK.z), l: new THREE.Vector3(s.x + 20, 10, s.z) },
      { t: 0.34, p: new THREE.Vector3(ROCK.x - 26, 12, ROCK.z), l: new THREE.Vector3(s.x, 6, s.z) },
      { t: 0.52, p: new THREE.Vector3(s.x + 46, 3.2, s.z), l: new THREE.Vector3(s.x - 20, 4, s.z) },
      { t: 0.70, p: new THREE.Vector3(s.x, 2.6, s.z), l: new THREE.Vector3(s.x - 40, 14, s.z + 30) },
      { t: 0.86, p: new THREE.Vector3(s.x - 10, 20, s.z + 20), l: new THREE.Vector3(s.x, 26, s.z - 40) },
      { t: 1.00, p: new THREE.Vector3(s.x + 30, 96, s.z + 210), l: new THREE.Vector3(s.x, 14, s.z) },
    ],
    firedRock: false, firedBalloons: false,
  };
  say('The Most Exciting 25 Seconds', 3200);
  showCard('rock');
  waveUntil = 14;
}

$('btn-hill').onclick = runTheHill;

/* --------------------------------------------------------------- modes */
const pointer = new PointerLockControls(camera, renderer.domElement);
scene.add(pointer.object);
let mode = 'orbit';
const keys = Object.create(null);
addEventListener('keydown', e => { keys[e.code] = true; });
addEventListener('keyup', e => { keys[e.code] = false; });

function setMode(m) {
  if (m === mode) return;
  mode = m;
  $('btn-orbit').classList.toggle('on', m === 'orbit');
  $('btn-walk').classList.toggle('on', m === 'walk');
  $('crosshair').classList.toggle('on', m === 'walk');
  orbit.enabled = m === 'orbit';
  if (m === 'walk') {
    camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 1.75);
    pointer.lock();
  } else {
    pointer.unlock();
    orbit.target.copy(camera.position).add(
      camera.getWorldDirection(tmpV).multiplyScalar(60)
    );
  }
}
$('btn-orbit').onclick = () => setMode('orbit');
$('btn-walk').onclick = () => { setMode('walk'); say('W A S D to walk', 1800); };
pointer.addEventListener('unlock', () => { if (mode === 'walk') setMode('orbit'); });

function walkStep(dt) {
  const sprint = keys.ShiftLeft || keys.ShiftRight ? 3.2 : 1;
  const speed = 22 * sprint * dt;
  const fwd = camera.getWorldDirection(tmpV).clone(); fwd.y = 0; fwd.normalize();
  const right = new THREE.Vector3().crossVectors(fwd, camera.up).normalize();
  const move = new THREE.Vector3();
  if (keys.KeyW || keys.ArrowUp) move.add(fwd);
  if (keys.KeyS || keys.ArrowDown) move.sub(fwd);
  if (keys.KeyD || keys.ArrowRight) move.add(right);
  if (keys.KeyA || keys.ArrowLeft) move.sub(right);
  if (move.lengthSq()) camera.position.addScaledVector(move.normalize(), speed);
  if (keys.Space) camera.position.y += speed * 0.7;
  if (keys.KeyC) camera.position.y -= speed * 0.7;
  const floor = heightAt(camera.position.x, camera.position.z) + 1.75;
  if (camera.position.y < floor) camera.position.y = floor;
  collide(camera.position);
  camera.position.x = THREE.MathUtils.clamp(camera.position.x, -1600, 1600);
  camera.position.z = THREE.MathUtils.clamp(camera.position.z, -1600, 1600);
}

/** Push the walker out of any solid footprint, along its shallowest axis.
    Only below roof height — fly over a building and you pass clean above it. */
function collide(p) {
  if (p.y > 34) return;
  for (const [x, z, hw, hd] of solids) {
    const dx = p.x - x, dz = p.z - z;
    const ox = hw + 0.6 - Math.abs(dx), oz = hd + 0.6 - Math.abs(dz);
    if (ox > 0 && oz > 0) {
      if (ox < oz) p.x = x + Math.sign(dx || 1) * (hw + 0.6);
      else p.z = z + Math.sign(dz || 1) * (hd + 0.6);
    }
  }
}

/* --------------------------------------------------------------- picking */
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tip = $('tip');
let downAt = null;

renderer.domElement.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!downAt) return;
  const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
  downAt = null;
  if (moved > 6) return;
  const hit = pick(e.clientX, e.clientY);
  if (hit) { showCard(hit); if (mode === 'orbit') flyTo(hit); }
});

let hoverKey = null;
renderer.domElement.addEventListener('pointermove', e => {
  if (mode !== 'orbit') return;
  const hit = pick(e.clientX, e.clientY);
  hoverKey = hit;
  if (hit) {
    tip.textContent = LANDMARKS[hit].title;
    tip.style.left = e.clientX + 'px';
    tip.style.top = e.clientY + 'px';
    tip.style.opacity = 1;
    renderer.domElement.style.cursor = 'pointer';
  } else {
    tip.style.opacity = 0;
    renderer.domElement.style.cursor = '';
  }
});

function pick(cx, cy) {
  ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(pickables, false);
  for (const h of hits) {
    const k = h.object.userData.landmark;
    if (k && LANDMARKS[k]) return k;
  }
  return null;
}

/* ------------------------------------------------------------ time of day */
const timeInput = $('time');
let autoCycle = false;
let waveUntil = 0;

function fmt(h) {
  const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60);
  const ap = hh < 12 ? 'am' : 'pm';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${ap}`;
}
function applyTime(h) {
  sky.set(h);
  $('time-val').textContent = fmt(h);
  const n = sky.night;
  litMaterials.forEach(m => { m.emissiveIntensity = n * 1.15; });
  lamps.globeMat.emissiveIntensity = n * 1.6;
  lamps.poolMat.opacity = n * 0.85;
  stadiumLights.forEach(m => { m.emissiveIntensity = n * 2.4; });
  fieldLight.intensity = n * 42000;
  water.material.uniforms.uSunDir.value.copy(sky.uniforms.uSunDir.value);
  water.material.uniforms.uSunColor.value.copy(sky.uniforms.uSunColor.value);
  water.material.uniforms.uSky.value.copy(sky.uniforms.uMid.value);
}
timeInput.oninput = () => { autoCycle = false; $('btn-cycle').classList.remove('on'); applyTime(+timeInput.value); };
$('btn-cycle').onclick = e => { autoCycle = !autoCycle; e.currentTarget.classList.toggle('on', autoCycle); };
$('btn-crowd').onclick = () => { waveUntil = 10; say('Go Tigers', 1600); balloons.fire(); };

applyTime(14);

/* ----------------------------------------------------------------- loop */
const clock = new THREE.Clock();
let started = false;

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (autoCycle) {
    const h = (+timeInput.value + dt * 0.55) % 24;
    timeInput.value = h;
    applyTime(h);
  }

  // camera flights
  if (flight) {
    flight.t += dt / flight.dur;
    const k = ease(Math.min(flight.t, 1));
    camera.position.lerpVectors(flight.fromPos, flight.toPos, k);
    orbit.target.lerpVectors(flight.fromTgt, flight.toTgt, k);
    if (flight.t >= 1) flight = null;
  }

  if (hillRun) {
    hillRun.t += dt / hillRun.dur;
    const u = Math.min(hillRun.t, 1);
    const ks = hillRun.keys;
    let i = 0; while (i < ks.length - 2 && ks[i + 1].t < u) i++;
    const a = ks[i], b = ks[i + 1];
    const f = ease(THREE.MathUtils.clamp((u - a.t) / (b.t - a.t), 0, 1));
    camera.position.lerpVectors(a.p, b.p, f);
    orbit.target.lerpVectors(a.l, b.l, f);
    if (!hillRun.firedRock && u > 0.14) { hillRun.firedRock = true; say('Rub the rock', 1800); }
    if (!hillRun.firedBalloons && u > 0.30) { hillRun.firedBalloons = true; balloons.fire(); }
    if (u >= 1) hillRun = null;
  }

  if (mode === 'walk') walkStep(dt);
  else orbit.update();

  // living details
  sky.update(t);
  water.material.uniforms.uTime.value = t;
  flagMat.uniforms.uTime.value = t;
  crowdWalkers.update(dt, t);
  cars.update(dt);
  shuttle.update(dt);
  balloons.update(dt, t);

  crowdUniforms.uTime.value = t;
  const wantWave = waveUntil > 0 ? 1 : 0;
  waveUntil = Math.max(0, waveUntil - dt);
  crowdUniforms.uWave.value += (wantWave - crowdUniforms.uWave.value) * Math.min(1, dt * 3);

  // carillon bell sway
  const bell = carillonG.userData.bell;
  if (bell) bell.rotation.z = Math.sin(t * 1.6) * 0.06;

  // tower clocks show the real time
  const now = new Date();
  const mAng = -((now.getMinutes() + now.getSeconds() / 60) / 60) * Math.PI * 2;
  const hAng = -((now.getHours() % 12 + now.getMinutes() / 60) / 12) * Math.PI * 2;
  B.CLOCKS.forEach(c => { c.min.rotation.z = mAng; c.hour.rotation.z = hAng; });

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) banner.classList.remove('show');
  }

  renderer.render(scene, camera);

  if (!started) {
    started = true;
    setTimeout(() => {
      const l = $('loader');
      if (l) { l.classList.add('done'); setTimeout(() => l.remove(), 900); }
      showCard('campus');
    }, 60);
  }
}
tick();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

addEventListener('keydown', e => {
  if (e.code === 'KeyH') runTheHill();
  if (e.code === 'KeyB') balloons.fire();
});

// Handy for debugging from the console.
window.clemson = {
  scene, camera, renderer, orbit, flyTo, showCard, runTheHill, balloons, sky, applyTime,
  stop() { flight = null; hillRun = null; },
  collide, solids,
};
