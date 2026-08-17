// Campus architecture. Everything is built from primitives at load time.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tex, PALETTE, textTexture } from './assets.js';

export const CLOCKS = [];          // clock hand groups, ticked from the main loop

/* ------------------------------------------------------------- primitives */

/** Masonry tile edge, in world units. Textures are tiled to real size rather
    than stretched across whatever face they land on. */
export const TILE = 3.0;

/** Rewrite a box's UVs so each face tiles at a consistent world scale. */
export function scaleBoxUV(geo, w, h, d, tile = TILE) {
  const uv = geo.attributes.uv;
  const spans = [                       // BoxGeometry face order: +X -X +Y -Y +Z -Z
    [d, h], [d, h], [w, d], [w, d], [w, h], [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = spans[f];
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * (su / tile), uv.getY(k) * (sv / tile));
    }
  }
  uv.needsUpdate = true;
  return geo;
}

export function box(w, h, d, mat, x = 0, y = 0, z = 0, tile = TILE) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (tile) scaleBoxUV(geo, w, h, d, tile);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Four-sided hipped roof: a ridge of length w-2*inset over a w x d footprint. */
export function hipRoof(w, d, h, inset, mat) {
  const hw = w / 2, hd = d / 2, rx = hw - inset;
  const v = [
    -hw, 0, -hd,   hw, 0, -hd,   hw, 0, hd,   -hw, 0, hd,   // 0..3 eaves
    -rx, h, 0,     rx, h, 0,                                  // 4,5 ridge
  ];
  const f = [0, 5, 1, 0, 4, 5, 2, 4, 3, 2, 5, 4, 1, 5, 2, 3, 4, 0];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(f);
  g.computeVertexNormals();
  const uv = [];
  for (let i = 0; i < v.length / 3; i++) {
    uv.push((v[i * 3] + hw) / TILE, (v[i * 3 + 2] + hd) / TILE);
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Gabled (two-slope) roof running along X. */
export function gableRoof(w, d, h, mat) {
  return hipRoof(w, d, h, 0, mat);
}

export function pyramid(w, h, mat, seg = 4) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(w * 0.72, h, seg), mat);
  m.rotation.y = Math.PI / 4;
  m.position.y = h / 2;
  m.castShadow = true;
  return m;
}

/** Window curtain: a thin lit plane hovering just off a wall face. */
export function windowWall(w, h, cols, rows, materials) {
  const mat = materials.window.clone();
  mat.map = materials.window.map.clone();
  mat.emissiveMap = materials.window.emissiveMap.clone();
  mat.map.needsUpdate = mat.emissiveMap.needsUpdate = true;
  // the source texture already holds a 4x4 block of sashes
  mat.map.repeat.set(cols / 4, rows / 4);
  mat.emissiveMap.repeat.set(cols / 4, rows / 4);
  mat.userData.lit = true;                 // main loop drives emissiveIntensity
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.castShadow = false;
  return m;
}

/** Wrap a rectangular block in window planes on all four faces. */
function glazeBlock(group, w, h, d, y, cols, rows, materials, inset = 0.25) {
  const specs = [
    [w, 0, d / 2 + inset, 0], [w, 0, -d / 2 - inset, Math.PI],
    [d, w / 2 + inset, 0, Math.PI / 2], [d, -w / 2 - inset, 0, -Math.PI / 2],
  ];
  specs.forEach(([len, x, z, ry], i) => {
    const wall = windowWall(len * 0.86, h, Math.max(2, Math.round(cols * (len / w))), rows, materials);
    wall.position.set(x, y, z);
    wall.rotation.y = ry;
    group.add(wall);
  });
}

export function columns(n, spacing, radius, height, mat, z = 0, y = 0) {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(radius, radius * 1.08, height, 14);
  for (let i = 0; i < n; i++) {
    const c = new THREE.Mesh(geo, mat);
    c.position.set((i - (n - 1) / 2) * spacing, y + height / 2, z);
    c.castShadow = true;
    g.add(c);
  }
  return g;
}

function label(text, w, h, color = '#F2EDE1') {
  const t = new THREE.CanvasTexture(textTexture(text, { w: 1024, h: 256, color }));
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: t, transparent: true })
  );
}

