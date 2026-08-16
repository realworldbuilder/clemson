// Memorial Stadium — "Death Valley" — plus The Hill and Howard's Rock.
import * as THREE from 'three';
import { tex, PALETTE, textTexture } from './assets.js';
import { box } from './buildings.js';

/* Superellipse loop: a rectangle with generously rounded corners, sampled at a
   fixed vertex count so consecutive loops can be indexed against each other. */
function loopPoints(hw, hd, n, exp = 4) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const c = Math.cos(t), s = Math.sin(t);
    pts.push(new THREE.Vector2(
      hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / exp),
      hd * Math.sign(s) * Math.pow(Math.abs(s), 2 / exp)
    ));
  }
  return pts;
}

/** Build a closed stepped seating deck between an inner and outer footprint. */
function seatingDeck({ hw, hd, rows, tread, riser, y0 = 0, arc = null, seg = 176 }) {
  const loops = [], heights = [];
  for (let r = 0; r < rows; r++) {
    const off = r * tread;
    const y = y0 + r * riser;
    loops.push(loopPoints(hw + off, hd + off, seg)); heights.push(y);              // tread
    loops.push(loopPoints(hw + off + tread * .96, hd + off + tread * .96, seg)); heights.push(y);
    loops.push(loopPoints(hw + off + tread * .96, hd + off + tread * .96, seg)); heights.push(y + riser);
  }
  const pos = [], col = [], idx = [];
  const cOrange = new THREE.Color(PALETTE.orange);
  const cDark = new THREE.Color(0x8f8577);
  const cRow = new THREE.Color();
  for (let l = 0; l < loops.length; l++) {
    const y = heights[l];
    const isRiser = l % 3 === 2;
    cRow.copy(isRiser ? cDark : cOrange).multiplyScalar(0.82 + (l % 3) * 0.09);
    for (let i = 0; i < seg; i++) {
      const p = loops[l][i];
      pos.push(p.x, y, p.y);
      col.push(cRow.r, cRow.g, cRow.b);
    }
  }
  const inArc = (i) => {
    if (!arc) return true;
    const a = (i / seg) * Math.PI * 2;
    const d = Math.atan2(Math.sin(a - arc.center), Math.cos(a - arc.center));
    return Math.abs(d) <= arc.half;
  };
  for (let l = 0; l < loops.length - 1; l++) {
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      if (!inArc(i) || !inArc(j)) continue;
      const a = l * seg + i, b = l * seg + j, c = (l + 1) * seg + i, d = (l + 1) * seg + j;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geometry: g, loops, heights, seg, arc };
}

