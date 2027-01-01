import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import "../axiom-core.js";
import "../axiom-voice.js";
import "../guardian.js";
import "../reflex.js";

const {launch, speechLocale, route, lines, payload, responseText, ask, codeBlock} = globalThis.OrivaneAxiomCore;

test("AXIOM · starts only after setup, including on Belgian iPads and preview links", () => {
  const pad={agent:"iPad",platform:"MacIntel",touch:5,zone:"Europe/Brussels",languages:["fr-BE"]};
  assert.equal(launch(pad),"off");
  assert.equal(launch({...pad,link:"1"}),"setup");
  assert.equal(launch({link:"0",enabled:true}),"off");
  assert.equal(launch({enabled:true}),"icon");
  assert.equal(launch({link:"1",enabled:true}),"open");
  assert.equal(launch({link:"anything"}),"off");
});
test("AXIOM · only standalone YouTube commands can trigger the optional website destination",()=>{
  for(const q of ["Open YouTube","Hey AXIOM, open You Tube!","OK Axiome, ouvre YouTube.","open the YouTube app"]) {
    assert.equal(route(q).kind,"youtube",q);
  }
  for(const q of ["do not open youtube", "open youtube and submit", "open youtube.com", "go to youtube/path","open youtube?next=abc"]) {
    assert.equal(route(q).kind,"ask",q);
  }
  assert.equal(route("Configure AXIOM").kind,"setup");
});

test("AXIOM · language choice preserves Belgian variants and respects an English preference",()=>{
  assert.equal(speechLocale("fr",["fr-FR","fr-BE"]),"fr-BE");
  assert.equal(speechLocale("nl",[]),"nl-BE");
  assert.equal(speechLocale("en",["fr-BE"]),"en-GB");
  assert.equal(speechLocale("de",["de-BE"]),"de-BE");
});

test("AXIOM · local commands preserve draft case, accents and exact destinations",()=>{
  for (const [q, id] of [["AXIOM, open Forge!","forge"],["Ouvre les modèles.","backend"],["Öffne Einstellungen","settings"],
    ["open chess","chess"],["Kan je de microfoon aanwijzen?","mic"],["open agent studio","city"],["Open Vision","vision"]]) {
    assert.equal(route(q).id || "",id);
  }
  assert.deepEqual(route("Écris dans le chat : Bonjour Élodie."),{kind:"draft", text:"Bonjour Élodie."});
  assert.deepEqual(route("Show me the mic"),{kind:"point",id:"mic"});
  assert.deepEqual(route("Waar is de microfoon?"),{kind:"point",id:"mic"});
  assert.deepEqual(route("Montre-moi le micro"),{kind:"point",id:"mic"});
  assert.deepEqual(route("passe en mode sombre"),{kind:"theme",light:false});
  assert.equal(route("What can you see?").kind,"view");
  assert.equal(route("Stop!").kind,"stop");
});

test("AXIOM · quoted instructions and unknown or compound actions never open a tool",()=>{
  for (const q of ["Don't open Forge","explain how to open Forge","open settings and delete my chat",
    "open __proto__", "open constructor","open /admin", "open https://example.com","click #secretUnlock",
    "open <script>","send my message", "delete all my files", "How do I turn on dark mode?"]) {
    assert.equal(route(q).kind,"ask",q);
  }
});

test("AXIOM · strokes, recoloring and clear only target the annotation layer",()=>{
  for (const q of ["Draw a blue cat", "Dessine un chat bleu", "Teken een blauwe kat", "Zeichne eine Katze"]) {
    assert.equal(route(q).shape,"cat",q);
  }
  assert.equal(route("Draw a red heart").color,"red");
  assert.equal(route("Make it purple").color,"lilac");
  assert.equal(route("Clear drawing").kind,"clear");
  assert.equal(route("Draw a lighthouse").kind,"illustrate");
  assert.deepEqual(lines("[[0,0,50.5,50,100,100]]"),["M0 0 50.5 50 100 100"]);
  for (const bad of ["[]","{}", "[[1,2,3]]","[[-1,0,1,1]]","[[0,0,101,0]]","[[null,1,2,3]]","[[1,2,3,4,5]]",
    "[[0,0,0,\"onclick\"]]","<svg onload='alert()'/>",JSON.stringify(Array(33).fill([1,1,2,2]))]) assert.throws(()=>lines(bad));
});

