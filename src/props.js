// Trees, lamps, benches, flags, traffic, students and the balloon release.
import * as THREE from 'three';
import { tex, PALETTE, drawPaw } from './assets.js';
import { heightAt } from './terrain.js';
import { box } from './buildings.js';

/* Rectangles the scatter pass must stay out of: [x, z, halfW, halfD]. */
export const KEEP_OUT = [];
export function reserve(x, z, hw, hd) { KEEP_OUT.push([x, z, hw, hd]); }
function blocked(x, z, pad = 0) {
  for (const [bx, bz, hw, hd] of KEEP_OUT) {
    if (Math.abs(x - bx) < hw + pad && Math.abs(z - bz) < hd + pad) return true;
  }
  return false;
}

/* ------------------------------------------------------------------ trees */
/* Two species: broadleaf (clustered blobs) and pine (stacked cones), with a
   scattering of turned autumn colour through the broadleaves. */
export function scatterTrees(scene, count = 900) {
  const PINE_SHARE = 0.26;
  const nPine = Math.round(count * PINE_SHARE), nLeaf = count - nPine;

  const trunkGeo = new THREE.CylinderGeometry(0.34, 0.56, 5.5, 6);
  trunkGeo.translate(0, 2.75, 0);
  const pineTrunkGeo = new THREE.CylinderGeometry(0.3, 0.55, 4.4, 6);
  pineTrunkGeo.translate(0, 2.2, 0);
  const blobGeo = new THREE.IcosahedronGeometry(3.1, 0);
  const coneGeo = new THREE.ConeGeometry(3.2, 5.4, 7);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5A4432, roughness: 1, flatShading: true });
  const pineTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 1, flatShading: true });
  const leafMat = new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true });
  const needleMat = new THREE.MeshStandardMaterial({ roughness: .98, flatShading: true });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, nLeaf);
  const blobs = new THREE.InstancedMesh(blobGeo, leafMat, nLeaf * 4);
  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, pineTrunkMat, nPine);
  const cones = new THREE.InstancedMesh(coneGeo, needleMat, nPine * 3);
  [trunks, blobs, pineTrunks, cones].forEach(m => {
    m.castShadow = true; m.receiveShadow = true;
  });

  const greens = [0x2F6B2C, 0x39762f, 0x275c26, 0x4a8438, 0x2b6b3a, 0x53924a];
  const autumn = [0xC96A2B, 0xD98A2E, 0xB5502A, 0xC8A33A];
  const needles = [0x22502c, 0x1c4426, 0x2a5c34];

  const dummy = new THREE.Object3D(), color = new THREE.Color();
  let ti = 0, bi = 0, pi = 0, ci = 0, guard = 0;

  const site = () => {
    // centered on the middle of the built area (see terrain.heightAt)
    const r = 120 + Math.pow(Math.random(), 0.6) * 1300;
    const a = Math.random() * Math.PI * 2;
    return [Math.cos(a) * r - 150, Math.sin(a) * r];
  };

  while ((ti < nLeaf || pi < nPine) && guard++ < count * 60) {
    const [x, z] = site();
    if (blocked(x, z, 10)) continue;
    const y = heightAt(x, z);
    const s = 0.75 + Math.random() * 1.15;
    const wantPine = pi < nPine && (ti >= nLeaf || Math.random() < PINE_SHARE);

    if (wantPine) {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, Math.random() * 6.3, 0);
      dummy.scale.set(s, s * (1.0 + Math.random() * 0.6), s);
      dummy.updateMatrix();
      pineTrunks.setMatrixAt(pi, dummy.matrix);
      const g = needles[(Math.random() * needles.length) | 0];
      for (let k = 0; k < 3 && ci < cones.count; k++) {
        const tier = 1 - k * 0.26;
        dummy.position.set(x, y + (4.2 + k * 3.4) * s, z);
        dummy.rotation.set(0, Math.random() * 6.3, 0);
        dummy.scale.set(s * tier, s * (1.05 - k * 0.1), s * tier);
        dummy.updateMatrix();
        cones.setMatrixAt(ci, dummy.matrix);
        cones.setColorAt(ci, color.setHex(g).offsetHSL(0, 0, (Math.random() - .5) * .06));
        ci++;
      }
      pi++;
    } else {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, Math.random() * 6.3, 0);
      dummy.scale.set(s, s * (0.85 + Math.random() * 0.5), s);
      dummy.updateMatrix();
      trunks.setMatrixAt(ti, dummy.matrix);
      const turned = Math.random() < 0.14;
      const pal = turned ? autumn : greens;
      const g = pal[(Math.random() * pal.length) | 0];
      const n = 3 + ((Math.random() * 2) | 0);
      for (let b = 0; b < n && bi < blobs.count; b++) {
        dummy.position.set(
          x + (Math.random() - .5) * 3.0 * s,
          y + (4.4 + Math.random() * 3.0) * s,
          z + (Math.random() - .5) * 3.0 * s
        );
        dummy.rotation.set(Math.random(), Math.random() * 6.3, Math.random());
        const bs = s * (0.55 + Math.random() * 0.55);
        dummy.scale.set(bs, bs * 0.86, bs);
        dummy.updateMatrix();
        blobs.setMatrixAt(bi, dummy.matrix);
        blobs.setColorAt(bi, color.setHex(g).offsetHSL(0, 0, (Math.random() - .5) * .08));
        bi++;
      }
      ti++;
    }
  }
  trunks.count = ti; blobs.count = bi; pineTrunks.count = pi; cones.count = ci;
  blobs.instanceColor.needsUpdate = true;
  cones.instanceColor.needsUpdate = true;
  scene.add(trunks, blobs, pineTrunks, cones);
  return { trunks, blobs, pineTrunks, cones };
}

