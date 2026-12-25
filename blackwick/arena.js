import * as THREE from './three.js';
import { WALL } from './fight.js';
import { LIGHT } from './body.js';

export const ARENAS = {
  bamboo: { place: 'Bamboo path', top: 0x3b7a63, low: 0xf6f0b4, disc: 0xfffde8, fog: 0xc9d491, floor: 0x5d6b3f, rim: 0xf4ffb8, foe: 0xff4b33, size: 0.3, bits: 'leaf', bit: 0x47682f },
  temple: { place: 'Snow temple', top: 0x3d4f9a, low: 0xffdbe6, disc: 0xffffff, fog: 0xc4bfe6, floor: 0xa3a6cc, rim: 0xffffff, foe: 0xe23a6e, size: 0.24, bits: 'snow', bit: 0xffffff },
  harbour: { place: 'Low tide', top: 0x0c5168, low: 0xffba8c, disc: 0xffefd2, fog: 0xe0a08c, floor: 0x5c4a55, rim: 0xffd9a8, foe: 0x20d3c2, size: 0.34, bits: 'mist', bit: 0xffe2c4 },
  gate: { place: 'Red gate', top: 0x6d0c1c, low: 0xff7a40, disc: 0xffe0a6, fog: 0xe0512f, floor: 0x6e2620, rim: 0xffd08a, foe: 0xf2ecff, size: 0.42, bits: 'ash', bit: 0x2a0a0c },
  forge: { place: 'Bell foundry', top: 0x17151d, low: 0xffa126, disc: 0xfff0b0, fog: 0xb85a1c, floor: 0x4a2c20, rim: 0xffc45a, foe: 0x7fd4ff, size: 0.2, bits: 'ember', bit: 0xffd35a },
  eclipse: { place: 'The last candle', top: 0x140a2a, low: 0xd1487f, disc: 0x08050d, corona: 1, fog: 0x7a2c68, floor: 0x40204a, rim: 0xffc4e4, foe: 0x7ff0ff, size: 0.3, bits: 'ember', bit: 0xffb7dc },
};

