"""Builds the fighters: python3 bake.py <ara3d-data/assets folder> <out folder> [name ...]

Reads the CC0 MakeHuman data in the npm package ara3d-data, mixes each body in cast.json, dresses it,
closes the fists, cuts the 163-bone rig down to the game's bones and writes one .glb plus textures each.
"""
import gzip, json, struct, sys, os
import numpy as np
from PIL import Image, ImageFilter, ImageChops

SRC, OUT = sys.argv[1], sys.argv[2]
def unpack(f):
    b = gzip.decompress(open(os.path.join(SRC, f), 'rb').read()); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); o = 8 + n
    return h['meta'], {a['name']: np.frombuffer(b, np.dtype(a['type'].replace('Array', '').lower().replace('float32', 'f4').replace('uint32', 'u4').replace('uint16', 'u2').replace('uint8', 'u1')), a['length'], o + a['offset']) for a in h['arrays']}
META, B = unpack('base.pack'); TM, T = unpack('targets.pack'); CAT = json.load(open(os.path.join(SRC, 'catalog.json')))
V0 = B['positions'].reshape(-1, 3).astype(float); FV = B['faceVerts'].reshape(-1, 4); FU = B['faceUVs'].reshape(-1, 4); UV = B['uvs'].reshape(-1, 2)
BONES = META['bones']; BI = {b['name']: i for i, b in enumerate(BONES)}
W = np.zeros((len(V0), len(BONES)), 'f4'); own = np.repeat(np.arange(len(V0)), np.diff(B['wOff'].astype(int))); np.add.at(W, (own, B['wBone']), B['wVal'])

def target(name):
    at, n, s = TM['targets'][name]; i = np.cumsum(T['idx'][at:at + n].astype(int))  # stored as steps
    c = [np.cumsum((T[a + 'lo'][at:at + n].astype('u2') | T[a + 'hi'][at:at + n].astype('u2') << 8).astype('i2').astype(int)).astype('i2') * s for a in 'xyz']
    return i, np.stack(c, 1)
def add(v, name, w):
    if abs(w) < 1e-4: return
    if name not in TM['targets']: MISSING.add(name); return
    i, d = target(name); np.add.at(v, i, d * w)
MISSING = set()
def split(x, lo, mid, hi):
    return {lo: max(0, 1 - 2 * x), mid: 1 - abs(2 * x - 1), hi: max(0, 2 * x - 1)}

def body(c):
    v = V0.copy(); g = {'male': c['sex'] == 'm', 'female': c['sex'] == 'f'}; age = {'young': 1 - c.get('old', 0), 'old': c.get('old', 0)}
    mus = split(c['muscle'], 'minmuscle', 'averagemuscle', 'maxmuscle'); wei = split(c['weight'], 'minweight', 'averageweight', 'maxweight')
    hei = split(c.get('height', .5), 'minheight', '', 'maxheight'); pro = split(c.get('ideal', .8), 'uncommonproportions', '', 'idealproportions')
    cup = split(c.get('cup', .5), 'mincup', 'averagecup', 'maxcup'); firm = split(c.get('firm', .8), 'minfirmness', 'averagefirmness', 'maxfirmness')
    for s, gw in g.items():
        if not gw: continue
        for a, aw in age.items():
            for r, rw in c['race'].items(): add(v, f'macrodetails/{r}-{s}-{a}', aw * rw)
            for m, mw in mus.items():
                for w, ww in wei.items():
                    k = aw * mw * ww
                    if k < 1e-4: continue
                    add(v, f'macrodetails/universal-{s}-{a}-{m}-{w}', k)
                    for h, hw in hei.items():
                        if h: add(v, f'macrodetails/height/{s}-{a}-{m}-{w}-{h}', k * hw)
                    for p, pw in pro.items():
                        if p: add(v, f'macrodetails/proportions/{s}-{a}-{m}-{w}-{p}', k * pw)
                    if s == 'female':
                        for q, qw in cup.items():
                            for f, fw in firm.items():
                                n = f'breast/female-{a}-{m}-{w}-{q}-{f}'
                                if n in TM['targets']: add(v, n, k * qw * fw)
    for n, w in c.get('shape', {}).items():
        for m in ([n] if '*' not in n else [n.replace('*', 'l'), n.replace('*', 'r')]): add(v, m, w)
    return v