/* Clipped hedges — cheap way to ground a building or edge a walk. */
export function hedges(scene, rows) {
  const geo = new THREE.BoxGeometry(2.5, 1.9, 1.9);
  // white base colour: the per-instance colour is a multiplier, not a replacement
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true });
  const total = rows.reduce((n, [, , len]) => n + Math.max(1, Math.round(len / 2.3)), 0);
  const mesh = new THREE.InstancedMesh(geo, mat, total);
  mesh.castShadow = mesh.receiveShadow = true;
  const d = new THREE.Object3D(), color = new THREE.Color();
  let i = 0;
  rows.forEach(([x, z, len, rot = 0]) => {
    const n = Math.max(1, Math.round(len / 2.3));
    for (let k = 0; k < n; k++) {
      const t = (k - (n - 1) / 2) * 2.3;
      d.position.set(x + Math.cos(rot) * t, heightAt(x, z) + 0.75, z + Math.sin(rot) * t);
      d.rotation.set(0, -rot, (Math.random() - .5) * 0.05);
      d.scale.set(1, 0.86 + Math.random() * 0.3, 0.92 + Math.random() * 0.16);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
      mesh.setColorAt(i, color.setHex(0x3d7a34).offsetHSL(0.02 * (Math.random() - .5), 0, (Math.random() - .5) * .09));
      i++;
    }
  });
  mesh.count = i;
  mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  return mesh;
}

