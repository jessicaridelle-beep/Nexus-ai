"""Run in a separate factory-startup headless Blender process."""
from pathlib import Path
import runpy
import tempfile
import json
import bpy

module = runpy.run_path("blender-import.py")
before = set(bpy.data.objects)
with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp, "shapes.json")
    kinds = ["Cube", "Sphere", "Cylinder", "Plane"]
    path.write_text(json.dumps({"format": "orivane-shapes-1", "objects": [
        {"name": kind, "type": kind, "color": "#ffa020", "x": i * 3} for i, kind in enumerate(kinds)]}))
    collection = module["add_shapes"](bpy.context, module["shapes"](path))
    assert len(collection.objects) == 4 and len(bpy.data.objects) == len(before) + 4
    assert all(o in set(bpy.data.objects) for o in before)
    assert sorted(o.location.x for o in collection.objects) == [0, 3, 6, 9]
    assert all(o.data.materials[0].diffuse_color[0] == 1 for o in collection.objects)
    print("PASS: Blender imported four bounded objects in a new collection.")
