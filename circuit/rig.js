// Turns a pose into bone matrices. No bone hierarchy: limbs are solved in body space and written straight to the skin.
import * as THREE from './three.js';
import { I } from './pose.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), D = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const m4 = new THREE.Matrix4(), va = V(), vb = V(), vc = V(), vd = V(), ve = V(), qa = Q(), qb = Q(), qc = Q(), E = new THREE.Euler();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** Orientation whose x axis is `d` and whose y axis leans towards `pole`. */
function frame(d, pole, out) { const n = va.crossVectors(d, pole); if (n.lengthSq() < 1e-8) n.set(d.y, -d.x, .01); n.normalize(); vb.crossVectors(n, d); m4.makeBasis(d, vb, n); return out.setFromRotationMatrix(m4); }
/** Split q into swing * twist about axis, and return the twist angle. */
function twistOf(q, ax) { const p = q.x * ax.x + q.y * ax.y + q.z * ax.z; let a = 2 * Math.atan2(p, q.w); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; return a; }
const euler = (yaw, pitch, roll, out) => out.setFromEuler(E.set(pitch * D, yaw * D, -roll * D, 'YXZ'));

export class Rig {
  constructor(model) {
    this.names = model.bones; this.ix = Object.fromEntries(model.bones.map((b, i) => [b, i])); const J = this.J = {};
    for (const [k, p] of Object.entries(model.joints)) J[k] = new THREE.Vector3(...p);
    this.n = model.bones.length; this.mats = new Float32Array(this.n * 16); this.R = model.bones.map(() => Q()); this.P = model.bones.map(() => V()); this.height = model.height;
    const legs = J.thighAL.distanceTo(J.shinAL) + J.shinAL.distanceTo(J.footL), arm = J.armAL.distanceTo(J.foreAL) + J.foreAL.distanceTo(J.handL);
    this.k = (legs + J.footL.y) / .945; this.ka = arm / .545; this.sh = J.armAL.clone().add(J.armAR).multiplyScalar(.5);
    this.limb = {}; for (const s of 'LR') {
      const a = J['armA' + s], e = J['foreA' + s], h = J['hand' + s], t = J['thighA' + s], n = J['shinA' + s], f = J['foot' + s], L = {};
      L.a = a.distanceTo(e); L.b = e.distanceTo(h); L.c = t.distanceTo(n); L.d = n.distanceTo(f);
      const back = V().set(0, 0, -1), fwd = V().set(0, 0, 1), dir = (p, q) => V().subVectors(q, p).normalize();
      L.ua = dir(a, e); L.fa = dir(e, h); L.th = dir(t, n); L.sh = dir(n, f);
      L.qua = frame(L.ua, back, Q()).invert(); L.qfa = frame(L.fa, back, Q()).invert(); L.qth = frame(L.th, fwd, Q()).invert(); L.qsh = frame(L.sh, fwd, Q()).invert();
      L.hand = dir(h, J['knuckle' + s]); L.handL = h.distanceTo(J['knuckle' + s]); this.limb[s] = L;
    }
    this.at = {}; for (const k of ['handL', 'handR', 'footL', 'footR', 'head', 'chest', 'hip', 'kneeL', 'kneeR', 'elbowL', 'elbowR']) this.at[k] = V();
    this.root = new THREE.Matrix4(); this.inv = new THREE.Matrix4(); this.tum = Q(); this.look = V(); this.reach = []; // [{ limb: 'HL' | 'HR' | 'FL' | 'FR', point: world Vector3, w }]
  }
  bone(n) { return this.ix[n]; }
  set(n, p, q) { const i = this.ix[n]; this.P[i].copy(p); this.R[i].copy(q); }
  /** p: pose array, x/y/z: where the body stands, yaw: facing (0 looks along +z), look: world point the head follows. */
  solve(p, x, y, z, yaw, look) {
    const g = k => p[I[k]], { J, k, ka } = this, set = (n, a, b) => this.set(n, a, b);
    this.root.makeRotationY(yaw).setPosition(x, y, z); this.inv.copy(this.root).invert();
    const lift = J.thighAL.y - J.pelvis.y, hipR = euler(g('hy'), g('hp'), g('hr'), Q()), hip = V().set(g('hl') * k, g('hu') * k, g('hf') * k); // hip = middle of the hip joints
    const tum = this.tum.setFromEuler(E.set(g('tp') * D, g('ty') * D, -g('tr') * D, 'YXZ')), flying = Math.abs(g('tp')) + Math.abs(g('tr')) > 25;
    // Feet, and a hip drop when a planted leg cannot reach
    const feet = {}; for (const s of 'LR') { const c = s === 'L' ? 'l' : 'r', L = this.limb[s]; feet[s] = { p: V().set(g(c + 'l') * k, J['foot' + s].y + g(c + 'u') * k, g(c + 'f') * k), q: euler(g(c + 'y'), g(c + 'p'), 0, Q()) };
      // Standing on the ball of the foot lifts the ankle
      if (!flying && g(c + 'p') > 0) feet[s].p.y += Math.sin(g(c + 'p') * D) * .13 * k;
      const o = va.subVectors(J['thighA' + s], J.thighAL).setX(J['thighA' + s].x).setY(0).setZ(0).applyQuaternion(hipR).add(hip), max = (L.c + L.d) * .992, dx = feet[s].p.x - o.x, dz = feet[s].p.z - o.z, h = Math.sqrt(Math.max(.02, max * max - dx * dx - dz * dz)); if (!flying && g(c + 'u') < .12 && o.y - feet[s].p.y > h) hip.y -= o.y - feet[s].p.y - h; }
    const pel = V().set(0, -lift, 0).applyQuaternion(hipR).add(hip);
    // Spine
    const c1 = euler(g('cy') * .25, g('cp') * .3, g('cr') * .3, Q()), c2 = euler(g('cy') * .6, g('cp') * .65, g('cr') * .65, Q()), c3 = euler(g('cy'), g('cp'), g('cr'), Q());
    const r1 = hipR.clone().multiply(c1), r2 = hipR.clone().multiply(c2), rc = hipR.clone().multiply(c3), step = (from, a, b, q) => V().subVectors(J[b], J[a]).applyQuaternion(q).add(from);
    const p1 = step(pel, 'pelvis', 'spine1', hipR), p2 = step(p1, 'spine1', 'spine2', r1), pc = step(p2, 'spine2', 'chest', r2), pn = step(pc, 'chest', 'neck', rc);
    set('pelvis', pel, hipR); set('spine1', p1, r1); set('spine2', p2, r2); set('chest', pc, rc);
    // Head looks at the opponent, within what a neck can do
    const lk = vc.copy(look).applyMatrix4(this.inv); if (flying) lk.set(0, 1.5, 1); const hq = Q(), dirL = vd.subVectors(lk, pn).normalize().applyQuaternion(qa.copy(rc).invert()), w = g('lo') * (flying ? 0 : 1);
    let ay = Math.atan2(dirL.x, dirL.z) / D * w, ap = -Math.asin(clamp(dirL.y, -1, 1)) / D * w; ay = clamp(ay, -78, 78) + g('ny'); ap = clamp(ap + 3, -40, 40) + g('np');
    const rn = rc.clone().multiply(euler(ay * .45, ap * .45, g('nr') * .5, Q())); hq.copy(rc).multiply(euler(ay, ap, g('nr'), qb)); const ph = step(pn, 'neck', 'head', rn); set('neck', pn, rn); set('head', ph, hq); set('jaw', step(ph, 'head', 'jaw', hq), hq);
    // Arms
    const centre = V().subVectors(this.sh, J.chest).applyQuaternion(rc).add(pc);
    for (const s of 'LR') {
      const L = this.limb[s], sg = s === 'L' ? 1 : -1, t = V().set(g(s + 'l') * ka, g(s + 'u') * ka, g(s + 'f') * ka).add(centre), re = this.reach.find(r => r.limb === 'H' + s);
      if (re) { const q = va.copy(re.point).applyMatrix4(this.inv); q.sub(vb.subVectors(q, t).normalize().multiplyScalar(L.handL * .9)); t.lerp(q, re.w); }
      let sho = step(pc, 'chest', 'clav' + s, rc); const cq = rc.clone(), so = V().subVectors(J['armA' + s], J['clav' + s]);
      // The shoulder follows the hand forwards and upwards
      const rel = va.subVectors(t, vb.copy(so).applyQuaternion(rc).add(sho)).applyQuaternion(qa.copy(rc).invert()), far = clamp(rel.length() / (L.a + L.b), 0, 1.2);
      cq.multiply(qa.setFromEuler(E.set(0, -sg * clamp(rel.z / .55, -.5, 1) * 20 * far * D, sg * clamp(rel.y / .5 + .1, -.2, 1) * 26 * far * D, 'YXZ')));
      set('clav' + s, sho, cq); const a = so.applyQuaternion(cq).add(sho), d = V().subVectors(t, a), dist = clamp(d.length(), Math.abs(L.a - L.b) + .04, (L.a + L.b) * .996); d.normalize();
      // Elbow: swivel from straight down towards the outside
      const out = vc.set(sg, 0, -.35).applyQuaternion(qa.setFromAxisAngle(UP, (g('hy') + g('cy')) * D)), e = g(s + 'e') * D, pole = V().set(0, -Math.cos(e), 0).addScaledVector(out, Math.sin(e)).addScaledVector(d, 0);
      pole.addScaledVector(d, -pole.dot(d)).normalize(); const ca = clamp((L.a * L.a + dist * dist - L.b * L.b) / (2 * L.a * dist), -1, 1), el = V().copy(a).addScaledVector(d, L.a * ca).addScaledVector(pole, L.a * Math.sqrt(1 - ca * ca)), hand = V().copy(a).addScaledVector(d, dist);
      const u = V().subVectors(el, a).normalize(), f = V().subVectors(hand, el).normalize(), qu = frame(u, pole, Q()).multiply(L.qua), qf = frame(f, pole, Q()).multiply(L.qfa);
      // Share the upper-arm twist between two bones so the shoulder keeps its shape
      const tw = twistOf(qb.copy(cq).invert().multiply(qu), L.ua); set('armA' + s, a, qu.clone().multiply(qa.setFromAxisAngle(L.ua, -tw * .55))); set('armB' + s, step(a, 'armA' + s, 'foreA' + s, qu).lerp(a, 0), qu);
      const roll = (g(s + 'w') - 62) * D * -sg, hq2 = qf.clone().multiply(qa.setFromAxisAngle(L.fa, roll)); if (g(s + 'b')) hq2.premultiply(qa.setFromAxisAngle(vb.crossVectors(f, UP).normalize(), g(s + 'b') * D));
      set('foreA' + s, el, qf.clone().multiply(qa.setFromAxisAngle(L.fa, roll * .2))); set('foreB' + s, el, qf.clone().multiply(qa.setFromAxisAngle(L.fa, roll * .65))); set('hand' + s, hand, hq2);
      this.at['hand' + s].copy(L.hand).applyQuaternion(hq2).multiplyScalar(L.handL).add(hand); this.at['elbow' + s].copy(el);
    }
    // Legs
    for (const s of 'LR') {
      const L = this.limb[s], c = s === 'L' ? 'l' : 'r', sg = s === 'L' ? 1 : -1, F = feet[s], o = V().set(J['thighA' + s].x, 0, J['thighA' + s].z - J.thighAL.z).applyQuaternion(hipR).add(hip), t = F.p, re = this.reach.find(r => r.limb === 'F' + s);
      if (re) t.lerp(va.copy(re.point).applyMatrix4(this.inv).addScaledVector(vb.subVectors(re.point, vc.setFromMatrixPosition(this.root)).setY(0).normalize().applyQuaternion(qa.setFromAxisAngle(UP, -yaw)), -.07), re.w);
      const d = V().subVectors(t, o), dist = clamp(d.length(), Math.abs(L.c - L.d) + .12, (L.c + L.d) * .997); d.normalize();
      // Knee points between the hips and the toes, swivelled outwards on request
      const ky = (g('hy') * .45 + g(c + 'y') * .55 + g(c + 'k') * sg) * D, pole = V().set(Math.sin(ky), .12, Math.cos(ky)); if (g(c + 'u') > .5) pole.y += .6; pole.addScaledVector(d, -pole.dot(d)).normalize();
      const ca = clamp((L.c * L.c + dist * dist - L.d * L.d) / (2 * L.c * dist), -1, 1), kn = V().copy(o).addScaledVector(d, L.c * ca).addScaledVector(pole, L.c * Math.sqrt(1 - ca * ca)), an = V().copy(o).addScaledVector(d, dist);
      const u = V().subVectors(kn, o).normalize(), f = V().subVectors(an, kn).normalize(), qu = frame(u, pole, Q()).multiply(L.qth), qf = frame(f, pole, Q()).multiply(L.qsh), tw = twistOf(qb.copy(hipR).invert().multiply(qu), L.th);
      set('thighA' + s, o, qu.clone().multiply(qa.setFromAxisAngle(L.th, -tw * .5))); this.P[this.ix['thighA' + s]].copy(o); set('thighB' + s, o, qu); set('shinA' + s, kn, qf);
      // In the air the foot follows the shin; on the ground it keeps its own angle
      const air = flying ? 1 : clamp((g(c + 'u') - .1) / .25, 0, 1), fq = F.q.clone(); if (air) { qb.copy(qf).multiply(qc.setFromAxisAngle(X, g(c + 'p') * D)); fq.slerp(qb, air); }
      set('shinB' + s, kn, qf); set('foot' + s, an, fq); const tq = fq.clone(); if (!air && g(c + 'p') > 4) tq.multiply(qa.setFromAxisAngle(X, -g(c + 'p') * .85 * D)); set('toe' + s, step(an, 'foot' + s, 'toe' + s, fq), tq);
      this.at['foot' + s].subVectors(J['toe' + s], J['foot' + s]).multiplyScalar(.45).applyQuaternion(fq).add(an); this.at['knee' + s].copy(kn);
    }
    this.at.head.set(0, .09, .03).applyQuaternion(hq).add(ph); this.at.chest.copy(centre); this.at.hip.copy(hip);
    // Whole-body tumble about the hips, then into the world
    const spin = m4.makeRotationFromQuaternion(tum).clone(); spin.setPosition(va.copy(hip).sub(vb.copy(hip).applyQuaternion(tum))); const world = this.root.clone().multiply(spin), M = new THREE.Matrix4(), rest = V();
    for (let i = 0; i < this.n; i++) {
      const n = this.names[i], b = n.startsWith('armB') ? 'armA' + n[4] : n.startsWith('foreB') ? 'foreA' + n[5] : n.startsWith('thighB') ? 'thighA' + n[6] : n.startsWith('shinB') ? 'shinA' + n[5] : n, pos = n.startsWith('armB') ? this.P[this.ix['armA' + n[4]]] : this.P[i];
      M.makeRotationFromQuaternion(this.R[i]); rest.copy(J[b]).applyQuaternion(this.R[i]); M.setPosition(pos.x - rest.x, pos.y - rest.y, pos.z - rest.z); M.premultiply(world); M.toArray(this.mats, i * 16);
    }
    for (const k in this.at) this.at[k].applyMatrix4(world);
  }
}