/* ------------------------------------------------------------- lamp posts */
export function lampPosts(scene, routes) {
  const poleGeo = new THREE.CylinderGeometry(0.16, 0.22, 6, 8);
  poleGeo.translate(0, 3, 0);
  const globeGeo = new THREE.SphereGeometry(0.5, 12, 10);
  globeGeo.translate(0, 6.4, 0);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: .6, metalness: .35 });
  const globeMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d6, emissive: 0xffe6ad, emissiveIntensity: 0, roughness: .35,
  });

  const spots = [];
  routes.forEach(route => {
    for (let i = 0; i < route.length - 1; i++) {
      const a = route[i], b = route[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const n = Math.max(1, Math.round(len / 26));
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const x = a.x + (b.x - a.x) * t, z = a.y + (b.y - a.y) * t;
        const dx = (b.y - a.y) / len, dz = -(b.x - a.x) / len;
        // banners read broadside to anyone walking the path
        spots.push([x + dx * 5, z + dz * 5, Math.atan2(b.x - a.x, b.y - a.y)]);
      }
    }
  });

  // soft pool of light on the pavement, faded in after dark
  const pool = document.createElement('canvas');
  pool.width = pool.height = 128;
  const pg = pool.getContext('2d');
  const grad = pg.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,232,180,0.85)');
  grad.addColorStop(0.45, 'rgba(255,224,160,0.28)');
  grad.addColorStop(1, 'rgba(255,220,150,0)');
  pg.fillStyle = grad; pg.fillRect(0, 0, 128, 128);
  const poolTex = new THREE.CanvasTexture(pool);
  poolTex.colorSpace = THREE.SRGBColorSpace;
  const poolMat = new THREE.MeshBasicMaterial({
    map: poolTex, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending, fog: false,
  });
  const poolGeo = new THREE.PlaneGeometry(15, 15);
  poolGeo.rotateX(-Math.PI / 2);

  // banner hanging off each pole
  const bannerGeo = new THREE.PlaneGeometry(1.5, 3.6);
  bannerGeo.translate(0, 0, 0);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: tex.banner, roughness: .85, side: THREE.DoubleSide,
  });
  const armGeo = new THREE.BoxGeometry(0.9, 0.1, 0.1);

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, spots.length);
  const globes = new THREE.InstancedMesh(globeGeo, globeMat, spots.length);
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, spots.length);
  const banners = new THREE.InstancedMesh(bannerGeo, bannerMat, spots.length);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, spots.length * 2);
  poles.castShadow = banners.castShadow = true;
  pools.renderOrder = 2;

  const d = new THREE.Object3D();
  spots.forEach(([x, z, ang = 0], i) => {
    const y = heightAt(x, z);
    d.position.set(x, y, z);
    d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
    d.updateMatrix();
    poles.setMatrixAt(i, d.matrix);
    globes.setMatrixAt(i, d.matrix);
    d.position.y = y + 0.24;      // above the satellite tile plane
    d.updateMatrix();
    pools.setMatrixAt(i, d.matrix);

    const nx = Math.cos(ang), nz = -Math.sin(ang);   // sideways from the pole
    d.position.set(x + nx * 0.85, y + 4.15, z + nz * 0.85);
    d.rotation.set(0, ang, 0);
    d.updateMatrix();
    banners.setMatrixAt(i, d.matrix);
    [1.15, -1.15].forEach((dy, k) => {
      d.position.set(x + nx * 0.45, y + 4.15 + dy * 1.5, z + nz * 0.45);
      d.rotation.set(0, ang, 0);
      d.updateMatrix();
      arms.setMatrixAt(i * 2 + k, d.matrix);
    });
  });
  scene.add(poles, globes, pools, banners, arms);
  return { globeMat, poolMat };
}

/* ---------------------------------------------------------------- benches */
export function benches(scene, spots) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: .92 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: .6, metalness: .4 });
  spots.forEach(([x, z, rot = 0]) => {
    const b = new THREE.Group();
    b.position.set(x, heightAt(x, z), z);
    b.rotation.y = rot;
    b.add(box(4.4, 0.22, 1.5, wood, 0, 0.85, 0));
    b.add(box(4.4, 1.1, 0.22, wood, 0, 1.05, -0.62));
    [-1, 1].forEach(s => b.add(box(0.18, 0.85, 1.5, iron, s * 1.9, 0, 0)));
    b.children.forEach(c => { c.castShadow = true; c.receiveShadow = true; });
    g.add(b);
  });
  scene.add(g);
  return g;
}

