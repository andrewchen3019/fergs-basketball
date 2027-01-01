"""Makes the players of five on five out of the artist's models: python -I tools/export_players.py <name> <model> <out folder>

Needs Blender's Python module (pip install bpy numpy scipy). Reads a .blend or .glb and writes <name>.glb and <name>.fur.
The originals mostly sit. Here every one of them is stood up: the limbs become parts of their own, each with its joint at
its origin, the legs pointing down with the toes ahead, the arms along +Y. A jersey is fitted round the body, and fur that
would grow through it is left out. All in units of the original (about 4 tall), Y up, facing +Z; the soles are at y = 0.
"""
import json
import struct
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from scipy.ndimage import gaussian_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

STRANDS = 16000
WIDTH = 0.0118
# parts: the beginning of an object's name -> where it belongs ('arm' and 'leg' are split into left and right; None: left out)
# torso: what the jersey is fitted round; hem, neck: its lower and upper edge, as a share of the torso's height
# hips: where the legs are joined on, when trousers hide it
# crown: the top of the head without ears; pitch: degrees the toes are turned down, for a flat sole
# eyes: how far they are pulled out of the face, where fewer triangles would bury them
# one: all the fur is one mesh, and each strand belongs to the part it grows on; big: what is longer than this keeps more triangles
# shrink: accessories made smaller towards a point (and moved aside), so that the number can be read
MIFFY = dict(scale=25, torso=['Pear shaped body'], hem=0.16, neck=0.95, one='Short pile', crown='Head', parts={
        'Pear shaped body': 'body', 'Floppy arm': 'arm', 'Rounded foot': 'leg', 'Folded side label': None, 'Woven label': None, 'Label border': None, 'Woven bunny': None, '': 'head'})
