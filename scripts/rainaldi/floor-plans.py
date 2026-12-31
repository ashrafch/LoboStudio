"""Beauty render of a furnished floor seen from above, for the Home preview.

Run from assets/3d-building/processed after `floors.py -- P1 --rich --every-unit`
(the ground floor has no furniture: floors/PT.blend):
  blender -b floors/P1-plan.blend --python ../../../scripts/rainaldi/floor-plans.py -- P1
Writes floors/plans/<LEVEL>.png with a transparent background. North points
right, as in the wide view of the Explorer. The section plane maps linearly to
the picture: components/rainaldi/facade-floors.tsx draws the units over it.
"""
import bpy, sys
from mathutils import Matrix, Vector
from pathlib import Path

LEVEL = sys.argv[sys.argv.index("--") + 1]
BASE = {"PT": 0.0, "P1": 2.95, "P2": 6.05, "P3": 9.15, "P4": 12.25}[LEVEL]
X0, X1, Y0, Y1 = -8.2, 9.0, -10.9, 14.0  # model metres inside the picture
CUT, HEIGHT = BASE + 1.38, 46.0
scene = bpy.context.scene
for o in scene.objects:
    if o.type == "MESH" and o.name != "Floor-" + LEVEL and not o.name.startswith(LEVEL + "-"):
        o.hide_render = True

cam = bpy.data.objects.new("LF-plan", bpy.data.cameras.new("LF-plan"))
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.sensor_fit = "HORIZONTAL"
cam.data.sensor_width = 36
cam.data.lens = 36 * HEIGHT / (Y1 - Y0)
cam.data.clip_start = HEIGHT
right, up, back = Vector((0, 1, 0)), Vector((-1, 0, 0)), Vector((0, 0, 1))
m = Matrix((right, up, back)).transposed().to_4x4()
m.translation = Vector(((X0 + X1) / 2, (Y0 + Y1) / 2, CUT + HEIGHT))
cam.matrix_world = m

# The clipped walls show their inside: paint it as the solid section.
for mat in bpy.data.materials:
    if not mat.name.startswith(("LF-", "LR-")) or not mat.use_nodes or mat.name.endswith("-glass"):
        continue
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    if mat.name == "LF-cap":  # lid of the sectioned wardrobes: no light reaches it
        flat = nodes.new("ShaderNodeEmission")
        flat.inputs[0].default_value = (0.33, 0.29, 0.23, 1)
        links.new(flat.outputs[0], next(n for n in nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
        continue
    out = next((n for n in nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output), None)
    if not out or not out.inputs[0].links:
        continue
    shader = out.inputs[0].links[0].from_socket
    ink = nodes.new("ShaderNodeEmission")
    solid = any(k in mat.name for k in ("wall", "facade"))
    ink.inputs[0].default_value = (0.022, 0.023, 0.02, 1) if solid else (0.2, 0.18, 0.15, 1)
    pick = nodes.new("ShaderNodeMixShader")
    geo = nodes.new("ShaderNodeNewGeometry")
    path = nodes.new("ShaderNodeLightPath")
    both = nodes.new("ShaderNodeMath")
    both.operation = "MULTIPLY"
    links.new(geo.outputs["Backfacing"], both.inputs[0])
    links.new(path.outputs["Is Camera Ray"], both.inputs[1])
    links.new(both.outputs[0], pick.inputs[0])
    links.new(shader, pick.inputs[1])
    links.new(ink.outputs[0], pick.inputs[2])
    links.new(pick.outputs[0], out.inputs[0])

if "LF-sun" not in scene.objects:  # detailed scenes come without lights
    world = bpy.data.worlds.new("LF-plan")
    scene.world = world
    world.use_nodes = True
    sky = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    sky.inputs[0].default_value, sky.inputs[1].default_value = (0.86, 0.93, 1.0, 1), 0.8
    sun = bpy.data.objects.new("LF-sun", bpy.data.lights.new("LF-sun", "SUN"))
    sun.data.energy, sun.data.angle, sun.data.color = 3.1, 0.035, (1, 0.87, 0.71)
    sun.rotation_euler = Vector((0.62, 0.42, 0.95)).to_track_quat("Z", "Y").to_euler()
    scene.collection.objects.link(sun)

prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "HIP"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "HIP"
r = scene.render
r.engine = "CYCLES"
scene.cycles.device = "GPU"
scene.cycles.samples = 48
scene.cycles.use_denoising = True
r.film_transparent = True
r.resolution_x = 2400
r.resolution_y = round(2400 * (X1 - X0) / (Y1 - Y0))
r.resolution_percentage = 100
r.image_settings.file_format = "PNG"
r.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0.55
out = Path(bpy.data.filepath).parent / "plans"
out.mkdir(exist_ok=True)
r.filepath = str(out / f"{LEVEL}.png")
bpy.ops.render.render(write_still=True)
print("PLAN done", LEVEL)
