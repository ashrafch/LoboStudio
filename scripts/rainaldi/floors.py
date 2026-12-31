"""Build the explorable Rainaldi floors from the studio's own model.

Walls, doors, windows, stairs and slabs come from the source geometry. Floor
finishes, furniture and light are illustrative. One run handles one level:

  blender -b rainaldi-materials.blend --python scripts/rainaldi/floors.py -- P1 [--bake 256] [--preview]
  … -- P1 --rich   writes floors/P1-rich.blend for room-panos.py (rich_rooms.py)
  … -- P1 --rich --every-unit   writes floors/P1-plan.blend for floor-plans.py

Writes floors/<level>.glb (UV1 = light map), floors/<level>-light.png and,
with --preview, a quick top render. Coordinates are Blender metres, Z up.
"""
import math
import random
import re
import sys
import time
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1:]
LEVEL = argv[0]
SAMPLES = int(argv[argv.index("--bake") + 1]) if "--bake" in argv else 0
SIZE = int(argv[argv.index("--size") + 1]) if "--size" in argv else 4096
PREVIEW = "--preview" in argv
RICH = "--rich" in argv  # detailed scene for room-panos.py, never exported to the web
OUT = Path(bpy.data.filepath).parent / "floors"
OUT.mkdir(exist_ok=True)
BASE = {"PT": 0.0, "P1": 2.95, "P2": 6.05, "P3": 9.15, "P4": 12.25}[LEVEL]
LIGHT_SCALE = 3.0  # light map stores irradiance / LIGHT_SCALE, sRGB encoded
random.seed(7)
scene = bpy.context.scene


def lineage(o):
    p = []
    while o:
        p.append(o.name)
        o = o.parent
    return p[::-1]


def zspan(o):
    z = [(o.matrix_world @ Vector(v)).z for v in o.bound_box]
    return min(z), max(z)


# ---------------------------------------------------------------- materials
def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


PALETTE = {
    "wall-white": "f1eee7", "wall-dark": "8c8983", "facade-beige": "b9a68c",
    "facade-brown": "96836c", "metal-dark": "2f3436", "stone": "cfc8bb",
    "oak": "b98f63", "tile": "c9c4ba", "concrete": "b4b0a8", "walnut": "6b4a34",
    "linen": "e6dfd2", "sage": "8d9682", "clay": "a9674a", "graphite": "3d3f3c",
    "white-gloss": "f4f2ec", "marble": "e4e0d8", "brass": "a98a55",
    "leaf": "57693f", "rug": "d5c8b3", "rug-dark": "7d8478", "screen": "191b1c",
    "cedar": "957a60", "mirror": "b7c3c4", "cap": "8f8779", "glass": "c7d6d8", "water": "dfe7e6",
}
MATS = {}


def texture(name, size, paint):
    """Tileable colour texture, painted with numpy so it carries no licence."""
    px = np.ones((size, size, 4), np.float32)
    px[..., :3] = paint(size)
    img = bpy.data.images.new(name, size, size)
    img.pixels.foreach_set(px.ravel())
    img.file_format = "PNG"
    img.pack()
    return img


