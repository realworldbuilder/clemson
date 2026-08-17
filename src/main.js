import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

import { buildAssets, makeMaterials, tex, PALETTE } from './assets.js';
import { Sky } from './sky.js';
import { heightAt, makeGround, makeGrounds, TRAFFIC_LOOP, COLLEGE_SPUR, WALKS } from './terrain.js';
import * as B from './buildings.js';
import { memorialStadium, theHill, makeHillRunners, makeSmoke, HILL } from './stadium.js';
import * as P from './props.js';
import { LANDMARKS, TOUR_ORDER } from './landmarks.js';
import { GEO } from './geo.js';
import { ROADS, FILL_SITES } from './geodata.js';
import { makeSatellite, IMAGERY_CREDIT } from './maptiles.js';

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

/* --- academic core, on its real footprint ------------------------------- */
/* Every position comes from geo.js — the surveyed OSM location — so the
   model lines up with the satellite imagery underneath it. */
const G = GEO;
const tillman = place(B.tillmanHall(mats), G.tillman.x, G.tillman.z, Math.PI); // tower faces Bowman
P.reserve(G.tillman.x, G.tillman.z, 58, 24); solid(G.tillman.x, G.tillman.z, 55, 16);

place(B.sikesHall(mats), G.sikes.x, G.sikes.z, -2.5);
P.reserve(G.sikes.x, G.sikes.z, 32, 22); solid(G.sikes.x, G.sikes.z, 26, 14);

place(B.cooperLibrary(mats), G.cooper.x, G.cooper.z, Math.PI);   // entrance to the pond
P.reserve(G.cooper.x, G.cooper.z, 46, 36); solid(G.cooper.x, G.cooper.z, 40, 30);

place(B.innovationCenter(mats), G.watt.x, G.watt.z, 0.1);
P.reserve(G.watt.x, G.watt.z, 32, 22); solid(G.watt.x, G.watt.z, 29, 19);

place(B.studentCenter(mats), G.hendrix.x, G.hendrix.z, -Math.PI / 2); // rotunda toward campus
P.reserve(G.hendrix.x, G.hendrix.z, 40, 36); solid(G.hendrix.x, G.hendrix.z, 24, 33);

place(B.littlejohn(mats), G.littlejohn.x, G.littlejohn.z);
P.reserve(G.littlejohn.x, G.littlejohn.z, 68, 68); solid(G.littlejohn.x, G.littlejohn.z, 60, 60);

place(B.fortHill(mats), G.forthill.x, G.forthill.z, 2.6);        // portico toward the core
P.reserve(G.forthill.x, G.forthill.z, 30, 26); solid(G.forthill.x, G.forthill.z, 21, 14);

place(B.amphitheater(mats), G.amphitheater.x, G.amphitheater.z, Math.PI * 0.75);
P.reserve(G.amphitheater.x, G.amphitheater.z, 48, 48);

const carillonG = place(B.carillon(mats), G.carillon.x, G.carillon.z);
P.reserve(G.carillon.x, G.carillon.z, 10, 10); solid(G.carillon.x, G.carillon.z, 5, 5);

/* --- fill: real halls at their real sites (see geodata.js) -------------- */
FILL_SITES.forEach(([x, z, w, d, f, o, rot]) => {
  const g = B.genericHall(mats, w, d, f, o);
  place(g, x, z, rot);
  P.reserve(x, z, w / 2 + 6, d / 2 + 6);
  solid(x, z, w / 2 + 1, d / 2 + 1);
});

/* --- downtown: College Avenue & the gameday bars ------------------------ */
place(B.tigerTownTavern(mats), 26, -357, -Math.PI / 2, 'tigertown');   // facing College Ave
P.reserve(26, -357, 16, 16); solid(26, -357, 10, 12);

place(B.essoClub(mats), G.esso.x, G.esso.z, 0.15, 'esso');
P.reserve(G.esso.x, G.esso.z, 20, 16); solid(G.esso.x, G.esso.z, 11, 8);

