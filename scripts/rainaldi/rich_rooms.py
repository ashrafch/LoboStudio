"""High-detail finishes and furniture for the 360° room views.

Loaded by floors.py with --rich, inside its namespace: every piece keeps the
position and size it has in the web model, and only gains material, softness
and small objects. Furniture and styling are illustrative.
"""
# ruff: noqa: F821  (names come from floors.py)
import json

from mathutils import noise as mnoise
from mathutils.bvhtree import BVHTree

WOODS = {"oak": ("a5835d", "cbab84"), "walnut": ("4a3021", "7a5236"), "cedar": ("7f6246", "a58462")}
dice = random.Random(23)


class Nodes:
    """Just enough sugar to keep the shader graphs readable."""

    def __init__(self, m):
        m.use_nodes = True
        self.t = m.node_tree
        self.b = next(x for x in self.t.nodes if x.type == "BSDF_PRINCIPLED")
        self.out = next(x for x in self.t.nodes if x.type == "OUTPUT_MATERIAL")
        self.at = self.new("ShaderNodeTexCoord").outputs["Object"]

    def new(self, kind, **props):
        n = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def put(self, socket, value):
        if hasattr(value, "is_output"):
            self.t.links.new(value, socket)
        else:
            socket.default_value = value

    def set(self, **values):
        for k, v in values.items():
            self.put(self.b.inputs[k.replace("_", " ")], v)

    def scaled(self, scale, rotate=(0, 0, 0), vector=None):
        n = self.new("ShaderNodeMapping")
        self.put(n.inputs["Vector"], vector or self.at)
        n.inputs["Scale"].default_value = scale
        n.inputs["Rotation"].default_value = rotate
        return n.outputs[0]

    def noise(self, vector, scale=1.0, detail=4.0, rough=0.55, distort=0.0, w=None):
        n = self.new("ShaderNodeTexNoise", noise_dimensions="4D" if w is not None else "3D")
        self.put(n.inputs["Vector"], vector)
        if w is not None:
            self.put(n.inputs["W"], w)
        for k, v in (("Scale", scale), ("Detail", detail), ("Roughness", rough), ("Distortion", distort)):
            n.inputs[k].default_value = v
        return n.outputs[0]

    def ramp(self, value, *stops):
        n = self.new("ShaderNodeValToRGB")
        self.put(n.inputs[0], value)
        e = n.color_ramp.elements
        while len(e) < len(stops):
            e.new(0.5)
        for i, (p, c) in enumerate(stops):
            e[i].position = p
            e[i].color = (*srgb(c), 1) if isinstance(c, str) else (c, c, c, 1)
        return n.outputs[0]

    def math(self, op, a, b=0.0):
        n = self.new("ShaderNodeMath", operation=op)
        self.put(n.inputs[0], a)
        self.put(n.inputs[1], b)
        return n.outputs[0]

    def mix(self, f, a, b, blend="MIX"):
        n = self.new("ShaderNodeMix", data_type="RGBA", blend_type=blend)
        self.put(n.inputs[0], f)
        rgb = [s for s in n.inputs if s.type == "RGBA"]
        for s, v in zip(rgb, (a, b)):
            self.put(s, (*srgb(v), 1) if isinstance(v, str) else v)
        return next(s for s in n.outputs if s.type == "RGBA")

    def bump(self, height, strength, distance=0.002):
        n = self.new("ShaderNodeBump")
        self.put(n.inputs["Height"], height)
        n.inputs["Strength"].default_value = strength
        n.inputs["Distance"].default_value = distance
        self.t.links.new(n.outputs[0], self.b.inputs["Normal"])

    def bricks(self, vector, width, height, joint, offset=0.5):
        n = self.new("ShaderNodeTexBrick", offset=offset)
        self.put(n.inputs["Vector"], vector)
        for k, v in (("Scale", 1.0), ("Mortar Size", joint), ("Mortar Smooth", 0.1), ("Bias", 0.0), ("Brick Width", width), ("Row Height", height)):
            n.inputs[k].default_value = v
        n.inputs["Color1"].default_value = (0, 0, 0, 1)
        n.inputs["Color2"].default_value = (1, 1, 1, 1)
        n.inputs["Mortar"].default_value = (0.5, 0.5, 0.5, 1)
        return n.outputs["Color"], n.outputs["Fac"]


def wood(g, dark, light, along, planks=False):
    """Grain runs along one world axis; floors add boards and open joints."""
    turn = {"x": (0, 0, 0), "y": (0, 0, -math.pi / 2), "z": (0, math.pi / 2, 0)}[along]
    v = g.scaled((1, 1, 1), turn)
    run = lambda scale: g.scaled(scale, vector=v)  # stretch along the turned axis
    tone, joint = g.bricks(v, 1.9, 0.165, 0.0012, 0.37) if planks else (g.noise(run((0.6, 4, 4)), 1.0, 1), None)
    grain = g.noise(run((1.1, 26, 26)), 1.0, 7, 0.62, 0.9, g.math("MULTIPLY", tone, 40.0))
    rings = g.noise(run((0.5, 7, 7)), 1.0, 3, 0.5, 1.8, g.math("MULTIPLY", tone, 17.0))
    pores = g.noise(run((7, 420, 420)), 1.0, 2)
    c = g.ramp(g.math("ADD", g.math("MULTIPLY", grain, 0.62), g.math("MULTIPLY", rings, 0.38)), (0.33, dark), (0.66, light))
    c = g.mix(0.24, c, g.ramp(tone, (0.0, 0.42), (1.0, 0.78)), "SOFT_LIGHT")
    c = g.mix(0.35, c, g.ramp(pores, (0.32, 0.55), (0.5, 1.0)), "MULTIPLY")
    if joint is not None:
        c = g.mix(joint, c, "4b3524")
    g.set(Base_Color=c, Roughness=g.ramp(grain, (0.3, 0.4), (0.7, 0.27 if planks else 0.36)))
    height = g.math("SUBTRACT", pores, g.math("MULTIPLY", joint, 6.0)) if joint is not None else pores
    g.bump(height, 0.16, 0.0012)


def cloth(g, a, b, scale=520, fuzz=0.35):
    slow = g.noise(g.at, 3.0, 3)
    weave = g.noise(g.scaled((1, 1, 0.45)), scale, 2)
    c = g.mix(g.ramp(slow, (0.35, 0.0), (0.7, 1.0)), a, b)
    c = g.mix(0.4, c, g.ramp(weave, (0.3, 0.55), (0.65, 1.0)), "MULTIPLY")
    g.set(Base_Color=c, Roughness=0.95, Sheen_Weight=fuzz, Sheen_Roughness=0.5)
    g.bump(weave, 0.5, 0.0018)


def lamp_glow(g, colour, power):
    g.set(Base_Color=(1, 0.9, 0.75, 1), Emission_Color=(*srgb(colour), 1), Emission_Strength=power)


