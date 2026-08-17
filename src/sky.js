// Sky dome, sun/moon rig and the day-night lighting model.
import * as THREE from 'three';

const SKY_VERT = /* glsl */`
  varying vec3 vWorld;
  void main(){
    vWorld = (modelMatrix * vec4(position,1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
  }`;

const SKY_FRAG = /* glsl */`
  varying vec3 vWorld;
  uniform vec3 uTop, uMid, uBottom, uSunDir, uSunColor, uCloudLit, uCloudDark;
  uniform float uNight, uTime, uCloudAmt;

  // cheap hash-based starfield
  float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }

  float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p){
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * vnoise(p); p *= 2.07; a *= 0.5; }
    return v;
  }

  void main(){
    vec3 dir = normalize(vWorld);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uBottom, uMid, smoothstep(0.42, 0.55, h));
    col = mix(col, uTop, smoothstep(0.54, 0.92, h));

    // sun glow + disc
    float d = max(dot(dir, normalize(uSunDir)), 0.0);
    col += uSunColor * pow(d, 220.0) * 3.2;            // disc
    col += uSunColor * pow(d, 17.0) * 0.32;            // bloom
    col += uSunColor * pow(d, 2.0) * 0.05;             // haze

    // drifting cloud deck, projected onto a plane above the horizon
    if (dir.y > 0.015 && uCloudAmt > 0.001) {
      vec2 cp = dir.xz / max(dir.y, 0.075) * 1.15 + vec2(uTime * 0.006, uTime * 0.0022);
      float n = fbm(cp);
      float detail = fbm(cp * 2.6 + 11.0);
      float mass = n * 0.72 + detail * 0.28;
      float cover = smoothstep(0.44, 0.72, mass);
      cover *= smoothstep(0.02, 0.16, dir.y) * uCloudAmt;
      float lit = smoothstep(0.44, 0.86, mass);       // sunlit tops vs shaded base
      vec3 cloud = mix(uCloudDark, uCloudLit, lit);
      cloud += uSunColor * pow(max(dot(dir, normalize(uSunDir)), 0.0), 6.0) * 0.35;
      col = mix(col, cloud, clamp(cover, 0.0, 0.94));
    }

    // stars, only when the sun is down and only above the horizon
    if (uNight > 0.01 && dir.y > 0.0) {
      vec3 q = floor(dir * 260.0);
      float s = hash(q);
      float star = smoothstep(0.9975, 1.0, s) * uNight * (0.4 + 0.6 * hash(q + 3.1));
      col += vec3(star) * smoothstep(0.02, 0.4, dir.y);
    }
    gl_FragColor = vec4(col, 1.0);
  }`;

// Keyframed sky palettes across the 24h clock.
const KEYS = [
  { t: 0.0,  top: 0x05070f, mid: 0x0a0f1e, bot: 0x141a2c, sun: 0x1a2540, amb: 0x1b2338, int: 0.05, ambI: 0.22, fog: 0x0d1220 },
  { t: 5.2,  top: 0x14203c, mid: 0x35405f, bot: 0x6a5a63, sun: 0x6a5a70, amb: 0x3a4260, int: 0.12, ambI: 0.34, fog: 0x4a4a5c },
  { t: 6.6,  top: 0x2c5f9e, mid: 0x8b7fa6, bot: 0xe0834a, sun: 0xff9a52, amb: 0x8a7f8e, int: 0.85, ambI: 0.5,  fog: 0xd0a184 },
  { t: 9.0,  top: 0x2f74c8, mid: 0x7fb0e2, bot: 0xc4dcf2, sun: 0xfff3dd, amb: 0x9dbbdc, int: 1.6,  ambI: 0.62, fog: 0xc8dcee },
  { t: 13.0, top: 0x2a6fd0, mid: 0x74a9e6, bot: 0xd2e4f5, sun: 0xfffaf0, amb: 0xa8c4e4, int: 2.0,  ambI: 0.72, fog: 0xd4e5f4 },
  { t: 17.0, top: 0x2f6ec2, mid: 0x86aede, bot: 0xdcd2c2, sun: 0xfff0d2, amb: 0xa6bcd6, int: 1.5,  ambI: 0.6,  fog: 0xd8d8d2 },
  { t: 19.2, top: 0x24406f, mid: 0x8a5f7c, bot: 0xf07a3a, sun: 0xff8a3c, amb: 0x7d6478, int: 0.8,  ambI: 0.45, fog: 0xd08b62 },
  { t: 20.6, top: 0x0b1330, mid: 0x2a2a55, bot: 0x6e3a55, sun: 0x8a4a5a, amb: 0x39355c, int: 0.18, ambI: 0.3,  fog: 0x3c3050 },
  { t: 24.0, top: 0x05070f, mid: 0x0a0f1e, bot: 0x141a2c, sun: 0x1a2540, amb: 0x1b2338, int: 0.05, ambI: 0.22, fog: 0x0d1220 },
];

