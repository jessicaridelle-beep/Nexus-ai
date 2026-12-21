/* Advanced tools share the app's existing conversation and attachment controls. */
(function(root){
"use strict";
const {tools:u}=root.OrivaneDesk;
const {el,button,field,group,inputBox,select,read,write,intro,download,draft,notice}=u;
const muted=t=>el("p","od-muted",t);
const primary=(text,action,icon)=>button(text,action,icon,"od-btn od-primary");
function collection(key){const items=read(key,[]);return Array.isArray(items)?items:[];}
function save(key,item,limit){
 const list=collection(key).filter(x=>x.name!==item.name);
 if(list.length>=limit){notice("This device has "+limit+" saved items. Remove one before adding another.");return false;}
 return write(key,[item,...list]);
}
function archive(key,onPick){
 const row=group(),names=collection(key).map(item=>item.name);
 if(!names.length)return row;
 const choose=select(names,names[0]);choose.setAttribute("aria-label","Saved items");
 row.append(choose,button("Load",()=>onPick(collection(key).find(x=>x.name===choose.value))),button("Delete",()=>{
  if(!confirm("Delete “"+choose.value+"” from this device?"))return;
  if(write(key,collection(key).filter(x=>x.name!==choose.value)))row.replaceWith(archive(key,onPick));
 }));
 return row;
}
const sample='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Progress tracker</title>\n<style>body{background:#121216;color:#faf8f2;font:16px system-ui;margin:9%}big{font-size:52px;color:#ffb144}button{background:#ffb144;border:0;border-radius:22px;padding:12px 20px;font:inherit;margin:8px 8px 0 0}progress{width:100%;accent-color:#ffb144}</style>\n<h2>Daily goal</h2><big id="count">0 / 5</big><p><progress value="0" max="5"></progress></p>\n<button type="button" id="increment">Complete one</button><button type="button" id="decrement">Undo</button>\n<script>function add(n){const p=document.querySelector("progress");p.value=Math.max(0,Math.min(p.max,p.value+n));document.querySelector("#count").textContent=p.value+" / "+p.max;}document.getElementById("increment").addEventListener("click",()=>add(1));document.getElementById("decrement").addEventListener("click",()=>add(-1));<\/script></html>';
u.register("forge","Forge",(v,ui,html)=>{
 const name=inputBox(html?"New tool":"Daily goal",54),code=inputBox(html||sample,150000,true);
 code.className="od-code";code.spellcheck=false;code.setAttribute("aria-label","HTML source");
 const prompt=inputBox("",650);prompt.placeholder="Describe a new tool, e.g. a homework planner";prompt.setAttribute("aria-label","Tool description");
 const describe=()=>{if(!prompt.value.trim())return notice("Describe the tool you want to build.");
  draft("Build a working standalone HTML tool in one complete fenced file:index.html block with embedded CSS and JavaScript. No remote dependencies. "+prompt.value.trim());};
 const stage=el("div","od-runner"),empty=el("div","od-empty","Select Preview to run this HTML.");
 let frame,url;
 const blank=()=>{
  stage.replaceChildren(empty);
  if(url)URL.revokeObjectURL(url);
  frame=null;url=null;
 };
 blank();
 const preview=()=>{
  try{
   const html=orivaneProjectDocument(new Map([["index.html",code.value]]));
   blank();
   frame=el("iframe","od-preview");frame.title="Isolated tool preview";
   frame.setAttribute("sandbox","allow-scripts");frame.referrerPolicy="no-referrer";
   url=URL.createObjectURL(new Blob([html],{type:"text/html"}));
   frame.src=url;stage.replaceChildren(frame);notice("");
  }catch(e){notice(e.message);}
 };
 const files=el("div");let dirty=!!html;
 const refresh=()=>files.replaceChildren(archive("forge",item=>{
  if(!item||dirty&&!confirm("Replace the current draft with the saved tool?"))return;
  name.value=item.name;code.value=item.source;dirty=false;blank();notice("");
 }));
 refresh();code.oninput=name.oninput=()=>{dirty=true;};
 const store=()=>{
  const title=name.value.trim();if(!title||!code.value.trim())return notice("Add a name and HTML before saving.");
  if(collection("forge").some(x=>x.name===title)&&!confirm("Replace the saved version of “"+title+"”?"))return;
  if(save("forge",{name:title,source:code.value},16)){dirty=false;refresh();notice("Saved on this device.");}
 };
 const split=el("div","od-split");split.append(code,stage);
 const exportFile=()=>download((name.value.trim().replace(/[^a-z0-9_-]+/gi,"-")||"tool")+".html",code.value,"text/html");
 v.append(group(prompt,button("Draft AI request",describe,"spark"),button("Projects",()=>u.open("builder"),"folder")),files,
  group(field("Tool name",name),button("Save",store),button("Download HTML",exportFile),primary("Preview",preview,"forward"),button("Stop",blank)),
  split,muted("The preview runs scripts in a sandbox. Review the source before opening a downloaded file. Save drafts before leaving."));
 if(!html)preview();
 return blank;
});
u.register("genesis","Genesis",(v)=>{
 const name=inputBox("",44),goal=inputBox("",340,true),notes=inputBox("",250,true),test=inputBox("",75),mode=select([["chat","General"],["study","Study"],["developer","Developer"]],"chat");
 name.placeholder="Physics tutor";goal.placeholder="Explain physics with short examples. Ask me a question at the end.";
 test.placeholder="An optional phrase the reply should contain";
 const get=()=>({name:name.value.trim(),goal:goal.value.trim(),mode:mode.value,notes:notes.value.trim(),test:test.value.trim()});
 const files=el("div");
 const refresh=()=>files.replaceChildren(archive("agents",item=>{
  if(!item)return;
  name.value=item.name;goal.value=item.goal;notes.value=item.notes;mode.value=item.mode;test.value=item.test;
 }));
 refresh();
 function use(saveOnly){
  const a=get();
  if(!a.name||!a.goal)return notice("Give the specialist a name and an objective.");
  if(saveOnly){if(save("agents",a,24)){refresh();notice("Saved locally.");}return;}
  if(u.busy)return notice("Wait for the current response to finish.");
  u.setAgent(a);u.close();document.getElementById("promptInput").focus();
 }
 v.append(group(button("Project generator",()=>u.open("builder"),"folder")),intro("Create a specialist","Use a saved role with the selected model for a single reply. Its objective and notes are sent with your message. The role has no extra permissions."),
  files,group(field("Name",name),field("Response mode",mode)),field("Objective",goal),field("Reference notes",notes),
  field("Check the answer for this text",test),muted("Expand the response time to see the text check. This check cannot establish factual accuracy."),
  group(button("Save role",()=>use(true)),primary("Use for next reply",()=>use(false),"agent")));
});
u.register("vault","Knowledge Vault",v=>{
 const name=inputBox("",70),body=inputBox("",10000,true),find=inputBox("",80);
 const file=el("input");file.type="file";file.accept=".txt,.md,.csv,.json,.log";name.placeholder="Reference name";body.placeholder="Paste notes or import a small text file.";
 find.type="search";find.placeholder="Search titles and notes";find.setAttribute("aria-label",find.placeholder);
 file.onchange=async()=>{
  const f=file.files[0];if(!f)return;
  if(f.size>40000||!/\.(txt|md|csv|json|log)$/i.test(f.name))return notice("Choose a text file up to 40 KB.");
  try{const source=await f.text();if(source.length>10000||source.includes("\u0000"))return notice("Choose plain text up to 10,000 characters.");
   name.value=f.name.slice(0,70);body.value=source;
  }catch{notice("The selected file could not be read.");}
 };
 const list=el("div","od-grid");
 function render(){
  list.replaceChildren();
  for(const item of collection("vault")){
   if(!(item.name+" "+item.text).toLowerCase().includes(find.value.toLowerCase()))continue;
   const box=el("section","od-card");
   const attach=()=>{
    if(u.busy)return notice("Wait for the current response to finish.");
    if(attachedContext)return notice("Remove the current text attachment first.");
    attachedContext="\n--- "+item.name.replace(/[\n\r]/g," ")+" ---\n"+item.text;
    orivaneAttachmentNames=[item.name];orivaneAttachmentLabel();u.close();document.getElementById("promptInput").focus();
   };
   box.append(el("strong","",item.name),muted(item.text.slice(0,90)),group(button("Attach",attach),button("Edit",()=>{name.value=item.name;body.value=item.text;}),button("Delete",()=>{
    if(confirm("Delete this local note?")&&write("vault",collection("vault").filter(x=>x.name!==item.name)))render();
   })));
   list.append(box);
  }
  if(!list.children.length)list.append(muted("No matching notes."));
 }
 find.oninput=render;render();
 v.append(intro("Private reference notes","Notes stay in this browser until you attach one and send a message. The selected model receives the attached text."),
  group(field("Title",name),field("Import text",file)),field("Note",body),group(primary("Save note",()=>{
   const title=name.value.trim();if(!title||!body.value.trim())return notice("Add both a title and a note.");
   if(collection("vault").some(x=>x.name===title)&&!confirm("Update the saved note?"))return;
   if(save("vault",{name:title,text:body.value},60)){name.value=body.value=find.value=file.value="";render();notice("Note saved.");}
  },"check"),button("Long-term Memory",()=>{u.close();root.orivaneOpenStudio?.("memory");})),find,list);
});
u.register("timeline","Conversation timeline",v=>{
 v.append(intro("Continue from a previous answer","A branch starts a separate chat. Saved history stays on this device."));
 root.OrivaneForge?.timeline(v);
 const rows=[...document.querySelectorAll("#chatContent .assistant-message")];
 if(!rows.length)v.append(muted("Open a conversation with at least one reply to create a branch."));
 for(const [i,row] of rows.entries()){
  const action=row.querySelector(".orivane-branch"),text=row.querySelector(".assistant-message-content")?.textContent;
  if(!action||!text)continue;
  const card=el("div","od-card");
  card.append(el("strong","","Reply "+(i+1)),muted(text.slice(0,200)),group(button("Jump here",()=>{u.close();row.scrollIntoView({block:"center"});}),button("Branch here",()=>{
   if(u.busy)return notice("Stop the current response before branching.");u.close();action.click();
  },"timeline")));v.append(card);
 }
});
u.register("handoff","Team handoff",v=>{
 const title=inputBox("Project notes",80),task=inputBox("",6000,true),review=inputBox("",2000,true);
 task.placeholder="What should a teammate work on?";review.placeholder="Add feedback or next steps";
 const file=el("input");file.type="file";file.accept=".json";
 file.onchange=async()=>{try{
  const f=file.files[0];if(!f)return;if(f.size>48000)throw Error();
  const data=JSON.parse(await f.text());
  if(data.type!=="orivane-review-v1"||![data.title,data.task,data.review].every(x=>typeof x==="string"))throw Error();
  title.value=data.title.slice(0,80);task.value=data.task.slice(0,6000);review.value=data.review.slice(0,2000);
 }catch{notice("Choose an ORIVANE review file up to 48 KB.");}};
 v.append(intro("Share a review file","Export just these fields. Your chat history and settings stay private. A teammate can open the file here and return their feedback. There is no automatic upload or live sync."),
  field("Open review file",file),field("Title",title),field("Brief",task),field("Feedback",review),
  group(button("Copy last reply into brief",()=>{const last=conversation.findLast(m=>m.role==="assistant");if(last)task.value=last.content.slice(0,6000);else notice("There is no reply in this chat.");}),
   primary("Export review",()=>download("ORIVANE-review.json",{type:"orivane-review-v1",title:title.value,task:task.value,review:review.value}),"file")));
});
})(globalThis);
