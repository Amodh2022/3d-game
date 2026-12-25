import * as THREE from './three.js';

export class Fx {
  constructor(scene) {
    this.scene = scene; this.live = []; this.bits = [];
    this.streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 260); this.streaks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(780), 3); this.streaks.frustumCulled = false; scene.add(this.streaks);
    this.burstMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { u: { value: 0 }, c: { value: new THREE.Color() }, seed: { value: 0 }, kind: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float u, seed, kind; uniform vec3 c; float h(float x){ return fract(sin(x * 91.7 + seed) * 4375.5); }
        void main(){ float r = length(v), a = atan(v.y, v.x) / 6.2832 + .5, al;
          if (kind < .5) { float n = 15., i = floor(a * n), w = abs(fract(a * n) - .5) * 2., L = (.3 + .7 * h(i)) * (.35 + u); al = step(w, 1. - r / L) * step(u * .75 * L, r); al = max(al * .9, exp(-r * r * 38.) * (1. - u) * 1.4); }
          else { float R = .12 + .8 * sqrt(u); al = smoothstep(.09 * (1. - u), 0., abs(r - R)) * .7; }
          gl_FragColor = vec4(mix(c, vec3(1.), .7 * (1. - u) * (1. - r * .6)), al * (1. - u * u));
          #include <colorspace_fragment>
        }` });
  }
  burst(p, size, color, kind = 0, life = 0.2) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.burstMat()); m.position.copy(p); m.scale.setScalar(size); m.renderOrder = 5; m.material.uniforms.c.value.set(color); m.material.uniforms.seed.value = Math.random() * 50; m.material.uniforms.kind.value = kind; this.scene.add(m); this.live.push({ m, t: 0, life }); }
  spray(p, n, color, dir, speed = 5, size = 0.02, life = 0.45, g = 9) {
    for (let i = 0; i < n; i++) { if (this.bits.length > 250) this.bits.shift(); const v = new THREE.Vector3((Math.random() - 0.5), (Math.random() - 0.3), (Math.random() - 0.5)).multiplyScalar(speed).addScaledVector(dir, speed * (0.3 + Math.random() * 0.8)); this.bits.push({ p: p.clone(), v, t: 0, life: life * (0.5 + Math.random()), size: size * (0.6 + Math.random()), g, c: new THREE.Color(color) }); }
  }
  update(dt, cam) {
    this.live = this.live.filter(e => { e.t += dt; const u = e.t / e.life; if (u >= 1) { e.m.removeFromParent(); e.m.geometry.dispose(); e.m.material.dispose(); return false; } e.m.material.uniforms.u.value = u; e.m.quaternion.copy(cam.quaternion); return true; });
    this.bits = this.bits.filter(b => (b.t += dt) < b.life);
    this.bits.forEach((b, i) => { b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.01) { b.p.y = 0.01; b.v.multiplyScalar(0.3); } const k = b.size * (1 - b.t / b.life), l = Math.max(k, Math.min(0.3, b.v.length() * 0.022)); Q.setFromUnitVectors(X, V.copy(b.v).normalize()); this.streaks.setMatrixAt(i, M.compose(b.p, Q, V.set(l, k, k))); this.streaks.setColorAt(i, b.c); });
    this.streaks.count = this.bits.length; this.streaks.instanceMatrix.needsUpdate = this.streaks.instanceColor.needsUpdate = true;
  }
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