# ---- rig ----
GAME = ['pelvis', 'spine1', 'spine2', 'chest', 'neck', 'head', 'jaw'] + [b + s for s in 'LR' for b in ['clav', 'armA', 'armB', 'foreA', 'foreB', 'hand', 'thighA', 'thighB', 'shinA', 'shinB', 'foot', 'toe']]
GI = {n: i for i, n in enumerate(GAME)}
def gamebone(n):
    s = n[-1] if n[-2:] in ('.L', '.R') else ''; b = n[:-2] if s else n
    for k, t in [('upperarm01', 'armA'), ('upperarm02', 'armB'), ('lowerarm01', 'foreA'), ('lowerarm02', 'foreB'), ('wrist', 'hand'), ('metacarpal', 'hand'), ('finger', 'hand'), ('clavicle', 'clav'), ('shoulder', 'clav'),
                 ('upperleg01', 'thighA'), ('upperleg02', 'thighB'), ('lowerleg01', 'shinA'), ('lowerleg02', 'shinB'), ('foot', 'foot'), ('toe', 'toe')]:
        if b.startswith(k): return t + s
    return {'root': 'pelvis', 'spine05': 'pelvis', 'pelvis': 'pelvis', 'spine04': 'spine1', 'spine03': 'spine2', 'spine02': 'chest', 'spine01': 'chest', 'breast': 'chest', 'neck01': 'neck', 'neck02': 'neck', 'neck03': 'neck', 'jaw': 'jaw', 'special04': 'jaw'}.get(b, 'jaw' if b.startswith(('tongue', 'oris04', 'oris05', 'oris06', 'oris07')) else 'head')
REDUCE = np.zeros((len(BONES), len(GAME)), 'f4')
for b in BONES: REDUCE[BI[b['name']], GI[gamebone(b['name'])]] = 1
GW = W @ REDUCE
def joint(v, n): return v[META['joints'][n]].mean(0)

def rot(axis, a):
    x, y, z = axis / np.linalg.norm(axis); c, s = np.cos(a), np.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])
def fist(v, amount, thumb=1.0):
    """Curl the fingers by walking each finger chain and skinning it with the full rig."""
    M = {b['name']: (np.eye(3), np.zeros(3)) for b in BONES}; order = []
    kids = {}
    for b in BONES: kids.setdefault(b['parent'], []).append(b['name'])
    def walk(n):
        for k in kids.get(n, []): order.append((k, n)); walk(k)
    for s in 'LR':
        order.clear(); walk('wrist.' + s); wr = joint(v, 'wrist.%s____head' % s)
        knuck = [joint(v, f'finger{i}-1.{s}____head') for i in range(2, 6)]; along = np.mean(knuck, 0) - wr; across = knuck[3] - knuck[0]; palm = np.cross(along, across); palm *= -1 if s == 'R' else 1; palm /= np.linalg.norm(palm)
        tip = joint(v, f'finger3-3.{s}____tail')
        if np.dot(tip - knuck[1], palm) < 0 : palm = palm
        for n, p in order:
            R, t = M.get(p, (np.eye(3), np.zeros(3))); h = joint(v, n + '____head'); L = np.eye(3)
            if n.startswith('finger') and n[6] in '2345':
                d = joint(v, n + '____tail') - h; ax = np.cross(d, palm); L = rot(ax, [1.32, 1.6, 1.05][int(n[8]) - 1] * amount * (1 + (int(n[6]) - 2) * .03))
            elif n.startswith('finger1'):
                k = int(n[8]) - 1; d = joint(v, n + '____tail') - h; to = knuck[1] + palm * .32 - along * .18 - h; ax = np.cross(d, to); L = rot(ax, [.5, .6, .75][k] * thumb * amount)
            hw = R @ h + t; R2 = R @ L; M[n] = (R2, hw - R2 @ h)
    o = np.zeros_like(v)
    for i, b in enumerate(BONES):
        w = W[:, i:i + 1]
        if not w.any(): continue
        R, t = M[b['name']]; o += w * (v @ R.T + t)
    lost = 1 - W.sum(1, keepdims=True); return o + lost * v

