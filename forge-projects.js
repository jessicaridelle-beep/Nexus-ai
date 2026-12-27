/* Multi-file Forge editor. The only running project lives in an opaque sandbox. */
(function(root){
"use strict";
const P=root.OrivaneProjects,C=root.OrivaneConnect,G=root.OrivaneGuard;
const u=root.OrivaneDesk.tools,{el,field,group,inputBox,select,read,write,intro,download,draft,notice}=u;
const muted=t=>el("p","od-muted",t),heading=t=>el("h3","od-label",t);
let current=null;
function note(message){
 const list=read("project-log",[]);
 write("project-log",[{at:Date.now(),message:message.slice(0,320)},...list].slice(0,60));
}
function safe(action){
 return async()=>{try{notice("");await action();}catch(e){notice(e.message||"Unable to complete that action.");}};
}
const btn=(name,action,icon="",primary=false)=>u.button(name,safe(action),icon,primary?"od-btn od-primary":"od-btn");
function probe(phone){
 const send=(kind,message)=>parent.postMessage({forge:1,kind,message:String(message).slice(0,400)},"*");
 window.addEventListener("error",event=>send("Error",event.message+" · line "+event.lineno));
 window.addEventListener("unhandledrejection",event=>send("Promise",event.reason));
 for(const type of ["log","warn","error"]){
  const prev=console[type];
  console[type]=(...values)=>{send(type,values.map(x=>typeof x==="object"?"[Object]":String(x)).join(" "));prev(...values);};
 }
 addEventListener("load",()=>{
  const counts=new Map();
  document.querySelectorAll("[id]").forEach(n=>counts.set(n.id,(counts.get(n.id)||0)+1));
  for(const [id,n] of counts)if(n>1)send("Duplicate id",id);
  for(const node of document.querySelectorAll("img:not([alt]), button:empty:not([aria-label])")){
   node.style.outline="2px solid #ff6d66";send("Label needed",node.tagName+" "+node.id);
  }
  const count=document.querySelectorAll("button,input,select,textarea,a[href]").length;
  send("Ready",count+" interactive element"+(count===1?"":"s"));
  if(phone)requestAnimationFrame(()=>{
   const visible=[...document.querySelectorAll("button:not([disabled]),a[href],input:not([disabled]),select,textarea,[role=button]")]
    .filter(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=="hidden");
   const small=visible.filter(n=>{const r=n.getBoundingClientRect();return r.width<40||r.height<40;});
   const extra=Math.max(0,document.documentElement.scrollWidth-innerWidth);
   send("Phone",innerWidth+" × "+innerHeight+" px · "+visible.length+" visible controls · "+small.length+" under 40 px · "+extra+" px overflow");
   if(!document.querySelector('meta[name="viewport" i]'))send("Layout","Missing viewport. Use Add viewport to patch index.html.");
   if(extra)send("Layout","Content extends beyond the right edge.");
   for(const n of small.slice(0,6))send("Small target",n.getAttribute("aria-label")||n.id||n.innerText.slice(0,80)||n.tagName);
   if(!visible.length&&document.querySelector("canvas"))send("Controls","Canvas only. Try a real touch gesture to verify controls.");
   let sent=0;
   addEventListener("pointerdown",e=>{if(e.isTrusted&&sent++<6)send("Input",e.pointerType+" reached "+e.target.tagName);},true);
  });
 });
}
function importFiles(files,name="Imported project"){
 const validated=P.validate(files);
 if(current?.dirty&&!confirm("Replace the unsaved project in this tab?"))return false;
 current={name,platform:"Web",goal:"",files:validated,active:files.has("index.html")?"index.html":files.keys().next().value,dirty:true};
 return true;
}
function timeline(v){
 const line=inputBox("",260);line.placeholder="Record a project decision";
 const log=el("div","od-log");
 const refresh=()=>{
  log.replaceChildren();
  for(const item of read("project-log",[]))log.append(group(el("time","",new Date(item.at).toLocaleString()),el("span","",item.message)));
  if(!log.childElementCount)log.append(muted("No saved changes yet."));
 };
 refresh();
 v.append(heading("Project history"),group(line,btn("Record",()=>{if(line.value.trim()){note(line.value.trim());line.value="";refresh();}}),
 btn("Clear log",()=>{if(confirm("Clear this device’s project log?")){write("project-log",[]);refresh();}})),log);
}
root.OrivaneForge={importFiles,note,timeline,target:()=>current?.platform};
u.register("builder","Forge · Projects",(v,tools,payload)=>{
 if(!current)current={name:"Launch plan",files:P.starter("Launch plan"),active:"index.html",platform:"Web",goal:"",dirty:false};
 if(payload?.files)importFiles(payload.files,payload.name);
 let state=current,frame,url,timer,disposed=false;
 const title=inputBox(state.name,48),goal=inputBox(state.goal,700,true),platform=select(Object.keys(P.platforms),state.platform);
 platform.setAttribute("aria-label","Target");
 const editor=inputBox("",150000,true),files=select([],""),newName=inputBox("",110),find=inputBox("",64);
 const preview=el("div","od-runner"),errors=el("div","od-console"),stats=el("div","od-card"),symbols=el("div","od-symbols");
 const versions=select([],""),pkg=inputBox("",90),version=inputBox("",32),watch=u.check("Refresh preview while typing",false);
 const fileInput=el("input"),folderInput=el("input");
 for(const picker of [fileInput,folderInput]){picker.type="file";picker.multiple=true;picker.hidden=true;}
 folderInput.setAttribute("webkitdirectory","");
 const projectInput=el("input");projectInput.type="file";projectInput.accept=".json";projectInput.hidden=true;
 projectInput.onchange=safe(async()=>{
  const selected=projectInput.files[0];projectInput.value="";
  if(!selected)return;
  if(selected.size>3600000)throw Error("The project export exceeds 3.6 MB.");
  const loaded=P.fromExport(await G.bounded(new Response(selected),3600000,5000));
  if(disposed||state.dirty&&!confirm("Open this project in place of the unsaved draft?"))return;
  stop();watch.firstChild.checked=false;state=current=loaded;refresh();note("Opened "+loaded.name);
 });
 // Give the editor and its file selector stable names even when the file list changes.
 files.setAttribute("aria-label","Editing");
 files.id="odEditingFile";
 const dirty=()=>{state.dirty=true;};
 const file=()=>state.active;
 title.oninput=()=>{state.name=title.value;dirty();};
 let pinned=Boolean(state.pinned);
 const hint=muted("");hint.setAttribute("role","status");
 const detect=()=>{
  const target=P.targetFromBrief(goal.value);
  if(!pinned&&target)state.platform=platform.value=target;
  hint.textContent=pinned?"Manual target · "+platform.value:target?"Detected "+target+" in the brief. Choose a target to override.":"Choose a target or name one engine in the brief.";
 };
 goal.oninput=()=>{state.goal=goal.value;dirty();detect();};
 platform.onchange=()=>{state.platform=platform.value;state.pinned=pinned=true;dirty();detect();};
 editor.className="od-code";editor.spellcheck=false;editor.setAttribute("aria-label","File source");
 goal.placeholder="Describe the change or project you want";
 find.placeholder="Find symbols";newName.placeholder="src/example.js";pkg.placeholder="Package name";version.placeholder="Version";
 errors.setAttribute("role","log");
 const stop=()=>{
  clearTimeout(timer);
  if(url)URL.revokeObjectURL(url);
  url=null;frame=null;preview.replaceChildren(el("div","od-empty","Choose Run preview to inspect your web project."));
 };
 stop();
 function message(event){
  const data=event.data;
  if(!frame||event.source!==frame.contentWindow||event.origin!=="null"||data?.forge!==1||
   typeof data.kind!=="string"||typeof data.message!=="string"||errors.childElementCount>=50)return;
  errors.append(el("p",data.kind==="Ready"?"od-pass":"",data.kind.slice(0,28)+" · "+data.message.slice(0,400)));
 }
 addEventListener("message",message);
 function run(phone=false){
  stop();errors.replaceChildren();
  const check=P.scan(state.files);
  for(const item of check.problems)errors.append(el("p","",item));
  if(check.missing.length)errors.append(el("p","","Check packages · "+check.missing.join(", ").slice(0,300)));
  const doc=orivaneProjectDocument(state.files);
  const html=doc.replace(/<meta[^>]*Content-Security-Policy[^>]*>/i,m=>m+'<script>('+probe.toString()+')('+(phone?'true':'false')+');<\/script>');
  frame=el("iframe","od-preview");
  frame.setAttribute("sandbox","allow-scripts");frame.title="Project preview";frame.referrerPolicy="no-referrer";
  url=URL.createObjectURL(new Blob([html],{type:"text/html;charset=utf-8"}));
  preview.style.overflow=phone?"auto":"";
  if(phone){
   frame.style.cssText="width:390px;height:740px;max-width:none;border:0;margin-inline:auto";
   frame.title="Phone preview";
  }
  frame.src=url;preview.replaceChildren(frame);
  if(!watch.firstChild.checked)frame.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
 }
 const schedule=()=>{clearTimeout(timer);if(watch.firstChild.checked)timer=setTimeout(safe(run),600);};
 watch.firstChild.onchange=schedule;
 function openFile(name){
  if(!state.files.has(name))return;
  state.active=files.value=name;editor.value=state.files.get(name);editor.scrollTop=0;
 }
 function analyze(){
  const data=P.scan(state.files);
  const items=Object.entries(data.packages).map(([k,x])=>k+" "+String(x));
  stats.replaceChildren(el("strong","",state.files.size+(state.files.size===1?" file · ":" files · ")+data.lines.toLocaleString()+(data.lines===1?" line · ":" lines · ")+Object.keys(data.extensions).join(" / ")),
    muted(items.length?"Declared · "+items.slice(0,25).join(", "):"No JavaScript packages declared."));
  if(data.missing.length)stats.append(muted("Check imports · "+data.missing.join(", ")));
  for(const warning of data.problems)stats.append(el("small","od-warning",warning));
  const search=()=>{
   symbols.replaceChildren();
   for(const hit of data.symbols.filter(h=>(h.file+" "+h.name).toLowerCase().includes(find.value.toLowerCase())).slice(0,24))
    symbols.append(btn(hit.name+" · "+hit.file+" #"+hit.line,()=>{
     openFile(hit.file);editor.focus();
     const index=editor.value.split("\n").slice(0,hit.line-1).join("\n").length;
     editor.setSelectionRange(index,index+editor.value.slice(index+1).split("\n")[0].length+1);
     editor.scrollTop=Math.max(0,(hit.line-4)*20);
    }));
   if(!symbols.childElementCount)symbols.append(muted("No matching declarations."));
  };
  find.oninput=search;search();
 }
 function refresh(){
  files.replaceChildren(...[...state.files.keys()].map(path=>new Option(path,path)));
  openFile(state.active);title.value=state.name;platform.value=state.platform;goal.value=state.goal;
  pinned=Boolean(state.pinned);hint.textContent="";analyze();
 }
 function change(map,active){
  state.files=P.validate(map);state.active=active;dirty();refresh();schedule();
 }
 files.onchange=()=>openFile(files.value);
 editor.oninput=()=>{
  const next=new Map(state.files);next.set(file(),editor.value);
  try{state.files=P.validate(next);dirty();schedule();}
  catch(e){editor.value=state.files.get(file());notice(e.message);}
 };
 const snapshots=()=>read("code-versions",[]);
 const list=()=>{
  versions.replaceChildren(...snapshots().map((entry,i)=>new Option(entry.name+" · "+new Date(entry.at).toLocaleString(),String(i))));
 };
 function save(){
  const revision={...state,dirty:false,name:P.cleanName(title.value),at:Date.now(),files:[...P.validate(state.files)]};
  const items=[revision,...snapshots()].slice(0,12);
  while(JSON.stringify(items).length>1450000&&items.length>1)items.pop();
  if(write("code-versions",items)){state.dirty=false;list();note("Saved "+revision.name+" · "+state.files.size+" files");notice("Saved a project snapshot on this device.");}
 }
 function load(){
  const entry=snapshots()[versions.value];if(!entry)return notice("Choose a saved version.");
  if(state.dirty&&!confirm("Replace unsaved edits with this version?"))return;
  state=current={...entry,files:P.validate(new Map(entry.files))};stop();watch.firstChild.checked=false;refresh();note("Restored "+entry.name);
 }
 async function pick(picker){
  const selection=Array.from(picker.files).slice(0,500);picker.value="";
  if(!selection.length)return;
  let next=new Map(),total=0;
  for(const f of selection){
   const path=(f.webkitRelativePath||f.name).replace(/^[^/]+\//,"");
   if(!C.safeFile(path)||f.size>150000||total+f.size>550000||next.size>=80||next.has(path))continue;
   total+=f.size;
   const source=await G.bounded(new Response(f),150000,4000);
   if(G.plain(source))next.set(path,source);
  }
  if(disposed)return;
  if(!next.size)throw Error("Choose supported source files under 150 KB each.");
  if(importFiles(next,"Imported project")){
   state=current;watch.firstChild.checked=false;stop();refresh();notice("Loaded "+next.size+" of "+selection.length+" selected files locally.");
  }
 }
 for(const picker of [fileInput,folderInput])picker.onchange=safe(()=>pick(picker));
 function updatePkg(remove){
  if(remove&&!confirm("Remove this dependency from the working manifest?"))return;
  change(P.dependency(state.files,pkg.value.trim(),version.value.trim(),remove),"package.json");
 }
 function build(){
  if(state.dirty&&!confirm("Start a new project and replace the unsaved draft?"))return;
  const next=P.starter(title.value,goal.value,platform.value);
  state=current={name:P.cleanName(title.value),platform:platform.value,goal:goal.value,pinned,files:next,active:next.has("index.html")?"index.html":"README.md",dirty:true};
  stop();watch.firstChild.checked=false;refresh();
 }
 let buildController;
 const proposal=el("div","od-card");proposal.hidden=true;
 const stopBuild=btn("Cancel build",()=>buildController?.abort(),"stop");stopBuild.hidden=true;
 const retry=u.check("Allow one Phoenix retry for incomplete files or source errors",false);
 const create=btn("Build with AI",async()=>{
  if(u.busy||buildController)throw Error("Wait for the current model request to finish.");
  const name=P.cleanName(title.value),request=goal.value.trim(),target=platform.value;
  const text=P.design(name,request,target);
  const repair=retry.firstChild.checked;
  if(!confirm("Send the project name, platform and brief to "+root.OrivaneLocal.backendLabel()+
   (repair?" for up to two generations, including generated file names on retry?":" for one generation?")+" Existing source files and chat history stay here."))return;
  const ctl=buildController=new AbortController(),start=performance.now();
  const timeout=setTimeout(()=>ctl.abort(),160000);
  const elapsed=()=>Math.round((performance.now()-start)/1000)+"s";
  let phase="Generating proposed files";
  const progress=()=>{if(!disposed)notice(phase+" · "+elapsed());};
  const timer=setInterval(progress,500);
  create.disabled=true;stopBuild.hidden=false;proposal.replaceChildren();proposal.hidden=true;progress();
  try{
   const result=await root.OrivaneIntelligence.buildProject({text,signal:ctl.signal});
   if(disposed||ctl.signal.aborted)return;
   proposal.hidden=false;
   const generated=el("pre","od-output",result.reply.slice(0,30000));
   const details=el("details","od-fold");details.append(el("summary","","View model response"),generated);
   proposal.append(heading("Proposed project · "+elapsed()),details,group(btn("Download answer",()=>download("proposal.txt",result.reply,"text/plain"))));
   const review=await P.reviewDraft({reply:result.reply,name,goal:request,target,signal:ctl.signal,retry:repair?async prompt=>{
    phase="Phoenix · one complete replacement";progress();
    return (await root.OrivaneIntelligence.buildProject({text:prompt,signal:ctl.signal})).reply;
   }:null});
   if(disposed||ctl.signal.aborted)return;
   const {files:next,issues}=review;
   if(review.recovered)proposal.append(muted("Phoenix recovered a complete replacement. The original response is above."));
   if(review.retryFailed)proposal.append(muted("Phoenix kept the first proposal. The retry did not pass the checks."));
   if(review.viewport)proposal.append(muted("Added a mobile viewport to the proposed index.html."));
   const previewCode=el("pre","od-output"),choice=select([...next.keys()],next.keys().next().value);
   choice.onchange=()=>{previewCode.textContent=next.get(choice.value);};choice.onchange();

   proposal.append(muted(issues.length?"Source checks · "+issues.join(" "):"Source checks passed. Run the project in its target environment."));
   proposal.append(muted(next.size+" proposed files with generated smoke tests. Review them before opening or running any code."),field("Review file",choice),previewCode,
    group(btn("Open proposed project",()=>{
     if(state.dirty&&!confirm("Replace unsaved changes with the proposed project?"))return;
     stop();watch.firstChild.checked=false;
     state=current={name,platform:target,goal:request,pinned:true,files:next,active:next.has("index.html")?"index.html":next.keys().next().value,dirty:true};
     refresh();note("Opened generated project "+name+" · "+next.size+" files");proposal.hidden=true;proposal.replaceChildren();
     notice("Ready to edit. Preview is stopped.");editor.scrollIntoView({block:"center"});
    },"folder",true),btn("Dismiss",()=>{proposal.hidden=true;proposal.replaceChildren();})));
   notice("Draft complete · "+elapsed());proposal.scrollIntoView({block:"nearest"});
  }catch(e){if(!disposed)notice(ctl.signal.aborted?"Build stopped.":e.message);}
  finally{clearInterval(timer);clearTimeout(timeout);create.disabled=false;stopBuild.hidden=true;buildController=null;}
 },"spark",true);
 function exportProject(){
  const name=P.cleanName(state.name).replace(/\s/g,"-");
  download(name+".orivane.json",{name:state.name,goal:goal.value,platform:platform.value,files:Object.fromEntries(P.validate(state.files))});
 }
 function ai(){
  if(!goal.value.trim())throw Error("Enter a goal for your project.");
  const text=P.briefing(state.files,file(),goal.value,state.platform);
  if(!confirm("Copy the selected source excerpt and file list into a visible chat draft? Review it before sending."))return;
  draft(text);
 }
 const split=el("div","od-split");split.append(editor,preview);
 const groupDetails=(label,...children)=>{const d=el("details","od-fold");d.append(el("summary","",label),...children);return d;};
 v.append(
  intro("Build a project","Create a starter or import source. A preview runs only after you start it. Snapshots stay on this device."),
  group(field("Project",title),field("Target",platform),btn("Create starter",build,"plus",true)),field("Brief",goal),
  group(btn("Auto-detect target",()=>{state.pinned=pinned=false;detect();dirty();}),btn("Check project",()=>{
   const issues=P.preflight(state.files,platform.value);
   analyze();hint.textContent=issues.length?issues.join(" "):platform.value+" source checks passed. Runtime tests still need "+(platform.value==="Web"?"a preview.":"the target editor.");
  })),hint,
  retry,group(create,stopBuild,btn("Draft coding request",ai,"spark"),btn("Team review",()=>u.open("council",P.briefing(state.files,file(),goal.value,state.platform)),"agent"),
   projectInput,btn("Open project",()=>projectInput.click()),btn("Import files",()=>fileInput.click()),btn("Folder",()=>folderInput.click()),btn("GitHub",()=>u.open("github")),fileInput,folderInput),proposal,
  group(field("Editing",files),btn("Snapshot",save,"check"),btn("Export project",exportProject),btn("Source ZIP",()=>{
    const checked=P.validate(state.files);
    if([...checked.keys()].some(path=>!orivaneSafePath(path)))throw Error("ZIP filenames must start with a letter or digit and use ASCII letters, numbers, periods, underscores or hyphens. Export project preserves all names.");
    const archive=new Map(checked);
    const report="ORIVANE-source-checks.json";
    if(!archive.has(report))archive.set(report,JSON.stringify({platform:platform.value,issues:P.preflight(checked,platform.value),runtimeTested:false},null,2));
    orivaneDownload(orivaneZip(archive),P.cleanName(state.name).replace(/\s/g,"-")+".zip");
   }),btn("Download file",()=>download(file().split("/").pop(),editor.value,"text/plain"))),
  group(btn("Run preview",run,"forward",true),btn("Test phone layout",()=>run(true)),btn("Add viewport",()=>{
    const next=P.phonePatch(state.files);
    if(!next)return notice("Use an index.html with a head and no existing viewport.");
    if(!confirm('Add <meta name="viewport" content="width=device-width,initial-scale=1"> to the index.html draft?'))return;
    stop();watch.firstChild.checked=false;change(next,"index.html");notice("Added the mobile viewport. Run the phone test to check it.");
   }),btn("Stop preview",()=>{watch.firstChild.checked=false;stop();}),watch),
  split,heading("Visual debugger"),errors,
  group(newName,btn("Add file",()=>{const name=newName.value.trim();if(state.files.has(name))throw Error("This file exists.");change(new Map(state.files).set(name,""),name);newName.value="";}),
   btn("Remove file",()=>{if(state.files.size===1||!confirm("Remove "+file()+" from the draft?"))return;const next=new Map(state.files);next.delete(file());change(next,next.keys().next().value);})),
  groupDetails("Repository and symbols",stats,group(find,btn("Rescan",analyze)),symbols),
  groupDetails("Dependencies and tests",muted("Edits package.json without installing anything. Generated Node tests check file contents, JSON, IDs and the viewport."),
   group(pkg,version,btn("Set version",()=>updatePkg(false)),btn("Remove",()=>updatePkg(true))),
   group(btn("Generate tests",()=>{
    if(state.files.has("project.test.mjs")&&!confirm("Replace the test file in this draft?"))return;
    change(new Map(state.files).set("project.test.mjs",P.tests(state.files)),"project.test.mjs");
   }),muted("Run with node --test project.test.mjs"))),
  groupDetails("Code Time Machine",muted("The 12 most recent snapshots share a 1.45 million character limit. Export important projects separately."),group(field("Saved snapshots",versions),btn("Restore",load),btn("Delete snapshot",()=>{
   const entries=snapshots();if(!entries[versions.value]||!confirm("Delete the selected snapshot?"))return;
   entries.splice(+versions.value,1);if(write("code-versions",entries))list();
  }))));
 list();refresh();
 return ()=>{disposed=true;buildController?.abort();removeEventListener("message",message);stop();};
});
})(globalThis);