CAST = {
    'targetbear': dict(scale=18, torso=['Soft body'], hem=0.2, neck=0.93, eyes=('Inset eye', 0.05), crown='Soft round face', parts={
        'Soft body': 'body', 'Little arm': 'arm', 'Seated leg': 'leg', 'Padded foot': 'leg', 'Paw stitches': 'leg', 'Pleated velvet bow': 'bow', 'Rolled edge': 'bow', 'Bow centre': 'bow', '': 'head'}, shrink={'bow': (0.42, 1.02)}),
    'cinnamonbear': dict(scale=16, torso=['Stuffed belly'], hem=0.16, neck=0.93, crown='Round head', parts={
        'Stuffed belly': 'body', 'Outstretched arm': 'arm', 'Floppy leg': 'leg', 'Round foot': 'leg', 'Suede sole': 'leg', 'Neck ribbon': 'body', 'Folded loop': 'bow', 'Woven selvedge': 'bow', 'Cut ribbon end': 'bow', 'Hem': 'bow', 'Wrapped knot': 'bow', '': 'head'}, shrink={'bow': (0.75, 0.95)}),
    'hoppy': dict(scale=18, torso=['Pear shaped body'], hem=0.18, neck=0.9, pitch=26, crown='Cheeks and crown', parts={
        'Pear shaped body': 'body', 'Cotton tail': 'body', 'Neck ribbon': 'body', 'Neck': 'body', 'Long paw': 'arm', 'Jointed hind leg': 'leg', 'Hind foot': 'leg', 'Printed egg sole': 'leg', 'Folded loop': 'bow', 'Woven selvedge': 'bow', 'Cut ribbon end': 'bow', 'Hem': 'bow', 'Wrapped knot': 'bow', '': 'head'}, shrink={'bow': (0.6, 0.95)}),
    'poonda': dict(scale=18, torso=['Plump belly', 'Black shoulder band'], hem=0.2, neck=0.84, crown='Rounded head', parts={
        'Plump belly': 'body', 'Black shoulder band': 'body', 'Foreleg': 'arm', 'Haunch': 'leg', 'Big foot': 'leg', 'Black felt pad': 'leg', 'National Zoo': 'leg', '': 'head'}),
    'lion': dict(scale=1, torso=['Plump haunches'], hem=0.2, neck=0.93, crown='Continuous muzzle', parts={
        'Plump haunches': 'body', 'Floppy foreleg': 'arm', 'Oversized hind paw': 'leg', '': 'head'}),
    'scarfbear': dict(scale=1, torso=['Body'], hem=0.2, neck=0.84, crown='Polar bear', parts={
        'Body': 'body', 'Outstretched paw': 'arm', 'Boot-shaped': 'leg', 'Toe embroidery': 'near', 'Paw embroidery': 'near', 'Wrapped collar': 'body', 'Knit loops • Wrapped': 'body', 'Striped end': 'bow', 'Knit loops • Striped': 'bow', 'Twisted red fringe': 'bow', '': 'head'}, shrink={'bow': (0.36, 1, 0.42, 0, -0.3)}),
    'zionbear': dict(scale=1, torso=['Bear • belly'], hem=0.2, neck=0.95, crown='Bear • wide cheeks', parts={
        'Bear • belly': 'body', 'Loose arm': 'arm', 'Honey paw': 'arm', 'Splayed foot': 'leg', 'Oval sole': 'leg', '': 'head'}, without='Ranger vest'),
    'bunny': dict(scale=1, torso=['Pear-shaped torso'], hem=0.2, neck=0.93, crown='Bunny • round cheeks', parts={
        'Pear-shaped torso': 'body', 'Cotton tail': 'body', 'Forepaw': 'arm', 'Hind paw': 'leg', '': 'head'}),
    'dukebear': dict(scale=1, torso=['Sweatshirt', 'Belly'], hem=0.3, neck=0.93, pitch=16, crown='Head • rounded', parts={
        'Belly': 'body', 'Sweatshirt': 'body', 'Hem': 'body', 'Hood': None, 'Letter': None, 'Outline': None, 'Arm': 'arm', 'Gathered': 'arm', 'Cuff': 'arm', 'Boot': 'leg', 'Sole': 'leg', '': 'head'}),
    'sweatermonkey': dict(scale=0.42, big=0.45, torso=['Sweater', 'Seat'], hem=0.3, neck=0.93, crown='Sock head', colours={'Sweater': (0.49, 0.0, 0.0), 'Striped sleeve': ((0.29, 0.32, 0.02), (0.49, 0.0, 0.0), (0.97, 0.12, 0.0), (0.25, 0.14, 0.39))}, parts={
        'Seat': 'body', 'Sweater': 'body', 'Turned hem': None, 'Top stitching': None, 'Rolled collar': 'body', 'Leg': 'leg', 'Arm': 'arm', 'Striped sleeve': 'arm', '': 'head'}),
    'polarbear': dict(scale=0.5, big=0.45, torso=['Tummy'], hem=0.16, neck=0.9, crown='Head', parts={
        'Tummy': 'body', 'Arm': 'arm', 'Leg': 'leg', 'Foot': 'leg', 'Toe pad': 'leg', 'Neck ribbon': 'body', 'Bow': 'bow', 'Ribbon end': None, 'Knot': 'bow', '': 'head'}, shrink={'bow': (0.6, 0.95)}),
    'piggy': dict(scale=0.62, big=0.45, torso=['Bean filled tummy', 'Ruff'], hem=0.14, neck=0.9, crown='Head', parts={
        'Bean filled tummy': 'body', 'Ruff': 'body', 'Tail': 'body', 'Soft arm': 'arm', 'Front trotter': 'arm', 'Soft leg': 'leg', 'Back trotter': 'leg', '': 'head'}),
    'longhorn': dict(scale=0.62, big=0.45, torso=['Tummy'], hem=0.14, neck=0.92, crown='Head', parts={
        'Tummy': 'body', 'Foreleg': 'arm', 'Fore hoof': 'arm', 'Pressed seam Fore': 'arm', 'Short stitches Fore': 'arm', 'Hind leg': 'leg', 'Hind hoof': 'leg', 'Pressed seam Hind': 'leg', 'Short stitches Hind': 'leg', '': 'head'}),
    'smokeybear': dict(scale=0.5, big=0.45, torso=['Belly'], hem=0.1, neck=0.9, crown='Head', hips=(0.42, 1.55, 0), parts={
        'Belly': 'body', 'Belt': 'body', 'Bartack': 'body', 'Top stitch': 'body', 'Fly stitching': 'body', 'Trouser leg': 'leg', 'Turn up': 'leg', 'Cuff seam': 'leg', 'Pocket': None, 'Outer seam': 'leg', 'Paw': 'leg', 'Resting arm': 'arm', 'Bent arm': 'arm', 'Thumb': 'arm', '': 'head'}),
    'rainbowmonkey': dict(scale=12.5, torso=['Stuffed torso'], hem=0.18, neck=0.92, one='Short pile', crown='Striped head', parts={
        'Stuffed torso': 'body', 'Candy stripe sleeve': 'arm', 'Ribbed mitten': 'arm', 'Candy stripe leg': 'leg', 'Ribbed sock': 'leg', 'Rolled cuff': 'near', 'Tail': 'body', 'Scarf': 'body', 'Fringe': 'body', 'Heart': None, '': 'head'}),
    'cocacolabear': dict(scale=27, torso=['Bean body'], hem=0.2, neck=0.9, one='Short pile', crown='Polar bear head', parts={
        'Bean body': 'body', 'Forepaw': 'arm', 'Seated haunch': 'leg', 'Upturned back paw': 'leg', 'Toe embroidery': 'leg', 'Red pin': None, 'Pin lettering': None, '': 'head'}),
    'frenchbunny': dict(scale=15, torso=['Body', 'Tummy panel'], hem=0.16, neck=0.93, one='Short pile', crown='Head', parts={
        'Body': 'body', 'Tummy panel': 'body', 'Cotton tail': 'body', 'Soft arm': 'arm', 'Cream mitten': 'arm', 'Hind leg': 'leg', '': 'head'}),
    'pinkmiffy': MIFFY,
    'purplemiffy': MIFFY,
    'minifergs': dict(scale=1, torso=['Head and belly'], span=(0.17, 0.53), jersey_only=True, parts={'Head and belly': 'body', '': None}),
}
FINISH = {'plush': 0.86, 'cloth': 0.8, 'satin': 0.4, 'gloss': 0.13}
AXES = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)  # Blender's axes -> Y up, facing +Z