# ---- geometry helpers ----
def normals(v, faces):
    n = np.zeros_like(v)
    for a, b, c in ((0, 1, 2), (0, 2, 3)):
        f = faces[:, [a, b, c]]; k = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
        for q in range(3): np.add.at(n, f[:, q], k)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def top4(w):
    i = np.argsort(-w, 1)[:, :4]; k = np.take_along_axis(w, i, 1); k = k / np.maximum(k.sum(1, keepdims=True), 1e-9); q = np.round(k * 255).astype(int); q[:, 0] += 255 - q.sum(1); return i.astype('u1'), q.astype('u1')
class Part:
    def __init__(s, name, v, faces, fuv, uv, w, mat, morphs=None, nrm=None, col=None):
        key = faces.reshape(-1).astype(np.int64) * 10 ** 6 + fuv.reshape(-1); u, inv = np.unique(key, return_inverse=True); vi, ui = u // 10 ** 6, u % 10 ** 6; q = inv.reshape(-1, 4)
        t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
        s.name, s.mat, s.tri = name, mat, t.astype('u2' if len(u) < 65536 else 'u4'); n = normals(v, faces) if nrm is None else nrm
        s.pos, s.nrm, s.uv = v[vi].astype('f4'), n[vi].astype('f4'), np.stack([uv[ui, 0], 1 - uv[ui, 1]], 1).astype('f4'); s.j, s.w = top4(w[vi]); s.morphs = {k: m[vi].astype('f4') for k, m in (morphs or {}).items()}; s.col = None if col is None else col[vi]
def proxy(file, v, morphs):
    m, a = unpack(file); ref = a['refs'].reshape(-1, 3); wt = a['weights'].reshape(-1, 3); off = a['offsets'].reshape(-1, 3)
    sc = np.array([abs(v[s[0]][k] - v[s[1]][k]) / s[2] if s else 1 for k, s in enumerate(m['scale'] or [None] * 3)])
    fit = lambda x: (x[ref] * wt[..., None]).sum(1) + off * sc
    fv = a['faceVerts'].astype(int); fu = a['faceUVs'].astype(int); fs = a['faceSizes']
    F, U, o = np.zeros((len(fs), 4), int), np.zeros((len(fs), 4), int), 0
    for i, n in enumerate(fs.tolist()): F[i] = [*fv[o:o + n], fv[o + n - 1]][:4]; U[i] = [*fu[o:o + n], fu[o + n - 1]][:4]; o += n
    w = (GW[ref] * wt[..., None]).sum(1).clip(0); p = fit(v)
    return m, p, F, U, a['uvs'].reshape(-1, 2), w, {k: (d[ref] * wt[..., None]).sum(1) for k, d in morphs.items()}, a.get('deleteVerts', np.array([], int))

def smooth(v, faces, mask, n, k=.5):
    e = np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 3]], faces[:, [3, 0]]]); e = np.concatenate([e, e[:, ::-1]]); cnt = np.bincount(e[:, 0], minlength=len(v))[:, None].clip(1)
    for _ in range(n):
        s = np.zeros_like(v); np.add.at(s, e[:, 0], v[e[:, 1]]); v = np.where(mask[:, None], v * (1 - k) + s / cnt * k, v)
    return v
