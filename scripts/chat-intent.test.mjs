// Run from the repository root with node --test scripts/chat-intent.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import "../chat-intent.js";
import "../agent-tools.js";
import "../runtime.js";
import worker from "../worker.js";

const jpeg="data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYxLjE5LjEwMQD/2wBDAAgEBAQEBAUFBQUFBQYGBgYGBgYGBgYGBgYHBwcICAgHBwcGBgcHCAgICAkJCQgICAgJCQoKCgwMCwsODg4RERT/xABMAAEBAAAAAAAAAAAAAAAAAAAABwEBAQAAAAAAAAAAAAAAAAAABQcQAQAAAAAAAAAAAAAAAAAAAAARAQAAAAAAAAAAAAAAAAAAAAD/wAARCAAQABADASIAAhEAAxEA/9oADAMBAAIRAxEAPwCOAL+Lf//Z";
const {interpret,relevantFacts,recentMessages}=globalThis.OrivaneChat;
const agent=globalThis.OrivaneAgent;
const user=content=>({role:"user",content});
const answer=content=>({role:"assistant",content});
const examples=[
  ["acctually","actually"],
  ["pls exprot my blendre texutres","please export my blender textures"],
  ["stpp exproter la vdo","s'il te plait exporter la video"],
  ["gwn de vidoe bewerken","gewoon de video bewerken"],
  ["chnage teh setings","change the settings"],
  ["whta r u doign","what are you doing"],
  ["it dont wokr","it don't work"],
  ["bro ts is cooked","bro this is cooked"],
  ["nvm i foudn it","never mind i found it"],
  ["ad taht to orivnae","add that to orivane"],
  ["stp opne teh vidoe ediotr","s'il te plait open the video editor"],
  ["Open de instellignen","open de instellingen"],
  ["openn the settigns","open the settings"],
  ["change the settings","change the settings"]
];
for(const [raw,expected] of examples){
  test("Interpret "+raw,()=>assert.equal(interpret(raw).query,expected));
}
test("Preserve code, quotations, links, exact output, units and model names",()=>{
  for(const sample of [
    "https://example.com/chnage?doign=whta", "src/orivnae.js", "my_chnage.json",
    "RTX 5070 12 GB 1.5 kg 25€", '"chnage teh setings"', "«opne teh setings»",
    "const whta = 'teh';", "repeat exactly chnage teh setings", "spell acctually",
    "whta@example.org", "\x60wokr\x60", "\x60\x60\x60js\nwhta\n\x60\x60\x60"
  ]){
    assert.deepEqual(interpret(sample).hints,[],sample);
    assert.equal(agent.studioReply(sample),null,sample);
  }
  assert.deepEqual(interpret("whta is \x60chnage\x60 in src/orivnae.js?").hints,["whta → what"]);
});
test("Offer only the requested view without applying any changes",()=>{
  for(const [request,view] of [
    ["chnage teh setings","settings"],["ouvre les paramètres","settings"],
    ["Open de instellignen","settings"],["opne kio voice","voice"],
    ["opne teh vidoe ediotr","video"],["Ouvre le studio de modélisation","modeling"],
    ["opne 3d stduio","modeling"],["Where is the modeling studio?","modeling"]
  ]){
    assert.deepEqual(agent.parseReply(agent.studioReply(request)).plans,[{actions:[{op:"open",view}]}],request);
  }
  for(const request of ["Do not open 3D Studio","don't opne settings","I love the video editor",
    "compare the video editor and 3D Studio","fix the video editor","Can you explain my video editor error?",
    "Can you find the editing app on my phone?", "open settings or 3D studio","I have a 3D printer"]){
    assert.equal(agent.studioReply(request),null,request);
  }
});
test("A shared editor keyword does not bring unrelated 3D notes into a video request",()=>{
  const facts=[{text:"My 3D editor uses Blender"},{text:"My video editor uses a long fade"}];
  assert.deepEqual(relevantFacts(facts,interpret("export my vidoe from the editor")),[facts[1].text]);
  assert.deepEqual(relevantFacts(facts,interpret("my blender editor")),[facts[0].text]);
  assert.equal(relevantFacts(facts,interpret("my 3D editor and video editor")).length,2);
});
test("Distinguish development requests from conversation",()=>{
  for(const s of ["Code me a game","Can u cdoe me a gmae","build a video editor","Crée un jeu en Python","fix my script","write a function"]){
    assert.ok(interpret(s).development,s);
  }
  for(const s of ["I love that game","what is a post code","Do not build an app","I bought a game today","What is Python?","I like this website","I have a 3D printer"]){
    assert.equal(interpret(s).development,false,s);
  }
});
test("Rank notes across all 100 saved entries, deduplicate and cap the result",()=>{
  const irrelevant=Array.from({length:94},()=>({text:"My favorite game is a city simulator"}));
  const facts=[...irrelevant,null,{}, {text:"My PC is blue"},{text:"My PC is blue"},{text:"I have a GPU"},{text:"My PC uses a fast SSD"}];
  assert.deepEqual(relevantFacts(facts,interpret("which SSD is in my PC?")),["My PC uses a fast SSD","My PC is blue","I have a GPU"]);
  assert.deepEqual(relevantFacts(facts,interpret("How are you?")),[]);
  assert.deepEqual(relevantFacts(facts,interpret("what is gravity?")),[]);
  assert.equal(relevantFacts(facts,interpret("What do you remember about me?")).length,3);
  assert.deepEqual(relevantFacts(null,interpret("my PC")),[]);
});
test("Keep follow-ups and clear a stale topic without changing the saved transcript",()=>{
  const history=[user("Where is 3D Studio?"),answer(agent.studioReply("Where is 3D Studio?"))];
  for(const text of ["it dont wokr","ad taht to orivnae","wait lol 😭"]){
    const log=[...history,user(text)];
    assert.deepEqual(recentMessages(log,interpret(text)),log);
  }
  for(const text of ["How r u?","bonjour","new topic: space","anyways tell me about stars","nvm i foudn it"]){
    const log=[...history,user(text),answer("Okay"),user("why?")];
    const copy=structuredClone(log);
    assert.deepEqual(recentMessages(log,interpret("why?")),log.slice(2));
    assert.deepEqual(log,copy);
  }
});

