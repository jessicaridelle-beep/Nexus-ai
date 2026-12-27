/* This viewer receives only built-in synthetic prompts and measured results. */
(function(root){
"use strict";
function world(){
 const cases=[];
 const push=(group,prompt,expected)=>cases.push({group,prompt,expected});
 for(const text of ["How are you?","How r u","yo bro","salut","hoe gaat het","Ça va ?","nvm i foudn it"])push("Conversation",text,"fresh chat");
 for(const text of ["wait what","it dont wokr","wait lol 😭","ad taht to orivnae","continue","bro ts is cooked"])push("Conversation",text,"chat");
 for(const text of ["Build a game","Can u cdoe me a gmae","Crée un jeu en Python","fix my code","write a function","create a website"])push("Development",text,"development");
 for(const text of ["I love that game","what is Java?","how are games priced","do not write code","review my day","3D printing is fun"])push("Development",text,"chat");
 for(const text of ["don't open 3d studio","compare the video editor and 3D Studio","Is my voice studio broken?","quote open settings","I use a video editor","why are you talking about 3D Studio"])push("Tool boundaries",text,"chat");
 for(const [text,view] of [["help me use ORIVANE Forge","forge"],["opne viosin","vision"],["open evolutoin lab","lab"],["chnage teh setings","settings"],["ouvre les paramètres","settings"],["open de instellingen","settings"],["Open Kio voice","voice"],["where is the 3d studio","modeling"],["opne teh vidoe ediotr","video"]])push("Navigation",text,view);
 for(const [word,suffix,view] of [["settings","","settings"],["studio","","modeling"],["video"," editor","video"]]){
  for(let i=0;i<word.length-1;i++){
   if(word[i]===word[i+1])continue;
   const typo=word.slice(0,i)+word[i+1]+word[i]+word.slice(i+2);
   push("Letter swaps","open "+(word==="studio"?"3d ":"")+typo+suffix,view);
  }
 }
 return cases;
}
function evaluate(item){
 const chat=root.OrivaneChat,agent=root.OrivaneAgent;
 const before=performance.now();
 const turn=chat.interpret(item.prompt),answer=agent.studioReply(item.prompt,turn);
 const actual=answer?agent.parseReply(answer).plans[0]?.actions[0]?.view:turn.development?"development":turn.reset?"fresh chat":"chat";
 return {...item,actual,passed:actual===item.expected,ms:performance.now()-before};
}
function run(){
 const rows=world().map(evaluate),passed=rows.filter(r=>r.passed).length;
 return {rows,passed,total:rows.length,ms:rows.reduce((n,r)=>n+r.ms,0)};
}
function mount(parent){
 const make=(tag,cls="",text="")=>{const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;};
 const result=run(),groups=[...new Set(result.rows.map(r=>r.group))];
 const top=make("div","ev-top"),meter=make("div","ev-ring"),percent=Math.round(100*result.passed/result.total);
 meter.style.setProperty("--score",percent+"%");meter.append(make("strong","",percent+"%"));
 const desc=make("div","ev-desc");
 desc.append(make("span","ev-kicker","WORLD   /   SYNTHETIC INPUTS"),make("h3","",result.passed+" of "+result.total+" checks passed"),make("p","",result.ms.toFixed(2)+" ms of local routing time · No model calls"));
 top.append(meter,desc);
 const filters=make("div","ev-filters"),table=make("div","ev-list"),footer=make("p","ev-help","These checks measure chat routing on this device. They do not grade AI answers, train models or read real conversations.");
 function draw(filter){
  table.replaceChildren();
  for(const item of result.rows){
   if(filter==="Failures"&&item.passed||!["All","Failures"].includes(filter)&&item.group!==filter)continue;
   const row=make("div","ev-item"),left=make("div");
   left.append(make("strong","",item.prompt),make("small","",item.group+" · Expected "+item.expected));
   row.append(left,make("span",item.passed?"ev-good":"ev-bad",(item.passed?"✓ ":"× ")+item.actual));table.append(row);
  }
  if(!table.children.length)table.append(make("p","ev-help","No failures in this run."));
  for(const b of filters.children)b.setAttribute("aria-pressed",String(b.textContent===filter));
 }
 for(const name of ["All","Failures",...groups]){
  const b=make("button","od-btn",name);b.type="button";b.onclick=()=>draw(name);filters.append(b);
 }
 const replay=make("details","ev-replay"),question=make("p"),verdict=make("strong");
 const scrub=make("input"),play=make("button","od-btn","Play"),again=make("button","od-btn","Run again"),jump=make("button","od-btn","Next failure");
 scrub.type="range";scrub.min=0;scrub.max=result.total-1;scrub.value=0;scrub.setAttribute("aria-label","Test number");
 let index=0,timer;
 const pause=()=>{clearInterval(timer);timer=null;play.textContent="Play";};
 function show(i){
  index=i;scrub.value=i;const r=result.rows[i];
  question.textContent=(i+1)+" / "+result.total+" · "+r.group+" — "+r.prompt;
  verdict.className=r.passed?"ev-good":"ev-bad";
  verdict.textContent="Expected "+r.expected+" · Routed to "+r.actual+" · "+r.ms.toFixed(2)+" ms";
  jump.disabled=result.passed===result.total;
 }
 scrub.oninput=()=>{pause();show(Number(scrub.value));};
 play.onclick=()=>{
  if(timer)return pause();
  if(index===result.total-1)show(0);
  play.textContent="Pause";timer=setInterval(()=>{
   if(!parent.isConnected||!replay.open||index>=result.total-1)return pause();
   show(index+1);
  },900);
 };
 replay.ontoggle=()=>{if(!replay.open)pause();};
 again.onclick=()=>{pause();Object.assign(result,run());show(0);draw("All");
  const score=Math.round(100*result.passed/result.total)+"%";
  meter.firstChild.textContent=score;meter.style.setProperty("--score",score);
  desc.querySelector("h3").textContent=result.passed+" of "+result.total+" checks passed";
  desc.querySelector("p").textContent=result.ms.toFixed(2)+" ms of local routing time · No model calls";};
 jump.onclick=()=>{pause();for(let i=1;i<=result.total;i++){const next=(index+i)%result.total;if(!result.rows[next].passed)return show(next);}};
 replay.append(make("summary","","Replay routing tests"),question,verdict,scrub,play,jump,again);
 parent.append(top,footer,replay,filters,table);show(0);draw("All");
}
root.OrivaneLab=Object.freeze({world,evaluate,run,mount});
if(!root.document)return;
const observer=document.getElementById("evObserver");
if(observer){mount(observer);return;}
const desk=root.OrivaneDesk?.tools;if(!desk)return;
let pending=false;
function idle(){
 if(pending||!desk.settings.idle||document.hidden)return;
 pending=true;
 const execute=()=>{
  pending=false;
  if(!desk.settings.idle||desk.busy||document.hidden)return;
  const {passed,total,ms}=run();
  desk.write("idle-check",{passed,total,ms,at:Date.now()});
 };
 if(root.requestIdleCallback)root.requestIdleCallback(execute);else setTimeout(execute,1000);
}
desk.register("lab","Evolution Lab",v=>{
 const {el,group,check,read,saveSettings}=desk;
 const option=check("Dream · Run offline checks once when this tab is idle",desk.settings.idle);
 option.firstChild.onchange=()=>{if(saveSettings({...desk.settings,idle:option.firstChild.checked}))idle();};
 const link=el("a","od-link","Open read-only viewer ↗");link.href="./lab.html";link.target="_blank";link.rel="noopener noreferrer";
 v.append(group(link,option));
 const last=read("idle-check",null);
 if(last)v.append(el("small","","Last idle check · "+last.passed+"/"+last.total+" passed · "+new Date(last.at).toLocaleString()));
 mount(v);
});
idle();
})(globalThis);