/* ------------------------------------------------------------- clock face */
function clockFaceTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#F4EFE2'; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.fill();
  g.strokeStyle = '#2b2b2f'; g.lineWidth = 14; g.beginPath(); g.arc(256, 256, 242, 0, 7); g.stroke();
  g.strokeStyle = '#2b2b2f';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const big = i % 3 === 0;
    g.lineWidth = big ? 16 : 8;
    g.beginPath();
    g.moveTo(256 + Math.sin(a) * 214, 256 - Math.cos(a) * 214);
    g.lineTo(256 + Math.sin(a) * (big ? 172 : 190), 256 - Math.cos(a) * (big ? 172 : 190));
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function clockFace(size, mats) {
  const g = new THREE.Group();
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(size / 2, 40),
    new THREE.MeshStandardMaterial({ map: clockFaceTexture(), roughness: .6 })
  );
  g.add(face);
  const handMat = new THREE.MeshStandardMaterial({ color: 0x1e1e22, roughness: .5 });
  const mk = (len, wdt) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(wdt, len, 0.12), handMat);
    h.geometry.translate(0, len / 2 - len * 0.12, 0);
    h.position.z = 0.16;
    return h;
  };
  const hour = mk(size * 0.28, size * 0.05);
  const min = mk(size * 0.4, size * 0.035);
  hour.userData.dynamic = min.userData.dynamic = true;
  g.add(hour, min);
  CLOCKS.push({ hour, min });
  return g;
}

/* ------------------------------------------------------------ TILLMAN HALL */
export function tillmanHall(mats) {
  const G = new THREE.Group();
  G.userData.landmark = 'tillman';

  const W = 96, D = 24, H = 18;
  G.add(box(W, H, D, mats.brick));
  glazeBlock(G, W, 12, D, 9, 14, 3, mats);

  // stone water table + cornice
  G.add(box(W + 2, 1.6, D + 2, mats.stone, 0, 0, 0));
  G.add(box(W + 1.6, 1.2, D + 1.6, mats.trim, 0, H - 1.2, 0));

  const roof = hipRoof(W + 3, D + 3, 11, 11, mats.roof);
  roof.position.y = H;
  G.add(roof);

  // end pavilions
  [-1, 1].forEach(s => {
    const px = s * (W / 2 - 9);
    G.add(box(20, H + 2, D + 6, mats.brick, px, 0, 0));
    glazeBlock(G, 20, 12, D + 6, 9, 3, 3, mats);
    const r = hipRoof(23, D + 9, 9, 6, mats.roof);
    r.position.set(px, H + 2, 0);
    G.add(r);
  });

  /* ---- the tower ---- */
  const T = new THREE.Group();
  T.position.set(0, 0, D / 2 - 2);
  const shaftW = 16, shaftH = 46;
  T.add(box(shaftW, shaftH, shaftW, mats.brickTwr));
  T.add(box(shaftW + 1.5, 1.4, shaftW + 1.5, mats.stone, 0, 0, 0));
  // belt courses
  [16, 30].forEach(y => T.add(box(shaftW + 1, 1, shaftW + 1, mats.trim, 0, y, 0)));

  // arched entrance
  const arch = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 3.6, 1.6, 20, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x25201c, roughness: .9 })
  );
  arch.rotation.set(Math.PI / 2, 0, 0);
  arch.position.set(0, 7.2, shaftW / 2 + 0.1);
  T.add(arch);
  T.add(box(7.2, 7.2, 1, new THREE.MeshStandardMaterial({ color: 0x241f1b, roughness: .9 }),
    0, 0, shaftW / 2 + 0.1));
  // door surround
  T.add(box(9.5, 0.9, 1.4, mats.trim, 0, 11.2, shaftW / 2 + 0.2));

  // clock stage
  const clockY = shaftH + 1;
  T.add(box(shaftW + 2, 12, shaftW + 2, mats.brickTwr, 0, clockY, 0));
  T.add(box(shaftW + 3, 1.2, shaftW + 3, mats.trim, 0, clockY, 0));
  T.add(box(shaftW + 3.4, 1.6, shaftW + 3.4, mats.trim, 0, clockY + 10.6, 0));
  const faceOffsets = [
    [0, 0, (shaftW + 2) / 2 + 0.35, 0],
    [0, 0, -((shaftW + 2) / 2 + 0.35), Math.PI],
    [(shaftW + 2) / 2 + 0.35, 0, 0, Math.PI / 2],
    [-((shaftW + 2) / 2 + 0.35), 0, 0, -Math.PI / 2],
  ];
  faceOffsets.forEach(([x, , z, ry]) => {
    const cf = clockFace(11, mats);
    cf.position.set(x, clockY + 5.6, z);
    cf.rotation.y = ry;
    T.add(cf);
  });

  // open belfry
  const belfryY = clockY + 12;
  T.add(box(shaftW + 1, 8, shaftW + 1, mats.trim, 0, belfryY, 0));
  const louver = new THREE.MeshStandardMaterial({ color: 0x2c2a2c, roughness: .9 });
  [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]].forEach(([sx, , sz]) => {
    const o = box(sz ? 8 : 1.2, 5.6, sx ? 8 : 1.2, louver,
      sx * (shaftW / 2 + 0.3), belfryY + 1.2, sz * (shaftW / 2 + 0.3));
    T.add(o);
  });
  T.add(box(shaftW + 3, 1.4, shaftW + 3, mats.trim, 0, belfryY + 8, 0));

  // spire + pinnacles
  const spireY = belfryY + 9.4;
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(12.6, 26, 4),
    new THREE.MeshStandardMaterial({ color: 0x3b4550, roughness: .7, metalness: .25 })
  );
  spire.rotation.y = Math.PI / 4;
  spire.position.y = spireY + 13;
  spire.castShadow = true;
  T.add(spire);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const p = new THREE.Mesh(new THREE.ConeGeometry(1.5, 7, 4), mats.trim);
    p.position.set(sx * (shaftW / 2 + 0.6), spireY + 3.5, sz * (shaftW / 2 + 0.6));
    p.rotation.y = Math.PI / 4;
    p.castShadow = true;
    T.add(p);
  });
  // finial + weather vane
  const rod = box(0.5, 6, 0.5, mats.metal, 0, spireY + 26, 0);
  T.add(rod);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1.1, 14, 10), mats.metal);
  ball.position.y = spireY + 26.4;
  T.add(ball);

  G.add(T);

  return G;
}

