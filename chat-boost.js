/* Fast chat helpers. The renderer holds only the current stream, keyed by its DOM host. */
(function(root){
"use strict";
const streams=new WeakMap();
const rich=/[\\*_\x60~<\[&]|https?:\/\/|www\./i;
function prose(host,text,inline){
 if(typeof host?.replaceChildren!=="function"||typeof document.createElement!=="function"||/(?:\x60{3}|~{3})/.test(text))return false;
 let state=streams.get(host);
 if(!state||state.tail.parentNode!==host||!text.startsWith(state.previous)){
  const tail=document.createElement("span");
  host.classList.remove("orivane-markdown");
  host.replaceChildren(tail);
  state={previous:"",tail,plain:true,start:0};
  streams.set(host,state);
 }
 const delta=text.slice(state.previous.length);
 if(!delta)return true;
 const chunk=text.slice(state.start);
 if(state.plain&&!delta.includes("\n")&&!rich.test(chunk)){
  const first=state.tail.firstChild;
  if(first?.appendData)first.appendData(delta);
  else state.tail.textContent=chunk;
 }else{
  const lines=chunk.split("\n");
  const fragment=document.createDocumentFragment();
  state.tail.replaceChildren();
  for(let i=0;i<lines.length;i++){
   if(i){
    state.tail=document.createElement("span");
    fragment.append(document.createTextNode("\n"),state.tail);
   }
   state.plain=!rich.test(lines[i]);
   if(state.plain)state.tail.textContent=lines[i];
   else inline(state.tail,lines[i],0,true);
  }
  if(lines.length>1)host.append(fragment);
  state.start=text.length-lines.at(-1).length;
 }
 state.previous=text;
 return true;
}

// Convert only complete, unambiguous expressions. Unit symbols for bytes are case sensitive.
const units=new Map();
function family(group,entries){
 for(const [keys,scale,label] of entries){
  for(const key of keys.split("|"))units.set(key,{group,scale,label:label||keys.split("|")[0]});
 }
}
family("time",[["ms|milliseconds|millisecond|millisecondes",.001],["s|sec|second|seconds|seconde|secondes|seconden",1],
 ["min|minute|minutes|minuut|minuten",60],["h|hr|hours|hour|heure|heures|uur",3600],["d|day|days|jour|jours|dag|dagen",86400]]);
family("length",[["mm",.001],["cm",.01],["m|meter|meters|metres|metre|mètre|mètres",1],["km",1000],["in|inch|inches|pouces",.0254],["ft|foot|feet|pieds",.3048],["mi|mile|miles",1609.344]]);
family("mass",[["mg",.001],["g|grams|gram|grammes",1],["kg|kilograms|kilogram|kilos",1000],["lb|lbs|pounds|pound",453.59237]]);
family("bytes",[["B|bytes|byte|octets",1],["kB|KB",1000],["MB",1e6],["GB",1e9],["TB",1e12],
 ["KiB",1024],["MiB",1048576],["GiB",1073741824],["TiB",1099511627776]]);
family("temperature",[["°c|c|celsius",1,"°C"],["°f|f|fahrenheit",1,"°F"]]);
const valuePart="([+-]?\\d{1,12}(?:[.,]\\d{1,8})?)";
const percentage=new RegExp("^"+valuePart+"\\s*%\\s*(of|de|van|off|discount on|de réduction sur|korting op)\\s*"+valuePart+"$","i");
const convert=new RegExp("^"+valuePart+"\\s*(°?[a-zè]+)\\s+(?:to|in|en|naar|into|=|→)\\s+(°?[a-zè]+)$","i");
function lookup(name){
 return units.get(name)||units.get(name.toLowerCase());
}
function calculate(text,lang="en"){
 if(typeof text!=="string"||text.length>145)return null;
 const only=/[?.!]?\s*(?:answer with (?:the )?number only|just the number)\.?$/i;
 const expr=text.trim().replace(only,"").replace(/[?=]$/,"").trim()
  .replace(/^(?:what(?:'s| is| are)|how much is|convert|calculate|combien (?:font|fait)|calcule|convertis|hoeveel is|bereken)\s+/i,"")
  .replace(/\s+/g," ");
 const read=s=>s.includes(",")&&lang==="en"&&/,\d{3}$/.test(s)?NaN:Number(s.replace(",","."));
 const result=(num,unit,kind)=>{
  if(!Number.isFinite(num)||Math.abs(num)>Number.MAX_SAFE_INTEGER)return null;
  let str=String(Number.isSafeInteger(num)?num:+num.toPrecision(14));
  if(!only.test(text.trim())&&["fr","nl","de","es"].includes(lang))str=str.replace(".",",");
  return {answer:str+(unit&&!only.test(text.trim())?" "+unit:""),kind};
 };
 const pct=percentage.exec(expr);
 if(pct){
  const n=read(pct[1]),base=read(pct[3]),discount=!/^(of|de|van)$/i.test(pct[2]);
  if(discount&&(n<0||n>100||base<0))return null;
  return result(base*(discount?100-n:n)/100,"",discount?"Discounted price on device":"Percentage on device");
 }
 const parts=convert.exec(expr);
 if(!parts)return null;
 const a=lookup(parts[2]),b=lookup(parts[3]),n=read(parts[1]);
 if(!a||!b||a.group!==b.group)return null;
 let v=n*a.scale/b.scale;
 if(a.group==="temperature"&&a.label!==b.label)v=a.label==="°C"?n*9/5+32:(n-32)*5/9;
 return result(v,b.label,"Converted on device");
}
function style(text,turn,prefs){
 if(turn.development||turn.studio||turn.literal||/\b(?:only|exactly|just the|single word|no explanation|uniquement|seulement|alleen|solo|nur)\b/i.test(text)||/\b(?:continue|keep going|go on|ga verder|la suite|more detail|detailed|explain|walk me through|step by step|in depth|long|paragraphs?|words?|lines?|full|complete|détaill\w*|explique|mots|uitgebreid|leg uit|woorden|short|brief|concise|shorter|one sentence|court|kort)\b/i.test(text))return "";
 if(prefs.replyLength==="brief")return "Lead with the answer. Prefer one to three short sentences. Follow any requested format or length and keep essential details.";
 if(prefs.replyLength==="detailed")return "Explain the answer clearly with a useful example when appropriate. Follow the requested format and length.";
 return "";
}
root.OrivaneBoost=Object.freeze({prose,calculate,style});
})(globalThis);
