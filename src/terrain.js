// Ground, lawns, walkways, roads and the reflection pond — laid out on real
// coordinates (see geo.js): +x = east, +z = south, origin = Tillman Hall.
import * as THREE from 'three';
import { tex, PALETTE } from './assets.js';
import { GEO } from './geo.js';
import { ROADS } from './geodata.js';

/* Gentle rolling terrain. The whole developed area — core, stadium, downtown
   and the outlying halls — is held dead flat so pavement and buildings sit
   true; the Blue Ridge foothills only start beyond the built edge. */
export function heightAt(x, z) {
  const d = Math.hypot(x + 170, z);
  const flat = THREE.MathUtils.smoothstep(d, 1150, 1900);     // 0 in town, 1 far out
  if (flat <= 0) return 0;
  const h =
    Math.sin(x * 0.0031) * Math.cos(z * 0.0026) * 62 +
    Math.sin((x + z) * 0.0012) * 40 +
    Math.cos(x * 0.008 + z * 0.005) * 9;
  return h * flat;
}

export function makeGround(scene) {
  const SIZE = 4200, SEG = 220;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  geo.translate(-170, 0, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: tex.grass, roughness: 1 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'ground';
  scene.add(mesh);
  return mesh;
}

/** Flat quad helper laid just above the terrain. */
export function slab(w, d, material, x, z, y = 0.06, rotY = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = rotY;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

/** Ribbon along a polyline — used for sidewalks and roads. */
export function ribbon(points, width, material, y = 0.08) {
  const verts = [], uvs = [], idx = [];
  const half = width / 2;
  let run = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const prev = points[i - 1] || p, next = points[i + 1] || p;
    const dir = new THREE.Vector2(next.x - prev.x, next.y - prev.y).normalize();
    const n = new THREE.Vector2(-dir.y, dir.x).multiplyScalar(half);
    if (i > 0) run += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
    verts.push(p.x - n.x, y, p.y - n.y, p.x + n.x, y, p.y + n.y);
    uvs.push(0, run / width, 1, run / width);
    if (i < points.length - 1) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}

const V = (x, y) => new THREE.Vector2(x, y);

/* --------------------------------------------------------------- site plan */
/* Traffic loop hand-threaded along real streets: Highway 93 past the Esso
   Club, Perimeter to Avenue of Champions, back on Fort Hill St and Calhoun. */
export const TRAFFIC_LOOP = [
  [76, -191], [-40, -253], [-266, -284], [-653, -304], [-828, -283], [-963, -242],
  [-940, -60], [-921, 93], [-651, 64], [-545, 27], [-450, 20],
  [-399, 154], [-122, 180], [-35, 159], [33, 164],
  [35, 144], [59, 82], [97, 25], [85, -90], [76, -191],
];

/* College Avenue, from the Highway 93 light up through downtown. */
export const COLLEGE_SPUR = [[43, -212], [0, -344], [0, -383], [100, -620]];

/* Sidewalk network, drawn between the real building positions. */
export const WALKS = [
  [[8, -24], [60, -60], [150, -110]],                    // Bowman diagonal, east
  [[8, -24], [40, -90], [30, -150]],                     // Bowman diagonal, north
  [[6, 22], [60, 120], [100, 200], [106, 246]],          // Tillman -> library axis
  [[80, 250], [76, 340], [95, 368]],                     // pond, west bank
  [[132, 250], [136, 340], [120, 368]],                  // pond, east bank
  [[40, 40], [140, 66], [204, 84]],                      // over to Sikes
  [[-20, 60], [-80, 150], [-124, 214]],                  // down to Fort Hill
  [[-40, 140], [-200, 142], [-350, 138], [-418, 128]],   // Fort Hill St to the stadium
  [[10, -220], [4, -330], [8, -420], [30, -500]],        // College Ave sidewalk
  [[140, 390], [300, 405], [455, 420]],                  // out to Hendrix
  [[90, 100], [131, 185]],                               // amphitheater cut-through
];

export function makeGrounds(scene, mats) {
  const group = new THREE.Group();
  group.name = 'grounds';

  /* Anything tagged `stylized` is swapped out when the satellite imagery is
     on — the real pavement is in the photo. */
  const styled = m => { m.userData.stylized = true; return m; };

  const pathMat = new THREE.MeshStandardMaterial({ map: tex.concrete, roughness: .96 });
  const roadMat = new THREE.MeshStandardMaterial({ map: tex.asphalt, roughness: .98 });
  const lawnMat = new THREE.MeshStandardMaterial({
    map: tex.lawn, roughness: 1, transparent: true, depthWrite: false,
  });
  const plazaMat = new THREE.MeshStandardMaterial({ map: tex.stone, roughness: .9 });

  // Bowman Field — the big lawn northeast of Tillman, feathered at the edges.
  const bowman = styled(slab(240, 165, lawnMat, GEO.bowman.x, GEO.bowman.z, 0.05));
  bowman.renderOrder = -1;
  group.add(bowman);

  // Plaza at the foot of the tower, facing Bowman.
  group.add(styled(slab(100, 30, plazaMat, 0, -32, 0.07)));

  // Real street network, from OpenStreetMap centerlines. Segments are clipped
  // where the flat town ends and the foothills begin (the ribbons are flat).
  ROADS.forEach(({ pts }) => {
    const flat = pts.filter(([x, z]) => Math.hypot(x + 170, z) < 1100);
    if (flat.length < 2) return;
    group.add(styled(ribbon(flat.map(([x, z]) => V(x, z)), 11, roadMat, 0.05)));
  });

  // Sidewalks through the core.
  WALKS.forEach(w => group.add(styled(ribbon(w.map(([x, z]) => V(x, z)), 6, pathMat, 0.09))));

  // Reflection Pond, running north from Cooper Library toward campus.
  const PX = GEO.pond.x, PZ = GEO.pond.z, PW = 46, PD = 104;
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.stone, roughness: .88 });

  const basin = new THREE.Mesh(
    new THREE.BoxGeometry(PW, 2, PD),
    new THREE.MeshStandardMaterial({ color: 0x243036, roughness: .95 })
  );
  basin.position.set(PX, -0.9, PZ);
  basin.receiveShadow = true;
  group.add(basin);

  const pond = makeWater(PW - 1, PD - 1);
  pond.position.set(PX, 0.55, PZ);
  group.add(pond);

  // stone rim: four coping walls, not a solid slab over the water
  const rim = 4, rimH = 1.4;
  [[PW + rim * 2, rim, 0, PD / 2 + rim / 2], [PW + rim * 2, rim, 0, -(PD / 2 + rim / 2)],
   [rim, PD, PW / 2 + rim / 2, 0], [rim, PD, -(PW / 2 + rim / 2), 0]].forEach(([w, d, dx, dz]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, rimH, d), stoneMat);
    m.position.set(PX + dx, 0.5, PZ + dz);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  });
  // paved terrace surrounding it
  group.add(styled(slab(PW + 36, PD + 30, stoneMat, PX, PZ, 0.04)));

  // Paw print stamped into the plaza.
  const paw = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshStandardMaterial({ map: tex.paw, transparent: true, roughness: .8 })
  );
  paw.rotation.x = -Math.PI / 2;
  paw.position.set(0, 0.24, -32);      // above the satellite tile plane
  group.add(paw);

  scene.add(group);
  return group;
}

