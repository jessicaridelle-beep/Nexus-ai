/* Dedicated WebGPU inference worker; version-pinned WebLLM runtime. */
let engine=null,loaded="",loading=false;
const tell=(id,type,extra)=>self.postMessage({id,type,...extra});
self.onmessage=async e=>{const m=e.data||{},id=m.id;try{
if(m.op==="interrupt"){engine?.interruptGenerate?.();return;}
if(m.op==="load"){if(loading)throw Error("Model already loading");loading=true;try{const lib=await import("https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm");if(engine)await engine.unload();engine=await lib.CreateMLCEngine(m.model,{initProgressCallback:p=>tell(id,"progress",{text:p.text||("Loading "+Math.round(p.progress*100)+"%")})});loaded=m.model;tell(id,"done",{result:{model:loaded}});}finally{loading=false;}return;}
if(m.op==="chat"){
 if(!engine||!loaded)throw Error("No model loaded");
 const r=await engine.chat.completions.create({messages:m.messages,stream:!!m.stream,max_tokens:m.maxTokens,temperature:.3});
 let reply="";
 if(m.stream){
  let buffer="",last=0;
  const flush=()=>{if(buffer){tell(id,"token",{text:buffer});buffer="";last=performance.now();}};
  for await(const part of r){
   const text=part.choices?.[0]?.delta?.content;
   if(typeof text!=="string"||!text)continue;
   buffer+=text;reply+=text;
   if(reply.length===text.length||performance.now()-last>=16||buffer.length>=256)flush();
  }
  flush();
 }else reply=r.choices?.[0]?.message?.content||"";
 tell(id,"done",{result:{reply}});return;
}
throw Error("Unsupported operation");
}catch(e){tell(id,"error",{error:String(e?.message||e).slice(0,1500)});}};
