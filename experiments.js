(function(root){
"use strict";
const u=root.OrivaneDesk.tools,{el,field,group,inputBox,select,read,write,intro,download,draft,notice,check,button}=u;
const muted=t=>el("p","od-muted",t),heading=t=>el("h3","od-label",t),primary=(name,fn)=>button(name,fn,"spark","od-btn od-primary");
const P=root.OrivaneProjects;
const formats=["a touch-controlled prototype","an offline checklist","a small simulation","a visual timeline","a two-minute tutorial","a searchable reference","a soundboard","a before-and-after comparison","a collaborative decision board"];
const rules=["use only three controls","make the main result clear without color","add a reversible action","fit it on a phone","make it usable with one hand","include a five-second demonstration","support two languages","add a progress indicator"];
let repaint;
function dream(topic){
 const history=read("ideas",[]),last=new Set(history.slice(0,12).map(x=>x.text));
 const seeds=formats.flatMap(f=>rules.map(r=>"Build "+f+" for "+topic+". Try to "+r+".")).filter(t=>!last.has(t));
 const item={text:seeds[Math.floor(Math.random()*seeds.length)],at:Date.now()};
 if(write("ideas",[item,...history].slice(0,30)))repaint?.();
}
function tick(){
 const cfg=read("dream",null);
 if(!cfg?.enabled||document.hidden||u.busy||root.OrivaneSpeed.preferences().gaming||Date.now()<cfg.next)return;
 if(write("dream",{...cfg,next:Date.now()+3600000*cfg.hours}))dream(cfg.topic);
}
if(!document.getElementById("previewStrip")){setInterval(tick,60000);document.addEventListener("visibilitychange",tick);tick();}
u.register("dream","Dream",v=>{
 const cfg=read("dream",{}),topic=inputBox(cfg.topic||"a new project",125),hours=select([[1,"Hourly"],[6,"Every 6 hours"],[24,"Daily"]],cfg.hours||24);
 const enabled=check("Generate ideas on this device",cfg.enabled),list=el("div","od-grid"),status=muted("");
 repaint=()=>{
  const data=read("dream",{});status.textContent=data.enabled?"Next idea due "+new Date(data.next).toLocaleString():"Scheduled ideas are off.";
  list.replaceChildren();
  for(const entry of read("ideas",[])){
   const box=el("div","od-card");
   box.append(muted(new Date(entry.at).toLocaleString()),el("strong","",entry.text),group(button("Draft in chat",()=>draft(entry.text)),
    button("Remove",()=>{write("ideas",read("ideas",[]).filter(x=>x.at!==entry.at));repaint();})));
   list.append(box);
  }
  if(!list.childElementCount)list.append(muted("No ideas saved yet."));
 };
 const subject=()=>topic.value.trim()||"a new project";
 v.append(intro("Start with a constraint","Dream combines a topic with a format and a design challenge. Ideas use local templates and no AI quota. Scheduling catches up when this tab is visible and idle. Gaming mode pauses it."),
 field("Topic",topic),group(enabled,hours),group(primary("Generate idea",()=>dream(subject())),button("Save schedule",()=>{
  if(write("dream",{enabled:enabled.firstChild.checked,topic:subject(),hours:+hours.value,next:Date.now()+3600000*hours.value}))repaint();
 })),status,heading("Idea notebook"),list);
 repaint();return ()=>{repaint=null;};
});
u.register("world","World",v=>{
 const canvas=el("canvas","od-world"),ctx=canvas.getContext("2d");canvas.width=1080;canvas.height=380;
 canvas.setAttribute("role","img");canvas.setAttribute("aria-label","Population trends by day, plants in green and grazers in gold");
 const output=el("p","od-summary"),rain=el("input"),growth=el("input"),rainLabel=field("Rain",rain),growthLabel=field("Growth",growth);
 for(const slider of [rain,growth]){slider.type="range";slider.min=0;slider.max=200;slider.value=100;}
 let history,timer;
 const draw=()=>{
  const last=history.at(-1),slice=history.slice(-150);
  output.textContent="Day "+last.day+"  ·  "+Math.round(last.plants)+" plants  ·  "+Math.round(last.herd)+" grazers";
  rainLabel.firstChild.textContent="Rainfall · "+rain.value+"%";growthLabel.firstChild.textContent="Plant growth · "+growth.value+"%";
  ctx.fillStyle="#15161b";ctx.fillRect(0,0,1080,380);
  ctx.strokeStyle="#303139";ctx.fillStyle="#b6bac1";ctx.font="20px system-ui";
  const high=Math.ceil(Math.max(1000,...slice.map(x=>x.herd))/500)*500;
  for(let i=0;i<5;i++){
   const y=30+75*i;ctx.beginPath();ctx.moveTo(85,y);ctx.lineTo(1050,y);ctx.stroke();ctx.fillText(String(high*(1-i/4)),12,y+5);
  }
  for(const [key,color] of [["plants","#7ce0bb"],["herd","#ffc261"]]){
   ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=5;
   slice.forEach((state,i)=>ctx.lineTo(85+965*i/149,330-300*state[key]/high));ctx.stroke();
   ctx.fillStyle=color;ctx.beginPath();ctx.arc(85+965*(slice.length-1)/149,330-300*last[key]/high,6,0,Math.PI*2);ctx.fill();
  }
  ctx.lineWidth=1;ctx.fillStyle="#b6bac1";ctx.fillText("Day "+slice[0].day,85,364);ctx.fillText("Day "+(slice[0].day+149),927,364);
 };
 const pause=()=>{clearInterval(timer);timer=null;toggle.lastChild.textContent="Play";};
 const advance=()=>{if(history.length>=5001){pause();notice("Reached day 5,000. Reset or export your run.");return;}
  history.push(root.OrivaneProjects.step(history.at(-1),+rain.value/100,+growth.value/1000));draw();};
 const toggle=primary("Play",()=>{if(timer)return pause();timer=setInterval(advance,125);toggle.lastChild.textContent="Pause";});
 const reset=()=>{pause();history=[{day:0,plants:640,herd:120}];draw();};
 rain.oninput=growth.oninput=draw;
 v.append(intro("Grassland simulation","Change the rain or growth rate, then advance time. Plants recover up to a fixed capacity. Grazers grow when food is abundant. This simplified model is for exploration."),output,canvas,muted("Green · plants     /     Gold · grazers     /     Last 150 days"),group(rainLabel,growthLabel),
 group(toggle,button("Step one day",()=>{pause();advance();}),button("Reset",reset),button("Export CSV",()=>download("world.csv","day,plants,grazers\n"+history.map(x=>[x.day,x.plants,x.herd].join(",")).join("\n"),"text/csv"))));
 reset();return pause;
});
})(globalThis);