const cA = new THREE.Color(), cB = new THREE.Color();
function sample(t) {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].t < t) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const f = THREE.MathUtils.clamp((t - a.t) / (b.t - a.t), 0, 1);
  const mix = (ka, kb) => cA.setHex(ka).lerp(cB.setHex(kb), f).clone();
  return {
    top: mix(a.top, b.top), mid: mix(a.mid, b.mid), bot: mix(a.bot, b.bot),
    sun: mix(a.sun, b.sun), amb: mix(a.amb, b.amb), fog: mix(a.fog, b.fog),
    int: THREE.MathUtils.lerp(a.int, b.int, f),
    ambI: THREE.MathUtils.lerp(a.ambI, b.ambI, f),
  };
}

export class Sky {
  constructor(scene, radius = 4200) {
    this.scene = scene;
    this.uniforms = {
      uTop: { value: new THREE.Color(0x2a6fd0) },
      uMid: { value: new THREE.Color(0x74a9e6) },
      uBottom: { value: new THREE.Color(0xd2e4f5) },
      uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.2) },
      uSunColor: { value: new THREE.Color(0xfffaf0) },
      uNight: { value: 0 },
      uTime: { value: 0 },
      uCloudAmt: { value: 0.72 },
      uCloudLit: { value: new THREE.Color(0xffffff) },
      uCloudDark: { value: new THREE.Color(0xa9b4c4) },
    };
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 48, 32),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
        uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      })
    );
    this.dome.frustumCulled = false;
    scene.add(this.dome);

    // key light (sun/moon) with a shadow camera sized to the core of campus
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true;
    const s = this.sun.shadow;
    s.mapSize.set(4096, 4096);
    s.camera.near = 20; s.camera.far = 2400;
    s.camera.left = -820; s.camera.right = 820;
    s.camera.top = 820; s.camera.bottom = -820;
    s.bias = -0.0007; s.normalBias = 0.9;
    scene.add(this.sun, this.sun.target);

    this.hemi = new THREE.HemisphereLight(0xbdd7f2, 0x4a5a3a, 0.7);
    scene.add(this.hemi);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.25);
    scene.add(this.ambient);

    scene.fog = new THREE.Fog(0xd4e5f4, 500, 3000);
    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(46, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xf2f0e4, fog: false })
    );
    scene.add(this.moon);

    this.time = 14;
    this.set(14);
  }

  /** Fraction of "nightness", 0 at midday and 1 in the small hours. */
  get night() { return this.uniforms.uNight.value; }

  /** Drift the cloud deck. */
  update(t) { this.uniforms.uTime.value = t; }

  set(hour) {
    this.time = ((hour % 24) + 24) % 24;
    const k = sample(this.time);

    // Sun tracks an arc: up at noon, below the horizon after ~19:30.
    const ang = ((this.time - 6) / 12) * Math.PI;        // 0 at 06:00, PI at 18:00
    // Bias the arc toward +Z so the principal facades — Tillman's front, the
    // library, Fort Hill's portico — catch light instead of sitting in shade.
    const dir = new THREE.Vector3(Math.cos(ang) * 0.72, Math.sin(ang), 0.38).normalize();
    this.uniforms.uSunDir.value.copy(dir);
    this.uniforms.uSunColor.value.copy(k.sun);
    this.uniforms.uTop.value.copy(k.top);
    this.uniforms.uMid.value.copy(k.mid);
    this.uniforms.uBottom.value.copy(k.bot);

    const nightness = THREE.MathUtils.clamp(1 - Math.max(dir.y, 0) * 4.2, 0, 1);
    this.uniforms.uNight.value = nightness;

    // At night the key light becomes a cool moon coming from the opposite side.
    const lightDir = dir.y > 0.02 ? dir : dir.clone().multiplyScalar(-1);
    this.sun.position.copy(lightDir).multiplyScalar(900).add(new THREE.Vector3(-170, 0, 0));
    this.sun.target.position.set(-170, 0, 0);
    this.sun.target.updateMatrixWorld();
    this.sun.color.copy(dir.y > 0.02 ? k.sun : new THREE.Color(0x9fb4dd));
    this.sun.intensity = dir.y > 0.02 ? k.int : 0.22;

    this.moon.position.copy(dir).multiplyScalar(-2600);
    this.moon.visible = nightness > 0.25;
    this.moon.material.color.setHex(0xf2f0e4).multiplyScalar(0.4 + nightness * 0.6);

    // clouds pick up the sky's own light: white at noon, fired at dusk, slate at night
    this.uniforms.uCloudLit.value.copy(k.sun).lerp(new THREE.Color(0xffffff), 0.45)
      .multiplyScalar(1 - nightness * 0.72);
    this.uniforms.uCloudDark.value.copy(k.mid).lerp(new THREE.Color(0x6f7a8c), 0.5)
      .multiplyScalar(1 - nightness * 0.6);

    this.hemi.color.copy(k.mid); this.hemi.groundColor.copy(k.amb);
    this.hemi.intensity = 0.28 + (1 - nightness) * 0.55;
    this.ambient.intensity = k.ambI * (0.72 + (1 - nightness) * 0.28);

    this.scene.fog.color.copy(k.fog);
    this.scene.fog.near = 400 + (1 - nightness) * 260;
    this.scene.fog.far = 2200 + (1 - nightness) * 1400;
    return this;
  }
}
