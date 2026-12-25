import * as THREE from './three.js';
import { J } from './fight.js';

// Shadow material: nearly black, with form picked out by light leaking round the edges.
export const LIGHT = { rim: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(0, 0.4, -1) }, boost: { value: 1 } };
export function shade(tint = 0x0b0910, { rim = 1, glow = 0, side = THREE.FrontSide, alpha = 1 } = {}) {
  return new THREE.ShaderMaterial({
    side, transparent: alpha < 1, depthWrite: alpha === 1,
    uniforms: { rim: LIGHT.rim, dir: LIGHT.dir, boost: LIGHT.boost, tint: { value: new THREE.Color(tint) }, k: { value: rim }, glow: { value: glow }, alpha: { value: alpha } },
    vertexShader: `varying vec3 n, p; void main(){
      mat3 m = mat3(modelMatrix); vec3 s = vec3(dot(m[0],m[0]), dot(m[1],m[1]), dot(m[2],m[2]));
      n = normalize(m * (normal / s)); vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 n, p; uniform vec3 rim, dir, tint; uniform float k, glow, boost, alpha;
      void main(){
        vec3 N = normalize(n), V = normalize(cameraPosition - p); if (!gl_FrontFacing) N = -N;
        float f = 1. - max(dot(N, V), 0.), back = max(dot(N, normalize(dir)) * .6 + .55, 0.);
        float edge = smoothstep(.42, .92, f) * back + smoothstep(.2, .9, dot(N, normalize(dir))) * .35;
        float form = .55 + .45 * dot(N, normalize(vec3(-.35, .8, .5)));
        gl_FragColor = vec4(tint * (form + glow) + rim * edge * k * boost * .8, alpha);
        #include <colorspace_fragment>
      }`,
  });
}

// Rounded limb, radii sampled evenly from start to end
function limb(len, radii, seg = 12) {
  const pts = [], n = radii.length - 1, a = radii[0], b = radii[n];
  for (let i = 4; i >= 1; i--) pts.push(new THREE.Vector2(a * Math.cos(i / 4 * 1.5707), -a * Math.sin(i / 4 * 1.5707)));
  radii.forEach((r, i) => pts.push(new THREE.Vector2(r, len * i / n)));
  for (let i = 1; i <= 4; i++) pts.push(new THREE.Vector2(b * Math.cos(i / 4 * 1.5707), len + b * Math.sin(i / 4 * 1.5707)));
  return new THREE.LatheGeometry(pts, seg);
}
const sph = (x, y = x, z = x) => new THREE.SphereGeometry(1, 18, 14).scale(x, y, z);
const cyl = (a, b, h, y = 0, s = 10) => new THREE.CylinderGeometry(a, b, h, s).translate(0, y, 0);

export class Cloth {
  constructor(scene, cols, rows, width, length, mat) {
    Object.assign(this, { cols, rows, seg: length / (rows - 1), wseg: cols > 1 ? width / (cols - 1) : 0, width });
    this.p = Array.from({ length: cols * rows }, () => new THREE.Vector3()); this.q = this.p.map(v => v.clone());
    this.strip = cols === 1; const c = this.strip ? 2 : cols, idx = [], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c * rows * 3), 3));
    for (let r = 0; r < rows - 1; r++) for (let i = 0; i < c - 1; i++) { const a = r * c + i; idx.push(a, a + c, a + 1, a + 1, a + c, a + c + 1); }
    g.setIndex(idx); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true; scene.add(this.mesh); this.fresh = true;
  }
  // a and b are the world ends of the top edge; body is a list of [centre, radius] to stay clear of
  update(a, b, dt, t, back, body, side) {
    const { p, q, cols, rows } = this; dt = Math.min(dt, 0.033);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, v = p[i];
      if (r === 0) { v.lerpVectors(a, b, cols > 1 ? c / (cols - 1) : 0); q[i].copy(v); continue; }
      if (this.fresh) { v.copy(p[c]); v.y -= r * this.seg; q[i].copy(v); }
      V.copy(v).sub(q[i]).multiplyScalar(0.95); q[i].copy(v);
      const gust = 2.4 + 1.6 * Math.sin(t * 2.1 + r * 0.7 + c) + Math.sin(t * 5.3 + r);
      v.add(V).addScaledVector(back, gust * dt * dt * 1.6); v.y -= 9 * dt * dt; v.addScaledVector(side, Math.sin(t * 3.7 + r * 0.9 + c * 0.6) * dt * dt * 1.6);
    }
    for (let k = 0; k < 4; k++) for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, v = p[i], u = p[i - cols]; V.copy(v).sub(u); const d = V.length() || 1e-4; v.copy(u).addScaledVector(V, this.seg / d);
      if (c > 0) { const w = p[i - 1]; V.copy(v).sub(w); const e = V.length() || 1e-4, m = (e - this.wseg * (1 + r * 0.05)) / e * 0.5; v.addScaledVector(V, -m); w.addScaledVector(V, m); }
      if (body) for (const [o, R] of body) { V.copy(v).sub(o); const l = V.length(); if (l < R) v.addScaledVector(V, (R - l) / (l || 1)); }
      if (v.y < 0.025) v.y = 0.025;
    }
    this.fresh = false;
    const g = this.mesh.geometry, A = g.attributes.position;
    if (this.strip) for (let r = 0; r < rows; r++) { const w = this.width * 0.5 * (0.55 + 0.6 * r / rows); A.setXYZ(r * 2, p[r].x, p[r].y + w * 0.5, p[r].z + side.z * w); A.setXYZ(r * 2 + 1, p[r].x, p[r].y - w * 0.5, p[r].z - side.z * w); }
    else p.forEach((v, i) => A.setXYZ(i, v.x, v.y, v.z));
    A.needsUpdate = true; g.computeVertexNormals();
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}

