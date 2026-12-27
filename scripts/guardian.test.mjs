import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import worker from "../worker.js";
import "../reflex.js";
const G=globalThis.OrivaneGuard,S=globalThis.OrivaneSpeed;
const q=(body,headers={})=>new Request("https://example.test/",{method:"POST",
 headers:{Origin:"https://jessicaridelle-beep.github.io","Content-Type":"application/json",...headers},
 body:JSON.stringify({messages:[{role:"user",content:"Say hello"}],...body})});
test("Guardian removes looping garbage across arbitrary chunk boundaries",()=>{
 for(const phrase of ["X T$$$$\n","I’m looping. ","word word "]){
  const prefix="The result is 6.",raw=prefix+"\n"+phrase.repeat(20);
  assert.equal(G.clean(raw),prefix+"\n\n"+G.note);
  for(const n of [1,3,11,45,300]){
   const g=G.loopGuard();let hit;
   for(let i=0;i<raw.length&&!hit;i+=n)hit=g.push(raw.slice(i,i+n));
   assert.ok(hit);assert.equal(G.corrected(raw,hit.keep),G.clean(raw));
  }
 }
});
test("Fenced code, requested repetitions and cards survive",()=>{
 const chant="Hello here! ".repeat(9);
 for(const prefix of ["\x60\x60\x60js\n","~~~html\n","[ORIVANE_CARD]"])assert.equal(G.clean(prefix+chant),prefix+chant);
 assert.equal(G.clean(chant,G.allow("Repeat this")),chant);
});
test("Stream correction retracts only the loop, with no second model request",async()=>{
 const parts=["Useful answer.\n",...Array(15).fill("X T$$$$\n")];let calls=0;
 const r=await worker.fetch(q({stream:true,richChat:true}),{AI:{async run(){
  calls++;return new ReadableStream({start(c){for(const response of parts)c.enqueue(new TextEncoder().encode("data: "+JSON.stringify({response})+"\n\n"));c.close();}});
 }}});
 let text="",stops=0;
 for(const line of (await r.text()).split("\n").filter(x=>x.startsWith("data: {"))){
  const p=JSON.parse(line.slice(6));
  if(p.orivaneEvent==="loop-stop"){stops++;text=text.slice(0,p.keep);}
  text+=p.response||"";
 }
 assert.equal(stops,1);assert.equal(calls,1);
 assert.equal(text.trim().split("\n")[0],"Useful answer.");assert.ok(!text.includes("$$$$"));
});
test("Bounded streaming read cuts off oversized and stalled input",async()=>{
 let cancelled=false;
 const stream=()=>new ReadableStream({start(c){c.enqueue(new Uint8Array(10));},cancel(){cancelled=true;}});
 await assert.rejects(G.bounded(new Response(stream()),9),/limit/);assert.ok(cancelled);
 await assert.rejects(G.bounded(new Response(stream()),15,5),/timed out/);
 assert.equal(await G.bounded(new Response("€"),3),"€");
});
test("Decode limits, binary text and invalid image signatures are enforced",()=>{
 assert.throws(()=>G.picture(new Uint8Array(8)));
 assert.equal(G.plain("\u0000"),false);assert.equal(G.plain("a\tb\nc"),true);
 const gif=Buffer.from("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==","base64");
 assert.deepEqual(G.picture(gif),{kind:"gif",width:1,height:1,frames:1});
 gif.writeUInt16LE(9000,6);assert.throws(()=>G.picture(gif),/dimensions/);
 assert.equal(G.jpeg("data:image/jpeg;base64,/9j/AAAA"),false);
});
test("The Worker rejects bad chat uploads before inference",async()=>{
 for(const [body,h,status] of [[{attachments:"a".repeat(12001)},{},400],[{attachments:"abc\0"},{},400],
  [{image:"data:image/jpeg;base64,/9j/AAAA"},{},400],[{},{"content-encoding":"gzip"},415],[{other:"a".repeat(1350001)},{},413]]){
  assert.equal((await worker.fetch(q(body,h),{})).status,status);
 }
});
test("Reflex calculates with precedence, deliberate cache scope and mixed languages",()=>{
 S.clear();assert.deepEqual(S.arithmetic("What is 17 times 6? Answer with the number only."),{answer:"102",cached:false});
 assert.ok(S.arithmetic("17*6").cached);assert.equal(S.arithmetic("(3+4)*2").answer,"14");
 assert.equal(S.arithmetic("combien font 10 fois 5 ?")?.answer,"50");
 for(const s of ["2026-12-20","let x = 5","5/0","one + two","4 5+3","2 + 3 and explain"])assert.equal(S.arithmetic(s),null);
 assert.ok(S.inspect("2 + 2 = 5").length);assert.equal(S.quick("Fix this","en",false),undefined);
});
function local(fetch,mode="ollama"){
 const context=vm.createContext({document:{readyState:"loading",addEventListener(){}},Response,AbortController,setTimeout,clearTimeout,
  TextEncoder,TextDecoder,ReadableStream,fetch,localStorage:{getItem:()=>JSON.stringify({mode,ollamaModel:"fixture",fallback:true})}});
 vm.runInContext(readFileSync("local-ai.js","utf8").replace("ollamaReady=false,quota","ollamaReady=true,quota"),context);
 return context.OrivaneLocal;
}
const msg={messages:[{role:"user",content:"Hello"}],stream:true,richChat:true};
test("Local stream emits before completion, handles split UTF-8 and reports real generation rate",async()=>{
 const gate=Promise.withResolvers();
 const client=local(async(_,options)=>{
  assert.equal(JSON.parse(options.body).stream,true);
  return new Response(new ReadableStream({async start(c){
   const b=new TextEncoder().encode('{"message":{"content":"🔑"}}\n');
   c.enqueue(b.slice(0,b.length-6));c.enqueue(b.slice(b.length-6));await gate.promise;
   c.enqueue(new TextEncoder().encode('{"done":true,"eval_count":15,"eval_duration":500000000}'));c.close();
  }}));
 });
 const res=await client.request(msg),r=res.body.getReader(),d=new TextDecoder();
 assert.match(d.decode((await r.read()).value),/answer-started/);
 assert.match(d.decode((await r.read()).value),/🔑/);gate.resolve();
 assert.match(d.decode((await r.read()).value),/"rate":30/);
});
test("Auto switches once on quota and keeps rate limits, offline and images separate",async()=>{
 let localCalls=0,offline=false;
 const client=local(async url=>{
  if(url.endsWith("/api/chat")){localCalls++;return new Response('{"message":{"content":"OK"},"done":true}\n');}
  if(offline)throw Error("offline");
  return new Response("",{headers:{"Content-Type":"text/event-stream"}});
 },"auto");
 assert.equal(client.takeFallback(await client.request(msg),"model_rate_limited"),null);
 assert.equal(client.takeFallback(await client.request({...msg,image:"test"}),"model_quota"),null);
 offline=true;await assert.rejects(client.request(msg),/offline/);offline=false;
 const r=await client.request(msg),next=await client.takeFallback(r,"model_quota");
 assert.match(await next.text(),/OK/);assert.equal(client.takeFallback(r,"model_quota"),null);assert.equal(localCalls,1);
});

