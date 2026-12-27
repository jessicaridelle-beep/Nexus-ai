(function(root){
'use strict';
function mesh(scene){
 const group=new Map(),middle=(scene.n-1)/2;
 for(const {x,y,z,w,h,d,color} of scene.objects){
  if(!group.has(color))group.set(color,{
   name:'City surface '+(group.size+1),smooth:false,position:[0,0,0],rotation:[0,0,0],scale:[1,1,1],
   material:{color,roughness:.8,metalness:0,emission:'#000000',opacity:1},mesh:{p:[],t:[],uv:[]}
  });
  const {p,t}=group.get(color).mesh,start=p.length/3;
  for(let i=0;i<8;i++)p.push((x-middle+((i&1)-.5)*w)*4,(y+(((i>>1)&1)-.5)*h)*4,(z-middle+((i>>2)-.5)*d)*4);
  for(const [a,b,c,e] of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[2,6,7,3],[0,1,5,4]])t.push(start+a,start+b,start+c,start+a,start+c,start+e);
 }
 const kit=root.OrivaneGameKit,inspected=kit.inspect([...group.values()]);
 return kit.binary(inspected,kit.optionsFor(inspected,'Unity',{}));
}
function native(scene){
 const {roblox,unity,unreal}=root.OrbitAdapters,mid=(scene.n-1)/2;
 const snap=v=>Math.round(v*10000)/10000;
 const parts=scene.objects.map(({x,y,z,w,h,d,color,detail})=>({x:snap(x-mid),y:snap(y),z:snap(z-mid),w:snap(w),h:snap(h),d:snap(d),color,detail}));
 if(parts.length>4000)throw Error('Use a smaller city for the native editor importers.');
 const files=new Map([['city.json',JSON.stringify({format:'orivane-blocks-1',parts})],['city.glb',mesh(scene)],
  ['Roblox/OrivaneCity.lua',roblox],['Unity/Assets/Editor/OrivaneCityImporter.cs',unity],['ImportOrivaneCity.py',unreal]]);
 files.set('README.txt',[
  'ORIVANE / CITY TOOLS','Extract all files. Review each editor tool first. Import into a new test scene. The tools add geometry around the world origin. No network or player scripts are required.',
  'Roblox Studio • Use the Lua file as a local plugin. Choose ORIVANE → City and select city.json. A model with anchored parts appears in Workspace. Check the scale and collisions in Play.',
  'Unity 6 • Copy the C# file to Assets/Editor, allow compilation, then choose Tools → ORIVANE → Import city. Select city.json. The hierarchy is created with cube meshes. Save materials as assets if needed.',
  'Unreal Engine 5 • Keep ImportOrivaneCity.py beside city.json. Enable the Python Editor Script Plugin and execute this Python file from the editor. This creates a gray blockout in the ORIVANE City folder. Import city.glb separately for the color version.',
  'These are static scenery importers. Use the separate HTML game for residents, navigation and deliveries. Check physics, materials and scale in your editor before publishing.'
 ].join('\n\n'));
 return files;
}
function startGame(config){
 const scene=OrbitWorld.generate(config),$=id=>document.getElementById(id);
 let trace=[0],frame=0,last=0,clock=0,finished=false;
 $('name').textContent=scene.cfg.name;
 function walk(id){
  if(finished)return;
  const i=Math.floor(frame),segment=OrbitWorld.find(scene,trace[i],id);
  if(!segment.length){$('goal').textContent='No crossing. Return to the city editor and repair the route.';return;}
  trace=trace.slice(0,i+1).concat(segment.slice(1));frame=i;
 }
 const view=OrbitView.mount($('map'),walk);
 function move(key){
  if(frame<trace.length-1)return;
  const dest=OrbitWorld.movement(scene,trace.at(-1),key);
  if(dest!==trace.at(-1))walk(dest);
 }
 document.querySelectorAll('button[data-move]').forEach(b=>b.onclick=()=>move(b.dataset.move));
 document.onkeydown=e=>{
  const dir={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'}[e.key];
  if(dir){e.preventDefault();move(dir);}
 };
 $('restart').onclick=()=>{trace=[0];clock=frame=0;finished=false;view.adjust('reset');};
 $('zoom').onclick=()=>view.adjust('closer');
 function tick(t){
  if(t-last>32){
   const delta=Math.min(.14,(t-last)/1000);last=t;
   if(!finished)clock+=delta;
   frame=Math.min(trace.length-1,frame+delta*5);
   const count=view.paint({scene,route:trace,frame,t:clock,guide:true});
   finished=count===3;
   $('goal').textContent=finished?'All deliveries complete · '+(trace.length-1)+' steps':count+' / 3  ·  Reach stop '+(count+1);
  }
  requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
}
function playable(scene){
 const {brief,...cfg}=scene.cfg;
 if(!OrbitWorld.audit(scene).passed)throw Error('Repair the crossing in Test lab before exporting this game.');
 const code=[OrbitWorld.module,OrbitView.module].map(fn=>'('+fn.toString()+')(globalThis);').join('\n')+
  '\n('+startGame.toString()+')('+JSON.stringify(cfg).replace(/</g,'\\u003c')+');';
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>City deliveries · ORIVANE</title>'+
  '<style>body{margin:0;background:#17232e;color:#fff4e5;display:flex;flex-direction:column;height:100dvh;font:15px system-ui}header,footer{padding:10px 4vw;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}#map{position:relative;flex:1;background:radial-gradient(#374c59,#17232e)}canvas{position:absolute;width:100%;height:100%;inset:0;touch-action:none}button{font:600 16px system-ui;min-width:42px;padding:12px;border:0;border-radius:10px;color:#191810;background:#ffb36b;touch-action:manipulation}small{padding:0 4vw 10px;color:#ccd5d9}#name{overflow-wrap:anywhere}</style>'+
  '<header><strong id="name"></strong><span id="goal"></span></header><main id="map"></main><footer><div><button data-move="left">←</button> <button data-move="up">↑</button> <button data-move="down">↓</button> <button data-move="right">→</button></div><div><button id="zoom">＋</button> <button id="restart">Restart</button></div></footer><small>Tap a street or use WASD. Visit the three markers in order. Drag to pan.</small><script>'+code.replace(/<\/script/gi,'<\\/script')+'</script></html>';
}
function make(kind,scene,report,data){
 const json=v=>new Blob([JSON.stringify(v,null,2)],{type:'application/json'});
 if(kind==='project')return ['ORIVANE-city.json',json(data)];
 if(kind==='report')return ['playtest.json',json({...report,walk:data.walk,blocked:data.blocked,seed:scene.cfg.seed})];
 if(kind==='native')return ['ORIVANE-importers.zip',orivaneZip(native(scene))];
 if(kind==='glb')return ['ORIVANE-city.glb',new Blob([mesh(scene)],{type:'model/gltf-binary'})];
 if(kind==='game')return ['City-deliveries.html',new Blob([playable(scene)],{type:'text/html'})];
 throw Error('Unsupported export.');
}
root.OrbitExport={make,native,mesh,playable};
})(globalThis);