def noise(size, cells, seed, axis_scale=(1, 1)):
    rng = np.random.default_rng(seed)
    gx, gy = max(1, int(cells * axis_scale[0])), max(1, int(cells * axis_scale[1]))
    g = rng.random((gy, gx))
    y = np.arange(size) / size * gy
    x = np.arange(size) / size * gx
    yi, xi = y.astype(int), x.astype(int)
    fy, fx = (y - yi)[:, None], (x - xi)[None]
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    a, b = g[yi][:, xi], g[yi][:, (xi + 1) % gx]
    c, d = g[(yi + 1) % gy][:, xi], g[(yi + 1) % gy][:, (xi + 1) % gx]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def paint_oak(n):
    planks = 12
    out = np.zeros((n, n, 3))
    rng = np.random.default_rng(3)
    grain = 0.55 * noise(n, 5, 1, (1, 40)) + 0.45 * noise(n, 9, 2, (1, 60))
    base = np.array([0.74, 0.585, 0.425])
    w = n / planks
    for i in range(planks):
        y0, y1 = round(i * w), round((i + 1) * w)
        joint = rng.random()
        for k in range(2):
            x0, x1 = int(((joint + k / 2) % 1) * n), 0
            xs = (np.arange(n // 2) + x0) % n
            tone = 1 + rng.uniform(-0.09, 0.08)
            warm = rng.uniform(-0.02, 0.02)
            shift = rng.integers(n)
            g = np.roll(grain, shift, 1)[y0:y1][:, xs]
            col = base * tone + np.array([warm, 0, -warm])
            out[y0:y1, xs] = col * (0.86 + 0.24 * g[..., None])
            out[y0:y1, xs[:2]] *= 0.72
        out[y0:y0 + 2] *= 0.72
    return np.clip(out, 0, 1)


def paint_tile(n):
    v = 0.76 + 0.07 * noise(n, 6, 5) + 0.03 * noise(n, 40, 6)
    out = v[..., None] * np.array([1.0, 0.975, 0.93])
    for k in range(2):
        a = k * n // 2
        out[a:a + 5] *= 0.86
        out[:, a:a + 5] *= 0.86
    return np.clip(out, 0, 1)


def paint_weave(n):
    v = 0.9 + 0.1 * noise(n, 128, 8) * (0.6 + 0.4 * np.sin(np.arange(n) / n * 2 * np.pi * 64))[None]
    return np.clip(v[..., None] * np.array([0.83, 0.775, 0.69]), 0, 1)


TEXTURED = {"oak": (paint_oak, 2.4), "tile": (paint_tile, 1.2), "rug": (paint_weave, 0.8)}


def material(name):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new("LF-" + name)
    m.use_nodes = True
    b = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*srgb(PALETTE[name]), 1)
    b.inputs["Roughness"].default_value = 0.35 if name in ("white-gloss", "marble", "screen", "brass") else 0.75
    if name in TEXTURED:
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = texture("LF-" + name, 1024, TEXTURED[name][0])
        uv = m.node_tree.nodes.new("ShaderNodeUVMap")
        uv.uv_map = "UVMap"
        m.node_tree.links.new(uv.outputs[0], t.inputs[0])
        m.node_tree.links.new(t.outputs[0], b.inputs["Base Color"])
    if name == "glass":
        b.inputs["Alpha"].default_value = 0.22
        b.inputs["Roughness"].default_value = 0.05
    MATS[name] = m
    return m


def source_material(mat):
    n = mat.name if mat else ""
    for key, value in (
        ("Vetro", "glass"), ("Howdens", "metal-dark"), ("Stucco bianco", "wall-white"),
        ("Stucco liscio Grigio", "wall-dark"), ("Stucco liscio Beige", "facade-beige"),
        ("Stucco liscio Marrone", "facade-brown"), ("IKEA", "white-gloss"),
        ("Wood", "cedar"), ("CLS", "concrete"), ("Pietra", "stone"),
        ("Acciaio", "metal-dark"), ("Metal", "metal-dark"),
    ):
        if key in n:
            return value
    return "stone" if "Colore ( 255" not in n else "wall-white"


# ----------------------------------------------------------- source geometry
entrances = set()  # closed doors to the landing, veneered in the detailed scene
parts = []  # (bmesh-ready mesh data, matrix, material name or None)
core_x = 0.26
for o in list(scene.objects):
    if o.type != "MESH":
        continue
    p = lineage(o)
    if len(p) < 3 or p[1] != "Geometria":
        continue
    lvl = p[2]
    lo, hi = zspan(o)
    name = o.name
    if re.search("Automobili|Maniglia|ASCENSORE|Viessmann", name + "/".join(p[3:])):
        continue
    stairs = "Scala" in name or any("Scala" in x for x in p[3:])
    if stairs:
        if lo < BASE - 2.0 or lo > BASE + 1.4:
            continue
    elif lvl.startswith(LEVEL + "_"):
        if LEVEL == "PT" and re.search("Confine|Z_Esterni|parcheggi|verde_|pavimentazione_esterna", "/".join(p[3:])):
            continue
        if hi > BASE + 2.85 and lo > BASE + 2.2:
            continue  # ceilings and beams above the room
    else:
        continue
    if "aperture_porte" in name:
        c = sum(((o.matrix_world @ Vector(v)) for v in o.bound_box), Vector()) / 8
        d = o.dimensions
        bm = bmesh.new()
        bm.from_mesh(o.data)
        volume = abs(bm.calc_volume(signed=False)) if bm.faces else 0
        bm.free()
        box = d.x * d.y * d.z or 1
        on_core = -5.1 < c.x < core_x + 0.1 and -1.1 < c.y < 4.2 and (
            abs(c.y - 4.05) < 0.25 or abs(c.y + 0.92) < 0.25 or abs(c.x - 0.22) < 0.12 or abs(c.y - 2.55) < 0.2)
        # Entrance doors stay closed. Room doors open: the leaf fills its box.
        if volume / box > 0.5 and not on_core and LEVEL != "PT":
            continue
        if RICH and volume / box > 0.5 and on_core:
            entrances.add(o)
    parts.append(o)

root = bpy.data.collections.new("Floor-" + LEVEL)
scene.collection.children.link(root)
buckets = {}


def bucket(mat):
    if mat not in buckets:
        buckets[mat] = bmesh.new()
        buckets[mat].loops.layers.uv.new("UVMap")
    return buckets[mat]


for o in parts:
    tmp = bmesh.new()
    tmp.from_mesh(o.data)
    tmp.transform(o.matrix_world)
    if o.matrix_world.determinant() < 0:
        bmesh.ops.reverse_faces(tmp, faces=tmp.faces[:])
    slots = [source_material(m) for m in o.data.materials] or ["wall-white"]
    by = {}
    for f in tmp.faces:
        by.setdefault(slots[min(f.material_index, len(slots) - 1)], []).append([v.co.copy() for v in f.verts])
    if o in entrances:
        by, seen = {"oak-z": [], "brass": []}, set()
        for f in tmp.faces:
            if f in seen:
                continue
            piece, queue = [], [f]
            seen.add(f)
            while queue:
                here = queue.pop()
                piece.append(here)
                for near in {k for e in here.edges for k in e.link_faces} - seen:
                    seen.add(near)
                    queue.append(near)
            zs = [v.co.z for k in piece for v in k.verts]
            by["oak-z" if max(zs) - min(zs) > 0.6 else "brass"] += [[v.co.copy() for v in k.verts] for k in piece]
    tmp.free()
    for mat, faces in by.items():
        bm = bucket(mat)
        for co in faces:
            try:
                bm.faces.new([bm.verts.new(c) for c in co])
            except ValueError:
                pass


# ------------------------------------------------------------ furniture kit
class Place:
    """Local frame: x right, y forward (the way a person faces), z up."""

    def __init__(self, x, y, turn=0, mirror=None):
        self.m = Matrix.Translation((x, y, BASE + 0.012)) @ Matrix.Rotation(math.radians(turn), 4, "Z")
        if mirror is not None:
            self.m = Matrix.Translation((0, mirror, 0)) @ Matrix.Scale(-1, 4, (0, 1, 0)) @ self.m
        self.flip = mirror is not None

    def box(self, x, y, z, w, d, h, mat, r=0.0, tilt=0):
        t = bmesh.new()
        bmesh.ops.create_cube(t, size=1)
        t.transform(Matrix.Translation((x, y, z + h / 2)) @ Matrix.Rotation(math.radians(tilt), 4, "X") @ Matrix.Diagonal((w, d, h, 1)))
        if r:
            bmesh.ops.bevel(t, geom=t.edges[:], offset=min(r, w * 0.45, d * 0.45, h * 0.45), segments=2, profile=0.6, affect="EDGES")
        self.add(t, mat)

    def cyl(self, x, y, z, r, h, mat, r2=None, n=20):
        t = bmesh.new()
        bmesh.ops.create_cone(t, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
        t.transform(Matrix.Translation((x, y, z + h / 2)))
        self.add(t, mat)

    def ball(self, x, y, z, r, mat, squash=1):
        t = bmesh.new()
        bmesh.ops.create_icosphere(t, subdivisions=1, radius=r)
        t.transform(Matrix.Translation((x, y, z)) @ Matrix.Diagonal((1, 1, squash, 1)))
        self.add(t, mat)

    def add(self, t, mat):
        t.transform(self.m)
        if self.flip:
            bmesh.ops.reverse_faces(t, faces=t.faces[:])
        bm = bucket(mat)
        remap = {v: bm.verts.new(v.co) for v in t.verts}
        for f in t.faces:
            bm.faces.new([remap[v] for v in f.verts])
        t.free()


CAP = 1.365  # just below the cutting plane of the viewer
M = None  # mirror axis sum for the southern units (y' = M - y)


def at(x, y, turn=0):
    return Place(x, y, turn, M)


def rug(x, y, w, d, turn=0, mat="rug"):
    at(x, y, turn).box(0, 0, 0, w, d, 0.014, mat)


def sofa(x, y, turn=0, w=2.0, mat="linen"):
    p = at(x, y, turn)
    p.box(0, 0, 0.1, w, 0.9, 0.24, mat, 0.03)
    p.box(0, -0.36, 0.3, w, 0.2, 0.46, mat, 0.06)
    for s in (-1, 1):
        p.box(s * (w / 2 - 0.1), 0, 0.2, 0.2, 0.9, 0.4, mat, 0.05)
    n = 2 if w < 2.3 else 3
    c = (w - 0.42) / n
    for i in range(n):
        cx = -w / 2 + 0.21 + c * (i + 0.5)
        p.box(cx, 0.09, 0.33, c - 0.02, 0.68, 0.14, mat, 0.045)
        p.box(cx, -0.2, 0.45, c - 0.05, 0.17, 0.34, mat, 0.06, 12)
    p.box(-w / 2 + 0.42, -0.06, 0.5, 0.42, 0.14, 0.34, "sage" if mat != "sage" else "clay", 0.06, 20)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box(sx * (w / 2 - 0.12), sy * 0.36, 0, 0.04, 0.04, 0.1, "walnut")


def armchair(x, y, turn=0, mat="clay"):
    p = at(x, y, turn)
    p.box(0, 0.03, 0.2, 0.62, 0.64, 0.2, mat, 0.06)
    p.box(0, -0.28, 0.3, 0.7, 0.14, 0.46, mat, 0.06, 8)
    for s in (-1, 1):
        p.box(s * 0.33, 0, 0.25, 0.09, 0.6, 0.32, mat, 0.04)
        p.box(s * 0.26, 0.26, 0, 0.035, 0.035, 0.2, "walnut")
        p.box(s * 0.26, -0.24, 0, 0.035, 0.035, 0.2, "walnut")


def coffee(x, y, turn=0, r=0.42):
    p = at(x, y, turn)
    p.cyl(0, 0, 0.32, r, 0.035, "walnut", n=32)
    p.cyl(0, 0, 0.0, 0.2, 0.32, "walnut", 0.12)
    p.box(0.1, 0.05, 0.356, 0.26, 0.19, 0.03, "marble")
    p.cyl(-0.16, -0.1, 0.356, 0.06, 0.11, "clay", 0.045)


def media(x, y, turn=0, w=1.7):
    p = at(x, y, turn)
    p.box(0, 0, 0.12, w, 0.38, 0.34, "oak", 0.008)
    p.box(0, -0.12, 0.6, 1.2, 0.04, 0.68, "screen", 0.006)
    p.cyl(w / 2 - 0.22, 0, 0.46, 0.07, 0.2, "clay", 0.05)


def chair(x, y, turn=0, mat="walnut"):
    p = at(x, y, turn)
    p.box(0, 0, 0.43, 0.44, 0.43, 0.045, "linen", 0.015)
    p.box(0, -0.2, 0.62, 0.42, 0.03, 0.2, mat, 0.01, 6)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box(sx * 0.19, sy * 0.18, 0, 0.032, 0.032, 0.44 if sy > 0 else 0.8, mat)


def dining(x, y, turn=0, w=1.6, d=0.85, seats=4):
    p = at(x, y, turn)
    p.box(0, 0, 0.72, w, d, 0.035, "oak", 0.01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box(sx * (w / 2 - 0.08), sy * (d / 2 - 0.08), 0, 0.05, 0.05, 0.72, "walnut")
    p.cyl(0, 0, 0.755, 0.15, 0.05, "marble", 0.19)
    for sx in (-1, 1) if seats > 2 else (0,):
        for sy in (-1, 1):
            q = Place(0, 0)
            q.m, q.flip = p.m @ Matrix.Translation((sx * w * 0.24, sy * (d / 2 + 0.16), 0)) @ Matrix.Rotation(0 if sy < 0 else math.pi, 4, "Z"), p.flip
            keep = q
            keep.box(0, 0, 0.43, 0.44, 0.43, 0.045, "linen", 0.015)
            keep.box(0, -0.2, 0.62, 0.42, 0.03, 0.2, "walnut", 0.01, 6)
            for ax in (-1, 1):
                for ay in (-1, 1):
                    keep.box(ax * 0.19, ay * 0.18, 0, 0.032, 0.032, 0.44 if ay > 0 else 0.8, "walnut")


def kitchen(x, y, turn=0, w=2.7, uppers=True):
    p = at(x, y, turn)
    p.box(0, 0.02, 0, w, 0.52, 0.1, "graphite")
    n = max(2, round((w - 0.62) / 0.6))
    c = (w - 0.62) / n
    for i in range(n):
        p.box(-w / 2 + c * (i + 0.5), 0, 0.1, c - 0.006, 0.58, 0.77, "sage", 0.004)
    p.box(-0.31, 0, 0.87, w - 0.62, 0.61, 0.03, "marble", 0.004)
    p.box(w / 2 - 0.31, 0, 0.0, 0.61, 0.6, 2.15, "sage", 0.006)  # tall unit
    p.box(w / 2 - 0.31, 0, CAP, 0.59, 0.58, 0.006, "cap")
    p.box(-w / 2 + 0.42 + 0.1, 0.02, 0.9, 0.52, 0.42, 0.006, "graphite")  # sink
    p.cyl(-w / 2 + 0.52, -0.22, 0.9, 0.012, 0.3, "brass", n=8)
    p.box(0.05, 0.0, 0.9, 0.58, 0.5, 0.008, "screen")  # hob
    if uppers:
        p.box(-0.31, -0.13, 1.45, w - 0.62, 0.33, 0.7, "oak", 0.004)


def bed(x, y, turn=0, w=1.6, mat="linen"):
    """Head at -y, person looks towards +y."""
    p = at(x, y, turn)
    p.box(0, 0, 0.12, w + 0.06, 2.06, 0.2, "oak", 0.02)
    p.box(0, 0.0, 0.3, w, 2.0, 0.2, "white-gloss", 0.05)
    p.box(0, 0.32, 0.42, w + 0.05, 1.42, 0.13, mat, 0.05)
    p.box(0, 0.72, 0.53, w + 0.06, 0.5, 0.035, "sage", 0.012)
    p.box(0, -1.05, 0.1, w + 0.12, 0.09, 0.95, "rug", 0.03)
    n = 2 if w > 1.2 else 1
    for i in range(n):
        p.box((i - (n - 1) / 2) * w / n, -0.72, 0.5, w / n - 0.12, 0.42, 0.14, "white-gloss", 0.055, 10)
    for s in (-1, 1) if w > 1.2 else (1,):
        p.box(s * (w / 2 + 0.3), -0.86, 0.12, 0.42, 0.36, 0.34, "walnut", 0.01)
        p.cyl(s * (w / 2 + 0.3), -0.86, 0.46, 0.05, 0.16, "brass", 0.02, 12)
        p.cyl(s * (w / 2 + 0.3), -0.86, 0.6, 0.12, 0.17, "linen", 0.08, 16)


def wardrobe(x, y, turn=0, w=2.0):
    p = at(x, y, turn)
    n = max(2, round(w / 0.6))
    p.box(0, -0.01, 0, w, 0.56, 2.35, "oak")
    p.box(0, 0, CAP, w - 0.01, 0.56, 0.006, "cap")  # section of the closed volume
    for i in range(n):
        p.box(-w / 2 + w / n * (i + 0.5), 0.28, 0.04, w / n - 0.008, 0.02, 2.29, "wall-white", 0.003)


def desk(x, y, turn=0, w=1.2):
    p = at(x, y, turn)
    p.box(0, 0, 0.71, w, 0.58, 0.03, "oak", 0.006)
    for s in (-1, 1):
        p.box(s * (w / 2 - 0.03), 0, 0, 0.03, 0.52, 0.71, "graphite")
    p.box(0, -0.05, 0.74, 0.34, 0.24, 0.015, "graphite")
    p.box(0, -0.17, 0.75, 0.34, 0.012, 0.22, "screen", 0, -12)
    q = Place(0, 0)
    q.m, q.flip = p.m @ Matrix.Translation((0, 0.42, 0)) @ Matrix.Rotation(math.pi, 4, "Z"), p.flip
    q.box(0, 0, 0.42, 0.46, 0.44, 0.06, "clay", 0.02)
    q.box(0, -0.22, 0.55, 0.42, 0.04, 0.34, "clay", 0.015, 8)
    q.cyl(0, 0, 0, 0.22, 0.03, "graphite")
    q.cyl(0, 0, 0.03, 0.025, 0.4, "graphite", n=8)


def shelves(x, y, turn=0, w=1.6, h=2.0):
    p = at(x, y, turn)
    for i in range(6):
        p.box(0, 0, i * h / 5, w, 0.32, 0.025, "oak")
    for s in (-1, 1):
        p.box(s * w / 2, 0, 0, 0.025, 0.32, h, "oak")
    for i in range(5):
        cx = -w / 2 + 0.12
        while cx < w / 2 - 0.2:
            bw = random.uniform(0.12, 0.34)
            if random.random() < 0.75:
                p.box(cx + bw / 2, 0, i * h / 5 + 0.025, bw, 0.22, random.uniform(0.14, 0.28), random.choice(["linen", "sage", "clay", "graphite", "marble"]))
            cx += bw + 0.05


def plant(x, y, h=1.3):
    p = at(x, y)
    p.cyl(0, 0, 0, 0.13, 0.32, "clay", 0.17)
    p.cyl(0, 0, 0.3, 0.015, h * 0.5, "walnut", n=6)
    for i in range(16):
        a, r = random.uniform(0, 6.28), random.uniform(0.04, 0.26)
        p.ball(r * math.cos(a), r * math.sin(a), 0.36 + h * random.uniform(0.3, 0.8), random.uniform(0.07, 0.14), "leaf", 0.6)


def floor_lamp(x, y):
    p = at(x, y)
    p.cyl(0, 0, 0, 0.14, 0.02, "graphite")
    p.cyl(0, 0, 0, 0.012, 1.45, "brass", n=8)
    p.cyl(0, 0, 1.35, 0.2, 0.26, "linen", 0.14)


def wc(x, y, turn=0):
    p = at(x, y, turn)
    p.box(0, -0.06, 0.1, 0.36, 0.5, 0.3, "white-gloss", 0.1)
    p.box(0, -0.05, 0.4, 0.37, 0.48, 0.03, "white-gloss", 0.012)


def basin(x, y, turn=0, w=0.9):
    p = at(x, y, turn)
    p.box(0, 0, 0.42, w, 0.46, 0.4, "oak", 0.006)
    p.box(0, 0, 0.82, w + 0.02, 0.48, 0.03, "marble", 0.005)
    p.cyl(0, 0.02, 0.85, 0.17, 0.1, "white-gloss", 0.2, 24)
    p.cyl(0, -0.18, 0.85, 0.012, 0.22, "brass", n=8)
    p.box(0, -0.238, 0.02, w, 0.01, 2.6, "tile")
    p.box(0, -0.225, 1.12, w - 0.08, 0.015, 0.85, "mirror")
    p.box(0, -0.2, 2.02, w * 0.7, 0.05, 0.035, "brass", 0.008)


def shower(x, y, w=0.9, d=1.4):
    p = at(x, y)
    p.box(0, 0, 0, w, d, 0.05, "white-gloss", 0.01)
    p.box(w / 2, 0, 0.05, 0.012, d, 1.95, "glass")
    p.cyl(-w / 2 + 0.1, 0, 0.05, 0.012, 2.0, "brass", n=8)
    p.cyl(-w / 2 + 0.24, 0, 2.02, 0.12, 0.015, "brass")


def bathroom_strip(x0, x1, y0, y1):
    """Shower at the west end, fixtures along the north wall."""
    d = y1 - y0
    shower(x0 + 0.47, (y0 + y1) / 2, 0.9, d - 0.04)
    wc(x0 + 1.3, y1 - 0.32, 180)
    if x1 - x0 > 2.2:
        basin(x0 + 2.05, y1 - 0.25, 180, 0.8)
    else:
        basin(x0 + 1.75, y1 - 0.25, 180, 0.6)


INSIDE = [(-5.07, 0.26, -0.99, 4.13)]  # stair core, then every finished room


def finish(x0, x1, y0, y1, mat, lift=0.0):
    bm = bucket(mat)
    z = BASE + 0.006 + lift
    ys = (y0, y1) if M is None else (M - y1, M - y0)
    INSIDE.append((x0, x1, *ys))
    bm.faces.new([bm.verts.new((x, y, z)) for x, y in ((x0, ys[0]), (x1, ys[0]), (x1, ys[1]), (x0, ys[1]))])


def pendant(x, y, drop=1.55, n=1):
    for i in range(n):
        p = at(x + (i - (n - 1) / 2) * 0.55, y)
        p.cyl(0, 0, drop + 0.2, 0.006, 2.68 - drop - 0.2, "graphite", n=6)
        p.cyl(0, 0, drop, 0.16, 0.2, "brass", 0.04, 24)


def art(x, y, turn=0, w=0.9, h=0.65, z=1.45, mat="sage"):
    """Framed panel; the wall is behind it, at local -y."""
    p = at(x, y, turn)
    p.box(0, 0.012, z, w, 0.025, h, "walnut")
    p.box(0, 0.026, z + 0.03, w - 0.06, 0.006, h - 0.06, "marble")
    p.box(-w * 0.08, 0.03, z + h * 0.24, w * 0.36, 0.004, h * 0.46, mat)
    p.box(w * 0.16, 0.032, z + h * 0.2, w * 0.2, 0.004, h * 0.3, "clay" if mat != "clay" else "graphite")


def curtain(x, y0, y1, side=1):
    """Two gathered panels beside an opening on a north-south wall."""
    for a, b in ((y0 - 0.32, y0 + 0.12), (y1 - 0.12, y1 + 0.32)):
        n = 6
        for i in range(n):
            t = (i + 0.5) / n
            at(x + side * (0.02 if i % 2 else 0.05), a + (b - a) * t).box(0, 0, 0.02, 0.05, (b - a) / n + 0.012, 2.42, "linen", 0.02)
    at(x + side * 0.04, (y0 + y1) / 2).box(0, 0, 2.45, 0.025, y1 - y0 + 0.75, 0.025, "graphite")


def outdoor(x, y, turn=0):
    p = at(x, y, turn)
    p.cyl(0, 0, 0.68, 0.32, 0.025, "graphite", n=28)
    p.cyl(0, 0, 0, 0.03, 0.68, "graphite", n=8)
    p.cyl(0, 0, 0, 0.2, 0.02, "graphite")
    for s in (-1, 1):
        q = Place(0, 0)
        q.m, q.flip = p.m @ Matrix.Translation((0, s * 0.6, 0)) @ Matrix.Rotation(0 if s < 0 else math.pi, 4, "Z"), p.flip
        q.box(0, 0, 0.42, 0.44, 0.44, 0.04, "sage", 0.012)
        q.box(0, -0.2, 0.5, 0.42, 0.03, 0.32, "sage", 0.012, 8)
        for ax in (-1, 1):
            for ay in (-1, 1):
                q.box(ax * 0.18, ay * 0.18, 0, 0.025, 0.025, 0.42, "graphite")


if RICH:
    detail = Path(__file__).with_name("rich_rooms.py")
    exec(compile(detail.read_text(encoding="utf-8"), str(detail), "exec"))


# --------------------------------------------------------------- apartments
def two_rooms_west():
    """Living, bath, bedroom on the west side. Also mirrored to the south."""
    finish(-5.07, -0.53, 4.1, 12.5, "oak")
    finish(-5.07, -2.2, 7.75, 9.35, "tile", 0.004)
    rug(-3.75, 5.75, 2.5, 1.8)
    sofa(-3.75, 4.62, 0, 2.1)
    coffee(-3.75, 5.75)
    media(-3.9, 7.38, 180, 1.7)
    kitchen(-0.85, 5.85, 90, 2.5)
    plant(-4.75, 7.3)
    floor_lamp(-2.5, 4.45)
    art(-3.75, 4.13, 0, 1.2, 0.7)
    curtain(-5.03, 5.15, 6.6)
    art(-3.55, 9.43, 0, 1.0, 0.6, 1.4, "clay")
    curtain(-5.03, 10.2, 11.7)
    bathroom_strip(-5.06, -2.28, 7.78, 9.26)
    rug(-3.6, 11.0, 2.4, 1.6, 0, "rug-dark")
    bed(-3.55, 10.5, 0)
    wardrobe(-0.85, 11.45, 90, 2.0)
    at(-7.0, 0)
    outdoor(-6.5, 5.9, 90)


def three_rooms_east(kitchen_y=1.72, shift=0.0):
    """Living, two bedrooms, two baths on the east side."""
    finish(0.24, 5.34, kitchen_y, 4.12, "oak")
    finish(-0.23, 5.34, 4.12, 12.5, "oak")
    finish(-0.23, 1.35, 6.35, 8.72, "tile", 0.004)
    finish(2.5, 5.34, 11.1, 12.5, "tile", 0.004)
    kitchen(3.75, kitchen_y + 0.31, 0, 2.9)
    dining(3.7, 3.42 + shift, 0, 1.5, 0.8)
    pendant(3.7, 3.42 + shift, 1.6, 2)
    art(2.66, 9.15, 270, 1.1, 0.62, 1.4)
    curtain(5.29, 2.6, 4.05, -1)
    curtain(5.29, 7.78, 9.25, -1)
    rug(3.9, 5.15, 2.4, 1.5)
    sofa(4.0, 5.72, 180, 2.2, "sage")
    media(-0.02, 5.15, 270, 1.6)
    plant(5.0, 4.45 + shift * 0.3)
    armchair(1.2, 4.65, 300) if not shift else None
    shower(0.52, 8.22, 1.45, 0.86)
    wc(0.12, 7.35, 270)
    basin(0.45, 6.62, 0, 0.8)
    rug(3.95, 9.15, 2.1, 2.3, 0, "rug-dark")
    bed(3.63, 9.15, 270)  # keeps the way to the second bathroom free
    wardrobe(4.1, 6.68, 0, 2.2)
    bed(0.3, 11.42, 180, 0.95, "clay")
    desk(2.08, 11.2, 90, 1.2)
    wardrobe(0.55, 9.14, 0, 1.4)
    shower(4.86, 11.84, 0.88, 1.24)
    wc(3.95, 12.18, 180)
    basin(3.1, 12.24, 180, 0.7)
    outdoor(7.4, 3.7, 0)
    plant(8.0, 5.0, 1.0)


if LEVEL in ("P1", "P2"):
    for M in (None,) if RICH and "--every-unit" not in argv else (None, 3.14):
        two_rooms_west()
        three_rooms_east()
elif LEVEL == "P3":
    M = None
    two_rooms_west()
    three_rooms_east(2.34, 0.42)
    # South-west: living as the units below, bedroom to the west, bath inside.
    finish(-5.07, -0.53, -8.33, -0.97, "oak")
    finish(-2.05, -0.53, -8.33, -6.1, "tile", 0.004)
    rug(-3.75, -2.6, 2.5, 1.8)
    sofa(-3.75, -1.5, 180, 2.1)
    coffee(-3.75, -2.6)
    media(-3.9, -4.12, 0, 1.7)
    kitchen(-0.85, -2.7, 90, 2.5)
    plant(-4.75, -4.05)
    rug(-3.9, -6.9, 1.8, 2.3, 0, "rug-dark")
    bed(-3.98, -6.95, 270)
    wardrobe(-3.95, -4.84, 180, 2.0)
    shower(-1.28, -7.85, 1.42, 0.88)
    wc(-1.75, -6.85, 270)
    basin(-0.8, -6.8, 90, 0.7)
    outdoor(-6.5, -3.2, 90)
    # South-east: living, two bedrooms, two baths.
    finish(0.24, 5.34, -0.98, 2.05, "oak")
    finish(-0.23, 5.34, -8.33, -0.98, "oak")
    finish(-0.23, 1.35, -3.38, -0.98, "tile", 0.004)
    finish(2.5, 5.34, -8.33, -6.72, "tile", 0.004)
    pendant(3.6, 0.5, 1.6, 2)
    art(-3.75, -0.99, 180, 1.2, 0.7)
    curtain(-5.03, -3.5, -2.05)
    curtain(5.29, -6.1, -4.65, -1)
    kitchen(3.75, 1.73, 180, 2.9)
    dining(3.6, 0.5, 0, 1.4, 0.75)
    sofa(4.1, -1.08, 0, 2.2, "sage")
    plant(5.05, 0.05)
    shower(0.52, -1.45, 1.45, 0.86)
    wc(0.12, -2.35, 270)
    basin(0.45, -3.0, 0, 0.8)
    rug(3.9, -4.7, 2.0, 2.2, 0, "rug-dark")
    bed(3.68, -4.7, 270)
    wardrobe(4.15, -2.05, 180, 2.0)
    art(2.61, -4.7, 270, 1.1, 0.62, 1.4)
    art(-0.2, -6.4, 270, 1.0, 0.6, 1.4, "clay")
    art(-5.03, -6.95, 270, 1.0, 0.6, 1.4)
    shower(4.86, -7.56, 0.88, 1.36)
    wc(3.05, -8.0, 0)
    basin(3.9, -8.08, 0, 0.8)
    rug(0.95, -6.4, 1.9, 2.2)
    bed(0.86, -6.4, 270, 1.5, "clay")
    wardrobe(0.45, -3.78, 180, 1.2)
    desk(2.1, -7.6, 90, 1.1)
    outdoor(7.4, 0.8, 0)
elif LEVEL == "P4":
    M = None
    # North unit.
    finish(-5.07, -1.7, 2.6, 12.5, "oak")
    finish(-1.7, 1.45, 2.6, 4.45, "oak")
    finish(-1.7, 2.84, 4.45, 9.72, "oak")
    finish(-0.5, 1.35, 2.6, 4.35, "tile", 0.004)
    finish(-5.07, -2.85, 5.48, 7.14, "tile", 0.004)
    finish(-5.07, -1.7, 11.15, 12.5, "tile", 0.004)
    kitchen(-1.3, 8.3, 270, 2.3)
    dining(0.9, 8.35, 0, 1.7, 0.9)
    pendant(0.9, 8.35, 1.6, 3)
    art(1.0, 4.47, 0, 1.3, 0.7)
    curtain(2.8, 5.4, 7.45, -1)
    curtain(-5.03, 8.1, 9.6)
    pendant(3.75, 1.38, 1.6, 2)
    curtain(-5.03, -3.25, -1.8)
    rug(1.0, 5.9, 2.6, 1.9)
    sofa(1.0, 4.95, 0, 2.3)
    coffee(1.0, 6.0)
    armchair(2.35, 6.75, 140)
    plant(2.5, 9.35)
    wc(0.85, 3.0, 0)
    basin(-0.12, 2.95, 0, 0.6)
    rug(-3.95, 4.1, 2.2, 1.6, 0, "rug-dark")
    bed(-3.85, 3.72, 0, 1.5)
    bathroom_strip(-5.06, -2.92, 5.58, 7.04)
    rug(-3.9, 9.4, 2.3, 1.6, 0, "rug-dark")
    bed(-3.75, 9.95, 180)
    wardrobe(-3.95, 7.55, 0, 2.0)
    bathroom_strip(-5.06, -2.2, 11.2, 12.46)
    outdoor(1.0, 11.3, 60)
    plant(2.6, 12.0, 1.1)
    # South unit.
    finish(0.24, 5.34, -3.8, 2.05, "oak")
    finish(1.46, 5.34, 2.05, 4.15, "oak")
    finish(-5.07, 0.24, -6.52, -0.97, "oak")
    finish(0.24, 0.8, -6.52, -3.8, "oak")
    finish(-0.23, 1.3, -2.68, -0.25, "tile", 0.004)
    kitchen(3.95, 0.07, 0, 2.6)
    dining(3.75, 1.38, 0, 1.3, 0.7, 2)
    rug(3.6, -2.1, 2.6, 1.8)
    sofa(3.7, -0.85, 180, 2.3, "sage")
    coffee(3.6, -2.05)
    plant(4.95, -3.45)
    bed(4.25, 3.6, 90, 0.95, "clay")
    desk(2.2, 3.75, 180, 1.1)
    shower(0.53, -0.75, 1.44, 0.86)
    wc(0.12, -1.65, 270)
    basin(0.98, -1.75, 90, 0.7)
    rug(-2.8, -2.3, 2.4, 1.6, 0, "rug-dark")
    bed(-2.9, -2.1, 180)
    wardrobe(-0.72, -1.9, 90, 1.6)
    rug(-1.9, -5.3, 1.8, 2.0)
    bed(-2.32, -5.3, 270, 1.5, "clay")
    desk(-0.2, -6.1, 180, 1.1)
    shelves(-4.3, -4.15, 180, 1.2)
    outdoor(3.4, -5.6, 30)
M = None
if RICH:
    styling()

print("FLOOR furnished", time.strftime("%X"), flush=True)
# Facade solids carry one finish on both sides: indoors they are plastered.
for name in ("wall-dark", "facade-beige", "facade-brown"):
    if name not in buckets or LEVEL == "PT":
        continue
    bm = buckets[name]
    bm.normal_update()
    indoor = []
    for f in bm.faces:
        c, n = f.calc_center_median(), f.normal
        if abs(n.z) > 0.5 or c.z < BASE:
            continue
        # Long lintels run past the partitions: test a few points along the face.
        xs, ys = [v.co.x for v in f.verts], [v.co.y for v in f.verts]
        points = [(min(xs) + (max(xs) - min(xs)) * k + n.x * 0.12, min(ys) + (max(ys) - min(ys)) * k + n.y * 0.12) for k in (0.15, 0.5, 0.85)]
        if any(a - 0.02 <= x <= b + 0.02 and s - 0.02 <= y <= t + 0.02 for x, y in points for a, b, s, t in INSIDE):
            indoor.append(f)
    white = bucket("wall-white")
    for f in indoor:
        white.faces.new([white.verts.new(v.co) for v in f.verts])
    bmesh.ops.delete(bm, geom=indoor, context="FACES")

# --------------------------------------------------------------- joining, UV
objects = []
for mat, bm in buckets.items():
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.00005) if len(bm.verts) < 4e5 else None
    low = [f for f in bm.faces if f.normal.z < -0.95 and f.calc_center_median().z < BASE + 0.08]
    bmesh.ops.delete(bm, geom=low, context="FACES")
    bm.normal_update()
    uv = bm.loops.layers.uv.active
    size = TEXTURED.get(mat, (0, 1.0))[1]
    for f in bm.faces:
        n = f.normal
        a = max(range(3), key=lambda i: abs(n[i]))
        for loop in f.loops:
            c = loop.vert.co
            u, v = ((c.y, c.z), (c.x, c.z), (c.y, c.x))[a]
            loop[uv].uv = (u / size, v / size)
    me = bpy.data.meshes.new(LEVEL + "-" + mat)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material(mat))
    ob = bpy.data.objects.new(LEVEL + "-" + mat, me)
    root.objects.link(ob)
    objects.append(ob)
if RICH:
    print("FLOOR joined", time.strftime("%X"), flush=True)
    keep = set(objects)
    for o in objects:
        o.data.set_sharp_from_angle(angle=math.radians(38))
    bpy.data.batch_remove([o for o in bpy.data.objects if o not in keep])
    bpy.data.orphans_purge(do_recursive=True)
    print("FLOOR purged", time.strftime("%X"), flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / f"{LEVEL}-{'plan' if '--every-unit' in argv else 'rich'}.blend"), copy=True, compress=True)
    print("FLOOR rich scene saved", LEVEL, sum(len(o.data.polygons) for o in objects), flush=True)
    sys.exit(0)
