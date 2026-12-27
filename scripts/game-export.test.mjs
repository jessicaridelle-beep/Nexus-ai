import test from 'node:test'
import assert from 'node:assert/strict'
import '../modeling/game-kit.js'
import '../modeling/protocol.js'
import '../guardian.js'
import '../connect.js'
import '../project-kit.js'

const K=globalThis.OrivaneGameKit,P=globalThis.OrivaneProjects,commands=globalThis.Orivane3DProtocol
const triangle=()=>({name:'../../Path',smooth:true,position:[1,-4,2],rotation:[0,0,Math.PI/2],scale:[1,2,-1],
 mesh:{p:[0,0,0,1,0,0,0,1,0],t:[0,1,2],uv:[0,0,1,0,0,1]},
 material:{color:'#ffffff',emission:'#000000',roughness:.2,metalness:.3,opacity:0}})
function unpack(bin){
 const view=new DataView(bin.buffer),size=view.getUint32(12,true)
 assert.equal(view.getUint32(0,true),0x46546c67)
 assert.equal(view.getUint32(8,true),bin.length)
 const data=JSON.parse(new TextDecoder().decode(bin.slice(20,20+size)))
 assert.equal(data.buffers[0].byteLength,bin.length-28-size)
 for(const v of data.bufferViews){assert.equal(v.byteOffset%4,0);assert.ok(v.byteOffset+v.byteLength<=data.buffers[0].byteLength)}
 return data
}
test('Game kit bakes XYZ rotation, scale and winding and corrects only the exported copy',()=>{
 const o=triangle(),before=structuredClone(o),scene=K.inspect([o])
 assert.deepEqual(scene.extent,[2,1,0])
 assert.deepEqual(scene.parts[0].indices,[0,2,1])
 for(const target of Object.keys(K.targets)){
  const files=K.pack(scene,target,{ground:true,opaque:true})
  const glb=unpack(files.get(K.targets[target].path)),mesh=glb.meshes[0]
  assert.deepEqual(glb.accessors[mesh.primitives[0].attributes.POSITION].min,[-1,0,0])
  assert.equal(glb.materials[0].pbrMetallicRoughness.baseColorFactor[3],1)
  assert.equal(JSON.parse(files.get('checks.json')).target,target)
  assert.ok(!mesh.name.includes('..'))
 }
 assert.deepEqual(o,before)
})
test('Mobile style strips texture and metal from the GLB and preserves the original surface',()=>{
 const o=triangle()
 o.material.texture='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='
 const scene=K.inspect([o])
 for(const simple of [true,false]){
  const glb=unpack(K.pack(scene,'Roblox',{simple}).get('Roblox/Model.glb'))
  assert.equal(glb.images?.length??0,simple?0:1)
  assert.equal(glb.materials[0].pbrMetallicRoughness.metallicFactor,simple?0:.3)
 }
})
test('Empty, offsite, malformed, collapsed or oversized data cannot become game assets',()=>{
 assert.throws(()=>K.inspect([]));assert.throws(()=>K.inspect(Array(101).fill(triangle())))
 for(const change of [o=>o.mesh.t.push(9,8,7),o=>o.scale[2]=0,o=>o.mesh.p[0]=NaN,o=>o.mesh.uv.pop(),
  o=>o.mesh.t=[0,0,1],o=>o.material.texture='https://invalid.test/a.png',o=>o.material.opacity=9]){
  const o=triangle();change(o);assert.throws(()=>K.inspect([o]))
 }
 const o=triangle();o.mesh.t.push(0,0,1);const scene=K.inspect([o])
 assert.equal(scene.triangles,1);assert.throws(()=>K.pack(scene,'constructor',{}))
})
test('Short scene commands retain scale, angle, texture and opacity bounds',()=>{
 assert.deepEqual(commands.parseLocal('Rotate selected to 45, -90, 0').steps[0].props.rotation,[45,-90,0])
 assert.equal(commands.parseLocal('Texture Sky with blueprint grid').steps[0].texture,'Blueprint grid')
 assert.equal(commands.parseLocal('Set Sky metalness to 55%').steps[0].props.metalness,.55)
 assert.throws(()=>commands.parseLocal('Scale Sky to 1, 0, 1'))
 assert.throws(()=>commands.parseLocal('Set Sky opacity to 101%'))
})
test('Forge infers one platform, ignores conflicting names and checks entry files',()=>{
 for(const [text,engine] of [['Unity 6 runner','Unity'],['UE5 city','Unreal'],['roblxo game','Roblox'],['web app','Web'],
  ['unity and roblox',null],['not Roblox',null],['community chat',null]])assert.equal(P.targetFromBrief(text),engine)
 for(const key of Object.keys(P.platforms))assert.deepEqual(P.preflight(P.starter('Alpha','hello',key),key),[])
 assert.match(P.preflight(new Map([['Assets/A.cs','class Wrong : MonoBehaviour {}']]),'Unity').join(),/Wrong.cs/)
 assert.match(P.preflight(new Map([['src/a.cpp','int x;']]),'Unreal').join(),/header/)
})
