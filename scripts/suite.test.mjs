import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync, writeFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import "../agent-tools.js";
import "../reply-ui.js";
import "../guardian.js";
import "../reflex.js";
import "../connect.js";
import "../project-kit.js";
import "../intelligence.js";

const C=globalThis.OrivaneConnect, P=globalThis.OrivaneProjects, I=globalThis.OrivaneIntelligence;
const S=globalThis.OrivaneSpeed;
const signal=()=>new AbortController().signal;
const mockGlobals=(t,values)=>{
 for(const [key,value] of Object.entries(values)){
  const prev=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{value,configurable:true});
  t.after(()=>prev?Object.defineProperty(globalThis,key,prev):delete globalThis[key]);
 }
};
test("Router respects explicit models, attachments, one-shot Overdrive and coding preferences",()=>{
 const base={text:"compare two graphs",mode:"fast",turn:{},settings:{router:true}};
 assert.equal(I.route(base),"thinking");
 for(const key of ["image","restricted","armed","pinned"])assert.equal(I.route({...base,[key]:true}),"fast");
 assert.equal(I.route({...base,mode:"pro"}),"pro");
 assert.equal(I.route({...base,turn:{development:true},settings:{coding:"pro"}}),"pro");
 assert.equal(I.route({...base,settings:{}}),"fast");
 assert.equal(I.route({...base,text:"a".repeat(2200)}),"pro");
});
test("Context compression preserves current request and user/assistant pairs",()=>{
 const threads=["a","b","c","d","e"].map((x,i)=>({role:i%2?"assistant":"user",content:x.repeat(1010)}));
 assert.deepEqual(I.compress(threads,{},3200),threads.slice(2));
 assert.deepEqual(I.compress(threads,{},1100),threads.slice(-1));
 assert.equal(I.compress(threads,{literal:true},100),threads);
 assert.equal(I.compress(threads,{development:true},100),threads);
 const smaller=I.compress(threads,{},2300);
 assert.equal(smaller[2],threads[4]);
 assert.equal(smaller.map(x=>x.content).join("").length,2300);
});
test("Independent roles run together, judge receives both drafts and no other history",async t=>{
 mockGlobals(t,{OrivaneLocal:{mode:()=>"cloud"}});
 let live=0,peak=0;const calls=[];
 const result=await I.team({kind:"council",targets:["selected"],text:"Explain waves",signal:signal(),call:async q=>{
  calls.push(q);peak=Math.max(++live,peak);
  await new Promise(resolve=>setImmediate(resolve));live--;
  return {reply:q.mode+" solution"};
 }});
 assert.equal(peak,2);assert.equal(calls.length,3);assert.equal(result[2].role,"Judge");
 assert.ok(!calls[0].context&&!calls[1].context);
 assert.match(calls[2].context,/fast solution.*thinking solution/s);
 assert.equal(calls[2].final,true);
});
test("Arena is blind to other answers and a cancelled reviewer cannot advance",async t=>{
 mockGlobals(t,{OrivaneLocal:{mode:()=>"ollama"}});
 const ctl=new AbortController(),calls=[];
 const args={signal:ctl.signal,text:"abcd",targets:["selected"],call:async q=>{calls.push(q);return {reply:"OK"};}};
 await I.team({...args,kind:"arena"});
 assert.deepEqual(calls.map(c=>[c.mode,c.context]),[["fast",""],["pro",""]]);
 ctl.abort();
 await assert.rejects(I.team({...args,kind:"verify"}),{name:"AbortError"});
 assert.equal(calls.length,2);
});
test("Development, verification and collective reviews consume distinct role drafts",async t=>{
 mockGlobals(t,{OrivaneLocal:{mode:()=>"cloud"}});
 for(const [kind,n] of [["code",4],["collective",4],["verify",2]]){
  const calls=[];
  await I.team({kind,text:"A task",signal:signal(),targets:["selected"],call:async q=>{calls.push(q);return {reply:"ok"};}});
  assert.equal(calls.length,n);assert.equal(calls.at(-1).context.split("ok").length,n);
  if(kind==="code"){
   assert.match(calls[1].context,/Architect/);
   assert.match(calls[2].context,/Developer/);
   assert.match(calls[3].context,/Tester/);
  }
 }
});
test("Gaming mode queues model work, prioritizes chat, and drops cancelled jobs",async t=>{
 mockGlobals(t,{localStorage:{getItem:()=>'{"gaming":true}'}});
 let finish;const order=[],c=new AbortController();
 const first=S.schedule(()=>new Promise(r=>{finish=r;}));
 const queued=S.schedule(()=>order.push("review"),2);
 const chat=S.schedule(()=>order.push("chat"),0);
 const cancel=S.schedule(()=>order.push("cancelled"),1,c.signal);
 c.abort();await assert.rejects(cancel,{name:"AbortError"});
 assert.deepEqual(order,[]);finish();await Promise.all([first,queued,chat]);
 assert.deepEqual(order,["chat","review"]);
});
test("Predictive workspace choices and evidence-based warnings",()=>{
 assert.equal(S.route("look at my recording"),"vision");
 assert.equal(S.route("connect to blender"),"connect");
 assert.equal(S.route("debug this script"),"forge");
 assert.equal(S.route("hey"),"");
 assert.equal(S.inspect("2 + 3 = 5").length,0);
 assert.match(S.inspect("2 + 3 = 8").join(""),/calculator gives 5/);
});
test("Explicit endpoint and supported repository file rules",()=>{
 assert.equal(C.endpoint("http://127.0.0.1:8765/mcp"),"http://127.0.0.1:8765/mcp");
 for(const value of ["http://example.test/","https://user@example.test/","https://example.test/?q=1","file:///tmp/"])
  assert.throws(()=>C.endpoint(value));
 for(const name of ["a/.env","../test.js","secret.txt","CON.js","/dev/a.py","a/ /b.js","test.zip","vendor/a.ts","test/ .js"])
  assert.equal(C.safeFile(name),false,name);
 assert.equal(C.githubURL("owner/code","file","My UI/test.js"),"https://api.github.com/repos/owner/code/contents/My%20UI/test.js");
 assert.throws(()=>C.githubURL("owner/..","tree"));
});
test("GitHub filters tree results and splits issues from pull requests",async t=>{
 t.after(()=>C.disconnect());
 mockGlobals(t,{confirm:()=>true,fetch:async(url,params)=>{
  assert.equal(params.credentials,"omit");assert.equal(params.redirect,"error");
  if(url.includes("/git/trees/"))return Response.json({tree:["lib/app.js",".env","node_modules/demo.js"].map(path=>({path,size:12,type:"blob"}))});
  const item={number:1,title:"Title",html_url:"https://github.com/x/y/issues/1"};
  return Response.json([item,{...item,pull_request:{}}]);
 }});
 assert.deepEqual((await C.github("a/b","tree")).files,["lib/app.js"]);
 assert.equal((await C.github("a/b","issues")).length,1);
});
test("Revoking a specific permission aborts its pending work",()=>{
 const one=C.grant("https://one.test","read",()=>true),two=C.grant("https://two.test","read",()=>true);
 C.revoke([...C.grants.keys()][0]);assert.ok(one.aborted);assert.ok(!two.aborted);
 C.disconnect();assert.ok(two.aborted);assert.equal(C.grants.size,0);
 assert.throws(()=>C.grant("https://one.test","read",()=>false));
});
test("MCP reads matching event without waiting for a long-lived response to close",async t=>{
 let ended=false,approvals=0;
 const methods=[];
 t.after(()=>C.disconnect());
 mockGlobals(t,{fetch:async(url,opts)=>{
  const {method,id}=JSON.parse(opts.body);methods.push(method);
  if(method==="initialize")return Response.json({jsonrpc:"2.0",id,result:{protocolVersion:"2025-11-25"}},{headers:{"Mcp-Session-Id":"demo"}});
  assert.equal(opts.headers["Mcp-Session-Id"],"demo");
  if(method==="notifications/initialized")return new Response(null,{status:202});
  if(method==="tools/list")return Response.json({jsonrpc:"2.0",id,result:{tools:[{name:"list_files",annotations:{readOnlyHint:true}},{name:"change"}]}});
  const reply={jsonrpc:"2.0",id,result:{content:[{type:"text",text:"é"}]}};
  const data=new TextEncoder().encode(': keepalive\r\n\r\ndata: {"jsonrpc":"2.0","method":"notice"}\n\ndata: '+JSON.stringify(reply)+"\n\n");
  return new Response(new ReadableStream({start(c){for(const b of data)c.enqueue(Uint8Array.of(b));},cancel(){ended=true;}}),{headers:{"Content-Type":"text/event-stream; charset=utf-8"}});
 }});
 const client=await C.connectMCP("https://example.test/mcp","2025-11-25",()=>++approvals>0);
 await assert.rejects(client.invoke("change","{}"),/read-only/);
 assert.equal((await client.invoke("list_files","{}")).content[0].text,"é");
 assert.ok(ended);assert.equal(approvals,2);
 assert.deepEqual(methods,["initialize","notifications/initialized","tools/list","tools/call"]);
 C.disconnect();await assert.rejects(client.invoke("list_files","{}"),{name:"AbortError"});
});
test("Server picker uses job count and latency. Each generation needs consent",async t=>{
 const nodes=[5,2,3].map((latency,i)=>({url:"https://example.test/v1",model:"m"+i,jobs:i===1?1:0,latency,signal:signal(),active:true}));
 assert.equal(C.choose(nodes),nodes[2]);
 let calls=0;
 mockGlobals(t,{fetch:async(url,opts)=>{calls++;assert.equal(JSON.parse(opts.body).messages[1].content,"demo");return Response.json({choices:[{message:{content:"Result"}}]});}});
 await assert.rejects(C.generate("demo",signal(),nodes[2],()=>false));
 assert.equal(calls,0);
 assert.equal((await C.generate("demo",signal(),nodes[2],()=>true)).reply,"Result");
 assert.equal(calls,1);assert.equal(nodes[2].jobs,0);
});
test("Local plugin steps are deterministic, limited and cannot execute scripts",()=>{
 assert.equal(C.apply(" Z \na\na \n",["trim","unique","lower","sort"]),"a\nz");
 assert.equal(C.apply("één deux",["count"]),"2 words");
 assert.throws(()=>C.apply("bad",["script"]));
 assert.throws(()=>C.apply("[".repeat(50)+"0"+"]".repeat(50),["json"]));
 assert.throws(()=>C.apply("x".repeat(30001),["trim"]));
});
test("Project scan finds symbols and missing imports, dependencies modify a copy",()=>{
 const data=new Map([["index.js",'import "./missing.js";\nimport f from "demo";\nexport function run(){}']]);
 const info=P.scan(data);assert.deepEqual(info.missing,["demo"]);
 assert.equal(info.symbols[0].line,3);assert.match(info.problems[0],/missing/);
 const saved=P.dependency(data,"demo","^1.0.0");
 assert.ok(!data.has("package.json"));assert.deepEqual(P.scan(saved).missing,[]);
 assert.deepEqual(P.scan(P.dependency(saved,"demo","",true)).missing,["demo"]);
 assert.throws(()=>P.dependency(data,"demo","latest"));
});
test("All four starters survive project export and reopening",()=>{
 for(const platform of Object.keys(P.platforms)){
  const files=P.starter("New <test>","A goal",platform);
  const reopened=P.fromExport(JSON.stringify({name:"New test",files:Object.fromEntries(files),platform,goal:"A goal"}));
  assert.deepEqual(reopened.files,files);assert.equal(reopened.platform,platform);
  assert.match(P.briefing(files,"README.md","Review",platform),/Review/);
 }
 assert.throws(()=>P.fromExport('{"files":{"../a.js":"data"}}'));
 assert.throws(()=>P.validate(new Map([["A.js","x"],["a.js","y"]])));
});
test("Generated web project tests run against the actual exported contents",t=>{
 const dir=mkdtempSync(join(tmpdir(),"orivane-suite-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const files=P.starter("Demo");
 for(const [path,data] of files)writeFileSync(join(dir,path),data);
 const env={...process.env};delete env.NODE_TEST_CONTEXT;
 const result=execFileSync(process.execPath,["--test","--test-reporter=tap","project.test.mjs"],{cwd:dir,env,encoding:"utf8"});
 assert.match(result,/# pass 9/);
 writeFileSync(join(dir,"index.html"),"<main>Incomplete</main>");
 assert.throws(()=>execFileSync(process.execPath,["--test","project.test.mjs"],{cwd:dir,env,stdio:"pipe"}));
 assert.match(result,/viewport/i);
});
test("Project builder converts named complete replies to reviewable files and rejects incomplete projects",()=>{
 const prompt=P.design("My UI","Make a timer","Web");
 assert.match(prompt,/Make a timer/);assert.match(prompt,/index\.html/);
 assert.throws(()=>P.design("Demo","   ","Web"));
 const mark="\x60\x60\x60",body="<html><body>Working</body></html>",reply=[mark+"file:index.html",body,mark,mark+"file:app.js","const demo=1;",mark].join("\n");
 const files=P.proposal(reply,"Demo","A goal","Web");
 assert.equal(files.get("index.html"),body);assert.ok(files.has("app.js"));
 assert.ok(files.has("project.test.mjs"));assert.match(files.get("README.md"),/A goal/);
 assert.equal(P.proposal(mark+"html\n"+body+"\n"+mark,"a","b","Web").get("index.html"),body);
 assert.throws(()=>P.proposal(reply.slice(0,-3),"a","b","Web"));
 assert.throws(()=>P.proposal(reply,"a","b","Unity"));
 assert.throws(()=>P.proposal(reply.replace("app.js","../app.js"),"a","b","Web"));
});
test("Project generation submits one isolated brief and only asks for code",async t=>{
 let requests=0;
 mockGlobals(t,{document:{documentElement:{lang:"fr"}},OrivaneLocal:{mode:()=>"cloud",request:async payload=>{
  requests++;assert.ok(payload.developerMode);assert.equal(payload.reviewOnly,false);
  assert.deepEqual(payload.messages,[{role:"user",content:"Create a timer"}]);
  assert.equal(payload.attachments,"");assert.equal(payload.language,"fr");
  return Response.json({reply:"Draft!"});
 }}});
 assert.equal((await I.buildProject({text:"Create a timer",signal:signal()})).reply,"Draft!");
 assert.equal(requests,1);
});
test("World responds to rainfall and stays within the simulated limits",()=>{
 const start={day:0,plants:640,herd:120};
 assert.ok(P.step(start,1,.1).plants>P.step(start,0,.1).plants);
 let state=start;
 for(let i=0;i<5000;i++)state=P.step(state,2,.2);
 assert.equal(state.day,5000);assert.ok(state.plants>=0&&state.plants<=1000&&state.herd>=0&&state.herd<=2000);
});