/* -------------------------------------------------------------- SIKES HALL */
export function sikesHall(mats) {
  const G = new THREE.Group();
  G.userData.landmark = 'sikes';
  const W = 52, D = 22, H = 16;
  G.add(box(W, H, D, mats.brick));
  glazeBlock(G, W, 11, D, 8.5, 8, 3, mats);
  G.add(box(W + 1.4, 1.2, D + 1.4, mats.trim, 0, H - 1.2, 0));
  const roof = hipRoof(W + 2, D + 2, 9, 10, mats.roof);
  roof.position.y = H; G.add(roof);

  // portico
  G.add(columns(4, 5.5, 0.85, 13, mats.trim, D / 2 + 3.4));
  G.add(box(24, 1.6, 8, mats.trim, 0, 13, D / 2 + 2));
  const ped = gableRoof(24, 8, 3.5, mats.trim);
  ped.position.set(0, 14.6, D / 2 + 2); G.add(ped);
  G.add(box(26, 0.8, 9, mats.stone, 0, -0.8, D / 2 + 2));

  // cupola
  const cup = new THREE.Group();
  cup.position.y = H + 6;
  cup.add(box(9, 6, 9, mats.trim));
  cup.add(columns(3, 3.6, 0.4, 5, mats.trim, 4.6, 6));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5, 20, 12, 0, 7, 0, Math.PI / 2), mats.trim);
  dome.position.y = 6; dome.castShadow = true;
  cup.add(dome);
  const fin = box(0.4, 5, 0.4, mats.metal, 0, 10.6, 0);
  cup.add(fin);
  G.add(cup);
  return G;
}

