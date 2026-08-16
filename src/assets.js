// Procedural canvas textures + shared materials.
// Everything is generated at runtime so the app has zero binary dependencies.
import * as THREE from 'three';

export const PALETTE = {
  orange:   0xF66733,  // Clemson Orange
  regalia:  0x522D80,  // Regalia purple
  brick:    0x9C4A33,
  brickDk:  0x7A3626,
  trim:     0xF2EDE1,
  stone:    0xCFC7B6,
  slate:    0x4A4E57,
  grass:    0x3E7A34,
  turf:     0x2F7A2B,
  path:     0xBFB49C,
  water:    0x2C5A6E,
  bark:     0x5A4432,
  leaf:     0x2F6B2C,
};

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function finish(c, repeat = [1, 1], aniso = 8) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------ brick */
export function brickTexture(base = '#9c4a33', mortar = '#d8cfc0') {
  const [c, g] = canvas(256, 256);
  g.fillStyle = mortar; g.fillRect(0, 0, 256, 256);
  const bw = 64, bh = 26;
  for (let row = 0, y = 0; y < 256; y += bh, row++) {
    const off = (row % 2) * (bw / 2);
    for (let x = -bw; x < 256 + bw; x += bw) {
      const jitter = (Math.random() - 0.5) * 22;
      g.fillStyle = shade(base, jitter);
      g.fillRect(x + off + 1.5, y + 1.5, bw - 3, bh - 3);
    }
  }
  // grit
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.09})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1.6, 1.6);
  }
  return c;
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp255((n >> 16) + amt), gg = clamp255(((n >> 8) & 255) + amt), b = clamp255((n & 255) + amt);
  return `rgb(${r},${gg},${b})`;
}
const clamp255 = v => Math.max(0, Math.min(255, Math.round(v)));

