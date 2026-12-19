import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import "../chat-intent.js";
import "../agent-tools.js";
import "../runtime.js";
import "../evolution.js";
const R=globalThis.OrivaneRuntime,A=globalThis.OrivaneAgent,L=globalThis.OrivaneLab;
test("Evolution Lab synthetic inputs route correctly without real user data",()=>{
 const {rows,total,ms}=L.run();
 assert.ok(total>=55&&ms>=0);
 assert.deepEqual(rows.filter(x=>!x.passed),[]);
 assert.deepEqual(L.world(),L.world());
 assert.equal(L.evaluate({prompt:"hello",expected:"settings"}).passed,false);
});
test("Observer loads static routing only, with matching offline assets",()=>{
 const html=readFileSync("lab.html","utf8");
 const scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(scripts.map(s=>s.split("?")[0]),["chat-intent.js","agent-tools.js","evolution.js"]);
 const sw=readFileSync("sw.js","utf8");
 for(const file of scripts)assert.ok(sw.includes("./"+file));
 assert.ok(sw.includes('"./lab.html"'));
});
test("Workspace suggestions require a clear target and a separate action",()=>{
 for(const [id,title] of A.deskViews){
  const suggestion=A.studioReply("Open "+title);
  assert.equal(A.parseReply(suggestion).plans[0].actions[0].view,id,title);
 }
 for(const s of ["I love Forge","DNA","what does vision mean","don't open Forge","give me a timeline of WWI","quote open Vision","Help me use ORIVANE Forge to build a tracker"])assert.equal(A.studioReply(s),null,s);
});
test("Personality settings reject unknown voices, clamp limits and preserve deliberate choices",()=>{
 assert.equal(Object.keys(R.voices).length,7);
 const cfg=R.config({voice:"unknown",minutes:3,count:184,adaptive:"yes",trigger:"a".repeat(90)});
 assert.equal(cfg.count,16);assert.equal(cfg.minutes,2);assert.equal(cfg.voice,"Normal");assert.equal(cfg.adaptive,false);
 assert.equal(cfg.trigger.length,80);assert.equal(R.tone(cfg),"");
 assert.match(R.tone(R.config({voice:"Custom",custom:"Always use examples."})),/Always use examples/);
 assert.equal(R.config({count:-1}).count,2);
});
test("Triggers match one typo, preserve literals, and respect probability",()=>{
 const cfg=R.config({trigger:"fix my pancake",responses:"A\nB\nhttps://example.test\n<script>",frequency:50});
 assert.equal(R.scripted("fix my panckae!",cfg,()=>0),"A");
 assert.equal(R.scripted("fix my pancak",cfg,()=>.9),"");
 assert.equal(R.scripted("fix my pancake",R.config({...cfg,frequency:100}),()=>.9),"B");
 for(const text of ['"fix my pancake"',"translate fix my pancake","fix my pancake 2","fix my pan","fix my pancakes today","https://fix.my/pancake"])assert.equal(R.scripted(text,cfg,()=>0),"");
});
test("Adaptive reasoning is opt-in and respects selected modes",()=>{
 const p=R.config({adaptive:true,effort:"Maximum"});
 assert.equal(R.modeFor("Can u cdoe a gmae","fast",R.config(),false),"fast");
 assert.equal(R.modeFor("Can u cdoe a gmae","fast",p,false),"thinking");
 assert.equal(R.modeFor("Wait lol 😭","fast",p,false),"fast");
 assert.equal(R.modeFor("hello","pro",p,false),"pro");
 assert.equal(R.modeFor("hello","fast",p,true),"pro");
 assert.equal(R.elapsed(65325),"1m 05s");
});
test("Chart input is bounded and labels stay plain text",()=>{
 assert.deepEqual(R.chart(R.chartCommand("/chart December=1.5, January=-2").split("\n")[1]).rows,[["December",1.5],["January",-2]]);
 for(const s of ["","{}","null",'{"title":"t","rows":[["a",3],["b",1e999]]}',"a".repeat(5000)])assert.equal(R.chart(s),null);
 for(const cmd of ["/chart hello","/chart January=3, shoes=abc","/chart A=1, <i>=2"])assert.ok(!R.chartCommand(cmd).includes("orivane-chart"));
});
test("Review time is measured, not estimated, and reaching the time budget stops all work",async()=>{
 let clock=30;
 const run=R.job({minutes:2},true,()=>{},()=>clock);
 run.enable(true);
 try{
  let calls=0;
  await assert.rejects(run.review({messages:[{role:"user",content:"hello"}]},async()=>{
   calls++;clock+=120000;return Response.json({reply:"late"});
  }),{name:"AbortError"});
  assert.equal(calls,1);assert.equal(run.reason,"Time limit reached");
 }finally{assert.equal(run.finish("Interrupted").ms,120000);}
});
for(const count of [2,3,6,10,16]){
 test("Overdrive limits sequential calls, including the final response, to "+count,async()=>{
  const run=R.job({count},true);
  const input={messages:Array.from({length:11},(_,i)=>({role:i%2?"assistant":"user",content:"x".repeat(i===10?6000:2000)})),research:true,mode:"pro",stream:true};
  const calls=[];let inFlight=false;
  async function transport(body,status,signal){
   assert.equal(inFlight,false);inFlight=true;
   assert.equal(signal,run.signal);assert.equal(body.overdrive,true);
   assert.ok(body.messages.length<=12);
   assert.ok(body.messages.every((m,i)=>!i||m.role!==body.messages[i-1].role));
   assert.ok(body.messages.every(m=>m.content.length<=6000));
   assert.ok(body.messages.reduce((n,m)=>n+m.content.length,0)<=30000);
   if(body.reviewOnly){assert.equal(body.stream,false);assert.equal(body.research,false);}
   calls.push(body);await Promise.resolve();inFlight=false;return Response.json({reply:"Review ".repeat(600)});
  }
  run.enable(true);
  try{
   await run.review(input,transport);
   await run.request(input,transport);
   await assert.rejects(run.request(input,transport),/request limit/);
   assert.equal(calls.length,count);assert.equal(calls.filter(x=>x.reviewOnly).length,count-1);
   assert.equal(calls.at(-1).research,true);
   assert.equal(calls.at(-1).messages.at(-1).content,"x".repeat(6000));
   assert.match(calls.at(-1).messages.at(-2).content,/Unverified review notes/);
  }finally{run.finish("Complete");}
 });
}
for(const mode of ["ollama","cloud"]){
 test(mode+" transport abort cancels the underlying fetch and starts no second request",async()=>{
  let calls=0,stopped=false;
  const ctx=vm.createContext({document:{readyState:"loading",addEventListener(){}},
   Response,AbortController,setTimeout,clearTimeout,
   localStorage:{getItem:()=>JSON.stringify({mode,ollamaModel:"fixture"})},
   fetch:async(_,opts)=>{
    calls++;
    return new Promise((resolve,reject)=>opts.signal.addEventListener("abort",()=>{stopped=true;reject(opts.signal.reason);}));
   }});
  vm.runInContext(readFileSync("local-ai.js","utf8"),ctx);
  const run=R.job({},false);
  const reply=run.request({messages:[{role:"user",content:"hello"}]},ctx.OrivaneLocal.request);
  run.stop();await assert.rejects(reply,{name:"AbortError"});run.finish("Interrupted");
  assert.equal(stopped,true);assert.equal(calls,1);
 });
}