test("Opt-in Ollama routes use the short and deep presets, preserving the first token and full order",async()=>{
 const seen=[];
 const context=vm.createContext({document:{readyState:"loading",addEventListener(){}},Response,AbortController,setTimeout,clearTimeout,
  TextEncoder,TextDecoder,ReadableStream,fetch:async(url,args)=>{
   assert.equal(url,"http://127.0.0.1:11434/api/chat");
   seen.push(JSON.parse(args.body).model);
   return new Response(["A","B","C","D"].map(content=>JSON.stringify({message:{content}})).join("\n")+'\n{"done":true}\n');
  },localStorage:{getItem:()=>JSON.stringify({mode:"ollama",ollamaModel:"general",quickModel:"light",reasonModel:"reason"})}});
 vm.runInContext(readFileSync("local-ai.js","utf8"),context);
 for(const extra of [{mode:"fast"},{mode:"pro"},{mode:"thinking"},{mode:"fast",developerMode:true}]){
  const res=await context.OrivaneLocal.request({...msg,...extra});
  const events=(await res.text()).trim().split("\n\n").map(row=>JSON.parse(row.slice(6)));
  assert.equal(events[1].response,"A");assert.equal(events.map(x=>x.response||"").join(""),"ABCD");
  assert.equal(events.at(-1).orivaneEvent,"done");assert.ok(events.length<6);
 }
 assert.deepEqual(seen,["light","reason","reason","general"]);
});
