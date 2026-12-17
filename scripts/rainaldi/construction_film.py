"""Render the Rainaldi construction keyframes used as VidoGrid start/end frames.

Run from the repository root:
  blender --background --factory-startup \
    assets/3d-building/processed/rainaldi-materials.blend \
    --python-exit-code 1 --python scripts/rainaldi/construction_film.py -- \
    --out assets/3d-building/processed/construction-film/keys [--only K4] [--scale 50]

The studio model stays untouched. Site equipment (excavation, rebar, formwork,
scaffolding, crane) and the residential context are illustrative props built
here; they are not part of the studio's design and must be labelled as such.
"""
import argparse
import json
import math
import random
import re
import sys
from pathlib import Path

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--out", required=True)
ap.add_argument("--only", default="")
ap.add_argument("--scale", type=int, default=100)
ap.add_argument("--width", type=int, default=1280)
ap.add_argument("--height", type=int, default=720)
args = ap.parse_args(argv)
out = Path(args.out).resolve()
out.mkdir(parents=True, exist_ok=True)
random.seed(7)
sys.stdout.reconfigure(line_buffering=True)

scene = bpy.context.scene
root = bpy.data.objects["Scena_Vectorworks_261119_Rainaldi_3D"]

# --- classify the studio model with the same rules as prepare-construction.mjs
groups: dict[str, list] = {}


def classify(path: list[str]):
    level_layer = path[2] if len(path) > 2 else ""
    if level_layer.startswith("Supporto_3D"):
        return "hide"
    if "_" not in level_layer:
        return "hide"
    level, layer = level_layer.split("_", 1)
    part = "/".join(path[3:])
    import re
    if level == "PT" and re.search(r"Confine|Z_Esterni|parcheggi|verde_|pavimentazione_esterna", part, re.I):
        return "site"
    if level == "COP":
        return "pv" if re.search("Viessmann", part, re.I) else "roof"
    if re.search(r"Porta_|Finestra|Infiss|Vetrat|Brise_soleil", part, re.I):
        return level + "-openings"
    if layer == "Solaio" and "Solaio_Strutturale" in part:
        return level + "-slab"
    return level + "-envelope"


kids: dict[str, list] = {}
for ob in bpy.data.objects:
    if ob.parent:
        kids.setdefault(ob.parent.name, []).append(ob)


vehicle = re.compile(r"Vehicle|SANDERO|DEFENDER|Smart|Vespa|BMW|Auto Trim", re.I)


def walk(o, path):
    p = path + [o.name]
    if o.type == "MESH":
        g = classify(p)
        if g != "hide" and any(s.material and vehicle.search(s.material.name) for s in o.material_slots):
            g = "vehicles"
        groups.setdefault(g, []).append(o)
    elif o.type in {"LIGHT", "CAMERA"}:
        o.hide_render = True
    for c in kids.get(o.name, []):
        walk(c, p)


walk(root, [])
for o in groups.pop("hide", []):
    o.hide_render = True
print("GROUPS", {k: len(v) for k, v in sorted(groups.items())})


def bounds(objs):
    mn = Vector((1e9,) * 3)
    mx = Vector((-1e9,) * 3)
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mn = Vector(map(min, mn, w))
            mx = Vector(map(max, mx, w))
    return mn, mx


fp_min, fp_max = bounds(groups["PT-slab"] + groups["PT-envelope"])
top_min, top_max = bounds(groups["roof"])
centre = (fp_min + fp_max) / 2
levels = ["PT", "P1", "P2", "P3", "P4"]
level_z = {lv: bounds(groups[lv + "-slab"])[1].z for lv in levels if groups.get(lv + "-slab")}
print("FOOTPRINT", tuple(fp_min), tuple(fp_max), "LEVELS", level_z, "ROOF", top_max.z)

# Continuous drone arc toward the loggia facade (azimuth 0 = street side +Y).
# (azimuth deg, distance, height, lens)
poses = {
    "K0": (208, 64, 42, 30),
    "K1": (194, 60, 35, 30),
    "K2": (179, 57, 28, 30),
    "K3": (163, 57, 23, 30),
    "K4": (144, 60, 19, 32),
    "K5": (150, 50, 6.0, 26),
}
aim = Vector((centre.x, centre.y, fp_min.z + (top_max.z - fp_min.z) * 0.35))