def garment(c, g, v, N, morphs):
    """A garment cut from the body: keep the faces inside `zones`, push them out, smooth them so muscles do not print through."""
    J = lambda n: joint(v, n + '____head')
    lim = {}; idx = GW.argmax(1); keep = np.zeros(len(v), bool); loose = np.zeros(len(v))
    for z in g['zones']:
        bones = [GI[b] for b in z['bones']]; m = np.isin(idx, bones)
        if 'from' in z:  # range along a limb, 0 at the joint `a`, 1 at `b`
            a, b = J(z['a']), J(z['b']); d = b - a; t = ((v - a) @ d) / (d @ d); m &= (t >= z['from']) & (t <= z['to']); loose[m] = np.interp(t[m], [z['from'], z['to']], z.get('loose', [0, 0]))
        if 'y' in z: y = [J(q[0])[1] + q[1] for q in z['y']]; m &= (v[:, 1] >= y[0]) & (v[:, 1] <= y[1])
        keep |= m
    keep[13380:] = False; F = keep[FV].all(1); faces, fuv = FV[F], FU[F]; used = np.zeros(len(v), bool); used[faces] = True
    p = v + N * (g.get('off', .06) + loose[:, None]); p = smooth(p, faces, used, g.get('smooth', 4)); p = v + (p - v); inside = ((p - v) * N).sum(1) < g.get('min', .035); p[inside] += (N * (g.get('min', .035) - ((p - v) * N).sum(1))[:, None])[inside]
    # Shade the hem so the edge reads as cloth
    rim = np.bincount(np.concatenate([faces.reshape(-1)]), minlength=len(v)); edge = used & (rim < 3)
    hide = used & ~edge if g.get('hide', 1) else np.zeros(len(v), bool)
    return p, faces, fuv, {k: d for k, d in morphs.items()}, hide, edge

def glb(path, parts, joints, extra):
    bin_, views, acc = bytearray(), [], []
    def put(a, ct, ty, target, norm=False, mm=False):
        while len(bin_) % 4: bin_.append(0)
        views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': a.nbytes, 'target': target}); bin_.extend(a.tobytes()); d = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a), 'type': ty}
        if norm: d['normalized'] = True
        if mm: d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
        acc.append(d); return len(acc) - 1
    meshes, nodes = [], []
    for p in parts:
        nb = np.concatenate([np.round(p.nrm * 127).astype('i1'), np.zeros((len(p.nrm), 1), 'i1')], 1)
        at = {'POSITION': put(p.pos, 5126, 'VEC3', 34962, mm=True), 'NORMAL': put(nb, 5120, 'VEC4', 34962, True), 'TEXCOORD_0': put(p.uv, 5126, 'VEC2', 34962), 'JOINTS_0': put(p.j, 5121, 'VEC4', 34962), 'WEIGHTS_0': put(p.w, 5121, 'VEC4', 34962, True)}
        if p.col is not None: at['COLOR_0'] = put(p.col.astype('u1'), 5121, 'VEC4', 34962, True)
        pr = {'attributes': at, 'indices': put(p.tri.reshape(-1), 5123 if p.tri.dtype == 'u2' else 5125, 'SCALAR', 34963)}; names = []
        for k, m in p.morphs.items():
            if np.abs(m).max() > 1e-4: pr.setdefault('targets', []).append({'POSITION': put(m, 5126, 'VEC3', 34962, mm=True)}); names.append(k)
        meshes.append({'name': p.name, 'primitives': [pr], 'extras': {'targetNames': names, 'material': p.mat}}); nodes.append({'name': p.name, 'mesh': len(meshes) - 1})
    j = {'asset': {'version': '2.0', 'generator': 'Iron Circuit bake.py', 'copyright': 'CC0, from MakeHuman data'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}], 'extras': {'bones': GAME, 'joints': joints, **extra}}
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); bin_ += b'\0' * (-len(bin_) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(bin_)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(bin_), b'BIN\0') + bytes(bin_))