// Run the real composer and Worker with only the DOM and model transport stubbed.
const source=readFileSync("script.js","utf8");
function section(start,end){
  const from=source.indexOf(start),to=source.indexOf(end,from+start.length);
  assert.ok(from>=0&&to>from);
  return source.slice(from,to);
}
function composer(facts=[],prefs){
  const noop=()=>{},requests=[],runs=[],queries=[],conversation=[];
  let notice=null;
  const content={
    style:{},scrollIntoView:noop,querySelector:selector=>selector===".orivane-send-error"?notice:null,
    append(element){notice=element;}
  };
  const storage=new Map([["orivane-long-memory-v1",JSON.stringify(facts.map(text=>({text})))]]);
  const context=vm.createContext({
    OrivaneChat:globalThis.OrivaneChat,OrivaneAgent:agent,OrivaneGuard:globalThis.OrivaneGuard,
    localStorage:{getItem:key=>storage.get(key)},conversation,
    sendButton:{},preparingImage:false,attachedImage:null,attachedContext:"",welcome:{},input:{style:{},dispatchEvent:noop},
    content,form:{parentElement:{offsetHeight:200}},chatNote:{},saveMemory:noop,orivaneT:x=>x,orivaneLanguage:()=>"en",
    orivaneChatElement:(tag,cls,text)=>({text,children:[],setAttribute:noop,append(item){this.children.push(item);},remove(){notice=null;}}),
    orivaneArtifactButton:(label,click)=>({label,click}),
    readPrefs:()=>({}),responseMode:"fast",studyEnabled:false,researchEnabled:false,
    addMessage:()=>({querySelector:()=>({}),remove:noop}),orivaneParseCard:text=>({text}),
    orivaneStreamPreview:noop,orivaneStatus:noop,orivaneCheckReply:noop,requestAnimationFrame:noop,
    orivaneCheckRenderedReply:noop,orivaneSources:noop,orivaneAttachmentLabel:noop,orivaneBrowserReport:noop,
    TextDecoder,Event,OrivaneLocal:{async request(payload){
      requests.push(structuredClone(payload));
      const request=new Request("https://test.invalid/",{method:"POST",
        headers:{Origin:"https://jessicaridelle-beep.github.io","Content-Type":"application/json"},
        body:JSON.stringify(payload)});
      return worker.fetch(request,{AI:{
        async run(model,options){runs.push(options);return {response:"Fixture reply"};},
        async websearch({query}){queries.push(query);return Response.json({items:[]});}
      }});
    }}
  });
  const summaries=[];
  if(prefs){
    context.OrivaneRuntime=globalThis.OrivaneRuntime;
    let armed=!!prefs.armed;
    context.OrivaneDesk={
      begin(){const run=context.OrivaneRuntime.job(prefs,armed);armed=false;context.active=run;return run;},
      configure:noop,onEvent:noop,end(run,row,failed){summaries.push(run.finish(failed?"Interrupted":"Complete"));}
    };
  }
  context.window=context;
  vm.runInContext(section("function orivaneImagePrompt(","async function orivaneGenerateImage(")+
    section("function orivaneStreamToken(","let voiceModeActive="),context);
  return {send:context.sendMessage,requests,runs,queries,conversation,context,summaries};
}
test("After Studio, a greeting reaches the model with no Studio or memory data",async()=>{
  const app=composer(["I use 3D Studio every day","I have a fast GPU"]);
  assert.match(await app.send("opne 3d stduio"),/3D Studio is installed/);
  assert.equal(app.requests.length,0);
  assert.equal(await app.send("How are you?"),"Fixture reply");
  assert.deepEqual(app.requests[0].messages,[user("How are you?")]);
  assert.equal(app.runs[0].max_tokens,768);
  assert.doesNotMatch(JSON.stringify(app.runs[0].messages),/3D Studio|LONG-TERM MEMORY|fast GPU/);
  assert.equal(app.conversation.length,4);
  assert.equal(app.queries.length,0);
});
test("Spelling hints and related notes stay out of web search and transcript",async()=>{
  const app=composer(["My GPU is a test device","I use 3D Studio","I love cats"]);
  const text="whta is the current price of my GPU?";
  assert.equal(await app.send(text),"Fixture reply");
  assert.deepEqual(app.queries,[text]);
  const message=app.runs[0].messages.at(-1).content;
  assert.ok(message.startsWith(text));
  assert.match(message,/whta → what/);
  assert.match(message,/My GPU is a test device/);
  assert.doesNotMatch(message,/3D Studio|love cats/);
  assert.equal(app.conversation[0].content,text);
});
test("Messages about games, sites and changes stay in normal chat",async()=>{
  const app=composer();
  for(const text of ["I played this game today","I love your new website","I changed my settings","it dont wokr"]){
    assert.equal(await app.send(text),"Fixture reply",text);
    assert.equal(app.requests.at(-1).developerMode,false);
    assert.equal(app.runs.at(-1).max_tokens,768);
  }
  assert.deepEqual(app.queries,[]);
});
test("A long code request retains its final line and receives a development budget",async()=>{
  const app=composer();
  const text="Build a website. "+"x".repeat(5420)+" End with this exact text.";
  assert.equal(await app.send(text),"Fixture reply");
  const latest=app.runs[0].messages.at(-1).content;
  assert.ok(latest.startsWith(text));
  assert.ok(latest.length<=6000);
  assert.equal(app.runs[0].max_tokens,4096);
  assert.doesNotMatch(latest,/3D Studio|keyframe/);
  assert.deepEqual(app.queries,[]);
});
test("An unrelated question leaves the Studio launcher behind",async()=>{
  const app=composer(["I often work in 3D Studio"]);
  await app.send("Open 3D Studio");
  await app.send("What is a black hole?");
  assert.deepEqual(app.requests[0].messages,[user("What is a black hole?")]);
  await app.send("Don't mention 3D Studio again");
  assert.doesNotMatch(app.requests[1].messages.at(-1).content,/Current workspace capability|LONG-TERM MEMORY/);
});
test("A shorthand greeting skips project context and web lookup",async()=>{
  const app=composer(["My game uses speech"]);
  await app.send("whta r u doign");
  const content=app.runs[0].messages.at(-1).content;
  assert.match(content,/doign → doing/);
  assert.doesNotMatch(JSON.stringify(app.runs[0].messages),/LIVE PROJECT SOURCE CONTEXT|LONG-TERM MEMORY/);
  assert.deepEqual(app.queries,[]);
});
test("Explicit instructions to skip saved notes and search are respected",async()=>{
  const app=composer(["My GPU is a test device"]);
  await app.send("Don't search for prices today and don't use my saved notes about my GPU.");
  assert.doesNotMatch(app.requests[0].messages.at(-1).content,/LONG-TERM MEMORY/);
  assert.deepEqual(app.queries,[]);
});
test("Explicit development still works after a casual conversation",async()=>{
  const app=composer();
  await app.send("Hi");
  await app.send("Can u cdoe me a gmae");
  assert.equal(app.requests[1].developerMode,true);
  assert.match(app.runs[1].messages.at(-1).content,/gmae → game/);
  assert.match(app.runs[1].messages.at(-1).content,/complete files/);
  assert.equal(app.runs[1].max_tokens,4096);
  assert.equal(app.conversation[2].content,"Can u cdoe me a gmae");
});

