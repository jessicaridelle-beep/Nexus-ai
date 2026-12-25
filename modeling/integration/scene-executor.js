import './protocol.js';
import {clone,defaults,evaluated,identity,newObject,subdivide,validateProject,unwrap,sampleKeys} from './model.js';
const {validate,describe,channel}=globalThis.Orivane3DProtocol;
const materialKeys=['color','emission','opacity','metalness','roughness'];
const transformKeys=['position','scale','rotation'];
const toRadians=values=>values.map(n=>n*Math.PI/180);
function resolve(objects,name,selected){
  if(name==='@selection'){
    const object=objects.find(o=>o.id===selected);
    if(!object)throw Error('Select an object in 3D Studio first.');
    return object;
  }
  const exactId=objects.find(o=>o.id===name);
  if(exactId)return exactId;
  const matches=objects.filter(o=>o.name.toLocaleLowerCase()===name.toLocaleLowerCase());
  if(matches.length!==1)throw Error(matches.length?'Several objects are named '+name+'. Use the object ID.':'No object named '+name+'.');
  return matches[0];
}
function assign(project,o,props){
  for(const [key,value] of Object.entries(props)){
    if(key==='rotation')o.rotation=toRadians(value);
    else if(materialKeys.includes(key))o.material[key]=value;
    else o[key]=clone(value);
  }
  if(o.body==='player'){
    if(o.role&&o.role!=='None')throw Error('A player object cannot also be a Play trigger.');
    for(const item of project.objects)if(item!==o&&item.body==='player')item.body='dynamic';
  }
  if(o.role==='Collectible'&&o.body!=='off')throw Error('Collectibles must have physics body set to off.');
}
function custom(name,mesh){
  return {id:identity(),name,kind:'Custom mesh',mesh:unwrap({p:mesh.vertices.flat(),t:mesh.triangles.flat()},'z'),
    position:[0,1,0],rotation:[0,0,0],scale:[1,1,1],material:{...defaults},smooth:false,modifiers:[],keys:[],visible:true,body:'off'};
}
function freshName(objects,name){
  if(name==='@selection'||objects.some(o=>o.name.toLowerCase()===name.toLowerCase()))throw Error('Choose a unique new object name. '+name+' is unavailable.');
}
function textureData(name){
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d');ctx.fillStyle=name==='Blueprint grid'?'#215185':'#f8f6ff';ctx.fillRect(0,0,256,256);
  if(name==='Checkerboard'){
    ctx.fillStyle='#403359';
    for(let i=0;i<8;i++)for(let j=0;j<8;j++)if((i+j)%2===0)ctx.fillRect(i*32,j*32,32,32);
  }else if(name==='Pinstripes'){
    ctx.fillStyle='#493769';for(let i=0;i<256;i+=16)ctx.fillRect(i,0,4,256);
  }else{
    for(let i=0;i<=256;i+=8){
      ctx.strokeStyle=i%32===0?'#99daff':'#4a82aa';ctx.beginPath();
      ctx.moveTo(i,0);ctx.lineTo(i,256);ctx.moveTo(0,i);ctx.lineTo(256,i);ctx.stroke();
    }
  }
  return c.toDataURL('image/png');
}
function motion(object,type,duration){
  const start=Object.fromEntries(transformKeys.map(k=>[k,object[k].slice()])),mid=clone(start),end=clone(start);
  const stamp=(time,p)=>({time,...p,ease:type==='Spin'||type==='Orbit'?'linear':'smooth'});
  if(type==='Spin'){mid.rotation[1]+=Math.PI;end.rotation[1]+=Math.PI*2;}
  if(type==='Float')mid.position[1]+=1.7;
  if(type==='Pulse')mid.scale=mid.scale.map(s=>s*1.25);
  if(type!=='Orbit')return [stamp(0,start),stamp(duration/2,mid),stamp(duration,end)];
  return Array.from({length:25},(_,i)=>{
    const angle=i*Math.PI/12,r=1.6;
    return stamp(duration*i/24,{...clone(start),position:[start.position[0]+r*(Math.cos(angle)-1),start.position[1],start.position[2]+r*Math.sin(angle)]});
  });
}
export function runScenePlan(source,selection,input,{makeTexture=textureData}={}){
  const project=clone(source),steps=validate(input);
  let selected=selection;
  const audit=[];
  for(const step of steps){
    try{
      const {op,name}=step;
      let object;
      if(op==='add'||op==='add_mesh'){
        freshName(project.objects,name);
        object=op==='add'?newObject(step.shape,name):custom(name,step.mesh);
        assign(project,object,step.props);
        if(!object.mesh.t.length)throw Error('Created mesh has no triangles.');
        project.objects.push(object);selected=object.id;
      }else{
        object=resolve(project.objects,name,selected);
        if(op==='update'){
          if(!Object.keys(step.props).length)throw Error('Provide at least one property to change.');
          assign(project,object,step.props);
        }else if(op==='duplicate'){
          freshName(project.objects,step.newName);
          const copy=clone(object);copy.id=identity();copy.name=step.newName;
          if(copy.body==='player')copy.body='dynamic';
          if(!step.props.position){copy.position[0]+=1.7;for(const k of copy.keys)k.position[0]+=1.7;}
          assign(project,copy,step.props);
          project.objects.push(copy);object=copy;selected=copy.id;
        }else if(op==='delete'){
          project.objects=project.objects.filter(o=>o!==object);
          if(selected===object.id)selected=project.objects[0]?.id??null;
        }else if(op==='subdivide'){
          if(!object.mesh.t.length)throw Error('There are no faces to subdivide.');
          object.mesh=subdivide(object.mesh);
        }else if(op==='modifier'){
          if(object.modifiers.length>=4)throw Error('This object already has four live modifiers.');
          evaluated({...object,modifiers:[...object.modifiers,step.modifier]});
          object.modifiers.push(step.modifier);
        }else if(op==='texture'){
          if(object.mesh.uv?.length!==object.mesh.p.length/3*2)object.mesh=unwrap(clone(object.mesh),'z');
          object.material.texture=makeTexture(step.texture);object.material.color='#ffffff';
        }else if(op==='animate'){
          if(object.keys.length&&!step.replace)throw Error(object.name+' has keyframes already. Ask to replace the animation explicitly.');
          object.keys=motion(object,step.motion,project.duration);
        }else if(op==='keyframe'){
          if(step.time>project.duration)throw Error('The keyframe is beyond the '+project.duration+'s timeline.');
          const pose=sampleKeys(object.keys,step.time)??object;
          const frame={time:step.time,ease:step.ease};
          for(const k of transformKeys)frame[k]=step.props[k]?(k==='rotation'?toRadians(step.props[k]):step.props[k].slice()):pose[k].slice();
          object.keys=object.keys.filter(k=>Math.abs(k.time-step.time)>.0001);
          object.keys.push(frame);object.keys.sort((a,b)=>a.time-b.time);
        }
      }
      audit.push({operation:describe(step),id:object.id,name:object.name,removed:op==='delete'});
    }catch(error){throw Error('Step '+(audit.length+1)+' · '+error.message);}
  }
  validateProject(project);
  if(JSON.stringify(source)===JSON.stringify(project))throw Error('The steps did not change the scene.');
  return {project,selected,audit};
}

