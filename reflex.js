/* Deterministic work only. Never cache chat, account, memory or attachment data. */
(function(root){
"use strict";
const cache=new Map(),history=[],pending=[];
let hits=0,running=0;
function arithmetic(raw,preview=false){
 if(raw.length>145)return null;
 const s=raw.trim().toLowerCase().replace(/^(?:what(?:'s| is)|calculate|combien (?:font|fait)|calcule|hoeveel is|bereken)\s+/,"")
  .replace(/[?.!]?\s*(?:answer with (?:the )?number only|just the number)\.?$/,"").replace(/[?=]$/,"").trim()
  .replace(/\s+(?:times|fois|keer|x)\s+|×/g,"*").replace(/\s+(?:divided by|divisé par|gedeeld door)\s+|÷/g,"/")
  .replace(/\s+plus\s+/g,"+").replace(/\s+(?:minus|moins|min)\s+/g,"-");
 if(!/^[\d +\-/*().]+$/.test(s)||!/[+*/-]/.test(s)||/^\d{1,4}[-/]\d{1,2}[-/]\d{1,4}$/.test(s))return null;
 const tokens=s.match(/\d+(?:\.\d+)?|[-+*/()]/g);
 if(!tokens||tokens.join("")!==s.replaceAll(" ","")||tokens.length>50||/\d\s+\d/.test(s))return null;
 const key=tokens.join("");
 if(cache.has(key)){if(!preview)hits++;return {answer:cache.get(key),cached:true};}
 let i=0,ops=0;
 function unit(){
  const t=tokens[i++];
  if(t==="-")return -unit();
  if(t==="("){const n=sum();if(tokens[i++]!==")")throw Error();return n;}
  if(!t||!/^\d/.test(t)||t.length>12)throw Error();
  return Number(t);
 }
 function product(){
  let v=unit();
  while(["/","*"].includes(tokens[i])){ops++;const op=tokens[i++],r=unit();v=op==="/"?v/r:v*r;if(!Number.isFinite(v)||Math.abs(v)>1e12)throw Error();}
  return v;
 }
 function sum(){
  let v=product();
  while(["+","-"].includes(tokens[i])){ops++;const op=tokens[i++],r=product();v+=op==="+"?r:-r;if(Math.abs(v)>1e12)throw Error();}
  return v;
 }
 try{
  const v=sum();if(!ops||i!==tokens.length||!Number.isFinite(v))return null;
  const answer=String(+v.toPrecision(14));
  if(preview)return {answer,cached:false};
  if(cache.size>=64)cache.delete(cache.keys().next().value);
  cache.set(key,answer);return {answer,cached:false};
 }catch{return null;}
}
function route(text){
 if(!text||text.length>5500)return "";
 if(/\b(?:clip|video|recording|mp4|frames?|vidéo)\b/i.test(text))return "vision";
 if(/\b(?:code|app|html|debug|script|game|website|jeu|spel)\b/i.test(text))return "forge";
 if(/\b(?:translate|traduire|summary|summarize|notes|document)\b/i.test(text))return "vault";
 if(/\b(?:plugin|blender|mcp|github|connect)\b/i.test(text))return "connect";
 if(/\b(?:speed|latency|tokens|performance|observatory)\b/i.test(text))return "observatory";
 return "";
}
function quick(text,lang,first){
 const instant=root.OrivaneBoost?.calculate(text,lang);
 if(instant)return instant;
 const math=arithmetic(text);
 if(math)return {...math,kind:math.cached?"Reused local calculation":"Calculated on device"};
 if(!first)return;
 const q=text.trim().toLowerCase().replace(/[!?.]+$/,"");
 if(/^(hello|hey|hi|yo|bonjour|salut|hallo)$/.test(q))return {answer:/^(salut|bonjour)$/.test(q)?"Salut 👋":q==="hallo"?"Hallo 👋":"Hey 👋",kind:"Local greeting"};
 if(/^(?:fix (?:it|this)|corrige ça|maak dit|translate this|translate it|résume ça|summarize this)$/.test(q)){
  const reply=lang==="fr"?"Envoie le texte, le code ou la capture d’écran à utiliser.":lang==="nl"?"Stuur de tekst, code of schermafbeelding die je bedoelt.":"Can you paste the text or code, or attach a screenshot?";
  return {answer:reply,kind:"Asked for missing input"};
 }
}
function inspect(text){
 const alerts=[];
 if(/\b(?:unsure|cannot verify|couldn't verify|may be wrong|not certain|not sure|je ne sais pas|weet ik niet)\b/i.test(text))alerts.push("The answer expresses uncertainty");
 if(text.includes("I stopped because my answer started repeating."))alerts.push("Repeated text removed");
 if((text.match(/^\s*(?:\x60{3}|~{3})/gm)||[]).length%2)alerts.push("Unclosed code block");
 const plain=text.replace(/(?:\x60{3}|~{3})[\s\S]*?(?:\x60{3}|~{3}|$)/g,"");
 for(const m of plain.matchAll(/(?:^|\n)\s*(\d{1,9} *[+*\/-] *\d{1,9}) *= *(-?\d+(?:\.\d+)?) *(?:[.!]?(?=\n|$))/g)){
  const a=arithmetic(m[1]);
  if(a&&Math.abs(Number(a.answer)-Number(m[2]))>1e-8){alerts.push("Check "+m[1]+". The calculator gives "+a.answer);break;}
 }
 return alerts;
}
function preferences(){
 try{return JSON.parse(localStorage.getItem("orivane-speed-v2"))||{};}catch{return {};}
}
function drain(){
 const capacity=preferences().gaming?1:2;
 while(running<capacity&&pending.length){
  const next=pending.shift();
  if(next.signal?.aborted){next.reject(next.signal.reason);continue;}
  running++;
  Promise.resolve().then(next.fn).then(next.resolve,next.reject).finally(()=>{running--;drain();});
 }
}
function schedule(fn,priority=1,signal){
 return new Promise((resolve,reject)=>{
  if(pending.length>=16)return reject(Error("The task queue is full."));
  const job={fn,priority,signal,resolve,reject};
  pending.push(job);pending.sort((a,b)=>a.priority-b.priority);
  signal?.addEventListener("abort",()=>{const i=pending.indexOf(job);if(i!==-1){pending.splice(i,1);reject(signal.reason);}},{once:true});
  drain();
 });
}
function record(run,out){
 const first=out.events.find(e=>e.label==="First response text received")?.ms;
 history.unshift({at:Date.now(),first,total:out.ms,mode:run.mode||"local",route:run.backend||(out.calls?"model":"device"),
  calls:out.calls,status:out.status,rate:run.rate,chars:run.chars,flags:run.flags?.length||0});
 if(history.length>60)history.pop();
}
root.OrivaneSpeed=Object.freeze({arithmetic,quick,route,inspect,record,preferences,schedule,history,
 clear(){cache.clear();history.length=0;hits=0;},stats:()=>({hits,cached:cache.size,running,queued:pending.length})});
})(globalThis);