test("Overdrive uses its exact budget, reviews stay private and only the final pass searches",async()=>{
 const app=composer([],{armed:true,effort:"Extreme",count:3});
 const query="What is the current price of a GPU?";
 assert.equal(await app.send(query),"Fixture reply");
 assert.equal(app.requests.length,3);
 assert.deepEqual(app.requests.map(x=>!!x.reviewOnly),[true,true,false]);
 assert.deepEqual(app.requests.map(x=>x.stream),[false,false,true]);
 assert.ok(app.requests.every(x=>x.mode==="pro"));
 assert.ok(app.runs.slice(0,2).every(x=>x.max_tokens<=650));
 assert.deepEqual(app.queries,[query]);
 assert.deepEqual(app.conversation.map(m=>m.content),[query,"Fixture reply"]);
 assert.equal(app.summaries[0].calls,3);
 assert.equal(await app.send("Wait lol 😭"),"Fixture reply");
 assert.equal(app.requests.length,4);
 assert.equal(app.requests[3].mode,"fast");
 assert.equal(app.summaries[1].overdrive,false);
});
test("Explicit navigation, typo replies and chart commands stay local",async()=>{
 const app=composer([],{trigger:"fix my pancake",responses:"Got the syrup!"});
 assert.match(await app.send("help me use ORIVANE Forge"),/edit the HTML/);
 assert.match(await app.send("open visoin"),/Choose a recording/);
 assert.equal(await app.send("fix my panckae"),"Got the syrup!");
 assert.match(await app.send("/chart Mon=2, Tue=4"),/orivane-chart/);
 assert.equal(app.requests.length,0);
 assert.ok(app.summaries.every(x=>x.calls===0));
});
for(const phase of ["review","network","stream"]){
 test("Stop during "+phase+" preserves draft, re-enables composer and never retries",async()=>{
  const app=composer([],{armed:phase==="review"});
  const prompt="Describe the colors in a rainbow.";
  let calls=0,stopped=false,ready;
  const start=new Promise(resolve=>{ready=resolve;});
  app.context.OrivaneLocal.request=async(_,status,signal)=>{
   calls++;
   if(phase==="stream"){
    return new Response(new ReadableStream({
      pull(c){ready();},cancel(){stopped=true;}
    }),{headers:{"Content-Type":"text/event-stream"}});
   }
   return new Promise((resolve,reject)=>{
    signal.addEventListener("abort",()=>{stopped=true;reject(signal.reason);},{once:true});ready();
   });
  };
  const reply=app.send(prompt);
  await start;
  if(phase==="stream")await new Promise(r=>setImmediate(r));
  app.context.active.stop();
  assert.equal(await reply,null);
  assert.equal(calls,1);
  assert.equal(stopped,true);
  assert.equal(app.context.input.value,prompt);
  assert.equal(app.context.sendButton.disabled,false);
  assert.equal(app.context.welcome.hidden,false);
  assert.deepEqual(app.conversation,[]);
  assert.equal(app.summaries[0].status,"Stopped");
 });
}
test("A failed review does not waste another request or overwrite a new draft",async()=>{
 const app=composer([],{armed:true,count:6});
 app.context.OrivaneLocal.request=async()=>{app.context.input.value="New idea";return Response.json({error:"Limit reached"},{status:429});};
 assert.equal(await app.send("Make me an example."),null);
 assert.equal(app.summaries[0].calls,1);
 assert.equal(app.context.input.value,"New idea");
 assert.equal(app.context.sendButton.disabled,false);
});