export class Body {
  constructor(scene, fighter, accent) {
    this.scene = scene; this.f = fighter; const L = this.look = fighter.look || {}, bulk = this.bulk = L.bulk || 1;
    this.root = new THREE.Group(); scene.add(this.root);
    const skin = this.skin = shade(0x0c0911, { rim: 1.2 }), cloth = this.cloth = shade(new THREE.Color(accent).multiplyScalar(0.018).addScalar(0.002), { rim: 1.15 }), bright = shade(accent, { rim: 0.4, glow: 0.05, side: THREE.DoubleSide });
    const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).lerp(new THREE.Color(0xffffff), 0.45) });
    this.mats = [skin, cloth];
    const add = (geo, mat, par = this.root) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.frustumCulled = false; par.add(m); return m; };
    const flare = L.skirt ? [0.085, 0.1, 0.115, 0.13] : [0.07, 0.076, 0.062, 0.045];
    const part = (a, b, len, radii, mat = skin) => ({ a: J[a], b: J[b], len, m: add(limb(len, radii.map(r => r * bulk)), mat) });
    this.parts = [];
    for (const s of ['F', 'B']) this.parts.push(
      part('hp' + s, 'kn' + s, 0.45, L.skirt ? [0.11, 0.115, 0.105, 0.09] : [0.092, 0.1, 0.086, 0.068], cloth), part('kn' + s, 'ft' + s, 0.45, flare, cloth),
      part('sh' + s, 'el' + s, 0.29, [0.078, 0.076, 0.064, 0.047]), part('el' + s, 'ha' + s, 0.29, [0.05, 0.059, 0.049, 0.035]));
    this.parts.push(part('chest', 'neck', 0.1, [0.1, 0.066, 0.056]));
    this.torso = add(limb(0.5, [0.128, 0.122, 0.12, 0.138, 0.162, 0.168, 0.12].map(r => r * bulk), 22).scale(0.8, 1, 1.14), skin);
    add(new THREE.TorusGeometry(0.118 * bulk, 0.03, 8, 20).rotateX(Math.PI / 2).scale(0.8, 1.3, 1.15).translate(0, 0.06, 0), bright, this.torso);
    for (const z of [-1, 1]) add(sph(0.088 * bulk, 0.08 * bulk, 0.105 * bulk).translate(0, 0.485, z * 0.135 * bulk), skin, this.torso);
    // Lapels give the chest some form
    add(new THREE.BoxGeometry(0.05, 0.42, 0.045).rotateX(0.35).translate(0.1 * bulk, 0.28, 0), cloth, this.torso);
    if (L.pads) for (const z of [-1, 1]) for (let i = 0; i < 3; i++) add(new THREE.SphereGeometry((0.15 - i * 0.012) * bulk, 14, 8, 0, 6.283, 0, 1.25).scale(1, 0.62, 1).rotateX(z * (0.45 + i * 0.32)).translate(0, 0.47 - i * 0.05, z * (0.2 + i * 0.02) * bulk), i % 2 ? bright : cloth, this.torso);

    this.hands = ['F', 'B'].map(s => ({ j: J['ha' + s], m: add(sph(0.05 * bulk, 0.055 * bulk, 0.042 * bulk), skin) }));
    this.feet = ['F', 'B'].map(s => ({ j: J['ft' + s], k: J['kn' + s], m: add(sph(0.125, 0.052, 0.058).translate(0.055, -0.022, 0), skin) }));
    const head = this.head = new THREE.Group(); this.root.add(head);
    add(sph(0.108, 0.128, 0.094), skin, head); add(sph(0.072, 0.062, 0.066).translate(0.034, -0.078, 0), skin, head); add(new THREE.ConeGeometry(0.02, 0.06, 6).rotateZ(-0.5).translate(0.108, -0.014, 0), skin, head);
    for (const z of [-1, 1]) { const e = add(new THREE.BoxGeometry(0.02, 0.014, 0.042).rotateY(z * -0.5).rotateX(z * -0.2).translate(0.094, 0.012, z * 0.043), eye, head); e.castShadow = false; }
    this.ribbons = [];
    const tail = (n, at, w, len, mat = bright) => { for (let i = 0; i < n; i++) this.ribbons.push({ at, off: i, c: new Cloth(scene, 1, 9, w, len * (1 - i * 0.17), mat) }); };
    if (L.band) { add(new THREE.TorusGeometry(0.107, 0.016, 6, 22).rotateX(Math.PI / 2).scale(1.02, 1.6, 0.92).translate(0, 0.045, 0), bright, head); tail(2, 'head', 0.05, 0.62); }
    if (L.topknot) { add(sph(0.045).translate(-0.05, 0.145, 0), skin, head); add(cyl(0.012, 0.045, 0.16).rotateZ(1.1).translate(-0.13, 0.17, 0), skin, head); add(sph(0.114, 0.12, 0.1).translate(-0.012, 0.022, 0), skin, head); }
    if (L.hood) { add(sph(0.135, 0.15, 0.125).translate(-0.028, 0.012, 0), cloth, head); add(new THREE.ConeGeometry(0.1, 0.24, 12).rotateZ(1.9).translate(-0.17, 0.05, 0), cloth, head); }
    if (L.hat) { add(new THREE.ConeGeometry(0.34, 0.19, 26).translate(0, 0.15, 0), cloth, head); add(new THREE.TorusGeometry(0.335, 0.009, 5, 30).rotateX(Math.PI / 2).translate(0, 0.057, 0), bright, head); }
    if (L.horns) for (const z of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[0, 0.07, 0.07 * z], [0.02, 0.15, 0.17 * z], [0.06, 0.27, 0.19 * z], [0.12, 0.36, 0.13 * z]].map(v => new THREE.Vector3(...v))); const n = 14, G = new THREE.TubeGeometry(c, n, 1, 8), p = G.attributes.position, o = new THREE.Vector3(); for (let i = 0; i <= n; i++) { c.getPointAt(i / n, o); for (let q = 0; q <= 8; q++) { const v = i * 9 + q, r = 0.038 * (1 - i / n) + 0.003; p.setXYZ(v, o.x + (p.getX(v) - o.x) * r, o.y + (p.getY(v) - o.y) * r, o.z + (p.getZ(v) - o.z) * r); } } add(G, bright, head); }
    this.flames = [];
    if (L.crown) for (let i = 0; i < 7; i++) {
      const a = i / 7 * 6.283, h = 0.1 + (i % 2) * 0.05, x = Math.cos(a) * 0.1, z = Math.sin(a) * 0.09;
      add(cyl(0.016, 0.02, h, 0.1 + h / 2, 7).translate(x, 0, z), skin, head);
      const fl = add(sph(0.016, 0.04, 0.016), eye, head); fl.position.set(x, 0.13 + h, z); fl.castShadow = false; this.flames.push(fl);
    }
    if (L.sash) tail(L.sash, 'hip', 0.075, 0.72);
    if (L.cape) this.cape = new Cloth(scene, 6, 9, 0.42 * bulk, 1.18, shade(new THREE.Color(accent).multiplyScalar(0.06), { side: THREE.DoubleSide }));

    this.arms = []; this.arm(add, bright);
    this.trail = new Trail(scene, accent); this.turn = fighter.face > 0 ? 0 : Math.PI; this.local = new Float32Array(57);
  }

  arm(add, bright) {
    const W = this.f.arm, steel = shade(0x5b5a68, { rim: 1.7, glow: 0.25 }), wood = this.skin; if (!W.len) return;
    const make = (h, t) => { const g = new THREE.Group(); this.root.add(g); this.arms.push({ g, h: J[h], t: J[t] }); return g; };
    const g = make('haF', 'tipF'), n = W.len;
    if (this.f.weapon === 'sword') {
      const s = new THREE.Shape(); s.moveTo(-0.022, 0.05); s.quadraticCurveTo(-0.05, n * 0.6, -0.012, n + 0.02); s.quadraticCurveTo(0.018, n * 0.55, 0.022, 0.05);
      add(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }).translate(0, 0, -0.006), steel, g); add(cyl(0.055, 0.055, 0.014, 0.045, 16), bright, g); add(cyl(0.016, 0.018, 0.26, -0.09), wood, g);
    } else if (this.f.weapon === 'staff') {
      add(cyl(0.019, 0.019, n + W.tail, (n - W.tail) / 2), wood, g); for (const y of [n - 0.06, -W.tail + 0.06]) add(cyl(0.028, 0.028, 0.13, y), steel, g); add(new THREE.TorusGeometry(0.05, 0.009, 6, 18).translate(0, n + 0.05, 0), bright, g);
    } else if (this.f.weapon === 'hammer') {
      add(cyl(0.022, 0.022, n + W.tail, (n - W.tail) / 2), wood, g);
      const prof = [[0.001, 0], [0.1, 0.005], [0.115, 0.1], [0.125, 0.22], [0.165, 0.31], [0.15, 0.315]].map(p => new THREE.Vector2(...p));
      add(new THREE.LatheGeometry(prof, 20).translate(0, -0.15, 0).rotateZ(-Math.PI / 2).translate(0.02, n, 0), shade(0x3a2c22, { rim: 1.5, glow: 0.2, side: THREE.DoubleSide }), g); add(new THREE.TorusGeometry(0.122, 0.012, 6, 22).rotateY(Math.PI / 2).translate(0.02, n, 0), bright, g);
    } else for (const h of [g, make('haB', 'tipB')]) {
      add(cyl(0.016, 0.018, 0.3, 0.08), wood, h); const s = new THREE.Shape(); s.moveTo(-0.02, 0.2); s.bezierCurveTo(0.0, 0.42, 0.2, 0.46, 0.3, 0.26); s.bezierCurveTo(0.19, 0.37, 0.06, 0.34, 0.03, 0.2);
      add(new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false }).translate(0, 0, -0.005), steel, h);
    }
  }

  // World position of joint i for the latest simulation step
  world(fight, i, out) {
    const f = this.f, r = f.yaw, lx = f.J[i] - f.jx, z = f.J[i + 2], c = Math.cos(fight.angle), s = Math.sin(fight.angle);
    return out.set(fight.cx + f.x * c + lx * Math.cos(r) - z * Math.sin(r), f.J[i + 1], fight.cz + f.x * s + lx * Math.sin(r) + z * Math.cos(r));
  }

  update(fight, k, dt, t) {
    const f = this.f, L = this.local, S = f.size, x = f.px + (f.x - f.px) * k, c = Math.cos(fight.angle), s = Math.sin(fight.angle);
    for (let i = 0; i < 57; i += 3) {
      const a = f.pface * (f.prevJ[i] - f.pjx), b = f.face * (f.J[i] - f.jx), az = f.pface * f.prevJ[i + 2], bz = f.face * f.J[i + 2];
      L[i] = a + (b - a) * k; L[i + 1] = f.prevJ[i + 1] + (f.J[i + 1] - f.prevJ[i + 1]) * k; L[i + 2] = az + (bz - az) * k;
    }
    const want = f.face > 0 ? 0 : Math.PI; this.turn += (want - this.turn) * (1 - Math.exp(-dt * 22));
    this.root.position.set(fight.cx + x * c, 0, fight.cz + x * s); this.root.rotation.y = -f.yaw + this.turn;
    const at = (i, o) => o.set(L[i], L[i + 1], L[i + 2]);
    for (const p of this.parts) { at(p.a, A); at(p.b, B); p.m.position.copy(A); V.copy(B).sub(A); const d = V.length() || 0.01; p.m.quaternion.setFromUnitVectors(UP, V.divideScalar(d)); p.m.scale.set(S, d / p.len, S); }
    // Torso frame from the spine and the shoulder line
    at(J.hip, A); at(J.chest, B); Y.copy(B).sub(A).normalize(); at(J.shB, Z).sub(at(J.shF, V)); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z);
    this.torso.position.copy(A); this.torso.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); this.torso.scale.setScalar(S);
    at(J.neck, A); at(J.head, B); Y.copy(B).sub(A).normalize(); this.head.position.copy(B); Z.set(0, 0, 1); X.crossVectors(Y, Z).normalize(); this.head.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); this.head.scale.setScalar(S * 1.04);
    for (const h of this.hands) { at(h.j, h.m.position); h.m.scale.setScalar(S); }
    for (const h of this.feet) { at(h.j, A); at(h.k, B); V.copy(A).sub(B).normalize(); const u = Math.min(1, Math.max(0, (A.y - 0.1) / 0.22)), ang = Math.atan2(V.x, -V.y) * u; h.m.position.copy(A); h.m.rotation.set(0, 0, ang); h.m.scale.setScalar(S * (this.look.bulk > 1.2 ? 1.2 : 1)); }
    for (const w of this.arms) { at(w.h, A); at(w.t, B); w.g.position.copy(A); Y.copy(B).sub(A).normalize(); Z.set(0, 0, 1).addScaledVector(Y, -Y.z).normalize(); X.crossVectors(Y, Z); w.g.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); w.g.scale.setScalar(S); }
    for (const [i, fl] of this.flames.entries()) fl.scale.set(1, 1 + 0.35 * Math.sin(t * 17 + i * 2), 1);
    this.root.updateMatrixWorld(true);

    const back = BK.set(-1, 0.1, 0).applyAxisAngle(UP, this.root.rotation.y), side = SD.set(0, 0, 1).applyAxisAngle(UP, this.root.rotation.y);
    const wp = (i, dx, dy, dz, o) => this.root.localToWorld(at(i, o).add(V.set(dx, dy, dz).multiplyScalar(S)));
    const chest = wp(J.chest, 0, -0.08, 0, C1), hip = wp(J.hip, 0, 0.05, 0, C2), solid = [[chest, 0.17 * S * this.bulk], [hip, 0.16 * S * this.bulk]];
    for (const r of this.ribbons) { const z = (r.off - 0.5) * 0.05; r.at === 'head' ? wp(J.head, -0.11, 0.04, z, A) : wp(J.hip, -0.1 * this.bulk, 0.05, z * 1.6, A); r.c.update(A, A, dt, t + r.off * 1.7, back, null, side); }
    if (this.cape) { this.torso.localToWorld(A.set(-0.09 * this.bulk, 0.5, -0.2 * this.bulk)); this.torso.localToWorld(B.set(-0.09 * this.bulk, 0.5, 0.2 * this.bulk)); this.cape.update(A, B, dt, t, back, solid, side); }
    this.trail.draw(dt);
  }
  show(v) { this.root.visible = v; for (const r of this.ribbons) r.c.mesh.visible = v; if (this.cape) this.cape.mesh.visible = v; }
  settle() { for (const r of this.ribbons) r.c.fresh = true; if (this.cape) this.cape.fresh = true; this.turn = this.f.face > 0 ? 0 : Math.PI; this.trail.clear(); }
  dispose() { this.root.removeFromParent(); this.ribbons.forEach(r => r.c.dispose()); this.cape?.dispose(); this.trail.mesh.removeFromParent(); }
}

