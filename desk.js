/* ORIVANE workspace shell. Preserve existing controls and all their handlers. */
(function(root){
"use strict";
const R=root.OrivaneRuntime,$=id=>document.getElementById(id);
const style=$("odStyle");if(style)document.head.append(style);
const paths={
 speaker:"M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14",
 plus:"M12 5v14M5 12h14",spark:"M12 2c1 7 3 9 10 10-7 1-9 3-10 10C11 15 9 13 2 12c7-1 9-3 10-10Z",
 grid:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
 bolt:"M14 2 4 14h7l-1 8 10-12h-7z", close:"M6 6l12 12M6 18 18 6",
 back:"M20 12H4m7-7-7 7 7 7",forward:"M4 12h16m-7-7 7 7-7 7",
 lab:"M3 13h4l3-9 4 16 3-10 2 3h2",code:"m7 6-5 6 5 6m10-12 5 6-5 6M14 4l-4 16",
 vision:"M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M9 8l7 4-7 4z",
 chat:"M3 4h18v13H9l-5 4v-4H3z",tune:"M4 7h3m4 0h9M4 17h9m4 0h3M7 5h4v4H7zM13 15h4v4h-4z",
 person:"M5 20a7 6 0 0 1 14 0M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z",
 agent:"M4 7h16v12H4zM12 3v4M8 12v2m8-2v2M1 12v3m22-3v3",
 books:"M4 4v16M9 4v16M14 5l5 14",timeline:"M4 11a8 8 0 1 1 2 7M4 5v6h6m2-3v5l3 2",
 mic:"M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 1 0 14 0M12 18v4",
 box:"M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5M12 12v10",
 folder:"M3 5h7l2 3h9v12H3z",file:"M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h5",
 panel:"M3 4h18v16H3zM9 4v16",arrow:"M12 20V4m-7 7 7-7 7 7",
 stop:"M6 6h12v12H6z",check:"m5 12 4 4L19 6",more:"M5 12h.2M12 12h.2M19 12h.2",
 image:"M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M16 8h1v1h-1z",
 down:"m6 9 6 6 6-6",globe:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18"
};
const el=(tag,cls="",text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const svg=(kind,attrs)=>{const n=document.createElementNS("http://www.w3.org/2000/svg",kind);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
function icon(name){
 const n=svg("svg",{viewBox:"0 0 24 24",class:"od-icon","aria-hidden":"true",fill:name==="stop"?"currentColor":"none",stroke:"currentColor","stroke-linecap":"round","stroke-linejoin":"round","stroke-width":name==="more"?3.2:1.75});
 n.append(svg("path",{d:paths[name]||paths.spark}));return n;
}
function button(label,fn,kind="",cls="od-btn"){
 const b=el("button",cls);b.type="button";if(kind)b.append(icon(kind));if(label)b.append(el("span","",label));
 if(fn)b.addEventListener("click",fn);return b;
}
function iconButton(label,fn,kind){
 const b=button("",fn,kind,"od-icon-btn");b.title=label;b.setAttribute("aria-label",label);return b;
}
function group(...nodes){const r=el("div","od-row");r.append(...nodes);return r;}
function field(label,input){
 const wrap=el("label","od-field");wrap.append(el("span","",label),input);return wrap;
}
function inputBox(text="",length=300,multi=false){
 const n=el(multi?"textarea":"input");n.maxLength=length;n.value=text;if(multi)n.rows=3;return n;
}
function select(items,value){
 const n=el("select");
 for(const item of items){const [v,label]=Array.isArray(item)?item:[item,item];n.add(new Option(label,v));}
 n.value=String(value);return n;
}
function check(label,state){
 const l=el("label","od-check"),c=el("input");c.type="checkbox";c.checked=!!state;l.append(c,el("span","",label));return l;
}
function intro(title,copy){
 const n=el("div","od-intro");n.append(el("h3","",title),el("p","",copy));return n;
}
function read(key,fallback){try{return JSON.parse(localStorage.getItem("orivane-"+key+"-v2"))??fallback;}catch{return fallback;}}
function write(key,data){
 try{localStorage.setItem("orivane-"+key+"-v2",JSON.stringify(data));return true;}catch{notice("Device storage is full or unavailable. Changes were not saved.");return false;}
}
function download(name,data,type="application/json"){
 orivaneDownload(new Blob([typeof data==="string"?data:JSON.stringify(data,null,2)],{type}),name);
}
function draft(text){
 if(active){notice("Wait for the current response or stop it first.");return false;}
 close();const n=$("promptInput");n.value=(n.value?n.value+"\n":"")+text;n.dispatchEvent(new Event("input",{bubbles:true}));n.focus();return true;
}
let settings=R.config(read("studio",{})),armed=false,active=null,refreshId,dispose,activeAgent=null;
const panel=el("dialog","od-dialog"),head=el("header","od-head"),title=el("h2"),view=el("div","od-view"),note=el("div","od-notice");
panel.id="odPanel";title.id="odTitle";panel.setAttribute("aria-labelledby",title.id);note.setAttribute("role","status");
const back=iconButton("All workspaces",()=>open("hub"),"back");
head.append(back,title,iconButton("Close workspace",close,"close"));panel.append(head,view,note);document.body.append(panel);
function notice(text){note.textContent=text;note.hidden=!text;}
function cleanup(){if(dispose)dispose();dispose=null;view.replaceChildren();notice("");}
function close(){if(panel.open)panel.close();cleanup();}
panel.addEventListener("close",()=>{if(!panel.open)cleanup();});
panel.addEventListener("click",e=>{if(e.target===panel){const b=panel.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close();}});
const pages={},tools={el,icon,button,iconButton,field,group,inputBox,select,check,intro,read,write,download,draft,close,notice,open,
 get settings(){return settings;},get busy(){return !!active;},setAgent(agent){activeAgent=agent;sync();},
 register(id,label,render){pages[id]={label,render};},
 saveSettings(next){
  const value=R.config(next);
  if(!write("studio",value))return false;
  const versions=read("dna",[]);
  write("dna",[{at:Date.now(),settings},...(Array.isArray(versions)?versions:[])].slice(0,12));
  settings=value;sync();return true;
 }};
function open(id="hub",data){
 const page=Object.hasOwn(pages,id)&&pages[id];if(!page)return;
 $("sidebar").classList.remove("open");cleanup();panel.dataset.page=id;title.textContent=page.label;
 back.hidden=id==="hub";if(!panel.open)panel.showModal();
 try{const clean=page.render(view,tools,data);if(typeof clean==="function")dispose=clean;}
 catch(error){notice(error.message||"Unable to open this workspace.");}
 view.scrollTop=0;head.querySelector("button:not([hidden])")?.focus({preventScroll:true});
}
function tile(label,desc,kind,fn){
 const b=button("",fn,"","od-tile"),text=el("span");
 text.append(el("strong","",label),el("small","",desc));b.append(icon(kind),text,icon("forward"));return b;
}
function launch(id){close();$(id)?.click();}
tools.register("hub","Workspaces",v=>{
 const sections=[
 ["Quick access",[
  ["Agent Studio","Build, test and export a city · /agent","agent","city"],
  ["Connect","GitHub, Blender, MCP and plugin workflows","globe","connect"],
  ["Observatory","Response times, service health and tests","grid","observatory"],
  ["Forge Projects","Edit files, inspect dependencies and run web previews","folder","builder"],
  ["Chat speed","Reflex, Model Router and Gaming mode","bolt","speed"]
 ]],
 ["Create",[
  ["Forge","Edit, preview and save web tools","code","forge"],
  ["Vision","Inspect a recording or still frame","vision","vision"],
  ["Genesis","Design a specialist assistant","agent","genesis"],
  ["Canvas","Preview interactive answers","panel",()=>launch("canvasOpen")],
  ["Developer","Work with files and code","folder",()=>launch("developerWorkspaceOpen")],
  ["3D Studio","Open the scene editor","box",()=>{close();Orivane3DHost.open();}]
 ]],
 ["Chat and knowledge",[
  ["Chat tools","Mix turns, compare answers, collect, study and share","chat","chatTools"],
  ["Personality","Voice, style and custom replies","tune","personality"],
  ["Overdrive","Plan the next response","bolt","overdrive"],
  ["Knowledge Vault","Search and attach saved notes","books","vault"],
  ["Timeline","Branch a conversation","timeline","timeline"],
  ["Arena","Compare two answers side by side","panel","arena"],
  ["Council","Review difficult questions and code","agent","council"],
  ["Collective","Combine independent specialist proposals","books","collective"],
  ["Dream","Schedule local creative prompts","spark","dream"],
  ["World","Run an interactive simulation","globe","world"],
  ["Live Voice","Open the voice conversation","mic",()=>launch("voiceInput")],
 ]],
 ["Manage",[
  ["Evolution Lab","Observe synthetic conversation tests","lab","lab"],
  ["DNA","Restore previous configurations","timeline","dna"],
  ["Agent Mode","Plan a task in Action Studio","agent",()=>launch("actionStudioToolOpen")],
  ["Control Center","Dashboard and device preferences","grid",()=>{close();root.orivaneOpenDashboard?.();}],
  ["Permissions","Inspect or revoke Connect access","tune","permissions"],
  ["Workflow builder","Chain local plugin actions","forward","workflow"],
  ["Team handoff","Prepare a review file for collaborators","file","handoff"]
 ]]];
 const find=inputBox("",65);find.type="search";find.placeholder="Find a workspace";find.setAttribute("aria-label",find.placeholder);v.append(find);
 const groups=[];
 for(const [label,rows] of sections){
  const h=el("h3","od-label",label),grid=el("div","od-grid");
  for(const [name,desc,kind,action] of rows)grid.append(tile(name,desc,kind,typeof action==="function"?action:()=>open(action)));
  v.append(h,grid);groups.push([h,grid]);
 }
 const empty=el("p","od-muted","No workspace matches your search.");empty.hidden=true;v.append(empty);
 find.oninput=()=>{let any=false;for(const [h,g] of groups){
  for(const n of g.children)n.hidden=!n.textContent.toLowerCase().includes(find.value.toLowerCase().trim());
  h.hidden=g.hidden=![...g.children].some(b=>!b.hidden);if(!g.hidden)any=true;
 }empty.hidden=any;};
});
tools.register("personality","Personality Studio",v=>{
 const p=settings,grid=el("div","od-choices"),custom=inputBox(p.custom,420,true),desc=el("p","od-muted"),trigger=inputBox(p.trigger,80),responses=inputBox(p.responses,600,true);
 let selected=p.voice;
 const frequency=select([100,75,50,25,10].map(n=>[n,n+"%"]),p.frequency);
 custom.placeholder="Keep answers short, use examples and match my language.";
 trigger.placeholder="Fix my pancake";responses.placeholder="Hand me the syrup. 🥞";
 const customWrap=field("Custom voice",custom);
 function draw(){
  grid.replaceChildren();
  for(const voice of Object.keys(R.voices)){
   const b=button(voice,()=>{selected=voice;draw();grid.querySelector('[aria-pressed="true"]').focus();});
   b.setAttribute("aria-pressed",String(voice===selected));grid.append(b);
  }
  desc.textContent=R.voices[selected];customWrap.hidden=selected!=="Custom";
 }
 draw();
 const sample=inputBox("",100);sample.placeholder="Test the trigger with a typo";const output=el("p","od-muted");
 const get=()=>({...p,voice:selected,custom:custom.value,trigger:trigger.value,responses:responses.value,frequency:+frequency.value});
 const reset=button("Clear trigger",()=>{trigger.value="";responses.value="";output.textContent="";});
 const preview=button("Test match",()=>{output.textContent=R.scripted(sample.value,R.config({...get(),frequency:100}))||"No match. Use a short phrase and a plain-text reply.";});
 const save=button("Save personality",()=>{if(selected==="Custom"&&!custom.value.trim())return notice("Write a custom voice or choose a preset.");
 if(trigger.value.trim()&&!R.scripted(trigger.value,R.config({...get(),frequency:100})))return notice("Choose a simple text trigger and plain replies. Code, links and numbers are excluded.");
 if(tools.saveSettings(get()))close();},"check","od-btn od-primary");
 v.append(intro("How should ORIVANE reply?","Choose a default voice for this device."),grid,desc,customWrap,
  intro("Custom reply","An optional phrase can trigger a local reply instead of a model request. Minor typos are allowed."),
  group(field("When I say",trigger),field("Chance",frequency)),field("Random replies, one per line",responses),group(sample,preview),output,group(reset,save));
});
tools.register("overdrive","Overdrive",v=>{
 const p=settings,effort=select(["High","Extreme","Maximum"],p.effort);
 const count=el("input");count.type="range";count.min="2";count.max="16";count.value=p.count;
 const minutes=select([2,10,30,60].map(n=>[n,n+" minutes"]),p.minutes),adaptive=check("Automatically use Thinking for longer or technical prompts in Fast mode",p.adaptive);
 const summary=el("p","od-summary"),label=field("Model requests",count);
 const update=()=>{label.firstChild.textContent=count.value+" model requests";summary.textContent=(+count.value-1)+" review passes and one final answer. "+(+count.value>=3?"For code, Overdrive V2 reserves one review slot for a single recovery if needed. ":"")+"Up to "+minutes.value+" minutes. Uses your selected backend and can consume its quota.";};
 effort.onchange=()=>{count.value={High:3,Extreme:6,Maximum:10}[effort.value];update();};count.oninput=minutes.onchange=update;update();
 function save(arm){if(active)return notice("Finish the current response first.");
  if(tools.saveSettings({...p,effort:effort.value,count:+count.value,minutes:+minutes.value,adaptive:adaptive.firstChild.checked})){
   armed=arm;sync();close();
  }}
 v.append(intro("One response at a time","Review passes run in sequence using the selected model. High requests Thinking. Extreme and Maximum request Pro. Backend model overrides still apply."),
  group(field("Effort",effort),field("Time limit",minutes)),label,summary,
  el("p","od-muted","The reviewers can suggest tests and point out mistakes. They cannot run your code. Only the final answer can use web research. Image and 3D commands use their normal workflow."),
  adaptive,group(button("Save without arming",()=>save(false)),button("Arm next text reply",()=>save(true),"bolt","od-btn od-primary")));
});
tools.register("dna","DNA · Configuration history",v=>{
 v.append(intro("Previous versions","Restore voice, custom replies, idle testing and Overdrive preferences on this device. Restoring saves your current settings as a new version."));
 const versions=read("dna",[]);
 if(!versions?.length)v.append(el("p","od-muted","Nothing to restore yet. Save a personality or Overdrive preference first."));
 for(const item of versions){
  const p=R.config(item.settings);
  v.append(tile(p.voice+" · "+p.effort+" · "+p.count+" requests",new Date(item.at).toLocaleString(),"timeline",()=>{if(tools.saveSettings(p))open("dna");}));
 }
});
const model=$("modePicker"),top=document.querySelector(".top-right"),nav=document.querySelector(".compact-primary");
const styleBtn=button("",()=>open("personality"),"tune","od-voice"),voiceName=el("span");
styleBtn.append(voiceName);styleBtn.setAttribute("aria-label","Personality Studio");styleBtn.title="Personality Studio";
const turnBtn=button("Chat tools",()=>open("chatTools"),"chat","od-chat-tools");
turnBtn.setAttribute("aria-label","Chat tools");turnBtn.setAttribute("aria-haspopup","dialog");turnBtn.title="Chat tools";
top.insertBefore(turnBtn,model.parentElement);
top.insertBefore(styleBtn,model.parentElement);
const home=$("welcome"),form=$("chatForm"),controls=form.querySelector(".composer-tools"),submit=controls.querySelector('button[type="submit"]');
const plus=iconButton("Attachments and tools",()=>{tray.hidden=!tray.hidden;plus.setAttribute("aria-expanded",String(!tray.hidden));},"plus");
const tray=form.querySelector(".orivane-chat-tools");tray.id="odTools";tray.hidden=true;plus.setAttribute("aria-controls",tray.id);plus.setAttribute("aria-expanded","false");
const drive=button("",()=>{if(armed){armed=false;sync();}else open("overdrive");},"bolt","od-drive");
drive.append(el("span","","Overdrive"));drive.setAttribute("aria-label","Overdrive");
const configureBtn=iconButton("Configure Overdrive",()=>open("overdrive"),"down");
const driveGroup=group(drive,configureBtn);driveGroup.className="od-drive-group";
const stop=iconButton("Stop generation",()=>active?.stop(),"stop");stop.id="odStop";stop.hidden=true;
const live=el("div","od-live"),stage=el("span","od-stage"),clock=el("time"),measure=el("span","od-measure");
const pulse=el("span","od-pulse");pulse.setAttribute("aria-hidden","true");pulse.append(el("i"),el("i"),el("i"));
const details=el("div","od-activity");
details.append(stage,measure);stage.setAttribute("role","status");measure.setAttribute("aria-hidden","true");
live.hidden=true;live.append(pulse,details,clock);form.before(live);
const language=()=>document.documentElement.lang||"en";
const narrator=R.narrator(root.speechSynthesis,root.SpeechSynthesisUtterance);
const canSpeak=!!(root.speechSynthesis&&root.SpeechSynthesisUtterance);
let speakUpdates=read("speak-progress",false)===true,voiceUpdates=read("voice-progress",true)!==false;
let phase="",phaseStart=0,silent=false;
const speakToggle=button("Speak progress",toggleProgress,"speaker","od-progress-toggle");
const speakNow=iconButton("Speak progress",toggleProgress,"speaker");
const voiceToggle=button("Speak progress",toggleProgress,"speaker","od-progress-toggle");
const voiceOpen=()=>!$("voiceMode").hidden;
const enabled=()=>canSpeak&&!silent&&(voiceOpen()?voiceUpdates:speakUpdates);
function syncAudio(){
 for(const b of [speakToggle,speakNow,voiceToggle]){
  b.setAttribute("aria-pressed",String(b===voiceToggle?voiceUpdates&&canSpeak:speakUpdates&&canSpeak));
  b.title=canSpeak?"Speak progress":"Speech is unavailable in this browser";
  b.disabled=!canSpeak;
 }
}
function toggleProgress(event){
 if(!canSpeak)return;
 if(event.currentTarget===voiceToggle){
  voiceUpdates=!voiceUpdates;silent=false;write("voice-progress",voiceUpdates);
 }else{
  speakUpdates=!speakUpdates;silent=false;write("speak-progress",speakUpdates);
 }
 syncAudio();
 if(enabled())narrator.say(active&&phase?phase:"enabled",language(),true);
 else narrator.stop();
}
function muteProgress(){silent=true;narrator.stop();}
function announce(label){
 const next=R.activity(label,active?.coding);
 if(!next){phase="";stage.textContent=label;return;}
 if(phase===next)return;
 phase=next;phaseStart=active?.elapsed||0;stage.textContent=R.phrase(next,language());
 if(voiceOpen())$("voiceModeStatus").textContent=stage.textContent;
 if(next==="review")stage.textContent+=" "+label;
 if(enabled()&&["search","page","code","image","review","repair","retry","wait"].includes(next))narrator.say(next,language());
}
function onText(run,size,block){
 if(active!==run||!run||run.signal.aborted)return;
 if(block?.writing&&phase!=="code")run.step("Writing code");
 if(!block?.writing&&phase==="code")run.step("Writing the reply");
 const count=block?.writing?block.lines:size;
 const unit=block?.writing?"lines":"chars";
 const label=String(count)+" "+(count===1&&unit==="lines"&&language()==="en"?"line":R.phrase(unit,language()));
 if(measure.textContent!==label)measure.textContent=label;
}
speakNow.classList.add("od-speaker");
live.append(speakNow);tray.append(speakToggle);
$("voiceModeStatus").after(voiceToggle);
$("voiceInput").addEventListener("click",()=>{silent=false;syncAudio();});
$("voiceListen")?.addEventListener("click",muteProgress);
syncAudio();
const voice=iconButton("Live voice",()=>launch("voiceInput"),"mic");
const chip=button("",()=>{activeAgent=null;sync();},"close","od-agent");chip.title="Remove specialist";
const chipLabel=el("span");chip.prepend(chipLabel);
tray.append($("memoryButton"),$("emojiButton"),button("Vision",()=>open("vision"),"vision"),
 button("Chart",()=>{const input=$("promptInput");if(!input.value.trim())input.value="/chart Mon=12, Tue=18, Wed=9";else if(!input.value.startsWith("/chart "))input.value="/chart "+input.value;
 input.dispatchEvent(new Event("input",{bubbles:true}));plus.click();input.focus();},"lab"));
controls.prepend(plus,driveGroup);controls.insertBefore(voice,submit);controls.append(stop);form.insertBefore(chip,$("promptInput"));
controls.parentElement.firstElementChild.hidden=true;
submit.replaceChildren(icon("arrow"));
$("menuButton").replaceChildren(icon("panel"));
const homeTools=el("div","od-home-tools");
for(const [label,k,id] of [["Build a tool","code","forge"],["Analyze video","vision","vision"],["Create an agent","agent","genesis"]]){
 homeTools.append(button(label,()=>open(id),k,"od-quick"));
}
form.after(homeTools);
const more=document.querySelector(".compact-more-items");
for(const n of [...nav.children])if(!["projectsOpen","developerWorkspaceOpen"].includes(n.id))more.append(n);
const navButton=(name,k,id)=>button(name,()=>open(id),k,"side-link compact-link od-nav");
nav.prepend(navButton("Workspaces","grid","hub"));
nav.append(navButton("Connect","globe","connect"),navButton("Observatory","bolt","observatory"),navButton("Vision","vision","vision"),navButton("Forge","code","forge"),navButton("Evolution Lab","lab","lab"));
nav.before($("newChat"));
const footer=document.querySelector(".compact-bottom");
footer.append($("themeToggle"));
footer.prepend(button("Settings",()=>launch("settingsOpen"),"tune","od-settings"));
const brand=$("sidebar").querySelector(".brand");brand.onclick=e=>{e.preventDefault();$("sidebar").classList.remove("open");$("promptInput").focus();};
const homeMark=svg("svg",{viewBox:"0 0 300 126",class:"od-orbit","aria-hidden":"true"});
for(let i=0;i<32;i++){
 const a=i/31;
 homeMark.append(svg("ellipse",{cx:150,cy:63,rx:62-19*a,ry:20+23*a,transform:"rotate("+(-31+84*a)+" 150 63)",stroke:"currentColor","stroke-width":.85,opacity:.32+.62*a,fill:"none"}));
}
homeMark.append(svg("circle",{cx:202,cy:32,r:3.4,fill:"currentColor"}));
const headline=home.querySelector("h1")?.textContent?.trim();
const useCustom=headline&&headline!=="Where will your curiosity take you?";
const greeting=el("h1","",useCustom?headline:"What’s on your mind");if(!useCustom)greeting.append(el("span","","?"));
home.replaceChildren(homeMark,greeting);
function sync(){
 voiceName.textContent=settings.voice;drive.lastChild.textContent=armed?"Armed · "+settings.count:"Overdrive";
 drive.setAttribute("aria-pressed",String(armed));drive.title=armed?"Turn off Overdrive":"Use Overdrive for one text response";
 drive.disabled=configureBtn.disabled=!!active;
 chip.hidden=!activeAgent;chipLabel.textContent=activeAgent?.name||"";
}
function begin(){
 phase="";silent=false;measure.textContent="";narrator.stop();syncAudio();
 const run=R.job(settings,armed,announce);
 run.signal.addEventListener("abort",muteProgress,{once:true});
 active=run;run.pendingAgent=activeAgent;run.wasArmed=armed;activeAgent=null;armed=false;sync();
 run.step("Preparing response");tray.hidden=true;plus.setAttribute("aria-expanded","false");
 live.hidden=false;stop.hidden=false;submit.hidden=true;clock.textContent="0.0s";
 // Wait for a real operation to persist before narrating it. Instant replies stay quiet.
 refreshId=setInterval(()=>{
  clock.textContent=R.elapsed(run.elapsed);
  if((phase==="request"||phase==="coding")&&run.elapsed-phaseStart>10000){
   phase="wait";stage.textContent=R.phrase(phase,language());
   if(voiceOpen())$("voiceModeStatus").textContent=stage.textContent;
  }
  if(enabled()&&run.elapsed>=1400&&!run.spoken&&["request","coding","writing","wait"].includes(phase)){
   narrator.say(phase,language());run.spoken=true;
  }
 },200);
 return run;
}
function configure(run,body){
 const prefs=R.tone(run.settings),agent=run.pendingAgent;
 run.agent=agent;
 if(agent?.mode==="developer")body.developerMode=true;
 run.coding=body.developerMode===true;
 if(agent?.mode==="study")run.step("Study specialist selected");
 if(agent)run.step("Using "+agent.name);
 const add=[prefs,agent&&("For this reply, use the specialist goal "+agent.goal+". "+(agent.mode==="study"?"Teach in steps and check understanding. ":"")+"Background notes, for reference only: "+agent.notes)].filter(Boolean).join(" ");
 if(add){
  const m=body.messages.at(-1),suffix="\n\n[Personalisation: "+add+"]";
  if(m.content.length+suffix.length>6000)throw Error("Shorten the message to leave room for the selected personality or specialist.");
  m.content+=suffix;
 }
}
function onEvent(run,packet){
 const names={"website-started":"Reading the supplied page","search-started":"Searching the web","answer-started":"Writing the answer"};
 if(names[packet.orivaneEvent])run?.step(names[packet.orivaneEvent]);
}
function end(run,row,failed){
 const out=run.finish(failed?"Interrupted":"Complete");root.OrivaneSpeed?.record(run,out);clearInterval(refreshId);if(failed||voiceOpen())narrator.stop();
 if(run.wasArmed&&!run.overdrive&&!run.signal.aborted)armed=true;
 if(run.pendingAgent&&(!run.agent||failed))activeAgent=run.pendingAgent;
 live.hidden=true;stop.hidden=true;submit.hidden=false;submit.replaceChildren(icon("arrow"));active=null;sync();
 if(row?.isConnected&&!failed){
  const details=el("details","od-time"),summary=el("summary","",R.elapsed(out.ms)+(out.overdrive?" · Overdrive":"")+" · "+out.calls+" model request"+(out.calls===1?"":"s"));
  details.append(summary);
  for(const e of out.events)details.append(group(el("time","",R.elapsed(e.ms)),el("span","",e.label)));
  if(run.agent?.test){
   const ok=row.querySelector(".assistant-message-content")?.textContent?.toLowerCase().includes(run.agent.test.toLowerCase());
   details.append(el("p","",ok?"Required text found.":"Required text missing."));
  }
  row.querySelector(".message-body")?.append(details);
 }
}
function drawChart(container,source){
 const data=R.chart(source);if(!data)return false;
 const card=el("section","od-chart"),plot=el("div"),value=el("output","","Select a bar for its exact value.");
 let sort=false;
 const draw=()=>{
  const rows=data.rows.slice();if(sort)rows.sort((a,b)=>b[1]-a[1]);
  plot.replaceChildren();const max=Math.max(...rows.map(x=>Math.abs(x[1])),1e-10);
  for(const [name,n] of rows){
   const amount=n.toLocaleString(undefined,{maximumSignificantDigits:12})+" "+data.unit;
   const b=button("",()=>value.textContent=name+" · "+n+" "+data.unit,"","od-bar"),bar=el("i");
   bar.style.width=Math.abs(n)/max*100+"%";bar.classList.toggle("negative",n<0);const line=el("span","od-track");line.append(bar);
   b.append(el("span","",name),line,el("strong","",amount));plot.append(b);
  }
 };
 const order=button("Sort by value",()=>{sort=!sort;order.textContent=sort?"Original order":"Sort by value";draw();});
 card.append(group(el("strong","",data.title),order),plot,value);draw();container.append(card);return true;
}
root.OrivaneDesk={tools,open,begin,configure,end,onEvent,onText,muteProgress,drawChart,cancel:()=>active?.stop(),openForge:html=>open("forge",html)};
document.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&!panel.open&&!tray.hidden){tray.hidden=true;plus.setAttribute("aria-expanded","false");plus.focus();}
});
document.addEventListener("click",e=>{
 if(active&&e.target.closest?.(".history-open,#newChat,.orivane-branch,#regenerateLast")){
  e.stopImmediatePropagation();e.preventDefault();chatNote.textContent="Stop the current response before switching conversations.";
 }
},true);
sync();
})(globalThis);