/* ------------------------------------------------------------------ misc */
export function noiseTexture(base, amount, size = 128) {
  const [c, g] = canvas(size, size);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size * 0.55; i++) {
    const a = (Math.random() - 0.5) * amount;
    g.fillStyle = a > 0 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${-a})`;
    g.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  return c;
}

export function grassTexture() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#3f7c35'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    const t = Math.random();
    g.strokeStyle = t > .6 ? 'rgba(120,180,80,.5)' : t > .3 ? 'rgba(30,80,26,.5)' : 'rgba(80,140,60,.4)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - .5) * 3, y - 3 - Math.random() * 3); g.stroke();
  }
  return c;
}

export function shingleTexture(base = '#4a4e57') {
  const [c, g] = canvas(128, 128);
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    for (let x = ((y / 16) % 2) * 12; x < 128; x += 24) {
      g.fillStyle = shade(base, (Math.random() - .5) * 26);
      g.fillRect(x + 1, y + 1, 22, 14);
    }
  }
  return c;
}

/* ---------------------------------------------------- windows (emissive) */
/* Individual sashes on a transparent field, so the wall behind shows between
   them. `lit` variant is used as the emissive map after dark. */
export function windowStripTexture(cols, rows, lit = false) {
  const [c, g] = canvas(cols * 32, rows * 32);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const ox = x * 32 + 7, oy = y * 32 + 5, w = 18, h = 22;
      const on = lit && Math.random() > 0.42;
      if (lit && !on) continue;                     // dark rooms stay unlit
      g.fillStyle = on
        ? `rgb(255,${210 + Math.random() * 40 | 0},${150 + Math.random() * 60 | 0})`
        : `rgb(${18 + Math.random() * 14 | 0},${28 + Math.random() * 16 | 0},${42 + Math.random() * 18 | 0})`;
      g.fillRect(ox, oy, w, h);
      if (!lit) {
        g.strokeStyle = 'rgba(236,231,216,.95)'; g.lineWidth = 3;
        g.strokeRect(ox - 1.5, oy - 1.5, w + 3, h + 3);
        g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(ox + w / 2, oy); g.lineTo(ox + w / 2, oy + h);
        g.moveTo(ox, oy + h / 2); g.lineTo(ox + w, oy + h / 2); g.stroke();
      }
    }
  }
  return c;
}

/* -------------------------------------------------------------- text art */
export function textTexture(text, opts = {}) {
  const {
    w = 1024, h = 256, bg = 'transparent', color = '#F2EDE1',
    font = '700 150px Helvetica,Arial,sans-serif', letterSpacing = '0.14em',
    stroke = null, strokeWidth = 8,
  } = opts;
  const [c, g] = canvas(w, h);
  if (bg !== 'transparent') { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  if ('letterSpacing' in g) g.letterSpacing = letterSpacing;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // shrink to fit rather than running off the edge of the canvas
  let size = parseInt(font.match(/(\d+)px/)[1], 10);
  const maxW = w * 0.92;
  do {
    g.font = font.replace(/\d+px/, size + 'px');
    if (g.measureText(text).width <= maxW) break;
    size -= 4;
  } while (size > 12);
  if (stroke) { g.lineWidth = strokeWidth; g.strokeStyle = stroke; g.strokeText(text, w / 2, h / 2 + 4); }
  g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 4);
  return c;
}

/* ---------------------------------------------------------- football field */
export function fieldTexture() {
  const W = 2048, H = 1100;
  const [c, g] = canvas(W, H);
  // alternating mow stripes down the length
  const mx = 60, my = 120;                 // margins
  g.fillStyle = '#2c6b28'; g.fillRect(0, 0, W, H);
  const fieldW = W - mx * 2, fieldH = H - my * 2;
  for (let i = 0; i < 12; i++) {
    g.fillStyle = i % 2 ? '#2f7a2b' : '#276322';
    g.fillRect(mx + (fieldW / 12) * i, my, fieldW / 12 + 1, fieldH);
  }
  // end zones — orange, the way Death Valley paints them
  const ezW = fieldW * (10 / 120);
  g.fillStyle = '#F66733';
  g.fillRect(mx, my, ezW, fieldH);
  g.fillRect(mx + fieldW - ezW, my, ezW, fieldH);

  // yard lines every 5 yards across the 100-yard field
  const playW = fieldW - ezW * 2;
  g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 5;
  for (let yd = 0; yd <= 100; yd += 5) {
    const x = mx + ezW + (playW * yd) / 100;
    g.beginPath(); g.moveTo(x, my); g.lineTo(x, my + fieldH); g.stroke();
  }
  g.lineWidth = 6;
  g.strokeRect(mx, my, fieldW, fieldH);

  // hash marks
  g.lineWidth = 3;
  for (let yd = 1; yd < 100; yd++) {
    const x = mx + ezW + (playW * yd) / 100;
    [0.36, 0.64].forEach(f => {
      const y = my + fieldH * f;
      g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x, y + 9); g.stroke();
    });
  }

  // yard numbers
  g.fillStyle = 'rgba(255,255,255,.95)';
  g.font = '700 62px Helvetica,Arial,sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let yd = 10; yd <= 90; yd += 10) {
    const label = String(yd <= 50 ? yd : 100 - yd);
    const x = mx + ezW + (playW * yd) / 100;
    [my + 96, my + fieldH - 96].forEach((y, i) => {
      g.save(); g.translate(x, y); g.rotate(i ? -Math.PI / 2 : Math.PI / 2);
      g.fillText(label, 0, 0); g.restore();
    });
  }

  // end zone wordmarks
  g.fillStyle = '#ffffff';
  g.font = '800 86px Helvetica,Arial,sans-serif';
  if ('letterSpacing' in g) g.letterSpacing = '0.2em';
  [[mx + ezW / 2, Math.PI / 2], [mx + fieldW - ezW / 2, -Math.PI / 2]].forEach(([x, rot]) => {
    g.save(); g.translate(x, my + fieldH / 2); g.rotate(rot);
    g.fillText('CLEMSON', 0, 0); g.restore();
  });
  if ('letterSpacing' in g) g.letterSpacing = '0px';

  // midfield paw
  drawPaw(g, W / 2, H / 2, 150, -0.42, '#F66733', 'rgba(255,255,255,.9)');
  return c;
}

/** The Clemson paw: one big pad plus four toes, canted to the right. */
export function drawPaw(g, cx, cy, size, rot, fill, outline) {
  g.save();
  g.translate(cx, cy); g.rotate(rot); g.scale(size / 100, size / 100);
  g.fillStyle = fill;
  if (outline) { g.strokeStyle = outline; g.lineWidth = 5; }
  const ell = (x, y, rx, ry, r) => {
    g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, Math.PI * 2); g.fill();
    if (outline) g.stroke();
  };
  ell(0, 22, 44, 40, 0);                    // pad
  ell(-46, -30, 16, 22, -0.42);             // toes
  ell(-16, -48, 16, 24, -0.16);
  ell(18, -47, 16, 24, 0.16);
  ell(47, -27, 15, 20, 0.45);
  g.restore();
}

/* Mown lawn with soft edges, so the field reads as tended grass rather than a
   rectangle stamped on the ground. */
export function lawnTexture(stripes = 9) {
  const W = 1024, H = 768;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#4c8f3d'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.075)' : 'rgba(0,0,0,.055)';
    g.fillRect((W / stripes) * i, 0, W / stripes + 1, H);
  }
  for (let i = 0; i < 26000; i++) {
    g.fillStyle = Math.random() > .5 ? 'rgba(120,180,80,.16)' : 'rgba(28,74,24,.16)';
    g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }
  // feather the border into the surrounding ground
  g.globalCompositeOperation = 'destination-in';
  const fade = 90;
  const lg = g.createLinearGradient(0, 0, fade, 0);
  lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-out';
  const edge = (x, y, w, h, x0, y0, x1, y1) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
  };
  edge(0, 0, fade, H, 0, 0, fade, 0);
  edge(W - fade, 0, fade, H, W, 0, W - fade, 0);
  edge(0, 0, W, fade, 0, 0, 0, fade);
  edge(0, H - fade, W, fade, 0, H, 0, H - fade);
  g.globalCompositeOperation = 'source-over';
  return c;
}

/* Light-pole banner: orange field, paw, wordmark. */
export function bannerTexture() {
  const [c, g] = canvas(128, 320);
  g.fillStyle = '#F66733'; g.fillRect(0, 0, 128, 320);
  g.fillStyle = '#522D80'; g.fillRect(0, 0, 128, 14); g.fillRect(0, 306, 128, 14);
  drawPaw(g, 64, 118, 78, -0.42, '#F7F3EA', null);
  g.fillStyle = '#F7F3EA';
  g.font = '700 27px Helvetica,Arial,sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if ('letterSpacing' in g) g.letterSpacing = '0.16em';
  g.fillText('CLEMSON', 64, 232);
  g.font = '700 17px Helvetica,Arial,sans-serif';
  g.fillText('TIGERS', 64, 266);
  return c;
}

export function pawTexture(fg = '#F66733', bg = 'transparent') {
  const [c, g] = canvas(512, 512);
  if (bg !== 'transparent') { g.fillStyle = bg; g.fillRect(0, 0, 512, 512); }
  drawPaw(g, 256, 275, 220, -0.42, fg, null);
  return c;
}

/* ------------------------------------------------------------ scoreboard */
export function scoreboardTexture(home = 'CLEMSON', away = 'VISITOR') {
  const [c, g] = canvas(1024, 512);
  g.fillStyle = '#0b0a10'; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = '#F66733'; g.lineWidth = 10; g.strokeRect(6, 6, 1012, 500);

  g.fillStyle = '#F66733';
  g.font = '800 66px Helvetica,Arial,sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(home, 250, 96);
  g.fillStyle = '#cfc8bb'; g.fillText(away, 774, 96);

  g.font = '800 190px Helvetica,Arial,sans-serif';
  g.fillStyle = '#ffb347'; g.fillText('35', 250, 250);
  g.fillStyle = '#ffb347'; g.fillText('10', 774, 250);

  g.font = '700 46px Helvetica,Arial,sans-serif';
  g.fillStyle = '#8f8a80';
  g.fillText('4TH', 250, 420);
  g.fillStyle = '#ffb347'; g.fillText('01:14', 512, 420);
  g.fillStyle = '#8f8a80'; g.fillText('1ST & 10', 774, 420);
  return c;
}

/* --------------------------------------------------------------- exports */
export const tex = {};

export function buildAssets() {
  tex.brick        = finish(brickTexture('#9c4a33'), [3, 2]);
  tex.brickTower   = finish(brickTexture('#9c4a33'), [2, 4]);
  tex.brickPale    = finish(brickTexture('#b0705a', '#e2dbcd'), [3, 2]);
  tex.grass        = finish(grassTexture(), [140, 140], 16);
  tex.turf         = finish(fieldTexture(), [1, 1], 16);
  tex.shingle      = finish(shingleTexture('#4a4e57'), [8, 4]);
  tex.shingleRed   = finish(shingleTexture('#6d3b2c'), [8, 4]);
  tex.concrete     = finish(noiseTexture('#b9b1a2', .16), [8, 8]);
  tex.stone        = finish(noiseTexture('#cfc7b6', .2), [4, 4]);
  tex.asphalt      = finish(noiseTexture('#3b3a38', .14), [20, 20]);
  tex.paw          = finish(pawTexture(), [1, 1]);
  tex.pawWhite     = finish(pawTexture('#ffffff'), [1, 1]);
  tex.scoreboard   = finish(scoreboardTexture(), [1, 1]);
  tex.lawn         = finish(lawnTexture(), [1, 1], 16);
  tex.banner       = finish(bannerTexture(), [1, 1]);
  tex.winDay       = finish(windowStripTexture(4, 4, false), [1, 1]);
  tex.winNight     = finish(windowStripTexture(4, 4, true), [1, 1]);
  return tex;
}

/* Building materials tile from geometry UVs (see buildings.js scaleBoxUV), so
   their maps are unit-repeat clones of the shared ground textures. */
function unit(t) {
  const c = t.clone();
  c.repeat.set(1, 1);
  c.needsUpdate = true;
  return c;
}

/* Shared materials — created lazily after buildAssets(). */
export function makeMaterials() {
  return {
    brick:    new THREE.MeshStandardMaterial({ map: unit(tex.brick), roughness: .93 }),
    brickTwr: new THREE.MeshStandardMaterial({ map: unit(tex.brickTower), roughness: .93 }),
    brickPale:new THREE.MeshStandardMaterial({ map: unit(tex.brickPale), roughness: .92 }),
    trim:     new THREE.MeshStandardMaterial({ color: PALETTE.trim, roughness: .68 }),
    stone:    new THREE.MeshStandardMaterial({ map: unit(tex.stone), roughness: .9 }),
    concrete: new THREE.MeshStandardMaterial({ map: unit(tex.concrete), roughness: .95 }),
    roof:     new THREE.MeshStandardMaterial({ map: unit(tex.shingle), roughness: .88 }),
    roofRed:  new THREE.MeshStandardMaterial({ map: unit(tex.shingleRed), roughness: .9 }),
    metal:    new THREE.MeshStandardMaterial({ color: 0x8d8d92, metalness: .85, roughness: .35 }),
    orange:   new THREE.MeshStandardMaterial({ color: PALETTE.orange, roughness: .6 }),
    regalia:  new THREE.MeshStandardMaterial({ color: PALETTE.regalia, roughness: .65 }),
    glass:    new THREE.MeshStandardMaterial({ color: 0x2c3947, metalness: .6, roughness: .12 }),
    window:   new THREE.MeshStandardMaterial({
                map: tex.winDay, emissiveMap: tex.winNight, emissive: 0xffffff,
                emissiveIntensity: 0, roughness: .35, metalness: .1,
                alphaTest: 0.4, side: THREE.DoubleSide }),
    bark:     new THREE.MeshStandardMaterial({ color: PALETTE.bark, roughness: 1 }),
    leaf:     new THREE.MeshStandardMaterial({ color: PALETTE.leaf, roughness: .95, flatShading: true }),
  };
}