def material(name):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new("LR-" + name)
    g = Nodes(m)
    base, _, axis = name.partition("-")
    if name == "oak-floor":
        wood(g, "927253", "c8ab88", "y", True)
    elif base in WOODS and axis in ("x", "y", "z"):
        wood(g, *WOODS[base], axis)
    elif name in WOODS:
        wood(g, *WOODS[name], "y")
    elif name in ("wall-white", "wall-paint"):
        # Skirting board drawn in the shader, so it follows every wall.
        z = g.new("ShaderNodeSeparateXYZ")
        g.put(z.inputs[0], g.at)
        foot = g.math("LESS_THAN", g.math("SUBTRACT", z.outputs[2], BASE), 0.085)
        coat = g.noise(g.at, 90, 5, 0.6)
        g.set(Base_Color=g.mix(foot, g.mix(g.noise(g.at, 1.6, 3), "eee8dd", "f5f1e9"), "f7f5f0"), Roughness=g.mix(foot, (0.88,) * 3 + (1,), (0.35,) * 3 + (1,)))
        g.bump(g.math("ADD", g.math("MULTIPLY", coat, 0.25), g.math("MULTIPLY", foot, 8.0)), 0.22, 0.0016)
    elif name == "tile":
        tone, joint = g.bricks(g.scaled((1, 1, 1)), 0.6, 0.6, 0.0016, 0.0)
        stone = g.noise(g.at, 2.6, 7, 0.65, 0.8)
        c = g.mix(0.3, g.ramp(stone, (0.3, "b7afa2"), (0.7, "d8d1c5")), g.ramp(tone, (0, 0.44), (1, 0.6)), "SOFT_LIGHT")
        g.set(Base_Color=g.mix(joint, c, "9a9286"), Roughness=0.24)
        g.bump(g.math("MULTIPLY", joint, -1.0), 0.4, 0.001)
    elif name == "zellige":
        p = g.new("ShaderNodeSeparateXYZ")
        g.put(p.inputs[0], g.at)
        flat = g.new("ShaderNodeCombineXYZ")
        g.put(flat.inputs[0], g.math("ADD", p.outputs[0], p.outputs[1]))
        g.put(flat.inputs[1], p.outputs[2])
        tone, joint = g.bricks(flat.outputs[0], 0.075, 0.225, 0.0014, 0.0)
        c = g.ramp(tone, (0.0, "8f9c86"), (0.5, "a9b39d"), (1.0, "bcc3ae"))
        g.set(Base_Color=g.mix(joint, c, "e6e1d6"), Roughness=0.12)
        g.bump(g.math("ADD", g.math("MULTIPLY", tone, 0.6), g.math("SUBTRACT", g.math("MULTIPLY", g.noise(g.at, 28, 2), 1.4), joint)), 0.28, 0.0022)
    elif name == "marble":
        vein = g.noise(g.at, 1.3, 9, 0.62, 2.4)
        line = g.math("ABSOLUTE", g.math("SUBTRACT", vein, 0.5))
        g.set(Base_Color=g.mix(g.ramp(line, (0.0, 1.0), (0.035, 0.0)), "e8e3da", "b5a893"), Roughness=0.16)
    elif name in ("linen", "sage", "clay", "rug-dark", "cream", "ochre", "ink"):
        a, b = {"linen": ("d9cfbd", "e9e1d2"), "sage": ("6f7a63", "87927a"), "clay": ("96512f", "b26a45"), "rug-dark": ("6d7468", "838a7c"), "cream": ("e6dece", "f1ebdf"), "ochre": ("b1813f", "c79a58"), "ink": ("3c4146", "50565b")}[name]
        cloth(g, a, b)
    elif name == "rug":
        cloth(g, "cdbfa8", "e2d7c3", 160, 0.5)
    elif name == "leather":
        grain = g.noise(g.at, 240, 3)
        g.set(Base_Color=g.ramp(g.noise(g.at, 4, 4), (0.3, "7a4630"), (0.7, "a16a49")), Roughness=0.42, Specular_IOR_Level=0.5)
        g.bump(grain, 0.3, 0.001)
    elif name == "sheet":
        g.set(Base_Color=(*srgb("f3efe7"), 1), Roughness=0.9, Sheen_Weight=0.3)
        g.bump(g.noise(g.at, 700, 1), 0.15, 0.0008)
    elif name == "voile":
        # Light passes through the curtain and is softened by it.
        t, d, mix = g.new("ShaderNodeBsdfTranslucent"), g.new("ShaderNodeBsdfDiffuse"), g.new("ShaderNodeMixShader")
        for s in (t, d):
            s.inputs[0].default_value = (*srgb("efe7d8"), 1)
        mix.inputs[0].default_value = 0.45
        g.t.links.new(d.outputs[0], mix.inputs[1])
        g.t.links.new(t.outputs[0], mix.inputs[2])
        g.t.links.new(mix.outputs[0], g.out.inputs[0])
    elif name == "leaf":
        t, mix = g.new("ShaderNodeBsdfTranslucent"), g.new("ShaderNodeMixShader")
        c = g.ramp(g.noise(g.at, 6, 2), (0.3, "2f4a26"), (0.7, "5d7a3a"))
        g.set(Base_Color=c, Roughness=0.35)
        g.put(t.inputs[0], c)
        mix.inputs[0].default_value = 0.25
        g.t.links.new(g.b.outputs[0], mix.inputs[1])
        g.t.links.new(t.outputs[0], mix.inputs[2])
        g.t.links.new(mix.outputs[0], g.out.inputs[0])
    elif name == "mirror":
        g.set(Base_Color=(0.93, 0.95, 0.95, 1), Metallic=1.0, Roughness=0.0)
    elif name in ("brass", "steel"):
        g.set(Base_Color=(*srgb("b98f52" if name == "brass" else "c3c5c4"), 1), Metallic=1.0, Roughness=0.24)
    elif name == "glass":
        # Thin pane: reflects at grazing angles and lets the sun through.
        t, r, mix = g.new("ShaderNodeBsdfTransparent"), g.new("ShaderNodeBsdfGlossy"), g.new("ShaderNodeMixShader")
        t.inputs[0].default_value = (0.95, 0.97, 0.965, 1)
        r.inputs["Roughness"].default_value = 0.0
        # Only the face towards the viewer mirrors: a Fresnel node would turn the
        # back of the pane into a black mirror when it is seen edge-on.
        slant = g.math("POWER", g.new("ShaderNodeLayerWeight").outputs["Facing"], 5.0)
        front = g.math("SUBTRACT", 1.0, g.new("ShaderNodeNewGeometry").outputs["Backfacing"])
        g.put(mix.inputs[0], g.math("MULTIPLY", front, g.math("ADD", 0.04, g.math("MULTIPLY", slant, 0.45))))
        g.t.links.new(t.outputs[0], mix.inputs[1])
        g.t.links.new(r.outputs[0], mix.inputs[2])
        g.t.links.new(mix.outputs[0], g.out.inputs[0])
    elif name == "crystal":
        g.set(Base_Color=(0.93, 0.97, 0.95, 1), Transmission_Weight=1.0, Roughness=0.0, IOR=1.45)
    elif name == "lacquer":
        g.set(Base_Color=(*srgb("7d8870"), 1), Roughness=0.38, Coat_Weight=0.15, Coat_Roughness=0.25)
    elif name in ("white-gloss", "ceramic"):
        g.set(Base_Color=(*srgb("f5f3ee"), 1), Roughness=0.12, Coat_Weight=0.4)
    elif name in ("stoneware", "terracotta", "olive"):
        c = {"stoneware": ("cbbfa9", "e0d6c3"), "terracotta": ("9c5535", "bb7350"), "olive": ("56593f", "74765a")}[name]
        g.set(Base_Color=g.ramp(g.noise(g.at, 38, 5), (0.3, c[0]), (0.7, c[1])), Roughness=0.55)
        g.bump(g.noise(g.at, 160, 3), 0.15, 0.001)
    elif name == "bulb":
        lamp_glow(g, "ffd9a3", 14.0)
    elif name == "shade":
        lamp_glow(g, "ffdcae", 1.7)
    elif name == "strip":
        lamp_glow(g, "ffe2bd", 5.0)
    elif name == "screen":
        g.set(Base_Color=(0.006, 0.006, 0.007, 1), Roughness=0.08)
    elif name in ("fig", "lemon", "herb"):
        g.set(Base_Color=(*srgb({"fig": "4a2f3c", "lemon": "dcae3a", "herb": "4f6b34"}[name]), 1), Roughness=0.45)
    else:
        g.set(Base_Color=(*srgb(PALETTE.get(name, "cfc8bb")), 1), Roughness=0.35 if "metal" in name or name == "graphite" else 0.75)
    MATS[name] = m
    return m


# ----------------------------------------------------------------- geometry
def raw_add(self, t, mat, smooth=True):
    t.transform(self.m)
    if self.flip:
        bmesh.ops.reverse_faces(t, faces=t.faces[:])
    bm = bucket(mat)
    remap = {v: bm.verts.new(v.co) for v in t.verts}
    for f in t.faces:
        bm.faces.new([remap[v] for v in f.verts]).smooth = smooth
    t.free()


Place.add = raw_add


def box(self, x, y, z, w, d, h, mat, r=0.0, tilt=0):
    if mat in WOODS:
        axis = max(((w, Vector((1, 0, 0))), (d, Vector((0, 1, 0))), (h, Vector((0, 0, 1)))), key=lambda i: i[0])[1]
        way = self.m.to_3x3() @ axis
        mat += "-" + "xyz"[max(range(3), key=lambda i: abs(way[i]))]
    t = bmesh.new()
    bmesh.ops.create_cube(t, size=1)
    t.transform(Matrix.Translation((x, y, z + h / 2)) @ Matrix.Rotation(math.radians(tilt), 4, "X") @ Matrix.Diagonal((w, d, h, 1)))
    small = min(w, d, h)
    r = r or min(0.003, small * 0.2)
    bmesh.ops.bevel(t, geom=t.edges[:], offset=min(r, small * 0.45), segments=4 if r > 0.01 else 2, profile=0.5, affect="EDGES")
    self.add(t, mat)