def camera_at(key):
    az, dist, h, _ = poses[key]
    a = math.radians(az)
    return Vector((aim.x + math.sin(a) * dist, aim.y + math.cos(a) * dist, fp_min.z + h))


def blocks_view(x, y, radius):
    """True when a context prop would sit between a camera and the building."""
    p = Vector((x, y))
    for key in poses:
        c = camera_at(key)
        a, b = Vector((c.x, c.y)), Vector((aim.x, aim.y))
        ab = b - a
        t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
        if (a + ab * t - p).length < radius + 5 and t < 0.8:
            return True
        if (a - p).length < radius + 24:  # crowding the lens from the side
            return True
    return False

# --- materials --------------------------------------------------------------


def mat(name, color, rough=0.8, metal=0.0, noise=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if noise:
        tex = nt.nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = 6.0
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = (*[c * (1 - noise) for c in color], 1)
        ramp.color_ramp.elements[1].color = (*[min(1, c * (1 + noise)) for c in color], 1)
        nt.links.new(tex.outputs["Fac"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return m


M = {
    "concrete": mat("film concrete", (0.52, 0.51, 0.48), 0.9, noise=0.18),
    "wet": mat("film wet concrete", (0.33, 0.33, 0.31), 0.35, noise=0.1),
    "rebar": mat("film rebar", (0.32, 0.17, 0.09), 0.55, 0.85),
    "earth": mat("film earth", (0.36, 0.26, 0.17), 1.0, noise=0.3),
    "gravel": mat("film gravel", (0.55, 0.52, 0.47), 1.0, noise=0.25),
    "grass": mat("film grass", (0.17, 0.27, 0.09), 0.95, noise=0.35),
    "asphalt": mat("film asphalt", (0.07, 0.07, 0.075), 0.85, noise=0.2),
    "walk": mat("film sidewalk", (0.62, 0.6, 0.56), 0.85, noise=0.12),
    "steel": mat("film scaffold", (0.62, 0.63, 0.64), 0.4, 0.9),
    "crane": mat("film crane", (0.93, 0.68, 0.06), 0.5, 0.2),
    "board": mat("film formwork", (0.78, 0.55, 0.22), 0.8, noise=0.2),
    "fence": mat("film fence", (0.85, 0.86, 0.85), 0.5, 0.6),
    "cabin": mat("film cabin", (0.85, 0.85, 0.8), 0.6),
    "net": mat("film safety net", (0.15, 0.45, 0.2), 0.9),
    "plaster": [mat("film plaster %d" % i, c, 0.85, noise=0.08) for i, c in enumerate([
        (0.86, 0.79, 0.66), (0.78, 0.6, 0.45), (0.9, 0.88, 0.82), (0.72, 0.5, 0.36), (0.83, 0.74, 0.55)])],
    "tile": mat("film roof tile", (0.5, 0.22, 0.13), 0.7, noise=0.2),
    "window": mat("film window", (0.08, 0.1, 0.12), 0.1, 0.3),
    "trunk": mat("film trunk", (0.25, 0.18, 0.12), 0.9),
    "leaf": mat("film leaves", (0.16, 0.3, 0.1), 0.8, noise=0.35),
}
props = bpy.data.collections.new("film props")
scene.collection.children.link(props)
stage_sets: dict[str, list] = {}

import bmesh
from mathutils import Euler, Matrix


class Builder:
    """Accumulates many primitives into a single mesh, one material slot each.
    Avoids bpy.ops, which is very slow in a scene with ~22k studio objects."""

    def __init__(self, name, stages=()):
        self.name, self.stages = name, stages
        self.bm = bmesh.new()
        self.mats: list = []
        self.xf = Matrix()

    def _slot(self, material):
        if material not in self.mats:
            self.mats.append(material)
        return self.mats.index(material)

    def _tag(self, verts, material):
        idx = self._slot(material)
        for f in {f for v in verts for f in v.link_faces}:
            f.material_index = idx

    def box(self, loc, size, material):
        m = self.xf @ Matrix.Translation(Vector(loc)) @ Matrix.Diagonal((*size, 1))
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=m)
        self._tag(res["verts"], material)

    def rod(self, loc, length, axis, radius, material, segments=5):
        rot = {"z": Matrix(), "x": Euler((0, math.pi / 2, 0)).to_matrix().to_4x4(),
               "y": Euler((math.pi / 2, 0, 0)).to_matrix().to_4x4()}[axis]
        m = self.xf @ Matrix.Translation(Vector(loc)) @ rot
        res = bmesh.ops.create_cone(self.bm, cap_ends=False, segments=segments, radius1=radius,
                                    radius2=radius, depth=length, matrix=m)
        self._tag(res["verts"], material)

    def pyramid(self, loc, size, material):
        m = self.xf @ Matrix.Translation(Vector(loc)) @ Matrix.Diagonal((*size, 1)) @ Euler((0, 0, math.pi / 4)).to_matrix().to_4x4()
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=4, radius1=1.0, radius2=0.0, depth=1.0, matrix=m)
        self._tag(res["verts"], material)

    def sphere(self, loc, radius, material, sz=1.0):
        m = self.xf @ Matrix.Translation(Vector(loc)) @ Matrix.Diagonal((1, 1, sz, 1))
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=2, radius=radius, matrix=m)
        self._tag(res["verts"], material)

    def done(self):
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        o = bpy.data.objects.new(self.name, me)
        props.objects.link(o)
        for s in self.stages:
            stage_sets.setdefault(s, []).append(o)
        return o


