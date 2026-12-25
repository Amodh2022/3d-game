// Loads the fighters written by tools/bake.py. Geometry only: skinning is driven by rig.js.
import * as THREE from './three.js';

const TYPE = { 5120: Int8Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
export async function loadGLB(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`);
  const buf = await r.arrayBuffer(), dv = new DataView(buf), n = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))), base = 28 + n;
  const read = i => { const a = json.accessors[i], v = json.bufferViews[a.bufferView], k = SIZE[a.type]; return new THREE.BufferAttribute(new TYPE[a.componentType](buf, base + v.byteOffset, a.count * k), k, !!a.normalized); };
  const parts = json.meshes.map(m => {
    const p = m.primitives[0], g = new THREE.BufferGeometry(), at = p.attributes;
    g.setAttribute('position', read(at.POSITION)); g.setAttribute('normal', read(at.NORMAL)); g.setAttribute('uv', read(at.TEXCOORD_0)); g.setAttribute('skinIndex', read(at.JOINTS_0)); g.setAttribute('skinWeight', read(at.WEIGHTS_0));
    if (at.COLOR_0 !== undefined) g.setAttribute('color', read(at.COLOR_0));
    g.setIndex(read(p.indices)); if (p.targets) { g.morphAttributes.position = p.targets.map(t => read(t.POSITION)); g.morphTargetsRelative = true; }
    return { name: m.name, geometry: g, material: m.extras.material, morphs: m.extras.targetNames };
  });
  return { parts, bones: json.extras.bones, joints: json.extras.joints, height: json.extras.height };
}
const cache = new Map(), loader = new THREE.TextureLoader(), waiting = new Set();
/** Resolves once every texture asked for so far has arrived or failed. */
export const texturesReady = () => Promise.all(waiting);
export function texture(url, color = true) {
  if (!cache.has(url)) { let t; const w = new Promise(done => { t = loader.load(url, done, undefined, done); }).then(() => waiting.delete(w)); waiting.add(w); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; cache.set(url, t); }
  return cache.get(url);
}