[ // storefront rows flanking College Ave; the street bends NE past z=-400
  [25, -315, 4, -Math.PI / 2],
  [-22, -352, 4, Math.PI / 2],
  [-6, -432, 4, Math.PI / 2 - 0.4],
  [58, -468, 3, -Math.PI / 2 - 0.4],
].forEach(([x, z, shops, rot]) => {
  place(B.storefrontRow(mats, shops), x, z, rot);
  P.reserve(x, z, 26, 26); solid(x, z, 8, 24);
});

/* --- Memorial Stadium & The Hill ---------------------------------------- */
const STADIUM = new THREE.Vector3(GEO.stadium.x, 0, GEO.stadium.z);
const stadium = place(memorialStadium(mats), STADIUM.x, STADIUM.z);
P.reserve(STADIUM.x, STADIUM.z, 175, 145);

const hill = place(theHill(mats), STADIUM.x + 109, STADIUM.z, Math.PI / 2);
solid(STADIUM.x, STADIUM.z, 134, 110);          // the stadium's outer wall
P.reserve(STADIUM.x + 109, STADIUM.z, 40, 60);

const runners = makeHillRunners();
hill.add(runners.group);
hill.updateMatrixWorld(true);
const muzzleWorld = hill.localToWorld(hill.userData.muzzle.clone());
const smoke = makeSmoke(scene);
const hillFanU = hill.userData.fanUniforms;

/* --- landscape & life --------------------------------------------------- */
P.reserve(G.bowman.x, G.bowman.z, 124, 90);      // keep Bowman Field open
P.reserve(G.pond.x, G.pond.z, 46, 74);           // reflection pond and its terrace
P.reserve(0, -32, 54, 18);                       // plaza in front of Tillman

// keep the tree scatter off the real streets
function reserveRoad(pts) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 24));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      P.reserve(ax + (bx - ax) * t, az + (bz - az) * t, 14, 14);
    }
  }
}
ROADS.forEach(r => reserveRoad(r.pts));
reserveRoad(TRAFFIC_LOOP);

const walkRoutes = WALKS.map(w => w.map(([x, z]) => V2(x, z)));
P.scatterTrees(scene, 1000);
const lamps = P.lampPosts(scene, walkRoutes);
P.benches(scene, [
  [-20, -48, Math.PI], [20, -48, Math.PI], [-30, -14, 0], [30, -14, 0],
  [76, 250, 0], [136, 250, 0], [76, 340, 0.3], [136, 340, -0.3],
  [40, -20, 0.4], [150, -60, -0.4],
  [204, 70, Math.PI], [147, 52, 0], [90, 120, 1.2], [-100, 200, 2.2],
]);
P.hedges(scene, [
  [-19, -16, 18, 0], [19, -16, 18, 0],                      // Tillman's front walks
  [109, 352, 60, 0],                                        // library forecourt
  [106, 232, 40, 0],                                        // head of the pond terrace
  [221, 72, 34, -0.6],                                      // Sikes
  [451, 447, 26, 0],                                        // Hendrix rotunda
  [-133, 258, 30, 0.4],                                     // Fort Hill lawn
  [147, 56, 16, 0],                                         // carillon garden
]);
const flagMat = P.flagpole(scene, -34, -42, 30);
const crowdWalkers = P.students(scene, walkRoutes, 140);

const roadLoop = TRAFFIC_LOOP.map(([x, z]) => V2(x, z));
const cars = P.traffic(scene, roadLoop, 18);
const shuttle = P.traffic(scene, COLLEGE_SPUR.map(([x, z]) => V2(x, z)), 4);
const balloons = P.balloonRelease(scene, new THREE.Vector3(STADIUM.x + 132, 26, STADIUM.z), 900);

/* Landmarks that are ground features rather than buildings. */
function proxy(key, x, z, w, h, d, y = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ visible: false }));
  m.position.set(x, y + h / 2, z);
  m.userData.landmark = key;
  scene.add(m); pickables.push(m);
  return m;
}
proxy('bowman', G.bowman.x, G.bowman.z, 240, 2, 165);
proxy('pond', G.pond.x, G.pond.z, 60, 3, 120);
proxy('paw', 0, -32, 24, 2, 24);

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

/* ------------------------------------------ Run Down The Hill (cinematic) */
/* A ~22 second scripted sequence: flyover of the valley, close-up on the
   rock, cannon fire, and the camera dropping in beside the squad as it pours
   down the bank. Camera runs on Catmull-Rom splines through timed keys. */

