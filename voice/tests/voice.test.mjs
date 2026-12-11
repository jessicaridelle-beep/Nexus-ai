import test from 'node:test';
import assert from 'node:assert/strict';
import {VOICES,encodeWav,voiceRequest,chunks,combineAudio,createVoiceEngine} from '../engine.js';
import {SOUNDS,EFFECTS,renderSound,processPCM} from '../audio.js';
test('28 genuine model preset identifiers, bounded English speech requests',()=>{
 assert.equal(VOICES.length,28);assert.equal(new Set(VOICES.map(v=>v.id)).size,28);
 assert.equal(voiceRequest(' Hello ',{voice:'bm_george',speed:1.05}).text,'Hello');
 assert.throws(()=>voiceRequest('hello',{voice:'invented'}));
 assert.throws(()=>voiceRequest('x'.repeat(2401)));
 assert.throws(()=>voiceRequest('hello',{speed:Infinity}));
});
test('all 24 sounds have nontrivial distinct bounded samples',()=>{
 const signatures=new Set();
 for(const s of SOUNDS){const {samples,sampleRate}=renderSound(s.id,.7);assert.equal(samples.length,Math.round(sampleRate*.7));assert(samples.every(x=>Number.isFinite(x)&&Math.abs(x)<=.85+1e-6));assert(samples.some(x=>Math.abs(x)>.01));signatures.add(samples.slice(50,100).join(','));}
 assert.equal(SOUNDS.length,24);assert.equal(signatures.size,24);
});
test('16 effects process actual audio, including delay tails and pitch speed',()=>{
 const a=Float32Array.from({length:2400},(_,i)=>Math.sin(i*.27)*.45);
 assert.equal(EFFECTS.length,16);
 for(const e of EFFECTS){const b=processPCM(a,24000,e.id,.7);assert(b.length);assert(b.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));if(e.id!=='clean')assert.notDeepEqual(b,a);}
 assert(processPCM(a,24000,'deep').length>a.length);
 assert(processPCM(a,24000,'echo').length>a.length);
 assert.deepEqual(processPCM(a,24000,'robot',0),a);
});
test('WAV output contains valid PCM bytes, clipping and RIFF headers',async()=>{
 const blob=encodeWav(new Float32Array([-1,.5,1,NaN]),24000),v=new DataView(await blob.arrayBuffer());
 assert.equal(blob.type,'audio/wav');assert.equal(blob.size,52);assert.equal(v.getUint32(24,true),24000);assert.equal(v.getUint32(40,true),8);assert.equal(v.getInt16(44,true),-32768);assert.equal(v.getInt16(48,true),32767);assert.equal(v.getInt16(50,true),0);
});
test('speech chunking preserves words and bounded length, PCM join inserts silence',()=>{
 const text='One small voice '.repeat(25).trim();assert.equal(chunks(text,28).join(' '),text);assert(chunks('a'.repeat(240)).every(s=>s.length<=240));
 assert.deepEqual([...combineAudio([Float32Array.of(1),Float32Array.of(2)],100,.02)],[1,0,0,2]);
});
test('neural bridge exports real returned PCM and supports cancellation',async()=>{
 let w,progress;
 const engine=createVoiceEngine({workerFactory:()=>w={postMessage(req){this.req=req;},terminate(){this.terminated=true;}}});
 const task=engine.synthesize('hello',{onProgress:p=>progress=p.stage});
 w.onmessage({data:{id:w.req.id,type:'progress',stage:'loading'}});assert.equal(progress,'loading');
 const samples=Float32Array.of(.1,.25,-.4);w.onmessage({data:{id:w.req.id,type:'result',samples:samples.buffer,sampleRate:24000}});
 const result=await task;assert.equal(result.blob.type,'audio/wav');assert.deepEqual(result.samples,samples);
 const controller=new AbortController(),task2=engine.synthesize('hello',{signal:controller.signal});controller.abort();await assert.rejects(task2,{name:'AbortError'});assert(w.terminated);
});
