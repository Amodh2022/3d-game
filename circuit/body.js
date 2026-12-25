// A fighter you can see: skinned parts, their materials, and the uniforms fights play with (sweat, flash, aura).
import * as THREE from './three.js';
import { loadModel, texture } from './model.js';
import { Rig } from './rig.js';

export const LOOK = { rimA: { value: new THREE.Color(1, .6, .3) }, rimB: { value: new THREE.Color(.3, .5, 1) }, rimDir: { value: new THREE.Vector3(1, .4, -1).normalize() } };
const models = new Map();
export const loadFighter = id => { if (!models.has(id)) models.set(id, loadModel(`cast/${id}.json`).catch(e => { models.delete(id); throw e; })); return models.get(id); };

function material(m, u, tint) {
  const hair = m.kind === 'hair' || m.kind === 'lash', M = new THREE.MeshStandardMaterial({ roughness: m.rough, metalness: m.metal || 0, side: m.two ? THREE.DoubleSide : THREE.FrontSide, vertexColors: !!(m.color || m.kind === 'skin'), envMapIntensity: m.kind === 'eye' ? 1.6 : .8 });
  if (m.map) M.map = texture('cast/' + m.map); if (m.normal) { M.normalMap = texture('cast/' + m.normal, false); M.normalScale.set(.9, .9); }
  if (hair) { M.alphaTest = m.kind === 'hair' ? .36 : .25; M.alphaToCoverage = true; M.roughness = .46; M.shadowSide = THREE.DoubleSide; } if (tint) M.color.set(tint);
  const own = m.color ? { cBase: { value: new THREE.Color(m.color) }, cTrim: { value: new THREE.Color(m.trim || m.color) }, cSide: { value: new THREE.Color(m.stripe || m.color) } } : {};
  M.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, LOOK, own);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 rimA, rimB, rimDir, aura; uniform float sweat, flash, auraK, time; ${m.color ? 'uniform vec3 cBase, cTrim, cSide;' : ''}`);
    if (m.color) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `float w = fwidth(vColor.r) + 1e-4, q = fwidth(vColor.g) + 1e-4;
      diffuseColor.rgb = mix(cBase, cSide, smoothstep(.93 - q, .93 + q, vColor.g)); diffuseColor.rgb = mix(cTrim, diffuseColor.rgb, smoothstep(${(m.trimw || .14).toFixed(3)} - w, ${(m.trimw || .14).toFixed(3)} + w, vColor.r));`);
    if (m.kind === 'skin') s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= mix(vec3(1.), vec3(vColor.r, pow(vColor.g, 1.25), pow(vColor.b, 1.35)), 1.);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .27, sweat * (.55 + .45 * sin(vMapUv.x * 90.) * sin(vMapUv.y * 74.)));');
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      { float lum = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); outgoingLight *= lum > .62 ? (.62 + .3 * (1. - exp(-(lum - .62) / .3))) / lum : 1.; } // pale cloth stays cloth instead of glowing
      vec3 V_ = normalize(vViewPosition); float fr = pow(1. - clamp(dot(normal, V_), 0., 1.), 3.); vec3 wn = inverseTransformDirection(normal, viewMatrix);
      float sideK = dot(wn, rimDir); outgoingLight += (rimA * smoothstep(-.1, .9, sideK) + rimB * smoothstep(-.1, .9, -sideK)) * fr * ${m.kind === 'skin' ? '1.5' : hair ? '.5' : '.9'} * (.4 + .6 * smoothstep(-.6, .4, wn.y));
      ${m.kind === 'skin' ? 'outgoingLight += diffuseColor.rgb * vec3(.5, .1, .05) * (.25 + fr) * .35;' : ''}
      outgoingLight += aura * auraK * (fr * 2.4 + .06) * (.75 + .25 * sin(time * 18. + vViewPosition.y * 14.)); outgoingLight = mix(outgoingLight, vec3(2.2, 1.9, 1.5), flash * (.06 + 1.1 * fr));
      #include <opaque_fragment>`);
  };
  M.customProgramCacheKey = () => m.kind + (m.color ? 'c' + (m.trimw || .14) : '') + (hair ? 'h' : ''); return M;
}
export class Body {
  constructor(scene, model, { mirror = false, tint } = {}) {
    this.scene = scene; this.rig = new Rig(model); this.group = new THREE.Group(); this.u = { sweat: { value: .15 }, flash: { value: 0 }, aura: { value: new THREE.Color(1, .3, .05) }, auraK: { value: 0 }, time: { value: 0 } };
    const bones = model.bones.map(() => new THREE.Bone()), sk = this.skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), rig = this.rig;
    sk.update = function () { this.boneMatrices.set(rig.mats); if (this.boneTexture) this.boneTexture.needsUpdate = true; };
    this.meshes = model.parts.map(p => { const o = new THREE.SkinnedMesh(p.geometry, material(p.material, this.u, p.material.kind === 'cloth' && tint && (p.material.color || p.name === 'outfit') ? tint : null)); o.bind(sk, new THREE.Matrix4()); o.frustumCulled = false; o.castShadow = p.material.kind !== 'lash'; o.receiveShadow = true; o.morphNames = p.morphs; if (p.name === 'teeth') o.castShadow = false; this.group.add(o); return o; });
    scene.add(this.group); this.face = { open: 0, pain: 0, yell: 0, blink: 0 }; this.nextBlink = 2;
  }
  /** Ease the face and hands towards a mood: { open, pain, yell, blink }. */
  mood(want, dt) { const k = 1 - Math.exp(-dt * 16); for (const n in this.face) this.face[n] += ((want[n] || 0) - this.face[n]) * k; for (const m of this.meshes) if (m.morphTargetInfluences) m.morphNames.forEach((n, i) => { m.morphTargetInfluences[i] = this.face[n] || 0; }); }
  dispose() { this.scene.remove(this.group); this.meshes.forEach(m => m.material.dispose()); this.skeleton.dispose(); }
}