def between(a, b):
    """the shortest turn from direction a to b, as a 3x3 matrix"""
    return np.array(Vector(a).rotation_difference(Vector(b)).to_matrix())


def lies_under(o, name):
    while o:
        if o.name.startswith(name):
            return True
        o = o.parent
    return False


def colour_of(mat):
    if not mat:
        return (0.5, 0.5, 0.5), 0.8
    n = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    return tuple(n.inputs['Base Color'].default_value[:3]), n.inputs['Roughness'].default_value


def finish(rough):
    return min(FINISH, key=lambda k: abs(FINISH[k] - rough))


def mesh_of(o, budget):
    """-> corners (n,3 per triangle) of positions, normals and colours, and their finish, of fewer triangles"""
    dg = bpy.context.evaluated_depsgraph_get()
    m = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    t = bpy.data.objects.new('tmp', m)
    bpy.context.scene.collection.objects.link(t)
    m.calc_loop_triangles()
    n = len(m.loop_triangles)
    if n > budget:
        d = t.modifiers.new('d', 'DECIMATE')
        d.ratio = budget / n
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        m = bpy.data.meshes.new_from_object(t.evaluated_get(dg), depsgraph=dg)
    m.calc_loop_triangles()
    tri = np.array([x.vertices[:] for x in m.loop_triangles]).reshape(-1, 3)
    loops = np.array([x.loops[:] for x in m.loop_triangles]).reshape(-1, 3)
    mats = np.array([x.material_index for x in m.loop_triangles])
    co = np.array([v.co[:] for v in m.vertices]).reshape(-1, 3)
    look = [colour_of(s) for s in (m.materials[:] or [None])]
    col = np.array([look[min(i, len(look) - 1)][0] for i in mats])[:, None, :].repeat(3, 1)
    ca = m.color_attributes[0] if len(m.color_attributes) else None
    if ca:
        c = np.array([x.color[:3] for x in ca.data])
        col = c[loops if ca.domain == 'CORNER' else tri]
    w = np.array(o.matrix_world)
    co = (co @ w[:3, :3].T + w[:3, 3]) @ AXES.T
    fin = np.array([finish(look[min(i, len(look) - 1)][1]) for i in mats])
    bpy.data.objects.remove(t)
    return co, tri, col, fin


def smooth(co, tri):
    n = np.zeros_like(co)
    f = np.cross(co[tri[:, 1]] - co[tri[:, 0]], co[tri[:, 2]] - co[tri[:, 0]])
    for k in range(3):
        np.add.at(n, tri[:, k], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def comps(co, tri):
    e = np.concatenate([tri[:, :2], tri[:, 1:]])
    return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(co), len(co))))


