"""Run from Blender's Scripting workspace, then choose an ORIVANE shapes JSON document."""
import json
import math
from pathlib import Path


def shapes(path):
    if path.stat().st_size > 24000:
        raise ValueError("Use a scene exported from Creative Connect.")
    payload = json.loads(path.read_text(encoding="utf-8"))
    data = payload["objects"]
    if payload["format"] != "orivane-shapes-1" or not isinstance(data, list) or not 1 <= len(data) <= 24:
        raise ValueError("Unexpected scene data.")
    result = []
    for item in data:
        kind, color, x = item["type"], item["color"], item["x"]
        if kind not in ("Cube", "Sphere", "Cylinder", "Plane") or len(color) != 7 or not color.startswith("#"):
            raise ValueError("Unsupported color or shape.")
        if type(x) not in (int, float) or not math.isfinite(x) or abs(x) > 100:
            raise ValueError("Position out of range.")
        rgb = tuple((channel / 255.0) ** 2.2 for channel in bytes.fromhex(color[1:]))
        if len(rgb) != 3:
            raise ValueError("Use six hex digits.")
        result.append((kind, str(item["name"])[:48], x, (*rgb, 1.0)))
    return result


def add_shapes(context, items):
    import bpy
    collection = bpy.data.collections.new("ORIVANE")
    context.scene.collection.children.link(collection)
    ops = {"Cube": bpy.ops.mesh.primitive_cube_add, "Sphere": bpy.ops.mesh.primitive_uv_sphere_add,
           "Cylinder": bpy.ops.mesh.primitive_cylinder_add, "Plane": bpy.ops.mesh.primitive_plane_add}
    for kind, name, x, color in items:
        ops[kind](location=(x, 0, 0))
        obj = context.active_object
        obj.name = name
        collection.objects.link(obj)
        for other in list(obj.users_collection):
            if other != collection:
                other.objects.unlink(obj)
        material = bpy.data.materials.new(name + " color")
        material.diffuse_color = color
        obj.data.materials.append(material)
    return collection


def start():
    import bpy
    from bpy_extras.io_utils import ImportHelper

    class ImportOrivane(bpy.types.Operator, ImportHelper):
        bl_idname = "import_scene.orivane_shapes"
        bl_label = "Import ORIVANE shapes"
        bl_options = {"REGISTER", "UNDO"}
        filename_ext = ".json"

        def execute(self, context):
            try:
                items = shapes(Path(self.filepath))
            except (OSError, ValueError, KeyError, TypeError, RecursionError) as exc:
                self.report({"ERROR"}, str(exc))
                return {"CANCELLED"}
            if context.mode != "OBJECT":
                self.report({"ERROR"}, "Switch to Object Mode first.")
                return {"CANCELLED"}
            add_shapes(context, items)
            return {"FINISHED"}

    previous = getattr(bpy.types, "IMPORT_SCENE_OT_orivane_shapes", None)
    if previous:
        bpy.utils.unregister_class(previous)
    bpy.utils.register_class(ImportOrivane)
    bpy.ops.import_scene.orivane_shapes("INVOKE_DEFAULT")


if __name__ == "__main__":
    start()
