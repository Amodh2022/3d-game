// Film look: HDR scene, bloom, tone mapping, colour grade, and the punch effects used on big hits.
import * as THREE from './three.js';
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, x]) => [k, { value: x }])), depthTest: false, depthWrite: false, toneMapped: false });
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.scene.add(this.quad); this.samples = 4;
    this.down = pass(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(float x, float y){ return min(texture2D(t, v + px * vec2(x, y)).rgb, vec3(12.)); }
      void main(){ vec3 c = s(0., 0.) * .25 + (s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.)) * .125 + (s(-2., 0.) + s(2., 0.) + s(0., -2.) + s(0., 2.)) * .0625; if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.75, 1.9, l); } gl_FragColor = vec4(c, 1.); }`, { t: null, px: new THREE.Vector2(), first: 0 });
    this.up = pass(`uniform sampler2D t, low; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) c += texture2D(low, v + px * vec2(i, j)).rgb * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.); gl_FragColor = vec4(texture2D(t, v).rgb + c / 16. * .95, 1.); }`, { t: null, low: null, px: new THREE.Vector2() });
    // Background blur: only what lies well behind the fighters is gathered, so their outlines stay clean
    const DEP = 'uniform sampler2D z; uniform vec2 nf; uniform float focus; float far(vec2 u){ float d = texture2D(z, u).r, v = nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); return smoothstep(focus + 2., focus + 11., v); }';
    this.gather = pass(`uniform sampler2D t; uniform vec2 px; ${DEP} void main(){ vec4 c = vec4(0.); for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) { vec2 u = v + px * (vec2(i, j) * 2. - 1.); float w = far(u) + 1e-4; c += vec4(min(texture2D(t, u).rgb, vec3(9.)) * w, w); } gl_FragColor = c * .25; }`, { t: null, z: null, px: new THREE.Vector2(), nf: new THREE.Vector2(.08, 400), focus: 4 });
    this.soft = pass('uniform sampler2D t; uniform vec2 px; void main(){ vec4 c = texture2D(t, v) * .2; c += (texture2D(t, v + px * 1.4) + texture2D(t, v - px * 1.4)) * .24; c += (texture2D(t, v + px * 3.3) + texture2D(t, v - px * 3.3)) * .12; c += (texture2D(t, v + px * 5.2) + texture2D(t, v - px * 5.2)) * .04; gl_FragColor = c; }', { t: null, px: new THREE.Vector2() }); this.focus = 4; this.dof = true;
    this.mix = pass(`uniform sampler2D t, b, bg; uniform float useBg; ${DEP} uniform float exposure, bloom, split, zoom, time, dark, white, sat, vig, asp; uniform vec3 lift, gain, tint;
      vec3 aces(vec3 x){ x = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * x; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * x, 0., 1.); }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 d = v - .5; vec3 c; if (zoom > .002) { c = vec3(0.); float o = h(v * 700. + time) * .16; for (int i = 0; i < 7; i++) c += texture2D(t, .5 + d * (1. - zoom * (float(i) / 7. + o))).rgb; c /= 7.; } else c = texture2D(t, v).rgb;
        if (split > .0002) { c.r = texture2D(t, v + d * split).r; c.b = texture2D(t, v - d * split).b; }
        if (useBg > .5) { vec4 q = texture2D(bg, v); c = mix(c, q.rgb / max(q.a, 1e-3), far(v) * smoothstep(.0, .2, q.a) * .92); }
        c += texture2D(b, v).rgb * bloom; c *= exposure * gain; c = aces(c); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, sat); c = c + lift * (1. - c) * (1. - l); c = mix(c, pow(c, vec3(1.35)) * tint, dark); c *= 1. - vig * smoothstep(.25, .95, length(d * vec2(min(asp, 1.6), 1.)) * 1.25);
        c = mix(c, vec3(1.), white); c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (h(v * vec2(913., 517.) + fract(time)) - .5) * .022; gl_FragColor = vec4(c, 1.); }`,
    { t: null, b: null, bg: null, z: null, nf: new THREE.Vector2(.08, 400), focus: 4, useBg: 1, exposure: 1, bloom: .6, split: 0, zoom: 0, time: 0, dark: 0, white: 0, sat: 1.1, vig: .5, asp: 1.7, lift: new THREE.Vector3(), gain: new THREE.Vector3(1, 1, 1), tint: new THREE.Vector3(.78, .5, .56) });
  }
  size(w, h, samples = this.samples) {
    this.free(); this.samples = samples; const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); this.bg = [0, 1].map(() => new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), o)); this.chain = []; this.ups = []; let x = w, y = h; for (let i = 0; i < 5; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); this.chain.push(new THREE.WebGLRenderTarget(x, y, o)); if (i < 4) this.ups.push(new THREE.WebGLRenderTarget(x, y, o)); } this.mix.uniforms.asp.value = w / h;
  }
  free() { this.main?.depthTexture?.dispose(); this.main?.dispose(); this.bg?.forEach(t => t.dispose()); this.chain?.forEach(t => t.dispose()); this.ups?.forEach(t => t.dispose()); }
  draw(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  render(scene, camera) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, camera); let src = this.main; const d = this.down.uniforms, u = this.up.uniforms;
    this.chain.forEach((t, i) => { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i === 0 ? 1 : 0; this.draw(this.down, t); src = t; }); let low = this.chain[4];
    for (let i = 3; i >= 0; i--) { u.t.value = this.chain[i].texture; u.low.value = low.texture; u.px.value.set(1 / low.width, 1 / low.height); this.draw(this.up, this.ups[i]); low = this.ups[i]; }
    const m = this.mix.uniforms; m.useBg.value = this.dof ? 1 : 0; if (this.dof) { const g = this.gather.uniforms, q = this.soft.uniforms, [A, B] = this.bg; g.t.value = this.main.texture; g.z.value = m.z.value = this.main.depthTexture; g.px.value.set(1 / this.main.width, 1 / this.main.height); g.focus.value = m.focus.value = this.focus; this.draw(this.gather, A); for (let i = 0; i < 2; i++) { const k = i ? .55 : 1.; q.t.value = A.texture; q.px.value.set(k / A.width, 0); this.draw(this.soft, B); q.t.value = B.texture; q.px.value.set(0, k / A.height); this.draw(this.soft, A); } m.bg.value = A.texture; }
    m.t.value = this.main.texture; m.b.value = low.texture; this.draw(this.mix, null);
  }
}
