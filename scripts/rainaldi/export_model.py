"""Export from the untouched Blender checkpoint; MODE selects reference or inspection."""
import bpy
import json
import os
from pathlib import Path
from mathutils import Vector
out = Path(bpy.data.filepath).parent
manifest = json.loads((out/"embedded.json").read_text())
for rec in manifest:
    name = rec["file"]
    mat_name, channels = rec["assignments"][0]
    mat = bpy.data.materials[mat_name]
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    pbr = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    if channels[0] in {"DisplacementColor", "Bump"}:
        tex = nodes.new("ShaderNodeTexImage")
        img = bpy.data.images.load(str(out/(rec["sha256"]+".normal.png")))
        img.colorspace_settings.name = "Non-Color"
        tex.image = img
        base = pbr.inputs["Base Color"].links[0].from_node
        if base.inputs["Vector"].is_linked:
            links.new(base.inputs["Vector"].links[0].from_socket, tex.inputs["Vector"])
        norm = nodes.new("ShaderNodeNormalMap")
        links.new(tex.outputs["Color"], norm.inputs["Color"])
        links.new(norm.outputs["Normal"], pbr.inputs["Normal"])
    elif not any(getattr(n, "image", None) and n.image.name == name[:63] for n in nodes):
        # Blender may truncate a long Unicode name; compare original filename too.
        assert any(getattr(n, "image", None) and Path(
            n.image.filepath).name == name for n in nodes), name

glass = bpy.data.materials["Vetro Grigio Rainaldi"]
pbr = next(n for n in glass.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
pbr.inputs["Alpha"].default_value = 0.5  # Source TransparencyFactor, see audit.
glass.surface_render_method = "BLENDED"
mode = os.environ.get("RAIN_VARIANT", "reference")
args = dict(filepath=str(out/("rainaldi-"+mode+".glb")), export_format="GLB",
            export_animations=False, export_cameras=False, export_lights=False, export_extras=False)
if mode in {"selection", "materials"}:
    # The eight RGBA diffuse images for plaster, wood, stone and concrete
    # have alpha=255 at every pixel; depth-write these opaque surfaces.
    for material in bpy.data.materials:
        if material.name.startswith(("Stucco ", "Wood (Arroway", "Pietra Mix", "CLS chiarissimo")):
            surface = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            for link in list(surface.inputs["Alpha"].links):
                material.node_tree.links.remove(link)
if mode == "materials":
    bpy.ops.file.pack_all()
    bpy.context.preferences.filepaths.save_version = 0
    assert bpy.ops.wm.save_as_mainfile(filepath=str(
        out/"rainaldi-materials.blend"), compress=True) == {"FINISHED"}
elif mode == "selection":
    for obj in bpy.context.scene.objects:
        obj.select_set(False)
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        ancestor = obj
        include = True
        while ancestor:
            if ancestor.name.startswith("Elec_Viessmann_Flat_Roof"):
                extent = (
                    obj.matrix_world @ Vector(obj.bound_box[6]) - obj.matrix_world @ Vector(obj.bound_box[0])).length
                if extent < 0.24:
                    include = False
                    break
            if ancestor.name.startswith(("Vehicle_", "Supporti_Immagine")):
                include = False
                break
            ancestor = ancestor.parent
        if include:
            obj.select_set(True)
    args["use_selection"] = True
if mode != "materials":
    assert bpy.ops.export_scene.gltf(**args) == {"FINISHED"}
