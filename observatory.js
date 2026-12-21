(function(root){
"use strict";
const u=root.OrivaneDesk.tools,{el,field,group,inputBox,select,read,write,intro,download,draft,notice,check}=u;
const I=root.OrivaneIntelligence,C=root.OrivaneConnect,S=root.OrivaneSpeed,P=root.OrivaneProjects;
const muted=t=>el("p","od-muted",t),heading=t=>el("h3","od-label",t),primary=(name,fn,icon="forward")=>u.button(name,fn,icon,"od-btn od-primary");
const time=ms=>Number.isFinite(ms)?(ms<1000?Math.round(ms)+" ms":(ms/1000).toFixed(2)+" s"):"—";
const labelFor={vision:"Vision",forge:"Forge",vault:"Knowledge Vault",connect:"Connect",observatory:"Observatory"};
let warmed=false;
function warmConnection(){
 if(warmed||!navigator.onLine||navigator.connection?.saveData||root.OrivaneLocal?.mode()!=="cloud")return;
 // A browser connection hint only. The draft stays in the composer.
 const link=document.createElement("link");
 link.rel="preconnect";link.crossOrigin="anonymous";link.href=new URL(ORIVANE_API_URL).origin;
 document.head.append(link);warmed=true;
}
const hint=u.button("",async()=>{
 if(hint.dataset.view)return u.open(hint.dataset.view);
 const value=hint.dataset.answer;
 if(!value)return;
 try{
  await navigator.clipboard.writeText(value);
  if(value===hint.dataset.answer)txt.textContent="Copied "+value;
 }catch{
  const area=document.createElement("textarea");area.value=value;document.body.append(area);
  area.select();let ok=false;try{ok=document.execCommand("copy");}catch{}
  area.remove();input.focus();if(ok)txt.textContent="Copied "+value;
 }
},"spark","od-predict");
const input=document.getElementById("promptInput");hint.hidden=true;
const txt=el("span");hint.append(txt);document.querySelector(".composer-wrap").append(hint);
function predict(){
 const value=input.value.trim(),prefs=S.preferences();
 const eligible=value&&value.length<=145&&prefs.reflex!==false&&prefs.preview!==false&&
  responseMode==="fast"&&!u.busy&&u.settings.voice==="Normal"&&!studyEnabled&&!researchEnabled&&
  !attachedImage&&!attachedContext&&!preparingImage&&!document.querySelector('.od-drive[aria-pressed="true"],.od-agent:not([hidden])');
 const result=eligible&&(root.OrivaneBoost?.calculate(value,orivaneLanguage())||S.arithmetic(value,true));
 const key=!result&&prefs.predict!==false&&value.length>4&&!u.busy?S.route(value):"";
 hint.hidden=!(key||result);hint.dataset.view=key||"";hint.dataset.answer=result?.answer||"";
 txt.textContent=result?"= "+result.answer+"  ·  Copy result":key?"Open "+labelFor[key]:"";
}
input.addEventListener("input",e=>{
 predict();
 if(e.isTrusted&&input.value.trim().length>=3&&!hint.dataset.answer&&!/^[\d\s+*/().,%=-]+$/.test(input.value))warmConnection();
});
document.getElementById("chatForm").addEventListener("submit",()=>{hint.hidden=true;},true);
document.getElementById("newChat").addEventListener("click",predict);
document.querySelector(".composer-wrap").addEventListener("click",e=>{if(!hint.contains(e.target))predict();});
new MutationObserver(predict).observe(document.querySelector(".od-drive"),{attributes:true,attributeFilter:["aria-pressed"]});
u.register("speed","Chat speed",v=>{
 const saved=S.preferences();
 const options=[
  ["reflex","Reflex · answer calculations, conversions and greetings locally",saved.reflex!==false],
  ["preview","Show a copyable result while I type in Fast mode",saved.preview!==false],
  ["router","Model Router · choose Thinking or Pro for difficult Fast requests",!!saved.router],
  ["compression","Compress long chat history on ordinary Fast turns",saved.compression!==false],
  ["predict","Suggest a workspace as I type",saved.predict!==false],
  ["gaming","Gaming mode · one job at a time and shorter local replies",!!saved.gaming],
  ["network","Use smaller context on slow or data-saving connections",saved.network!==false]];
 const controls=options.map(([,label,on])=>check(label,on));
 const length=select([["auto","Auto"],["brief","Brief · answer first"],["detailed","Detailed · include examples"]],saved.replyLength||"auto");
 const coding=select([["auto","Use current mode"],["fast","Fast"],["thinking","Thinking"],["pro","Pro"]],saved.coding||"auto");
 const model=select([["","Default Ollama model"]],""),status=muted(saved.ollamaCode?"Saved coding model · "+saved.ollamaCode:"Optional · select a specialized coding model installed on this PC.");
 const detect=u.button("List installed models",async()=>{
  try{
   const names=await root.OrivaneLocal.discover();
   model.replaceChildren(new Option("Default Ollama model",""),...names.map(n=>new Option(n,n)));
   model.value=names.includes(saved.ollamaCode)?saved.ollamaCode:"";model.dataset.loaded="yes";status.textContent=names.length+" models found.";
  }catch(e){status.textContent=e.message;}
 });
 const save=()=>{
  const next=Object.fromEntries(options.map(([key],i)=>[key,controls[i].firstChild.checked]));
  next.replyLength=length.value;next.coding=coding.value;next.ollamaCode=model.dataset.loaded?model.value:saved.ollamaCode||"";
  if(write("speed",next)){notice("Saved for the next request.");predict();}
 };
 v.append(intro("Tune chat for this device","Manual Thinking, Pro, Overdrive, images and pinned models keep their own routing. Fast calculations use no model. Ordinary chat answers stay out of the computation cache."),
  field("Fast reply length",length),muted("Brief uses less older context. Your latest message stays intact. Try 15% of 240, 2 GiB to MiB or 90 min to hours."),
  ...controls,heading("Forge coding engine"),group(field("Fast coding requests",coding),field("Ollama coding model",model)),group(detect),status,
  muted("Gaming mode shortens local generation, limits concurrent reviews and releases Ollama models after use. A model already occupying memory must be unloaded separately."),
  group(primary("Save settings",save,"check"),u.button("AI backend",()=>{u.close();root.OrivaneLocal.show();}),u.button("Performance",()=>u.open("observatory"))));
});
u.register("observatory","Observatory",v=>{
 const stats=el("div","od-metrics"),log=el("div","od-log"),health=el("div","od-card"),device=muted(""),controller=new AbortController();
 const metric=(name,value)=>{const box=el("div");box.append(el("small","",name),el("b","",value));return box;};
 const refresh=()=>{
  const h=S.history,latest=h[0],{cached,hits,running,queued}=S.stats();
  const times=h.filter(x=>x.calls&&x.first!=null).map(x=>x.first).sort((a,b)=>a-b);
  const median=times.length?(times[Math.floor((times.length-1)/2)]+times[Math.floor(times.length/2)])/2:null;
  const heap=performance.memory?.usedJSHeapSize;
  const rate=latest?.rate>0?latest.rate.toFixed(1)+" tok/s":latest?.first!=null&&latest.total-latest.first>100&&latest.chars?
      Math.round(latest.chars*1000/(latest.total-latest.first))+" chars/s":"—";
  stats.replaceChildren(metric("First text",time(latest?.first)),metric("Total",time(latest?.total)),metric("Generation",rate),
   metric("Median model start",time(median)),metric("Browser JS heap",heap?Math.round(heap/1048576)+" MiB":"Unavailable"),metric("Cache",hits+" hits · "+cached+" saved"));
  const connection=navigator.connection;
  device.textContent=(u.busy?"Chat active":"Chat idle")+" · "+root.OrivaneLocal.backendLabel()+" · "+running+" jobs running · "+queued+" queued · "+(connection?.effectiveType||"Network type unavailable")+(connection?.saveData?" · data saver":"");
  log.replaceChildren();
  for(const item of h.slice(0,20))log.append(group(el("time","",new Date(item.at).toLocaleTimeString()),
    el("span","",item.route+" · "+item.mode+" · "+item.status+" · "+item.calls+(item.calls===1?" request · ":" requests · ")+time(item.total)+(item.flags?" · "+item.flags+" checks flagged":""))));
  if(!h.length)log.append(muted("Send a message to measure it. This tab stores timings without conversation text."));
 };
 async function checkHealth(){
  const url="https://nexus-ai-api.jessicaridelle.workers.dev/?action=health",start=performance.now();
  health.replaceChildren(muted("Checking deployment…"));
  const load=async path=>JSON.parse((await C.request(path,{},controller.signal,200000,10000)).text);
  const [api,report]=await Promise.allSettled([load(url).then(x=>({...x,elapsed:performance.now()-start})),load(new URL("./Orivane-report.json",location.href).href)]);
  if(controller.signal.aborted)return;
  health.replaceChildren(el("strong","",api.status==="fulfilled"?"Worker responded in "+time(api.value.elapsed)+" · AI "+(api.value.services?.aiChat?"configured":"unavailable"):"Worker health unavailable"));
  if(report.status==="fulfilled"){
   const {codeChecks:code,browserChecks:browser,generatedAt,commit}=report.value;
   health.append(muted("Latest published report · "+new Date(generatedAt).toLocaleString()+" · "+String(commit).slice(0,8)),
    muted(code?.passed+" code checks and "+browser?.passed+" browser checks passed · "+((code?.failed||0)+(browser?.failed||0))+" failed"));
   for(const failure of [...(code?.checks||[]),...(browser?.checks||[])].filter(x=>x.status==="fail").slice(0,5))health.append(el("small","od-warning",failure.name));
  }else health.append(muted("No deployment report available."));
 }
 v.append(intro("Response performance","Timings come from this tab. The rate uses Ollama token counts when available. Other streamed replies show characters per second when measurable."),
  stats,device,group(u.button("Chat speed",()=>u.open("speed"),"bolt"),u.button("Export timings",()=>download("orivane-timing.json",S.history)),
   u.button("Reset measurements",()=>{S.clear();refresh();})),
  heading("Service health"),health,group(u.button("Refresh status",checkHealth),u.button("Inspect Ollama memory",async()=>{
   try{const items=await root.OrivaneLocal.memory();health.append(muted(items.map(x=>x.name+" · "+Math.round(x.size_vram/1048576)+" MiB VRAM").join(", ")||"No resident Ollama model."));}
   catch(e){notice(e.message);}
  })),heading("Recent activity"),log);
 refresh();checkHealth();const timer=setInterval(refresh,2000);
 return ()=>{clearInterval(timer);controller.abort();};
});
function council(v,ui,payload){
 const kind=select([["arena","Arena · compare"],["council","Council · evaluate"],["verify","Self-verification"],["code","Development team"],["collective","Collective · solve together"]],payload?.kind||(typeof payload==="string"?"code":"council"));
 const prompt=inputBox(typeof payload==="string"?payload:"",5100,true),results=el("div","od-grid"),desc=muted("");
 const choices=[["selected","Selected backend · "+root.OrivaneLocal.backendLabel()],...C.servers.flatMap((s,i)=>s.active?[["node:"+i,s.model+" · "+new URL(s.url).host]]:[])];
 const left=select(choices,"selected"),right=select(choices,"selected");
 let controller,done=false;
 const update=()=>{
  const roles=I.plan(kind.value);
  desc.textContent=roles.length+" model requests · "+roles.map(x=>x[0]).join(" → ")+". The selected backend uses Fast and Pro in Arena. A single local model may serve multiple roles. Each external server request asks separately.";
 };
 kind.onchange=update;update();
 const stop=u.button("Stop",()=>controller?.abort(),"stop");stop.disabled=true;
 const start=primary("Run reviews",async()=>{
  if(u.busy||!prompt.value.trim())return notice("Enter a task when chat is idle.");
  const ctl=controller=new AbortController(),timer=setTimeout(()=>ctl.abort(),180000);
  const controls=[start,prompt,kind,left,right];for(const x of controls)x.disabled=true;
  stop.disabled=false;results.replaceChildren();notice("");
  const cards=I.plan(kind.value).map(([role])=>{const box=el("section","od-card");box.append(el("strong","",role),muted("Waiting"));results.append(box);return box;});
  try{
   const chosen=kind.value;
   await I.team({kind:chosen,text:prompt.value,signal:ctl.signal,targets:[left.value,right.value],update:(i,r)=>{
    if(done)return;
    const card=cards[i];card.replaceChildren(el("strong","",r.role),muted(r.state||r.model+" · "+time(r.ms)));
    if(!r.reply)return;
    card.append(el("pre","od-output",r.reply));
    const actions=group(u.button("Download",()=>download("review-"+(i+1)+".txt",r.reply,"text/plain")));
    const parsed=root.OrivaneAgent.parseReply(r.reply);
    if(parsed.files.size&&!parsed.incomplete&&!parsed.invalid)actions.append(u.button("Review in Forge",()=>{
     try{if(root.OrivaneForge.importFiles(parsed.files,"AI suggestion")){root.OrivaneForge.note("Opened a proposed change from "+r.role);u.open("builder");}}
     catch(e){notice(e.message);}
    }));
    if(chosen==="arena")actions.append(u.button("Prefer "+r.role,()=>{notice("Selected "+r.role+" for this comparison.");for(const box of cards)box.classList.toggle("od-pick",box===card);}));
    card.append(actions);
   }});
   if(!done)notice("Complete. Model reviews can still contain mistakes.");
  }catch(e){if(!done)notice(ctl.signal.aborted?"Review stopped.":e.message);ctl.abort();}
  finally{clearTimeout(timer);for(const x of controls)x.disabled=false;stop.disabled=true;}
 },"agent");
 v.append(intro("Compare or collaborate","Only the task below and relevant review drafts are sent. Roles cannot execute code. Extra requests use your model quota."),
  field("Method",kind),group(field("First backend",left),field("Second backend",right)),field("Task",prompt),desc,group(start,stop),results);
 return ()=>{done=true;controller?.abort();};
}
u.register("council","Council",council);
u.register("arena","Arena",(v,ui)=>council(v,ui,{kind:"arena"}));
u.register("collective","Collective",(v,ui)=>council(v,ui,{kind:"collective"}));
})(globalThis);
