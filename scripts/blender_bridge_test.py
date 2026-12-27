"""Run from the repository root with python scripts/blender_bridge_test.py."""
import http.client
from pathlib import Path
import sys
import threading
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'modeling'))
import blender_bridge as bridge


def triangle():
    return {'format':'orivane-mesh-1', 'objects':[{
        'name':'Triangle','position':[0,0,0],'rotation':[0,0,0],'scale':[1,1,1],
        'mesh':{'p':[0,1,0, 0,0,0, 1,0,0],'t':[0,1,2]},'smooth':False,
        'material':{'color':'#ffffff','emission':'#000000','roughness':.2,'metalness':0,'opacity':1}}]}


class BlenderTests(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(bridge.validate(triangle()),dict(objects=1,vertices=3,triangles=1))

    def test_invalid_scene(self):
        for update in [{'position':[0,float('nan'),1]},{'scale':[0,1,1]}, {'rotation':[True,1,0]},
                       {'name':''},{'smooth':'yes'}]:
            data=triangle()
            data['objects'][0].update(update)
            with self.assertRaises(ValueError):
                bridge.validate(data)
        for update in [{'uv':[0,1]},{'t':[0,1,3]},{'p':[0,1]}]:
            data=triangle()
            data['objects'][0]['mesh'].update(update)
            with self.assertRaises(ValueError):
                bridge.validate(data)
        data=triangle()
        data['objects'][0]['material']['texture']='external.png'
        with self.assertRaises(ValueError):
            bridge.validate(data)

    def test_render_coverage(self):
        pixels = [0.0] * (20 * 10 * 4)
        self.assertIsNone(bridge.footprint(20, 10, pixels)['bounds'])
        pixels[(5*20+7)*4+3] = 1
        stats = bridge.footprint(20, 10, pixels)
        self.assertEqual(stats['bounds'], [7, 5, 7, 5])
        self.assertFalse(stats['edge'])
        pixels[3] = .5
        self.assertTrue(bridge.footprint(20, 10, pixels)['edge'])

    def test_pairing_contract(self):
        with bridge.LocalServer(('127.0.0.1',0),bridge.Bridge) as server:
            server.origin,server.pair=bridge.ORIGIN,'test-pair'
            server.exe='unused-in-validation'
            thread=threading.Thread(target=server.serve_forever,daemon=True)
            thread.start()
            try:
                for origin,pair,expected in [(server.origin,'',403),('https://example.org',server.pair,403),
                                             (server.origin,server.pair,400)]:
                    conn=http.client.HTTPConnection(*server.server_address,timeout=2)
                    conn.request('POST','/render',b'{}',{'Host':bridge.HOST,'Origin':origin,
                                 'Content-Type':'application/json','X-Orivane-Pair':pair})
                    response=conn.getresponse()
                    self.assertEqual(response.status,expected)
                    self.assertEqual(response.getheader('Access-Control-Allow-Origin'),
                                     origin if origin==server.origin else None)
                    conn.close()
            finally:
                server.shutdown()
                thread.join()


if __name__=='__main__':
    unittest.main()
