"""Run in factory-startup Blender with -- GAMES_DIRECTORY [BRIDGE_OUTPUT_DIRECTORY]."""
import json
from pathlib import Path
import sys
import tempfile
from zipfile import ZipFile
import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index('--')+1:]
packs = sorted(Path(args[0]).glob('*.zip'))
assert packs, 'Set GAME_OUTPUT before running blender-preview-test.cjs'


def read_model(path, expected):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if path.suffix == '.fbx':
        bpy.ops.import_scene.fbx(filepath=str(path), use_anim=False)
    else:
        bpy.ops.import_scene.gltf(filepath=str(path))
    bpy.context.view_layer.update()
    objects = list(bpy.context.scene.objects)
    assert all(o.type == 'MESH' and len(o.data.materials) for o in objects)
    assert len(objects) == expected
    return objects


with tempfile.TemporaryDirectory() as work:
    for pack in packs:
        with ZipFile(pack) as archive:
            assert archive.testzip() is None
            report = json.loads(archive.read('checks.json'))
            asset, = [name for name in archive.namelist() if name.endswith('.glb')]
            path = Path(work)/'test.glb'
            path.write_bytes(archive.read(asset))
            parts = read_model(path, len(report['parts']))
            assert sum(len(o.data.polygons) for o in parts) == report['triangles']
            points = [o.matrix_world @ v.co for o in parts for v in o.data.vertices]
            for i, size in enumerate(report['size']):
                axis = (0, 2, 1)[i]
                assert abs(max(p[axis] for p in points) - min(p[axis] for p in points) - size) < .001
            assert abs(min(p.z for p in points)) < .001
            print('PASS', pack.name, len(parts), 'meshes', report['triangles'], 'faces')
    if len(args)>1:
        folder = Path(args[1])
        data = json.loads((folder/'review.json').read_text())
        for file in ('scene.glb', 'scene.fbx'):
            objects = read_model(folder/file, data['objects'])
            assert sum(len(o.data.polygons) for o in objects) == data['triangles']
            print('PASS', file, data['objects'], 'meshes')
        assert 0 < data['visual']['final']['coverage'] < 1 and not data['visual']['final']['edge']
        print('PASS', data['visual'])