test("On-device interrupt frees the next request without starting a second model",async()=>{
 const events=[];
 class Worker {
  postMessage(m){
   events.push(m.op);
   if(m.op==="load"||m.op==="chat"&&events.includes("interrupt"))queueMicrotask(()=>this.onmessage({data:{id:m.id,type:"done",result:{reply:"ready"}}}));
   else if(m.op==="chat")this.active=m.id;
   else if(m.op==="interrupt")queueMicrotask(()=>this.onmessage({data:{id:this.active,type:"done",result:{reply:"partial"}}}));
  }
  terminate(){events.push("terminate");}
 }
 const ctx=vm.createContext({document:{readyState:"loading",addEventListener(){}},
  Response,AbortController,setTimeout,clearTimeout,Worker,navigator:{gpu:{requestAdapter:async()=>({features:new Set(["shader-f16"]),limits:{}})}},
  localStorage:{getItem:()=>JSON.stringify({mode:"webgpu"})}});
 const source=readFileSync("local-ai.js","utf8").replace("globalThis.OrivaneLocal={request","globalThis.OrivaneLocal={loadModel,request");
 vm.runInContext(source,ctx);
 const local=ctx.OrivaneLocal;
 await local.loadModel(()=>{});
 const controller=new AbortController(),body={messages:[{role:"user",content:"hello"}]};
 const pending=local.request(body,()=>{},controller.signal);controller.abort();
 await assert.rejects(pending,{name:"AbortError"});
 const reply=await local.request(body);
 assert.equal((await reply.json()).reply,"ready");
 assert.deepEqual(events,["load","chat","interrupt","chat"]);
});