/* ----------------------------------------------------------- COOPER LIBRARY */
export function cooperLibrary(mats) {
  const G = new THREE.Group();
  G.userData.landmark = 'cooper';
  const W = 74, D = 54, H = 40;
  G.add(box(W, H, D, mats.concrete));
  // vertical precast fins, very 1960s
  const finMat = new THREE.MeshStandardMaterial({ color: 0xa9a294, roughness: .95 });
  for (let i = 0; i < 22; i++) {
    const x = -W / 2 + 2.5 + i * ((W - 5) / 21);
    [1, -1].forEach(s => G.add(box(1.6, H - 10, 1.6, finMat, x, 6, s * (D / 2 + 0.6))));
  }
  for (let i = 0; i < 15; i++) {
    const z = -D / 2 + 2.5 + i * ((D - 5) / 14);
    [1, -1].forEach(s => G.add(box(1.6, H - 10, 1.6, finMat, s * (W / 2 + 0.6), 6, z)));
  }
  glazeBlock(G, W, H - 12, D, 12.5, 16, 6, mats, 0.15);
  G.add(box(W + 5, 2.2, D + 5, mats.concrete, 0, H, 0));
  G.add(box(W + 3, 6, D + 3, mats.stone, 0, 0, 0));
  const sign = label('COOPER LIBRARY', 30, 7.5, '#3a3a3a');
  sign.position.set(0, H + 4.5, D / 2 + 3);
  G.add(sign);
  return G;
}

/* --------------------------------------------------------------- FORT HILL */
export function fortHill(mats) {
  const G = new THREE.Group();
  G.userData.landmark = 'forthill';
  const white = new THREE.MeshStandardMaterial({ color: 0xF3EFE4, roughness: .8 });
  const W = 40, D = 26, H = 15;
  G.add(box(W, H, D, white));
  G.add(box(W + 1, 1, D + 1, white, 0, H, 0));
  const roof = hipRoof(W + 4, D + 4, 10, 9, mats.roof);
  roof.position.y = H + 1; G.add(roof);

  // two-storey portico with six columns
  G.add(columns(6, 6.2, 0.95, H + 1, white, D / 2 + 4.5));
  G.add(box(W - 3, 1.4, 10, white, 0, H + 1, D / 2 + 3.5));
  const ped = gableRoof(W - 3, 10, 4, white);
  ped.position.set(0, H + 2.4, D / 2 + 3.5); G.add(ped);
  G.add(box(W, 1.2, 11, mats.stone, 0, -1.2, D / 2 + 3.5));

  // green shutters + door
  const shut = new THREE.MeshStandardMaterial({ color: 0x24402c, roughness: .85 });
  for (let f = 0; f < 2; f++) {
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 6.4;
      [-1, 1].forEach(s => G.add(box(1.5, 4.4, .4, shut, x + s * 1.9, 3.2 + f * 6.6, D / 2 + 0.3)));
      G.add(box(2.4, 4.4, .3, mats.glass, x, 3.2 + f * 6.6, D / 2 + 0.35));
    }
  }
  // chimneys
  [-1, 1].forEach(s => G.add(box(3.4, 8, 3.4, mats.brick, s * (W / 2 - 4), H + 1, 0)));
  return G;
}

/* ------------------------------------------------------- HENDRIX / MODERN */
export function studentCenter(mats) {
  const G = new THREE.Group();
  G.userData.landmark = 'hendrix';
  G.add(box(64, 20, 40, mats.brickPale));
  glazeBlock(G, 64, 13, 40, 10, 12, 3, mats);
  G.add(box(66, 1.4, 42, mats.trim, 0, 20, 0));
  // glass atrium drum
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 26, 28, 1, true), mats.glass);
  drum.position.set(0, 13, 24); drum.castShadow = true;
  G.add(drum);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(14.4, 7, 28), mats.roof);
  cap.position.set(0, 29.5, 24); cap.castShadow = true;
  G.add(cap);
  const mull = new THREE.MeshStandardMaterial({ color: 0xdedad0, roughness: .6 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    G.add(box(.5, 26, .5, mull, Math.cos(a) * 13, 0, 24 + Math.sin(a) * 13));
  }
  return G;
}

export function innovationCenter(mats) {
  const G = new THREE.Group();
  G.userData.landmark = 'watt';
  const W = 54, D = 34, H = 30;
  G.add(box(W, H, D, mats.glass));
  glazeBlock(G, W, H - 4, D, H / 2, 12, 6, mats, 0.3);
  const band = new THREE.MeshStandardMaterial({ color: PALETTE.orange, roughness: .5 });
  for (let i = 1; i < 5; i++) G.add(box(W + 1, 1.1, D + 1, band, 0, i * 6, 0));
  G.add(box(W + 2, 1.8, D + 2, mats.concrete, 0, H, 0));
  G.add(box(W + 4, 1.2, D + 4, mats.concrete, 0, -1.2, 0));
  return G;
}

