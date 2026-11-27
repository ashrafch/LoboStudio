"""Inventory evaluated world bounds, source hierarchy and PBR connections."""
import bpy
import json
from pathlib import Path
from mathutils import Vector

out = Path(bpy.data.filepath).parent
groups = {}


def path(obj):
    parts = []
    while obj is not None:
        parts.append(obj.name)
        obj = obj.parent
    return list(reversed(parts))


for obj in bpy.context.scene.objects:
    if obj.type != "MESH":
        continue
    parts = path(obj)
    key = "/".join(parts[2:4])
    rec = groups.setdefault(key, [0, 0, [1e20]*3, [-1e20]*3])
    rec[0] += 1
    rec[1] += len(obj.data.polygons)
    for p in obj.bound_box:
        xyz = obj.matrix_world @ Vector(p)
        for j in range(3):
            rec[2][j] = min(rec[2][j], xyz[j])
            rec[3][j] = max(rec[3][j], xyz[j])
materials = {}
for mat in bpy.data.materials:
    links = []
    for link in mat.node_tree.links if mat.node_tree else ():
        node = link.from_node
        img = getattr(node, "image", None)
        links.append([img.name if img else node.type, link.from_socket.name,
                     link.to_node.type, link.to_socket.name])
    pbr = next((n for n in mat.node_tree.nodes if n.type ==
               "BSDF_PRINCIPLED"), None) if mat.node_tree else None
    props = {k: v for k in ("Alpha", "Metallic", "Roughness", "Transmission Weight")
             if pbr and (v := pbr.inputs[k].default_value) is not None}
    materials[mat.name] = [props, links]
(out/"blender-audit.json").write_text(json.dumps(dict(groups=groups, materials=materials,
                                                      vertices=sum(len(m.vertices) for m in bpy.data.meshes), faces=sum(len(m.polygons) for m in bpy.data.meshes),
                                                      uv=sum(bool(m.uv_layers) for m in bpy.data.meshes), custom_normals=sum(m.has_custom_normals for m in bpy.data.meshes),
                                                      hidden=sum(o.hide_render for o in bpy.data.objects), units=bpy.context.scene.unit_settings.system), indent=2))