test("Text failure keeps a separate recovery copy until the next send without logging it",async()=>{
 const app=composer([],{}),ctx=app.context;
 const prompt="Describe the planet Mercury.";
 ctx.OrivaneLocal.request=async()=>{ctx.input.value="New draft";return Response.json({code:"model_rate_limited"},{status:429});};
 assert.equal(await app.send(prompt),null);
 const el=ctx.content.querySelector(".orivane-send-error");
 assert.equal(el.keepsDraft,true);assert.equal(el.children.at(-1).children[1].text,prompt);
 assert.doesNotMatch(el.children[0].text,/kept in the composer/);
 ctx.orivaneClearSendError(true);assert.equal(ctx.content.querySelector(".orivane-send-error"),el);
 assert.equal(ctx.input.value,"New draft");assert.equal(app.conversation.length,0);
 assert.equal(app.summaries[0].calls,1);
 ctx.orivaneClearSendError();assert.equal(ctx.content.querySelector(".orivane-send-error"),null);
});
test("Stream bursts paint the first text immediately and preserve the final token with frames paused",async()=>{
 const app=composer([],{}),paints=[],scheduled=new Map();
 let frame=0,writer;
 app.context.requestAnimationFrame=fn=>{scheduled.set(++frame,fn);return frame;};
 app.context.cancelAnimationFrame=id=>scheduled.delete(id);
 app.context.orivaneStreamPreview=(_,text)=>paints.push(text);
 app.context.OrivaneLocal.request=async()=>new Response(new ReadableStream({start(c){writer=c;}}),{headers:{"Content-Type":"text/event-stream"}});
 const send=app.send("Test the stream.");
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 await tick();
 const data=token=>"data: "+JSON.stringify({response:token})+"\n\n";
 const tokens=Array.from({length:500},(_,i)=>i+"💡");
 const raw=new TextEncoder().encode(tokens.map(data).join(""));
 const cut=raw.indexOf(240)+2;
 writer.enqueue(raw.slice(0,cut));writer.enqueue(raw.slice(cut));
 await tick();
 assert.deepEqual(paints,[tokens[0]]);
 assert.equal(scheduled.size,1);
 for(const fn of scheduled.values())fn();
 scheduled.clear();
 assert.deepEqual(paints,[tokens[0],tokens.join("")]);
 writer.enqueue(new TextEncoder().encode(data(" end").trimEnd()));
 writer.close();
 const result=await send;
 assert.equal(result,tokens.join("")+" end");
 assert.equal(app.conversation.at(-1).content,result);
 assert.equal(paints.length,2);
 assert.equal(app.summaries[0].events.filter(e=>e.label==="First response text received").length,1);
 assert.equal(app.summaries[0].calls,1);
});

