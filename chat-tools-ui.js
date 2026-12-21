/* Chat tools. Run analyses when the panel opens, never on the streaming path. */
(function(root){
"use strict";
const u=root.OrivaneDesk.tools,T=root.OrivaneChatTools,H=root.OrivaneThreads;
const {el,field,group,inputBox,select,check,intro,notice,download}=u;
const $=id=>document.getElementById(id),input=$("promptInput"),chat=$("chatContent");
const small=text=>el("p","od-muted",text),label=text=>el("span","ct-label",text);
const btn=(text,action,style="")=>u.button(text,action,"","od-btn "+style);
const primary=(text,action)=>btn(text,action,"od-primary");
const mini=(text,action)=>btn(text,action,"ct-mini");
const named=(node,name)=>{node.setAttribute("aria-label",name);return node;};
const pressed=(button,on)=>{button.setAttribute("aria-pressed",String(on));return button;};
const box=(...children)=>{const div=el("div","ct-box");div.append(...children);return div;};
const stack=(...children)=>{const div=el("div","ct-stack");div.append(...children);return div;};
const searchBar=placeholder=>{const s=named(inputBox("",150),placeholder);s.type="search";s.placeholder=placeholder;return s;};
const empty=(title,text)=>{const n=box(el("strong","",title),small(text));n.classList.add("ct-empty");return n;};
const LOOSE_LIMIT=5500;
const exitFocus=btn("Exit focus",()=>focusMode(false),"ct-exit");
exitFocus.hidden=true;
const topTools=document.querySelector(".od-chat-tools");
topTools.before(exitFocus);
function focusMode(value){
 chat.classList.toggle("ct-focus",value);exitFocus.hidden=!value;
 topTools.hidden=value;
 if(value){u.close();exitFocus.focus();}else topTools.focus();
}
$("newChat").addEventListener("click",()=>{if(!exitFocus.hidden)focusMode(false);});
const drafts=[];
function setPrompt(value){
 input.value=value;input.dispatchEvent(new Event("input",{bubbles:true}));
}
function draft(text){
 if(!text.trim())return;
 const full=input.value?input.value+"\n\n"+text:text;
 if(full.length>LOOSE_LIMIT){notice("This would exceed 5,500 characters. Select less text or park the current draft first.");return;}
 if(u.busy){notice("Wait for the current response or stop it first.");return;}
 u.close();setPrompt(full);input.focus();input.setSelectionRange(full.length,full.length);
}
function copyButton(name,value){
 return mini(name,async()=>{
  const text=typeof value==="function"?value():value;
  if(!text)return;
  try{await navigator.clipboard.writeText(text);notice("Copied.");}
  catch{
   const temp=el("textarea");temp.value=text;$("odPanel").append(temp);temp.select();
   let done=false;try{done=document.execCommand("copy");}catch{}temp.remove();
   notice(done?"Copied.":"Clipboard unavailable. Select the text to copy it.");
  }
 });
}
function park(text){
 if(!text.trim())return "Write a draft or select some text first.";
 if(text.length>LOOSE_LIMIT)return "Keep each clip under 5,500 characters.";
 if(drafts.length>=12)return "This tab holds 12 drafts. Remove one first.";
 drafts.unshift(text);return "";
}
// The selection menu belongs to the composer so it stays reachable on touch screens.
const clips=el("div","ct-selection");
let excerpt="",pending=0;
clips.hidden=true;
const clipStatus=el("span","ct-label");clipStatus.setAttribute("role","status");
function clearClip(){document.getSelection()?.removeAllRanges();clips.hidden=true;excerpt="";}
function useClip(kind){
 if(!excerpt)return;
 const text=excerpt;
 if(kind==="park"){
  const message=park(text);
  if(message){clipStatus.textContent=message;return;}
  clearClip();u.open("chatTools",{page:"Drafts"});return;
 }
 const asks={quote:"",explain:"Explain this passage in simpler words. Keep the original meaning.\n\n",translate:"Translate this passage into "+({en:"English",fr:"French",nl:"Dutch",de:"German",es:"Spanish"}[document.documentElement.lang]||"English")+".\n\n"};
 const next=[input.value,asks[kind]+T.quote(text)].filter(Boolean).join("\n\n");
 if(next.length>LOOSE_LIMIT){clipStatus.textContent="Select less text to fit the draft.";return;}
 clearClip();setPrompt(next);input.focus();input.setSelectionRange(next.length,next.length);
}
clips.append(clipStatus,mini("Quote selection",()=>useClip("quote")),mini("Explain",()=>useClip("explain")),
 mini("Translate",()=>useClip("translate")),mini("Keep clip",()=>useClip("park")),u.iconButton("Close selection tools",clearClip,"close"));
clips.addEventListener("mousedown",e=>e.preventDefault());
$("chatForm").before(clips);
document.addEventListener("selectionchange",()=>{
 if(pending)return;
 pending=requestAnimationFrame(()=>{
  pending=0;
  if(clips.contains(document.activeElement)&&excerpt)return;
  const sel=document.getSelection(),anchor=sel?.anchorNode;
  // Selecting a whole block anchors the range on the element itself.
  const start=anchor?.nodeType===Node.ELEMENT_NODE?anchor:anchor?.parentElement;
  const host=start?.closest(".assistant-message-content,.user-message");
  const valid=!sel?.isCollapsed&&host&&chat.contains(host)&&host.contains(sel.focusNode)&&!host.closest(".oc-stream")&&!$("odPanel").open;
  excerpt=valid?sel.toString().trim():"";
  clips.hidden=!excerpt;clipStatus.textContent=excerpt?excerpt.length.toLocaleString()+" selected":"";
 });
});
$("newChat").addEventListener("click",()=>{clips.hidden=true;excerpt="";});

u.register("chatTools","Chat tools",(view,tools,opts={})=>{
 let current=T.turns(conversation),history=null;
 const saved=()=>history??=(H.history().filter(c=>c.id!==H.current&&c.messages.length));
 const chats=(name,selected="")=>named(select([["","Current chat"],...saved().map((c,i)=>[String(i+1),(i+1)+" · "+T.short(c.title||"Saved chat",55)])],selected),name);
 const from=id=>id?T.turns(saved()[Number(id)-1]?.messages||[]):current;
 const key=(source,t)=>source+":"+t.i;
 const items=new Map(),initial=current.find(t=>t.i+1===opts.index);
 if(initial)items.set(key("",initial),{t:initial,source:""});
 const tabs=el("div","ct-tabs"),main=stack();
 named(tabs,"Chat tools sections");tabs.setAttribute("role","group");
 const selected=()=>Array.from(items.values(),item=>item.t);
 const scope=()=>items.size?selected():current;
 const summary=()=>items.size?items.size+" selected turn"+(items.size===1?"":"s"):"All "+current.length+" turns in this chat";
 const state={filter:"all",query:"",source:"",kind:"links",text:"",side:"both",hidden:true,masks:"",compareSource:"",a:"",b:""};
 let assets=null,study=null,page="";
 const catalog=()=>assets??=T.collect(current);
 const tabButtons=new Map();
 function switchTo(name){
  page=name;notice("");main.replaceChildren();tabs.querySelectorAll("button").forEach(n=>pressed(n,n.dataset.section===name));
  view.scrollTop=0;updateCount();
  if(!current.length&&!["Drafts","Remix"].includes(name))return noChat();
  views[name]();
 }
 function updateCount(){
  tabButtons.get("Remix").querySelector("span").textContent=items.size?"Remix · "+items.size:"Remix";
 }
 function noChat(){
  main.append(empty("Start with a conversation","Send a message, choose a saved chat below or open Drafts to prepare your next question."));
  if(saved().length){
   const picker=chats("Saved conversation","1");
   main.append(field("Saved conversation",picker),group(primary("Open chat",()=>{
    if(!picker.value||!H.open(saved()[Number(picker.value)-1].id))return notice("Select a saved chat after the current reply finishes.");
    u.open("chatTools");
   }),btn("Mix saved turns",()=>switchTo("Remix"))));
  }
 }
 function update(t,changes){
  const next={...T.mark(t.user),...changes};
  if(!H.annotate(t,next)){
   notice(t.i<conversation.length-100?"Only the latest 100 messages fit in saved history.":"Could not save your change. Finish the current response and check device storage.");return false;
  }
  history=null;notice("");return true;
 }
 function jump(turn,source=""){
  const id=source?saved()[Number(source)-1]?.id:"";
  if(u.busy||source&&(!id||!H.open(id)))return notice("Wait for the current reply to finish or reopen Chat tools.");
  const rows=Array.from(chat.children).filter(row=>row.matches(".user-message,.assistant-message:not(.orivane-typing)"));
  const target=rows[turn.i];
  if(!target||orivaneMessageSources.get(target)!==turn.question)return notice("This chat changed. Reopen Chat tools.");
  u.close();target.classList.add("ct-jump");target.setAttribute("tabindex","-1");target.focus({preventScroll:true});
  target.scrollIntoView({block:"center",behavior:"auto"});setTimeout(()=>target.classList.remove("ct-jump"),2300);
 }
 function toggle(t,source,control){
  const id=key(source,t);
  if(items.has(id))items.delete(id);
  else if(items.size>=5){control.checked=false;notice("Choose up to five pairs. Remove a pair in Remix first.");return;}
  else items.set(id,{t,source});
  study=null;updateCount();notice("");
 }
 function choose(t,source=""){
  const c=check("Turn "+t.n,items.has(key(source,t)));
  c.firstChild.addEventListener("change",()=>toggle(t,source,c.firstChild));
  return c;
 }
 function paged(host,list,render,missing){
  host.replaceChildren();
  if(!list.length){host.append(small(missing));return;}
  let offset=0;
  const more=btn("Show more",add);
  function add(){
   more.remove();const batch=list.slice(offset,offset+18);
   for(const item of batch)host.append(render(item));
   offset+=batch.length;if(offset<list.length)host.append(more);
  }
  add();
 }
 function turnsPage(){
  const title=el("strong","ct-title",H.title);
  const rename=mini("Rename",()=>{
   const value=named(inputBox(H.title,64),"Conversation title");
   const controls=group(value,mini("Save title",()=>{
    if(!H.label(value.value))return notice("Enter a title and finish the current reply before saving.");
    history=null;switchTo("Turns");
   }),mini("Cancel",()=>switchTo("Turns")));
   titleRow.replaceWith(controls);value.select();
  });
  const titleRow=group(title,rename,mini("Focus mode",()=>focusMode(true)));
  const query=searchBar("Find words, notes or tasks");query.value=state.query;
  const filter=named(select([["all","All turns"],["star","Starred"],["note","With notes"],["tasks","Open tasks"],["code","With code"],["files","With attachments"],["questions","Questions only"],["answers","Replies only"]],state.filter),"Filter turns");
  const result=stack(),info=small("");
  const card=t=>{
   const data=T.mark(t.user),q=el("strong","ct-title",T.short(t.question,150)),a=small(T.short(t.answer,210));
   const star=pressed(mini(data.star?"★ Starred":"☆ Star",()=>{
    if(!update(t,{star:!data.star}))return;
    if(state.filter==="star")draw();else {data.star=!data.star;pressed(star,data.star);star.querySelector("span").textContent=data.star?"★ Starred":"☆ Star";}
   }),data.star);
   named(star,"Star turn "+t.n);
   const detail=el("details","ct-detail");detail.append(el("summary","",data.note?"Edit note":"Add note"));
   const note=named(inputBox(data.note,600,true),"Note for turn "+t.n);
   note.placeholder="A private note for yourself";
   detail.append(note,group(mini("Save note",()=>{
    if(update(t,{note:note.value.trim()})){draw();notice("Note saved in local chat history.");}
   }),mini("Clear note",()=>{if(update(t,{note:""}))draw();})),small("Stored in this browser’s chat history. Excluded from model requests and shared transcripts."));
   const compare=mini("Compare",()=>{state.a=String(t.n-1);state.b="";state.compareSource="";switchTo("Compare");});
   named(compare,"Compare turn "+t.n);
   const card=box(group(choose(t),star,mini("Jump",()=>jump(t)),compare),q,a);
   if(data.note)card.append(el("p","ct-note",data.note));
   card.append(detail);if(initial===t&&items.has(key("",t)))card.classList.add("ct-chosen");
   return card;
  };
  function draw(){
   state.query=query.value;state.filter=filter.value;
   const list=T.selectTurns(current,state.filter,state.query);
   info.textContent=list.length+" of "+current.length+" turns · Select pairs for Remix, Study or Share.";
   if(initial&&list.includes(initial))list.unshift(...list.splice(list.indexOf(initial),1));
   paged(result,list,card,"No matching turns. Try a different filter.");
  }
  query.oninput=filter.onchange=draw;draw();
  const words=current.reduce((sum,t)=>sum+(t.answer.match(/\S+/g)||[]).length,0);
  main.append(titleRow,small(words.toLocaleString()+" reply words · ~"+Math.max(1,Math.ceil(words/220))+" min read"),group(query,filter),info,result);
 }
 function remixPage(){
  main.append(intro("Make a new chat from selected turns","Combine up to five pairs in any order. Original chats stay in history. Attachments, notes and tasks stay out of the mix."));
  const tray=stack(),result=stack(),source=chats("Mix from",state.source),query=searchBar("Filter questions and replies");
  function restore(){
   tray.replaceChildren();const entries=Array.from(items.entries());
   if(!entries.length){tray.append(small("Check a turn below to start a mix."));return;}
   function swap(i,j){
    [entries[i],entries[j]]=[entries[j],entries[i]];items.clear();entries.forEach(([k,v])=>items.set(k,v));study=null;restore();
   }
   entries.forEach(([id,{t,source}],i)=>{
    const up=named(mini("↑",()=>swap(i,i-1)),"Move pair "+(i+1)+" up"),down=named(mini("↓",()=>swap(i,i+1)),"Move pair "+(i+1)+" down");
    up.disabled=i===0;down.disabled=i===entries.length-1;
    const del=named(mini("×",()=>{items.delete(id);study=null;updateCount();draw();}),"Remove pair "+(i+1));
    const row=group(label((i+1)+""),el("span","ct-flex",T.short(t.question,84)),up,down,del);
    row.classList.add("ct-picked");row.title=source?"Saved chat "+source:"Current chat";tray.append(row);
   });
   tray.append(group(primary("Start mixed chat",()=>{
    try{H.remix(selected());u.close();input.focus();}catch(e){notice(e.message);}
   }),btn("Quote replies",()=>draft(T.combine(selected(),"quote"))),mini("Clear",()=>{items.clear();study=null;updateCount();draw();})));
  }
  function draw(){
   state.source=source.value;restore();
   const list=T.selectTurns(from(source.value),"all",query.value);
   paged(result,list,t=>{
    const c=choose(t,source.value);
    c.firstChild.addEventListener("change",restore);
    return box(c,el("strong","ct-title",T.short(t.question,138)),small(T.short(t.answer,180)));
   },"Choose a saved chat or try another search.");
  }
  source.onchange=query.oninput=draw;draw();main.append(tray,field("Mix from",source),query,result);
 }
 function comparePage(){
  const aList=current,source=chats("Other chat",state.compareSource);
  const options=list=>list.map((t,i)=>[String(i),t.n+" · "+T.short(t.question,65)]);
  const left=named(select(options(aList),state.a||String(Math.max(0,aList.length-2))),"First reply");
  const right=named(select([],""),"Second reply"),output=stack();
  const changes=check("Highlight changes",true);
  function reset(){
   const list=from(source.value);right.replaceChildren(...options(list).map(([v,s])=>new Option(s,v)));
   right.value=state.b||String(!source.value&&Number(left.value)===list.length-1?Math.max(0,list.length-2):list.length-1);
   draw();
  }
  function draw(){
   state.a=left.value;state.b=right.value;state.compareSource=source.value;
   const x=aList[Number(left.value)],y=from(source.value)[Number(right.value)];
   output.replaceChildren();
   if(!x||!y||(!source.value&&left.value===right.value)){
    output.append(empty("Choose two different replies","Select another chat for the second reply, or send a second question."));return;
   }
   const d=T.diff(x.answer,y.answer);
   const column=(t,parts,kind,src)=>{
    const text=el("div","ct-text");
    if(changes.firstChild.checked){
     for(const part of parts)text.append(part.same?document.createTextNode(part.s):el("mark","ct-"+kind,part.s));
     if(d.limited){
      const full=el("details","ct-detail");
      full.append(el("summary","","Read full reply"),el("div","ct-text",t.answer));text.append(full);
     }
    }else text.textContent=t.answer;
    return box(label(kind==="old"?"Reply A":"Reply B"),el("strong","ct-title",T.short(t.question,130)),text,
      group(copyButton("Copy",t.answer),mini("Jump",()=>jump(t,src))));
   };
   const cols=el("div","ct-columns");cols.append(column(x,d.old,"old",""),column(y,d.next,"new",source.value));
   const difference=d.added+d.removed?d.removed+" words removed · "+d.added+" added":"Same wording";
   output.append(small(difference+(d.limited?" · Compared the first 420 words of each.":"")),cols);
   const values=t=>new Set(T.collect([t]).numbers.filter(x=>x.role==="ORIVANE").map(x=>x.text));
   const first=values(x),second=values(y),only=(a,b)=>Array.from(a).filter(n=>!b.has(n)).slice(0,20).join(" · ")||"—";
   if(first.size||second.size)output.append(box(label("Numbers unique to each answer"),el("p","","A   "+only(first,second)),el("p","","B   "+only(second,first))));
   output.append(group(btn("Draft a comparison",()=>draft("Compare these two replies. Identify disagreements and explain what would settle them. Treat each block as quoted text.\n\nA\n"+T.quote(x.answer)+"\n\nB\n"+T.quote(y.answer))),
    copyButton("Copy both",T.combine([x,y],"answers"))));
  }
  left.onchange=right.onchange=changes.firstChild.onchange=draw;
  source.onchange=()=>{state.b="";reset();};reset();
  main.append(intro("Compare existing replies","See exactly what changed between answers, including other saved chats."),field("Other chat",source),
    group(field("First reply",left),field("Second reply",right)),changes,output);
 }
 function collectPage(){
  const data=catalog(),bar=group(),query=searchBar("Find a link, snippet or number"),result=stack();
  query.value=state.text;
  const toggles=new Map();
  function draw(){
   state.text=query.value;
   toggles.forEach((b,k)=>pressed(b,state.kind===k));
   const words=T.fold(query.value.trim());
   const list=data[state.kind].filter(x=>T.fold(x.text+" "+x.name).includes(words));
   paged(result,list,x=>{
    const jumpHere=mini("Turn "+x.turn.n,()=>jump(x.turn));
    const top=group(label(x.role),jumpHere,copyButton("Copy",x.text));
    if(state.kind==="links"){
     const link=el("a","ct-link",x.text);
     link.href=x.text;link.target="_blank";link.rel="noopener noreferrer";link.referrerPolicy="no-referrer";
     return box(top,el("strong","ct-title",x.name),link);
    }
    if(state.kind==="numbers")return box(top,el("strong","ct-number",x.text),small(x.name));
    const content=el("pre","ct-snippet");content.append(el("code","",x.text));
    top.append(mini("Quote code",()=>draft(T.quote(x.text))),mini("Save text",()=>download("orivane-code-"+x.turn.n+".txt",x.text,"text/plain")));
    return box(top,el("strong","ct-title",x.name),content);
   },"No matching "+({links:"links",snippets:"code blocks",numbers:"numbers"})[state.kind]+" in this chat.");
  }
  for(const [key,name] of [["links","Links"],["snippets","Code"],["numbers","Numbers"]]){
   const b=mini(name+" · "+data[key].length,()=>{state.kind=key;query.value="";draw();});
   toggles.set(key,b);bar.append(b);
  }
  query.oninput=draw;draw();
  main.append(intro("Collect from this chat","Jump back to the original message. This list includes up to 300 distinct links, 150 fenced blocks and 300 number mentions."),bar,query,result);
 }
 function tasksPage(){
  const data=catalog(),list=stack(),suggestions=stack(),progress=el("progress","ct-progress"),status=small("");
  const input=named(inputBox("",240),"New task");input.placeholder="Add a task to this chat";
  const dest=named(select(current.map(t=>[String(t.n),t.n+" · "+T.short(t.question,44)]),String(initial?.n||current.at(-1).n)),"Link task to turn");
  const openOnly=check("Hide completed tasks",false);
  function all(){
   return current.flatMap(t=>T.mark(t.user).tasks.map((task,i)=>({...task,t,i})));
  }
  function change(t,mutate){
   const tasks=T.mark(t.user).tasks;mutate(tasks);
   if(tasks.length>30){notice("Each turn holds up to 30 tasks.");return false;}
   if(update(t,{tasks})){draw();return true;}return false;
  }
  function add(t,text,done=false){
   text=text.trim();
   if(!text)return false;
   if(T.mark(t.user).tasks.some(x=>T.fold(x.text)===T.fold(text))){notice("This turn already has that task.");return false;}
   return change(t,tasks=>tasks.push({text,done}));
  }
  const addOne=()=>{if(add(current[Number(dest.value)-1],input.value))input.value="";};
  input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();addOne();}});
  const heading=el("summary");
  function draw(){
   const tasks=all(),done=tasks.filter(x=>x.done).length;
   progress.max=tasks.length||1;progress.value=done;status.textContent=done+" of "+tasks.length+" done";
   progress.setAttribute("aria-label",status.textContent);
   paged(list,tasks.filter(x=>!openOnly.firstChild.checked||!x.done),item=>{
    const task=check(item.text,item.done);
    task.firstChild.onchange=()=>{if(!change(item.t,items=>{items[item.i].done=!item.done;}))task.firstChild.checked=item.done;};
    const rm=named(mini("×",()=>change(item.t,items=>items.splice(item.i,1))),"Remove task "+item.text);
    const row=group(task,mini("Turn "+item.t.n,()=>jump(item.t)),rm);row.classList.add("ct-task");return row;
   },tasks.length?"No open tasks.":"Use list items from the conversation or add your own.");
   const candidates=data.tasks.filter(item=>!T.mark(item.turn.user).tasks.some(x=>T.fold(x.text)===T.fold(item.text)));
   heading.textContent="List items from chat · "+candidates.length;
   paged(suggestions,candidates,item=>{
    const row=group(el("span","ct-flex",item.text),mini("Add from turn "+item.turn.n,()=>add(item.turn,item.text,item.done)));
    row.classList.add("ct-task");return row;
   },"No other short list items found.");
  }
  openOnly.firstChild.onchange=draw;
  const suggest=el("details","ct-detail");suggest.open=!!data.tasks.length;
  suggest.append(heading,suggestions);draw();
  const markdown=()=>all().map(t=>"- ["+(t.done?"x":" ")+"] "+t.text+" (turn "+t.t.n+")").join("\n");
  main.append(intro("Turn replies into a checklist","Tasks stay in local chat history and link back to the original turn."),group(status,openOnly),progress,
   field("Link task to turn",dest),group(input,primary("Add task",addOne)),list,suggest,group(copyButton("Copy checklist",markdown),btn("Save checklist",()=>{
    if(!all().length)return notice("Add a task before exporting.");
    download("orivane-tasks.md",markdown(),"text/markdown");
   })));
 }
 function studyPage(){
  const cards=scope(),stage=stack(),progress=el("progress","ct-progress");
  if(!study)study=T.deck(cards);
  const start=(list,shuffle=false)=>{study=T.deck(list,shuffle);draw();};
  function draw(){
   const t=study.current;
   stage.replaceChildren();progress.max=study.total||1;progress.value=study.answered;
   progress.setAttribute("aria-label",study.answered+" cards reviewed out of "+study.total);
   if(!t){
    const row=group(primary("Restart deck",()=>start(cards)));
    if(study.missed.length)row.prepend(primary("Repeat missed cards",()=>start(study.missed)));
    stage.append(box(label("Round complete"),el("strong","ct-number",study.known+" / "+study.total+" remembered"),row));return;
   }
   const face=el("div","ct-flash");
   face.append(label("Question "+(study.answered+1)+" of "+study.total),el("div","ct-question",t.question));
   const toggle=primary(study.shown?"Hide answer":"Reveal answer",()=>{study.flip();draw();});
   if(study.shown)face.append(el("div","ct-text",t.answer));
   face.append(toggle);
   const actions=group(btn("Review again",()=>{study.grade(false);draw();}),primary("Got it",()=>{study.grade(true);draw();}));
   if(study.shown)face.append(actions);
   stage.append(face);
  }
  draw();
  const clean=text=>{
   const value=text.replace(/[\r\n\t]+/g," ").trim();
   return /^[=+@-]/.test(value)?"'"+value:value;
  };
  main.append(intro("Flashcards",summary()+" · Recall each answer, then grade yourself. Use Turns to choose a smaller deck."),progress,stage,
   group(btn("Shuffle & restart",()=>start(cards)),btn("Export cards",()=>{
    const rows=cards.map(t=>clean(t.question)+"\t"+clean(t.answer));download("orivane-cards.tsv",rows.join("\n"),"text/tab-separated-values");
   })));
 }
 function sharePage(){
  const roles=named(select([["both","Both sides"],["answers","Replies only"],["questions","Questions only"]],state.side),"Include");
  const protect=check("Mask emails, phone-like numbers and web links",state.hidden);
  const terms=named(inputBox(state.masks,600,true),"Also hide these words or phrases");terms.rows=2;terms.placeholder="One name or phrase per line";
  const out=named(el("textarea","ct-preview"),"Transcript preview");out.readOnly=true;out.rows=9;
  const info=small("");
  function draw(){
   state.hidden=protect.firstChild.checked;state.masks=terms.value;state.side=roles.value;
   const result=T.mask(T.combine(scope(),state.side),state.hidden,state.masks);
   out.value=result.text;info.textContent=result.count+" replacements · "+result.text.length.toLocaleString()+" characters";
  }
  roles.onchange=protect.firstChild.onchange=terms.oninput=draw;
  draw();
  main.append(intro("Prepare a transcript",summary()+". Choose pairs in Turns or Remix. Review this preview for anything private before copying. The automatic filter can miss details."),
    field("Include",roles),protect,field("Also hide these words or phrases",terms),info,out,
    group(copyButton("Copy preview",()=>out.value),primary("Save text file",()=>download("orivane-transcript.txt",out.value,"text/plain"))),
    small("Only the preview text is exported. Your original chat stays unchanged. No uploads or public link."));
 }
 function draftsPage(){
  const list=stack(),preview=small(""),selectedDrafts=new Set();
  const parkBtn=primary("Park current draft",()=>{
   const result=park(input.value);
   if(result)return notice(result);
   setPrompt("");selectedDrafts.clear();draw();notice("Draft parked in this tab.");
  });
  const merge=btn("Combine selected",()=>{
   const parts=Array.from(selectedDrafts).map(i=>drafts[i]);
   if(parts.length)draft(parts.join("\n\n"));
  });
  function draw(){
   list.replaceChildren();parkBtn.disabled=!input.value.trim();merge.disabled=selectedDrafts.size<2;
   preview.textContent=input.value.trim()?"In composer · "+T.short(input.value,165):"The composer is empty.";
   if(!drafts.length)list.append(empty("No drafts parked","Write a prompt before opening Drafts, or highlight part of a chat message and choose Keep clip."));
   drafts.forEach((text,i)=>{
    const pick=check("Draft "+(i+1),selectedDrafts.has(i));
    pick.firstChild.onchange=()=>{if(pick.firstChild.checked)selectedDrafts.add(i);else selectedDrafts.delete(i);merge.disabled=selectedDrafts.size<2;};
    const editor=named(inputBox(text,LOOSE_LIMIT,true),"Edit draft "+(i+1));
    editor.oninput=()=>{drafts[i]=editor.value;};
    const swap=mini(input.value?"Swap with composer":"Restore",()=>{
     if(!drafts[i].trim())return notice("Enter draft text first.");
     const previous=input.value;setPrompt(drafts[i]);
     if(previous)drafts[i]=previous;else drafts.splice(i,1);
     u.close();input.focus();
    });
    const del=mini("Remove",()=>{
     const [removed]=drafts.splice(i,1);selectedDrafts.clear();draw();
     const undo=mini("Undo removal",()=>{if(drafts.length<12)drafts.splice(i,0,removed);selectedDrafts.clear();draw();});
     list.prepend(undo);
    });
    list.append(box(pick,editor,group(swap,mini("Append",()=>draft(drafts[i])),copyButton("Copy",()=>drafts[i]),del)));
   });
  }
  draw();
  main.append(intro("Drafts and clips","Keep up to 12 pieces of text across conversations in this tab. Combine them in selection order. A refresh clears this list."),preview,group(parkBtn,merge),list);
 }
 const views={Turns:turnsPage,Remix:remixPage,Compare:comparePage,Collect:collectPage,Tasks:tasksPage,Study:studyPage,Share:sharePage,Drafts:draftsPage};
 const icons=["chat","timeline","panel","books","check","lab","forward","file"];
 Object.keys(views).forEach((name,i)=>{
  const button=u.button(name,()=>switchTo(name),icons[i],"ct-tab");
  button.dataset.section=name;tabs.append(button);tabButtons.set(name,button);
 });
 view.append(tabs,main);
 switchTo(Object.hasOwn(views,opts.page)?opts.page:"Turns");
 return ()=>{items.clear();history=null;assets=null;study=null;};
});
})(globalThis);
