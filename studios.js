/* ORIVANE Studios: dashboard, image studio, long-term memory, code studio and local automation. */
(()=>{
 const $=id=>document.getElementById(id), el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
 const KEYS={memory:"orivane-long-memory-v1",tasks:"orivane-automation-tasks-v1",operations:"orivane-operations-v1",images:"orivane-image-history-v1",code:"orivane-code-drafts-v1"};
 const read=(key,fallback=[])=>{try{const v=JSON.parse(localStorage.getItem(key)||"null");return Array.isArray(v)?v:fallback}catch{return fallback}};
 const write=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
 const modules=[
  ["dashboard","◈","Dashboard","Your workspace at a glance"],
  ["image","▧","Image Studio","Generate original images from prompts",true],
  ["memory","✧","Long-term Memory","Save useful facts for future chats"],
  ["code","⌘","Code Studio","Write, inspect and improve code"],
  ["video","▣","ORIVANE Studio","Edit videos, effects, audio and keyframes"],
  ["voice","◉","KIO Voice","Natural speech, voice effects, recordings and sounds"],
  ["automation","⚡","Automation Studio","Organise repeatable tasks and checklists"],
  ["operations","◎","Operation Studio","Create missions, assign steps and track progress"]
 ];
 const nav=el("div","studio-nav-group");nav.append(el("div","side-label","","")); 
 const anchor=$("projectsOpen"); if(anchor){modules.forEach(([id,icon,name])=>{const b=el("button","side-link studio-nav",icon+" ");b.type="button";b.dataset.studio=id;b.append(el("span","",name));if(modules.find(x=>x[0]===id)?.[4])b.append(el("span","wip-badge","Experimental"));b.addEventListener("click",()=>open(id));anchor.insertAdjacentElement("afterend",b);});}
 const sidebar=$("sidebar");
 if(sidebar){
  const controls=el("div","sidebar-scroll-controls");
  const up=el("button","sidebar-scroll-arrow","↑"),down=el("button","sidebar-scroll-arrow","↓");
  up.type=down.type="button";up.setAttribute("aria-label","Scroll sidebar up");down.setAttribute("aria-label","Scroll sidebar down");
  up.addEventListener("click",()=>sidebar.scrollBy({top:-Math.max(220,sidebar.clientHeight*.65),behavior:"smooth"}));
  down.addEventListener("click",()=>sidebar.scrollBy({top:Math.max(220,sidebar.clientHeight*.65),behavior:"smooth"}));
  controls.append(up,down);sidebar.append(controls);
  const update=()=>{const overflow=sidebar.scrollHeight>sidebar.clientHeight+4;controls.hidden=!overflow;up.disabled=sidebar.scrollTop<=4;down.disabled=sidebar.scrollTop+sidebar.clientHeight>=sidebar.scrollHeight-4;};
  sidebar.addEventListener("scroll",update,{passive:true});window.addEventListener("resize",update);requestAnimationFrame(update);
 }
 const overlay=el("div","studio-overlay");overlay.id="orivaneStudios";overlay.hidden=true;
 const modal=el("section","studio-modal");modal.setAttribute("role","dialog");modal.setAttribute("aria-modal","true");modal.setAttribute("aria-labelledby","studioTitle");
 const header=el("header","studio-head"),heading=el("div",""),eyebrow=el("div","studio-eyebrow","ORIVANE WORKSPACE");const title=el("h2","","Dashboard"),subtitle=el("p","","Your tools, projects and saved information.");heading.append(eyebrow,title,subtitle);
 const close=el("button","studio-close","×");close.type="button";close.setAttribute("aria-label","Close workspace");close.addEventListener("click",shut);header.append(heading,close);
 const body=el("div","studio-body");modal.append(header,body);overlay.append(modal);document.body.append(overlay);
 let activeStudio=null;
 function parkDashboard(){const parking=$("dashboardParking");if(!parking)return;for(const id of ["earlyAccessBanner","orivaneDashboard"]){const n=$(id);if(n)parking.append(n);}}
 window.orivaneDashboardMount=()=>{if(activeStudio==="dashboard"){const mount=$("orivaneDashboardMount");if(mount)for(const id of ["earlyAccessBanner","orivaneDashboard"]){const n=$(id);if(n){n.hidden=false;mount.append(n);}}}};
 window.orivaneOpenDashboard=()=>showStudio("dashboard");
 function open(id){showStudio(id);} function showStudio(id){parkDashboard();activeStudio=id;body.classList.remove("studio-dashboard-body");modal.querySelector(".studio-scroll-controls")?.remove();const item=modules.find(x=>x[0]===id)||modules[0];title.textContent=item[2];subtitle.textContent=item[3];body.replaceChildren();overlay.hidden=false;document.body.classList.add("studio-open");document.querySelectorAll(".studio-nav").forEach(b=>b.classList.toggle("active",b.dataset.studio===id));render(id);close.focus();}
 function shut(){parkDashboard();activeStudio=null;overlay.hidden=true;document.body.classList.remove("studio-open");document.querySelectorAll(".studio-nav").forEach(b=>b.classList.remove("active"));}
 overlay.addEventListener("click",e=>{if(e.target===overlay)shut()});document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!overlay.hidden)shut()});
 function section(kicker,heading,desc){const box=el("div","studio-section");box.append(el("div","studio-kicker",kicker),el("h3","",heading),el("p","",desc));return box;}
 function action(label,fn,cls="studio-button"){const b=el("button",cls,label);b.type="button";b.addEventListener("click",fn);return b;}
 function openChat(prompt){shut();const input=$("promptInput");if(input){input.value=prompt;input.focus();input.dispatchEvent(new Event("input"));}else if(typeof window.sendMessage==="function")window.sendMessage(prompt);}
 function render(id){
  if(id==="dashboard")return dashboard();
  if(id==="image")return imageStudio();
  if(id==="memory")return memoryStudio();
  if(id==="code")return codeStudio();
  if(id==="video")return videoStudio();
  if(id==="voice")return voiceStudio();
  if(id==="automation")return automationStudio();
  if(id==="operations")return operationStudio();
 }
 function dashboard(){
  const mount=el("div","dashboard-widgets-mount");mount.id="orivaneDashboardMount";body.append(mount);window.orivaneDashboardMount();
  const tasks=read(KEYS.tasks),mem=read(KEYS.memory),drafts=read(KEYS.code),imgs=read(KEYS.images);
  const hero=section("WELCOME BACK","Everything in one place","Jump into a studio or continue organising your work.");hero.classList.add("studio-hero");body.append(hero);
  const stats=el("div","studio-stats");[[tasks.filter(x=>!x.done).length,"Open tasks"],[mem.length,"Saved memories"],[drafts.length,"Code drafts"],[imgs.length,"Generated images"]].forEach(([v,l])=>{const c=el("div","studio-stat");c.append(el("b","",String(v)),el("small","",l));stats.append(c)});body.append(stats);
  const grid=el("div","studio-card-grid");modules.slice(1).forEach(([key,icon,name,desc])=>{const c=el("button","studio-launch");c.type="button";c.append(el("span","studio-launch-icon",icon),el("b","",name),el("small","",desc),el("i","","Open ↗"));c.addEventListener("click",()=>open(key));grid.append(c)});body.append(grid);
  const note=el("p","studio-note","Your saved memories, tasks and drafts are stored locally in this browser. They are not synced between devices.");body.append(note);
  body.classList.add("studio-dashboard-body");
  const scrollControls=el("div","studio-scroll-controls");
  const up=action("↑",()=>body.scrollBy({top:-Math.max(300,body.clientHeight*.72),behavior:"smooth"}),"studio-scroll-arrow");
  const down=action("↓",()=>body.scrollBy({top:Math.max(300,body.clientHeight*.72),behavior:"smooth"}),"studio-scroll-arrow");
  up.setAttribute("aria-label","Scroll dashboard up");down.setAttribute("aria-label","Scroll dashboard down");
  scrollControls.append(up,down);modal.append(scrollControls);
  const updateScrollArrows=()=>{up.disabled=body.scrollTop<=4;down.disabled=body.scrollTop+body.clientHeight>=body.scrollHeight-4;};
  body.addEventListener("scroll",updateScrollArrows,{passive:true});
  requestAnimationFrame(updateScrollArrows);

 }
 function voiceStudio(){
  body.append(section("AUDIO WORKSPACE","KIO Voice 2.0","Generate neural speech locally, record and transform audio, or create original sound effects. No ORIVANE cloud inference quota is used."));
  const row=el("div","studio-form-row"),link=el("a","studio-button studio-primary","Open KIO Voice ↗");link.href="./voice/";link.target="_blank";link.rel="noopener";row.append(link);
  const docs=el("a","studio-button","Developer SDK ↗");docs.href="./voice/api.html";docs.target="_blank";docs.rel="noopener";row.append(docs);body.append(row);
  body.append(el("p","studio-note","First neural speech use downloads model files. Choose a voice in KIO and enable it for ORIVANE live chat. Export WAV for other apps or send it to Studio with your approval."));
 }
 function videoStudio(){
  const url="https://orivane-studio.vividthyme65.chatgpt.site/";
  body.append(section("VIDEO WORKSPACE","ORIVANE Studio","Open your existing video editor for timelines, effects, audio and exports. Editing projects remain in Studio's own storage. The hosted editor may require ChatGPT sign-in; ORIVANE owner access is not required for this launcher."));
  const row=el("div","studio-form-row"),link=el("a","studio-button studio-primary","Open video editor ↗");
  link.href=url;link.target="_blank";link.rel="noopener noreferrer";row.append(link);
  const inline=action("Open inside ORIVANE",()=>{
   const frame=el("iframe","");frame.title="ORIVANE Studio video editor";frame.src=url;frame.setAttribute("allowfullscreen","");frame.referrerPolicy="no-referrer";frame.style.cssText="width:100%;height:70vh;min-height:320px;border:0;border-radius:12px;background:#11111a";body.append(frame);inline.disabled=true;
  });row.append(inline);body.append(row);
  body.append(el("p","studio-note","If the embedded editor is blocked or cannot access saved projects, use Open video editor. Studio can use the ORIVANE chat provider with your approval. Opening Studio does not transfer your private media or AI credentials."));
 }
 function imageStudio(){
  const intro=section("CREATIVE WORKSPACE","Turn a prompt into an image","Describe a safe, non-explicit scene. Images are generated using ORIVANE's connected image model.");body.append(intro);
  const form=el("form","studio-form"),label=el("label","","Image description");const prompt=el("textarea","");prompt.rows=4;prompt.maxLength=500;prompt.placeholder="A tiny orange robot exploring a glowing futuristic library…";prompt.required=true;label.append(prompt);
  const row=el("div","studio-form-row"),generate=el("button","studio-button studio-primary","✦ Generate image");generate.type="submit";const status=el("span","studio-status","Ready");status.setAttribute("role","status");row.append(generate,status);form.append(label,row);body.append(form);
  const result=el("div","studio-image-result");body.append(result);
  const history=read(KEYS.images);history.slice(0,4).forEach(item=>{if(item.url){const card=el("div","studio-history-card"),img=el("img","studio-history-image");img.src=item.url;img.alt=item.prompt||"Generated image";card.append(img,el("small",""," "+(item.prompt||"Saved image")));card.append(action("↓ Download",()=>{const a=document.createElement("a");a.href=item.url;a.download="orivane-image.jpg";a.click()}));result.append(card)}});
  form.addEventListener("submit",async e=>{e.preventDefault();const value=prompt.value.trim();if(!value)return;generate.disabled=true;status.textContent="Generating…";
   try{const res=await fetch("https://nexus-ai-api.jessicaridelle.workers.dev/?action=create-image",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:value})});const data=await res.json();if(!res.ok)throw new Error(data.error||"Image generation failed.");if(!data.image_data_url)throw new Error("The model returned no image.");const img=el("img","studio-generated-image");img.src=data.image_data_url;img.alt=value;const tools=el("div","studio-image-actions");const download=action("↓ Download",()=>{const a=document.createElement("a");a.href=data.image_data_url;a.download="orivane-image.jpg";a.click()});tools.append(download);result.prepend(tools,img);status.textContent="Image ready.";
   try{
    const storedImage=new Image();storedImage.src=data.image_data_url;
    await new Promise((resolve,reject)=>{storedImage.onload=resolve;storedImage.onerror=()=>reject(new Error("Image could not be prepared for local history."));});
    const scale=Math.min(1,640/Math.max(storedImage.naturalWidth,storedImage.naturalHeight));
    const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(storedImage.naturalWidth*scale));canvas.height=Math.max(1,Math.round(storedImage.naturalHeight*scale));
    const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Canvas unavailable.");ctx.drawImage(storedImage,0,0,canvas.width,canvas.height);
    const compact=canvas.toDataURL("image/jpeg",0.68);
    write(KEYS.images,[{prompt:value,url:compact,created:Date.now()},...read(KEYS.images)].slice(0,3));
   }catch(storageError){status.textContent="Image ready, but local history couldn't save it. You can still download it.";}
}catch(err){status.textContent=err.message||"Couldn't generate the image.";}finally{generate.disabled=false;}
  });
 }
 function memoryStudio(){
  body.append(section("PERSONAL KNOWLEDGE","Long-term Memory","Save facts you want ORIVANE to use in future chats. You can review or delete them at any time."));
  const form=el("form","studio-form"),label=el("label","","Memory to save"),input=el("input","");input.type="text";input.maxLength=300;input.placeholder="Example: My project is called ORIVANE.";input.required=true;label.append(input);const saveBtn=el("button","studio-button studio-primary","＋ Save memory");saveBtn.type="submit";form.append(label,saveBtn);body.append(form);
  const list=el("div","studio-list");body.append(list);
  function render(){list.replaceChildren();const items=read(KEYS.memory);if(!items.length)list.append(el("p","studio-empty","No saved memories yet."));items.forEach((item,i)=>{const row=el("div","studio-list-item");row.append(el("p","",item.text));const del=action("Delete",()=>{const next=read(KEYS.memory);next.splice(i,1);write(KEYS.memory,next);render()},"studio-danger");row.append(del);list.append(row)})}
  form.addEventListener("submit",e=>{e.preventDefault();const value=input.value.trim();if(!value)return;const items=read(KEYS.memory);items.unshift({text:value,created:Date.now()});write(KEYS.memory,items.slice(0,100));input.value="";render()});render();
  body.append(el("p","studio-note","Memory is stored in this browser only. Avoid saving passwords, private credentials or sensitive information."));
 }
 function codeStudio(){
  body.append(section("DEVELOPMENT WORKSPACE","Code Studio","Draft code, save versions locally, or ask ORIVANE to review and explain it."));
  const form=el("form","studio-form"),name=el("input","");name.type="text";name.maxLength=60;name.placeholder="Draft name (e.g. My first website)";const code=el("textarea","studio-code");code.rows=13;code.spellcheck=false;code.placeholder="// Write or paste your code here…";const row=el("div","studio-form-row");const saveBtn=el("button","studio-button studio-primary","Save draft");saveBtn.type="button";const review=el("button","studio-button","Ask ORIVANE to review");review.type="button";const download=el("button","studio-button","↓ Download");download.type="button";row.append(saveBtn,review,download);form.append(name,code,row);body.append(form);
  const status=el("p","studio-status","Drafts stay on this device.");body.append(status);
  saveBtn.addEventListener("click",()=>{if(!code.value.trim()){status.textContent="Write some code first.";return;}const items=read(KEYS.code);items.unshift({name:name.value.trim()||"Untitled draft",code:code.value,updated:Date.now()});write(KEYS.code,items.slice(0,30));status.textContent="Draft saved on this device.";renderDrafts()});
  review.addEventListener("click",()=>{if(!code.value.trim()){status.textContent="Add code first.";return;}openChat("Please review this code. Explain what it does, identify bugs, and suggest improvements.\n\n"+code.value.slice(0,12000))});
  download.addEventListener("click",()=>{if(!code.value.trim())return;const blob=new Blob([code.value],{type:"text/plain"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=(name.value.trim()||"orivane-code").replace(/[^a-z0-9-_]/gi,"-")+".txt";a.click();URL.revokeObjectURL(url)});
  const drafts=el("div","studio-list");body.append(el("h3","","Saved drafts"),drafts);
  function renderDrafts(){drafts.replaceChildren();read(KEYS.code).forEach((item,i)=>{const row=el("div","studio-list-item"),info=el("div","");info.append(el("b","",item.name),el("small","","Saved "+new Date(item.updated).toLocaleString()));row.append(info,action("Open",()=>{name.value=item.name;code.value=item.code;status.textContent="Draft loaded."}),action("Delete",()=>{const next=read(KEYS.code);next.splice(i,1);write(KEYS.code,next);renderDrafts()},"studio-danger"));drafts.append(row)})}renderDrafts();
 }

 function operationStudio(){
  body.append(section("MISSION CONTROL","Operation Studio","Turn a goal into a structured operation. Create steps, track progress and keep a clear record of what is done. This version organises work locally; it does not control your device or external apps."));
  const form=el("form","studio-form"),nameLabel=el("label","","Operation name"),name=el("input","");name.type="text";name.maxLength=90;name.placeholder="e.g. Launch my website";name.required=true;nameLabel.append(name);
  const goalLabel=el("label","","Main objective"),goal=el("textarea","");goal.rows=3;goal.maxLength=1200;goal.placeholder="What should this operation achieve?";goal.required=true;goalLabel.append(goal);
  const priorityLabel=el("label","","Priority"),priority=el("select","");priority.innerHTML='<option value="normal">Normal</option><option value="high">High</option><option value="low">Low</option>';priorityLabel.append(priority);
  const create=el("button","studio-button studio-primary","＋ Create operation");create.type="submit";form.append(nameLabel,goalLabel,priorityLabel,create);body.append(form);
  const activeHead=el("h3","","Your operations"),list=el("div","studio-list");body.append(activeHead,list);
  let selected=null;
  function save(items){write(KEYS.operations,items.slice(0,50));}
  function render(){
   list.replaceChildren();const items=read(KEYS.operations);
   if(!items.length){list.append(el("p","studio-empty","No operations yet. Create your first mission above."));return;}
   items.forEach((op,index)=>{
    const card=el("article","studio-operation-card"),top=el("div","studio-operation-top"),info=el("div","");info.append(el("b","",op.name),el("small","",op.priority.toUpperCase()+" PRIORITY · "+new Date(op.updatedAt||op.createdAt).toLocaleDateString()));
    const done=(op.steps||[]).filter(x=>x.done).length,total=(op.steps||[]).length;top.append(info,el("span","studio-operation-count",done+"/"+total));card.append(top,el("p","studio-operation-goal",op.goal));
    const bar=el("div","studio-operation-progress"),fill=el("span","");fill.style.width=(total?Math.round(done/total*100):0)+"%";bar.append(fill);card.append(bar);
    const actions=el("div","studio-form-row");actions.append(action("Open",()=>edit(op.id)),action("Delete",()=>{if(!confirm("Delete this operation?"))return;const next=read(KEYS.operations);next.splice(index,1);save(next);render()},"studio-danger"));card.append(actions);list.append(card);
   });
  }
  function edit(id){
   const op=read(KEYS.operations).find(x=>x.id===id);if(!op)return;selected=id;body.replaceChildren();
   const intro=section("OPERATION BRIEF",op.name,op.goal);body.append(intro);
   const meta=el("div","studio-operation-meta");meta.append(el("span","",op.priority.toUpperCase()+" PRIORITY"),el("span","",new Date(op.createdAt).toLocaleString()));body.append(meta);
   const addForm=el("form","studio-form"),step=el("input","");step.type="text";step.maxLength=220;step.placeholder="Add an operation step…";step.required=true;const add=el("button","studio-button studio-primary","＋ Add step");add.type="submit";addForm.append(step,add);body.append(addForm);
   const steps=el("div","studio-task-list");body.append(steps);
   function draw(){
    steps.replaceChildren();const latest=read(KEYS.operations).find(x=>x.id===id);if(!latest)return;
    if(!latest.steps.length)steps.append(el("p","studio-empty","No steps yet. Add the first step above."));
    latest.steps.forEach((item,i)=>{const row=el("div","studio-task"),check=el("input","");check.type="checkbox";check.checked=!!item.done;check.addEventListener("change",()=>{const all=read(KEYS.operations),target=all.find(x=>x.id===id);target.steps[i].done=check.checked;target.updatedAt=Date.now();save(all);draw()});row.append(check,el("span",item.done?"is-done":"",item.text),action("×",()=>{const all=read(KEYS.operations),target=all.find(x=>x.id===id);target.steps.splice(i,1);target.updatedAt=Date.now();save(all);draw()},"studio-danger"));steps.append(row)});
    const done=latest.steps.filter(x=>x.done).length;progress.textContent=done+" of "+latest.steps.length+" steps completed."; 
   }
   const progress=el("p","studio-status","");body.append(progress);
   addForm.addEventListener("submit",e=>{e.preventDefault();const value=step.value.trim();if(!value)return;const all=read(KEYS.operations),target=all.find(x=>x.id===id);target.steps.push({text:value,done:false});target.updatedAt=Date.now();save(all);step.value="";draw()});
   body.append(action("← All operations",()=>{selected=null;body.replaceChildren();title.textContent="Operation Studio";subtitle.textContent="Create missions, assign steps and track progress";renderOperationsHome()}));
   draw();
  }
  function renderOperationsHome(){body.append(section("MISSION CONTROL","Your operations","Create and manage structured missions."));body.append(form,list);render();}
  form.addEventListener("submit",e=>{e.preventDefault();const n=name.value.trim(),g=goal.value.trim();if(!n||!g)return;const items=read(KEYS.operations);items.unshift({id:"op-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),name:n,goal:g,priority:priority.value,steps:[],createdAt:Date.now(),updatedAt:Date.now()});save(items);name.value="";goal.value="";priority.value="normal";render()});
  render();
 }

 function automationStudio(){
  body.append(section("PERSONAL AUTOMATION","Automation Studio","Build a simple task checklist and track repeatable workflows. These tasks do not control external apps automatically."));
  const form=el("form","studio-form"),input=el("input","");input.type="text";input.maxLength=160;input.placeholder="Add a task or workflow step…";input.required=true;const add=el("button","studio-button studio-primary","＋ Add task");add.type="submit";form.append(input,add);body.append(form);const list=el("div","studio-task-list");body.append(list);
  function render(){list.replaceChildren();const tasks=read(KEYS.tasks);if(!tasks.length)list.append(el("p","studio-empty","No tasks yet. Add your first step above."));tasks.forEach((task,i)=>{const row=el("div","studio-task");const check=el("input","");check.type="checkbox";check.checked=!!task.done;check.addEventListener("change",()=>{const next=read(KEYS.tasks);next[i].done=check.checked;write(KEYS.tasks,next);render()});const text=el("span",task.done?"is-done":"",task.text);const del=action("×",()=>{const next=read(KEYS.tasks);next.splice(i,1);write(KEYS.tasks,next);render()},"studio-danger");row.append(check,text,del);list.append(row)})}
  form.addEventListener("submit",e=>{e.preventDefault();const value=input.value.trim();if(!value)return;const tasks=read(KEYS.tasks);tasks.unshift({text:value,done:false,created:Date.now()});write(KEYS.tasks,tasks.slice(0,100));input.value="";render()});render();
 }
 window.orivaneOpenStudio=open;
})();
