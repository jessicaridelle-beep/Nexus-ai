(function(){
'use strict';
const W=OrbitWorld,$=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)];
const key='orivane-agent-projects-v1';
const presets={
 harbor:'Build a canal city named Port Alder with two bridges and 12 residents.',
 midnight:'Create a large, dense night city named North Pier with 25 residents and 3 bridges.',
 autumn:'Make a small autumn village named Oak Hill with one bridge and 8 residents.'
};
const pick=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
const note=t=>$('notice').textContent=t;
let chosen=-1,scene,report,cfg,projectId='',memory=[],undo=[],pending=null;
let trace=[0],lastWalk=[0],frame=0,mode='live',running=false,clock=0,previous=0,animation,guide=false;
let dirty=false,blocked=0,reviewer,sweep;
function changed(){dirty=true;$('save').textContent='Save';}
function metrics(){
 return {checks:report.checks,walkSteps:lastWalk.length-1,blockedAttempts:blocked,uniqueTiles:new Set(lastWalk).size};
}
function observe(){
 const m=metrics();
 const diagnosis=!report.passed?'Repair the crossing before the next run.':blocked>=3?'Several moves were blocked. Try tapping the nearest road.':m.walkSteps>6&&m.uniqueTiles*2<m.walkSteps?'Repeated backtracking detected. Follow the numbered stops.':'';
 $('observations').textContent=m.walkSteps+' steps · '+m.uniqueTiles+' tiles · '+blocked+' blocked attempts. '+diagnosis;
}
function suite(settings){
 const W=globalThis.OrbitWorld;let i=0,passed=0;
 function step(){
  const cfg={...settings,blocks:3+i%3,bridges:Math.floor(i/3)%4,seed:(settings.seed-1+i)%999999+1};
  const check=W.audit(W.generate(cfg));
  const ok=cfg.bridges?check.passed:!check.passed&&W.recover(cfg).changed;
  if(ok)passed++;
  return {i:++i,passed};
 }
 return step;
}
function cancelSweep(){
 if(sweep){sweep();sweep=null;}
 $('sweep').textContent='Test 24 city variations';
}
$('sweep').onclick=()=>{
 if(sweep){cancelSweep();$('coverage').textContent='Stopped.';return;}
 const settings={...cfg,brief:'',name:''};
 $('sweep').textContent='Stop background tests';
 function update({i,passed}){
  if(!sweep)return;
  $('coverage').textContent=passed+' passed · '+i+' / 24 checked · '+(i===24?'Includes 6 crossing repairs.':'running');
  if(i===24){cancelSweep();saveNote('Regression suite · '+passed+'/24 passed · seed '+cfg.seed);}
 }
 function fallback(){
  const next=suite(settings);
  const step=()=>{update(next());if(sweep)timer=setTimeout(step,12);};
  let timer=setTimeout(step,12);sweep=()=>clearTimeout(timer);
 }
 const src='('+W.module.toString()+')(globalThis);onmessage=e=>{const step=('+suite.toString()+')(e.data);for(let i=0;i<24;i++)postMessage(step());};';
 let url;
 try{
  url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
  const worker=new Worker(url);sweep=()=>{worker.terminate();URL.revokeObjectURL(url);};
  worker.onmessage=e=>update(e.data);
  worker.onerror=e=>{e.preventDefault();if(sweep){sweep();fallback();}};
  worker.postMessage(settings);
 }catch{if(url)URL.revokeObjectURL(url);fallback();}
};
const view=OrbitView.mount($('map'),walk);
function select(tab){
 for(const el of all('[data-tab]'))el.setAttribute('aria-pressed',String(tab===el.dataset.tab));
 for(const page of all('.tab'))page.hidden=page.id!==tab;
 $('create').parentElement.scrollTop=0;
 chosen=tab==='citizens'?Number($('person').value||-1):-1;
 if(tab==='citizens'&&mode!=='live'&&mode!=='walk')loadTrace([0],'live');
 if(scene)paint();
}
function saveNote(text){
 memory=[{at:Date.now(),text},...memory].slice(0,20);
 drawNotes();changed();
}
function drawNotes(){
 $('history').replaceChildren(...memory.map(m=>pick('p',new Date(m.at).toLocaleString()+'\n'+m.text)));
}
function status(){
 $('mode').textContent=mode.toUpperCase();
 $('title').textContent=cfg.name;
 $('arrows').hidden=mode!=='walk';
 $('pause').disabled=trace.length<2;
 $('pause').textContent=running?'Ⅱ':'▶';
 $('watch').disabled=lastWalk.length===1;
 $('repair').disabled=report.passed;
 $('break').disabled=cfg.bridges===0;
 $('undo').disabled=!undo.length;
 $('scrub').max=trace.length-1;
 $('scrub').disabled=trace.length<2;
 $('technical').textContent=view.mode+'  /  SEED '+cfg.seed;
}
function roster(){
 const menu=$('person');
 menu.replaceChildren(...scene.people.map((p,i)=>Object.assign(pick('option',p.name+(p.stranded?' · detour':'')),{value:String(i)})));
 menu.disabled=!scene.people.length;
 if(!scene.people.length)menu.append(Object.assign(pick('option','Add residents in Build'),{value:''}));
 chosen=$('citizens').hidden?-1:Number(menu.value||-1);
 $('activity').textContent=scene.people.length?'':'The streets are empty.';
 $('journey').textContent='';
}
$('person').onchange=()=>{chosen=Number($('person').value);paint();};
function paint(){
 const completed=view.paint({scene,route:trace,frame,t:clock,guide,selected:chosen});
 if(scene.people[chosen]){
  const p=scene.people[chosen],state=W.resident(p,clock);
  $('activity').textContent=state.goal;
  $('journey').textContent='Tile '+(1+state.tile%scene.n)+', '+(1+Math.floor(state.tile/scene.n))+' · '+(p.journey.length-1)+' steps per loop';
 }
 $('mission').textContent=completed===3?'Delivered · all three stops':mode==='live'?'Tap a street to explore':(mode==='test'&&!running&&!report.passed&&frame===trace.length-1?'Route blocked · open Test lab':completed+' / 3 delivered · next '+(completed+1));
 $('frame').textContent=Math.floor(frame)+' / '+(trace.length-1);
 $('scrub').value=Math.floor(frame);
}
function tick(time){
 if(time-previous>=(view.mode==='Canvas'?68:32)){
  const dt=Math.min(.12,(time-previous)/1000);previous=time;
  if(!document.hidden){
   if(mode==='live'||mode==='walk')clock+=dt*Number($('tempo').value);
   const redraw=running||mode==="live"||mode==="walk";
   if(running){
    frame=Math.min(trace.length-1,frame+dt*(mode==='test'?8:4));
    if(mode!=='walk')clock=frame/4;
    else if(lastWalk.length!==Math.floor(frame)+1||lastWalk.at(-1)!==trace[Math.floor(frame)]){
     lastWalk=trace.slice(0,Math.floor(frame)+1);changed();observe();$('watch').disabled=lastWalk.length===1;
    }
    if(frame>=trace.length-1){running=false;status();}
   }
   if(redraw)paint();
  }
 }
 animation=requestAnimationFrame(tick);
}
function showReport(){
 const success=report.checks.filter(row=>row.pass).length;
 $('result').textContent=success+' of '+report.checks.length+' checks passed';
 $('result').className=report.passed?'good':'bad';
 $('checks').replaceChildren(...report.checks.map(item=>{
  const n=pick('div',(item.pass?'✓  ':'!  ')+item.label,item.pass?'good':'bad');
  n.append(pick('span',item.note));return n;
 }));
 $('events').replaceChildren(...report.events.map(e=>{
  const button=pick('button','Step '+e.frame+' · '+e.message);
  button.onclick=()=>loadTrace(report.route,'test',e.frame,false);
  return button;
 }));
}
function loadTrace(path,kind,step=0,play=true){
 trace=path.slice();mode=kind;frame=step;guide=kind!=='live';clock=step/4;
 running=play&&path.length>1&&step<path.length-1;status();paint();
}
function render(raw,reason,record=true){
 cancelSweep();$('coverage').textContent='';reviewer?.abort();$('feedback').textContent='';
 if(record&&cfg)undo.push({cfg,walk:lastWalk.slice(),blocked});blocked=0;
 if(undo.length>24)undo.shift();
 cfg=W.config(raw);scene=W.generate(cfg);report=W.audit(scene);lastWalk=[0];
 for(const prop of ['name','brief','look','blocks','people','bridges','density'])$(prop).value=cfg[prop];
 $('amount').textContent=cfg.density+'%';
 $('stage').style.setProperty('--sky',W.looks[cfg.look].sky);
 $('stats').replaceChildren(...[[scene.buildings,'Buildings'],[cfg.people,'Residents'],[scene.parks,'Parks'],[cfg.bridges,'Bridges']].map(([value,label])=>{
  const el=pick('div','','stat');el.append(pick('b',value),pick('small',label));return el;
 }));
 roster();showReport();observe();loadTrace([0],'live',0,false);view.adjust('reset');
 if(reason)saveNote(reason+' · '+cfg.name+' · '+scene.buildings+' buildings · '+(report.passed?'all routes open':'missing route'));
 note(report.passed?'Routes verified. Explore the city or replay the test.':'No crossing available. Open Test lab for repair.');
}
function runTest(){
 report=W.audit(scene);showReport();select('test');
 loadTrace(report.route,'test');
 saveNote('Playtest · '+report.checks.filter(c=>c.pass).length+'/4 checks · '+(trace.length-1)+' steps');
 note(report.passed?'Route verified. Replaying all three deliveries.':'The test could not reach every stop.');
}
function walk(id){
 if(mode!=='walk')loadTrace([0],'walk',0,false);
 const index=Math.floor(frame),prefix=trace.slice(0,index+1);
 const path=W.find(scene,prefix.at(-1),id);
 if(!path.length){blocked++;observe();changed();note('No path to that street. Check the bridges.');return;}
 if(prefix.length+path.length>4001){note('Recording limit reached. Save and restart.');return;}
 trace=prefix.concat(path.slice(1));frame=index;
 running=trace.length>1&&frame<trace.length-1;
 if(trace.length>1){lastWalk=prefix;observe();changed();}
 status();paint();note('Walk recorded locally. Tap another street or use the arrow keys.');
}
function manual(direction){
 if(mode!=='walk')loadTrace([0],'walk',0,false);
 if(running&&frame<trace.length-1)return;
 const from=trace.at(-1),dest=W.movement(scene,from,direction);
 if(dest===from){blocked++;observe();changed();note('Stay on the streets. Tap a road for directions.');return;}
 walk(dest);
}
function data(){
 return {format:'orivane-city-v1',config:{...cfg,name:$('name').value.trim()||cfg.name},
  notes:$('notes').value,history:memory,walk:lastWalk,blocked,updated:Date.now()};
}
function decode(raw){
 if(raw?.format!=='orivane-city-v1'||!raw.config||typeof raw.notes!=='string'||raw.notes.length>1600)throw Error('Choose a valid Agent Studio project.');
 const settings=W.config(raw.config);
 if(!W.validTrace(W.generate(settings),raw.walk))throw Error('The saved route does not match this city.');
 return {config:settings,notes:raw.notes,walk:raw.walk,blocked:Number.isSafeInteger(raw.blocked)&&raw.blocked>0?raw.blocked:0,history:Array.isArray(raw.history)?raw.history.filter(m=>Number.isSafeInteger(m?.at)&&typeof m.text==='string'&&m.text.length<=300).slice(0,20):[]};
}
function read(){
 const list=JSON.parse(localStorage.getItem(key)||'[]');
 if(!Array.isArray(list))throw Error('Local project storage is unreadable. Export a file instead.');
 return list;
}
function openProject(raw,id=''){
 const next=decode(raw);
 if(dirty&&!confirm('Open this project and discard the current unsaved changes?'))return;
 projectId=id;undo=[];memory=next.history;$('notes').value=next.notes;
 render(next.config,null,false);lastWalk=next.walk;blocked=next.blocked;observe();dirty=false;status();drawNotes();
 $('library').close();select('memo');note('Opened '+cfg.name);
}
function safe(action){return async e=>{try{await action(e);}catch(e){note(e.message);$('fileStatus').textContent=e.message;}};}
$('projects').onclick=safe(()=>{
 const list=read();
 $('items').replaceChildren(...list.map(row=>{
  const item=pick('div',''),name=pick('strong',row.config.name),button=pick('button','Open');
  name.append(pick('span',new Date(row.updated).toLocaleString()));button.onclick=safe(()=>openProject(row,row.id));
  const drop=pick('button','Delete');
  drop.onclick=safe(()=>{
   if(!confirm('Remove this saved project from this device?'))return;
   localStorage.setItem(key,JSON.stringify(read().filter(o=>o.id!==row.id)));item.remove();
   if(projectId===row.id){projectId='';dirty=true;}
  });
  item.append(name,button,drop);return item;
 }));
 if(!list.length)$('items').append(pick('p','Save a project to see it here.','tip'));
 $('library').showModal();
});
function saveProject(copy=false){
 const list=read().filter(o=>copy||o.id!==projectId);
 if(list.length>=24)throw Error('24 projects saved. Export a file or remove one saved project.');
 const id=copy||!projectId?crypto.randomUUID():projectId;
 localStorage.setItem(key,JSON.stringify([{...data(),id},...list]));projectId=id;
 dirty=false;note('Saved '+cfg.name+' on this device.');$('save').textContent='Saved';
}
$('save').onclick=safe(()=>saveProject());
$('duplicate').onclick=safe(()=>saveProject(true));
$('name').oninput=()=>{cfg={...cfg,name:$('name').value.trim()||W.defaults.name};status();dirty=true;};
$('notes').oninput=()=>{dirty=true;};
document.addEventListener('input',()=>{$('save').textContent='Save';});
$('import').onclick=()=>$('upload').click();
$('upload').onchange=safe(async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 if(file.size>100000)throw Error('The project file exceeds 100 KB.');
 openProject(JSON.parse(await file.text()));
});
$('form').onsubmit=e=>{e.preventDefault();render(W.parse($('brief').value,cfg),'Built from local brief');};
$('apply').onclick=()=>{
 const next={...cfg,look:$('look').value};
 for(const prop of ['people','blocks','bridges','density']){
  if(!$(prop).value||!$(prop).reportValidity())return;
  next[prop]=Number($(prop).value);
 }
 render(next,'Applied settings');
};
$('density').oninput=()=>$('amount').textContent=$('density').value+'%';
$('shuffle').onclick=()=>render({...cfg,seed:1+crypto.getRandomValues(new Uint32Array(1))[0]%999999},'New seed');
$('undo').onclick=()=>{
 const previous=undo.pop();if(!previous)return;
 render(previous.cfg,'Restored previous build',false);lastWalk=previous.walk;blocked=previous.blocked;observe();status();
};
$('play').onclick=()=>{loadTrace([0],'walk');note('Deliver to stops 1, 2 and 3. Tap streets or use WASD.');};
$('reset').onclick=()=>loadTrace([0],'live');
$('watch').onclick=()=>loadTrace(lastWalk,'replay');
$('run').onclick=runTest;
$('break').onclick=()=>{render({...cfg,bridges:0},'Closed all bridges');runTest();};
$('repair').onclick=()=>{
 const fix=W.recover(cfg);
 if(!fix.changed)return note('No safe automatic change found.');
 render(fix.config,'Repaired missing crossing');runTest();note('Restored one bridge. All four checks passed. Undo is available.');
};
$('pause').onclick=()=>{
 if(mode==='walk'){mode='replay';clock=frame/4;}
 if(frame>=trace.length-1)frame=0;
 running=!running;status();paint();
};
$('scrub').oninput=()=>{
 running=false;if(mode==='walk')mode='replay';frame=Number($('scrub').value);clock=frame/4;status();paint();
};
for(const b of all('[data-tab]'))b.onclick=()=>select(b.dataset.tab);
for(const b of all('[data-move]'))b.onclick=()=>manual(b.dataset.move);
for(const b of all('[data-camera]'))b.onclick=()=>view.adjust(b.dataset.camera);
for(const b of all('[data-preset]'))b.onclick=()=>render(W.parse(presets[b.dataset.preset],W.defaults),'Loaded preset');
for(const b of all('[data-close]'))b.onclick=()=>b.closest('dialog').close();
document.addEventListener('keydown',e=>{
 if(e.target.closest('input,textarea,select')||document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey)return;
 const dir={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',a:'left',s:'down',d:'right'}[e.key];
 if(dir){e.preventDefault();manual(dir);}
});
$('export').onclick=()=>$('files').showModal();
for(const id of ['game','native','glb','report','project'])$(id).onclick=safe(()=>{
 const [filename,file]=OrbitExport.make(id,scene,report,data()),a=document.createElement('a');
 a.href=URL.createObjectURL(file);a.download=filename;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),30000);$('fileStatus').textContent='Prepared '+filename+' · '+Math.ceil(file.size/1024)+' KB';
});
let parentStudio=false;
try{parentStudio=parent!==window&&location.protocol!=='file:'&&location.origin===parent.location.origin&&typeof parent.OrivaneCity?.brief==='function';}catch{}
let stop;
if(parentStudio){
 $('analyze').hidden=false;
 $('analyze').onclick=async()=>{
  if(reviewer){reviewer.abort();return;}
  const ctl=reviewer=new AbortController();$('analyze').textContent='Cancel review';
  $('feedback').textContent='Checking this playtest…';
  try{
   const result=await parent.OrivaneCity.review(metrics(),ctl.signal);
   if(!ctl.signal.aborted)$('feedback').textContent='Model review · '+result;
  }catch(e){$('feedback').textContent=ctl.signal.aborted?'':e.message;}
  finally{reviewer=null;$('analyze').textContent='Ask the model about this run';}
 };
 $('models').hidden=false;
 $('models').onclick=async()=>{
  if(stop){stop.abort();return;}
  const ctl=stop=new AbortController();
  $('models').textContent='Cancel model requests';$('proposed').hidden=true;
  const brief=$('brief').value.trim();
  try{
   const result=await parent.OrivaneCity.plan(brief,ctl.signal,text=>$('processing').textContent=text);
   ctl.signal.throwIfAborted();pending={...W.parse(brief,cfg),...result};
   $('proposed').hidden=false;
   $('proposed').querySelector('p').textContent=[pending.look,pending.blocks+' blocks per side',pending.people+' residents',pending.bridges+' bridges',pending.density+'% buildings'].join(' · ');
   $('processing').textContent='Reviewed 3 independent proposals. Choose whether to build.';
  }catch(e){$('processing').textContent=ctl.signal.aborted?'Canceled. Your city is unchanged.':e.message;}
  finally{stop=null;$('models').textContent='Overdrive V3 · Ask 3 specialists';}
 };
 $('accept').onclick=()=>{if(pending)render(pending,'Applied reviewed model proposal');$('reject').click();};
 $('reject').onclick=()=>{pending=null;$('proposed').hidden=true;};
}
const brief=parentStudio?parent.OrivaneCity.brief(window):null;
render(brief?W.parse(brief):W.defaults,null,false);drawNotes();
animation=requestAnimationFrame(tick);
window.addEventListener('pagehide',()=>{cancelAnimationFrame(animation);stop?.abort();reviewer?.abort();cancelSweep();view.dispose();},{once:true});
})();