/* --------------------------------------------------------- LITTLEJOHN ARENA */
export function littlejohn(mats) {
  const G = new THREE.Group();
  G.userData.landmark = 'littlejohn';
  const bodyMat = mats.brickPale.clone();
  bodyMat.map = mats.brickPale.map.clone();
  bodyMat.map.repeat.set(124, 8);
  bodyMat.map.needsUpdate = true;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(58, 62, 24, 40, 1), bodyMat);
  body.position.y = 12; body.castShadow = body.receiveShadow = true;
  G.add(body);
  glazeBlock(G, 110, 10, 110, 12, 22, 2, mats, -8);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(24, 58, 12, 40, 1), mats.metal);
  roof.position.y = 30; roof.castShadow = true;
  G.add(roof);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 3, 40), mats.orange);
  cap.position.y = 37.5;
  G.add(cap);
  const paw = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshStandardMaterial({ map: tex.paw, transparent: true, roughness: .7 })
  );
  paw.rotation.x = -Math.PI / 2;
  paw.position.y = 39.2;
  G.add(paw);
  return G;
}

/* ------------------------------------------------------------ AMPHITHEATRE */
export function amphitheater(mats) {
  const G = new THREE.Group();
  G.userData.landmark = 'amphitheater';
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stone, roughness: .92 });
  for (let i = 0; i < 8; i++) {
    const r = 16 + i * 5;
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(r + 2.4, r + 2.4, 1.5, 44, 1, false, Math.PI * 0.12, Math.PI * 0.76),
      stoneMat
    );
    ring.position.y = i * 1.5 + 0.75;
    ring.receiveShadow = ring.castShadow = true;
    G.add(ring);
  }
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 0.8, 40), stoneMat);
  stage.position.y = 0.4; stage.receiveShadow = true;
  G.add(stage);
  return G;
}

/* ------------------------------------------------------------ CARILLON BELL */
export function carillon(mats) {
  const G = new THREE.Group();
  G.userData.landmark = 'carillon';
  const stoneMat = mats.stone;
  G.add(box(9, 1.2, 9, stoneMat));
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const p = box(1.6, 16, 1.6, stoneMat, sx * 3.2, 1.2, sz * 3.2);
    G.add(p);
  });
  G.add(box(11, 1.6, 11, stoneMat, 0, 17.2, 0));
  const cap = pyramid(11, 5, mats.roof); cap.position.y = 18.8; G.add(cap);
  const bell = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 3.4, 4.4, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x8a6a32, metalness: .8, roughness: .38, side: THREE.DoubleSide })
  );
  bell.position.y = 12.5; bell.castShadow = true;
  bell.userData.dynamic = true;
  G.add(bell);
  G.userData.bell = bell;
  return G;
}

/* Tint a shared brick material without rebuilding its texture. */
const tintCache = new Map();
function tinted(mat, hex) {
  const key = mat.uuid + hex;
  if (!tintCache.has(key)) {
    const m = mat.clone();
    m.color = new THREE.Color(hex);
    tintCache.set(key, m);
  }
  return tintCache.get(key);
}

const BRICK_TINTS = [0xffffff, 0xe8d9cf, 0xffeadf, 0xd9c8bd, 0xf6e2d2];

