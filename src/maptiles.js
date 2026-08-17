// Real satellite imagery draped under the model — Esri World Imagery tiles,
// fetched on demand and laid out through the same projection the buildings
// use, so the model sits on an aerial photo of the actual campus.
import * as THREE from 'three';
import { ORIGIN, project } from './geo.js';

const TILE_URL = (z, y, x) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;

export const IMAGERY_CREDIT = 'Imagery © Esri, Maxar, Earthstar Geographics';

const ZOOM = 17;                      // ~0.25 m/px at this latitude
/* Coverage in scene meters. Everything built sits inside this box; beyond it
   the stylized ground and foothills take over. */
const EXTENT = { minX: -1150, maxX: 800, minZ: -800, maxZ: 800 };

const d2r = Math.PI / 180;

function lonToTileX(lon, z) { return ((lon + 180) / 360) * 2 ** z; }
function latToTileY(lat, z) {
  const s = Math.sin(lat * d2r);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z;
}
function tileXToLon(tx, z) { return (tx / 2 ** z) * 360 - 180; }
function tileYToLat(ty, z) {
  const n = Math.PI * (1 - 2 * ty / 2 ** z);
  return Math.atan(Math.sinh(n)) / d2r;
}

/**
 * Build the tile carpet. Tiles fade in as they arrive; a failed fetch just
 * leaves stylized ground showing through, so being offline degrades cleanly.
 */
export function makeSatellite(scene, y = 0.12) {
  const group = new THREE.Group();
  group.name = 'satellite';
  group.visible = false;
  scene.add(group);

  // scene-space corners -> lat/lon -> tile index range
  const latN = ORIGIN.lat - EXTENT.minZ / 110940;
  const latS = ORIGIN.lat - EXTENT.maxZ / 110940;
  const mLon = 111320 * Math.cos(ORIGIN.lat * d2r);
  const lonW = ORIGIN.lon + EXTENT.minX / mLon;
  const lonE = ORIGIN.lon + EXTENT.maxX / mLon;

  const x0 = Math.floor(lonToTileX(lonW, ZOOM)), x1 = Math.floor(lonToTileX(lonE, ZOOM));
  const y0 = Math.floor(latToTileY(latN, ZOOM)), y1 = Math.floor(latToTileY(latS, ZOOM));

  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  const meshes = [];

  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      // this tile's footprint in scene coordinates
      const [wx0, wz0] = project(tileYToLat(ty, ZOOM), tileXToLon(tx, ZOOM));       // NW corner
      const [wx1, wz1] = project(tileYToLat(ty + 1, ZOOM), tileXToLon(tx + 1, ZOOM)); // SE corner
      const w = wx1 - wx0, d = wz1 - wz0;

      const geo = new THREE.PlaneGeometry(w, d);
      geo.rotateX(-Math.PI / 2);
      // PlaneGeometry rotated flat has v increasing toward -z; flip so the
      // image's top edge lands on the tile's north edge.
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));

      const mat = new THREE.MeshStandardMaterial({
        color: 0x767b72, roughness: 1, transparent: true, opacity: 1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(wx0 + w / 2, y, wz0 + d / 2);
      mesh.receiveShadow = true;
      group.add(mesh);
      meshes.push({ mesh, tx, ty, loaded: false });
    }
  }

  let started = false;
  function load() {
    if (started) return;
    started = true;
    meshes.forEach(rec => {
      loader.load(TILE_URL(ZOOM, rec.ty, rec.tx), t => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        rec.mesh.material.map = t;
        rec.mesh.material.color.set(0xffffff);
        rec.mesh.material.needsUpdate = true;
        rec.loaded = true;
      }, undefined, () => { /* offline / blocked: keep the flat placeholder */ });
    });
  }

  return {
    group,
    load,
    setVisible(v) { if (v) load(); group.visible = v; },
    get tileCount() { return meshes.length; },
  };
}