test("Single-file preview builds with offline controls and rejects remote requests",async()=>{
 const folder=mkdtempSync(join(tmpdir(),"orivane-offline-"));
 try{
  const path=join(folder,"preview.html");
  execFileSync(process.execPath,["scripts/build-workspace-preview.mjs",path]);
  const html=readFileSync(path,"utf8");
  assert.match(html,/connect-src 'none'/);
  assert.match(html,/worker-src 'none'/);
  assert.match(html,/data-part="desk.js"/);
  assert.match(html,/data-part="preview-controls"/);
  assert.doesNotMatch(html,/data-part="install.js"/);
  const files=new Map([["orivane-studio-v2","real context"]]);
  const ctx=vm.createContext({document:{addEventListener(){}},Response,localStorage:{
    get length(){return files.size;},key:i=>Array.from(files.keys())[i],getItem:k=>files.get(k),setItem:(k,v)=>files.set(k,v),removeItem:k=>files.delete(k)
  }});
  ctx.window=ctx;
  vm.runInContext(html.match(/<script data-part="preview-offline">([\s\S]*?)<\/script>/)[1],ctx);
  assert.equal((await ctx.fetch("https://test.invalid")).status,503);
  assert.equal(ctx.localStorage.getItem("orivane-studio-v2"),null);
  ctx.localStorage.setItem("orivane-studio-v2","local demo");
  ctx.localStorage.clear();
  assert.equal(files.get("orivane-studio-v2"),"real context");
 }finally{rmSync(folder,{recursive:true,force:true});}
});

test("A warm shell serves exact versioned assets locally and refreshes documents, reports and new versions",async()=>{
 const handlers={},network=[],hit=new Response("cached"),cache={match:async()=>hit,put:async()=>{}};
 const origin="https://example.test/ORIVANE/";
 const scope=vm.createContext({URL,Request,Response,caches:{open:async()=>cache},
  self:{location:new URL("sw.js",origin),addEventListener:(type,fn)=>{handlers[type]=fn;}},
  fetch:async request=>{network.push(request.url);return new Response("live");}});
 vm.runInContext(readFileSync("sw.js","utf8"),scope);
 const current=readFileSync("index.html","utf8").match(/src="(script\.js\?v=\d+)"/)[1];
 async function get(path,cache="default",mode="cors"){
  let promise;
  handlers.fetch({request:{url:new URL(path,origin).href,method:"GET",mode,cache},respondWith:p=>promise=p});
  return (await promise)?.text();
 }
 assert.equal(await get(current),"cached");
 assert.equal(network.length,0);
 assert.equal(await get(current,"reload"),"live");
 assert.equal(await get("script.js?v=999999"),"live");
 assert.equal(await get("Orivane-report.json"),"live");
 assert.equal(await get("index.html","default","navigate"),"live");
 assert.equal(await get("https://example.org/chat"),undefined);
 assert.equal(network.length,4);
});
test("Activity descriptions follow actual phases and restrict speech to supported phrases",()=>{
 assert.equal(R.activity("Requesting fast response",true),"coding");
 assert.equal(R.activity("Requesting fast response",false),"request");
 assert.equal(R.activity("Searching the web"),"search");
 assert.equal(R.activity("Writing code"),"code");
 assert.equal(R.activity("Using custom name"),"");
 assert.equal(R.phrase("code","fr-BE"),"J’écris le code…");
 let now=0,cancels=0;const spoken=[];
 const narrator=R.narrator({speak:u=>spoken.push(u),cancel:()=>cancels++},
  class {constructor(text){this.text=text;}},()=>now);
 assert.equal(narrator.say("private task from user","en"),false);
 assert.equal(narrator.say("search","en"),true);
 assert.equal(narrator.say("code","en"),false);
 spoken[0].onend();
 assert.equal(narrator.say("code","en"),false);
 now=4100;
 assert.equal(narrator.say("code","fr"),true);
 assert.equal(spoken[1].text,R.phrase("code","fr"));
 narrator.stop();narrator.stop();
 assert.equal(cancels,1);
 assert.equal(spoken.length,2);
});
test("Code fence types retain file names, languages and matching lengths",async()=>{
 await import("../reply-ui.js");
 const ui=globalThis.OrivaneReplies;
 assert.equal(ui.fence("\x60\x60\x60file:src/components/main.js").path,"src/components/main.js");
 assert.equal(ui.fence("~~~C#").language,"c#");
 assert.equal(ui.fence("\x60\x60\x60 python").language,"python");
 assert.equal(ui.fence("normal prose"),null);
 assert.ok(ui.closes("  ~~~ ","~~~"));
 assert.ok(!ui.closes("\x60\x60\x60","~~~"));
 assert.ok(!ui.closes("~~~js","~~~"));
 assert.ok(!ui.closes("~~~","~~~~"));
});
test("Move file metadata out of the source only when it matches the language",async()=>{
 await import("../reply-ui.js");
 const tick="\x60\x60\x60",convert=globalThis.OrivaneReplies.normalizeFiles;
 const html="<!DOCTYPE html>\n  <main>hello</main>";
 assert.equal(convert(tick+"html\nfile:index.html\n"+html+"\n"+tick),tick+"file:index.html\n"+html+"\n"+tick);
 for(const literal of ["text\nfile:abc.txt","html\nfile:abc.js","py\nx=1\nfile:abc.py","file:one.js\nfile:abc.js"]){
  const value=tick+literal+"\nfoo\n"+tick;assert.equal(convert(value),value);
 }
});