# ---- textures ----
def tex(src, dst, size, tint=None, q=84, gain=1.0):
    p = os.path.join(OUT, dst)
    im = Image.open(os.path.join(SRC, 'textures', src)); alpha = 'A' in im.getbands() or 'transparency' in im.info; im = im.convert('RGBA' if alpha else 'RGB')
    if max(im.size) > size: im = im.resize((size, round(size * im.size[1] / im.size[0])), Image.LANCZOS)
    if tint:
        a = np.asarray(im).astype(float); L = a[..., :3].mean(-1, keepdims=True) / 255; L = L / max(1e-3, np.percentile(L[a[..., 3] > 128] if alpha else L, 92)); t = np.array([int(tint[i:i + 2], 16) for i in (1, 3, 5)]) ; a[..., :3] = (t * np.clip(L, 0, 1.6) * gain).clip(0, 255); im = Image.fromarray(a.astype('u1'), im.mode)
    im = im.convert('RGB') if dst.endswith('_eye.webp') else im; im.save(p, 'WEBP', quality=q, method=6, **({'alpha_quality': 90} if alpha else {})); return dst
def relief(src, dst, size, k=1.1):
    """Tangent-space normal map from the fine light and dark detail of a colour texture."""
    L = Image.open(os.path.join(SRC, 'textures', src)).convert('L').resize((size, size), Image.LANCZOS); L = L.filter(ImageFilter.GaussianBlur(1.1)); a = np.asarray(L).astype(float); lo = np.asarray(L.filter(ImageFilter.GaussianBlur(size / 90))).astype(float); h = (a - lo) / 40
    dx, dy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0); n = np.stack([-dx * k, dy * k, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); Image.fromarray(((n * .5 + .5) * 255).astype('u1')).save(os.path.join(OUT, dst), 'WEBP', quality=82, method=6); return dst

def find(kind, id): return next(x for x in CAT[kind] if x['id'] == id)
def build(name, c):
    v = body(c); open_ = v.copy(); v = fist(v, 1.0); half = fist(open_, .22, .4)
    ground = v[:13380, 1].min(); v[:, 1] -= ground; half[:, 1] -= ground; open_[:, 1] -= ground
    morphs = {'open': half - v}
    for k, ts in {'pain': c.get('pain', {'mouth-open': .55, 'eye-left-slit': .7, 'eye-right-slit': .7, 'eyebrows-left-down': .8, 'eyebrows-right-down': .8, 'mouth-retraction': .5}), 'yell': {'mouth-open': .95, 'eyebrows-left-down': 1, 'eyebrows-right-down': 1, 'nose-compression': .6}, 'blink': {'eye-left-closure': 1, 'eye-right-closure': 1}}.items():
        d = np.zeros_like(v)
        for t, w in ts.items():
            pre = 'expression/units/' + max(c['race'], key=c['race'].get) + '/' + t; add(d, pre, w)
        morphs[k] = d
    N = normals(v[:13380], FV); N = np.concatenate([N, np.zeros((len(v) - 13380, 3))])
    parts, hide = [], np.zeros(len(v), bool); S = c.get('tall', v[:13380, 1].max() * .1) / v[:13380, 1].max()
    def push(pn, p, F, U, uv, w, mat, mo, nrm=None, col=None): parts.append(Part(pn, p * S, F, U, uv, w, mat, {k: m * S for k, m in mo.items()}, nrm, col))
    skin = find('skins', c['skin'])['material']['diffuse']; skin = skin.replace('.jpg', '_bare.jpg') if c.get('bare') else skin
    T_ = lambda s: f'{name}_{s}.webp'
    for i, g in enumerate(c.get('cut', [])):
        p, F, U, mo, hd, edge = garment(c, g, v, N, morphs); hide |= hd
        # Red: distance from the hem in decimetres. Green: how far round to the outside of the leg. The shader draws trims and stripes from these.
        col = np.zeros((len(v), 4), int); col[:, 3] = 255; u = np.unique(F); ed = p[np.flatnonzero(edge)]
        col[u, 0] = (np.array([np.sqrt(((ed - q) ** 2).sum(1).min()) for q in p[u]]).clip(0, 1) * 255) if len(ed) else 255
        sg = np.where(v[:, 0] > 0, 1, -1); hip, kn = joint(v, 'upperleg01.L____head'), joint(v, 'lowerleg01.L____head'); tt = ((v[:, 1] - hip[1]) / (kn[1] - hip[1])).clip(0, 2); cx, cz = hip[0] + (kn[0] - hip[0]) * tt, hip[2] + (kn[2] - hip[2]) * tt; dx, dz = v[:, 0] * sg - cx, v[:, 2] - cz
        col[:, 1] = ((dx / np.hypot(dx, dz).clip(1e-3)).clip(0, 1) * 255).astype(int)
        push(g.get('name', 'cut%d' % i), p, F, U, UV, GW, {'kind': 'cloth', 'rough': g.get('rough', .7), 'metal': g.get('metal', 0), 'weave': g.get('weave', 1), 'two': 1, 'color': g['color'], 'trim': g.get('trim'), 'stripe': g.get('stripe'), 'trimw': g.get('trimw', .14)}, mo, col=col)
    for kind, key in (('outfits', 'outfit'), ('shoes', 'shoes'), ('hats', 'hat'), ('hair', 'hair'), ('eyebrows', 'brows'), ('eyelashes', 'lashes')):
        spec = c.get(key)
        if not spec: continue
        spec = spec if isinstance(spec, dict) else {'id': spec}; it = find(kind, spec['id']); m, p, F, U, uv, w, mo, dele = proxy(it['file'], v, morphs); mat = it['material']; mask = mat['alpha'] == 'mask'
        if kind in ('outfits', 'shoes'): hide[dele] = True
        if 'crop' in spec: k = (p[F][..., 1] > spec['crop']).all(1); F, U = F[k], U[k]; hide[(v[:, 1] < spec['crop'])] = False
        if kind in ('hair', 'hats', 'eyebrows', 'eyelashes') and kind == 'hair':
            low = p[:, 1] < joint(v, 'neck02____head')[1]; hw = np.zeros_like(w); hw[:, GI['head']] = 1; w = np.where(w.sum(1, keepdims=True) > 0, w * .0 + hw, hw)
        src = spec.get('tex') or mat.get('dye' if spec.get('tint') else 'diffuse') or mat['diffuse']; size = {'outfits': 1024, 'hair': 1024, 'shoes': 512}.get(kind, 256)
        out = {'kind': 'hair' if kind == 'hair' else 'lash' if mask else 'cloth', 'map': tex(src, T_(key), size, spec.get('tint'), gain=spec.get('gain', 1)), 'rough': spec.get('rough', mat['roughness']), 'two': 1 if mask or mat['doubleSided'] else 0}
        if mat.get('normal') and kind == 'outfits': out['normal'] = tex(mat['normal'], T_(key + '_n'), 1024, q=80)
        if mask: out['cut'] = 1
        push(key, p, F, U, uv, w, out, mo)
    m, p, F, U, uv, w, mo, _ = proxy(CAT['eyeMesh'], v, morphs); hw = np.zeros_like(w); hw[:, GI['head']] = 1; e_ = find('eyes', c.get('eyes', 'brown'))['material']['diffuse']; al = np.asarray(Image.open(os.path.join(SRC, 'textures', e_)).convert('RGBA'))[..., 3]; q = uv[U].mean(1); k = al[((1 - q[:, 1]) * (al.shape[0] - 1)).astype(int).clip(0, al.shape[0] - 1), (q[:, 0] * (al.shape[1] - 1)).astype(int).clip(0, al.shape[1] - 1)] > 200; push('eyes', p, F[k], U[k], uv, hw, {'kind': 'eye', 'map': tex(e_, T_('eye'), 256), 'rough': .06}, {})
    t = find('teeth', 'teeth_base'); m, p, F, U, uv, w, mo, _ = proxy(t['file'], v, morphs); push('teeth', p, F, U, uv, w, {'kind': 'teeth', 'map': tex(t['material']['diffuse'], 'teeth.webp', 256), 'rough': .4}, mo)
    F = ~hide[FV].all(1); used = F
    push('body', v, FV[used], FU[used], UV, GW, {'kind': 'skin', 'map': tex(skin, T_('skin'), int(os.environ.get("SKIN", 2048)), q=80), 'normal': relief(skin, T_('skin_n'), 1024), 'rough': .5}, morphs, N)
    # Darken the hollows between muscles
    e = np.concatenate([FV[:, [0, 1]], FV[:, [1, 2]], FV[:, [2, 3]], FV[:, [3, 0]]]); e = np.concatenate([e, e[:, ::-1]]); cnt = np.bincount(e[:, 0], minlength=len(v)).clip(1); hollow = np.zeros(len(v))
    for ring in (1, 5):
        q = v.copy()
        for _ in range(ring): a = np.zeros_like(q); np.add.at(a, e[:, 0], q[e[:, 1]]); q = a / cnt[:, None]
        hollow += ((q - v) * N).sum(1) * (9 if ring == 1 else 5)
    for _ in range(2): a = np.zeros(len(v)); np.add.at(a, e[:, 0], hollow[e[:, 1]]); hollow = hollow * .4 + a / cnt * .6
    shade = np.full((len(v), 4), 255); shade[:, :3] = (255 * (1 - hollow.clip(-.12, .62)).clip(0, 1.0))[:, None]; b_ = parts[-1]; key = np.unique(FV[used].reshape(-1).astype(np.int64) * 10 ** 6 + FU[used].reshape(-1)); b_.col = shade[key // 10 ** 6]
    J = {}
    for s in 'LR':
        for g, b in (('clav', 'clavicle'), ('armA', 'upperarm01'), ('foreA', 'lowerarm01'), ('hand', 'wrist'), ('thighA', 'upperleg01'), ('shinA', 'lowerleg01'), ('foot', 'foot'), ('toe', 'toe1-1')): J[g + s] = (joint(v, f'{b}.{s}____head') * S).round(5).tolist()
        J['knuckle' + s] = (np.mean([joint(open_, f'finger{i}-1.{s}____head') for i in range(2, 6)], 0) * S).round(5).tolist(); J['toetip' + s] = (joint(v, f'toe1-1.{s}____tail') * S).round(5).tolist()
        J['thumb' + s] = (joint(open_, f'finger1-1.{s}____head') * S).round(5).tolist()
    for g, b in (('pelvis', 'spine05'), ('spine1', 'spine04'), ('spine2', 'spine03'), ('chest', 'spine02'), ('neck', 'neck01'), ('head', 'head'), ('jaw', 'jaw')): J[g] = (joint(v, b + '____head') * S).round(5).tolist()
    top = v[:13380, 1].max() * S; J['top'] = [0, round(top, 4), 0]
    glb(os.path.join(OUT, name + '.glb'), parts, J, {'height': round(top, 4)}); print(name, 'height %.2f' % top, 'tris', sum(len(p.tri) for p in parts), [p.name for p in parts], round(sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT) if f.startswith(name + '_') or f == name + '.glb') / 1e6, 2), 'MB')

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); cast = json.load(open(os.environ.get('CAST') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cast.json')))
    for n in sys.argv[3:] or cast: build(n, cast[n])
    if MISSING: print('missing targets', sorted(MISSING)[:20])
