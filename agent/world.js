/* Deterministic world model. No evaluation of user or model text. */
(function worldModule(root){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const looks={
 harbor:{label:'Canal district',sky:'#293943',water:'#329bb0',grass:'#8db179',roof:'#c15f3f',trees:'#398468',walls:['#ecd6ab','#e9ede3','#e5a682','#a2c2bf','#dbc5a3']},
 midnight:{label:'After dark',sky:'#141d31',water:'#29628c',grass:'#43655e',roof:'#475a78',trees:'#32685b',walls:['#607395','#516488','#586c80','#5b526d','#435779']},
 autumn:{label:'Autumn valley',sky:'#423638',water:'#5295a3',grass:'#aaa05f',roof:'#894638',trees:'#be5a29',walls:['#d4bb93','#c28865','#cab9a8','#dbc4a2','#f4e1ba']}
};
const defaults={name:'Port Alder',brief:'Build a canal city with a park, two bridges and 12 residents.',seed:321,blocks:4,people:12,bridges:2,density:64,look:'harbor'};
const integer=(x,min,max,f)=>Number.isInteger(x)?clamp(x,min,max):f;
function config(raw={}){
 const safe=(s,n,f)=>typeof s==='string'&&s.trim()?s.trim().replace(/[\x00-\x1f]+/g,' ').slice(0,n):f;
 return {name:safe(raw.name,52,defaults.name),brief:safe(raw.brief,500,defaults.brief),
  seed:integer(raw.seed,1,999999,defaults.seed),blocks:integer(raw.blocks,3,5,4),people:integer(raw.people,0,40,12),
  bridges:integer(raw.bridges,0,3,2),density:integer(raw.density,15,95,64),
  look:Object.hasOwn(looks,raw.look)?raw.look:'harbor'};
}
function parse(brief,previous=defaults){
 const text=brief.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
 const words={zero:0,no:0,one:1,a:1,two:2,three:3,four:4,five:5,ten:10,twelve:12,twenty:20,un:1,deux:2,trois:3};
 const read=(key,f)=>{
  const m=text.match(new RegExp('\\b(\\d{1,4}|'+Object.keys(words).join('|')+')\\s+(?:'+key+')\\b'));
  return m?Number(words[m[1]]??m[1]):f;
 };
 const next={...previous,brief};
 next.people=read('people|npcs?|citizens?|residents?|pedestrians?|habitants?|pnj|inwoners',next.people);
 next.bridges=read('bridges?|crossings?|ponts?|bruggen?',next.bridges);
 if(/no bridges|without (?:any )?bridges|sans pont|closed bridges/.test(text))next.bridges=0;
 if(/night|evening|midnight|nuit|nacht|dark/.test(text))next.look='midnight';
 else if(/autumn|forest|fall|automne|foret|herfst/.test(text))next.look='autumn';
 else if(/day|harbo[u]?r|canal|morning|jour|port/.test(text))next.look='harbor';
 if(/small|village|tiny|compact|petit|klein/.test(text))next.blocks=3;
 else if(/large|big|huge|massive|grand|groot/.test(text))next.blocks=5;
 if(/dense|skyscraper|metropolis|downtown|towers/.test(text))next.density=90;
 else if(/forest|garden|more parks|green|suburb|village/.test(text))next.density=32;
 const named=brief.match(/\b(?:called|named|nomme[e]?)\s+([\p{L}\d -]{1,52}?)(?=\s+(?:with|and|avec)\b|[,.!]|$)/iu);
 if(named)next.name=named[1];
 return config(next);
}
function random(seed){
 let x=seed;
 return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};
}
function generate(input){
 const cfg=config(input),rng=random(cfg.seed),n=cfg.blocks*4+1,river=4*Math.floor(cfg.blocks/2)+2;
 const roads=[],objects=[],cells=[],sites=[],bridges=[Math.floor(cfg.blocks/2)*4,4,cfg.blocks*4-4,0,n-1]
   .filter((v,i,a)=>a.indexOf(v)===i).slice(0,cfg.bridges);
 const theme=looks[cfg.look],night=cfg.look==='midnight';
 const box=(kind,x,y,z,w,h,d,color,detail=false)=>objects.push({kind,x,y,z,w,h,d,color,detail});
 const pick=list=>list[Math.floor(rng()*list.length)];
 const middle=(n-1)/2;
 const stopIds=[(n-1)*n,(n-1)*n+n-1,n-1];
 box('Bed',middle,-.56,middle,n,.48,n,night?'#28364b':'#8d8272');
 for(const [a,b] of [[0,river-1],[river+1,n-1]]){
  box('Ground',(a+b)/2,-.18,middle,b-a+1,.34,n,night?'#465069':'#bfbeaa');
 }
 box('Water',river,-.23,middle,1,.16,n,theme.water);
 for(let i=0;i<42;i++)box('Ripple',river-.4+rng()*.8,-.143,rng()*(n-.4)-.3,.04,.01,.04+rng()*.25,night?'#5584a3':'#86d3cb',true);
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){
  const id=z*n+x,bridge=x===river&&bridges.includes(z),road=x===river?bridge:x%4===0||z%4===0;
  cells.push(road?1:0);
  if(!road)continue;
  roads.push(id);
  const surface=bridge?'#a78567':night?'#303a53':'#59616a';
  box(bridge?'Bridge':'Road',x,.004,z,1,.022,1,surface);
  if(bridge){
   for(const side of [-.47,.47])box('Rail',x,.10,z+side,1,.16,.045,'#eed3a5');
   for(let a=-.4;a<=.4;a+=.2)box('Plank',x+a,.02,z,.015,.012,.9,'#806146',true);
  }else if(z%4!==0||x%4!==0){
   const vertical=x%4===0;
   box('Stripe',x,.023,z,vertical?.035:.32,.014,vertical?.32:.035,night?'#8a8067':'#ead7ad',true);
   for(const side of [-.435,.435])box('Walk',x+(vertical?side:0),.035,z+(vertical?0:side),vertical?.13:1,.055,vertical?1:.13,night?'#657088':'#c3c4b8',true);
  }
 }
 const tree=(x,z,r=.32)=>{
  const h=r*(1.9+rng()*.8),green=pick([theme.trees,night?'#275653':'#538954',cfg.look==='autumn'?'#e09535':night?'#3e795f':'#75a859']);
  box('Trunk',x,h*.26,z,.11,h*.52,.11,'#815c42');
  box('Canopy',x,h*.77,z,r*1.65,h*.57,r*1.65,green);
  box('Crown',x,h*1.11,z,r,h*.20,r,green,true);
 };
 let buildings=0,parks=0;
 function build(x,z,w,d){
  const high=clamp(1.25-Math.hypot(x-middle,z-middle)/n,.55,1.25);
  const floors=1+Math.floor(rng()*(cfg.density>77?7:4)*high),h=.39+floors*.45;
  const wall=pick(theme.walls),trim=pick([theme.roof,night?'#324161':'#788e99',theme.roof]);
  box('Block',x,h/2,z,w,h,d,wall);buildings++;
  box('Roof',x,h+.07,z,w+.095,.15,d+.095,trim);
  box('Terrace',x,h+.154,z,w*.81,.05,d*.81,night?'#53657e':'#d5c6b5',true);
  box('Vent',x+w*.15,h+.24,z-d*.18,w*.31,.18,d*.24,night?'#708198':'#b2b4ab',true);
  for(let f=0;f<floors;f++)for(const s of [-1,1]){
   const glass=night?(rng()>.32?'#ffc372':'#293749'):'#406378';
   box('Glass',x,.47+f*.45,z+s*d*.5,w*.66,.17,.028,glass,true);
   box('Glass',x+s*w*.5,.47+f*.45,z,.028,.17,d*.62,glass,true);
  }
  box('Door',x,.18,z+d/2,.22,.35,.035,'#403e40',true);
 }
 for(let a=1;a<n;a+=4)for(let b=1;b<n;b+=4){
  const park=rng()*100>cfg.density||a+1===river||(a===1&&b===5);
  if(park)parks++;
  const strips=a+1===river?[[a,1],[a+2,1]]:[[a+1,3]];
  for(const [cx,width] of strips){
   box('Plot',cx,.022,b+1,width-.03,.061,2.97,park?theme.grass:night?'#626576':'#c8beb0');
   const count=width===1?2:4;
   for(let i=0;i<count;i++){
    const x=cx+(width===1?0:(i%2?1:-1)*.71),z=b+1+(i<count/2?-1:1)*.71;
    if(park||rng()>.86)tree(x,z,.27+rng()*.21);
    else build(x,z,1.02+rng()*.24,.94+rng()*.3);
   }
   if(width===3){
    if(park){
     box('Court',cx,.068,b+1,2.82,.036,.34,'#d7c6a5');
     box('Pool',cx,.09,b+1,.83,.08,.72,theme.water);
    }else tree(cx+1.23,b+1,.22);
   }
  }
  const access=(b-1)*n+a-1;
  sites.push({id:access,kind:park?'Park':'Office'});
 }
 // Paths alternate between reachable destinations. Each simulated resident owns a schedule.
 const world={cfg,n,river,bridges,cells,roads,objects,buildings,parks,stopIds,sites,people:[]};
 const homes=roads.filter(id=>id%n!==river),offices=sites.filter(s=>s.kind==='Office'),parksList=sites.filter(s=>s.kind==='Park');
 const residents=['Ari','Lou','Mila','Sky','Eli','Ash','Kai','Drew','Jules','Jo'];
 for(let i=0;i<cfg.people;i++){
  const home=pick(homes),work=pick(offices.length?offices:sites).id,leisure=pick(parksList).id;
  const name=residents[i%10]+' '+['West','Lambert','Parker','Morgan'][Math.floor(i/10)];
  const waypoints=[home,work,leisure,home],journey=[home],legs=[];
  let stranded=false;
  for(let j=1;j<waypoints.length;j++){
   const path=find(world,waypoints[j-1],waypoints[j]);
   if(!path.length){stranded=true;break;}
   journey.push(...path.slice(1));
   legs.push({end:journey.length-1,goal:[null,offices.length?'Going to work':'Visiting the square','Visiting the park','Heading home'][j]});
  }
  if(stranded){
   const safe=homes.filter(id=>Math.sign(id%n-river)===Math.sign(home%n-river)&&id!==home);
   const nearby=find(world,home,safe[i%safe.length]);
   journey.splice(0,journey.length,...nearby,...nearby.slice(0,-1).reverse());
   legs.splice(0,legs.length,{end:journey.length-1,goal:'Taking a local walk · crossing closed'});
  }
  world.people.push({name,legs,home,work,leisure,stranded,journey,offset:Math.floor(rng()*Math.max(1,journey.length-1)),speed:.65+rng()*.65});
 }
 return world;
}
function resident(person,time){
 const step=(person.offset+time*person.speed)%Math.max(1,person.journey.length-1);
 const leg=person.legs.find(leg=>step<leg.end);
 return {step,goal:leg?.goal||'Resting at home',tile:person.journey[Math.floor(step)]};
}
function adjacent(world,id){
 const {n,cells}=world,x=id%n;
 return [id-n,x===n-1?-1:id+1,id+n,x===0?-1:id-1].filter(i=>cells[i]===1);
}
function find(world,from,to){
 if(!world.cells[from]||!world.cells[to])return [];
 const prev=new Map([[from,-1]]),queue=[from];
 for(let i=0;i<queue.length;i++){
  const id=queue[i];
  if(id===to){const path=[];for(let p=to;p!==-1;p=prev.get(p))path.push(p);return path.reverse();}
  for(const v of adjacent(world,id))if(!prev.has(v)){prev.set(v,id);queue.push(v);}
 }
 return [];
}
function audit(world){
 const {roads,cells,stopIds,n,people}=world;
 const reachable=new Set([0]);
 for(const id of reachable)for(const next of adjacent(world,id))reachable.add(next);
 const route=[0],events=[{frame:0,message:'Started at the depot'}];
 for(const [i,id] of stopIds.entries()){
  const path=find(world,route.at(-1),id);
  if(!path.length){events.push({frame:route.length-1,message:'No crossing to stop '+(i+1)});break;}
  route.push(...path.slice(1));events.push({frame:route.length-1,message:'Reached stop '+(i+1)});
 }
 const stuck=people.filter(p=>p.stranded).length;
 const checks=[
  {label:'Connected streets',pass:reachable.size===roads.length,note:reachable.size+' / '+roads.length+' tiles reachable'},
  {label:'Residents',pass:!stuck,note:stuck?stuck+' interrupted routes':people.length+' complete schedules'},
  {label:'Deliveries',pass:route.at(-1)===stopIds.at(-1),note:route.at(-1)===stopIds.at(-1)?'All 3 stops reached':'Crossing needed'},
  {label:'Movement',pass:route.every((id,i)=>cells[id]&&(!i||adjacent(world,route[i-1]).includes(id))),note:(route.length-1)+' legal steps checked'}
 ];
 return {checks,route,events,passed:checks.every(x=>x.pass)};
}
function recover(input){
 const before=config(input),original=audit(generate(before));
 if(original.passed||before.bridges)return {changed:false,config:before,original,result:original};
 const after={...before,bridges:1},result=audit(generate(after));
 return result.passed?{changed:true,config:after,original,result}:{changed:false,config:before,original,result:original};
}
function validTrace(world,trace){
 return Array.isArray(trace)&&trace.length>0&&trace.length<=4000&&trace[0]===0&&trace.every((n,i)=>Number.isInteger(n)&&world.cells[n]&&(!i||adjacent(world,trace[i-1]).includes(n)));
}
function movement(world,from,key){
 const delta={up:-world.n,down:world.n,left:-1,right:1}[key];
 const dest=from+delta;
 return adjacent(world,from).includes(dest)?dest:from;
}
root.OrbitWorld=Object.freeze({defaults,looks,config,parse,generate,resident,adjacent,find,audit,recover,movement,validTrace,module:worldModule});
})(globalThis);