Place.box = box


def ripple(v, size, amount, seed):
    return mnoise.noise(Vector((v[0] / size + seed, v[1] / size - seed, v[2] / size))) * amount


def pillow(p, x, y, z, w, d, h, mat, soft=2.6, tilt=0, turn=0, crease=0.012, n=16):
    """Stuffed volume with rounded edges; low `soft` gives a scatter cushion."""
    t = bmesh.new()
    seed = dice.uniform(0, 99)
    grid = {}
    for side in (1, -1):
        for i in range(n + 1):
            for j in range(n + 1):
                a, b = i / n * 2 - 1, j / n * 2 - 1
                rim = i in (0, n) or j in (0, n)
                if rim and side < 0:
                    grid[side, i, j] = grid[1, i, j]
                    continue
                k = max(0.0, (1 - abs(a) ** (soft * 2)) * (1 - abs(b) ** (soft * 2))) ** 0.42
                pinch = 1 - (0.07 * (a * a * b * b) if soft > 3 else 0.0) + (0.0 if soft > 3 else 0.05 * (a * a * b * b) - 0.05 * (1 - max(a * a, b * b)) * 0)
                v = Vector((a * w / 2 * pinch, b * d / 2 * pinch, side * h / 2 * k))
                v.z += ripple(v, 0.16, crease, seed) * k * side + ripple(v, 0.05, crease * 0.3, seed) * k
                grid[side, i, j] = t.verts.new(v)
    for side in (1, -1):
        for i in range(n):
            for j in range(n):
                q = [grid[side, i, j], grid[side, i + 1, j], grid[side, i + 1, j + 1], grid[side, i, j + 1]]
                t.faces.new(q if side > 0 else q[::-1])
    t.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ Matrix.Rotation(math.radians(tilt), 4, "X"))
    p.add(t, mat)