/* --------------------------------------------------------------- the crowd */
function makeCrowd(decks, count) {
  const geo = new THREE.CapsuleGeometry(0.32, 0.5, 3, 6);
  geo.translate(0, 0.55, 0);
  const mat = new THREE.MeshStandardMaterial({ roughness: .85, vertexColors: false });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const phases = new Float32Array(count);
  const shirt = [0xF66733, 0xF66733, 0xF66733, 0x522D80, 0xffffff, 0xF3B47C, 0x2c2c33];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let n = 0;
  outer:
  for (const deck of decks) {
    const { loops, heights, seg } = deck;
    const inArc = (i) => {
      if (!deck.arc) return true;
      const a = (i / seg) * Math.PI * 2;
      const d = Math.atan2(Math.sin(a - deck.arc.center), Math.cos(a - deck.arc.center));
      return Math.abs(d) <= deck.arc.half - 0.02;
    };
    const SUB = 3;                                        // seats between vertices
    for (let l = 0; l < loops.length; l += 3) {           // one row of people per tread
      for (let i = 0; i < seg; i += 1) {
        if (!inArc(i)) continue;
        const p0 = loops[l][i], p1 = loops[l][(i + 1) % seg];
        for (let k = 0; k < SUB; k++) {
        if (n >= count) break outer;
        if (Math.random() > deck.density) continue;
        const f = k / SUB;
        const p = { x: p0.x + (p1.x - p0.x) * f, y: p0.y + (p1.y - p0.y) * f };
        const jitter = 0.5;
        dummy.position.set(
          p.x + (Math.random() - .5) * jitter, heights[l],
          p.y + (Math.random() - .5) * jitter
        );
        dummy.rotation.set(0, Math.atan2(-p.x, -p.y), 0);
        const s = 0.9 + Math.random() * 0.25;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
        mesh.setColorAt(n, color.setHex(shirt[(Math.random() * shirt.length) | 0]));
        // wave phase follows the angle around the bowl
        phases[n] = Math.atan2(p.y, p.x);
        n++;
        }
      }
    }
  }
  mesh.count = n;
  mesh.instanceColor.needsUpdate = true;

  const aPhase = new THREE.InstancedBufferAttribute(phases, 1);
  mesh.geometry.setAttribute('aPhase', aPhase);
  mat.userData.uniforms = { uTime: { value: 0 }, uWave: { value: 0 } };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = mat.userData.uniforms.uTime;
    shader.uniforms.uWave = mat.userData.uniforms.uWave;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aPhase;
        uniform float uTime; uniform float uWave;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float idle = sin(uTime * 2.2 + aPhase * 7.0) * 0.045;
        float wv = max(sin(uTime * 1.1 - aPhase), 0.0);
        transformed.y += idle + pow(wv, 6.0) * uWave * 0.9;`);
  };
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  return mesh;
}

/* ---------------------------------------------------------------- stadium */
export function memorialStadium(mats) {
  const G = new THREE.Group();
  G.userData.landmark = 'stadium';

  const HW = 78, HD = 54;            // inner edge of the seating bowl
  const seatMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .8, flatShading: true, side: THREE.DoubleSide,
  });

  // ---- field
  const field = new THREE.Mesh(
    new THREE.PlaneGeometry(150, 92),
    new THREE.MeshStandardMaterial({ map: tex.turf, roughness: .95 })
  );
  field.rotation.x = -Math.PI / 2;
  field.position.y = 0.02;
  field.receiveShadow = true;
  G.add(field);

  // ---- lower bowl
  // The east end stays open — that gap is where The Hill drops onto the field.
  const lower = seatingDeck({
    hw: HW, hd: HD, rows: 22, tread: 1.55, riser: 0.92, y0: 1.2,
    arc: { center: Math.PI, half: Math.PI - 0.46 },
  });
  const lowerMesh = new THREE.Mesh(lower.geometry, seatMat);
  lowerMesh.receiveShadow = true;
  G.add(lowerMesh);
  lower.density = 0.8;

  // ---- concourse ring and outer facade
  const facadeMat = new THREE.MeshStandardMaterial({ map: tex.concrete, roughness: .95, side: THREE.DoubleSide });
  const OUT_W = HW + 56, OUT_D = HD + 56;
  const RIM = 1.2 + 22 * 0.92;                       // top of the lower bowl
  const OPEN = { center: Math.PI, half: Math.PI - 0.46 };

  const concourse = new THREE.Mesh(
    band({ hw: HW + 34.1, hd: HD + 34.1, y: RIM }, { hw: OUT_W, hd: OUT_D, y: RIM }, 176, OPEN),
    facadeMat
  );
  concourse.receiveShadow = true;
  G.add(concourse);

  const outerWall = new THREE.Mesh(
    band({ hw: OUT_W, hd: OUT_D, y: 0 }, { hw: OUT_W, hd: OUT_D, y: RIM }, 176, OPEN, 6),
    facadeMat
  );
  outerWall.castShadow = outerWall.receiveShadow = true;
  G.add(outerWall);

  // ---- upper decks over the two sidelines
  const SIDE_N = { center: Math.PI / 2, half: 0.98 };
  const SIDE_S = { center: -Math.PI / 2, half: 0.98 };
  const upperDecks = [SIDE_N, SIDE_S].map(arc => {
    const d = seatingDeck({
      hw: HW + 30, hd: HD + 30, rows: 16, tread: 1.6, riser: 1.2, y0: RIM + 3.5, arc,
    });
    const m = new THREE.Mesh(d.geometry, seatMat);
    m.receiveShadow = true;
    G.add(m);
    d.density = 0.62;
    // back wall carrying the deck
    const back = new THREE.Mesh(
      band({ hw: OUT_W, hd: OUT_D, y: RIM }, { hw: OUT_W, hd: OUT_D, y: RIM + 3.5 + 16 * 1.2 + 3 }, 176, arc, 6),
      facadeMat
    );
    back.castShadow = back.receiveShadow = true;
    G.add(back);
    return d;
  });

  const DECK_TOP = RIM + 3.5 + 16 * 1.2;

  // press box sitting on the back of the north deck
  const pressMat = new THREE.MeshStandardMaterial({ color: 0x3c3f46, roughness: .55, metalness: .3 });
  G.add(box(124, 12, 13, pressMat, 0, DECK_TOP - 1, -(HD + 50)));
  const pressGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(116, 6.5),
    new THREE.MeshStandardMaterial({ color: 0x9fc4dd, metalness: .7, roughness: .12 })
  );
  pressGlass.position.set(0, DECK_TOP + 5, -(HD + 43.4));
  G.add(pressGlass);

  // facade detail: pilasters and an orange fascia band
  const ribMat = new THREE.MeshStandardMaterial({ color: 0xa8a294, roughness: .95 });
  const ribs = loopPoints(OUT_W + 0.4, OUT_D + 0.4, 64);
  ribs.forEach((p, i) => {
    const a = (i / 64) * Math.PI * 2;
    const dd = Math.atan2(Math.sin(a - OPEN.center), Math.cos(a - OPEN.center));
    if (Math.abs(dd) > OPEN.half) return;
    const r = box(2.6, RIM, 2.6, ribMat, p.x, 0, p.y);
    r.rotation.y = Math.atan2(p.x, p.y);
    r.castShadow = true;
    G.add(r);
  });
  const fascia = new THREE.Mesh(
    band({ hw: OUT_W + 0.7, hd: OUT_D + 0.7, y: RIM - 2.4 },
         { hw: OUT_W + 0.7, hd: OUT_D + 0.7, y: RIM }, 176, OPEN),
    new THREE.MeshStandardMaterial({ color: PALETTE.orange, roughness: .6, side: THREE.DoubleSide })
  );
  G.add(fascia);

  // ---- crowd
  const crowd = makeCrowd([lower, ...upperDecks], 14000);
  G.add(crowd);
  G.userData.crowd = crowd;

  // ---- goal posts
  const gpMat = new THREE.MeshStandardMaterial({ color: 0xE8C93A, metalness: .6, roughness: .35 });
  [-1, 1].forEach(s => {
    const gp = new THREE.Group();
    gp.position.set(s * 55, 0, 0);
    gp.add(box(0.5, 3, 0.5, gpMat, 0, 0, 0));
    const arm = new THREE.Mesh(new THREE.TorusGeometry(3, 0.25, 8, 16, Math.PI / 2), gpMat);
    arm.rotation.set(0, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
    arm.position.y = 3; gp.add(arm);
    gp.add(box(0.45, 0.45, 11.4, gpMat, 0, 6, 0));
    [-1, 1].forEach(t => gp.add(box(0.4, 9, 0.4, gpMat, 0, 6, t * 5.7)));
    G.add(gp);
  });

  // ---- scoreboard at the west end
  const sb = new THREE.Group();
  sb.position.set(-(HW + 62), 0, 0);
  sb.rotation.y = Math.PI / 2;
  [-1, 1].forEach(s => sb.add(box(3, 30, 3, mats.metal, s * 17, 0, 0)));
  const board = box(46, 24, 2.4, new THREE.MeshStandardMaterial({ color: 0x111015, roughness: .6 }), 0, 28, 0);
  sb.add(board);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 21),
    new THREE.MeshBasicMaterial({ map: tex.scoreboard })
  );
  screen.position.set(0, 40, 1.4);
  sb.add(screen);
  sb.userData.screen = screen;
  G.add(sb);
  G.userData.scoreboard = sb;

  // ---- light towers
  const lightFixtures = [];
  [[1, 1], [-1, 1], [1, -1], [-1, -1], [0, 1], [0, -1]].forEach(([sx, sz]) => {
    const tx = sx * (HW + 66), tz = sz * (HD + 66);
    const t = new THREE.Group();
    t.position.set(tx, 0, tz);
    // turn the whole mast so its rack faces the field; fixtures then aim +Z
    t.rotation.y = Math.atan2(-tx, -tz);
    t.add(box(2.8, 58, 2.8, mats.metal));
    // tapered lattice: two braces per mast
    [16, 36].forEach(y => t.add(box(5.5, 0.5, 0.5, mats.metal, 0, y, 0)));
    const rackMat = new THREE.MeshStandardMaterial({ color: 0x26262b, roughness: .7, metalness: .35 });
    t.add(box(22, 1, 1.6, rackMat, 0, 58, 0));
    t.add(box(22, 1, 1.6, rackMat, 0, 63.4, 0));
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff6dd, emissive: 0xfff2cf, emissiveIntensity: 0, roughness: .3,
    });
    const housing = new THREE.MeshStandardMaterial({ color: 0x1d1d21, roughness: .8 });
    for (let i = 0; i < 16; i++) {
      const col = i % 8, row = (i / 8) | 0;
      const lx = -9.6 + col * 2.75, ly = 59.4 + row * 2.6;
      const h = box(2.1, 2.1, 0.9, housing, lx, ly, 0.2);
      h.rotation.x = -0.42;                       // canted down at the field
      t.add(h);
      const l = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), lampMat);
      l.position.set(lx, ly + 1.4, 1.05);
      l.rotation.x = -0.42;
      t.add(l);
    }
    lightFixtures.push(lampMat);
    G.add(t);
  });
  G.userData.lightFixtures = lightFixtures;

  const fieldLight = new THREE.PointLight(0xfff1d8, 0, 165, 2);
  fieldLight.position.set(0, 56, 0);
  G.add(fieldLight);
  G.userData.fieldLight = fieldLight;

  // ---- MEMORIAL STADIUM sign on the west facade
  const t = new THREE.CanvasTexture(textTexture('MEMORIAL STADIUM', { w: 2048, h: 256, color: '#F66733' }));
  t.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(96, 12),
    new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  sign.position.set(-(OUT_W + 0.5), 15, 0);
  sign.rotation.y = -Math.PI / 2;
  G.add(sign);

  return G;
}

/** Swept band between two superellipse rings — walls, ramps and concourses. */
function band(a, b, seg = 176, arc = null, uvScale = 12) {
  const pa = loopPoints(a.hw, a.hd, seg), pb = loopPoints(b.hw, b.hd, seg);
  const pos = [], uv = [], idx = [];
  for (let i = 0; i < seg; i++) {
    pos.push(pa[i].x, a.y, pa[i].y, pb[i].x, b.y, pb[i].y);
    uv.push(i / uvScale, 0, i / uvScale, 1);
  }
  const inArc = (i) => {
    if (!arc) return true;
    const t = (i / seg) * Math.PI * 2;
    const d = Math.atan2(Math.sin(t - arc.center), Math.cos(t - arc.center));
    return Math.abs(d) <= arc.half;
  };
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    if (!inArc(i) || !inArc(j)) continue;
    const x = i * 2, y = j * 2;
    idx.push(x, y, x + 1, y, y + 1, x + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------- The Hill & Howard's Rock */
export function theHill(mats) {
  const G = new THREE.Group();
  G.userData.landmark = 'hill';

  // grass slope running from the east rim down to the field
  const W = 96, L = 62, H = 22;
  const geo = new THREE.PlaneGeometry(W, L, 40, 30);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i), x = pos.getX(i);
    const t = THREE.MathUtils.clamp((z + L / 2) / L, 0, 1);   // 0 at field, 1 at rim
    const bank = 1 - Math.pow(Math.abs(x) / (W / 2), 3) * 0.25;
    pos.setY(i, Math.pow(t, 1.35) * H * bank);
  }
  geo.computeVertexNormals();
  const slope = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex.grass, roughness: 1 }));
  slope.receiveShadow = true;
  G.add(slope);

  // the run-down path
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(12, L + 2, 4, 30),
    new THREE.MeshStandardMaterial({ color: 0xE9E2D2, roughness: .9, transparent: true, opacity: .55 })
  );
  runway.rotation.x = -Math.PI / 2;
  const rp = runway.geometry.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const t = THREE.MathUtils.clamp((rp.getY(i) + L / 2) / L, 0, 1);
    rp.setZ(i, -Math.pow(t, 1.35) * H - 0.25);
  }
  runway.geometry.computeVertexNormals();
  runway.position.y = 0.02;
  G.add(runway);

  // pedestal + Howard's Rock under its little shelter
  const rockGroup = new THREE.Group();
  rockGroup.position.set(0, H, L / 2 - 5);
  rockGroup.userData.landmark = 'rock';

  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stone, roughness: .95 });
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 3.4, 10), stoneMat);
  ped.position.y = 1.7; ped.castShadow = ped.receiveShadow = true;
  rockGroup.add(ped);

  const rockGeo = new THREE.IcosahedronGeometry(1.9, 1);
  const rp2 = rockGeo.attributes.position;
  for (let i = 0; i < rp2.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(rp2, i);
    v.multiplyScalar(0.82 + Math.random() * 0.3);
    v.y *= 0.72;
    rp2.setXYZ(i, v.x, v.y, v.z);
  }
  rockGeo.computeVertexNormals();
  const rock = new THREE.Mesh(rockGeo, new THREE.MeshStandardMaterial({
    color: 0x6E5F52, roughness: .96, flatShading: true,
  }));
  rock.position.y = 4.4;
  rock.castShadow = true;
  rockGroup.add(rock);

  // pergola over the rock
  const postMat = new THREE.MeshStandardMaterial({ color: 0x3d3a36, metalness: .5, roughness: .5 });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    rockGroup.add(box(0.42, 8, 0.42, postMat, sx * 3.6, 0, sz * 3.6));
  });
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(9, 0.5, 9),
    new THREE.MeshStandardMaterial({ color: PALETTE.orange, roughness: .55 }));
  canopy.position.y = 8.3; canopy.castShadow = true;
  rockGroup.add(canopy);

  const plaqueTex = new THREE.CanvasTexture(textTexture("HOWARD'S ROCK", { w: 1024, h: 200, color: '#F66733' }));
  plaqueTex.colorSpace = THREE.SRGBColorSpace;
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.6),
    new THREE.MeshBasicMaterial({ map: plaqueTex, transparent: true }));
  plaque.position.set(0, 8.9, 0);
  plaque.rotation.x = -0.2;
  rockGroup.add(plaque);

  G.add(rockGroup);
  G.userData.rockGroup = rockGroup;
  G.userData.slopeHeight = H;
  G.userData.slopeLength = L;
  return G;
}