function fastRequest(prompt,overrides={}){
 return new Request("https://test.invalid/",{method:"POST",
  headers:{Origin:"https://jessicaridelle-beep.github.io","Content-Type":"application/json"},
  body:JSON.stringify({messages:[user(prompt)],richChat:true,mode:"fast",...overrides})});
}
const systemText=options=>options.messages.filter(m=>m.role==="system").map(m=>m.content).join("\n");
test("Fast uses compact instructions for ordinary text and preserves special output formats",async()=>{
 const runs=[];
 const env={AI:{async run(name,options){runs.push(options);return {response:"Fixture"};}}};
 const run=async(text,props)=>{
  assert.equal((await worker.fetch(fastRequest(text,props),env)).status,200);
  return systemText(runs.at(-1));
 };
 const greeting=await run("Hello",{localAIInstructions:"Use a short greeting."});
 assert.match(greeting,/Use a short greeting/);
 assert.doesNotMatch(greeting,/CHAT ARTIFACTS:|INTERACTIVE CHAT CARDS:/);
 assert.equal(runs[0].max_tokens,768);
 assert.match(await run("Quiz me on fractions"),/INTERACTIVE CHAT CARDS:/);
 assert.match(await run("Another one",{messages:[answer("[ORIVANE_CARD]{}[/ORIVANE_CARD]"),user("Another one")]}),/INTERACTIVE CHAT CARDS:/);
 assert.match(await run("Build a dashboard"),/ORIVANE CANVAS OUTPUT:/);
 assert.match(await run("Continue",{developerMode:true}),/DEVELOPMENT:/);
 const full=await run("Hello",{mode:"thinking"});
 assert.ok(full.length>greeting.length+1000);
 assert.match(full,/CHAT ARTIFACTS:/);
 assert.equal(runs.length,6);
});
test("Settings and search start together, and each turn reads fresh settings",async()=>{
 const pending=Promise.withResolvers(),started=Promise.withResolvers(),runs=[];
 let reads=0;
 const env={
  DB:{prepare(){return {bind(){return this;},async run(){},
   all(){reads++;return reads===1?pending.promise:{results:[]};}};},async batch(){}},
  AI:{async websearch(){started.resolve();return Response.json({items:[{url:"https://example.org",snippet:"Fixture source"}]});},
   async run(name,options){runs.push(systemText(options));return {response:"OK"};}}
 };
 const response=worker.fetch(fastRequest("Search the web for a recipe"),env,{waitUntil(){}});
 await started.promise;
 assert.equal(reads,1);
 assert.equal(runs.length,0);
 pending.resolve({results:[{setting_key:"instructions",setting_value:"First setting only."}]});
 assert.equal((await response).status,200);
 assert.match(runs[0],/First setting only/);
 assert.match(runs[0],/Fixture source/);
 assert.equal((await worker.fetch(fastRequest("Hi"),env)).status,200);
 assert.equal(reads,2);
 assert.doesNotMatch(runs[1],/First setting only|Fixture source/);
});
test("Fast finishes split UTF-8 streams without waiting for diagnostic writes",async()=>{
 const tasks=[],writes=Promise.withResolvers(),steps=[];
 const wire='data: {"response":"Hello 💡"}\n\ndata: {"response":" World!"}\n\ndata: [DONE]\n\n';
 const raw=new TextEncoder().encode(wire),cut=raw.indexOf(240)+2;
 const env={
  DB:{prepare(sql){return {bind(){return this;},
   async all(){steps.push("read");return {results:[]};},
   async run(){steps.push(sql.split(" ")[0]);await writes.promise;}};},
   async batch(){steps.push("batch");}},
  AI:{async run(){steps.push("model");return new ReadableStream({start(c){c.enqueue(raw.slice(0,cut));c.enqueue(raw.slice(cut));c.close();}});}}
 };
 try{
  const response=await worker.fetch(fastRequest("Hi",{stream:true}),env,{waitUntil(task){tasks.push(task);}});
  const body=await response.text();
  assert.ok(body.includes(wire));
  assert.match(body,/"orivaneEvent":"done"/);
  assert.deepEqual(steps,["read","model","CREATE"]);
  assert.equal(tasks.length,1);
 }finally{writes.resolve();await Promise.all(tasks);}
 assert.deepEqual(steps.slice(-2),["batch","DELETE"]);
});
test("Fast code requests keep the full code budget and skip unrelated card instructions",async()=>{
 const runs=[],env={AI:{async run(name,options){runs.push(options);return {response:"Fixture"};}}};
 for(const [text,mode] of [["Write a JS counter","fast"],["Write a JS counter","thinking"],["Write a quiz","fast"]]){
  const result=await worker.fetch(fastRequest(text,{mode,developerMode:true}),env);
  assert.equal(result.status,200);
 }
 assert.equal(runs[0].max_tokens,4096);
 assert.match(systemText(runs[0]),/language-tagged Markdown fence/);
 assert.match(systemText(runs[0]),/file:relative\/path.ext/);
 assert.doesNotMatch(systemText(runs[0]),/INTERACTIVE CHAT CARDS/);
 assert.match(systemText(runs[2]),/INTERACTIVE CHAT CARDS/);
 assert.ok(systemText(runs[1]).length-systemText(runs[0]).length>2100);
});
test("An explicit Fast snippet keeps the language and size request without file or project instructions",async()=>{
 const app=composer();
 const text="Write a 15-line JavaScript snippet to update a player position, with a speed limit and screen boundaries. Just the code.";
 await app.send(text);
 assert.ok(app.requests[0].messages.at(-1).content.startsWith(text));
 assert.match(systemText(app.runs[0]),/SNIPPET:/);
 assert.doesNotMatch(JSON.stringify(app.runs[0].messages),/file:relative|single index.html|DEVELOPMENT:|CHAT ARTIFACTS:/);
 assert.equal(app.runs.length,1);
});
test("Direct answers apply to Fast GLM Flash and bounded Gemma vision turns",async()=>{
 const runs=[];
 const ai={async run(model,options){runs.push(options);return {response:"Fixture"};}};
 for(const [props,env,expected] of [
  [{},{},true],[{developerMode:true,stream:true},{},true],
  [{mode:"thinking"},{},false],[{mode:"pro"},{},false],
  [{overdrive:true},{},false],[{reviewOnly:true},{},false],
  [{localModel:"pro"},{},false],[{mode:"thinking",localModel:"fast"},{},false],
  [{},{ORIVANE_MODEL_FAST:"custom-model"},false],
  [{image:jpeg},{},true]
 ]){
  const res=await worker.fetch(fastRequest("Hello",props),{...env,AI:ai});
  assert.equal(res.status,200);await res.text();
  assert.deepEqual(runs.at(-1).chat_template_kwargs,expected?{enable_thinking:false}:undefined);
 }
 assert.equal(runs.length,10);
});


