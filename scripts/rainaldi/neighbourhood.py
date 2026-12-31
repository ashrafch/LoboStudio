"""Build the illustrative neighbourhood around the Rainaldi model.

Houses, streets, gardens and cars are conceptual: they are not a survey of the
real surroundings. The studio's own plot is left out (it comes with the model)
and only casts its shadow here.

  blender -b rainaldi-materials.blend --python scripts/rainaldi/neighbourhood.py -- [--bake 64] [--size 4096] [--preview]

Writes floors/contesto-raw.glb (UV1 = light map) and floors/contesto-light.rgb
with --bake, floors/audit/contesto.png with --preview and, in a run of its own,
floors/contesto.blend for room-panos.py with --scene.
Coordinates are Blender metres, x east, y north, Z up.
"""
import json
import math
import random
import sys
import time
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1 :]
opt = lambda k, d: argv[argv.index(k) + 1] if k in argv else d
SAMPLES, SIZE = int(opt("--bake", "0")), int(opt("--size", "4096"))
OUT = Path(bpy.data.filepath).parent / "floors"
LIGHT_SCALE = 3.0
G = -0.16  # street level in the model
SUN = Vector((24, 21, 24))  # the viewer's directional light, Z up
rng = random.Random(41)
scene = bpy.context.scene
source = [o for o in scene.objects if o.type == "MESH"]


# ---------------------------------------------------------------- materials
def srgb(h):
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def noise(n, cells, seed, sx=1.0, sy=1.0):
    r = np.random.default_rng(seed)
    gx, gy = max(1, int(cells * sx)), max(1, int(cells * sy))
    g = r.random((gy, gx))
    y, x = np.arange(n) / n * gy, np.arange(n) / n * gx
    yi, xi = y.astype(int), x.astype(int)
    fy, fx = (y - yi)[:, None], (x - xi)[None]
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    a, b = g[yi][:, xi], g[yi][:, (xi + 1) % gx]
    c, d = g[(yi + 1) % gy][:, xi], g[(yi + 1) % gy][:, (xi + 1) % gx]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def grass(n, dark, light, dry, seed):
    v = 0.4 * noise(n, 5, seed) + 0.25 * noise(n, 19, seed + 1) + 0.35 * noise(n, 256, seed + 2)
    w = np.clip(noise(n, 4, seed + 3) * 1.5 - 0.75, 0, 1)[..., None]
    c = np.array(dark) + (np.array(light) - np.array(dark)) * v[..., None]
    return c * (1 - w * 0.5) + np.array(dry) * (0.75 + 0.5 * v[..., None]) * w * 0.5


