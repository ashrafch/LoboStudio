"""Import the original once, pack embedded media and checkpoint before exporting."""
import hashlib
import shutil
import bpy
from pathlib import Path
import json

root = Path(__file__).resolve().parents[2] / "assets/3d-building"
out = root / "processed"
bpy.ops.wm.read_factory_settings(use_empty=True)
source = root / "original/261119_Rainaldi_3D.fbx"
# Some FBX importers extract embedded media alongside the input.
# Work from a byte-identical private copy in the derivative directory.
work = out / source.name
if not work.exists():
    shutil.copyfile(source, work)


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


assert digest(source) == digest(work)
result = bpy.ops.wm.fbx_import(filepath=str(work), use_anim=False, validate_meshes=True)
assert result == {"FINISHED"}
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(out / "rainaldi-source.blend"), compress=True)
images = [(i.name, list(i.size), bool(i.packed_file)) for i in bpy.data.images]
print("IMPORT", len(bpy.data.objects), len(bpy.data.meshes),
      len(bpy.data.materials), images, flush=True)
(out / "import-images.json").write_text(json.dumps(images, indent=2))