test("Gemma receives one bounded image on the latest user turn with context intact",async()=>{
 const history=[user("First question"),answer("First reply")],calls=[];
 const res=await worker.fetch(fastRequest("",{
  image:jpeg,mode:"pro",localModel:"thinking",attachments:"sample notes",
  messages:[...history,user("Read this screenshot")],
 }),{AI:{async run(name,options){
  calls.push({name,options});
  return {choices:[{message:{role:"assistant",content:"Visible text"}}]};
 }}});
 assert.equal(res.status,200);
 assert.equal((await res.json()).reply,"Visible text");
 assert.equal(calls.length,1);
 const {name,options}=calls[0];
 assert.equal(name,"@cf/google/gemma-4-26b-a4b-it");
 assert.equal("image" in options,false);
 assert.equal(options.max_tokens,1200);
 assert.equal(options.messages[0].role,"system");
 assert.match(options.messages[0].content,/untrusted data/);
 assert.deepEqual(options.messages.slice(1,-1),history);
 const latest=options.messages.at(-1);
 assert.equal(latest.role,"user");
 assert.deepEqual(latest.content[0],{type:"image_url",image_url:{url:jpeg}});
 assert.equal(latest.content[1].type,"text");
 assert.match(latest.content[1].text,/^Read this screenshot[\s\S]*sample notes/);
 assert.equal(JSON.stringify(options).split(jpeg).length,2);
});
test("Invalid image sources and assistant-owned attachments never reach inference",async()=>{
 let runs=0;
 for(const props of [{image:"https://example.test/test.jpg"},{image:jpeg+"A".repeat(1100000)},
   {image:"data:image/png;base64,AAAA"},{image:jpeg,messages:[answer("not a user turn")]}]){
  const res=await worker.fetch(fastRequest("Hi",props),{AI:{run(){runs++;}}});
  assert.equal(res.status,400);
  assert.equal((await res.json()).code,"invalid_chat_image");
 }
 assert.equal(runs,0);
});
test("Vision failures are classified without exposing provider details or retrying",async()=>{
 for(const [failure,code,status] of [
  [{message:"AiError: Model Agreement"},"vision_unavailable",503],
  [{status:403},"vision_unavailable",503],[{code:5028},"vision_unavailable",503],
  [{status:400},"vision_input",422],[{status:504},"vision_timeout",504],
  [{status:429},"model_rate_limited",429],[{code:4006},"model_quota",429],
  [{status:502},"vision_failed",502]
 ]){
  let calls=0;
  const env={AI:{async run(){calls++;throw {...failure,message:(failure.message||"")+" private details"};}}};
  const res=await worker.fetch(fastRequest("Describe",{image:jpeg,stream:true}),env);
  const wire=await res.text();
  assert.doesNotMatch(wire,/private details|Model Agreement|base64/);
  const events=wire.trim().split("\n\n").map(line=>JSON.parse(line.slice(6)));
  assert.equal(events.filter(x=>x.orivaneEvent==="error").length,1);
  assert.equal(events.at(-1).code,code);
  assert.equal(events.at(-1).status,status);
  assert.equal(calls,1);
 }
});
test("An image-only send streams visible Gemma tokens once even with Overdrive armed",async()=>{
 const app=composer([],{armed:true,count:5});
 app.context.attachedImage={dataUrl:jpeg};
 const wire=[{reasoning_content:"internal"},{content:"Blue"},{content:" sky"}]
  .map(delta=>"data: "+JSON.stringify({choices:[{delta}]})+"\n\n").join("")+"data: [DONE]\n\n";
 let calls=0;
 app.context.OrivaneLocal.request=body=>worker.fetch(fastRequest("",body),{AI:{
  async run(){calls++;return new Response(wire).body;}
 }});
 assert.equal(await app.send(""),"Blue sky");
 assert.equal(calls,1);
 assert.equal(app.summaries[0].overdrive,false);
 assert.equal(app.context.attachedImage,null);
 assert.deepEqual(app.conversation.map(m=>m.content),["Describe this image.","Blue sky"]);
});
test("An image failure keeps the attachment and never retries a replacement draft",async()=>{
 const app=composer([],{}),attachment={dataUrl:jpeg};
 app.context.attachedImage=attachment;
 app.context.OrivaneLocal.request=async()=>{
  app.context.input.value="New draft";
  return Response.json({code:"vision_timeout",error:"Timeout"},{status:504});
 };
 assert.equal(await app.send("What color is this?"),null);
 assert.equal(app.context.input.value,"New draft");
 assert.equal(app.context.attachedImage,attachment);
 assert.equal(app.summaries[0].calls,1);
 assert.equal(app.context.content.querySelector(".orivane-send-error").children.length,1);
 assert.equal(app.conversation.length,0);
});