const rounded=values=>values.map(x=>Number(x.toFixed(3)));
export function summarizeScene(project,selected,revision){
  const ordered=project.objects.slice().sort((a,b)=>Number(b.id===selected)-Number(a.id===selected));
  return {title:project.title,objectCount:ordered.length,duration:project.duration,selected,revision,
    objects:ordered.slice(0,18).map(o=>({id:o.id,name:o.name,shape:o.kind,position:rounded(o.position),rotation:rounded(o.rotation.map(n=>n*180/Math.PI)),
      scale:rounded(o.scale),color:o.material.color,visible:o.visible,triangles:o.mesh.t.length/3,keys:o.keys.length}))};
}

export function startSceneBridge(api){
  const token=new URLSearchParams(location.hash.slice(1)).get('orivaneBridge');
  if(parent===window||!token||!/^[-a-z\d]{16,72}$/i.test(token))return;
  function post(message){parent.postMessage({channel,token,...message},location.origin);}
  window.addEventListener('message',event=>{
    const d=event.data;
    if(event.source!==parent||event.origin!==location.origin||d?.channel!==channel||d.token!==token||
      !Number.isSafeInteger(d.id)||d.id<1)return;
    try{
      if(d.type==='state')post({type:'result',id:d.id,state:api.state()});
      else if(d.type==='snapshot')post({type:'result',id:d.id,state:api.snapshot()});
      else if(d.type==='apply'){
        if(d.revision!==api.state().revision)throw Error('The scene changed since this plan was prepared. Send the request again.');
        const steps=validate(d.steps);
        const result=api.apply(steps);
        post({type:'result',id:d.id,state:api.state(),audit:result});
      }else throw Error('Unsupported bridge command.');
    }catch(e){post({type:'result',id:d.id,error:e instanceof Error?e.message:'The scene could not be updated.'});}
  });
  post({type:'ready',id:0});
}