/* Keys are offsets from the stadium's center, so the sequence rides along
   wherever the stadium is sited. */
const cineKeys = rows => rows.map(([t, dx, y, dz]) =>
  ({ t, v: new THREE.Vector3(STADIUM.x + dx, y, STADIUM.z + dz) }));
const CINE_DUR = 22;
const CINE_POS = cineKeys([
  [0,    350, 185,  335],
  [3,    110, 125,  205],
  [6,   -155,  90, -125],
  [9,     85,  42, -135],
  [11,   153,  29,  -17],
  [13.2, 147,  28,   14],
  [14.6, 153,  31,  -12],   // the cannon has fired; hold on the gate
  [16,   128,  22,  -14],   // drop in beside the pack
  [17.5, 103,  12,  -12],
  [18.8,  74,   4,  -12],   // field level, squad charging past
  [20.3, 105,  55,   90],   // rise away east of the south light mast
  [22,    10, 100,  210],
]);
const CINE_LOOK = cineKeys([
  [0,     80, 30,   0],
  [3,      0, 15,   0],
  [6,      0, 18,   0],
  [9,    132, 24,  -3],
  [11,   135, 26,   0],
  [13.2, 135, 26,   0],
  [14.6, 133, 23,   0],     // stay on the squad at the rock…
  [16,   116, 13,   0],     // …and ride down just ahead of the leaders
  [17.5,  93,  6,   0],
  [18.8,  88,  8,   0],     // look back up at the pack, hill behind
  [20.3,  55,  8,   0],
  [22,     0, 12,   0],
]);

function fireCannon() {
  smoke.fire(muzzleWorld);
  runners.start();
  balloons.fire();
  waveUntil = 13;
}
const CINE_EVENTS = [
  { t: 0.3,  banner: true, fx: () => say('DEATH VALLEY', 2600) },
  { t: 6.3,  banner: true, fx: () => say('THE MOST EXCITING 25 SECONDS', 3000) },
  { t: 11.4, banner: true, fx: () => say('RUB THE ROCK', 2400) },
  { t: 14.2, fx: fireCannon },
  { t: 18.9, banner: true, fx: () => say('GO TIGERS!', 3000) },
];

/* Catmull-Rom through the keyframes, non-uniform times. */
const crAxis = (p0, p1, p2, p3, u, u2, u3) =>
  0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
function crSample(keys, t, out) {
  let k = 0;
  while (k < keys.length - 2 && keys[k + 1].t < t) k++;
  const a = keys[k], b = keys[k + 1];
  const u = THREE.MathUtils.clamp((t - a.t) / (b.t - a.t), 0, 1);
  const u2 = u * u, u3 = u2 * u;
  const p0 = keys[Math.max(k - 1, 0)].v, p1 = a.v, p2 = b.v,
        p3 = keys[Math.min(k + 2, keys.length - 1)].v;
  out.set(
    crAxis(p0.x, p1.x, p2.x, p3.x, u, u2, u3),
    crAxis(p0.y, p1.y, p2.y, p3.y, u, u2, u3),
    crAxis(p0.z, p1.z, p2.z, p3.z, u, u2, u3)
  );
  return out;
}

let cine = null;
let cineEndedAt = 0;
const cinePos = new THREE.Vector3(), cineLook = new THREE.Vector3();

function runTheHill() {
  if (cine) return;
  setMode('orbit');
  flight = null;
  card.classList.remove('show');
  runners.gather();
  document.body.classList.add('cine');
  orbit.enabled = false;
  cine = { t: 0, fired: new Set() };
}

