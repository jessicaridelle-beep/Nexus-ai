/* Static game assets for the integrated editor and the single-file edition.
   Build from the evaluated pose. Never mutate the editable scene or run user code. */
(function(root){
'use strict';
const targets={
  Roblox:{label:'Roblox Studio',path:'Roblox/Model.glb',guide:'Use Import 3D in Studio. Preview the hierarchy and scale before importing. Check collision and anchoring, then try it in Play.'},
  Unity:{label:'Unity 6',path:'Assets/ORIVANE/Model.glb',guide:'Enable Unity glTFast in the project, then copy the model into a new Assets folder. Drag its imported prefab into a scene and check scale and colliders in Play Mode.'},
  Unreal:{label:'Unreal Engine 5',path:'Unreal/SM_Orivane.glb',guide:'Import the GLB with Interchange in the Content Browser. Check materials and scale in the static mesh editor. Add collision as needed before Play In Editor.'}
};
const round=x=>Number(x.toFixed(5));
function check(ok,text){if(!ok)throw Error(text);}
const tuple=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=100000);
function bounds(p){
  const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x);
  for(let i=0;i<p.length;i++){
    const j=i%3;min[j]=Math.min(min[j],p[i]);max[j]=Math.max(max[j],p[i]);
  }
  return {min,max};
}
// Intrinsic XYZ rotation, then translation. Bake reflections into winding as well.
function transform(o){
  const [a,b,c]=o.rotation.map(Math.cos),[d,e,f]=o.rotation.map(Math.sin);
  const out=new Float32Array(o.mesh.p.length);
  for(let i=0;i<out.length;i+=3){
    const x=o.mesh.p[i]*o.scale[0],y=o.mesh.p[i+1]*o.scale[1],z=o.mesh.p[i+2]*o.scale[2];
    const rx=c*x-f*y,ry=f*x+c*y,rz=b*z-e*rx;
    out[i]=o.position[0]+b*rx+e*z;
    out[i+1]=o.position[1]+a*ry-d*rz;
    out[i+2]=o.position[2]+d*ry+a*rz;
  }
  return out;
}
function inspect(objects){
  check(Array.isArray(objects)&&objects.length&&objects.length<=100,'Show 1–100 meshes.');
  let count=0,faces=0,dropped=0,hidden=0,pixels=0,bytes=0;
  const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x),warnings=[];
  const parts=objects.map((o,id)=>{
    const {mesh,material:m}=o;
    check(mesh&&m&&[o.position,o.rotation,o.scale].every(v=>tuple(v,3))&&o.scale.every(x=>Math.abs(x)>=.00001),'Invalid transform.');
    const {p,t,uv=[]}=mesh;
    check(Array.isArray(p)&&Array.isArray(t)&&p.length>=9&&p.length%3===0&&t.length>=3&&t.length%3===0,'Incomplete mesh.');
    count+=p.length/3;faces+=t.length/3;
    check(count<=120000&&faces<=200000,'Reduce the scene to 120k vertices and 200k triangles.');
    check(tuple(p,p.length)&&t.every(i=>Number.isInteger(i)&&i>=0&&i<p.length/3)&&tuple(uv,uv.length?2*p.length/3:0),'Check vertex coordinates, faces and UVs.');
    check([m.color,m.emission].every(x=>/^#[0-9a-f]{6}$/i.test(x))&&[m.opacity,m.roughness,m.metalness].every(x=>Number.isFinite(x)&&x>=0&&x<=1),'Check material colors and values.');
    const name=String(o.name||'Mesh').replace(/[^a-z0-9_-]+/gi,'_').slice(0,45)+'_'+(id+1);
    let png=null;
    if(m.texture){
      check(uv.length&&typeof m.texture==='string'&&m.texture.length<6100000&&/^data:image\/png;base64,/.test(m.texture),'Only embedded PNG textures with UVs can be packed.');
      png=Uint8Array.from(atob(m.texture.slice(22)),c=>c.charCodeAt(0));
      const view=new DataView(png.buffer);
      check(png.length>32&&view.getUint32(0)===0x89504e47&&view.getUint32(4)===0x0d0a1a0a&&view.getUint32(12)===0x49484452,'Invalid PNG texture.');
      const w=view.getUint32(16),h=view.getUint32(20);
      pixels+=w*h;bytes+=png.length;
      check(w&&h&&w<=2048&&h<=2048&&pixels<=8388608&&bytes<=4500000,'Reduce PNG sizes to 2048 px per side and 8 MP total.');
    }
    const position=transform(o),indices=[],normals=new Float32Array(p.length),reverse=o.scale.reduce((v,n)=>v*n,1)<0;
    for(let i=0;i<t.length;i+=3){
      const a=3*t[i],b=3*t[i+(reverse?2:1)],c=3*t[i+(reverse?1:2)];
      const x=position[b]-position[a],y=position[b+1]-position[a+1],z=position[b+2]-position[a+2];
      const u=position[c]-position[a],v=position[c+1]-position[a+1],w=position[c+2]-position[a+2];
      const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
      if(Math.hypot(nx,ny,nz)<1e-14){dropped++;continue;}
      for(const j of [a,b,c]){
        indices.push(j/3);normals[j]+=nx;normals[j+1]+=ny;normals[j+2]+=nz;
        for(let k=0;k<3;k++){
          min[k]=Math.min(min[k],position[j+k]);max[k]=Math.max(max[k],position[j+k]);
        }
      }
    }
    check(indices.length,'No usable triangles on '+name+'.');
    if(m.opacity===0)hidden++;
    for(let i=0;i<p.length;i+=3){
      const len=Math.hypot(normals[i],normals[i+1],normals[i+2]);
      if(len)for(let k=0;k<3;k++)normals[i+k]/=len;
      else normals[i+1]=1;
    }
    return {name,position,indices,normals:o.smooth?normals:null,material:m,png,uv};
  });
  if(min[1]<-.001)warnings.push('Geometry below floor.');
  if(min[1]>.001)warnings.push('Base floats above floor.');
  if(hidden)warnings.push(hidden+' fully transparent mesh(es).');
  if(dropped)warnings.push('Skipped '+dropped+' zero-area faces.');
  return {parts,warnings,triangles:faces-dropped,extent:max.map((x,i)=>round(x-min[i])),min,max,hidden};
}
function optionsFor(scene,target,{ground=false,opaque=false,simple=false}={}){
  check(Object.hasOwn(targets,target),'Choose a game engine.');
  const {min,max,parts,extent,triangles,warnings}=scene;
  const offset=ground?[-(min[0]+max[0])/2,-min[1],-(min[2]+max[2])/2]:[0,0,0];
  const notes=[...warnings];
  if(target==='Roblox'&&parts.some(p=>p.indices.length>30000))notes.push('Over 10k faces on a part. Consider splitting it for mobile play.');
  return {target,frame:0,triangles,size:extent,offset,opaque,simple,parts:parts.map(p=>({name:p.name,triangles:p.indices.length/3})),inputNotes:notes};
}
function rgb(hex){
  return hex.slice(1).match(/../g).map(c=>{
    const v=parseInt(c,16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  });
}
// glTF 2.0 requires aligned buffer views, Y up, linear base colors and top-left UVs.
function binary(scene,report){
  const doc={asset:{version:'2.0',generator:'ORIVANE Studio'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],buffers:[],bufferViews:[],accessors:[]};
  const chunks=[];let size=0;
  function view(array){
    const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);
    const id=doc.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length})-1;
    chunks.push([size,bytes]);size+=Math.ceil(bytes.length/4)*4;return id;
  }
  function accessor(array,type,other={}){
    const width={SCALAR:1,VEC2:2,VEC3:3}[type];
    return doc.accessors.push({bufferView:view(array),componentType:array instanceof Float32Array?5126:5125,count:array.length/width,type,...other})-1;
  }
  for(const [id,p] of scene.parts.entries()){
    const points=p.position.map((x,i)=>x+report.offset[i%3]);
    const attrs={POSITION:accessor(points,'VEC3',bounds(points))};
    if(p.normals&&!report.simple)attrs.NORMAL=accessor(p.normals,'VEC3');
    if(p.uv.length)attrs.TEXCOORD_0=accessor(Float32Array.from(p.uv,(v,i)=>i%2?1-v:v),'VEC2');
    const m=p.material,alpha=report.opaque&&m.opacity===0?1:m.opacity;
    const surface={baseColorFactor:[...rgb(m.color),alpha],roughnessFactor:report.simple?1:m.roughness,metallicFactor:report.simple?0:m.metalness};
    if(p.png&&!report.simple){
      const source=(doc.images??=[]).push({bufferView:view(p.png),mimeType:'image/png'})-1;
      surface.baseColorTexture={index:(doc.textures??=[]).push({source})-1};
    }
    doc.materials.push({name:p.name,pbrMetallicRoughness:surface,emissiveFactor:report.simple?[0,0,0]:rgb(m.emission),alphaMode:alpha<1?'BLEND':'OPAQUE',doubleSided:true});
    doc.meshes.push({name:p.name,primitives:[{attributes:attrs,indices:accessor(Uint32Array.from(p.indices),'SCALAR'),material:id}]});
    doc.nodes.push({mesh:id,name:p.name});doc.scenes[0].nodes.push(id);
  }
  doc.buffers.push({byteLength:size});
  const json=new TextEncoder().encode(JSON.stringify(doc)),length=Math.ceil(json.length/4)*4;
  const out=new Uint8Array(28+length+size),header=new DataView(out.buffer);
  [0x46546c67,2,out.length,length,0x4e4f534a].forEach((value,i)=>header.setUint32(i*4,value,true));
  out.fill(32,20,20+length);out.set(json,20);
  header.setUint32(20+length,size,true);header.setUint32(24+length,0x004e4942,true);
  for(const [offset,data] of chunks)out.set(data,28+length+offset);
  return out;
}
function pack(scene,target,options){
  const report=optionsFor(scene,target,options),profile=targets[target];
  const readme=['ORIVANE • '+profile.label,profile.path,profile.guide,
    'Static pose at frame zero. Y up. Units follow the source scene. Check the imported scale.',
    'Test orientation, materials and touch performance on your target device. The included report describes pre-export checks only.'].join('\n\n');
  return new Map([[profile.path,binary(scene,report)],['README.txt',readme],['checks.json',JSON.stringify(report,null,2)]]);
}
root.OrivaneGameKit=Object.freeze({inspect,optionsFor,binary,pack,targets});
})(globalThis);