/* --------------------------------------------- generic residence / academic */
export function genericHall(mats, w, d, floors, opts = {}) {
  const G = new THREE.Group();
  const H = floors * 4.2 + 2;
  const base = opts.pale ? mats.brickPale : mats.brick;
  const bodyMat = tinted(base, opts.tint ?? BRICK_TINTS[(Math.random() * BRICK_TINTS.length) | 0]);

  G.add(box(w, H, d, bodyMat));
  glazeBlock(G, w, H - 5, d, H / 2 + 0.5, Math.round(w / 5), floors, mats);
  G.add(box(w + 1.2, 1, d + 1.2, mats.trim, 0, H - 1, 0));   // cornice
  G.add(box(w + 1.6, 1.2, d + 1.6, mats.stone, 0, 0, 0));    // water table

  const roofMat = opts.redRoof ? mats.roofRed : mats.roof;
  if (opts.flat) {
    G.add(box(w + 2, 1.4, d + 2, mats.concrete, 0, H, 0));
    // rooftop plant, so flat roofs aren't dead planes from above
    G.add(box(w * 0.22, 3, d * 0.3, mats.concrete, -w * 0.2, H + 1.4, 0));
    G.add(box(w * 0.12, 2, d * 0.2, mats.metal, w * 0.24, H + 1.4, d * 0.1));
  } else {
    const r = hipRoof(w + 2.5, d + 2.5, opts.gable ? 7.5 : 6, opts.gable ? 0 : Math.min(w, d) / 2.4, roofMat);
    r.position.y = H; G.add(r);
    // dormers along the front slope
    const dorms = Math.max(2, Math.round(w / 16));
    for (let i = 0; i < dorms; i++) {
      const x = (i - (dorms - 1) / 2) * (w / dorms);
      const dz = d / 2 - 1.4;
      G.add(box(3.4, 2.6, 3.2, mats.trim, x, H + 0.6, dz));
      const cap = hipRoof(4.2, 4, 1.6, 0, roofMat);
      cap.position.set(x, H + 3.2, dz); G.add(cap);
      G.add(box(1.7, 1.5, 0.3, mats.glass, x, H + 1.2, dz + 1.7));
    }
    // chimneys
    [-1, 1].forEach(sx => G.add(box(2.4, 5.5, 2.4, bodyMat, sx * (w / 2 - 5), H, 0)));
  }

  // projecting entrance bay with its own pediment
  const bayW = Math.min(16, w * 0.32);
  const bayZ = d / 2 + 1.6;
  G.add(box(bayW, H - 2, 3.6, bodyMat, 0, 0, bayZ));
  G.add(box(bayW + 1, 0.9, 4.4, mats.trim, 0, H - 2.9, bayZ));
  const ped = gableRoof(bayW + 1, 4.4, 2.2, mats.trim);
  ped.position.set(0, H - 2, bayZ); G.add(ped);
  G.add(box(bayW * 0.45, 4.2, 0.4, new THREE.MeshStandardMaterial({ color: 0x2b2119, roughness: .85 }),
    0, 0, bayZ + 1.9));
  G.add(box(bayW * 0.72, 0.5, 2.6, mats.trim, 0, 5.2, bayZ + 1.2));   // entrance canopy
  G.add(box(bayW + 3, 0.5, 5, mats.stone, 0, -0.5, bayZ + 1.4));      // stoop
  return G;
}


/* ------------------------------------------------- downtown & gameday bars */

/** Sign that glows after dark: canvas text on a board, emissive-driven. */
function litSign(text, w, h, { color = '#F66733', bg = '#141216' } = {}) {
  const t = new THREE.CanvasTexture(textTexture(text, { w: 1024, h: 256, color, bg }));
  t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0, roughness: .55,
  });
  mat.userData.lit = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.castShadow = false;
  return m;
}

/* Tiger Town Tavern — the College Avenue institution. Two floors of brick,
   black sign band, orange awning. Built facing +z; rotate into the street. */
export function tigerTownTavern(mats) {
  const G = new THREE.Group();
  G.userData.landmark = 'tigertown';
  const W = 20, D = 16, H = 10;

  G.add(box(W, H, D, mats.brick));
  G.add(box(W + 0.8, 1.2, D + 0.8, mats.trim, 0, H, 0));            // parapet cap
  G.add(box(W, 1.8, 0.6, mats.brick, 0, H + 0.6, D / 2 - 0.3));     // front parapet step

  // upstairs windows (the pool-hall floor)
  const up = windowWall(W * 0.8, 3.2, 5, 1, mats);
  up.position.set(0, 7, D / 2 + 0.12);
  G.add(up);

  // storefront: dark glass, orange door
  const store = new THREE.MeshStandardMaterial({ color: 0x14181d, roughness: .25, metalness: .5 });
  G.add(box(W - 3, 3.4, 0.35, store, 0, 0.4, D / 2 + 0.1));
  G.add(box(2.2, 3.6, 0.45, new THREE.MeshStandardMaterial({ color: PALETTE.orange, roughness: .6 }),
    -W / 2 + 3.4, 0, D / 2 + 0.18));

  // sign band
  const sign = litSign('TIGER TOWN TAVERN', 15, 2.4);
  sign.position.set(0, 5.4, D / 2 + 0.22);
  G.add(sign);

  // canvas awning over the sidewalk
  const awn = new THREE.Mesh(
    new THREE.BoxGeometry(W - 2.4, 0.18, 2.6),
    new THREE.MeshStandardMaterial({ color: PALETTE.orange, roughness: .85 })
  );
  awn.position.set(0, 4.1, D / 2 + 1.4);
  awn.rotation.x = 0.25;
  awn.castShadow = true;
  G.add(awn);

  // rooftop clutter
  G.add(box(3, 1.6, 2.4, mats.metal, W / 4, H + 0.2, -2));
  return G;
}

