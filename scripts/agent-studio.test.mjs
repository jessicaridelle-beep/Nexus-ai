import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import '../agent/world.js';
import '../agent/viewport.js';
import '../modeling/game-kit.js';
import '../agent/adapters.js';
import '../agent/exports.js';
const W=globalThis.OrbitWorld;
test('City briefs parse bounded settings in English, French and Dutch',()=>{
 const cfg=W.parse('Huge night city called Bay with 400 people and no bridges');
 assert.deepEqual([cfg.name,cfg.blocks,cfg.look,cfg.people,cfg.bridges],['Bay',5,'midnight',40,0]);
 assert.equal(W.parse('Petit village avec 15 habitants et deux ponts').people,15);
 assert.equal(W.parse('klein met 1 brug en 3 inwoners').people,3);
 assert.equal(W.config({look:'__proto__'}).look,'harbor');
 assert.deepEqual(W.generate(cfg),W.generate(cfg));
});
test('City routes and one-change recovery work across 72 settings',()=>{
 for(let i=0;i<72;i++){
  const cfg=W.config({seed:i+1,blocks:3+i%3,bridges:Math.floor(i/3)%4,people:i%2?40:0,density:i%2?15:95});
  const world=W.generate(cfg),report=W.audit(world);
  assert.equal(report.passed,!!cfg.bridges);
  assert.ok(W.validTrace(world,report.route));
  for(const person of world.people){
   const path=person.journey;
   assert.equal(path[0],path.at(-1));assert.ok(path.every((v,i)=>!i||W.adjacent(world,path[i-1]).includes(v)));
   assert.ok(world.cells[W.resident(person,30).tile]);
  }
  assert.ok(world.objects.length<4000);
  const repaired=W.recover(cfg);
  assert.equal(repaired.changed,!cfg.bridges);assert.ok(repaired.result.passed);
  assert.deepEqual(repaired.config,{...cfg,bridges:cfg.bridges||1});
 }
});
test('City files cannot introduce arbitrary recordings or game markup',()=>{
 const world=W.generate({...W.defaults,name:'</script><img src=x>',brief:'private idea'});
 for(const forged of [null,[],[1],[0,2],[0,0],[0,'1'],[0,-1]])assert.equal(W.validTrace(world,forged),false);
 const game=OrbitExport.playable(world);
 assert.doesNotMatch(game,/<img src=x>|private idea/);
 assert.equal(game.match(/<\/script>/gi).length,1);
 assert.throws(()=>OrbitExport.playable(W.generate({bridges:0})),/crossing/);
});
test('City GLB and native packages use the same geometry and no project text',()=>{
 const world=W.generate({...W.defaults,brief:'private notes',name:'private notes'});
 const files=OrbitExport.native(world);
 assert.equal(files.size,6);
 assert.equal(JSON.parse(files.get('city.json')).parts.length,world.objects.length);
 assert.equal(Buffer.from(files.get('city.glb')).toString('ascii',0,4),'glTF');
 for(const item of files.values())if(typeof item==='string')assert.doesNotMatch(item,/private notes/);
});
test('Specialist jobs require permission, respect the local queue and reject extra fields',async()=>{
 let consent=false,bad=false,calls=0,running=0,max=0;
 const source=readFileSync(new URL('../agent/host.js',import.meta.url),'utf8');
 const ctx={confirm:()=>consent,AbortController,setTimeout,clearTimeout,OrivaneSpeed:{schedule:f=>f()},
  OrivaneLocal:{mode:()=>'ollama',backendLabel:()=>'Ollama',request:async body=>{
   calls++;max=Math.max(max,++running);await new Promise(r=>setTimeout(r,3));running--;
   const text=body.messages[0].content;
   const reply=text.includes('Architecture')?{look:'autumn',density:45}:text.includes('Transport')?{blocks:4,bridges:1}:bad?{people:30,script:'x'}:{people:30};
   return {ok:true,json:async()=>({reply:JSON.stringify(reply)})};
  }}};
 vm.runInNewContext(source,ctx);
 const ctl=new AbortController(),plan=()=>ctx.OrivaneCity.plan('new city',ctl.signal,()=>{});
 await assert.rejects(plan,/skipped/);assert.equal(calls,0);consent=true;
 assert.equal((await plan()).people,30);assert.equal(calls,3);assert.equal(max,1);
 bad=true;await assert.rejects(plan,/invalid settings/);
 ctl.abort();await assert.rejects(plan);assert.equal(calls,6);
});