/* ------------------------------------------------------------------ water */
const WATER_VERT = /* glsl */`
  varying vec2 vUv; varying vec3 vWorld;
  uniform float uTime;
  void main(){
    vUv = uv;
    vec3 p = position;
    p.y += sin(uv.x * 21.0 + uv.y * 13.0 + uTime * 1.2) * 0.09
         + sin(uv.x * -14.0 + uv.y * 26.0 - uTime * 0.9) * 0.06;
    vec4 w = modelMatrix * vec4(p,1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const WATER_FRAG = /* glsl */`
  varying vec2 vUv; varying vec3 vWorld;
  uniform float uTime; uniform vec3 uDeep, uShallow, uSky, uSunDir, uSunColor;
  void main(){
    vec3 viewDir = normalize(cameraPosition - vWorld);
    float w1 = sin((vUv.x * 38.0 + vUv.y * 21.0) + uTime * 1.35);
    float w2 = sin((vUv.x * -25.0 + vUv.y * 47.0) - uTime * 0.95);
    float w3 = sin((vUv.x * 71.0 - vUv.y * 12.0) + uTime * 2.1);
    vec3 n = normalize(vec3(w1 * 0.05 + w3 * 0.018, 1.0, w2 * 0.05 - w1 * 0.02));
    float fres = pow(1.0 - max(dot(viewDir, n), 0.0), 3.5);
    vec3 col = mix(uDeep, uShallow, smoothstep(0.0, 1.0, vUv.y * 0.5 + 0.25));
    col = mix(col, uSky, clamp(fres * 1.2, 0.0, 0.9));
    vec3 h = normalize(normalize(uSunDir) + viewDir);
    col += uSunColor * pow(max(dot(n, h), 0.0), 48.0) * 0.55;
    gl_FragColor = vec4(col, 0.94);
  }`;

export function makeWater(w, d) {
  const geo = new THREE.PlaneGeometry(w, d, 90, 46);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0x1d4257) },
      uShallow: { value: new THREE.Color(0x357a8a) },
      uSky: { value: new THREE.Color(0x9cc4ea) },
      uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.2) },
      uSunColor: { value: new THREE.Color(0xfff6e2) },
    },
  });
  const m = new THREE.Mesh(geo, mat);
  m.userData.water = true;
  return m;
}