/* The Esso Club — the 1930s filling station turned gameday bar across from
   Death Valley. White clapboard, red trim, round ESSO sign on a pole. */
export function essoClub(mats) {
  const G = new THREE.Group();
  G.userData.landmark = 'esso';
  const white = new THREE.MeshStandardMaterial({ color: 0xF4F1E8, roughness: .85 });
  const red = new THREE.MeshStandardMaterial({ color: 0xC7382E, roughness: .7 });
  const W = 18, D = 12, H = 4.6;

  G.add(box(W, H, D, white));
  G.add(box(W + 0.6, 0.7, D + 0.6, red, 0, H, 0));                  // red fascia
  const roof = gableRoof(W + 2, D + 2, 3.2, mats.roofRed);
  roof.position.y = H + 0.7;
  G.add(roof);

  // porch across the front
  G.add(box(W, 0.5, 4.5, mats.concrete, 0, -0.5, D / 2 + 2.2));
  G.add(box(W + 1, 0.3, 5, red, 0, H - 0.3, D / 2 + 2.4));          // porch roof
  for (let i = 0; i < 5; i++) {
    G.add(box(0.35, H, 0.35, white, -W / 2 + 1 + i * (W - 2) / 4, 0, D / 2 + 4));
  }
  // windows + door
  const store = new THREE.MeshStandardMaterial({ color: 0x1a222b, roughness: .3, metalness: .4 });
  [-5.5, 5.5].forEach(x => G.add(box(3.6, 2.4, 0.3, store, x, 1.1, D / 2 + 0.1)));
  G.add(box(2, 3.2, 0.3, red, 0, 0, D / 2 + 0.12));

  const marquee = litSign('THE ESSO CLUB', 10, 1.7, { color: '#F4F1E8', bg: '#C7382E' });
  marquee.position.set(0, H + 2.6, D / 2 + 1.35);
  G.add(marquee);

  // the round ESSO sign on its pole
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g2 = c.getContext('2d');
  g2.fillStyle = '#f2efe6'; g2.beginPath(); g2.arc(128, 128, 124, 0, 7); g2.fill();
  g2.lineWidth = 14; g2.strokeStyle = '#1b3f8f';
  g2.beginPath(); g2.arc(128, 128, 112, 0, 7); g2.stroke();
  g2.fillStyle = '#C7382E'; g2.font = '800 92px Helvetica,Arial,sans-serif';
  g2.textAlign = 'center'; g2.textBaseline = 'middle';
  g2.fillText('ESSO', 128, 134);
  const discTex = new THREE.CanvasTexture(c);
  discTex.colorSpace = THREE.SRGBColorSpace;
  const discMat = new THREE.MeshStandardMaterial({
    map: discTex, emissiveMap: discTex, emissive: 0xffffff, emissiveIntensity: 0,
    roughness: .5, side: THREE.DoubleSide,
  });
  discMat.userData.lit = true;
  const pole = box(0.4, 11, 0.4, mats.metal, W / 2 + 5, 0, D / 2 + 3);
  G.add(pole);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.6, 36), discMat);
  disc.position.set(W / 2 + 5, 8.6, D / 2 + 3);
  G.add(disc);

  // a vintage pump and picnic tables out front
  const pump = new THREE.Group();
  pump.add(box(1.1, 2.6, 0.9, red, 0, 0, 0));
  pump.add(box(1.3, 0.4, 1.1, white, 0, 2.6, 0));
  pump.position.set(W / 2 + 1.5, 0, D / 2 + 5.5);
  G.add(pump);
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a5a38, roughness: .95 });
  [[-6, 8.5], [1, 9.5]].forEach(([x, z]) => {
    G.add(box(4, 0.25, 1.6, wood, x, 0.9, z));
    [-1, 1].forEach(s => G.add(box(4, 0.2, 0.7, wood, x, 0.45, z + s * 1.4)));
  });
  return G;
}

