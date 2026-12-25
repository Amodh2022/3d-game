// Loads the fighters written by tools/bake.py. Geometry only: skinning is driven by rig.js.
import * as THREE from './three.js';

/** Undo the steps (each number is the change from the row above), scale, and add a constant last column if asked. */
function column(steps, k, Type, { scale = 1, unit = false, pad } = {}) {
  const n = steps.length / k, w = pad === undefined ? k : k + 1, out = new Type(n * w), now = new Array(k).fill(0);
  for (let i = 0, s = 0, o = 0; i < n; i++, o += w) { for (let c = 0; c < k; c++) out[o + c] = (now[c] += steps[s++]) * scale; if (pad !== undefined) out[o + k] = pad; }
  return new THREE.BufferAttribute(out, w, unit);
}
export async function loadModel(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); const m = await r.json(), scale = 1 / 20000;
  const parts = m.parts.map(p => {
    const g = new THREE.BufferGeometry(), face = Object.keys(p.face);
    g.setAttribute('position', column(p.position, 3, Float32Array, { scale })); g.setAttribute('normal', column(p.normal, 3, Int8Array, { unit: true, pad: 0 })); g.setAttribute('uv', column(p.uv, 2, Float32Array, { scale }));
    g.setAttribute('skinIndex', column(p.bone, 4, Uint8Array)); g.setAttribute('skinWeight', column(p.weight, 4, Uint8Array, { unit: true })); if (p.color) g.setAttribute('color', column(p.color, 3, Uint8Array, { unit: true, pad: 255 }));
    g.setIndex(column(p.index, 1, p.position.length / 3 > 65535 ? Uint32Array : Uint16Array)); if (face.length) { g.morphAttributes.position = face.map(f => column(p.face[f], 3, Float32Array, { scale })); g.morphTargetsRelative = true; }
    return { name: p.name, geometry: g, material: p.material, morphs: face };
  });
  return { parts, bones: m.bones, joints: m.joints, height: m.height };
}
const cache = new Map(), loader = new THREE.TextureLoader(), waiting = new Set();
/** Resolves once every texture asked for so far has arrived or failed. */
export const texturesReady = () => Promise.all(waiting);
export function texture(url, color = true) {
  if (!cache.has(url)) { let t; const w = new Promise(done => { t = loader.load(url, done, undefined, done); }).then(() => waiting.delete(w)); waiting.add(w); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; cache.set(url, t); }
  return cache.get(url);
}
