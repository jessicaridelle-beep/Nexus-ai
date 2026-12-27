/* Orthographic 3D scene, one instanced draw per layer. CPU fallback shares the camera. */
(function viewModule(root){
'use strict';
const colors=new Map();
function rgb(hex){
 if(!colors.has(hex))colors.set(hex,hex.slice(1).match(/../g).map(c=>parseInt(c,16)/255));
 return colors.get(hex);
}
const faces=[
 [[0,2,3,1],.74],[[4,5,7,6],.86],[[0,4,6,2],.70],[[1,3,7,5],.61],[[2,6,7,3],1],[[0,1,5,4],.5]
];
const vertex=i=>[(i&1)-.5,((i>>1)&1)-.5,(i>>2)-.5];
function engine(canvas){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:false,premultipliedAlpha:false});
 if(!gl)return null;
 const program=gl.createProgram();
 function shader(type,source){
  const shader=gl.createShader(type);
  gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(program,shader);gl.deleteShader(shader);
 }
 shader(gl.VERTEX_SHADER,'#version 300 es\n'+
  'layout(location=0) in vec4 corner;layout(location=1) in vec3 location3;layout(location=2) in vec3 size;layout(location=3) in vec3 color;'+
  'uniform mat3 camera;uniform vec3 origin;out vec3 tint;void main(){vec3 p=location3+corner.xyz*size;'+
  'gl_Position=vec4(camera*(p-origin),1.0);tint=color*corner.w;}');
 shader(gl.FRAGMENT_SHADER,'#version 300 es\nprecision mediump float;in vec3 tint;out vec4 frag;void main(){frag=vec4(tint,1.);}');
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
 const cube=gl.createBuffer(),vs=[];
 for(const [f,v] of faces)for(const i of [0,1,2,0,2,3])vs.push(...vertex(f[i]),v);
 gl.bindBuffer(gl.ARRAY_BUFFER,cube);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vs),gl.STATIC_DRAW);
 gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(0);
 const model=gl.createBuffer(),actors=gl.createBuffer();
 const matrix=gl.getUniformLocation(program,'camera'),origin=gl.getUniformLocation(program,'origin');
 let current;
 function draw(array,buffer,renew){
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  if(renew){
   const floats=new Float32Array(array.length*9);
   array.forEach(({x,y,z,w,h,d,color},i)=>floats.set([x,y,z,w,h,d,...rgb(color)],i*9));
   gl.bufferData(gl.ARRAY_BUFFER,floats,buffer===model?gl.STATIC_DRAW:gl.DYNAMIC_DRAW);
  }
  for(let i=1;i<=3;i++){
   gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,(i-1)*12);gl.enableVertexAttribArray(i);gl.vertexAttribDivisor(i,1);
  }
  gl.drawArraysInstanced(gl.TRIANGLES,0,36,array.length);
 }
 return {
  paint(world,live,c){
   const {w,h,unit,sin,cos,elev,tilt,x,z}=c;
   gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   const a=unit*2/w,b=unit*2/h,r=-.055;
   gl.uniformMatrix3fv(matrix,false,[cos*a,-sin*elev*b,r*sin*tilt,0,tilt*b,r*elev,-sin*a,-cos*elev*b,r*cos*tilt]);
   gl.uniform3f(origin,x,.65,z);
   draw(world.objects,model,world!==current);current=world;
   draw(live,actors,true);
  },
  dispose(){for(const b of [cube,model,actors])gl.deleteBuffer(b);gl.deleteProgram(program);}
 };
}
function project(c,x,y,z){
 const dx=x-c.x,dz=z-c.z;
 return [c.w/2+(c.cos*dx-c.sin*dz)*c.unit,c.h/2+((c.sin*dx+c.cos*dz)*c.elev-(y-.65)*c.tilt)*c.unit];
}
function fallback(canvas){
 const ctx=canvas.getContext('2d');
 function draw(c,o){
  const {x,y,z,w,h,d,color}=o;
  const corners=Array.from({length:8},(_,i)=>{const [a,b,k]=vertex(i);return project(c,x+a*w,y+b*h,z+k*d);});
  for(const f of [c.cos>0?1:0,c.sin>0?3:2,4]){
   const [ids,shade]=faces[f];
   ctx.fillStyle='rgb('+rgb(color).map(x=>Math.round(x*255*shade)).join(',')+')';
   ctx.beginPath();for(const id of ids)ctx.lineTo(...corners[id]);ctx.closePath();ctx.fill();
  }
 }
 return {paint(world,live,c){
  ctx.setTransform(c.ratio,0,0,c.ratio,0,0);ctx.clearRect(0,0,c.w,c.h);
  const depth=o=>c.sin*o.x+c.cos*o.z+o.y*.15;
  const floor=o=>['Bed','Water','Ground'].includes(o.kind);
  for(const o of world.objects.filter(floor))draw(c,o);
  const sorted=world.objects.filter(o=>!floor(o)&&!o.detail).concat(live).sort((a,b)=>depth(a)-depth(b));
  for(const o of sorted)draw(c,o);
 },dispose(){}};
}
function mount(host,go){
 const canvas=document.createElement('canvas'),hud=document.createElement('canvas');
 canvas.setAttribute('aria-hidden','true');hud.setAttribute('aria-label','City map. Tap a road to walk there.');
 host.append(canvas,hud);
 const graphics=engine(canvas),render=graphics||fallback(canvas);
 let world,cam,angle=0,zoom=1,shift=[0,0],drag,disposed=false,last;
 function camera(){
  const ratio=Math.min(2,window.devicePixelRatio||1),w=host.clientWidth,h=host.clientHeight;
  const sin=Math.sin(angle+Math.PI/4),cos=Math.cos(angle+Math.PI/4),elev=.59,tilt=Math.sqrt(1-elev*elev);
  const unit=Math.min(w/(world.n*1.52),h/(world.n*1.02))*zoom;
  const x=(world.n-1)/2+shift[0],z=(world.n-1)/2+shift[1];
  return {x,z,unit,sin,cos,elev,tilt,w,h,ratio};
 }
 function invert(dx,dy){
  const {sin,cos,elev,unit}=cam,a=dx/unit,b=dy/(unit*elev);
  return [a*cos+b*sin,-a*sin+b*cos];
 }
 const ctx=hud.getContext('2d');
 function paint(input){
  if(disposed||!host.clientWidth||!host.clientHeight)return;
  last=input;
  const {scene,route,frame,t,guide=true,selected=-1}=input;
  world=scene;cam=camera();
  const {w,h,ratio}=cam;
  for(const layer of [canvas,hud]){
   if(layer.width!==Math.round(w*ratio)||layer.height!==Math.round(h*ratio)){
    layer.width=Math.round(w*ratio);layer.height=Math.round(h*ratio);
   }
  }
  const live=[],n=world.n;
  function actor(sequence,step,color,player=false){
   const i=Math.floor(step),k=step-i,one=sequence[i],two=sequence[i+1]??one;
   const x=(one%n)*(1-k)+(two%n)*k,z=Math.floor(one/n)*(1-k)+Math.floor(two/n)*k;
   const size=player?1.42:1;
   const part=(ox,y,oz,a,b,d,hex)=>live.push({x:x+size*ox,y:y*size,z:z+size*oz,w:a*size,h:b*size,d:d*size,color:hex});
   const swing=one===two?0:Math.sin(k*Math.PI)*.06;
   part(-.07,.14,swing,.09,.19,.12,'#273144');part(.07,.14,-swing,.09,.19,.12,'#273144');
   part(0,.31,0,.26,.23,.17,color);part(0,.52,0,.185,.19,.175,'#edc399');
   part(0,.63,0,.21,.08,.2,player?'#fff5cd':'#433139');
   return [x,z];
  }
  let tracked;
  world.people.forEach((p,i)=>{
   const {step}=root.OrbitWorld.resident(p,t);
   const location=actor(p.journey,step,p.stranded?'#f05753':['#feb365','#519caa','#d36441','#c7d6e5','#415686'][i%5]);
   if(i===selected)tracked=location;
  });
  const point=actor(route,frame,'#ff7b32',true);
  render.paint(world,live,cam);
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
  const pos=id=>project(cam,id%n,.18,Math.floor(id/n));
  const finished=route.slice(0,Math.floor(frame)+1);
  if(guide&&finished.length>1){
   ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='#ffae57';ctx.lineWidth=3.5;ctx.beginPath();
   for(const id of finished)ctx.lineTo(...pos(id));
   ctx.lineTo(...project(cam,point[0],.18,point[1]));ctx.stroke();
  }
  let reached=0;
  for(const id of finished)if(id===world.stopIds[reached])reached++;
  world.stopIds.forEach((id,i)=>{
   const [x,y]=pos(id);
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-14);ctx.strokeStyle='#fff9eb';ctx.lineWidth=2;ctx.stroke();
   ctx.fillStyle=i<reached?'#9cf2c8':'#fff4d6';ctx.beginPath();ctx.arc(x,y-20,10.5,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#19212a';ctx.font='700 12px system-ui';ctx.textAlign='center';ctx.fillText(i<reached?'✓':String(i+1),x,y-16);
  });
  if(tracked){
   const p=world.people[selected],[x,y]=project(cam,tracked[0],.72,tracked[1]);
   ctx.beginPath();ctx.setLineDash([4,3]);ctx.lineWidth=2;ctx.strokeStyle='#9bf9f0';
   for(const id of p.journey)ctx.lineTo(...pos(id));
   ctx.stroke();ctx.setLineDash([]);
   ctx.fillStyle='#19242a';ctx.fillRect(x-50,y-32,100,21);
   ctx.font='600 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#acf7e9';ctx.fillText(p.name,x,y-18,94);
   ctx.beginPath();ctx.arc(x,y-4,4,0,Math.PI*2);ctx.fill();
  }
  const [px,py]=project(cam,point[0],.2,point[1]);
  ctx.beginPath();ctx.ellipse(px,py,11,7,0,0,Math.PI*2);ctx.lineWidth=2.5;ctx.strokeStyle='#ff9549';ctx.stroke();
  ctx.beginPath();ctx.arc(px,py,3,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();
  return reached;
 }
 hud.onpointerdown=e=>{
  if(!cam)return;
  drag={x:e.clientX,y:e.clientY,shift:[...shift],moved:false};hud.setPointerCapture(e.pointerId);
 };
 hud.onpointermove=e=>{
  if(!drag||!hud.hasPointerCapture(e.pointerId))return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.hypot(dx,dy)>6)drag.moved=true;
  if(drag.moved){
   const delta=invert(dx,dy);
   shift=drag.shift.map((s,i)=>Math.max(-world.n*.7,Math.min(world.n*.7,s-delta[i])));
   paint(last);
  }
 };
 hud.onpointercancel=()=>{drag=null;};
 hud.onpointerup=e=>{
  if(!drag||drag.moved){drag=null;return;}
  drag=null;
  const bounds=hud.getBoundingClientRect();
  const dx=e.clientX-bounds.left,dy=e.clientY-bounds.top;
  const delta=invert(dx-cam.w/2,dy-cam.h/2-.65*cam.tilt*cam.unit);
  let nearest=Math.round(cam.x+delta[0])+world.n*Math.round(cam.z+delta[1]),distance=Infinity;
  for(const id of world.roads){
   const [x,y]=posFor(id),d=Math.hypot(x-dx,y-dy);
   if(d<distance){nearest=id;distance=d;}
  }
  function posFor(id){return project(cam,id%world.n,.06,Math.floor(id/world.n));}
  for(const id of world.stopIds){
   const [x,y]=project(cam,id%world.n,.18,Math.floor(id/world.n));
   if(Math.hypot(x-dx,y-20-dy)<15){go(id);return;}
  }
  if(distance<Math.max(14,cam.unit*.9))go(nearest);
 };
 function adjust(action){
  if(action==='reset'){shift=[0,0];angle=0;zoom=1;}
  if(action==='turn')angle+=Math.PI/2;
  if(action==='closer')zoom=Math.min(3.2,zoom*1.28);
  if(action==='farther')zoom=Math.max(.68,zoom/1.28);
  if(last)paint(last);
 }
 const observer=new ResizeObserver(()=>{if(last)paint(last);});observer.observe(host);
 return {paint,adjust,mode:graphics?'WebGL 2':'Canvas',dispose(){disposed=true;observer.disconnect();render.dispose();}};
}
root.OrbitView={mount,module:viewModule};
})(globalThis);