// Sweep of light behind a swinging limb or blade
class Trail {
  constructor(scene, color) {
    this.n = 14; this.s = []; const g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.n * 6), 3)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(this.n * 4), 2));
    for (let i = 0; i < this.n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35) } },
      vertexShader: 'attribute vec2 a; varying vec2 v; void main(){ v = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 v; uniform vec3 c; void main(){ float k = v.x * smoothstep(0., 1., v.y); gl_FragColor = vec4(mix(c, vec3(1.), smoothstep(.75, 1., v.y) * v.x), k * .85);\n#include <colorspace_fragment>\n}' }));
    this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  push(a, b) { this.s.unshift({ a: a.clone(), b: b.clone(), t: 0 }); if (this.s.length > this.n) this.s.pop(); }
  clear() { this.s.length = 0; }
  draw(dt) {
    for (const s of this.s) s.t += dt; this.s = this.s.filter(s => s.t < 0.16); this.mesh.visible = this.s.length > 1; if (!this.mesh.visible) return;
    const p = this.mesh.geometry.attributes.position, a = this.mesh.geometry.attributes.a;
    for (let i = 0; i < this.n; i++) { const s = this.s[Math.min(i, this.s.length - 1)], k = 1 - s.t / 0.16; p.setXYZ(i * 2, s.a.x, s.a.y, s.a.z); p.setXYZ(i * 2 + 1, s.b.x, s.b.y, s.b.z); a.setXY(i * 2, k, 0); a.setXY(i * 2 + 1, k, 1); }
    p.needsUpdate = a.needsUpdate = true;
  }
}
const V = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), C1 = new THREE.Vector3(), C2 = new THREE.Vector3(), BK = new THREE.Vector3(), SD = new THREE.Vector3(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