/* A row of College Avenue storefronts: varied heights, awnings, lit signs. */
const SHOP_NAMES = [
  "JUDGE KELLER'S", 'SPILL THE BEANS', 'TIGER SPORTSWEAR', 'CAMPUS BOOKS',
  'SLOAN ST. DINER', 'THE STUDY HALL', 'ORANGE OUTFITTERS', 'BARBER SHOP',
];
let shopCursor = 0;
export function storefrontRow(mats, shops = 4) {
  const G = new THREE.Group();
  const D = 14;
  let x = 0;
  const widths = [];
  for (let i = 0; i < shops; i++) widths.push(9 + Math.random() * 5);
  const total = widths.reduce((a, b) => a + b, 0);
  x = -total / 2;
  widths.forEach((w, i) => {
    const cx = x + w / 2; x += w;
    const floors = 2 + (Math.random() < 0.35 ? 1 : 0);
    const H = floors * 4 + 1.5;
    const bodyMat = tinted(Math.random() < .5 ? mats.brick : mats.brickPale,
      BRICK_TINTS[(Math.random() * BRICK_TINTS.length) | 0]);
    G.add(box(w - 0.35, H, D, bodyMat, cx, 0, 0));
    G.add(box(w - 0.1, 0.9, D + 0.4, mats.trim, cx, H, 0));         // parapet
    // upper windows
    const up = windowWall(w * 0.7, H - 6, 2, floors - 1, mats);
    up.position.set(cx, (H + 4) / 2 + 0.6, D / 2 + 0.1);
    G.add(up);
    // storefront glass
    const store = new THREE.MeshStandardMaterial({ color: 0x171c22, roughness: .3, metalness: .45 });
    G.add(box(w - 2.2, 3, 0.3, store, cx, 0.3, D / 2 + 0.08));
    // sign + awning
    const sign = litSign(SHOP_NAMES[shopCursor++ % SHOP_NAMES.length], w - 2.6, 1.5);
    sign.position.set(cx, 4.2, D / 2 + 0.18);
    G.add(sign);
    const awn = new THREE.Mesh(new THREE.BoxGeometry(w - 2.2, 0.14, 2),
      new THREE.MeshStandardMaterial({
        color: i % 2 ? PALETTE.orange : PALETTE.regalia, roughness: .85,
      }));
    awn.position.set(cx, 3.4, D / 2 + 1);
    awn.rotation.x = 0.22;
    awn.castShadow = true;
    G.add(awn);
  });
  return G;
}

/* -------------------------------------------------------------- batching */
/* A building is dozens of little boxes. Merge everything static that shares a
   material into one mesh per material, which cuts draw calls by ~4x. Anything
   flagged userData.dynamic (clock hands, the carillon bell) is left alone. */
export function mergeStatic(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();

  const buckets = new Map();
  const originals = [];
  group.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    if (o.userData.dynamic || !o.material || o.material.isShaderMaterial) return;
    if (o.geometry.morphAttributes && Object.keys(o.geometry.morphAttributes).length) return;
    const attrs = Object.keys(o.geometry.attributes).sort().join(',');
    const key = `${o.material.uuid}|${attrs}|${o.geometry.index ? 'i' : 'n'}`;
    if (!buckets.has(key)) buckets.set(key, { material: o.material, meshes: [] });
    buckets.get(key).meshes.push(o);
    originals.push(o);
  });

  const merged = [];
  for (const { material, meshes } of buckets.values()) {
    if (meshes.length < 2) continue;
    const geos = meshes.map(m => {
      const g = m.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      return g;
    });
    let combined = null;
    try { combined = mergeGeometries(geos, false); } catch { combined = null; }
    geos.forEach(g => g.dispose());
    if (!combined) continue;
    const mesh = new THREE.Mesh(combined, material);
    mesh.castShadow = mesh.receiveShadow = true;
    merged.push(mesh);
    meshes.forEach(m => { m.removeFromParent(); m.geometry.dispose(); });
  }
  merged.forEach(m => group.add(m));
  return group;
}
