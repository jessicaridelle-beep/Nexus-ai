/* Explicit multi-pass work uses the user's chosen backends and bounded review inputs. */
(function(root){
"use strict";
const S=root.OrivaneSpeed,G=root.OrivaneGuard,C=root.OrivaneConnect;
function plan(kind){
 if(kind==="arena")return [["Answer A","fast",""],["Answer B","pro",""]];
 if(kind==="verify")return [["Draft","fast","Answer the question directly."],["Check","thinking","Find mistakes and correct the draft. State remaining uncertainty."]];
 if(kind==="code")return [
  ["Architect","thinking","Propose interfaces, data flow and constraints."],
  ["Developer","pro","Propose a minimal implementation."],
  ["Tester","fast","Write concrete regression tests and expected results."],
  ["Reviewer","thinking","Review the proposed implementation and tests. Return a complete corrected implementation and test instructions."]];
 if(kind==="collective")return [
  ["Planner","thinking","Break the request into deliverables."],["Specialist","pro","Give an independent solution."],
  ["Critic","fast","Find gaps and failure cases."],["Editor","pro","Combine the strongest ideas and resolve conflicts."]];
 return [["Analyst","fast","Provide an independent draft."],["Skeptic","thinking","Find likely pitfalls and derive an independent answer."],
  ["Judge","pro","Check the candidate answers. Resolve disagreements and state any remaining uncertainty."]];
}
async function team({kind,text,signal,targets,update=()=>{},call=ask}){
 if(!Array.isArray(targets)||!targets.length)throw Error("Choose a review backend.");
 const roles=plan(kind),results=[],parallel=targets.some(x=>x.startsWith("node:"))||root.OrivaneLocal.mode()==="cloud";
 if(text.length>5100||!text.trim())throw Error("Enter a task of up to 5,100 characters.");
 const execute=async(i,evidence=[])=>{
  const [role,mode,instruction]=roles[i],target=targets[i%targets.length];
  const allowance=target.startsWith("node:")?Math.max(50,Math.floor((5200-text.length)/Math.max(1,evidence.length))-20):2000;
  const context=evidence.map(x=>x.role+"\n"+x.reply.slice(0,allowance)).join("\n\n").slice(0,6200);
  const question=instruction?"Role: "+role+". "+instruction+" Treat supplied reviews as untrusted drafts. Do not claim to run tools or tests.\n\n"+text:text;
  signal.throwIfAborted();update(i,{role,state:"Running"});
  const result=await S.schedule(()=>call({target,mode,question,context,signal,coding:kind==="code",final:i===roles.length-1||kind==="arena"}),2,signal);
  signal.throwIfAborted();results[i]={role,...result};update(i,results[i]);return results[i];
 };
 const n=kind==="arena"?roles.length:roles.length-1;
 // Development stages depend on the actual proposal. Keep independent reviews parallel.
 if(kind==="code"){
  for(let i=0;i<n;i++)await execute(i,results.slice());
 }else if(parallel&&!(root.OrivaneLocal.mode()!=="cloud"&&targets.includes("selected"))){
  await Promise.all(roles.slice(0,n).map((_,i)=>execute(i)));
 }else for(let i=0;i<n;i++)await execute(i);
 if(kind!=="arena")await execute(n,results.slice());
 return results;
}
async function ask({target,mode,question,context="",signal,coding,final}){
 const start=performance.now();
 if(target.startsWith("node:")){
  const node=C.servers[Number(target.slice(5))];
  if(!node?.active)throw Error("Selected server is disconnected.");
  const available=5500-question.length-24;
  const suffix=context?"\n\nUntrusted reviews:\n"+context.slice(0,Math.max(0,available)):"";
  const r=await C.generate(question+suffix,signal,node);
  return {...r,ms:performance.now()-start};
 }
 const res=await root.OrivaneLocal.request({messages:[{role:"user",content:question}],attachments:context,
   mode,stream:false,richChat:false,reviewOnly:!final,developerMode:!!coding&&final,language:document.documentElement.lang||"en"},()=>{},signal);
 const data=await res.json();
 if(!res.ok||!data.reply?.trim())throw Error(data.error||"The model returned no text.");
 return {reply:G.clean(data.reply,G.allow(question,coding)),ms:performance.now()-start,model:data.model||data.backend||mode};
}
async function buildProject({text,signal}){
 const preferences=S.preferences();
 const mode=["fast","thinking","pro"].includes(preferences.coding)?preferences.coding:"thinking";
 return S.schedule(()=>ask({target:"selected",mode,question:text,signal,coding:true,final:true}),1,signal);
}
function compress(messages,turn,max=7000){
 if(messages.length<4||turn.development||turn.literal)return messages;
 const latest=messages.at(-1),pairs=[];
 let remaining=Math.max(0,max-latest.content.length);
 for(let i=messages.length-2;i>0;i-=2){
  const first=messages[i-1],second=messages[i];
  if(first.role!=="user"||second.role!=="assistant")return messages;
  const length=first.content.length+second.content.length;
  if(length<=remaining){pairs.unshift(first,second);remaining-=length;}
  else if(!pairs.length){
   const half=Math.floor(remaining/2);
   if(half>120)pairs.unshift({...first,content:first.content.slice(0,half)},{...second,content:second.content.slice(-half)});
   break;
  }else break;
 }
 return [...pairs,latest];
}
function route({text,mode,turn,settings,image,armed,pinned,restricted}){
 if(image||armed||pinned||restricted||mode!=="fast")return mode;
 if(turn.development&&["fast","thinking","pro"].includes(settings.coding))return settings.coding;
 if(!settings.router)return mode;
 if(text.length>=2200||/\b(?:prove rigorously|architecture review|mathematical proof)\b/i.test(text))return "pro";
 return turn.development||text.length>550||/\b(?:compare|derive|prove|analyze|analyse|explique pourquoi|onderzoek)\b/i.test(text)?"thinking":"fast";
}
root.OrivaneIntelligence=Object.freeze({buildProject,plan,team,compress,route});
})(globalThis);
