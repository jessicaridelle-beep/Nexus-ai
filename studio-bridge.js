import { collectNexus } from './studio-stream.js';
const studioOrigin='https://orivane-studio.vividthyme65.chatgpt.site';
const api='https://nexus-ai-api.jessicaridelle.workers.dev';
const allowedModes=new Set(['fast','thinking','pro']);
let pending, last=0;
window.addEventListener('message',async event=>{
  if(event.origin!==studioOrigin||event.source!==parent||parent===window)return;
  const {type,token,body}=event.data??{};
  if(typeof token!=='string'||!/^[a-f0-9-]{36}$/.test(token))return;
  if(type==='orivane-studio-cancel'){if(pending?.token===token)pending.controller.abort();return;}
  if(type!=='orivane-studio-request')return;
  const reply=(status,body)=>parent.postMessage({type:'orivane-studio-reply',token,status,body},studioOrigin);
  if(pending||Date.now()-last<3500){reply(429,{code:'model_rate_limited'});return;}
  const {messages,mode,attachments}=body??{};
  if(!allowedModes.has(mode)||!Array.isArray(messages)||!messages.length||messages.length>7||
    !messages.every(m=>m&&['user','assistant'].includes(m.role)&&typeof m.content==='string'&&m.content.length<=5900)||
    typeof attachments!=='string'||attachments.length>11500){reply(400,{});return;}
  const controller=new AbortController();
  pending={token,controller};last=Date.now();
  try{
    const response=await fetch(api,{method:'POST',credentials:'include',redirect:'error',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({mode,messages:messages.map(({role,content})=>({role,content})),attachments,stream:body.stream===true,richChat:body.stream===true,localTemperature:.18,localMaxTokens:mode==='fast'?1800:3000}),
      signal:AbortSignal.any([controller.signal,AbortSignal.timeout(39_000)])});
    const result=await collectNexus(response,stage=>parent.postMessage({type:'orivane-studio-progress',token,stage},studioOrigin));
    const {reply:text,model,code}=result.body;
    reply(result.status,{reply:text,model,code});
  }catch{reply(502,{});}
  finally{pending=null;}
});