function stepCine(dt) {
  cine.t += dt;
  const u = Math.min(cine.t, CINE_DUR);
  for (const e of CINE_EVENTS) {
    if (u >= e.t && !cine.fired.has(e)) { cine.fired.add(e); e.fx(); }
  }
  crSample(CINE_POS, u, cinePos);
  crSample(CINE_LOOK, u, cineLook);

  // FOV kick and shake through the sprint
  const kick = THREE.MathUtils.smoothstep(u, 14.8, 16)
             * (1 - THREE.MathUtils.smoothstep(u, 18.4, 19.8));
  camera.fov = 52 + 15 * kick;
  camera.updateProjectionMatrix();
  if (kick > 0.05) {
    const a = 0.28 * kick;
    cinePos.x += (Math.random() - .5) * a;
    cinePos.y += (Math.random() - .5) * a * 0.6;
    cinePos.z += (Math.random() - .5) * a;
  }

  camera.position.copy(cinePos);
  camera.lookAt(cineLook);
  orbit.target.copy(cineLook);
  if (cine.t >= CINE_DUR) endCine();
}

function endCine(skipped = false) {
  if (!cine) return;
  if (skipped) {
    for (const e of CINE_EVENTS) {
      if (!cine.fired.has(e) && !e.banner) e.fx();
    }
    crSample(CINE_POS, CINE_DUR, camera.position);
    crSample(CINE_LOOK, CINE_DUR, orbit.target);
    banner.classList.remove('show');
    bannerTimer = 0;
  }
  camera.fov = 52;
  camera.updateProjectionMatrix();
  document.body.classList.remove('cine');
  orbit.enabled = true;
  cine = null;
  cineEndedAt = simTime;
  showCard('hill');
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
  if (cine) { if (cine.t > 1.2) endCine(true); downAt = null; return; }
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

/* -------------------------------------------------------- satellite ground */
const satellite = makeSatellite(scene);
const credit = $('credit');
if (credit) credit.textContent = IMAGERY_CREDIT + ' · Map data © OpenStreetMap';

function setSatellite(v) {
  satellite.setVisible(v);
  // the photo already contains the real pavement; swap the stylized version out
  grounds.traverse(o => { if (o.userData.stylized) o.visible = !v; });
  $('btn-sat').classList.toggle('on', v);
  if (credit) credit.style.display = v ? 'block' : 'none';
}
$('btn-sat').onclick = () => setSatellite(!satellite.group.visible);
setSatellite(true);                       // realistic by default

/* ----------------------------------------------------------------- loop */
const clock = new THREE.Clock();
let started = false;
let simTime = 0;

/* One step of the simulation, separate from rendering so the cinematic can
   be scrubbed deterministically from the console. */
function advance(dt) {
  simTime += dt;
  const t = simTime;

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

  if (cine) stepCine(dt);

  if (mode === 'walk') walkStep(dt);
  else if (!cine) orbit.update();

  // living details
  sky.update(t);
  water.material.uniforms.uTime.value = t;
  flagMat.uniforms.uTime.value = t;
  crowdWalkers.update(dt, t);
  cars.update(dt);
  shuttle.update(dt);
  balloons.update(dt, t);
  smoke.update(dt);
  runners.update(dt, t);
  // the squad clears the field a while after the show ends
  if (!cine && runners.active && cineEndedAt && t - cineEndedAt > 14) runners.hide();

  crowdUniforms.uTime.value = t;
  hillFanU.uTime.value = t;
  const wantWave = waveUntil > 0 ? 1 : 0;
  waveUntil = Math.max(0, waveUntil - dt);
  crowdUniforms.uWave.value += (wantWave - crowdUniforms.uWave.value) * Math.min(1, dt * 3);
  hillFanU.uWave.value = crowdUniforms.uWave.value;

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
}

function tick() {
  requestAnimationFrame(tick);
  advance(Math.min(clock.getDelta(), 0.05));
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
  if (e.code === 'Escape' && cine) endCine(true);
  if (e.code === 'KeyH') runTheHill();
  if (e.code === 'KeyB') balloons.fire();
});

// Handy for debugging from the console.
window.clemson = {
  scene, camera, renderer, orbit, flyTo, showCard, runTheHill, balloons, sky, applyTime,
  satellite, setSatellite, advance, LANDMARKS,
  stop() { flight = null; if (cine) endCine(true); },
  collide, solids,
  /** Scrub the cinematic to time u (seconds) and render — debug/screenshot aid. */
  cineSeek(u) {
    if (!cine) runTheHill();
    let guard = 0;
    while (cine && cine.t < u && guard++ < 5000) advance(1 / 30);
    renderer.render(scene, camera);
    return cine ? cine.t : 'ended';
  },
};