export class Arena {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group); scene.fog = new THREE.Fog(0, 9, 46);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.3); this.amb = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.0);
    Object.assign(this.sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 }); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.radius = 5; this.sun.shadow.bias = -0.002;
    scene.add(this.sun, this.sun.target, this.amb);
    this.dir = new THREE.Vector3(-0.1, 0.27, -1).normalize(); LIGHT.dir.value.copy(this.dir);
    const U = this.u = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, disc: { value: new THREE.Color() }, dir: { value: this.dir }, size: { value: 0.3 }, corona: { value: 0 }, t: { value: 0 } };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top, low, disc, dir; uniform float size, corona, t;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
        float fbm(vec2 p){ return .5 * n(p) + .25 * n(p * 2.1) + .125 * n(p * 4.3) + .06 * n(p * 9.); }
        void main(){
          vec3 v = normalize(d); float s = acos(clamp(dot(v, dir), -1., 1.)), a = atan(v.x, -v.z);
          vec3 c = mix(low, top, smoothstep(-.02, .75, v.y + s * .12));
          float cl = fbm(vec2(a * 3.2 + t * .012, v.y * 13.)); c = mix(c, mix(low, disc, .3 * (1. - corona)), smoothstep(.45, .8, cl) * .4 * smoothstep(.7, .05, v.y));
          float glow = exp(-max(s - size, 0.) * 3.4);
          if (corona > .5) {
            float r = atan(v.y - dir.y, v.x - dir.x), ray = .55 + .45 * n(vec2(r * 5., t * .25)) ;
            c += vec3(1., .82, .93) * exp(-max(s - size, 0.) * (9. + 7. * n(vec2(r * 9., 3.)))) * ray * 1.1; c = mix(c, disc, smoothstep(size + .004, size - .004, s));
          } else {
            c = mix(c, disc, glow * .6); float m = smoothstep(size + .005, size - .005, s);
            float crater = fbm(vec2(a, v.y) * 11.); c = mix(c, mix(disc, low, smoothstep(.42, .62, crater) * .3), m);
          }
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }` }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -2; scene.add(this.sky);
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial()); this.floor.receiveShadow = true; scene.add(this.floor);
    // Sheen: the light's path across the ground, broken up by grain
    this.sheen = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2).translate(0, 0.004, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, k: { value: 0.5 }, col: LIGHT.rim },
      vertexShader: 'varying vec3 p; void main(){ p = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
      fragmentShader: `varying vec3 p; uniform vec3 dir, col; uniform float k;
        float h(vec2 q){ return fract(sin(dot(q, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
        void main(){ vec3 N = normalize(vec3((n(p.xz * 5.) - .5) * .2 + (n(p.xz * 19.) - .5) * .1, 1., (n(p.xz * vec2(5., 11.) + 9.) - .5) * .28)); vec3 R = reflect(normalize(p - cameraPosition), N);
          float s = pow(max(dot(R, dir), 0.), 22.); gl_FragColor = vec4(col * s * k * smoothstep(26., 6., length(p.xz)), 1.); }` })); scene.add(this.sheen);
    const ring = (r, w, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b0810, transparent: true, opacity: o, depthWrite: false })); m.position.y = 0.006; scene.add(m); };
    ring(WALL + 0.55, 0.07, 0.6); ring(WALL + 0.38, 0.025, 0.45); ring(1.2, 0.03, 0.22);
    this.dark = new THREE.MeshBasicMaterial({ color: 0x0b0810 }); this.flameMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    // Candles round the ring
    this.flames = [];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.283, x = Math.sin(a) * (WALL + 1), z = Math.cos(a) * (WALL + 1); if (z > 1.6) continue;
      const h = 0.16 + ((i * 7) % 5) * 0.09, c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, h, 10).translate(0, h / 2, 0), this.dark); c.position.set(x, 0, z); scene.add(c);
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8).scale(1, 2.1, 1).translate(0, 0.075, 0), this.flameMat); f.position.set(x, h, z); scene.add(f); this.flames.push(f);
    }
    this.bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true }), 130); this.bits.frustumCulled = false; scene.add(this.bits);
    this.seed = Array.from({ length: 130 }, () => [Math.random(), Math.random(), Math.random(), Math.random()]);
  }

  load(id) {
    const A = this.a = ARENAS[id]; this.group.traverse(o => o.geometry?.dispose()); this.group.clear(); this.spin = [];
    for (const k of ['top', 'low', 'disc']) this.u[k].value.set(A[k]); this.u.size.value = A.size; this.u.corona.value = A.corona ? 1 : 0;
    this.scene.fog.color.set(A.fog); this.floor.material.color.set(A.floor); this.sun.color.set(A.rim); this.amb.color.set(A.low); this.amb.groundColor.set(A.fog); LIGHT.rim.value.set(A.rim);
    this.flameMat.color.set(A.rim); this.bits.material.color.set(A.bit); this.sheen.material.uniforms.k.value = id === 'harbour' ? 0.75 : id === 'temple' ? 0.22 : 0.34;
    let s = 5; const R = (a = 1, b) => { s = (s * 16807) % 2147483647; const u = s / 2147483647; return b === undefined ? u * a : a + u * (b - a); };
    const put = (geo, x, y, z, ry = 0, sc = 1, mat = this.dark, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(0, ry, rz); m.scale.setScalar(sc); this.group.add(m); return m; };
    const arc = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];         // a = 0 is straight behind the fight
    const box = (w, h, d, y = h / 2) => new THREE.BoxGeometry(w, h, d).translate(0, y, 0), tube = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n).translate(0, h / 2, 0);
    const flat = (pts, depth = 0.4) => { const S = new THREE.Shape(); pts.forEach((p, i) => i ? S.lineTo(...p) : S.moveTo(...p)); return new THREE.ExtrudeGeometry(S, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2); };
    const roof = (w, h) => { const S = new THREE.Shape(); S.moveTo(-w, 0.25 * h); S.quadraticCurveTo(-w * 0.45, 0.1 * h, -w * 0.12, h); S.lineTo(w * 0.12, h); S.quadraticCurveTo(w * 0.45, 0.1 * h, w, 0.25 * h); S.quadraticCurveTo(w * 0.7, -0.05 * h, 0, -0.05 * h); S.quadraticCurveTo(-w * 0.7, -0.05 * h, -w, 0.25 * h); return new THREE.ExtrudeGeometry(S, { depth: w * 1.1, bevelEnabled: false }).translate(0, 0, -w * 0.55); };
    const pagoda = (x, z, k, floors = 4) => { for (let i = 0; i < floors; i++) { const w = (2.4 - i * 0.4) * k, y = i * 1.75 * k; put(box(w * 1.25, 1.5 * k, w), x, y, z); put(roof(w * 1.25, 0.85 * k), x, y + 1.35 * k, z); } put(tube(0.03 * k, 0.09 * k, 2 * k), x, floors * 1.75 * k + 0.3 * k, z); };
    const hills = (r, h, n, y = 0) => { for (let i = 0; i < n; i++) { const [x, z] = arc(-1.9 + (3.8 * i) / (n - 1), r); put(new THREE.ConeGeometry(R(5, 9), R(0.6, 1.2) * h, 7, 1).translate(0, h * 0.4 + y, 0), x, 0, z, R(6)); } };
    const inst = (geo, list) => { const m = new THREE.InstancedMesh(geo, this.dark, list.length); list.forEach((q, i) => m.setMatrixAt(i, q)); m.frustumCulled = false; this.group.add(m); };
    const mat = (x, y, z, rx, ry, rz, sx, sy, sz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

    if (id === 'bamboo') {
      const st = [], nd = [], lf = []; hills(42, 9, 14);
      for (let i = 0; i < 150; i++) {
        const a = R(-1.95, 1.95), r = 8.5 + R() ** 1.5 * 27; if (Math.abs(a + 0.1) < 0.16 && r < 30) continue; const [x, z] = arc(a, r), w = R(0.045, 0.11), tl = R(-0.07, 0.07), h = 15;
        st.push(mat(x, h / 2, z, 0, 0, tl, w, h, w)); for (let j = 1; j < 11; j++) nd.push(mat(x - Math.sin(tl) * (j * 1.3 - h / 2), j * 1.3, z, 0, 0, tl, w * 1.35, 0.07, w * 1.35));
        for (let j = 0; j < 12; j++) { const y = R(2.6, 9); lf.push(mat(x + R(-0.6, 0.6), y, z + R(-0.4, 0.4), R(-0.5, 0.5), R(6), R(-1.1, 0.2), R(0.4, 0.8), R(0.06, 0.11), 1)); }
      }
      inst(new THREE.CylinderGeometry(1, 1, 1, 7), st); inst(new THREE.CylinderGeometry(1, 1, 1, 7), nd); inst(new THREE.CircleGeometry(0.6, 4), lf);
      for (const [x, z] of [[-4.4, -7.4], [4.9, -7.9]]) { put(box(0.8, 0.25, 0.8), x, 0, z); put(tube(0.14, 0.2, 0.9), x, 0.2, z); put(box(0.62, 0.45, 0.62), x, 1.1, z); put(roof(0.62, 0.45), x, 1.55, z); put(box(0.3, 0.24, 0.66, 0), x, 1.32, z, 0, 1, this.flameMat); }
    } else if (id === 'temple') {
      hills(44, 15, 13); pagoda(-9.5, -21, 1.35, 5); pagoda(13, -27, 1.3, 4); pagoda(-25, -13, 1.1, 3); pagoda(26, -11, 1.2, 4);
      const g = (x, z, k, ry) => { for (const s of [-1, 1]) put(tube(0.17, 0.21, 4.3), x + s * 1.9 * k * Math.cos(ry), 0, z - s * 1.9 * k * Math.sin(ry), 0, k); put(box(4.6, 0.24, 0.24, 3.4), x, 0, z, ry, k); put(flat([[-2.9, 4.35], [0, 4.12], [2.9, 4.35], [3, 4.75], [0, 4.45], [-3, 4.75]], 0.4), x, 0, z, ry, k); };
      g(1.2, -11, 1.15, 0); g(-13, -9, 1, 0.9);
      for (let i = 0; i < 17; i++) { const [x, z] = arc(R(-1.9, 1.9), R(12, 26)); if (Math.abs(x) < 4) continue; const k = R(0.8, 1.7); put(tube(0.1, 0.16, 1.2), x, 0, z, 0, k); for (let j = 0; j < 4; j++) put(new THREE.ConeGeometry(1.25 - j * 0.27, 1.35, 7), x, (1.4 + j * 0.8) * k, z, R(3), k); }
    } else if (id === 'harbour') {
      const boat = (x, z, k, ry) => { put(flat([[-3.4, 1.5], [-2.7, 0], [2.6, 0], [3.9, 1.9], [2.8, 1.15], [-2.6, 0.95]], 1.4), x, 0, z, ry, k); put(tube(0.05, 0.1, 6.4), x, 0.5 * k, z, 0, k); const S = [[0.1, 1.7], [0.1, 6.4], [2.7, 5.1], [2.9, 2.2]]; put(flat(S, 0.05), x, 0, z, ry, k); for (let i = 0; i < 4; i++) put(box(2.9, 0.05, 0.09), x + 1.4 * k * Math.cos(ry), (2.4 + i) * k, z - 1.4 * k * Math.sin(ry), ry, k); };
      hills(46, 6, 12); boat(-7.5, -15, 1.25, 0.15); boat(9, -20, 1.6, -0.35); boat(-20, -12, 1.1, 0.8); boat(21, -9, 1.1, -1); boat(1.5, -33, 1.3, 0.1);
      for (let i = 0; i < 15; i++) { const [x, z] = arc(-1.8 + i * 0.257, 8.2 + (i % 2) * 0.7); put(tube(0.13, 0.15, 1.1 + (i * 5 % 4) * 0.35), x, 0, z); }
      for (let i = 0; i < 7; i++) { const [x, z] = arc(-1.55 + i * 0.52, 9.6); put(tube(0.05, 0.07, 3.6), x, 0, z); put(box(0.95, 0.06, 0.06), x + 0.4, 3.5, z); const l = put(sphere(0.2, 0.27), x + 0.8, 3.1, z, 0, 1, this.flameMat); this.spin.push(l); }
    } else if (id === 'gate') {
      hills(46, 12, 14); const wall = (a0, a1, r, h) => { for (let a = a0; a < a1; a += 0.1) { const [x, z] = arc(a, r); put(box(r * 0.11, h, 1.4), x, 0, z, -a); put(box(r * 0.045, 0.75, 1.4), x, h, z, -a); } };
      wall(-1.9, -0.22, 21, 4.6); wall(0.12, 1.9, 21, 4.6);
      for (const a of [-0.25, 0.1]) { const [x, z] = arc(a, 20.5); put(tube(1.25, 1.55, 7.4, 12), x, 0, z); put(roof(2.4, 1.3), x, 7.3, z); }
      for (let i = 0; i < 16; i++) { const [x, z] = arc(-1.85 + i * 0.247, R(9, 14)); if (Math.abs(x) < 2) continue; const h = R(3.4, 5.2), w = R(0.5, 0.8); put(tube(0.03, 0.045, h), x, 0, z, 0, 1, this.dark, R(-0.13, 0.13)); if (i % 2) this.spin.push(put(new THREE.PlaneGeometry(w, h * 0.6, 4, 8).translate(w / 2, h * 0.65, 0), x, 0, z, 0, 1, new THREE.MeshBasicMaterial({ color: 0x0b0810, side: THREE.DoubleSide }))); else put(new THREE.ConeGeometry(0.07, 0.4, 5), x, h + 0.15, z); }
      for (let i = 0; i < 22; i++) { const [x, z] = arc(R(-1.8, 1.8), R(7.6, 10)); put(tube(0.012, 0.022, R(0.7, 1.4), 4), x, 0, z, 0, 1, this.dark, R(-0.6, 0.6)); }
    } else if (id === 'forge') {
      const bell = (x, y, z, k) => { put(new THREE.LatheGeometry([[0.01, 1.5], [0.42, 1.44], [0.6, 1], [0.68, 0.45], [0.95, 0], [0.86, 0]].map(p => new THREE.Vector2(...p)), 22), x, y, z, 0, k); put(tube(0.03, 0.03, 12, 5), x, y + 1.45 * k, z); };
      bell(-4.6, 2.1, -10, 1.3); bell(5.6, 2.9, -12, 1.7); bell(-12, 3, -11, 1.8); bell(0.8, 5.2, -17, 2); bell(13, 1.6, -9, 1.2); bell(-19, 2, -6, 1.6); bell(19, 3.4, -5, 1.8);
      for (let i = 0; i < 12; i++) { const [x, z] = arc(-1.9 + i * 0.345, R(20, 30)), h = R(7, 14); put(tube(R(0.7, 1.1), R(1.2, 1.8), h, 12), x, 0, z); put(tube(1.35, 1.35, 0.4, 12), x, h - 0.4, z); }
      for (let i = 0; i < 9; i++) { const [x, z] = arc(-1.7 + i * 0.42, 16); put(box(0.6, 9, 0.6), x, 0, z, 0.3); put(box(9, 0.5, 0.5, 8.6), x, 0, z, -(-1.7 + i * 0.42)); }
      for (let i = 0; i < 18; i++) { const [x, z] = arc(R(-1.8, 1.8), R(7.6, 11)); put(box(R(0.3, 0.9), R(0.2, 0.7), R(0.3, 0.8)), x, 0, z, R(3)); }
    } else {
      for (let i = 0; i < 44; i++) {                  // a congregation of giant candles
        const a = R(-1.95, 1.95), r = R(8.6, 34), [x, z] = arc(a, r); if (Math.abs(a + 0.1) < 0.14) continue; const h = R(0.8, 3) + r * 0.16, w = R(0.2, 0.5) * (1 + r * 0.03);
        put(tube(w, w * 1.12, h, 14), x, 0, z); put(sphere(w * 1.12, w * 0.3), x, h, z); for (let j = 0; j < 4; j++) { const q = R(6.3); put(tube(w * 0.18, w * 0.1, h * R(0.2, 0.5), 6), x + Math.cos(q) * w, h * R(0.45, 0.6), z + Math.sin(q) * w); }
        const f = put(sphere(w * 0.24, w * 0.75), x, h + w * 0.95, z, 0, 1, this.flameMat); this.flameList ??= []; this.spin.push(f); f.userData.flame = i;
      }
      for (let i = 0; i < 9; i++) put(box(9 - i * 0.7, 0.42, 1.1), -1, i * 0.42, -13 - i * 1.1); for (const s of [-1, 1]) put(tube(0.4, 0.55, 9, 6), -1 + s * 4.2, 0, -22);
    }
    function sphere(a, b) { return new THREE.SphereGeometry(1, 12, 10).scale(a, b, a); }
  }

  update(t, cam, focus) {
    this.u.t.value = t; this.sky.position.copy(cam); this.sun.target.position.copy(focus); this.sun.position.copy(focus).addScaledVector(V.set(this.dir.x, 0.62, this.dir.z).normalize(), 16);
    this.flames.forEach((f, i) => f.scale.set(1, 0.85 + 0.3 * Math.sin(t * 9 + i * 2.3) * Math.sin(t * 5.1 + i), 1));
    this.spin.forEach((m, i) => { if (m.userData.flame !== undefined) m.scale.set(1, 1 + 0.12 * Math.sin(t * 7 + i * 1.9), 1); else m.rotation.y = 0.35 * Math.sin(t * 1.4 + i); });
    const k = this.a.bits, up = k === 'ember', S = this.seed;
    for (let i = 0; i < S.length; i++) {
      const [a, b, c, d] = S[i], fall = (k === 'leaf' ? 0.5 : k === 'snow' ? 0.65 : k === 'mist' ? 0.03 : k === 'ash' ? 0.35 : 0.7) * (0.6 + d), h = 6;
      const y = up ? (b * h + t * fall) % h : h - ((b * h + t * fall) % h), x = ((a * 18 + t * (k === 'ash' ? 1.8 : 0.5) * (0.5 + c) + Math.sin(t + i) * 0.3) % 18) - 9;
      const z = -8 + c * 10.5, s = (k === 'leaf' ? 0.13 : k === 'mist' ? 0.05 : k === 'snow' ? 0.045 : 0.035) * (0.6 + d);
      M.makeRotationFromEuler(E.set(t * (1 + d) + i, t * 0.7 + i, i)).scale(V.set(s, s * (k === 'leaf' ? 0.35 : 1), s)).setPosition(x, y, z); this.bits.setMatrixAt(i, M);
    }
    this.bits.instanceMatrix.needsUpdate = true;
  }
}
const V = new THREE.Vector3(), M = new THREE.Matrix4(), E = new THREE.Euler();