print("FLOOR", LEVEL, {o.name: len(o.data.polygons) for o in objects})

for o in list(scene.objects):
    if o not in objects:
        o.hide_render = True
        o.hide_set(True)

# Late warm sun from the same side as the viewer's light, plus an open sky.
world = bpy.data.worlds.new("LF")
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (0.86, 0.93, 1.0, 1)
bg.inputs[1].default_value = 0.8
sun = bpy.data.objects.new("LF-sun", bpy.data.lights.new("LF-sun", "SUN"))
sun.data.energy, sun.data.angle, sun.data.color = 3.1, 0.035, (1, 0.87, 0.71)
sun.rotation_euler = Vector((0.62, 0.42, 0.95)).to_track_quat("Z", "Y").to_euler()
scene.collection.objects.link(sun)

scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "HIP"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "HIP"
scene.cycles.device = "GPU"
scene.cycles.max_bounces = 6

if PREVIEW:
    cam = bpy.data.objects.new("LF-cam", bpy.data.cameras.new("LF-cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 25
    cam.location = (0.6, 1.6, BASE + 20)
    cam.data.clip_start = 20 - 1.4
    scene.render.resolution_x, scene.render.resolution_y = 900, 1250
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "AgX"
    scene.render.filepath = str(OUT / "audit" / f"furnished-{LEVEL}.png")
    bpy.ops.render.render(write_still=True)

if SAMPLES:
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = "Floor-" + LEVEL
    light = ob.data.uv_layers.new(name="light")
    ob.data.uv_layers.active = light
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0006, area_weight=0.0, correct_aspect=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    size = SIZE
    print("FLOOR unwrapped", time.strftime("%X"), flush=True)
    img = bpy.data.images.new("light", size, size, float_buffer=True, is_data=True)
    for m in ob.data.materials:
        node = m.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = img
        m.node_tree.nodes.active = node
    scene.cycles.samples = SAMPLES
    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = False
    scene.render.bake.margin = 6
    bpy.ops.object.bake(type="DIFFUSE")
    print("FLOOR baked", time.strftime("%X"), flush=True)
    px = np.empty(size * size * 4, np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(size, size, 4)
    np.save(OUT / f"{LEVEL}-light.npy", px[..., :3].astype(np.float16))
    c = np.clip(px[..., :3] / LIGHT_SCALE, 0, 1)
    enc = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
    (OUT / f"{LEVEL}-light.rgb").write_bytes((enc[::-1] * 255 + 0.5).astype(np.uint8).tobytes())
    for m in ob.data.materials:
        m.node_tree.nodes.remove(m.node_tree.nodes.active)
    ob.data.uv_layers.active = ob.data.uv_layers["UVMap"]
    ob.data.uv_layers["UVMap"].active_render = True
    bpy.ops.export_scene.gltf(filepath=str(OUT / f"{LEVEL}-raw.glb"), export_format="GLB", use_selection=True, export_animations=False, export_yup=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / f"{LEVEL}.blend"), copy=True, compress=True)
print("FLOOR done")