fx0, fy0, fx1, fy1 = fp_min.x, fp_min.y, fp_max.x, fp_max.y
W, D = fx1 - fx0, fy1 - fy0
ground_z = fp_min.z

# --- ground and residential context (shared by every keyframe) ---------------
ctx = Builder("film context")
ctx.box((centre.x, centre.y, ground_z - 0.55), (4000, 4000, 1), M["grass"])
site_min, site_max = bounds(groups["site"])
road_y = site_max.y + 5.5
ctx.box((centre.x, road_y, ground_z - 0.03), (420, 8, 0.1), M["asphalt"])
for side in (-1, 1):
    ctx.box((centre.x, road_y + side * 5.2, ground_z + 0.03), (420, 2.4, 0.16), M["walk"])
ctx.box((site_max.x + 9, centre.y - 40, ground_z - 0.03), (7, 140, 0.1), M["asphalt"])
# Quiet residential street on the loggia side, with sidewalks and a lawn strip.
south_y = fy0 - 19
ctx.box((centre.x, south_y, ground_z - 0.03), (420, 7, 0.1), M["asphalt"])
for side in (-1, 1):
    ctx.box((centre.x, south_y + side * 4.7, ground_z + 0.03), (420, 2.4, 0.16), M["walk"])


def house(b, x, y, w, d, floors, k):
    h = floors * 3.0
    b.box((x, y, ground_z + h / 2), (w, d, h), M["plaster"][k % 5])
    b.pyramid((x, y, ground_z + h + 1.1), (w * 0.74, d * 0.74, 2.2), M["tile"])
    n = max(2, int(w // 3))
    for f in range(floors):
        for i in range(n):
            wx = x - w / 2 + (i + 0.5) * (w / n)
            for side in (-1, 1):
                b.box((wx, y + side * (d / 2 + 0.03), ground_z + 1.6 + f * 3), (1.1, 0.06, 1.4), M["window"])
        m = max(2, int(d // 3))
        for i in range(m):
            wy = y - d / 2 + (i + 0.5) * (d / m)
            for side in (-1, 1):
                b.box((x + side * (w / 2 + 0.03), wy, ground_z + 1.6 + f * 3), (0.06, 1.1, 1.4), M["window"])


houses = [
    (centre.x - 48, road_y + 20, 13, 10, 2), (centre.x - 24, road_y + 22, 11, 10, 3),
    (centre.x + 2, road_y + 21, 14, 11, 2), (centre.x + 28, road_y + 20, 12, 10, 3),
    (centre.x + 52, road_y + 22, 13, 11, 2), (centre.x - 52, centre.y - 2, 12, 14, 3),
    (centre.x - 50, centre.y - 34, 13, 11, 2), (site_max.x + 24, centre.y + 2, 11, 13, 2),
    (site_max.x + 26, centre.y - 28, 12, 12, 3), (centre.x - 14, fy0 - 34, 15, 10, 3),
    (centre.x + 16, fy0 - 36, 12, 10, 2), (centre.x - 72, road_y + 24, 12, 10, 2),
    (centre.x + 74, road_y + 20, 14, 10, 3),
]
houses = [h for h in houses if not blocks_view(h[0], h[1], max(h[2], h[3]) / 2)]
houses += [(centre.x - 40, south_y - 16, 13, 10, 2), (centre.x + 40, south_y - 15, 12, 10, 3)]
for i, (x, y, w, d, fl) in enumerate(houses):
    house(ctx, x, y, w, d, fl, i)


def tree(b, x, y, s=1.0):
    b.rod((x, y, ground_z + 1.5 * s), 3 * s, "z", 0.18 * s, M["trunk"], 6)
    b.sphere((x, y, ground_z + 4.2 * s), 2.2 * s, M["leaf"], 1.15)


for i in range(-9, 10):
    tree(ctx, centre.x + i * 8 + random.uniform(-1, 1), road_y + 7.4, random.uniform(0.85, 1.15))
for i in range(-9, 10):
    x = centre.x + i * 9 + 4
    if not blocks_view(x, south_y - 6.4, 2.5):
        tree(ctx, x, south_y - 6.4, random.uniform(0.8, 1.05))
for _ in range(40):
    a = random.uniform(0, 2 * math.pi)
    r = random.uniform(40, 95)
    x, y = centre.x + math.cos(a) * r, centre.y + math.sin(a) * r * 0.85 - 6
    if any(abs(x - hx) < hw / 2 + 3 and abs(y - hy) < hd / 2 + 3 for hx, hy, hw, hd, _ in houses):
        continue
    if abs(y - road_y) < 7 or abs(y - south_y) < 7 or blocks_view(x, y, 2.5):
        continue
    tree(ctx, x, y, random.uniform(0.8, 1.4))
ctx.done()

# --- construction props per stage --------------------------------------------
margin = 3.5
k0 = Builder("film foundation works", ("K0",))
# The grass plane tops out at ground-0.05; the excavation floor sits just above
# it so it reads from the drone height without boolean cuts.
k0.box((centre.x, centre.y, ground_z - 0.035), (W + margin * 2, D + margin * 2, 0.03), M["earth"])
k0.box((centre.x, centre.y, ground_z - 0.005), (W + 1, D + 1, 0.03), M["concrete"])
step = 0.6
zmat = ground_z + 0.07
for j in range(int(D / step) + 1):
    k0.rod((fx0 + W / 2, fy0 + j * step, zmat), W, "x", 0.02, M["rebar"], 4)
for i in range(int(W / step) + 1):
    k0.rod((fx0 + i * step, fy0 + D / 2, zmat + 0.045), D, "y", 0.02, M["rebar"], 4)
for (cx, cy, sx, sy) in [(centre.x, fy0, W, 0.08), (centre.x, fy1, W, 0.08), (fx0, centre.y, 0.08, D), (fx1, centre.y, 0.08, D)]:
    k0.box((cx, cy, zmat + 0.2), (sx, sy, 0.6), M["board"])

cols = []
nx, ny = max(3, int(W / 5.2)), max(3, int(D / 5.2))
for i in range(nx + 1):
    for j in range(ny + 1):
        cols.append((fx0 + 0.6 + i * (W - 1.2) / nx, fy0 + 0.6 + j * (D - 1.2) / ny))


def starters(b, z):
    for (x, y) in cols:
        for dx in (-0.12, 0.12):
            for dy in (-0.12, 0.12):
                b.rod((x + dx, y + dy, z + 0.9), 1.8, "z", 0.016, M["rebar"], 4)
        # column formwork box around the bars
        b.box((x, y, z + 0.25), (0.5, 0.5, 0.5), M["board"])


starters(k0, zmat)
k0.done()

pt_top = level_z.get("PT", ground_z + 0.3)
p2_top = level_z.get("P2", pt_top + 6.4)
k1 = Builder("film first cast", ("K1",))
starters(k1, pt_top)
k1.box((centre.x + W * 0.18, centre.y, pt_top + 0.012), (W * 0.62, D * 0.98, 0.02), M["wet"])
# concrete pump boom: truck + articulated arm reaching over the slab
px, py = fx1 + 9, fy1 + 8
k1.box((px, py, ground_z + 1.6), (10, 2.6, 3.0), M["cabin"])
k1.box((px - 4.2, py, ground_z + 2.2), (2.2, 2.5, 2.4), M["crane"])
k1.done()

k2 = Builder("film frame works", ("K2",))
starters(k2, p2_top)


def scaffold(b, height):
    off = 1.3
    for (ax, a0, a1, fixed) in [("x", fx0 - off, fx1 + off, fy0 - off), ("x", fx0 - off, fx1 + off, fy1 + off),
                                ("y", fy0 - off, fy1 + off, fx0 - off), ("y", fy0 - off, fy1 + off, fx1 + off)]:
        n = int((a1 - a0) / 2.5)
        mid = (a0 + a1) / 2
        for k in range(n + 1):
            a = a0 + k * (a1 - a0) / n
            loc = (a, fixed, ground_z + height / 2) if ax == "x" else (fixed, a, ground_z + height / 2)
            b.rod(loc, height, "z", 0.03, M["steel"], 4)
        for lv in range(int(height / 2) + 1):
            z = ground_z + lv * 2.0
            b.rod((mid, fixed, z) if ax == "x" else (fixed, mid, z), a1 - a0, ax, 0.025, M["steel"], 4)
            b.rod((mid, fixed, z + 1.0) if ax == "x" else (fixed, mid, z + 1.0), a1 - a0, ax, 0.02, M["steel"], 4)
            if lv:
                size = (a1 - a0, 0.8, 0.05) if ax == "x" else (0.8, a1 - a0, 0.05)
                inner = 0.45 if fixed > (centre.y if ax == "x" else centre.x) else -0.45
                loc = (mid, fixed - inner, z) if ax == "x" else (fixed - inner, mid, z)
                b.box(loc, size, M["board"])


scaffold(k2, p2_top - ground_z + 2.0)
k2.done()
k3 = Builder("film envelope works", ("K3",))
scaffold(k3, top_max.z - ground_z + 1.0)
k3.done()


def crane(b, x, y, height, rot):
    b.xf = Matrix.Translation((x, y, 0)) @ Euler((0, 0, rot)).to_matrix().to_4x4()
    for k in range(int(height / 2)):
        z = ground_z + k * 2.0
        for d in (-0.8, 0.8):
            b.rod((0, d, z + 1), 1.6, "x", 0.05, M["crane"], 4)
            b.rod((d, 0, z), 1.6, "y", 0.05, M["crane"], 4)
    for dx in (-0.8, 0.8):
        for dy in (-0.8, 0.8):
            b.rod((dx, dy, ground_z + height / 2), height, "z", 0.08, M["crane"], 6)
    jib, counter = 42, 12
    jt = ground_z + height
    b.box(((jib - counter) / 2, 0, jt + 0.6), (jib + counter, 1.0, 1.2), M["crane"])
    b.box((-counter + 2, 0, jt - 0.2), (3.5, 2.2, 1.8), M["concrete"])
    b.box((1.4, 1.2, jt - 0.9), (1.6, 1.6, 1.8), M["cabin"])
    b.rod((0, 0, jt + 3.5), 6, "z", 0.12, M["crane"])
    b.rod((22, 0, jt - 7), 14, "z", 0.02, M["steel"])
    b.box((22, 0, jt - 14.4), (2.4, 0.8, 0.8), M["board"])
    b.xf = Matrix()


cr_x, cr_y = fx1 + 6, centre.y - 3
for stage, rot in (("K0", 2.6), ("K1", 2.9), ("K2", 3.3), ("K3", 3.8)):
    c = Builder("film crane " + stage, (stage,))
    crane(c, cr_x, cr_y, top_max.z + 10, rot)
    c.done()

yard = Builder("film yard", ("K0", "K1", "K2", "K3"))
# Gravel yard as a ring around the excavation, so the pit and rebar stay visible.
ox, oy = W / 2 + margin, D / 2 + margin
R = 11
for (cx, cy, sx, sy) in [(centre.x, centre.y - oy - R / 2, 2 * (ox + R), R), (centre.x, centre.y + oy + R / 2, 2 * (ox + R), R),
                         (centre.x - ox - R / 2, centre.y, R, 2 * oy), (centre.x + ox + R / 2, centre.y, R, 2 * oy)]:
    yard.box((cx, cy, ground_z - 0.02), (sx, sy, 0.06), M["gravel"])
fo = 11
for (cx, cy, sx, sy) in [(centre.x, fy0 - fo, W + 2 * fo, 0.05), (centre.x, fy1 + fo, W + 2 * fo, 0.05),
                         (fx0 - fo, centre.y, 0.05, D + 2 * fo), (fx1 + fo, centre.y, 0.05, D + 2 * fo)]:
    yard.box((cx, cy, ground_z + 1.0), (sx, sy, 2.0), M["net"])
for k in range(4):
    yard.box((fx0 - 6, fy0 - 5 + k * 3.1, ground_z + 1.3), (6, 2.6, 2.6), M["cabin"])
for k in range(5):
    for d in range(8):
        yard.rod((fx0 - 2, fy1 + 4 + k * 0.4 + d * 0.06, ground_z + 0.2 + d * 0.05), 9, "x", 0.02, M["rebar"], 4)
yard.done()
backfill = Builder("film backfill", ("K1", "K2", "K3"))
backfill.box((centre.x, centre.y, ground_z - 0.06), (2 * ox, 2 * oy, 0.06), M["earth"])
backfill.done()

# --- stage visibility --------------------------------------------------------
studio_stages = {
    "K0": [],
    "K1": ["PT-slab"],
    "K2": ["PT-slab", "PT-envelope", "P1-slab", "P1-envelope", "P2-slab"],
    "K3": [g for g in groups if g not in {"site", "vehicles"} and not g.endswith("openings")] + ["PT-openings", "P1-openings"],
    "K4": list(groups),
    "K5": list(groups),
}
concrete_stages = {"K1", "K2"}
original_mats = {o.name: [s.material for s in o.material_slots] for g in groups.values() for o in g}


def apply_stage(key):
    for g, objs in groups.items():
        show = g in studio_stages[key]
        for o in objs:
            o.hide_render = not show
            slots = o.material_slots
            if key in concrete_stages and show:
                for s in slots:
                    s.material = M["concrete"]
            else:
                for s, m in zip(slots, original_mats[o.name]):
                    s.material = m
    staged = {o.name for objs in stage_sets.values() for o in objs}
    for o in props.objects:
        o.hide_render = o.name in staged and o not in stage_sets.get(key, [])


# --- camera, light, render ----------------------------------------------------
cam_data = bpy.data.cameras.new("film camera")
cam = bpy.data.objects.new("film camera", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

def place(key):
    az, dist, h, lens = poses[key]
    a = math.radians(az)
    cam.location = camera_at(key)
    target = aim.copy()
    if key == "K5":
        target.z = ground_z + 7.5
    d = target - cam.location
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    cam_data.lens = lens
    cam_data.sensor_width = 36


sun_data = bpy.data.lights.new("film sun", "SUN")
sun_data.energy = 4.2
sun_data.angle = math.radians(1.2)
sun_data.color = (1.0, 0.93, 0.82)
sun = bpy.data.objects.new("film sun", sun_data)
sun.rotation_euler = (math.radians(58), 0, math.radians(70))  # light on the loggia facade
scene.collection.objects.link(sun)
world = bpy.data.worlds.new("film sky")
world.use_nodes = True
sky = world.node_tree.nodes.new("ShaderNodeTexSky")
try:
    sky.sky_type = "MULTIPLE_SCATTERING"
except TypeError:
    pass
sky.sun_elevation = math.radians(32)
sky.sun_rotation = math.radians(70 + 180)
bg = world.node_tree.nodes["Background"]
bg.inputs["Strength"].default_value = 0.22
world.node_tree.links.new(sky.outputs["Color"], bg.inputs["Color"])
scene.world = world

scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = args.width
scene.render.resolution_y = args.height
scene.render.resolution_percentage = args.scale
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = -1.4
ee = scene.eevee
for attr, val in (("taa_render_samples", 48), ("use_shadows", True), ("use_raytracing", True)):
    if hasattr(ee, attr):
        setattr(ee, attr, val)

record = json.loads((out / "keys.json").read_text()) if (out / "keys.json").exists() else {}
for key in poses:
    if args.only and key not in args.only.split(","):
        continue
    apply_stage(key)
    place(key)
    path = out / f"{key}.png"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    record[key] = {"pose": poses[key], "camera": list(cam.location), "groups": studio_stages[key]}
    print("RENDERED", path)
(out / "keys.json").write_text(json.dumps(record, indent=2))