def cover(p, path, y0, y1, mat, fold=0.012, size=0.22, n=34, waves=0.0, seed=None):
    """Sheet laid over a profile in the local x-z plane, from y0 to y1.

    Two sheets with the same path, folds and seed follow each other exactly."""
    t = bmesh.new()
    seed = dice.uniform(0, 99) if seed is None else seed
    lengths = [0.0]
    for a, b in zip(path, path[1:]):
        lengths.append(lengths[-1] + math.dist(a, b))
    m = max(10, round(lengths[-1] / 0.05))
    rows = []
    for i in range(m + 1):
        s = lengths[-1] * i / m
        k = max(0, min(len(path) - 2, next((q for q in range(len(path) - 1) if lengths[q + 1] >= s), len(path) - 2)))
        u = (s - lengths[k]) / max(1e-6, lengths[k + 1] - lengths[k])
        a, b = path[k], path[k + 1]
        nx, nz = -(b[1] - a[1]), b[0] - a[0]
        ln = math.hypot(nx, nz) or 1
        row = []
        for j in range(n + 1):
            y = y0 + (y1 - y0) * j / n
            off = ripple((s, y, 0), size, fold, seed) + ripple((s, y, 5), size / 3, fold * 0.35, seed) + math.sin(y / 0.075 + 1.4 * math.sin(s * 5)) * waves + fold * 0.6
            row.append(t.verts.new((a[0] + (b[0] - a[0]) * u + nx / ln * off, y + ripple((s, y, 9), 0.3, 0.012, seed), a[1] + (b[1] - a[1]) * u + nz / ln * off)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for j in range(n):
            t.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
    p.add(t, mat)


def lathe(p, x, y, z, profile, mat, n=32):
    t = bmesh.new()
    rings = [[t.verts.new((x + math.cos(a) * r, y + math.sin(a) * r, z + h)) for a in np.linspace(0, 2 * math.pi, n + 1)[:-1]] if r > 1e-5 else [t.verts.new((x, y, z + h))] for r, h in profile]
    for a, b in zip(rings, rings[1:]):
        if len(a) == len(b) == 1:
            continue
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1:
                t.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1:
                t.faces.new((a[i], a[j], b[0]))
            else:
                t.faces.new((a[i], a[j], b[j], b[i]))
    p.add(t, mat)


def tube(p, pts, r, mat, n=10):
    t = bmesh.new()
    pts = [Vector(q) for q in pts]
    rings = []
    for i, c in enumerate(pts):
        way = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        a = way.orthogonal().normalized() if i == 0 else (a - way * a.dot(way)).normalized()
        b = way.cross(a)
        rings.append([t.verts.new(c + (a * math.cos(q) + b * math.sin(q)) * r) for q in np.linspace(0, 2 * math.pi, n + 1)[:-1]])
    for u, v in zip(rings, rings[1:]):
        for i in range(n):
            t.faces.new((u[i], u[(i + 1) % n], v[(i + 1) % n], v[i]))
    t.faces.new(rings[0][::-1])
    t.faces.new(rings[-1])
    p.add(t, mat)


def arc(x, y, z, reach, rise, n=10):
    """Goose-neck: up, over and slightly down along +y."""
    return [(x, y, z), (x, y, z + rise - reach / 2)] + [(x, y + reach / 2 - math.cos(a) * reach / 2, z + rise - reach / 2 + math.sin(a) * reach / 2) for a in np.linspace(0.2, math.pi, n)] + [(x, y + reach, z + rise - reach / 2 - 0.03)]


def leaf_blade(t, root, way, length, width, droop):
    side = way.cross(Vector((0, 0, 1))).normalized()
    n = 6
    rows = []
    for i in range(n + 1):
        u = i / n
        c = root + way * length * u + Vector((0, 0, -droop * length * u * u))
        w = width * math.sin(math.pi * min(1, 0.08 + u * 0.92)) ** 0.75 / 2
        lift = Vector((0, 0, w * 0.35))
        rows.append((t.verts.new(c - side * w + lift), t.verts.new(c), t.verts.new(c + side * w + lift)))
    for a, b in zip(rows, rows[1:]):
        for k in range(2):
            t.faces.new((a[k], a[k + 1], b[k + 1], b[k]))


def foliage(p, x, y, z, h, count, length, width, spread=0.16, stems=3):
    t = bmesh.new()
    for s in range(stems):
        a0 = dice.uniform(0, 6.28)
        tip = Vector((x + math.cos(a0) * spread, y + math.sin(a0) * spread, z + h * dice.uniform(0.75, 1)))
        root = Vector((x, y, z))
        if h > 0.4:
            tube(p, [root, root.lerp(tip, 0.5) + Vector((0, 0, h * 0.06)), tip], 0.008, "walnut-z", 6)
        for i in range(count // stems):
            u = (i + 1) / (count // stems)
            at_ = root.lerp(tip, 0.25 + 0.75 * u)
            a = i * 2.4 + dice.uniform(-0.3, 0.3)
            way = Vector((math.cos(a), math.sin(a), dice.uniform(0.25, 0.9))).normalized()
            k = dice.uniform(0.7, 1.1) * (1 - 0.3 * u)
            leaf_blade(t, at_, way, length * k, width * k, dice.uniform(0.3, 0.7))
    p.add(t, "leaf" if length > 0.09 else "herb")


# ------------------------------------------------------------------ objects
def books(p, x, y, z, n=5, stand=True):
    tones = ("cream", "ink", "clay", "olive", "stoneware", "ochre", "white-gloss")
    if stand:
        for _ in range(n):
            w, h, d = dice.uniform(0.018, 0.045), dice.uniform(0.19, 0.27), dice.uniform(0.14, 0.18)
            p.box(x + w / 2, y, z, w, d, h, dice.choice(tones), 0.002)
            x += w + 0.002
    else:
        for i in range(n):
            w, h = dice.uniform(0.2, 0.28) - i * 0.012, dice.uniform(0.018, 0.035)
            p.box(x + dice.uniform(-0.01, 0.01), y, z, w, w * 0.72, h, dice.choice(tones), 0.002)
            z += h
    return z


def vase(p, x, y, z, h=0.26, mat="stoneware", twigs=True):
    lathe(p, x, y, z, [(0, 0), (h * 0.22, 0), (h * 0.36, h * 0.3), (h * 0.34, h * 0.55), (h * 0.14, h * 0.85), (h * 0.17, h), (h * 0.14, h * 0.99), (h * 0.11, h * 0.85)], mat)
    if twigs:
        for i in range(7):
            a = i * 0.9 + dice.uniform(-0.2, 0.2)
            r, up = dice.uniform(0.08, 0.2), dice.uniform(0.35, 0.6)
            top = Vector((x + math.cos(a) * r, y + math.sin(a) * r, z + h + up))
            tube(p, [(x, y, z + h * 0.8), (x + math.cos(a) * r * 0.35, y + math.sin(a) * r * 0.35, z + h + up * 0.5), top], 0.002, "walnut-z", 5)
            for k in range(7):
                q = Vector((x, y, z + h)).lerp(top, 0.45 + k * 0.09)
                lathe(p, q.x + dice.uniform(-0.02, 0.02), q.y + dice.uniform(-0.02, 0.02), q.z, [(0, 0), (0.012, 0.012), (0, 0.026)], "cream", 6)


def bowl(p, x, y, z, r=0.16, mat="stoneware", fruit=True):
    lathe(p, x, y, z, [(0, 0), (r * 0.45, 0), (r * 0.85, r * 0.35), (r, r * 0.62), (r * 0.95, r * 0.62), (r * 0.78, r * 0.36), (0, r * 0.12)], mat)
    if fruit:
        for i in range(8):
            a, d = i * 2.4, r * (0.55 if i < 6 else 0.15)
            q = 0.034
            lathe(p, x + math.cos(a) * d, y + math.sin(a) * d, z + r * (0.32 if i < 6 else 0.62), [(0, 0), (q * 0.8, q * 0.4), (q, q), (q * 0.7, q * 1.7), (0, q * 2.05)], "lemon" if i % 3 else "fig", 14)


def tumbler(p, x, y, z):
    lathe(p, x, y, z, [(0, 0), (0.032, 0), (0.038, 0.1), (0.0355, 0.1), (0.0295, 0.008), (0, 0.008)], "crystal", 28)


def glow(p, x, y, z, r=0.028):
    lathe(p, x, y, z, [(0, 0), (r * 0.8, r * 0.4), (r, r), (r * 0.8, r * 1.6), (0, r * 2)], "bulb", 16)


# ---------------------------------------------------------------- furniture
def rug(x, y, w, d, turn=0, mat="rug"):
    p = at(x, y, turn)
    cover(p, [(-w / 2, 0.004), (-w / 2 + 0.006, 0.016), (w / 2 - 0.006, 0.016), (w / 2, 0.004)], -d / 2, d / 2, mat, 0.0035, 0.4)
    p.box(0, 0, 0, w - 0.02, d - 0.02, 0.014, mat, 0.004)
    if mat != "rug":
        for s in (-1, 1):
            p.box(0, s * (d / 2 - 0.12), 0.012, w - 0.12, 0.03, 0.009, "cream", 0.003)


def sofa(x, y, turn=0, w=2.0, mat="linen"):
    p = at(x, y, turn)
    p.box(0, 0, 0.12, w, 0.9, 0.2, mat, 0.03)
    p.box(0, -0.36, 0.3, w, 0.19, 0.44, mat, 0.075)
    for s in (-1, 1):
        p.box(s * (w / 2 - 0.1), 0.0, 0.2, 0.2, 0.9, 0.4, mat, 0.08)
        for sy in (-1, 1):
            tube(p, [(s * (w / 2 - 0.12), sy * 0.36, 0.13), (s * (w / 2 - 0.1), sy * 0.38, 0)], 0.016, "walnut-z")
    n = 2 if w < 2.3 else 3
    c = (w - 0.42) / n
    for i in range(n):
        cx = -w / 2 + 0.21 + c * (i + 0.5)
        pillow(p, cx, 0.1, 0.4, c - 0.008, 0.72, 0.17, mat, 6, n=22)
        pillow(p, cx, -0.2, 0.63, c - 0.03, 0.42, 0.2, mat, 4, 76, n=22)
    other = "clay" if mat == "sage" else "sage"
    pillow(p, -w / 2 + 0.43, -0.02, 0.66, 0.46, 0.46, 0.17, other, 1.7, 66, 14)
    pillow(p, -w / 2 + 0.72, 0.08, 0.61, 0.38, 0.36, 0.14, "cream", 1.7, 60, -8)
    pillow(p, w / 2 - 0.45, -0.02, 0.66, 0.44, 0.44, 0.16, "cream" if mat == "sage" else "clay", 1.7, 66, -16)
    # Throw over the far arm.
    a = w / 2
    cover(p, [(a + 0.03, 0.24), (a + 0.03, 0.57), (a - 0.02, 0.632), (a - 0.17, 0.632), (a - 0.225, 0.58), (a - 0.25, 0.53), (a - 0.52, 0.525)], -0.18, 0.3, "ochre" if mat == "sage" else "ink", 0.016, 0.12, 40, 0.004)


def armchair(x, y, turn=0, mat="clay"):
    p = at(x, y, turn)
    p.box(0, 0.03, 0.2, 0.62, 0.64, 0.13, "leather", 0.05)
    pillow(p, 0, 0.06, 0.4, 0.56, 0.6, 0.16, "leather", 5, n=20)
    p.box(0, -0.28, 0.3, 0.7, 0.14, 0.48, "leather", 0.065, 8)
    pillow(p, 0, -0.17, 0.6, 0.54, 0.4, 0.15, "leather", 4, 78, n=20)
    for s in (-1, 1):
        p.box(s * 0.33, 0, 0.25, 0.1, 0.62, 0.33, "leather", 0.045)
        for sy in (0.26, -0.24):
            tube(p, [(s * 0.25, sy, 0.21), (s * 0.29, sy * 1.12, 0)], 0.015, "walnut-z")
    pillow(p, 0.04, -0.04, 0.6, 0.4, 0.36, 0.13, "cream", 1.7, 66, 10)


def coffee(x, y, turn=0, r=0.42):
    p = at(x, y, turn)
    lathe(p, 0, 0, 0, [(0, 0), (0.2, 0), (0.19, 0.02), (0.1, 0.16), (0.13, 0.3), (r - 0.02, 0.315), (r, 0.33), (r, 0.345), (r - 0.012, 0.355), (0, 0.355)], "walnut-y", 56)
    books(p, 0.12, 0.08, 0.356, 3, False)
    vase(p, -0.17, -0.1, 0.356, 0.17, "olive")
    lathe(p, -0.02, -0.24, 0.356, [(0, 0), (0.055, 0), (0.06, 0.012), (0, 0.008)], "brass", 24)


def media(x, y, turn=0, w=1.7):
    p = at(x, y, turn)
    p.box(0, 0, 0.12, w, 0.38, 0.34, "oak", 0.006)
    n = 3
    for i in range(n):
        p.box(-w / 2 + w / n * (i + 0.5), 0.193, 0.135, w / n - 0.008, 0.012, 0.31, "oak", 0.003)
        p.box(-w / 2 + w / n * (i + 0.5), 0.202, 0.425, 0.12, 0.012, 0.008, "brass", 0.002)
    for s in (-1, 1):
        for sy in (-0.13, 0.13):
            tube(p, [(s * (w / 2 - 0.12), sy, 0.12), (s * (w / 2 - 0.1), sy, 0)], 0.012, "walnut-z")
    p.box(0, -0.12, 0.6, 1.2, 0.03, 0.68, "screen", 0.006)
    p.box(0, -0.1, 0.56, 0.9, 0.08, 0.055, "graphite", 0.02)
    vase(p, w / 2 - 0.2, 0, 0.46, 0.2, "terracotta")
    books(p, -w / 2 + 0.2, 0.02, 0.46, 4, False)


def seat(q, mat="walnut"):
    pillow(q, 0, 0.01, 0.468, 0.45, 0.44, 0.055, "linen", 6, n=14, crease=0.004)
    q.box(0, 0.01, 0.415, 0.42, 0.41, 0.035, mat, 0.01)
    for sx in (-1, 1):
        tube(q, [(sx * 0.18, 0.17, 0.44), (sx * 0.205, 0.2, 0)], 0.015, mat + "-z")
        tube(q, [(sx * 0.18, -0.25, 0.83), (sx * 0.185, -0.2, 0.46), (sx * 0.205, -0.23, 0)], 0.0155, mat + "-z")
    t = bmesh.new()  # curved back rest
    rows = [[t.verts.new((a * 0.215, -0.262 + 0.035 * a * a + dy, z)) for a in np.linspace(-1, 1, 13)] for dy, z in ((0.0, 0.64), (0.0, 0.83), (-0.018, 0.83), (-0.018, 0.64), (0.0, 0.64))]
    for a, b in zip(rows, rows[1:]):
        for i in range(12):
            t.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    q.add(t, mat + "-x")


def sub(p, x, y, half_turn):
    q = Place(0, 0)
    q.m, q.flip = p.m @ Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.pi if half_turn else 0, 4, "Z"), p.flip
    return q


def chair(x, y, turn=0, mat="walnut"):
    seat(at(x, y, turn), mat)


def dining(x, y, turn=0, w=1.6, d=0.85, seats=4):
    p = at(x, y, turn)
    p.box(0, 0, 0.715, w, d, 0.038, "oak", 0.014)
    p.box(0, 0, 0.64, w - 0.24, d - 0.2, 0.075, "oak", 0.004)
    for sx in (-1, 1):
        for sy in (-1, 1):
            tube(p, [(sx * (w / 2 - 0.12), sy * (d / 2 - 0.11), 0.72), (sx * (w / 2 - 0.07), sy * (d / 2 - 0.07), 0)], 0.026, "oak-z", 14)
    cover(p, [(-w / 2 - 0.012, 0.6), (-w / 2 - 0.008, 0.755), (w / 2 + 0.008, 0.755), (w / 2 + 0.012, 0.6)], -0.17, 0.17, "cream", 0.0025, 0.3)
    bowl(p, 0.05, 0.0, 0.758, 0.17)
    vase(p, -w * 0.27, 0.02, 0.758, 0.22, "stoneware")
    for sx in (-1, 1) if seats > 2 else (0,):
        for sy in (-1, 1):
            cx, cy = sx * w * 0.24, sy * (d / 2 - 0.17)
            for r, h in ((0.135, 0.0), (0.1, 0.012)):
                lathe(p, cx, cy, 0.756 + h, [(0, 0), (r * 0.6, 0), (r, 0.012), (r * 0.97, 0.014), (r * 0.6, 0.004), (0, 0.004)], "ceramic" if h else "stoneware", 40)
            tumbler(p, cx + 0.16 * sy, cy - 0.1 * sy, 0.756)
            seat(sub(p, sx * w * 0.24, sy * (d / 2 + 0.16), sy > 0))


def kitchen(x, y, turn=0, w=2.7, uppers=True):
    p = at(x, y, turn)
    p.box(0, 0.02, 0, w, 0.52, 0.1, "graphite")
    n = max(2, round((w - 0.62) / 0.6))
    c = (w - 0.62) / n
    for i in range(n):
        cx = -w / 2 + c * (i + 0.5)
        p.box(cx, -0.01, 0.1, c - 0.002, 0.55, 0.77, "graphite")
        cuts = ((0.1, 0.765),) if i % 2 else ((0.1, 0.375), (0.48, 0.385))
        for z, h in cuts:
            p.box(cx, 0.28, z, c - 0.005, 0.02, h - 0.004, "lacquer", 0.003)
            p.box(cx, 0.297, z + h - 0.05, 0.16, 0.014, 0.01, "brass", 0.004)
    p.box(-0.31, 0, 0.87, w - 0.62, 0.61, 0.03, "marble", 0.004)
    p.box(-0.31, -0.292, 0.9, w - 0.62, 0.016, 0.55, "marble", 0.002)
    p.box(-w / 2 - 0.009, 0, 0, 0.018, 0.6, 0.87, "lacquer", 0.002)
    p.box(w / 2 - 0.31, -0.01, 0.0, 0.61, 0.58, 2.15, "lacquer", 0.004)
    for z, h in ((0.1, 0.56), (1.3, 0.85)):
        p.box(w / 2 - 0.31, 0.285, z, 0.6, 0.02, h - 0.005, "lacquer", 0.003)
        p.box(w / 2 - 0.31, 0.3, z + (h - 0.06 if z < 1 else 0.05), 0.2, 0.014, 0.01, "brass", 0.004)
    p.box(w / 2 - 0.31, 0.285, 0.68, 0.595, 0.022, 0.595, "screen", 0.006)
    tube(p, [(w / 2 - 0.55, 0.335, 1.2), (w / 2 - 0.07, 0.335, 1.2)], 0.009, "steel")
    sx = -w / 2 + 0.52
    p.box(sx, 0.02, 0.8995, 0.5, 0.4, 0.002, "steel", 0.0005)
    p.box(sx, 0.02, 0.9012, 0.46, 0.36, 0.001, "graphite", 0.0003)
    tube(p, arc(sx, -0.22, 0.9, 0.2, 0.36), 0.011, "brass", 14)
    p.box(sx + 0.07, -0.22, 0.95, 0.07, 0.012, 0.012, "brass", 0.004)
    p.box(0.05, 0.0, 0.9, 0.58, 0.5, 0.006, "screen", 0.003)
    lathe(p, 0.17, -0.1, 0.906, [(0, 0), (0.1, 0), (0.108, 0.015), (0.108, 0.11), (0.1, 0.118), (0.02, 0.135), (0.018, 0.155), (0, 0.158)], "terracotta", 36)
    zx = min(sx + 0.42, 0.05 - 0.45)
    p.box(zx, -0.25, 0.9, 0.24, 0.022, 0.36, "oak", 0.012, -7)
    p.box(zx + 0.1, -0.215, 0.9, 0.2, 0.02, 0.27, "walnut", 0.012, -9)
    for i in range(3):
        h = (0.17, 0.14, 0.11)[i]
        lathe(p, w / 2 - 0.76 - i * 0.1, -0.2, 0.9, [(0, 0), (0.04, 0), (0.044, 0.01), (0.044, h), (0, h)], "stoneware" if i % 2 else "ceramic", 28)
        lathe(p, w / 2 - 0.76 - i * 0.1, -0.2, 0.9 + h, [(0.046, 0), (0.046, 0.016), (0.012, 0.02), (0.012, 0.034), (0, 0.036)], "oak-z", 28)
    lathe(p, -w / 2 + 0.13, -0.18, 0.9, [(0, 0), (0.05, 0), (0.065, 0.12), (0.06, 0.12), (0, 0.1)], "terracotta", 28)
    foliage(p, -w / 2 + 0.13, -0.18, 1.0, 0.16, 60, 0.05, 0.026, 0.09, 6)
    if uppers:
        k = max(2, round((w - 0.62) / 0.6))
        for i in range(k):
            p.box(-w / 2 + (w - 0.62) / k * (i + 0.5), -0.13, 1.45, (w - 0.62) / k - 0.004, 0.33, 0.7, "oak", 0.003)
        p.box(-0.31, -0.05, 1.444, w - 0.8, 0.025, 0.006, "strip", 0.001)


def bed(x, y, turn=0, w=1.6, mat="linen"):
    p = at(x, y, turn)
    p.box(0, 0, 0.12, w + 0.06, 2.06, 0.18, "oak", 0.02)
    p.box(0, 0.0, 0.29, w, 2.0, 0.22, "sheet", 0.06)
    e = w / 2
    over = [(-e - 0.055, 0.2), (-e - 0.045, 0.46), (-e + 0.02, 0.555), (0, 0.575), (e - 0.02, 0.555), (e + 0.045, 0.46), (e + 0.055, 0.2)]
    folds = dice.uniform(0, 99)
    cover(p, over, -0.42, 1.03, "cream" if mat == "linen" else mat, 0.03, 0.3, 46, 0.004, folds)
    cover(p, [(a, b + 0.045) for a, b in over[1:-1]], -0.5, -0.2, "sheet", 0.016, 0.2, 14)
    cover(p, [(a * (1 + 0.016 / e), b + 0.018) for a, b in over], 0.42, 0.95, "sage" if mat != "sage" else "clay", 0.03, 0.3, 60, 0.004, folds)
    p.box(0, -1.05, 0.1, w + 0.16, 0.1, 1.0, "linen", 0.045)
    n = 2 if w > 1.2 else 1
    for i in range(n):
        cx = (i - (n - 1) / 2) * w / n
        pillow(p, cx, -0.8, 0.66, w / n - 0.08, 0.48, 0.2, "sheet", 1.9, 52, dice.uniform(-3, 3), 0.02, 20)
        pillow(p, cx * 0.9, -0.62, 0.65, w / n - 0.2, 0.42, 0.17, "clay" if mat != "clay" else "cream", 1.8, 56, dice.uniform(-5, 5), 0.016, 20)
    if n == 2:
        pillow(p, 0.02, -0.46, 0.65, 0.52, 0.3, 0.14, "ochre", 1.7, 52, 3)
    for s in (-1, 1) if w > 1.2 else (1,):
        c = s * (e + 0.3)
        p.box(c, -0.86, 0.14, 0.42, 0.36, 0.32, "walnut", 0.008)
        p.box(c, -0.675, 0.155, 0.4, 0.014, 0.14, "walnut", 0.003)
        p.box(c, -0.675, 0.302, 0.4, 0.014, 0.14, "walnut", 0.003)
        for z in (0.225, 0.372):
            lathe(p, c, -0.665, z, [(0, 0), (0.011, 0.004), (0.011, 0.018), (0, 0.022)], "brass", 12)
        lathe(p, c, -0.9, 0.46, [(0, 0), (0.06, 0), (0.075, 0.05), (0.05, 0.13), (0.012, 0.15), (0.012, 0.2), (0, 0.2)], "stoneware", 32)
        lathe(p, c, -0.9, 0.62, [(0.125, 0), (0.088, 0.17)], "shade", 40)
        glow(p, c, -0.9, 0.67)
        z = books(p, c + 0.09 * s, -0.78, 0.46, 2, False)
        if s > 0:
            tumbler(p, c - 0.12, -0.76, 0.46)


def wardrobe(x, y, turn=0, w=2.0):
    p = at(x, y, turn)
    n = max(2, round(w / 0.6))
    p.box(0, -0.01, 0, w, 0.56, 2.35, "oak")
    for i in range(n):
        cx = -w / 2 + w / n * (i + 0.5)
        p.box(cx, 0.28, 0.05, w / n - 0.005, 0.022, 2.28, "wall-paint", 0.003)
        s = 1 if i % 2 == 0 else -1
        p.box(cx + s * (w / n / 2 - 0.04), 0.3, 0.95, 0.012, 0.02, 0.36, "brass", 0.004)


def desk(x, y, turn=0, w=1.2):
    p = at(x, y, turn)
    p.box(0, 0, 0.71, w, 0.58, 0.028, "oak", 0.006)
    p.box(0, 0.02, 0.62, w - 0.16, 0.5, 0.088, "oak", 0.004)
    for sx in (-1, 1):
        for sy in (-1, 1):
            tube(p, [(sx * (w / 2 - 0.08), sy * 0.22, 0.7), (sx * (w / 2 - 0.05), sy * 0.25, 0)], 0.018, "oak-z")
    p.box(0, 0.03, 0.738, 0.33, 0.23, 0.012, "steel", 0.005)
    p.box(0, 0.03, 0.7505, 0.29, 0.1, 0.001, "graphite", 0.0003)
    p.box(0, -0.12, 0.748, 0.33, 0.008, 0.215, "screen", 0.003, -12)
    cx = -w / 2 + 0.17
    lathe(p, cx, -0.14, 0.738, [(0, 0), (0.075, 0), (0.075, 0.015), (0, 0.018)], "brass", 32)
    tube(p, [(cx, -0.14, 0.75), (cx, -0.14, 1.1), (cx + 0.08, -0.08, 1.16), (cx + 0.16, -0.02, 1.14)], 0.006, "brass")
    lathe(p, cx + 0.17, -0.015, 1.05, [(0.085, 0), (0.04, 0.08), (0.015, 0.1), (0, 0.1)], "brass", 32)
    glow(p, cx + 0.17, -0.015, 1.06, 0.022)
    books(p, w / 2 - 0.3, -0.16, 0.738, 6)
    lathe(p, w / 2 - 0.12, 0.05, 0.738, [(0, 0), (0.035, 0), (0.038, 0.1), (0.034, 0.1), (0, 0.09)], "olive", 24)
    for i in range(4):
        tube(p, [(w / 2 - 0.12, 0.05, 0.76), (w / 2 - 0.12 + 0.03 * math.cos(i * 1.7), 0.05 + 0.03 * math.sin(i * 1.7), 0.92)], 0.0035, dice.choice(("ochre", "ink", "oak-z")), 6)
    q = sub(p, 0, 0.42, True)
    pillow(q, 0, 0, 0.47, 0.47, 0.46, 0.085, "clay", 5, n=18)
    pillow(q, 0, -0.21, 0.74, 0.43, 0.36, 0.08, "clay", 4, 82, n=18)
    for i in range(5):
        a = i * math.tau / 5
        tube(q, [(0, 0, 0.09), (math.cos(a) * 0.25, math.sin(a) * 0.25, 0.045)], 0.014, "graphite")
    tube(q, [(0, 0, 0.08), (0, 0, 0.44)], 0.022, "steel")
    tube(q, [(0, -0.05, 0.43), (0, -0.24, 0.45), (0, -0.25, 0.7)], 0.014, "graphite")


def shelves(x, y, turn=0, w=1.6, h=2.0):
    p = at(x, y, turn)
    for i in range(6):
        p.box(0, 0, i * h / 5, w, 0.32, 0.025, "oak")
    for s in (-1, 1):
        p.box(s * w / 2, 0, 0, 0.025, 0.32, h, "oak")
    for i in range(5):
        z = i * h / 5 + 0.026
        books(p, -w / 2 + 0.05, 0.02, z, dice.randint(5, 9))
        if i % 2:
            vase(p, w / 2 - 0.2, 0.02, z, 0.2, dice.choice(("terracotta", "olive", "stoneware")), False)
        else:
            books(p, w / 2 - 0.25, 0.02, z, 3, False)


def plant(x, y, h=1.3):
    p = at(x, y)
    lathe(p, 0, 0, 0, [(0, 0), (0.12, 0), (0.17, 0.12), (0.18, 0.3), (0.175, 0.33), (0.16, 0.33), (0.15, 0.29), (0, 0.29)], "terracotta" if h > 1.2 else "stoneware", 44)
    foliage(p, 0, 0, 0.28, h - 0.1, 46, 0.27, 0.15, 0.17, 4)


def floor_lamp(x, y):
    p = at(x, y)
    lathe(p, 0, 0, 0, [(0, 0), (0.14, 0), (0.14, 0.012), (0, 0.02)], "graphite", 40)
    tube(p, [(0, 0, 0.01), (0, 0, 1.4)], 0.009, "brass")
    lathe(p, 0, 0, 1.35, [(0.2, 0), (0.14, 0.26)], "shade", 48)
    glow(p, 0, 0, 1.44, 0.035)


def wc(x, y, turn=0):
    p = at(x, y, turn)
    t = bmesh.new()
    rows = []
    for z, k in ((0.1, 0.62), (0.16, 0.8), (0.28, 0.97), (0.4, 1.0), (0.412, 0.99), (0.418, 1.0), (0.435, 0.99), (0.44, 0.93)):
        ring = []
        for a in np.linspace(0, math.tau, 41)[:-1]:
            sx, sy = math.cos(a), math.sin(a)
            back = max(0.0, -sy)
            ring.append(t.verts.new((sx * 0.18 * k * (1 + 0.1 * back), -0.31 + (0.24 + sy * (0.27 if sy > 0 else 0.24)) * (0.72 + 0.28 * k), z)))
        rows.append(ring)
    for a, b in zip(rows, rows[1:]):
        for i in range(40):
            t.faces.new((a[i], a[(i + 1) % 40], b[(i + 1) % 40], b[i]))
    t.faces.new(rows[-1])
    p.add(t, "ceramic")
    p.box(0, -0.316, 0.98, 0.24, 0.012, 0.16, "brass", 0.004)


def towel(p, x, y, z, w, mat):
    cover(p, [(0, 0)] * 0 + [(x - 0.018, z - 0.45), (x - 0.016, z), (x, z + 0.014), (x + 0.016, z), (x + 0.018, z - 0.52)], y - w / 2, y + w / 2, mat, 0.006, 0.1, 18)


def basin(x, y, turn=0, w=0.9):
    p = at(x, y, turn)
    p.box(0, 0, 0.42, w, 0.46, 0.4, "oak", 0.006)
    p.box(0, 0.232, 0.43, w - 0.01, 0.014, 0.18, "oak", 0.003)
    p.box(0, 0.232, 0.625, w - 0.01, 0.014, 0.185, "oak", 0.003)
    p.box(0, 0, 0.82, w + 0.02, 0.48, 0.03, "marble", 0.005)
    lathe(p, 0, 0.02, 0.85, [(0, 0), (0.13, 0), (0.19, 0.08), (0.2, 0.115), (0.193, 0.117), (0.18, 0.085), (0.12, 0.018), (0, 0.012)], "ceramic", 48)
    tube(p, arc(0, -0.2, 0.85, 0.17, 0.3), 0.011, "brass", 14)
    p.box(0, -0.236, 0.02, w, 0.012, 2.6, "zellige", 0.001)
    lathe_z = 1.12
    p.box(0, -0.222, lathe_z, w - 0.08, 0.018, 0.85, "brass", 0.004)
    p.box(0, -0.2115, lathe_z + 0.008, w - 0.096, 0.004, 0.834, "mirror", 0.0005)
    p.box(0, -0.2, 2.02, w * 0.7, 0.05, 0.03, "brass", 0.008)
    p.box(0, -0.2, 2.014, w * 0.66, 0.03, 0.006, "strip", 0.001)
    s = w / 2 - 0.09
    lathe(p, s, -0.14, 0.85, [(0, 0), (0.03, 0), (0.032, 0.1), (0.012, 0.115), (0.01, 0.15), (0, 0.15)], "olive", 24)
    lathe(p, -s, -0.14, 0.85, [(0, 0), (0.035, 0), (0.04, 0.08), (0.036, 0.08), (0, 0.07)], "stoneware", 24)
    foliage(p, -s, -0.14, 0.92, 0.14, 24, 0.07, 0.035, 0.06, 4)
    pillow(p, 0, 0.0, 0.2, w * 0.5, 0.3, 0.09, "cream", 5, n=12)
    pillow(p, 0, 0.0, 0.28, w * 0.48, 0.29, 0.08, "sage", 5, n=12)
    p.box(0, 0, 0.13, w - 0.04, 0.42, 0.022, "oak", 0.004)


def shower(x, y, w=0.9, d=1.4):
    p = at(x, y)
    p.box(0, 0, 0, w, d, 0.045, "stone", 0.008)
    p.box(0, 0, 0.046, w - 0.05, d - 0.05, 0.002, "white-gloss", 0.0005)
    p.box(w / 2, 0, 0.05, 0.01, d, 1.95, "glass", 0.0005)
    p.box(w / 2, 0, 2.0, 0.02, d, 0.02, "brass", 0.003)
    p.box(-w / 2 + 0.006, 0, 0.045, 0.012, d, 2.6, "zellige", 0.001)
    q = -w / 2 + 0.06
    tube(p, [(q, 0, 0.95), (q, 0, 2.1), (q + 0.03, 0, 2.16), (q + 0.28, 0, 2.16), (q + 0.28, 0, 2.08)], 0.01, "brass")
    lathe(p, q + 0.28, 0, 2.06, [(0, 0), (0.13, 0), (0.13, 0.01), (0.02, 0.022), (0, 0.022)], "brass", 48)
    p.box(q, 0, 1.05, 0.05, 0.26, 0.045, "brass", 0.015)
    p.box(-w / 2 + 0.05, d * 0.28, 1.15, 0.08, 0.26, 0.012, "marble", 0.003)
    for i in range(2):
        lathe(p, -w / 2 + 0.055, d * 0.28 - 0.05 + i * 0.1, 1.162, [(0, 0), (0.026, 0), (0.026, 0.13), (0.01, 0.145), (0.01, 0.17), (0, 0.17)], ("olive", "stoneware")[i], 20)


def finish(x0, x1, y0, y1, mat, lift=0.0):
    ys = (y0, y1) if M is None else (M - y1, M - y0)
    INSIDE.append((x0, x1, *ys))
    bm = bucket("oak-floor" if mat == "oak" else mat)
    z = BASE + 0.006 + lift
    bm.faces.new([bm.verts.new((x, y, z)) for x, y in ((x0, ys[0]), (x1, ys[0]), (x1, ys[1]), (x0, ys[1]))])


def pendant(x, y, drop=1.55, n=1):
    for i in range(n):
        p = at(x + (i - (n - 1) / 2) * 0.55, y)
        tube(p, [(0, 0, drop + 0.2), (0, 0, 2.68)], 0.003, "graphite", 6)
        lathe(p, 0, 0, 2.66, [(0, 0), (0.05, 0), (0.05, 0.02), (0, 0.02)], "brass", 32)
        lathe(p, 0, 0, drop, [(0.16, 0), (0.158, 0.03), (0.12, 0.12), (0.05, 0.18), (0.03, 0.22), (0, 0.22), (0, 0.205), (0.028, 0.2), (0.045, 0.175), (0.115, 0.115), (0.154, 0.028), (0.156, 0)], "brass", 56)
        glow(p, 0, 0, drop + 0.05, 0.036)


hung = 0


def art(x, y, turn=0, w=0.9, h=0.65, z=1.45, mat="sage"):
    """Framed print; four abstract subjects take turns."""
    global hung
    p = at(x, y, turn)
    p.box(0, 0.014, z, w, 0.028, h, "walnut", 0.003)
    p.box(0, 0.027, z + 0.018, w - 0.036, 0.006, h - 0.036, "wall-paint", 0.0005)
    p.box(0, 0.03, z + 0.09, w - 0.2, 0.004, h - 0.18, "cream", 0.0005)
    other = "clay" if mat != "clay" else "ink"
    pw, ph, depth = w - 0.2, h - 0.18, [0.0325]

    def shape(pts, m):
        """Flat colour; points run over the printed area from 0 to 1."""
        t = bmesh.new()
        q = [((u - 0.5) * pw, depth[0], z + 0.09 + min(1, max(0, v)) * ph) for u, v in pts]
        turned = sum(q[i][0] * q[i - 1][2] - q[i - 1][0] * q[i][2] for i in range(len(q)))
        t.faces.new([t.verts.new(k) for k in (q if turned > 0 else q[::-1])])
        depth[0] += 0.0006
        p.add(t, m)

    ring = np.linspace(0, math.tau, 65)[:-1]
    k = pw / ph
    disc = lambda u, v, d, m, squash=1.0: shape([(u + math.cos(i) * d / max(k, 1), v + math.sin(i) * d * min(k, 1) * squash) for i in ring], m)
    kind, hung = hung % 4, hung + 1
    if kind == 0:  # pebbles
        disc(0.34, 0.36, 0.2, mat, 1.35)
        disc(0.66, 0.42, 0.24, other, 1.5)
        disc(0.47, 0.76, 0.1, "ochre", 1.2)
    elif kind == 1:  # arches
        for d, m in ((0.4, other), (0.31, "cream"), (0.27, mat), (0.18, "cream"), (0.14, "ochre")):
            half = np.linspace(0, math.pi, 41)
            e, f = d / max(k, 1), d * min(k, 1)
            shape([(0.5 + e, 0.12), *((0.5 + math.cos(i) * e, 0.42 + math.sin(i) * f) for i in half), (0.5 - e, 0.12)], m)
    elif kind == 2:  # sun over the hills
        disc(0.66, 0.7, 0.13, "ochre")
        for base, m, f in ((0.52, "stoneware", 0.4), (0.38, mat, 2.1), (0.22, other if other != "ink" else "olive", 4.2)):
            shape([(0, 0), *((u, base + 0.09 * math.sin(u * 5 + f) + 0.03 * math.sin(u * 11 + f)) for u in np.linspace(0, 1, 40)), (1, 0)], m)
    else:  # branch
        shape([(0.492, 0.06), (0.53, 0.5), (0.505, 0.93), (0.515, 0.93), (0.542, 0.5), (0.508, 0.06)], "olive")
        for i in range(9):
            v, side = 0.2 + i * 0.075, 1 if i % 2 else -1
            size = (0.34 - 0.02 * i) * (1 if k < 1 else 1 / k)
            tip = (0.52 + side * size, v + 0.13)
            nx, ny = -(tip[1] - v), tip[0] - 0.52
            blade = [(0.52 + (tip[0] - 0.52) * q + nx * math.sin(math.pi * q) * 0.2, v + (tip[1] - v) * q + ny * math.sin(math.pi * q) * 0.2) for q in np.linspace(0, 1, 14)]
            back = [(0.52 + (tip[0] - 0.52) * q - nx * math.sin(math.pi * q) * 0.2, v + (tip[1] - v) * q - ny * math.sin(math.pi * q) * 0.2) for q in np.linspace(1, 0, 14)[1:-1]]
            shape(blade + back, ("olive", mat, "sage")[i % 3])


def curtain(x, y0, y1, side=1):
    for a, b in ((y0 - 0.34, y0 + 0.14), (y1 - 0.14, y1 + 0.34)):
        p = at(x + side * 0.05, 0)
        t = bmesh.new()
        n, seed = 90, dice.uniform(0, 9)
        rows = []
        for i in range(15):
            z = 0.015 + 2.44 * i / 14
            tight = 1 - 0.1 * math.sin(math.pi * i / 14)
            mid = (a + b) / 2
            row = []
            for j in range(n + 1):
                u = j / n
                phase = u * math.tau * 5.5 + 0.5 * math.sin(i * 0.35 + seed) + 0.6 * math.sin(u * 9 + seed)
                row.append(t.verts.new((math.sin(phase) * (0.034 - 0.012 * i / 14), mid + (a + (b - a) * u - mid) * tight, z)))
            rows.append(row)
        for q, r in zip(rows, rows[1:]):
            for j in range(n):
                t.faces.new((q[j], q[j + 1], r[j + 1], r[j]))
        p.add(t, "voile")
    p = at(x + side * 0.05, 0)
    tube(p, [(0, y0 - 0.4, 2.47), (0, y1 + 0.4, 2.47)], 0.011, "brass")


def outdoor(x, y, turn=0):
    p = at(x, y, turn)
    lathe(p, 0, 0, 0, [(0, 0), (0.2, 0), (0.2, 0.015), (0.03, 0.03), (0.025, 0.66), (0.32, 0.68), (0.32, 0.7), (0, 0.7)], "graphite", 44)
    bowl(p, 0.04, 0.02, 0.7, 0.11, "terracotta")
    tumbler(p, -0.14, 0.08, 0.7)
    for s in (-1, 1):
        q = sub(p, 0, s * 0.6, s > 0)
        pillow(q, 0, 0, 0.45, 0.45, 0.45, 0.07, "sage", 5, n=14)
        for sx in (-1, 1):
            tube(q, [(sx * 0.2, 0.2, 0), (sx * 0.21, 0.19, 0.42), (sx * 0.21, -0.19, 0.42), (sx * 0.2, -0.22, 0)], 0.011, "graphite")
            tube(q, [(sx * 0.21, -0.19, 0.42), (sx * 0.2, -0.27, 0.84)], 0.011, "graphite")
        for i in range(5):
            tube(q, [(-0.2, -0.2 - 0.015 * i, 0.5 + 0.08 * i), (0.2, -0.2 - 0.015 * i, 0.5 + 0.08 * i)], 0.007, "graphite")


def styling():
    """Pictures and small pieces on walls that would otherwise stay bare."""
    if LEVEL in ("P1", "P2"):
        art(1.0, 1.735, 0, 0.62, 0.84, 1.3)
        art(1.75, 1.735, 0, 0.62, 0.84, 1.3, "clay")
        art(3.95, 6.225, 180, 0.7, 0.5, 1.5, "olive")
        art(4.75, 6.225, 180, 0.5, 0.5, 1.5, "ochre")
    elif LEVEL == "P3":
        art(1.0, 2.355, 0, 0.62, 0.84, 1.3)
        art(1.7, 2.355, 0, 0.62, 0.84, 1.3, "clay")
    dress_walls()


def sconce(p, x, z):
    p.box(x, 0.008, z - 0.05, 0.05, 0.016, 0.2, "brass", 0.004)
    tube(p, [(x, 0.012, z), (x, 0.07, z), (x, 0.085, z + 0.03)], 0.006, "brass")
    lathe(p, x, 0.085, z + 0.01, [(0, 0), (0.03, 0), (0.05, 0.05), (0.052, 0.13)], "shade", 32)
    glow(p, x, 0.085, z + 0.05, 0.022)


def round_mirror(p, x, z, r):
    ring = np.linspace(0, math.tau, 73)[:-1]
    t = bmesh.new()
    t.faces.new([t.verts.new((x + math.cos(a) * r, 0.02, z + math.sin(a) * r)) for a in ring][::-1])
    p.add(t, "mirror")
    tube(p, [(x + math.cos(a) * r, 0.016, z + math.sin(a) * r) for a in [*ring, 0, ring[1]]], 0.011, "brass", 10)


def ledge(p, w):
    """Picture ledges with books, ceramics and a leaning print."""
    for z, lift in ((1.18, 0), (1.62, 1)):
        k = w - 0.26 * lift
        p.box(0, 0.09, z, k, 0.18, 0.03, "oak", 0.004)
        if lift:
            z0 = books(p, -k / 2 + 0.06, 0.09, z + 0.03, 6)
            vase(p, k / 2 - 0.16, 0.09, z + 0.03, 0.17, "terracotta", False)
            bowl(p, 0.1, 0.09, z + 0.03, 0.08, "stoneware", False)
        else:
            p.box(-k / 2 + 0.24, 0.05, z + 0.03, 0.28, 0.02, 0.36, "walnut", 0.003)
            p.box(-k / 2 + 0.24, 0.0615, z + 0.045, 0.25, 0.004, 0.33, "cream", 0.0005)
            p.box(-k / 2 + 0.24, 0.0645, z + 0.13, 0.12, 0.003, 0.14, "ochre", 0.0005)
            books(p, 0.02, 0.09, z + 0.03, 7)
            vase(p, k / 2 - 0.14, 0.09, z + 0.03, 0.2)


def dress_walls():
    """Look round from every standing point and fill the walls left bare.

    Only things that hang: the furniture seen in the plan stays the same."""
    rooms = json.loads((OUT / "rooms.json").read_text())[LEVEL]
    verts, polys, mats = [], [], []
    for mat, bm in buckets.items():
        first = len(verts)
        bm.verts.index_update()
        verts += [v.co.copy() for v in bm.verts]
        for f in bm.faces:
            polys.append([first + v.index for v in f.verts])
            mats.append(mat)
    tree = BVHTree.FromPolygons(verts, polys)
    plain = {"wall-white", "wall-dark", "facade-beige", "facade-brown"}

    def bare(axis, sign, plane, t):
        """No opening, cupboard or picture between 1 m and 2.15 m."""
        for z in (1.0, 1.35, 1.7, 2.12):
            o, d = [0, 0, BASE + z], [0, 0, 0]
            o[axis], o[1 - axis], d[axis] = plane + sign * 0.42, t, -sign
            hit, _, face, dist = tree.ray_cast(Vector(o), Vector(d), 0.6)
            if hit is None or abs(dist - 0.42) > 0.012 or mats[face] not in plain:
                return False
        return True

    used, count = [], 0
    for room in rooms:
        if "bagno" in room["id"] or "servizio" in room["id"]:
            continue
        eye, left = Vector((*room["stand"], BASE + 1.6)), 3 if "soggiorno" in room["id"] else 2
        walls = {}
        for a in np.linspace(0, math.tau, 361)[:-1]:
            d = Vector((math.cos(a), math.sin(a), 0))
            hit, n, face, dist = tree.ray_cast(eye, d, 7)
            if hit is None or dist < 0.45 or mats[face] not in plain:
                continue
            axis = 0 if abs(n.x) > 0.9 else 1 if abs(n.y) > 0.9 else None
            if axis is not None:
                walls.setdefault((axis, -1 if d[axis] > 0 else 1, round(hit[axis], 2)), []).append(hit[1 - axis])
        for (axis, sign, plane), ts in sorted(walls.items(), key=lambda w: -len(w[1])):
            lo, hi, run, runs = min(ts), max(ts), [], []
            for t in [*np.arange(lo - 0.6, hi + 0.6, 0.05), None]:
                if t is not None and bare(axis, sign, plane, t):
                    run.append(t)
                elif run:
                    runs.append((run[0], run[-1]))
                    run = []
            for a, b in runs:
                w = b - a
                if left == 0 or w < 0.95 or b < lo or a > hi or any(u == axis and abs(q - plane) < 0.3 and a < d and c < b for u, q, c, d in used):
                    continue
                used.append((axis, plane, a, b))
                left -= 1
                mid = (a + b) / 2
                x, y = (plane, mid) if axis == 0 else (mid, plane)
                turn = (-90 * sign) if axis == 0 else (0 if sign > 0 else 180)
                p = at(x, y, turn)
                tone = ("sage", "clay", "olive", "ochre")[count % 4]
                along = lambda k: (x, y + k * sign * -1) if axis == 0 else (x + k * sign, y)
                if w >= 2.5:
                    for i, m in enumerate(("sage", "clay", "olive")):
                        art(*along((i - 1) * 0.66), turn, 0.56, 0.76, 1.28, m)
                    if w >= 3.3:
                        for s in (-1, 1):
                            sconce(p, s * 1.28, 1.62)
                elif w >= 1.45:
                    if count % 2:
                        ledge(p, min(1.25, w - 0.25))
                    else:
                        art(x, y, turn, min(1.1, w - 0.5), 0.78, 1.26, tone)
                elif count % 2:
                    round_mirror(p, 0, 1.6, 0.34)
                else:
                    art(x, y, turn, 0.56, 0.76, 1.28, tone)
                count += 1
    print("FLOOR walls dressed", LEVEL, count, flush=True)
