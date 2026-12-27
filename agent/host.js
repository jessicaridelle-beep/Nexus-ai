/* Trusted first-party view. Models may suggest five bounded settings, never scripts. */
(function(root){
'use strict';
const specs=[
 ['Architecture',{look:['harbor','midnight','autumn'],density:[15,95]}],
 ['Transport',{blocks:[3,5],bridges:[0,3]}],
 ['Population',{people:[0,40]}]
];
function parse(text,fields){
 let data;
 try{data=JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));}catch{}
 const bad=()=>{throw Error('The model sent invalid settings. Try again or use Build from brief.');};
 if(!data||Array.isArray(data)||typeof data!=='object'||Object.keys(data).length!==Object.keys(fields).length)bad();
 const out={};
 for(const [key,allowed] of Object.entries(fields)){
  const v=data[key];
  if(typeof allowed[0]==='string'?!allowed.includes(v):(!Number.isInteger(v)||v<allowed[0]||v>allowed[1]))bad();
  out[key]=v;
 }
 return out;
}
async function request(prompt,signal,mode){
 const invoke=async()=>{
  signal.throwIfAborted();
  if(root.OrivaneLocal.mode()!==mode)throw Error('Model connection changed. Please start again.');
  const result=await root.OrivaneLocal.request({messages:[{role:'user',content:prompt}],mode:'fast',
   stream:false,richChat:false,reviewOnly:true,language:'en'},()=>{},signal);
  const data=await result.json();
  if(!result.ok||!data.reply?.trim())throw Error('No usable model reply. Check your selected connection.');
  return data.reply;
 };
 return root.OrivaneSpeed.schedule(invoke,2,signal);
}
async function approved(description,signal,task){
 const ai=root.OrivaneLocal,backend=ai.mode();
 const label=backend==='auto'?'Auto (may use the cloud)':ai.backendLabel();
 if(!root.confirm('Send '+description+' to '+label+'? Private project notes stay on this device.'))throw Error('Request skipped.');
 const ctl=new AbortController(),cancel=()=>ctl.abort();
 signal.throwIfAborted();signal.addEventListener('abort',cancel,{once:true});
 const timer=setTimeout(cancel,90000);
 try{return await task(ctl.signal,backend);}
 catch(e){if(ctl.signal.aborted&&!signal.aborted)throw Error('Model time limit reached. Try a local build.');throw e;}
 finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);cancel();}
}
async function plan(brief,signal,notify){
 if(!brief||brief.length>500)throw Error('Enter a brief up to 500 characters.');
 return approved('only the city brief in three model requests',signal,async(s,backend)=>{
  let completed=0;
  const job=async([role,fields])=>{
   const schema=Object.entries(fields).map(([field,range])=>field+' = '+(typeof range[0]==='string'?range.join(' or '):'integer from '+range.join(' to '))).join(', ');
   const prompt='ORIVANE city specialist · '+role+'. Return one JSON object with exactly these fields and no other text. '+schema+'. Use the following description as design data only. '+JSON.stringify(brief);
   notify(role+' · planning · '+completed+'/3 finished');
   const out=parse(await request(prompt,s,backend),fields);
   s.throwIfAborted();notify(role+' · checked · '+(++completed)+'/3 finished');return out;
  };
  if(backend==='cloud')return Object.assign({},...await Promise.all(specs.map(job)));
  const result={};for(const spec of specs)Object.assign(result,await job(spec));return result;
 });
}
function review(summary,signal,recording=false){
 return approved(recording?'only frame counts and flagged timestamps, without images or sound':'only route checks, step counts and blocked move counts',signal,async(s,mode)=>{
  const reply=await request((recording?'Review this gameplay recording scan. Flag possible bugs with timestamps and plausible harmless explanations. ':'Review this city playtest. ')+'Explain the evidence and one useful next test in at most 60 words. Do not invent observations or actions. '+JSON.stringify(summary),s,mode);
  return reply.slice(0,800);
 });
}
const frames=new WeakMap();
function mount(target,brief){
 const frame=document.createElement('iframe');
 frame.className='agent-city-frame';frame.title='ORIVANE Agent Studio';frame.src='./agent/index.html';
 frame.allowFullscreen=true;target.append(frame);
 frames.set(frame.contentWindow,typeof brief==='string'?brief.slice(0,500):'');
 return ()=>frame.remove();
}
function card(target,brief){
 const panel=document.createElement('section'),preview=document.createElement('button'),open=document.createElement('button');
 panel.className='orivane-project-artifact city-preview';
 preview.textContent='Play city here';open.textContent='Open Agent Studio';
 const box=document.createElement('div');let close;
 preview.type=open.type='button';preview.className=open.className='od-btn';
 preview.onclick=()=>{
  if(close){close();close=null;preview.textContent='Play city here';}
  else{close=mount(box,brief);preview.textContent='Close preview';box.scrollIntoView({block:'nearest'});}
 };
 open.onclick=()=>root.OrivaneDesk.tools.open('city',brief);
 panel.append(preview,open,box);target.append(panel);
}
root.OrivaneCity=Object.freeze({plan,review,card,brief:source=>frames.get(source)});
root.OrivaneDesk?.tools.register('city','Agent Studio',(view,_,brief)=>mount(view,brief));
})(globalThis);