def strands_of(o):
    """-> (n, 4, 3) points from root to tip, (n, 3) colours"""
    w = np.array(o.matrix_world)
    if o.type == 'CURVES':
        c = o.data
        p = np.empty(len(c.points) * 3, np.float32)
        c.attributes['position'].data.foreach_get('vector', p)
        p = p.reshape(-1, 3).astype(float)
        first = np.array([x.first_point_index for x in c.curves])
        size = np.array([x.points_length for x in c.curves])
        out = []
        for k in range(4):
            f = (size - 1) * k / 3
            i = np.minimum(f.astype(int), size - 2)
            r = (f - i)[:, None]
            out.append(p[first + i] * (1 - r) + p[first + i + 1] * r)
        pts = np.stack(out, 1)
        col = np.tile(np.array(colour_of(o.material_slots[0].material)[0]), (len(pts), 1))
    else:  # a strip of triangles: pairs of points from the root on, and the tip
        m = o.data
        p = np.empty(len(m.vertices) * 3, np.float32)
        m.vertices.foreach_get('co', p)
        p = p.reshape(-1, 3).astype(float)
        ca = m.color_attributes[0]
        c = np.empty(len(ca.data) * 4, np.float32)
        ca.data.foreach_get('color', c)
        c = c.reshape(-1, 4)[:, :3].astype(float)
        if ca.domain == 'CORNER':
            lv = np.empty(len(m.loops), int)
            m.loops.foreach_get('vertex_index', lv)
            v = np.zeros((len(p), 3))
            v[lv] = c
            c = v
        e = np.empty(len(m.edges) * 2, int)
        m.edges.foreach_get('vertices', e)
        e = e.reshape(-1, 2)
        k, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(p), len(p))))
        order = np.argsort(l, kind='stable')
        size = np.bincount(l, minlength=k)
        first = np.cumsum(size) - size
        out, tones = [], []
        for n in np.unique(size[(size > 2) & (size % 2 == 1)]):
            i = order[first[size == n][:, None] + np.arange(n)]
            q = p[i]
            line = np.stack([*((q[:, h] + q[:, h + 1]) / 2 for h in range(0, n - 1, 2)), q[:, -1]], 1)
            if len(line[0]) == 2:
                line = np.stack([line[:, 0], line.mean(1), line[:, 1]], 1)
            at = np.linspace(0, len(line[0]) - 1, 4)
            f = np.minimum(at.astype(int), len(line[0]) - 2)
            r = (at - f)[None, :, None]
            out.append(line[:, f] * (1 - r) + line[:, f + 1] * r)
            tones.append(c[i].mean(1))
        pts, col = np.concatenate(out), np.concatenate(tones)
    return (pts @ w[:3, :3].T + w[:3, 3]) @ AXES.T, col


def old_fur(path):
    """the coats of an earlier export: part name -> strands in the space of that part, colours"""
    raw = open(path, 'rb').read()
    n = struct.unpack('<I', raw[:4])[0]
    at = 4 + n
    for c in json.loads(raw[4:4 + n]):
        pts = np.frombuffer(raw, '<i2', c['count'] * 12, at).reshape(-1, 4, 3) / 32767 * c['half'] + c['centre']
        at += c['count'] * 28
        yield c['part'], pts, np.tile(np.array(c['colours'][0]) / 0.64, (len(pts), 1))