def lawn(n):
    c = grass(n, (0.235, 0.32, 0.13), (0.45, 0.53, 0.25), (0.52, 0.52, 0.3), 1)
    stripe = 0.97 + 0.06 * (np.arange(n) // (n // 8) % 2)
    return c * stripe[None, :, None]


def meadow(n):
    return grass(n, (0.31, 0.35, 0.17), (0.55, 0.56, 0.31), (0.68, 0.61, 0.38), 11)


def asphalt(n):
    v = 0.36 + 0.05 * noise(n, 6, 21) + 0.07 * noise(n, 256, 22)
    return v[..., None] * np.array([1.0, 0.985, 0.955])


def paving(n):
    v = 0.66 + 0.05 * noise(n, 8, 31) + 0.05 * noise(n, 200, 32)
    out = v[..., None] * np.array([1.0, 0.96, 0.89])
    k = n // 8
    r = np.random.default_rng(5)
    for j in range(8):
        s = (j % 2) * k // 2
        for i in range(8):
            xs = (np.arange(k) + i * k + s) % n
            out[j * k : (j + 1) * k, xs] *= r.uniform(0.93, 1.05)
            out[j * k : (j + 1) * k, xs[:2]] *= 0.78
        out[j * k : j * k + 2] *= 0.78
    return out


def tiles(n):
    """Coppi: rounded courses running down the slope."""
    cols, rows = 16, 12
    x = np.arange(n) / n * cols
    y = np.arange(n) / n * rows
    round_ = np.abs(np.sin(np.pi * x)) ** 0.6
    drop = (y % 1.0) ** 0.7
    shade = (0.42 + 0.58 * round_)[None] * (0.62 + 0.38 * drop)[:, None]
    r = np.random.default_rng(9)
    tone = r.uniform(0.8, 1.14, (rows, cols))[np.floor(y).astype(int)][:, np.floor(x).astype(int)]
    warm = r.uniform(-0.04, 0.05, (rows, cols))[np.floor(y).astype(int)][:, np.floor(x).astype(int)]
    base = np.stack([0.74 + warm, 0.44 + warm * 0.4, 0.31 - warm * 0.2], -1)
    return np.clip(base * (shade * tone * (0.92 + 0.16 * noise(n, 9, 44)))[..., None] * 1.12, 0, 1)


def hedge(n):
    v = 0.25 * noise(n, 12, 51) + 0.75 * noise(n, 72, 52) ** 1.4
    return np.array((0.15, 0.21, 0.09)) + np.array((0.3, 0.33, 0.15)) * v[..., None]


def plaster(n):
    v = 0.93 + 0.05 * noise(n, 5, 61) + 0.04 * noise(n, 120, 62)
    return np.repeat(v[..., None], 3, 2)


TEX = {  # painter, metres per repeat, pixels
    "lawn": (lawn, 9.0, 1024), "meadow": (meadow, 17.0, 1024), "asphalt": (asphalt, 5.0, 512),
    "paving": (paving, 3.2, 512), "roof": (tiles, 3.6, 1024), "hedge": (hedge, 2.6, 512),
}
FLAT = {
    "plaster-1": "e6d6b8", "plaster-2": "e3c9a0", "plaster-3": "ded5c6", "plaster-4": "d9b593",
    "plaster-5": "ebe3d3", "plinth": "b3a794", "trim": "efe8da", "window": "4a5a60",
    "shutter-1": "5b6a55", "shutter-2": "7a5a42", "shutter-3": "8f9490", "door": "6b4c36",
    "eave": "a08466", "kerb": "c5bead", "line": "e9e4d8", "wall": "cbb797", "metal": "4c4f4e",
    "trunk": "7d6b56", "tyre": "232323", "car-1": "e9e8e4", "car-2": "7d8489", "car-3": "2d3338",
    "car-4": "8f3b2e", "car-5": "51677a", "car-glass": "20282c", "lamp": "f6ead0", "terrace": "c9a98a",
}
MATS = {}


def material(name):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new("CX-" + name)
    m.use_nodes = True
    b = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    b.inputs["Roughness"].default_value = 0.85
    if name in TEX:
        paint, _, n = TEX[name]
        px = np.ones((n, n, 4), np.float32)
        px[..., :3] = np.clip(paint(n), 0, 1)
        img = bpy.data.images.new("CX-" + name, n, n)
        img.pixels.foreach_set(px.ravel())
        img.file_format = "PNG"
        img.pack()
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = img
        uv = m.node_tree.nodes.new("ShaderNodeUVMap")
        uv.uv_map = "UVMap"
        m.node_tree.links.new(uv.outputs[0], t.inputs[0])
        m.node_tree.links.new(t.outputs[0], b.inputs["Base Color"])
    else:
        b.inputs["Base Color"].default_value = (*srgb(FLAT[name]), 1)
    MATS[name] = m
    return m


# ------------------------------------------------------------------ geometry
buckets = {}
trees = []  # x, y, height, spread, kind: crowns are drawn by the viewer


def bucket(name):
    if name not in buckets:
        buckets[name] = bmesh.new()
    return buckets[name]


def poly(name, pts):
    bm = bucket(name)
    bm.faces.new([bm.verts.new(p) for p in pts])


class Frame:
    """Local axes of one house or car: x across the front, y into the plot."""

    def __init__(self, x, y, turn=0.0, z=G):
        self.m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z")

    def p(self, *v):
        return self.m @ Vector(v)

    def box(self, name, x0, y0, z0, x1, y1, z1, bottom=False):
        v = [self.p(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        faces = [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        if bottom:
            faces.append((3, 2, 1, 0))
        for f in faces:
            poly(name, [v[i] for i in f])


def sheet(name, x0, y0, x1, y1, z=G):
    """Ground, cut into pieces so the light map stays regular."""
    nx, ny = max(1, round((x1 - x0) / 20)), max(1, round((y1 - y0) / 20))
    for i in range(nx):
        for j in range(ny):
            a, b = x0 + (x1 - x0) * i / nx, x0 + (x1 - x0) * (i + 1) / nx
            c, d = y0 + (y1 - y0) * j / ny, y0 + (y1 - y0) * (j + 1) / ny
            poly(name, [(a, c, z), (b, c, z), (b, d, z), (a, d, z)])


def window(f, x, y, z, w, h, side, shutter, lit=0):
    """Opening on the front (side -1), back (+1) or flanks (±2)."""
    def put(name, a0, z0, a1, z1, depth):
        s = 1 if side > 0 else -1
        d0, d1 = sorted((0.0, s * depth))
        if abs(side) == 1:
            f.box(name, x + a0, y + d0, z0, x + a1, y + d1, z1, True)
        else:
            f.box(name, x + d0, y + a0, z0, x + d1, y + a1, z1, True)
    put("trim", -w / 2 - 0.09, z - 0.09, w / 2 + 0.09, z + h + 0.09, 0.035)
    put("window", -w / 2, z, w / 2, z + h, 0.05)
    put("trim", -0.035, z, 0.035, z + h, 0.075)
    put("trim", -w / 2 - 0.16, z - 0.13, w / 2 + 0.16, z - 0.05, 0.16)
    if shutter:
        for s in (-1, 1):
            a = s * (w / 2 + w / 4 + 0.05)
            put(shutter, a - w / 4, z - 0.02, a + w / 4, z + h + 0.02, 0.07)


def roof(f, w, d, z, wall, pitch=0.42, over=0.65, hip=True):
    a, b = w / 2 + over, d / 2 + over
    f.box("eave", -a, -b, z - 0.05, a, b, z + 0.1, True)
    f.box("trim", -a - 0.09, -b - 0.09, z + 0.02, a + 0.09, b + 0.09, z + 0.13, True)
    long_x = a >= b
    s, l = (b, a) if long_x else (a, b)
    top = z + 0.1 + s * pitch
    run = l - s * (0.95 if hip else 0.0)
    q = (lambda u, v, h: f.p(u, v, h)) if long_x else (lambda u, v, h: f.p(-v, u, h))
    e = z + 0.12
    r0, r1 = q(-run, 0, top), q(run, 0, top)
    c = [q(-l, -s, e), q(l, -s, e), q(l, s, e), q(-l, s, e)]
    poly("roof", [c[0], c[1], r1, r0])
    poly("roof", [c[2], c[3], r0, r1])
    ends = "roof" if hip else wall
    poly(ends, [c[1], c[2], r1])
    poly(ends, [c[3], c[0], r0])
    return top


def house(x, y, w, d, floors, turn=0.0, k=0, far=False):
    f = Frame(x, y, turn)
    wall = f"plaster-{k % 5 + 1}"
    shutter = f"shutter-{k % 3 + 1}"
    h = floors * 2.95 + 0.35
    f.box("plinth", -w / 2 - 0.05, -d / 2 - 0.05, 0, w / 2 + 0.05, d / 2 + 0.05, 0.45)
    f.box(wall, -w / 2, -d / 2, 0.45, w / 2, d / 2, h)
    top = roof(f, w, d, h, wall, hip=k % 4 != 3)
    f.box(wall, w * 0.2, d * 0.1, h, w * 0.2 + 0.7, d * 0.1 + 0.7, top + 0.55)
    f.box("roof", w * 0.2 - 0.1, d * 0.1 - 0.1, top + 0.55, w * 0.2 + 0.8, d * 0.1 + 0.8, top + 0.68, True)
    bays = max(2, round(w / 3.4))
    sides = max(1, round(d / 4.2))
    entry = bays // 2 if k % 2 else 0
    for level in range(floors):
        z = 1.25 + level * 2.95
        for i in range(bays):
            u = (i + 0.5) / bays * w - w / 2
            if level == 0 and i == entry:
                f.box("trim", u - 0.68, -d / 2 - 0.05, 0.1, u + 0.68, -d / 2, 2.6)
                f.box("door", u - 0.55, -d / 2 - 0.09, 0.2, u + 0.55, -d / 2, 2.45)
                f.box("eave", u - 1.1, -d / 2 - 1.1, 2.75, u + 1.1, -d / 2, 2.9, True)
                f.box("paving", u - 0.8, -d / 2 - 1.2, 0, u + 0.8, -d / 2, 0.17)
            else:
                window(f, u, -d / 2, z, 1.05, 1.35, -1, shutter)
            window(f, u, d / 2, z, 1.05, 1.35, 1, shutter)
        for i in range(sides):
            v = (i + 0.5) / sides * d - d / 2
            for s in (-1, 1):
                window(f, s * w / 2, v, z, 1.0, 1.35, 2 * s, None if far else shutter)
    if k % 3 == 1 and floors > 1 and not far:  # balcony on the front
        z = 3.2
        f.box("trim", -w * 0.38, -d / 2 - 1.25, z, w * 0.12, -d / 2, z + 0.18, True)
        for a in np.arange(-w * 0.38 + 0.05, w * 0.12, 0.16):
            f.box("metal", a, -d / 2 - 1.22, z + 0.18, a + 0.03, -d / 2 - 1.19, z + 1.1)
        f.box("metal", -w * 0.38, -d / 2 - 1.24, z + 1.08, w * 0.12, -d / 2 - 1.17, z + 1.14, True)
        for a in (-w * 0.38, w * 0.12 - 0.04):
            f.box("metal", a, -d / 2 - 1.22, z + 1.08, a + 0.04, -d / 2, z + 1.14, True)
    return f


def plot(x0, y0, x1, y1, hx, hy, w, d, floors, side, k):
    """One property: lawn, wall and hedge, drive, house facing `side`."""
    turn = {"s": 0, "e": math.pi / 2, "n": math.pi, "w": -math.pi / 2}[side]
    sheet("lawn", x0 + 0.1, y0 + 0.1, x1 - 0.1, y1 - 0.1, G + 0.03)
    house(hx, hy, w, d, floors, turn, k)
    o = Frame(0, 0)
    t = 0.12
    edges = {"s": (x0, y0, x1, y0), "n": (x0, y1, x1, y1), "w": (x0, y0, x0, y1), "e": (x1, y0, x1, y1)}
    # Entrance path and drive between the gate and the front.
    gate = hx if side in "sn" else hy
    for name, (ax, ay, bx, by) in edges.items():
        front = name == side
        run = [(ax, ay, bx, by)]
        if front:
            cut = lambda c: (c - 2.9, c + 2.9)
            lo, hi = cut(gate)
            run = [(ax, ay, lo, by), (hi, ay, bx, by)] if name in "sn" else [(ax, ay, bx, lo), (ax, hi, bx, by)]
        for a, b, c, d2 in run:
            if name in "sn":
                box = (a, b - t, c, b + t)
            else:
                box = (a - t, b, a + t, d2)
            if box[2] - box[0] < 0.2 or box[3] - box[1] < 0.2:
                continue
            o.box("wall", box[0], box[1], 0, box[2], box[3], 0.55 if k % 3 else 0.9)
            o.box("trim", box[0] - 0.04, box[1] - 0.04, 0.55 if k % 3 else 0.9, box[2] + 0.04, box[3] + 0.04, 0.61 if k % 3 else 0.96, True)
            inner = 0.5
            hx0, hy0, hx1, hy1 = box
            if name == "s":
                hy0, hy1 = b + 0.3, b + 0.3 + inner * 2
            elif name == "n":
                hy0, hy1 = b - 0.3 - inner * 2, b - 0.3
            elif name == "w":
                hx0, hx1 = a + 0.3, a + 0.3 + inner * 2
            else:
                hx0, hx1 = a - 0.3 - inner * 2, a - 0.3
            green(hx0, hy0, hx1, hy1, 1.25 + 0.25 * (k % 3))
    front_y = {"s": (y0, hy - d / 2), "n": (hy + d / 2, y1)}
    front_x = {"w": (x0, hx - d / 2), "e": (hx + d / 2, x1)}
    if side in "sn":
        a, b = front_y[side]
        sheet("paving", gate - 2.6, a, gate + 2.6, b, G + 0.06)
        car(gate - 1.0, (a + b) / 2, math.pi / 2, k) if k % 2 and b - a > 5 else None
    else:
        a, b = front_x[side]
        sheet("paving", a, gate - 2.6, b, gate + 2.6, G + 0.06)
        car((a + b) / 2, gate - 1.0, 0, k) if k % 2 and b - a > 5 else None
    # Garden trees keep clear of the house and the drive.
    for _ in range(3 + k % 3):
        for _try in range(20):
            tx, ty = rng.uniform(x0 + 2.2, x1 - 2.2), rng.uniform(y0 + 2.2, y1 - 2.2)
            clear = max(w, d) / 2 + 1.7
            if abs(tx - hx) < clear and abs(ty - hy) < clear:
                continue
            if (abs(tx - gate) if side in "sn" else abs(ty - gate)) < 4.2:
                continue
            if any(math.hypot(tx - a[0], ty - a[1]) < 3.4 for a in trees):
                continue
            tree(tx, ty, rng.uniform(3.4, 6.2), rng.choice((0, 0, 1, 2)))
            break


def green(x0, y0, x1, y1, h):
    """Clipped hedge with a slightly uneven top."""
    bm = bucket("hedge")
    nx, ny = max(1, round((x1 - x0) / 0.9)), max(1, round((y1 - y0) / 0.9))
    r = lambda: rng.uniform(-0.07, 0.07)
    top = [[bm.verts.new((x0 + (x1 - x0) * i / nx + r(), y0 + (y1 - y0) * j / ny + r(), G + h + r())) for j in range(ny + 1)] for i in range(nx + 1)]
    low = lambda v: bm.verts.new((v.co.x, v.co.y, G))
    for i in range(nx):
        for j in range(ny):
            bm.faces.new((top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]))
    ring = [top[i][0] for i in range(nx + 1)] + [top[nx][j] for j in range(1, ny + 1)] + [top[i][ny] for i in range(nx - 1, -1, -1)] + [top[0][j] for j in range(ny - 1, 0, -1)]
    for i, v in enumerate(ring):
        w = ring[(i + 1) % len(ring)]
        bm.faces.new((low(v), low(w), w, v))


def tree(x, y, h, kind=0):
    """0 broad crown, 1 slender, 2 small ornamental."""
    spread = h * (0.4, 0.24, 0.42)[kind]
    trees.append((round(x, 2), round(y, 2), round(h, 2), round(spread, 2), kind))
    bm = bucket("trunk")
    lean = (rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2))
    r0, r1 = 0.035 * h, 0.012 * h
    top = h * 0.62
    rings = []
    for z, r in ((0, r0 * 1.5), (0.35, r0), (top, r1)):
        rings.append([bm.verts.new((x + lean[0] * z / top + math.cos(a) * r, y + lean[1] * z / top + math.sin(a) * r, G + z)) for a in np.linspace(0, 2 * math.pi, 8)[:-1]])
    for a, b in zip(rings, rings[1:]):
        for i in range(7):
            bm.faces.new((a[i], a[(i + 1) % 7], b[(i + 1) % 7], b[i]))


def car(x, y, turn, k, z=G + 0.08):
    f = Frame(x, y, turn, z)
    body = f"car-{k % 5 + 1}"

    def face(name, pts, inside):
        """Wound so that it looks away from a point inside the car."""
        v = [Vector(p) for p in pts]
        n = (v[1] - v[0]).cross(v[2] - v[1])
        mid = sum(v, Vector()) / len(v)
        poly(name, [f.p(*p) for p in (v if n.dot(mid - Vector(inside)) > 0 else v[::-1])])

    def hull(line, w0, w1, mats, side):
        """Closed side profile swept across the width, narrower at the top."""
        zs = [p[1] for p in line]
        wide = lambda h: w0 + (w1 - w0) * ((h - min(zs)) / (max(zs) - min(zs))) ** 1.4
        c = (sum(p[0] for p in line) / len(line), 0, sum(zs) / len(line))
        for s in (-1, 1):
            face(side, [(px, s * wide(pz), pz) for px, pz in line], c)
        for i, (px, pz) in enumerate(line):
            qx, qz = line[(i + 1) % len(line)]
            face(mats.get(i, body), [(px, -wide(pz), pz), (px, wide(pz), pz), (qx, wide(qz), qz), (qx, -wide(qz), qz)], c)

    hull([(-2.05, 0.3), (2.02, 0.3), (2.12, 0.5), (2.08, 0.72), (1.75, 0.84), (0.9, 0.94), (-1.6, 0.98), (-2.02, 0.92), (-2.1, 0.6)], 0.87, 0.8, {0: "tyre"}, body)
    # Bonnet, windscreen, roof, rear window, tail.
    hull([(1.0, 0.92), (0.62, 1.16), (0.12, 1.42), (-0.5, 1.48), (-1.15, 1.42), (-1.72, 0.96)], 0.79, 0.6, {0: "car-glass", 1: "car-glass", 4: "car-glass"}, "car-glass")
    for s in (-1, 1):
        for a in (0.05, -0.95):  # pillars
            lo, hi = (0.8, 0.94), (0.625, 1.42)
            face(body, [(a + 0.05, s * lo[0], lo[1]), (a - 0.05, s * lo[0], lo[1]), (a - 0.05, s * hi[0], hi[1]), (a + 0.05, s * hi[0], hi[1])], (a, 0, 1))
        f.box("lamp", 2.0, s * 0.62 - 0.16, 0.58, 2.115, s * 0.62 + 0.16, 0.7, True)
        f.box("car-4", -2.115, s * 0.62 - 0.15, 0.66, -2.03, s * 0.62 + 0.15, 0.8, True)
        for wx in (-1.3, 1.3):
            for radius, mat, out in ((0.33, "tyre", 0.885), (0.21, "car-2", 0.9)):
                face(mat, [(wx + math.cos(a) * radius, s * out, 0.33 + math.sin(a) * radius) for a in np.linspace(0, 2 * math.pi, 19)[:-1]], (wx, 0, 0.33))


def lamp(x, y, turn):
    f = Frame(x, y, turn)
    f.box("metal", -0.06, -0.06, 0, 0.06, 0.06, 6.2)
    f.box("metal", -0.05, -1.5, 6.12, 0.05, 0.05, 6.22, True)
    f.box("lamp", -0.13, -1.6, 6.06, 0.13, -0.95, 6.12, True)


# ------------------------------------------------------------------- layout
SITE = (-22.0, -15.0, 14.0, 18.5)  # the studio's plot, left untouched
R = 96.0
north, south, west, east = 23.25, -27.0, -29.0, 66.0

# Streets, pavements and kerbs. The four roads frame the plot and its neighbours.
def street_x(y, x0, x1, half):
    sheet("asphalt", x0, y - half, x1, y + half, G)
    for x in np.arange(x0 + 2, x1 - 2, 5.0):
        sheet("line", x, y - 0.06, x + 2.2, y + 0.06, G + 0.012)


def street_y(x, y0, y1, half):
    sheet("asphalt", x - half, y0, x + half, y1, G)
    for y in np.arange(y0 + 2, y1 - 2, 5.0):
        sheet("line", x - 0.06, y, x + 0.06, y + 2.2, G + 0.012)


def walk_x(y0, y1, x0, x1, kerb):
    sheet("paving", x0, y0, x1, y1, G + 0.12)
    Frame(0, 0).box("kerb", x0, kerb - 0.08, 0, x1, kerb + 0.08, 0.14)


def walk_y(x0, x1, y0, y1, kerb):
    sheet("paving", x0, y0, x1, y1, G + 0.12)
    Frame(0, 0).box("kerb", kerb - 0.08, y0, 0, kerb + 0.08, y1, 0.14)


street_x(north, -R, R, 3.3)
street_x(south, -R, R, 3.0)
street_y(west, south + 3.0, north - 3.3, 2.7)
street_y(east, south + 3.0, north - 3.3, 2.7)
for a, b in ((-R, west - 2.7), (west + 2.7, east - 2.7), (east + 2.7, R)):
    walk_x(north - 5.0, north - 3.3, a, b, north - 3.3)
    walk_x(south + 3.0, south + 4.7, a, b, south + 3.0)
walk_x(north + 3.3, north + 5.0, -R, R, north + 3.3)
walk_x(south - 4.7, south - 3.0, -R, R, south - 3.0)
for x, s in ((west, 1), (east, -1)):
    walk_y(min(x + s * 2.7, x + s * 4.2), max(x + s * 2.7, x + s * 4.2), south + 4.7, north - 5.0, x + s * 2.7)

# Green around the plot, up to the pavements.
x0, y0, x1, y1 = SITE
for a, b, c, d in ((-R, -R, x0, R), (x1, -R, R, R), (x0, -R, x1, y0), (x0, y1, x1, R)):
    sheet("meadow", a, b, c, d, G - 0.04)  # nothing is left open between the plots
sheet("lawn", west + 4.2, y0, x0, north - 5.0)
sheet("lawn", x0, y1, x1, north - 5.0) if north - 5.0 - y1 > 0.3 else None
sheet("lawn", west + 4.2, south + 4.7, x1 + 3, y0)
sheet("lawn", x1, y0, x1 + 3, north - 5.0)
green(x0 - 1.3, y0 + 0.5, x0 - 0.3, y1 - 0.5, 1.4)
for x in np.arange(-22, 15, 7.4):
    tree(x, y0 - 3.4, rng.uniform(4.2, 5.4), 0 if round(x) % 2 else 1)
for y in np.arange(-10, 16, 8.5):
    tree(x1 + 1.5, y, rng.uniform(3.2, 4.2), 1)

# The studio's garden, planted: its own surface stays below, unchanged.
sheet("lawn", -21.45, -14.25, -7.5, 17.55, 0.02)
for y in np.arange(-13, 17, 3.0):
    green(-21.3, y - 0.1, -20.3 + rng.uniform(-0.1, 0.2), y + 2.6, rng.uniform(1.15, 1.6))
for x in np.arange(-19.6, -9, 3.1):
    green(x, -14.1, x + 2.7, -13.2, rng.uniform(1.0, 1.5))
for i, y in enumerate(np.arange(-10.5, 16, 1.15)):  # stepping stones
    x = -10.2 + 0.55 * math.sin(y * 0.35)
    Frame(x, y, 0.1 * math.sin(i * 2.3), 0.02).box("paving", -0.62, -0.42, 0, 0.62, 0.42, 0.03)
for x, y, h, kind in ((12.4, -9.2, 4.4, 2), (12.4, -2.2, 4.8, 0), (12.4, 4.6, 4.2, 2), (-17.6, -8.6, 5.6, 0), (-16.2, 1.6, 4.4, 2), (-18.2, 10.2, 6.0, 0), (-12.8, 14.6, 4.0, 2), (-13.4, -11.2, 3.8, 1)):
    tree(x, y, h, kind)
car(3.2, 15.3, math.pi / 2, 1, 0.01)
car(-1.7, 15.4, -math.pi / 2, 2, 0.01)

# Neighbours: east block, then the rows across each street.
plot(17.4, 1.2, 38.5, 18.0, 28.5, 9.6, 11.5, 9.0, 2, "n", 1)
plot(17.4, -22.0, 38.5, 0.8, 28.0, -9.0, 10.5, 9.0, 2, "s", 5)
plot(39.0, 1.2, 61.5, 18.0, 50.5, 9.4, 12.5, 9.0, 2, "n", 2)
plot(39.0, -22.0, 61.5, 0.8, 50.0, -10.0, 12.0, 9.5, 2, "s", 6)
k = 7
for x in (-83, -61.5, -40, -18.5, 3, 24.5, 46, 67.5, 86):
    w = rng.uniform(10, 12.8)
    if abs(x) < 82:
        plot(x - 10.5, 28.5, x + 10.5, 48.5, x + rng.uniform(-1.5, 1.5), 39.5, w, rng.uniform(8.6, 9.8), 2, "s", k)
        plot(x - 10.5, -52.5, x + 10.5, -31.9, x + rng.uniform(-1.5, 1.5), -42.5, w, 9.2, 2, "n", k + 2)
    k += 1
for y in (-13.5, 7.5):
    for x in (-44, -66, -87):
        plot(x - 10.6, y - 9 + (0.5 if y > 0 else -0.6), x + 10.6, y + (10.4 if y > 0 else 11.4), x, y, 11.0, 8.8, 2 if x > -80 else 3, "n" if y > 0 else "s", k)
        k += 1
for y in (-13.5, 7.5):
    plot(71, y - 8.5, 94, y + 10.4, 82, y, 11.0, 9, 2, "n" if y > 0 else "s", k)
    k += 1

# Open country and a loose far ring, softened by the haze.
for i in range(26):
    a = i / 26 * 2 * math.pi + rng.uniform(-0.08, 0.08)
    r = rng.uniform(68, 88)
    x, y = r * math.cos(a) * 1.05, r * math.sin(a)
    if abs(y) > 56:
        house(x, y, rng.uniform(10, 16), rng.uniform(8, 10), rng.choice((1, 2, 2, 3)), rng.choice((0, math.pi / 2)), i, True)
for _ in range(90):
    a, r = rng.uniform(0, 2 * math.pi), rng.uniform(60, 95)
    x, y = r * math.cos(a), r * math.sin(a)
    if abs(y) > 54 and all(math.hypot(x - t[0], y - t[1]) > 3.5 for t in trees):
        tree(x, y, rng.uniform(5, 9), rng.choice((0, 0, 1)))

# Street life, kept sparse.
for x, y, t, c in ((-12, 20.9, 0, 0), (6, 25.6, math.pi, 1), (31, 20.9, 0, 4), (-46, 25.6, math.pi, 2), (-3, -25.0, 0, 6), (22, -29.0, math.pi, 7), (-31, -8, math.pi / 2, 3), (55, 20.9, 0, 5)):
    car(x, y, t, c)
for x in np.arange(-80, 90, 24):
    lamp(x, north + 3.9, 0)
    lamp(x + 12, south - 3.6, 0)
for y in (-12, 10):
    lamp(west + 3.2, y, -math.pi / 2)

# --------------------------------------------------------------- joining, UV
root = bpy.data.collections.new("Contesto")
scene.collection.children.link(root)
objects = []
for name, bm in buckets.items():
    bm.normal_update()
    uv = bm.loops.layers.uv.new("UVMap")
    size = TEX[name][1] if name in TEX else 1.0
    for f in bm.faces:
        n = f.normal
        across = Vector((-n.y, n.x, 0)).normalized() if abs(n.z) < 0.999 else Vector((1, 0, 0))
        along = n.cross(across)
        for loop in f.loops:
            c = loop.vert.co
            loop[uv].uv = (c.dot(across) / size, c.dot(along) / size)
    me = bpy.data.meshes.new("CX-" + name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material(name))
    ob = bpy.data.objects.new("CX-" + name, me)
    root.objects.link(ob)
    objects.append(ob)
print("CONTEXT faces", sum(len(o.data.polygons) for o in objects), "trees", len(trees), flush=True)

# Crowns only shade the bake: the viewer draws the leaves.
shade = bmesh.new()
for x, y, h, s, kind in trees:
    for _ in range(9):
        a, r = rng.uniform(0, 2 * math.pi), s * rng.uniform(0.1, 0.7)
        bmesh.ops.create_icosphere(shade, subdivisions=1, radius=s * rng.uniform(0.32, 0.5), matrix=Matrix.Translation((x + math.cos(a) * r, y + math.sin(a) * r, G + h * rng.uniform(0.5, 0.9))))
me = bpy.data.meshes.new("CX-crowns")
shade.to_mesh(me)
shade.free()
leaf = bpy.data.materials.new("CX-crowns")
leaf.use_nodes = True
next(n for n in leaf.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value = (0.09, 0.13, 0.045, 1)
me.materials.append(leaf)
crowns = bpy.data.objects.new("CX-crowns", me)
root.objects.link(crowns)

world = bpy.data.worlds.new("CX")
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (0.84, 0.91, 1.0, 1)
bg.inputs[1].default_value = 0.75
sun = bpy.data.objects.new("CX-sun", bpy.data.lights.new("CX-sun", "SUN"))
sun.data.energy, sun.data.angle, sun.data.color = 3.2, 0.02, (1, 0.86, 0.69)
sun.rotation_euler = SUN.to_track_quat("Z", "Y").to_euler()
scene.collection.objects.link(sun)
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "HIP"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "HIP"
scene.cycles.device = "GPU"
scene.cycles.max_bounces = 4

if "--preview" in argv:
    scene.render.engine = "BLENDER_EEVEE"  # quick look; the bake uses Cycles
    cam = bpy.data.objects.new("CX-cam", bpy.data.cameras.new("CX-cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle = math.radians(42)
    cam.location = (31, -36, 19)
    cam.rotation_euler = (Vector((0, 2, 5)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    if "--high" in argv:
        cam.location = (70, -80, 85)
        cam.rotation_euler = (Vector((0, 0, 0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.resolution_x, scene.render.resolution_y = 1400, 860
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = 0.3
    scene.render.filepath = str(OUT / "audit" / "contesto.png")
    bpy.ops.render.render(write_still=True)

if SAMPLES:
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = "Contesto"
    ob["trees"] = json.dumps(trees)
    light = ob.data.uv_layers.new(name="light")
    ob.data.uv_layers.active = light
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0004, area_weight=0.0, correct_aspect=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    print("CONTEXT unwrapped", time.strftime("%X"), flush=True)
    img = bpy.data.images.new("light", SIZE, SIZE, float_buffer=True, is_data=True)
    for m in ob.data.materials:
        node = m.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = img
        m.node_tree.nodes.active = node
    scene.cycles.samples = SAMPLES
    bake = scene.render.bake
    bake.use_pass_direct = bake.use_pass_indirect = True
    bake.use_pass_color = False
    bake.margin = 4
    bpy.ops.object.bake(type="DIFFUSE")
    print("CONTEXT baked", time.strftime("%X"), flush=True)
    px = np.empty(SIZE * SIZE * 4, np.float32)
    img.pixels.foreach_get(px)
    c = np.clip(px.reshape(SIZE, SIZE, 4)[..., :3] / LIGHT_SCALE, 0, 1)
    enc = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
    (OUT / "contesto-light.rgb").write_bytes((enc[::-1] * 255 + 0.5).astype(np.uint8).tobytes())
    for m in ob.data.materials:
        m.node_tree.nodes.remove(m.node_tree.nodes.active)
    ob.data.uv_layers.active = ob.data.uv_layers["UVMap"]
    ob.data.uv_layers["UVMap"].active_render = True
    bpy.ops.export_scene.gltf(filepath=str(OUT / "contesto-raw.glb"), export_format="GLB", use_selection=True, export_animations=False, export_yup=True, export_extras=True)
if "--scene" in argv:
    # Only the neighbourhood travels to the room renders.
    bpy.data.batch_remove(source)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = "Contesto"
    ob["trees"] = json.dumps(trees)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "contesto.blend"), copy=True, compress=True)
print("CONTEXT done", flush=True)