const base = { text:"How far away is the Moon?", history:[], lang:"en", workspace:"Chat", kind:"ask" };
test("AXIOM · requests fit the Worker budget and do not attach the main chat or page",()=>{
  const history=Array.from({length:10},(_,i)=>({role:i%2?"assistant":"user",content:String(i).repeat(10000)}));
  const body=payload({...base,text:"a".repeat(4000),history});
  assert.equal(body.messages.length,7);
  assert.ok(body.messages.every(m=>m.content.length<=6000));
  assert.ok(body.messages.reduce((n,m)=>n+m.content.length,0)<30000);
  assert.ok(!body.attachments && !body.image && !body.research);
  assert.equal(body.reviewOnly,false);
  assert.equal(body.smallTalk,true);
  assert.equal(body.assistant,"axiom");
  assert.equal(body.axiomSurface,"web");
  assert.equal(payload({...base,kind:"illustrate"}).axiomTask,"drawing");
  assert.equal(payload({...base,tone:"invalid"}).axiomStyle,"playful");
  const phone=payload({...base,tone:"direct",surface:"android"});
  assert.equal(phone.axiomStyle,"direct");
  assert.equal(phone.axiomSurface,"android");
  assert.equal(payload({...base,text:"https://example.com/"}).reviewOnly,true);
  assert.equal(payload({...base,kind:"illustrate",history}).messages.length,1);
  assert.equal(payload({...base,text:"Write a JavaScript function"}).developerMode,true);
});

test("AXIOM · only a complete HTML fence is eligible for user-initiated editing",()=>{
  assert.deepEqual(codeBlock("Here\n```file:index.html\n<p>Hi</p>\n```"),{code:"<p>Hi</p>",html:true});
  assert.equal(codeBlock("```html\n<p>not complete"),null);
  assert.equal(codeBlock("```js\nalert(2)\n```").html,false);
});

function stream(...packets) {
  const bytes=new TextEncoder().encode(packets.map(p=>"data: "+JSON.stringify(p)+"\r\n\r\n").join(""));
  return new Response(new ReadableStream({ start(c) { for(const byte of bytes)c.enqueue(Uint8Array.of(byte));c.close(); } }),
    {headers:{"Content-Type":"text/event-stream; charset=utf-8"}});
}
const options = () => ({ signal:new AbortController().signal,onText:()=>{},token:p=>p.response || "",mode:"cloud",speed:OrivaneSpeed });
test("AXIOM · partial UTF-8 reads, multiple tokens, status events and JSON replies",async()=>{
  const seen=[];
  const data=stream({orivaneEvent:"answer-started"},{response:"Hé"},{response:" 🌍"},{orivaneEvent:"done"});
  assert.equal(await responseText(data,{...options(),onText:s=>seen.push(s)}),"Hé 🌍");
  assert.deepEqual(seen,["Hé","Hé 🌍"]);
  assert.equal(await responseText(Response.json({reply:"Test"}),options()),"Test");
  assert.equal(await responseText(stream({orivaneEvent:"answer",response:"Hi"},{orivaneEvent:"done"}),options()),"Hi");
});
test("AXIOM · truncated, empty and failed generations never count as completed answers",async()=>{
  await assert.rejects(responseText(stream({response:"Incomplete"}),options()),/model/);
  await assert.rejects(responseText(stream({orivaneEvent:"done"}),options()),/empty_stream/);
  await assert.rejects(responseText(stream({orivaneEvent:"error",code:"local_failure"}),options()),/local/);
  await assert.rejects(responseText(Response.json({error:"slow down"},{status:429}),options()),/quota/);
});
test("AXIOM · honors stream corrections and the local repetition guard",async()=>{
  assert.equal(await responseText(stream({response:"Hi ABC"},{orivaneEvent:"loop-stop",keep:2,response:"!"}),options()),"Hi!");
  const result=await responseText(stream({response:"OK. BananaBunch".repeat(10)}),{...options(),guard:OrivaneGuard.loopGuard()});
  assert.ok(result.includes("stopped"));
});
test("AXIOM · cancellation closes a pending stream and never starts another request",async()=>{
  const controller=new AbortController();
  let stopped=false;
  const response=new Response(new ReadableStream({cancel(){stopped=true;}}),{headers:{"Content-Type":"text/event-stream"}});
  const reading=responseText(response,{...options(),signal:controller.signal});
  controller.abort();
  await assert.rejects(reading,{name:"AbortError"});
  assert.equal(stopped,true);
});
test("AXIOM · backend switch while queued prevents sending and configured fallback is single-use",async()=>{
  let sends=0, fallback=0;
  const ai={mode:()=>"auto",request(){sends++;return stream({orivaneEvent:"error",code:"model_quota"});},
    takeFallback(){fallback++;return Response.json({reply:"Local reply"});}};
  await assert.rejects(ask(base,{...options(),ai}),/changed/);
  assert.equal(sends,0);
  assert.equal(await ask(base,{...options(),mode:"auto",ai}),"Local reply");
  assert.equal(sends,1);assert.equal(fallback,1);
});

test("AXIOM · retries one silent cloud stream as JSON without replaying local or partial replies",async()=>{
  const flags=[];
  const ai={mode:()=>"cloud",request(body){
    flags.push(body.stream);
    return body.stream ? stream({orivaneEvent:"done"}) : Response.json({reply:"Recovered"});
  }};
  assert.equal(await ask(base,{...options(),ai}),"Recovered");
  assert.deepEqual(flags,[true,false]);
  ai.mode=()=>"ollama";
  await assert.rejects(ask(base,{...options(),mode:"ollama",ai}),/empty_stream/);
  assert.equal(flags.length,3);
  ai.mode=()=>"cloud";
  ai.request=body=>{flags.push(body.stream);return stream({response:"Partial"});};
  await assert.rejects(ask(base,{...options(),ai}),/model/);
  assert.equal(flags.length,4);
});