def main(name, source, out):
    cast = CAST[name]
    if source.endswith('.blend'):
        bpy.ops.wm.open_mainfile(filepath=source, use_scripts=False)
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=source)
    bpy.context.view_layer.update()
    K, rng = cast['scale'], np.random.default_rng(7)
    keys = sorted(cast['parts'], key=len, reverse=True)
    base = lambda o: o.name.split('.0')[0].removeprefix('Nap \u2022 ')
    group = lambda o: cast['parts'][next(k for k in keys if base(o).startswith(k))]
    kinds = ('MESH', 'CURVE', 'CURVES')
    objs = [o for o in bpy.context.scene.objects if o.type in kinds and not base(o).startswith('Sweep') and not lies_under(o, cast.get('without', '\0'))]
    skin, fur = [], []  # [group, co, tri, col, fin, name], [group, strands, colours]
    for o in objs:
        if base(o) == cast.get('one'):
            whole = o
            continue
        g = group(o)
        if g is None and not cast.get('one'):
            continue
        if o.type == 'CURVES' or 'pile' in o.name:
            pts, col = strands_of(o)
            fur.append([g, pts * K, col, o.name])
            continue
        n = sum(len(p.vertices) - 2 for p in o.data.polygons) if o.type == 'MESH' else 0
        big = max((o.matrix_world @ Vector(a) - o.matrix_world @ Vector(b)).length for a in o.bound_box for b in o.bound_box) * K > cast['big'] if 'big' in cast else n > 5000 and K > 1 or n > 2900 and K == 1
        co, tri, col, fin = mesh_of(o, 1500 if big else 200 if o.type == 'CURVE' else 360)
        for k, tones in cast.get('colours', {}).items():  # striped by a texture: in rings along the limb
            if base(o).startswith(k):
                x = co[tri].mean(1)[:, 0]
                col = np.tile(np.array(tones), (len(col), 1)).reshape(-1, 1, 3).repeat(3, 1) if np.ndim(tones) == 1 else np.array(tones)[(np.abs(x) * 9).astype(int) % len(tones)][:, None].repeat(3, 1)
        skin.append([g, co * K, tri, col, fin, o.name])
    if cast.get('one'):  # every strand goes with the part whose skin its root is on
        pts, col = strands_of(whole)
        pts = pts * K
        d = np.stack([cKDTree(s[1][np.unique(s[2])]).query(pts[:, 0])[0] for s in skin])
        on = d.argmin(0)
        fur += [[s[0], pts[on == i], col[on == i], s[5]] for i, s in enumerate(skin) if s[0] is not None and (on == i).any()]
        skin = [s for s in skin if s[0] is not None]
    if name == 'dukebear':
        world = {o.name: np.array(o.matrix_world) for o in objs}
        for part, pts, col in old_fur(source.replace('.glb', '.fur')):
            g = cast['parts'][next(k for k in keys if part.startswith(k))]
            w = world[part]  # the points are in the part's own Y up space
            pts = ((pts @ AXES) @ w[:3, :3].T + w[:3, 3]) @ AXES.T
            fur.append([g, pts, col, part])

    if 'eyes' in cast:
        for s in skin:
            if s[5].startswith(cast['eyes'][0]):
                s[1] = s[1] + [0, 0, cast['eyes'][1]]

    # stitches lie on whichever limb is nearest
    limbs = [s for s in skin if s[0] in ('arm', 'leg')]
    for s in skin:
        if s[0] == 'near':
            c = s[1].mean(0)
            s[0] = min(limbs, key=lambda l: np.linalg.norm(l[1] - c, axis=1).min())[0]
            for f in fur:
                if f[0] == 'near' and f[3] == s[5]:
                    f[0] = s[0]
    # left and right apart: 0 is at -x, 1 at +x
    split = []
    for g, co, tri, col, fin, nm in skin:
        if g not in ('arm', 'leg'):
            split.append([g, co, tri, col, fin, nm])
            continue
        k, l = comps(co, tri)
        side = np.array([co[l == i][:, 0].mean() > 0 for i in range(k)])[l]
        for i in (0, 1):
            f = side[tri[:, 0]] == i
            if f.any():
                split.append([f'{g}{i}', co, tri[f], col[f], fin[f], nm])
    skin = split
    fur = [x for g, p, c, nm in fur for x in ([[f'{g}{i}', p[f], c[f], nm] for i in (0, 1) for f in [(p[:, 0, 0] > 0) == i]] if g in ('arm', 'leg') else [[g, p, c, nm]])]

    torso = [s for s in skin if any(s[5].startswith(t) for t in cast['torso'])]
    tco = np.concatenate([s[1] for s in torso])
    lo, hi = tco[:, 1].min(), tco[:, 1].max()
    y0, y1 = (lo + (hi - lo) * k for k in cast.get('span', (cast.get('hem'), cast.get('neck'))))
    mid = tco[(tco[:, 1] > y0) & (tco[:, 1] < y1)].mean(0)

    # accessories that would hide the number: smaller, towards their top
    for g, (k, top, *aside) in cast.get('shrink', {}).items():
        c = np.concatenate([s[1] for s in skin if s[0] == g])
        at = np.array([np.median(c[:, 0]), c[:, 1].min() + np.ptp(c[:, 1]) * top, np.percentile(c[:, 2], 60)])
        for s in [*skin, *fur]:
            if s[0] == g:
                s[1] = at + (s[1] - at) * k + (aside or [0, 0, 0])
                s[0] = 'body'

    # ---------------------------------------------------------------- the jersey
    trees = [BVHTree.FromPolygons(s[1].tolist(), s[2].tolist()) for s in torso]
    A, R = 72, 30
    rad = np.zeros((R + 1, A))
    for j in range(R + 1):
        y = y0 + (y1 - y0) * j / R
        for a in range(A):
            t = 2 * np.pi * a / A
            d = Vector((np.sin(t), 0, np.cos(t)))
            for tree in trees:
                hit = tree.ray_cast(Vector((mid[0], y, mid[2])) + d * 9, -d)
                if hit[0] is not None:
                    rad[j, a] = max(rad[j, a], 9 - hit[3])
    rad = np.where(rad == 0, rad[rad > 0].min(), rad)
    wide = rad.mean(1).argmax()
    for j in range(wide):  # below the belly the cloth hangs
        rad[j] = np.maximum(rad[j], rad[wide] * (1 - 0.07 * (wide - j) / max(wide, 1)))
    size = 1.35 if name == 'minifergs' else 1
    rad = gaussian_filter(rad, (1.2, 1.6), mode=('nearest', 'wrap')) + 0.055 * size
    jv, juv = [], []
    for j in range(R + 1):
        for a in range(A + 1):
            t = 2 * np.pi * a / A
            r = rad[j, a % A]
            jv.append([mid[0] + np.sin(t) * r, y0 + (y1 - y0) * j / R, mid[2] + np.cos(t) * r])
            juv.append([a / A + 0.25, j / R])
    juv = np.array(juv)  # the front is the middle of the left half of the picture; it repeats
    jv = np.array(jv)
    jt = np.array([[p, p + 1, p + A + 2] if h == 0 else [p, p + A + 2, p + A + 1] for j in range(R) for a in range(A) for p in [j * (A + 1) + a] for h in (0, 1)])
    jn = smooth(jv, jt)
    for j in range(R + 1):  # the seam at the side
        a, b = j * (A + 1), j * (A + 1) + A
        jn[a] = jn[b] = (jn[a] + jn[b]) / np.linalg.norm(jn[a] + jn[b])
    round_ = 2 * np.pi * rad[wide].mean()
    shape = round_ / (y1 - y0)

    parts = {}
    if cast.get('jersey_only'):
        write(f'{out}/{name}-jersey.glb', {'jersey': dict(at=[0, 0, 0], jersey=(jv, jn, juv, jt))}, {'shape': shape})
        return

    # ---------------------------------------------------------------- on their feet
    body = np.array([0, (lo + hi) / 2, mid[2]])
    joints = {}
    for i in (0, 1):
        for g in ('arm', 'leg'):
            co = np.concatenate([s[1][np.unique(s[2])] for s in skin if s[0] == f'{g}{i}'])
            d = np.linalg.norm(co - (body if g == 'arm' else body * [1, 0.6, 1]), axis=1)
            q = np.argsort(d)
            n = max(4, len(q) // 7)
            near, far = co[q[:n]].mean(0), co[q[-n:]].mean(0)
            if g == 'leg' and 'hips' in cast:
                near = np.array(cast['hips']) * [1 if i else -1, 1, 1]
            way = (far - near) / np.linalg.norm(far - near)
            if g == 'arm':
                turn = between(way, (0, 1, 0))
            else:  # straight down, with what was up (or ahead, if he stood already) ahead
                turn = between(way, (0, -1, 0)) if way[1] < -0.8 else None
                if turn is None:
                    side = np.arctan2(way[0], way[2])  # how far the legs are spread
                    c, s_ = np.cos(-side), np.sin(-side)
                    flat = np.array([[c, 0, s_], [0, 1, 0], [-s_, 0, c]])
                    toe = side * 0.35
                    c, s_ = np.cos(toe), np.sin(toe)
                    turn = np.array([[c, 0, s_], [0, 1, 0], [-s_, 0, c]]) @ between(flat @ way, (0, -1, 0)) @ flat
                a = np.radians(cast.get('pitch', 0))
                turn = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]) @ turn
            r = (co - near) @ turn.T
            long = r[:, 1].max() if g == 'arm' else -r[:, 1].min()
            joints[f'{g}{i}'] = dict(at=near, turn=turn, long=float(long), way=way)
    legs = [joints['leg0'], joints['leg1']]
    down = max(l['long'] for l in legs)
    hip = (legs[0]['at'][1] + legs[1]['at'][1]) / 2
    x = (abs(legs[0]['at'][0]) + abs(legs[1]['at'][0])) / 2
    lift = down - hip
    neck = np.array([mid[0] * 0.5, hi - (hi - lo) * 0.06, mid[2]])
    place = {'body': np.array([0, lift, 0]), 'head': neck + [0, lift, 0]}
    origin = {'body': np.zeros(3), 'head': neck}
    for i in (0, 1):
        j, l = joints[f'arm{i}'], legs[i]
        origin[f'arm{i}'], place[f'arm{i}'] = j['at'], j['at'] + [0, lift, 0]
        origin[f'leg{i}'] = l['at']
        z = 0.5 * l['at'][2] + 0.5 * mid[2]
        place[f'leg{i}'] = np.array([x * (1 if i else -1) * 0.92, down, z])
    crown = max(s[1][:, 1].max() for s in skin if s[5].startswith(cast['crown'])) + lift

    trees = {}
    for g in place:
        turn = joints[g]['turn'] if g in joints else np.eye(3)
        prim = {}
        verts, faces, base_ = [], [], 0
        for s in skin:
            if s[0] != g:
                continue
            used, inv = np.unique(s[2], return_inverse=True)
            co = (s[1][used] - origin[g]) @ turn.T
            tri = inv.reshape(-1, 3)
            n = smooth(co, tri)
            verts.append(co); faces.append(tri + base_); base_ += len(co)
            for f in np.unique(s[4]):
                k = s[4] == f
                prim.setdefault(f, []).append((co[tri[k]].reshape(-1, 3), n[tri[k]].reshape(-1, 3), s[3][k].reshape(-1, 3)))
        parts[g] = dict(at=place[g].tolist(), prims={f: tuple(np.concatenate(z) for z in zip(*p)) for f, p in prim.items()})
        if g in joints:
            parts[g]['extras'] = dict(long=round(joints[g]['long'], 4), way=[round(float(q), 4) for q in joints[g]['way']])
        v, t = np.concatenate(verts), np.concatenate(faces)
        trees[g] = (BVHTree.FromPolygons(v.tolist(), t.tolist()), turn)
    parts['jersey'] = dict(at=place['body'].tolist(), jersey=(jv, jn, juv, jt))

    # ---------------------------------------------------------------- the fur
    face = cKDTree(np.concatenate([s[1][np.unique(s[2])] for s in skin if s[0] == 'head' and any(k in s[5].lower() for k in ('eye', 'bead', 'nose', 'stitch', 'smile', 'fork', 'mouth', 'seam', 'bezel', 'oval', 'lid', 'iris', 'pupil', 'nostril', 'lip'))] or [np.full((1, 3), 99.0)]))
    kept = []
    for g, pts, col, nm in fur:
        if g == 'head' and 'nose' not in nm.lower():  # combed off the eyes, the nose and the mouth
            free = (face.query(pts[:, 1:].reshape(-1, 3))[0].reshape(-1, 3) > 0.06).all(1)
            pts, col = pts[free], col[free]
        if g == 'body':
            y = pts[:, 0, 1]
            r = np.hypot(pts[:, 0, 0] - mid[0], pts[:, 0, 2] - mid[2])
            a = (np.round(np.arctan2(pts[:, 0, 0] - mid[0], pts[:, 0, 2] - mid[2]) / (2 * np.pi) * A).astype(int)) % A
            j = np.clip(((y - y0) / (y1 - y0) * R).round().astype(int), 0, R)
            hidden = (y > y0 - 0.03) & (y < y1) & (r < rad[j, a])
            pts, col = pts[~hidden], col[~hidden]
        kept.append([g, pts, col])
    total = sum(len(k[1]) for k in kept)
    share = min(1, STRANDS / total)
    head, blob = [], b''
    for g in place:
        p = [k for k in kept if k[0] == g and len(k[1])]
        if not p:
            continue
        pts, col = np.concatenate([k[1] for k in p]), np.concatenate([k[2] for k in p])
        pick = rng.permutation(len(pts))[:max(1, round(len(pts) * share))]
        pts, col = pts[pick], col[pick]
        tree, turn = trees[g]
        pts = (pts - origin[g]) @ turn.T
        nor = np.array([(tree.find_nearest(Vector(q))[1] or Vector((0, 1, 0)))[:] for q in pts[:, 0]])
        flip = ((pts[:, 3] - pts[:, 0]) * nor).sum(1) < 0
        nor[flip] *= -1
        lo_, hi_ = pts.min((0, 1)), pts.max((0, 1))
        centre, half = (lo_ + hi_) / 2, float((hi_ - lo_).max() / 2 * 1.001)
        head.append(dict(part=g, count=len(pts), centre=[round(float(q), 5) for q in centre], half=round(half, 6), width=round(WIDTH * (min(1, 16000 / (total * share))) ** 0.5, 5), tones=True))
        blob += np.round((pts - centre) / half * 32767).astype('<i2').tobytes()
        blob += np.concatenate([np.round(nor * 127), rng.integers(0, 128, (len(pts), 1))], 1).astype('i1').tobytes()
        blob += np.concatenate([np.round(np.sqrt(np.clip(col, 0, 1)) * 255), np.zeros((len(pts), 1))], 1).astype('u1').tobytes()
    text = json.dumps(head).encode()
    text += b' ' * (-len(text) % 4)
    open(f'{out}/{name}.fur', 'wb').write(struct.pack('<I', len(text)) + text + blob)
    write(f'{out}/{name}.glb', parts, {'crown': round(float(crown), 4), 'shape': round(float(shape), 4), 'lift': round(float(lift), 4), 'seat': round(float(hip - lo), 4)})
    print('DONE', name, 'strands', sum(h['count'] for h in head), 'of', total, 'crown', round(crown, 2), 'lift', round(lift, 2), 'down', round(down, 2), 'body', round(lo, 2), round(hi, 2),
          {k: (np.round(j['at'], 2).tolist(), np.round(j['way'], 2).tolist(), round(j['long'], 2)) for k, j in joints.items()})