/* ------------------------------------------------------------------ flags */
const FLAG_VERT = /* glsl */`
  uniform float uTime;
  varying vec2 vUv;
  void main(){
    vUv = uv;
    vec3 p = position;
    float s = uv.x;
    p.z += sin(s * 9.0 - uTime * 4.5) * 0.36 * s
         + sin(s * 4.0 - uTime * 2.1) * 0.22 * s;
    p.y += sin(s * 6.0 - uTime * 3.0) * 0.12 * s;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const FLAG_FRAG = /* glsl */`
  uniform sampler2D uMap; varying vec2 vUv;
  void main(){
    vec4 c = texture2D(uMap, vUv);
    float shade = 0.82 + 0.18 * vUv.y;
    gl_FragColor = vec4(c.rgb * shade, c.a);
  }`;

function clemsonFlagTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d');
  g.fillStyle = '#F66733'; g.fillRect(0, 0, 512, 320);
  drawPaw(g, 256, 168, 128, -0.42, '#F2EDE1', null);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function flagpole(scene, x, z, height = 26) {
  const g = new THREE.Group();
  g.position.set(x, heightAt(x, z), z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, height, 10),
    new THREE.MeshStandardMaterial({ color: 0xcfcfd4, metalness: .8, roughness: .3 }));
  pole.position.y = height / 2; pole.castShadow = true;
  g.add(pole);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.6, 1.2, 12),
    new THREE.MeshStandardMaterial({ map: tex.stone, roughness: .9 }));
  base.position.y = 0.6; g.add(base);

  const mat = new THREE.ShaderMaterial({
    vertexShader: FLAG_VERT, fragmentShader: FLAG_FRAG, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uMap: { value: clemsonFlagTexture() } },
  });
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(9, 5.6, 40, 8), mat);
  flag.geometry.translate(4.5, 0, 0);
  flag.position.set(0.3, height - 4, 0);
  g.add(flag);
  scene.add(g);
  return mat;
}

/* --------------------------------------------------------------- students */
export function students(scene, routes, count = 120) {
  const geo = new THREE.CapsuleGeometry(0.3, 0.62, 3, 7);
  geo.translate(0, 0.62, 0);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .85 }), count);
  mesh.castShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const shirts = [0xF66733, 0xF66733, 0x522D80, 0xffffff, 0x2b2f38, 0x9aa3b0, 0xd8cdbb];
  const color = new THREE.Color();
  const walkers = [];
  for (let i = 0; i < count; i++) {
    const route = routes[(Math.random() * routes.length) | 0];
    walkers.push({
      route, t: Math.random(), speed: (0.55 + Math.random() * 0.6) / 240,
      dir: Math.random() < .5 ? 1 : -1, bob: Math.random() * 6.3,
      lane: (Math.random() - .5) * 4,
    });
    mesh.setColorAt(i, color.setHex(shirts[(Math.random() * shirts.length) | 0]));
  }
  mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);

  const d = new THREE.Object3D();
  const pt = (route, t) => {
    const n = route.length - 1;
    const f = THREE.MathUtils.clamp(t, 0, 1) * n;
    const i = Math.min(n - 1, Math.floor(f));
    const k = f - i;
    return [
      route[i].x + (route[i + 1].x - route[i].x) * k,
      route[i].y + (route[i + 1].y - route[i].y) * k,
    ];
  };

  return {
    mesh,
    update(dt, time) {
      for (let i = 0; i < walkers.length; i++) {
        const w = walkers[i];
        w.t += w.speed * w.dir * dt * 60;
        if (w.t > 1) { w.t = 1; w.dir = -1; }
        if (w.t < 0) { w.t = 0; w.dir = 1; }
        const [x, z] = pt(w.route, w.t);
        const [x2, z2] = pt(w.route, THREE.MathUtils.clamp(w.t + 0.004 * w.dir, 0, 1));
        const hx = -(z2 - z), hz = (x2 - x);
        const l = Math.hypot(hx, hz) || 1;
        const px = x + (hx / l) * w.lane, pz = z + (hz / l) * w.lane;
        d.position.set(px, heightAt(px, pz) + Math.abs(Math.sin(time * 7 + w.bob)) * 0.09, pz);
        d.rotation.set(0, Math.atan2(x2 - x, z2 - z), 0);
        d.scale.set(1, 0.94 + Math.abs(Math.sin(time * 7 + w.bob)) * 0.06, 1);
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/* --------------------------------------------------------------- balloons */
export function balloonRelease(scene, origin, count = 900) {
  const geo = new THREE.SphereGeometry(0.42, 10, 8);
  geo.scale(1, 1.22, 1);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({
    roughness: .35, metalness: .05,
  }), count);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  const color = new THREE.Color();
  const state = [];
  for (let i = 0; i < count; i++) {
    mesh.setColorAt(i, color.setHex(Math.random() < .8 ? 0xF66733 : 0x522D80)
      .offsetHSL(0, 0, (Math.random() - .5) * .1));
  }
  mesh.instanceColor.needsUpdate = true;
  const d = new THREE.Object3D();
  let active = false, age = 0;

  return {
    mesh,
    fire() {
      active = true; age = 0; mesh.visible = true;
      state.length = 0;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 55;
        state.push({
          x: origin.x + Math.cos(a) * r, y: origin.y + Math.random() * 6, z: origin.z + Math.sin(a) * r,
          vy: 7 + Math.random() * 6, sway: Math.random() * 6.3, s: 0.8 + Math.random() * 0.7,
          drift: 1.5 + Math.random() * 2.5,
        });
      }
    },
    update(dt, time) {
      if (!active) return;
      age += dt;
      for (let i = 0; i < count; i++) {
        const b = state[i];
        b.y += b.vy * dt;
        b.x += Math.sin(time * 0.7 + b.sway) * dt * b.drift;
        b.z += Math.cos(time * 0.5 + b.sway) * dt * b.drift * 0.6;
        d.position.set(b.x, b.y, b.z);
        d.rotation.set(0, 0, Math.sin(time + b.sway) * 0.18);
        d.scale.setScalar(b.s);
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (age > 26) { active = false; mesh.visible = false; }
    },
  };
}

/* ------------------------------------------------------------------- cars */
export function traffic(scene, route, count = 14) {
  const g = new THREE.Group();
  const bodyGeo = new THREE.BoxGeometry(2.2, 1.1, 4.8);
  const cabGeo = new THREE.BoxGeometry(2, 0.85, 2.4);
  const colors = [0xb8352c, 0x2a3d6b, 0xdedede, 0x2a2a2e, 0xF66733, 0x5f6d75];
  const cars = [];
  for (let i = 0; i < count; i++) {
    const c = new THREE.Group();
    const col = colors[(Math.random() * colors.length) | 0];
    const mat = new THREE.MeshStandardMaterial({ color: col, metalness: .45, roughness: .35 });
    const b = new THREE.Mesh(bodyGeo, mat); b.position.y = 0.9; b.castShadow = true;
    const cab = new THREE.Mesh(cabGeo, new THREE.MeshStandardMaterial({ color: 0x1b2028, metalness: .3, roughness: .2 }));
    cab.position.set(0, 1.75, -0.2);
    c.add(b, cab);
    g.add(c);
    cars.push({ obj: c, t: i / count, speed: (0.35 + Math.random() * 0.25) / 600 });
  }
  scene.add(g);

  const total = route.length - 1;
  const at = t => {
    const f = ((t % 1) + 1) % 1 * total;
    const i = Math.min(total - 1, Math.floor(f)), k = f - i;
    return [route[i].x + (route[i + 1].x - route[i].x) * k,
            route[i].y + (route[i + 1].y - route[i].y) * k];
  };
  return {
    update(dt) {
      cars.forEach(c => {
        c.t += c.speed * dt * 60;
        const [x, z] = at(c.t);
        const [x2, z2] = at(c.t + 0.004);
        c.obj.position.set(x, heightAt(x, z) + 0.1, z);
        c.obj.rotation.y = Math.atan2(x2 - x, z2 - z);
      });
    },
  };
}
