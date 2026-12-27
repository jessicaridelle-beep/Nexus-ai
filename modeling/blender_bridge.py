"""ORIVANE 3D Studio. Run with Python 3.10+ on the computer running Blender 4.3+.

  python blender_bridge.py                         # pair this browser with this PC
  python blender_bridge.py scene.json --out MyModel # offline workflow, new folder

Only this fixed, local file runs inside a clean Blender process. A request is data.
"""
import argparse
import base64
import json
import math
import os
from pathlib import Path
import re
import secrets
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer, ThreadingHTTPServer

LIMIT = 10_000_000
HOST = '127.0.0.1:8769'
ORIGIN = 'https://jessicaridelle-beep.github.io'
FILES = ('preview.png', 'scene.glb', 'scene.blend', 'scene.fbx')


def require(ok, message='Invalid scene data.'):
    if not ok:
        raise ValueError(message)


def number(x, cap=100000):
    return type(x) in (int, float) and -cap <= x <= cap and math.isfinite(x)


def validate(scene):
    require(isinstance(scene, dict) and scene.get('format') == 'orivane-mesh-1')
    items = scene.get('objects')
    require(isinstance(items, list) and 1 <= len(items) <= 100, 'Choose 1–100 visible meshes.')
    verts = triangles = textures = pixels = 0
    for o in items:
        require(isinstance(o, dict) and isinstance(o.get('name'), str) and 0 < len(o['name']) <= 150)
        require(o['name'].isprintable() and type(o.get('smooth')) is bool)
        for key in ('position', 'rotation', 'scale'):
            v = o.get(key)
            require(isinstance(v, list) and len(v) == 3 and all(number(x) for x in v), 'Invalid transform.')
        require(all(abs(x) >= .00001 for x in o['scale']), 'Zero scale on an object.')
        m = o.get('mesh')
        require(isinstance(m, dict))
        p, t, uv = m.get('p'), m.get('t'), m.get('uv', [])
        require(isinstance(p, list) and len(p) >= 9 and len(p) % 3 == 0 and all(map(number, p)), 'Invalid vertices.')
        require(isinstance(t, list) and len(t) >= 3 and len(t) % 3 == 0 and
                all(type(x) is int and 0 <= x < len(p)//3 for x in t), 'Invalid triangles.')
        require(isinstance(uv, list) and len(uv) in (0, len(p)//3*2) and all(map(number, uv)), 'Invalid UVs.')
        verts += len(p)//3
        triangles += len(t)//3
        require(verts <= 120000 and triangles <= 200000, 'Reduce the scene to 120k vertices and 200k triangles.')
        mat = o.get('material')
        require(isinstance(mat, dict))
        for key in ('color', 'emission'):
            require(isinstance(mat.get(key), str) and re.fullmatch('#[a-fA-F0-9]{6}', mat[key]), 'Invalid color.')
        for key in ('roughness', 'metalness', 'opacity'):
            require(number(mat.get(key), 1) and mat[key] >= 0, 'Invalid material.')
        if 'texture' in mat:
            data = mat['texture']
            require(uv and isinstance(data, str) and data.startswith('data:image/png;base64,'),
                    'Textures require UVs and an embedded PNG.')
            raw = base64.b64decode(data.split(',', 1)[1], validate=True)
            require(len(raw) > 32 and raw[:16] == b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR', 'Invalid PNG.')
            w, h = struct.unpack('>II', raw[16:24])
            pixels += w*h
            textures += len(raw)
            require(0 < w <= 2048 and 0 < h <= 2048 and pixels <= 8388608 and textures <= 4500000,
                    'Use smaller PNG textures (2048 px per side, 8 MP total).')
    return {'objects': len(items), 'vertices': verts, 'triangles': triangles}


def rgba(hex_value):
    def linear(c):
        s = c/255
        return s/12.92 if s <= .04045 else ((s+.055)/1.055)**2.4
    return tuple(linear(c) for c in bytes.fromhex(hex_value[1:])) + (1.0,)


def footprint(width, height, rgba_pixels):
    """Measure actual alpha, ignoring the barely visible antialias fringe."""
    x0, y0, x1, y1, count = width, height, -1, -1, 0
    for i in range(width * height):
        if rgba_pixels[4*i+3] < .02:
            continue
        x, y = i % width, i // width
        x0, x1 = min(x0, x), max(x1, x)
        y0, y1 = min(y0, y), max(y1, y)
        count += 1
    if not count:
        return {'coverage': 0, 'edge': False, 'bounds': None, 'span': 0}
    return {'coverage': round(count/(width*height), 5), 'bounds': [x0, y0, x1, y1],
            'edge': min(x0, y0, width-1-x1, height-1-y1) < 3,
            'span': round(max((x1-x0+1)/width, (y1-y0+1)/height), 5)}


def build(data, folder):
    import bpy
    from mathutils import Matrix, Vector
    stats = validate(data)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    warnings = []
    # Studio uses Y up and intrinsic XYZ Euler rotations. Bake the axis change
    # into the local mesh and conjugate the rotation so editing stays intuitive.
    axis = Matrix.Rotation(math.pi/2, 3, 'X')
    for index, o in enumerate(data['objects']):
        name, spec, mat = o['name'], o['mesh'], o['material']
        p, t, uv = spec['p'], spec['t'], spec.get('uv')
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(x, -z, y) for x,y,z in zip(*[iter(p)]*3)], [],
                         list(zip(*[iter(t)]*3)))
        if mesh.validate(verbose=False):
            warnings.append('Cleaned invalid faces on ' + name)
        require(mesh.polygons, 'No usable faces on ' + name)
        mesh.update()
        if uv:
            layer = mesh.uv_layers.new(name='UVMap')
            for loop in mesh.loops:
                start = 2*loop.vertex_index
                layer.data[loop.index].uv = uv[start:start+2]
        for poly in mesh.polygons:
            poly.use_smooth = o['smooth']
        obj = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(obj)
        obj.location = axis @ Vector(o['position'])
        x, y, z = o['scale']
        obj.scale = x, z, y
        rot = Matrix.Identity(3)
        for a, angle in zip('XYZ', o['rotation']):
            rot = rot @ Matrix.Rotation(angle, 3, a)
        obj.rotation_euler = (axis @ rot @ axis.transposed()).to_euler()
        material = bpy.data.materials.new(name + ' surface')
        material.use_nodes = True
        shader = material.node_tree.nodes.get('Principled BSDF')
        material.diffuse_color = rgba(mat['color'])[:3] + (mat['opacity'],)
        for prop, val in [('Base Color', rgba(mat['color'])), ('Emission Color', rgba(mat['emission'])),
                          ('Emission Strength', 1), ('Metallic', mat['metalness']),
                          ('Roughness', mat['roughness']), ('Alpha', mat['opacity'])]:
            shader.inputs[prop].default_value = val
        if 'texture' in mat:
            path = folder / f'color-{index}.png'
            path.write_bytes(base64.b64decode(mat['texture'].split(',', 1)[1]))
            image = bpy.data.images.load(str(path))
            require(image.size[0] > 0, 'Could not read PNG.')
            image.pack()
            image.filepath = '//' + path.name
            path.unlink()
            texture = material.node_tree.nodes.new('ShaderNodeTexImage')
            texture.image = image
            color = texture.outputs['Color']
            if mat['color'].lower() != '#ffffff':
                tint = material.node_tree.nodes.new('ShaderNodeMixRGB')
                tint.blend_type = 'MULTIPLY'
                tint.inputs[0].default_value = 1
                tint.inputs[2].default_value = rgba(mat['color'])
                material.node_tree.links.new(color, tint.inputs[1])
                color = tint.outputs[0]
                warnings.append('Check texture tint in the GLB for ' + name)
            material.node_tree.links.new(color, shader.inputs['Base Color'])
        mesh.materials.append(material)
    bpy.context.view_layer.update()
    corners = [o.matrix_world @ Vector(p) for o in scene.objects for p in o.bound_box]
    low = Vector(tuple(min(p[i] for p in corners) for i in range(3)))
    high = Vector(tuple(max(p[i] for p in corners) for i in range(3)))
    mid = (low+high)/2
    span = max(.01, max(high-low))
    if low.z < -.01:
        warnings.append('Parts extend below the studio floor. Check the vertical position.')
    if all(o['material']['opacity'] == 0 for o in data['objects']):
        warnings.append('Every surface is transparent. Raise opacity to see the model.')
    bpy.ops.export_scene.gltf(filepath=str(folder/'scene.glb'), export_format='GLB', export_animations=False)
    bpy.ops.export_scene.fbx(filepath=str(folder/'scene.fbx'), object_types={'MESH'},
                             axis_forward='-Z', axis_up='Y', bake_anim=False, add_leaf_bones=False,
                             path_mode='COPY', embed_textures=True)
    # Keep the camera and lights out of exported game assets.
    world = scene.world = bpy.data.worlds.new('Studio')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (.043,.041,.066,1)
    world.node_tree.nodes['Background'].inputs[1].default_value = .7
    def place(kind, loc):
        obj = bpy.data.objects.new(kind.name, kind)
        scene.collection.objects.link(obj)
        obj.location = mid + Vector(loc)*span
        obj.rotation_euler = (mid-obj.location).to_track_quat('-Z','Y').to_euler()
        return obj
    for label, loc, rgb, watts in [('Key', (-.9,-1.1,1.5),(1,.92,.82),55),
                                    ('Fill', (1,-.5,.5),(.64,.81,1),22),
                                    ('Rim', (.2,1,.9),(.82,.7,1),78)]:
        light = bpy.data.lights.new(label,'AREA')
        light.size, light.color, light.energy = 1.25*span, rgb, watts*span*span
        place(light, loc)
    cam = bpy.data.cameras.new('Studio view')
    scene.camera = place(cam, (1.45,-2.6,1.05))
    cam.type = 'ORTHO'
    cam.clip_start, cam.clip_end = span*.001, span*10
    bpy.context.view_layer.update()
    local = [scene.camera.matrix_world.inverted() @ c for c in corners]
    cam.ortho_scale = max(.01, 2.25*max(max(abs(c.x),abs(c.y)*1.5) for c in local))
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples, scene.cycles.max_bounces = 16, 3
    try:
        from _cycles import with_openimagedenoise
        scene.cycles.use_denoising = bool(with_openimagedenoise)
    except ImportError:
        scene.cycles.use_denoising = False
    scene.render.resolution_x, scene.render.resolution_y = 720, 480
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    # Inspect rendered pixels, including transparent objects and rotated meshes.
    # A single bounded camera correction never moves the user's geometry.
    import array
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.filepath = str(folder/'preview.png')
    def render_and_measure():
        bpy.ops.render.render(write_still=True)
        image = bpy.data.images.load(str(folder/'preview.png'), check_existing=False)
        try:
            pixels = array.array('f', [0]) * len(image.pixels)
            image.pixels.foreach_get(pixels)
            return footprint(*image.size, pixels)
        finally:
            bpy.data.images.remove(image)
    first = final = render_and_measure()
    if first['edge'] or (first['bounds'] and first['span'] < .64):
        if first['edge']:
            cam.ortho_scale *= 1.18
        else:
            x0, y0, x1, y1 = first['bounds']
            shift = Vector(((x0+x1+1)/2-360, (y0+y1+1)/2-240, 0)) * (cam.ortho_scale/720)
            scene.camera.location += scene.camera.rotation_euler.to_matrix() @ shift
            cam.ortho_scale *= max(.4, first['span']/.81)
        final = render_and_measure()
    if not final['bounds']:
        warnings.append('No visible pixels. Check opacity and face orientation.')
    elif final['edge']:
        warnings.append('The preview still touches the frame. Check framing in Blender.')
    stats['visual'] = {'initial': first, 'final': final, 'adjusted': first is not final}
    scene.render.filepath = '//preview.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'scene.blend'), compress=True)
    stats.update(warnings=warnings[:12], blender=bpy.app.version_string,
                 triangles=sum(len(o.data.polygons) for o in scene.objects if o.type == 'MESH'))
    (folder/'review.json').write_text(json.dumps(stats), encoding='utf8')


def run_job(raw, exe, folder):
    require(0 < len(raw) <= LIMIT, 'Scene size must be below 10 MB.')
    validate(json.loads(raw))
    source = folder/'input.json'
    source.write_bytes(raw)
    start = time.monotonic()
    try:
        subprocess.run([exe, '--background', '--factory-startup', '--disable-autoexec', '--threads', '4',
                        '--python-exit-code', '1', '--python', str(Path(__file__).resolve()), '--',
                        str(source)], check=True, timeout=120, cwd=folder, stdout=subprocess.DEVNULL)
    finally:
        source.unlink(missing_ok=True)
    require(all((folder/f).stat().st_size > 0 for f in FILES), 'Missing Blender output.')
    stats = json.loads((folder/'review.json').read_text(encoding='utf8'))
    stats['seconds'] = round(time.monotonic()-start, 2)
    (folder/'review.json').write_text(json.dumps(stats, indent=2), encoding='utf8')
    return stats


class Bridge(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def reply(self, status, value):
        data = json.dumps(value).encode()
        self.send_response(status)
        if self.headers.get('Origin') == self.server.origin:
            self.send_header('Access-Control-Allow-Origin', self.server.origin)
            self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type, X-Orivane-Pair')
            self.send_header('Access-Control-Allow-Private-Network','true')
        self.send_header('Content-Type','application/json')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def valid(self):
        return (self.path == '/render' and self.headers.get('Host') == HOST
                and self.headers.get('Origin') == self.server.origin)

    def do_OPTIONS(self):
        self.reply(200 if self.valid() else 403, {})

    def do_POST(self):
        if not self.valid() or not secrets.compare_digest(
                self.headers.get('X-Orivane-Pair','').encode(), self.server.pair.encode()):
            return self.reply(403, {'error':'Check the pairing code in the PC terminal.'})
        try:
            size = int(self.headers.get('Content-Length','0'))
            require(self.headers.get_content_type() == 'application/json' and 0 < size <= LIMIT,
                    'Expected a scene up to 10 MB.')
            raw = self.rfile.read(size)
            with tempfile.TemporaryDirectory(prefix='orivane-') as tmp:
                folder = Path(tmp)
                stats = run_job(raw, self.server.exe, folder)
                require(sum((folder/f).stat().st_size for f in FILES) < 48_000_000,
                        'Output too large. Try offline conversion.')
                results = {f:base64.b64encode((folder/f).read_bytes()).decode() for f in FILES}
            self.reply(200, {'stats':stats,'files':results})
        except (ValueError, RecursionError, UnicodeError) as e:
            self.reply(400, {'error':str(e)[:140]})
        except (OSError, subprocess.SubprocessError):
            self.reply(500, {'error':'Blender could not finish. Check the installation or simplify this scene.'})


class LocalServer(HTTPServer):
    def get_request(self):
        connection, address = super().get_request()
        connection.settimeout(12)
        return connection, address


class Studio(BaseHTTPRequestHandler):
    """Serve the built-in local editor only, without a directory listing."""
    root = Path(__file__).resolve().parents[1]
    allowed = {'.js':'text/javascript', '.css':'text/css', '.html':'text/html',
               '.svg':'image/svg+xml', '.json':'application/json', '.py':'text/plain'}

    def log_message(self, *_):
        pass

    def do_GET(self):
        name = self.path.split('?',1)[0]
        if name == '/':
            name = '/index.html'
        path = self.root / name[1:]
        if (self.headers.get('Host') != '127.0.0.1:8812'
            or not re.fullmatch(r'/(?:(?:modeling|agent)/)?[A-Za-z0-9_-]+\.(?:js|css|svg|json|html|py)', name)
            or (path.suffix == '.py' and name != '/modeling/blender_bridge.py')
            or path.resolve().parent not in (self.root, self.root / 'modeling', self.root / 'agent')
            or path.is_symlink() or not path.is_file()):
            self.send_error(404)
            return
        data = path.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', self.allowed[path.suffix]+'; charset=utf-8')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('scene', nargs='?', type=Path)
    parser.add_argument('--out', type=Path)
    parser.add_argument('--blender', type=Path)
    parser.add_argument('--origin', default=ORIGIN)
    parser.add_argument('--studio', action='store_true', help='Open the editor from a local ORIVANE checkout.')
    opts = parser.parse_args()
    if opts.studio:
        require(not opts.scene and (Studio.root/'modeling'/'index.html').is_file(),
                'Use --studio from the extracted Nexus-ai project.')
        opts.origin = 'http://127.0.0.1:8812'
    exe = opts.blender or shutil.which('blender')
    if not exe and os.name == 'nt':
        base = Path(os.environ.get('ProgramFiles',r'C:\Program Files'))
        exe = next(iter(sorted(base.glob('Blender Foundation/Blender */blender.exe'),reverse=True)), None)
    require(exe and Path(exe).is_file(), 'Install Blender or set --blender to its full path.')
    exe = str(Path(exe).resolve())
    if opts.scene:
        require(opts.scene.stat().st_size <= LIMIT and opts.out, 'Use a scene up to 10 MB and a new --out folder.')
        folder = opts.out.resolve()
        folder.mkdir(exist_ok=False)
        print(run_job(opts.scene.read_bytes(), exe, folder))
        return
    require(opts.origin == ORIGIN or re.fullmatch(r'http://(127\.0\.0\.1|localhost):\d{2,5}', opts.origin),
            'Choose the ORIVANE origin or a local development origin.')
    with LocalServer(('127.0.0.1',8769), Bridge) as server:
        server.exe, server.origin, server.pair = exe, opts.origin, secrets.token_hex(8)
        print('ORIVANE 3D Studio on', opts.origin, '· Pairing code:', server.pair, flush=True)
        print('Scene data stays on this PC. Press Ctrl+C to stop.', flush=True)
        if opts.studio:
            with ThreadingHTTPServer(('127.0.0.1',8812), Studio) as site:
                threading.Thread(target=site.serve_forever,daemon=True).start()
                url = opts.origin+'/?studio=3d'
                print('Open', url, flush=True)
                try:
                    webbrowser.open(url)
                    server.serve_forever()
                finally:
                    site.shutdown()
        else:
            server.serve_forever()


if __name__ == '__main__':
    if 'bpy' in sys.modules and '--' in sys.argv:
        source = Path(sys.argv[sys.argv.index('--')+1])
        build(json.loads(source.read_bytes()), source.parent)
    else:
        try:
            main()
        except KeyboardInterrupt:
            pass
        except (ValueError, OSError, subprocess.SubprocessError) as e:
            sys.exit(str(e))