def write(path, parts, extras):
    """a small .glb: positions as floats, normals in bytes, colours in 16 bits"""
    buf, views, acc, meshes, nodes = b'', [], [], [], []
    mats, index = [dict(name=k, doubleSided=True, pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=v)) for k, v in FINISH.items()], list(FINISH)
    mats.append(dict(name='jersey', doubleSided=True, pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=0.7)))

    def put(a, kind, typ, target, **more):
        nonlocal buf
        raw = a.tobytes()
        views.append(dict(buffer=0, byteOffset=len(buf), byteLength=len(raw), target=target, **({'byteStride': a.strides[0]} if target == 34962 else {})))
        buf += raw + b'\0' * (-len(raw) % 4)
        acc.append(dict(bufferView=len(views) - 1, componentType=kind, count=len(a), type=typ, **more))
        return len(acc) - 1
    box = lambda p: dict(min=p.min(0).tolist(), max=p.max(0).tolist())
    byte = lambda n: np.concatenate([np.round(n * 127), np.zeros((len(n), 1))], 1).astype('i1')
    for name, p in parts.items():
        prims = []
        for f, (co, n, col) in p.get('prims', {}).items():
            rows = np.concatenate([np.round(co, 4), np.round(n, 2), np.round(col, 4)], 1)
            u, inv = np.unique(rows, axis=0, return_inverse=True)
            co = u[:, :3].astype('<f4')
            c = np.concatenate([np.clip(u[:, 6:], 0, 1), np.ones((len(u), 1))], 1)
            prims.append(dict(attributes=dict(POSITION=put(co, 5126, 'VEC3', 34962, **box(co)), NORMAL=put(byte(u[:, 3:6]), 5120, 'VEC3', 34962, normalized=True), COLOR_0=put(np.round(c * 65535).astype('<u2'), 5123, 'VEC4', 34962, normalized=True)),
                              indices=put(inv.reshape(-1).astype('<u2' if len(u) < 65536 else '<u4'), 5123 if len(u) < 65536 else 5125, 'SCALAR', 34963), material=index.index(f)))
        if 'jersey' in p:
            v, n, uv, t = p['jersey']
            v = v.astype('<f4')
            prims.append(dict(attributes=dict(POSITION=put(v, 5126, 'VEC3', 34962, **box(v)), NORMAL=put(byte(n), 5120, 'VEC3', 34962, normalized=True), TEXCOORD_0=put(uv.astype('<f4'), 5126, 'VEC2', 34962)),
                              indices=put(t.reshape(-1).astype('<u2'), 5123, 'SCALAR', 34963), material=len(mats) - 1))
        meshes.append(dict(primitives=prims))
        nodes.append(dict(name=name, mesh=len(meshes) - 1, translation=[round(float(q), 5) for q in p['at']], **({'extras': p['extras']} if 'extras' in p else {})))
    j = dict(asset=dict(version='2.0', generator='tools/export_players.py'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=list(range(len(nodes))), extras=extras)],
             nodes=nodes, meshes=meshes, materials=mats, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(buf))])
    text = json.dumps(j, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(buf)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(buf), b'BIN\0') + buf)


if __name__ == '__main__':
    main(*sys.argv[-3:])