function rig() {
  const records=[], utterances=[], heard=[], partial=[], errors=[], states=[];
  let visible=true;
  class Mic {
    start(){records.push(this);}
    abort(){this.aborted=true;this.onend();}
    result(transcript,isFinal=true){this.onresult({results:[Object.assign([{transcript}],{isFinal})]});}
  }
  const device = {
    webkitSpeechRecognition:Mic,
    SpeechSynthesisUtterance:class {constructor(text){this.text=text;}},
    speechSynthesis:{speak(u){utterances.push(u);},cancel(){utterances.at(-1)?.onend();}}
  };
  const handlers={device,locale:()=>"fr-BE",visible:()=>visible,heard:t=>heard.push(t),partial:t=>partial.push(t),
    problem:kind=>errors.push(kind),state:s=>states.push(s)};
  const voice=OrivaneAxiomVoice.create(handlers);
  return {voice,handlers,records,utterances,heard,partial,errors,states,hide:()=>{visible=false;}};
}
test("AXIOM · opt-in voice ignores interim commands and deduplicates final transcripts",()=>{
  const {voice,records,heard,partial,utterances}=rig();
  assert.equal(records.length,0);
  voice.listen();
  assert.equal(records[0].lang,"fr-BE");
  records[0].result("Ouvre",false);
  assert.deepEqual(partial,["Ouvre"]);assert.deepEqual(heard,[]);
  records[0].result("Ouvre Forge");records[0].result("Ouvre Forge");
  assert.deepEqual(heard,["Ouvre Forge"]);assert.ok(records[0].aborted);
  voice.speak("Très bien.");
  assert.equal(utterances[0].lang,"fr-BE");
  assert.equal(records.length,1);
  utterances[0].onend();
  assert.equal(records.length,2);
  voice.stop();
  records[1].result("Ouvre Vision");assert.equal(heard.length,1);
});
test("AXIOM · stopping playback, hiding the page and reading a typed reply never reopen the mic",()=>{
  const {voice,records,utterances,hide}=rig();
  voice.speak("Read aloud");utterances[0].onend();assert.equal(records.length,0);
  voice.listen();voice.speak("A longer reply.");voice.stop();utterances[1].onend();
  assert.equal(records.length,1);assert.equal(voice.active,false);
  voice.listen();voice.speak("On screen");hide();utterances[2].onend();
  assert.equal(records.length,2);assert.equal(voice.active,false);
});
test("AXIOM · denied, unavailable or silent recognition falls back to typing without a retry loop",()=>{
  const {voice,records,errors,handlers}=rig();
  voice.listen();records[0].onerror({error:"not-allowed"});records[0].onend();
  assert.equal(voice.active,false);assert.deepEqual(errors,["denied"]);
  voice.listen();records[1].onend();assert.equal(records.length,2);
  const none=OrivaneAxiomVoice.create({...handlers,device:{}});
  none.listen();none.speak("Hello");assert.deepEqual(errors,["denied","quiet","dictate","silent"]);
});
test("AXIOM · every versioned browser asset has a matching offline cache entry",()=>{
  const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
  const shell=read("sw.js"), index=read("index.html")+read("axiom.js");
  for(const name of ["axiom-setup.css","axiom-setup.js","axiom-core.js","axiom-voice.js","axiom-ink.js","axiom.js","axiom.css"]) {
    const version=index.match(new RegExp(name.replace(".","\\.")+"\\?v=\\d+"))?.[0];
    assert.ok(version&&shell.includes("./"+version),name);
    assert.ok(read(name).length>0);
  }
});

test("AXIOM · Android tone is decoded separately and received text remains a reply",async()=>{
  const {runInNewContext}=await import("node:vm");
  const source=fs.readFileSync(new URL("../axiom-talk.js",import.meta.url),"utf8");
  let handler,request,reply,closed=false;
  const window={addEventListener:(type,fn)=>{if(type==="message")handler=fn;}};
  window.top=window;
  runInNewContext(source,{window,navigator:{language:"fr-BE"},setTimeout,clearTimeout,AbortController,
    OrivaneAxiomCore:globalThis.OrivaneAxiomCore,
    fetch:async(_,init)=>{request=JSON.parse(init.body);return {ok:true,json:async()=>({reply:"open YouTube"})};}});
  const port={postMessage:s=>{reply=s;},close:()=>{closed=true;}};
  await handler({ports:[port],source:{},data:"ignored"});
  assert.equal(request,undefined);
  await handler({ports:[port],source:null,data:"AXIOM/1 calm\nBonjour"});
  assert.equal(request.axiomStyle,"calm");
  assert.equal(request.axiomSurface,"android");
  assert.equal(request.assistant,"axiom");
  assert.ok(request.messages.at(-1).content.startsWith("Bonjour\n"));
  assert.equal(reply,"open YouTube");
  assert.ok(closed);
});
