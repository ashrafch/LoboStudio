"""360° view of every room, rendered with Cycles from its standing point.

Run from assets/3d-building/processed, after `floors.py -- P1 --rich`,
neighbourhood.py and `node home/list-rooms.mjs` (standing points):
  blender -b floors/P1-rich.blend --python ../../../scripts/rainaldi/room-panos.py -- P1 [--only B-soggiorno] [--width 3584] [--samples 10]

Writes floors/panos/<LEVEL>-<unit>-<room>.png, equirectangular, with north in
the middle. The 3D frame projects it on the model (home/room-views.ts).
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
LEVEL = argv[0]
opt = lambda k, d: argv[argv.index(k) + 1] if k in argv else d
ONLY = [x for x in opt("--only", "").split(",") if x]
WIDTH, SAMPLES = int(opt("--width", "3584")), int(opt("--samples", "10"))
EYE = 1.5  # same as home/room-views.ts
CEILING = 2.652
BASE = {"PT": 0.0, "P1": 2.95, "P2": 6.05, "P3": 9.15, "P4": 12.25}[LEVEL]
rooms = [r for r in json.loads(Path("floors/rooms.json").read_text())[LEVEL]]
if LEVEL in ("P1", "P2"):  # C and D mirror B and A in the viewer
    rooms = [r for r in rooms if r["id"][0] in "AB"]
scene = bpy.context.scene
rng = random.Random(4)
eyes = [Vector((*r["stand"], BASE + EYE)) for r in rooms]


def shader(name, colour, power=0.0, rough=0.9):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Roughness"].default_value = rough
    if power:
        b.inputs["Emission Color"].default_value = (*colour, 1)
        b.inputs["Emission Strength"].default_value = power
    return m


def mesh(name, bm, material):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


# ----------------------------------------------------------- recessed spots
bpy.context.view_layer.update()
graph = bpy.context.evaluated_depsgraph_get()
z = BASE + CEILING


def free(x, y):
    """Clear floor below and no wall or tall unit close by."""
    o = Vector((x, y, z - 0.08))
    hit, at, *_ = scene.ray_cast(graph, o, (0, 0, -1), distance=5)
    if not hit or at.z > BASE + 1.0:
        return False
    return all(not scene.ray_cast(graph, o, (math.cos(a), math.sin(a), 0), distance=0.34)[0] for a in np.linspace(0, math.tau, 9)[:-1])


spots, rings = bmesh.new(), bmesh.new()
for i in range(8):
    for j in range(17):
        x, y = -4.75 + i * 1.36, -8.1 + j * 1.28
        if not free(x, y):
            continue
        at = Matrix.Translation((x, y, z - 0.006))
        bmesh.ops.create_circle(spots, cap_ends=True, segments=24, radius=0.03, matrix=at @ Matrix.Rotation(math.pi, 4, "X"))
        ring = [[rings.verts.new((x + math.cos(a) * r, y + math.sin(a) * r, h)) for a in np.linspace(0, math.tau, 33)[:-1]] for r, h in ((0.052, z), (0.048, z - 0.007), (0.034, z - 0.007), (0.031, z - 0.001))]
        for a, b in zip(ring, ring[1:]):
            for k in range(32):
                rings.faces.new((a[k], a[(k + 1) % 32], b[(k + 1) % 32], b[k]))
        light = bpy.data.lights.new("spot", "SPOT")
        light.energy, light.color = 9, (1, 0.86, 0.7)
        light.spot_size, light.spot_blend, light.shadow_soft_size = math.radians(95), 0.9, 0.03
        lamp = bpy.data.objects.new("spot", light)
        lamp.location = (x, y, z - 0.03)
        scene.collection.objects.link(lamp)
mesh("spots", spots, shader("spot glass", (1, 0.86, 0.68), 22))
mesh("rings", rings, shader("spot ring", (0.85, 0.84, 0.82), 0, 0.3))

lid = bmesh.new()
lid.faces.new([lid.verts.new(p) for p in ((-5.5, -9.8, z), (-5.5, 13, z), (5.8, 13, z), (5.8, -9.8, z))])
ceiling = mesh("ceiling", lid, shader("ceiling", (0.88, 0.87, 0.845), 0.055))

# Pendants, shades and bulbs get a real light too: fewer samples, less grain.
for name, energy, size in (("bulb", 9, 0.03),):
    o = scene.objects.get(f"{LEVEL}-{name}")
    if not o:
        continue
    seen = []
    for v in o.data.vertices:
        if all((v.co - s).length > 0.14 for s in seen):
            seen.append(v.co.copy())
            light = bpy.data.lights.new(name, "POINT")
            light.energy, light.color, light.shadow_soft_size = energy, (1, 0.76, 0.5), size
            lamp = bpy.data.objects.new(name, light)
            lamp.location = v.co + Vector((0, 0, 0.03))
            scene.collection.objects.link(lamp)
    o.visible_shadow = False

# ------------------------------------------------------------- neighbourhood
trees = []
if Path("floors/contesto.blend").exists():
    with bpy.data.libraries.load(str(Path("floors/contesto.blend").resolve())) as (source, target):
        target.objects = [n for n in source.objects if n == "Contesto"]
    scene.collection.objects.link(target.objects[0])
    trees = json.loads(target.objects[0]["trees"])
plot = bmesh.new()
plot.faces.new([plot.verts.new(p) for p in ((-22, -15, -0.02), (-7, -15, -0.02), (-7, 18.5, -0.02), (-22, 18.5, -0.02))])
mesh("own lawn", plot, shader("own lawn", (0.12, 0.17, 0.055)))
plot = bmesh.new()
plot.faces.new([plot.verts.new(p) for p in ((-7, -15, -0.02), (14, -15, -0.02), (14, 18.5, -0.02), (-7, 18.5, -0.02))])
mesh("own court", plot, shader("own court", (0.42, 0.39, 0.34)))

leaf = bpy.data.materials.new("crown leaf")
leaf.use_nodes = True
nt = leaf.node_tree
info = nt.nodes.new("ShaderNodeObjectInfo")
geo = nt.nodes.new("ShaderNodeNewGeometry")
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color = (0.055, 0.1, 0.025, 1)
ramp.color_ramp.elements[1].color = (0.2, 0.26, 0.07, 1)
nt.links.new(geo.outputs["Random Per Island"], ramp.inputs[0])
tr, df, mx = (nt.nodes.new(k) for k in ("ShaderNodeBsdfTranslucent", "ShaderNodeBsdfDiffuse", "ShaderNodeMixShader"))
for s in (tr, df):
    nt.links.new(ramp.outputs[0], s.inputs[0])
mx.inputs[0].default_value = 0.4
nt.links.new(df.outputs[0], mx.inputs[1])
nt.links.new(tr.outputs[0], mx.inputs[2])
nt.links.new(mx.outputs[0], next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])


def crown(seed):
    r = np.random.default_rng(seed)
    bm = bmesh.new()
    puffs = [(r.normal(0, 0.42, 3) * (1, 1, 0.8), r.uniform(0.35, 0.6)) for _ in range(16)]
    for _ in range(5200):
        c, size = puffs[r.integers(len(puffs))]
        d = r.normal(size=3)
        p = Vector(c + d / np.linalg.norm(d) * size * r.uniform(0.75, 1.02))
        turn = Matrix.Rotation(r.uniform(0, 6.28), 3, "Z") @ Matrix.Rotation(r.uniform(0, 3.14), 3, "X")
        k = r.uniform(0.035, 0.06)
        bm.faces.new([bm.verts.new(p + turn @ Vector(q)) for q in ((-k, 0, 0), (0, -k * 0.55, 0), (k, 0, 0), (0, k * 0.55, 0))])
    me = bpy.data.meshes.new("crown")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(leaf)
    return me


crowns = [crown(i) for i in range(3)]
for i, (x, y, h, spread, kind) in enumerate(trees):
    if math.hypot(x, y) > 75:
        continue
    o = bpy.data.objects.new("crown", crowns[i % 3])
    o.location = (x, y, -0.16 + h * 0.68)
    o.scale = (spread, spread, h * 0.34)
    o.rotation_euler.z = i * 1.7
    scene.collection.objects.link(o)

# -------------------------------------------------------------------- light
world = bpy.data.worlds.new("afternoon")
scene.world = world
world.use_nodes = True
nt = world.node_tree
bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
way = nt.nodes.new("ShaderNodeTexCoord")
split = nt.nodes.new("ShaderNodeSeparateXYZ")
wash = nt.nodes.new("ShaderNodeValToRGB")
e = wash.color_ramp.elements
e[0].position, e[0].color = 0.0, (1.0, 0.8, 0.58, 1)
e[1].position, e[1].color = 0.55, (0.3, 0.47, 0.78, 1)
mid = e.new(0.12)
mid.color = (0.82, 0.83, 0.84, 1)
nt.links.new(way.outputs["Generated"], split.inputs[0])
nt.links.new(split.outputs[2], wash.inputs[0])
nt.links.new(wash.outputs[0], bg.inputs[0])
bg.inputs[1].default_value = 1.9
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy, sun.data.angle, sun.data.color = 9.0, 0.012, (1, 0.8, 0.57)
sun.rotation_euler = Vector((0.8, 0.42, 0.5)).to_track_quat("Z", "Y").to_euler()
scene.collection.objects.link(sun)
# Sky portals at the glazing side guide the samples indoors; a faint warm fill
# under the ceiling stands for the bounces a real room would add.
fill = bpy.data.objects.new("fill", bpy.data.lights.new("fill", "AREA"))
fill.data.shape, fill.data.size, fill.data.size_y = "RECTANGLE", 10.4, 22
fill.data.energy, fill.data.color = 260, (1, 0.95, 0.89)
fill.location = (0.1, 1.6, z - 0.03)
fill.visible_camera = fill.visible_glossy = fill.visible_transmission = False
scene.collection.objects.link(fill)

cam = bpy.data.objects.new("eye", bpy.data.cameras.new("eye"))
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.type = "PANO"
cam.data.panorama_type = "EQUIRECTANGULAR"
cam.data.clip_start = 0.02
cam.rotation_euler = (math.pi / 2, 0, 0)

prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "HIP"
prefs.get_devices()
for d in prefs.devices:
    d.use = True  # the processor shares the work with the graphics chip
r = scene.render
r.engine = "CYCLES"
c = scene.cycles
c.device = "GPU"
c.samples = SAMPLES
c.use_adaptive_sampling = True
c.adaptive_threshold = 0.06
c.adaptive_min_samples = 4
c.use_denoising = True
c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces = 9, 3, 3, 9
c.denoising_prefilter = "ACCURATE"
c.sample_clamp_indirect = 4
c.caustics_reflective = c.caustics_refractive = False
r.use_persistent_data = True
r.resolution_x, r.resolution_y, r.resolution_percentage = WIDTH, WIDTH // 2, 100
r.image_settings.file_format = "PNG"
r.image_settings.color_mode = "RGB"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = float(opt("--exposure", "0.7"))
Path("floors/panos").mkdir(exist_ok=True)
for room in rooms:
    if ONLY and room["id"] not in ONLY:
        continue
    start = time.time()
    cam.location = (*room["stand"], BASE + EYE)
    r.filepath = str(Path("floors/panos").resolve() / f"{LEVEL}-{room['id']}.png")
    bpy.ops.render.render(write_still=True)
    print("PANO", LEVEL, room["id"], round(time.time() - start), "s", flush=True)
