/* Conversation tools use existing text. Nothing in this module opens a network connection. */
(function(root){
"use strict";
const fold=text=>String(text).normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
const short=(text,n=100)=>{
 const clean=String(text).trim().replace(/\s+/g," ");
 return clean.length>n?clean.slice(0,n-1)+"…":clean;
};
const lines=text=>String(text).split(/\r?\n/);
const readable=text=>{
 try{return (typeof orivaneReadableReply==="function"?orivaneReadableReply(text):text)
  .replace(/\[ORIVANE_ACTIONS\][\s\S]*?\[\/ORIVANE_ACTIONS\]/gi,"").trim();}
 catch{return text;}
};
function turns(messages){
 const list=[];
 for(let i=0;i<messages.length-1;i++){
  const q=messages[i],a=messages[i+1];
  if(q?.role!=="user"||a?.role!=="assistant"||typeof q.content!=="string"||typeof a.content!=="string")continue;
  const answer=readable(a.content);
  if(!answer)continue;
  list.push({i,n:list.length+1,user:q,reply:a,question:q.content,answer});
  i++;
 }
 return list;
}
function mark(user){
 const m=user?.chatNotes;
 return {star:m?.star===true,note:typeof m?.note==="string"?m.note.slice(0,600):"",
  tasks:(Array.isArray(m?.tasks)?m.tasks:[]).filter(t=>typeof t?.text==="string"&&t.text.trim()).slice(0,30)
   .map(t=>({text:t.text.slice(0,240),done:t.done===true}))};
}
function selectTurns(list,filter,query){
 const words=fold(query).trim().split(/\s+/).slice(0,12);
 return list.filter(t=>{
  const m=mark(t.user);
  if((filter==="star"&&!m.star)||(filter==="note"&&!m.note)||
     (filter==="tasks"&&!m.tasks.some(x=>!x.done))||(filter==="files"&&!t.user.hadAttachment)||
     (filter==="code"&&!/^[ \t]*(?:\x60{3}|~{3})/m.test(t.answer)))return false;
  const text=fold(filter==="questions"?t.question:filter==="answers"?t.answer:
   [t.question,t.answer,m.note,...m.tasks.map(x=>x.text)].join("\n"));
  return words.every(w=>text.includes(w));
 });
}
// Keep code literal. Links, measurements and candidate tasks come only from prose.
function collect(list){
 const snippets=[],links=[],numbers=[],tasks=[],seen=new Set();
 const unique=(type,key,arr,item)=>{
  const id=type+"\u0000"+key;
  if(arr.length>=300||seen.has(id))return;
  seen.add(id);arr.push(item);
 };
 for(const turn of list){
  for(const [role,text] of [["You",turn.question],["ORIVANE",turn.answer]]){
   const src={turn,role};
   let block=null,body=[];
   for(const line of lines(root.OrivaneReplies.normalizeFiles(text))){
    if(block){
     if(root.OrivaneReplies.closes(line,block.marker)){
      if(body.length&&snippets.length<150&&!/^orivane-(?:chart|actions)$/i.test(block.language))
       snippets.push({...src,name:block.path||block.language||"Plain text",text:body.join("\n")});
      block=null;body=[];
     }else body.push(line);
     continue;
    }
    block=root.OrivaneReplies.fence(line);
    if(block)continue;
    const prose=line.replace(/\x60[^\x60]*\x60/g," ");
    for(const hit of prose.matchAll(/https?:\/\/[^\s<>"'\x60]+/gi)){
     let raw=hit[0].replace(/[,.!?;:\]}]+$/,"");
     const extra=(raw.match(/\)/g)||[]).length-(raw.match(/\(/g)||[]).length;
     if(extra>0)raw=raw.replace(/\)+$/,suffix=>suffix.slice(Math.min(extra,suffix.length)));
     try{
      const url=new URL(raw);
      if(!url.username&&!url.password&&url.hostname&&url.href.length<=2048)
       unique("link",url.href,links,{...src,text:url.href,name:url.hostname});
     }catch{}
    }
    const clean=prose.replace(/https?:\/\/\S+/gi,"").replace(/^\s*(?:\d+[.)]|[-*+])\s+/,"");
    for(const hit of clean.matchAll(/(?<![\p{L}\d_])(?:[€$£]\s?)?[+-]?\d+(?:[.,]\d+)*(?:[ \t]?(?:%|°[CF]|€|(?:ms|s|sec|min|hours?|hrs?|h|GHz|MHz|Hz|fps|px|mm|cm|km|m|kg|lb|mg|g|TB|GB|MB|KB|GiB|MiB|KiB|USD|EUR|W|km\/h)\b))?(?![\p{L}\d_])/giu)){
     if(numbers.length<300)numbers.push({...src,text:hit[0],name:short(line.slice(Math.max(0,hit.index-38),hit.index+hit[0].length+65),115)});
    }
    const item=/^\s*(?:[-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.{1,240})$/.exec(line);
    if(item&&item[2].trim()&&(role==="ORIVANE"||item[1]!==undefined)){
     const task=item[2].trim();
     unique("task",turn.n+" "+fold(task),tasks,{...src,text:task,done:/x/i.test(item[1]||"")});
    }
   }
  }
 }
 return {snippets,links,numbers,tasks};
}
// Longest common subsequence over a bounded number of words. Retain the full originals beside the highlights.
function diff(a,b,limit=420){
 const words=x=>x.match(/\s*\S+/gu)||[];
 const rawA=words(a),rawB=words(b),left=rawA.slice(0,limit),right=rawB.slice(0,limit);
 const m=left.length,n=right.length;
 const l=left.map(x=>x.trim()),r=right.map(x=>x.trim());
 const table=Array.from({length:m+1},()=>new Uint16Array(n+1));
 for(let i=m-1;i>=0;i--)for(let j=n-1;j>=0;j--)
  table[i][j]=l[i]===r[j]?table[i+1][j+1]+1:Math.max(table[i+1][j],table[i][j+1]);
 let i=0,j=0;
 const old=[],next=[];
 while(i<m||j<n){
  if(i<m&&j<n&&l[i]===r[j]){
   old.push({s:left[i++],same:true});next.push({s:right[j++],same:true});
  }else if(j===n||(i<m&&table[i+1][j]>=table[i][j+1]))old.push({s:left[i++],same:false});
  else next.push({s:right[j++],same:false});
 }
 return {old,next,removed:m-table[0][0],added:n-table[0][0],limited:rawA.length>m||rawB.length>n};
}
const quote=s=>lines(s).map(x=>"> "+x).join("\n");
function combine(list,kind="both"){
 return list.map(t=>{
  const prompt="You\n"+t.question,answer="ORIVANE\n"+t.answer;
  if(kind==="questions")return prompt;
  if(kind==="answers")return answer;
  if(kind==="quote")return quote(t.answer);
  return prompt+"\n\n"+answer;
 }).join("\n\n———\n\n");
}
function mask(text,privateDetails,terms=""){
 let count=0;
 const hide=()=>{count++;return "[hidden]";};
 if(privateDetails)text=text.replace(/https?:\/\/[^\s<>"']+/gi,hide)
  .replace(/(?<![\p{L}\d._%+-])[\p{L}\d._%+-]+@[\p{L}\d.-]+\.[\p{L}]{2,}/gu,hide)
  .replace(/(?<![\p{L}\d])\+?(?:\d[ ().-]?){8,14}\d(?![\p{L}\d])/gu,hide);
 const keywords=Array.from(new Set(lines(terms.slice(0,600)).map(v=>v.trim()).filter(Boolean))).sort((a,b)=>b.length-a.length);
 if(keywords.length){
  const literal=keywords.map(t=>t.replace(/[.*+?^$()|[\]\\]/g,"\\$&")).join("|");
  text=text.replace(new RegExp(literal,"giu"),hide);
 }
 return {text,count};
}
function remix(items){
 if(!items.length||items.length>5)throw Error("Choose one to five turns.");
 return items.flatMap(t=>[
  {role:"user",content:t.question,...(t.user.hadAttachment?{hadAttachment:true}:{})},
  {role:"assistant",content:t.reply.content}
 ]);
}
function deck(cards,shuffle=false,random=Math.random){
 const queue=cards.slice(),again=[];
 if(shuffle)for(let i=queue.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1));[queue[j],queue[i]]=[queue[i],queue[j]];
 }
 let index=0,shown=false;
 return {
  get current(){return queue[index];},get shown(){return shown;},get total(){return queue.length;},
  get answered(){return index;},get known(){return index-again.length;},get missed(){return again.slice();},
  flip(){if(this.current)shown=!shown;},
  grade(known){if(!shown||!this.current)return false;if(!known)again.push(this.current);index++;shown=false;return true;}
 };
}
root.OrivaneChatTools=Object.freeze({turns,short,fold,mark,selectTurns,collect,diff,quote,combine,mask,remix,deck});
})(globalThis);
