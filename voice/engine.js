// KIO Voice browser SDK. No private media or speech text is uploaded.
export const VOICES = Object.freeze(Object.entries({
  af:'heart alloy aoede bella jessica kore nicole nova river sarah sky',
  am:'adam echo eric fenrir liam michael onyx puck santa',
  bf:'alice emma isabella lily',
  bm:'daniel fable george lewis'
}).flatMap(([group,names])=>names.split(' ').map(n=>Object.freeze({
  id:group+'_'+n,name:n[0].toUpperCase()+n.slice(1),accent:group[0]==='a'?'American English':'British English',
  tone:group[1]==='f'?'Feminine':'Masculine'
}))));
export const PREF_KEY='orivane-kio-voice-v1';
export function preferences(){
  try{const p=JSON.parse(localStorage.getItem(PREF_KEY)||'{}');return {enabled:!!p.enabled,voice:VOICES.some(v=>v.id===p.voice)?p.voice:'af_heart',speed:Math.max(.7,Math.min(1.3,Number(p.speed)||1))};}
  catch{return {enabled:false,voice:'af_heart',speed:1};}
}
export function savePreferences(p){const next={...preferences(),...p};if(!VOICES.some(v=>v.id===next.voice))throw Error('Choose a supported KIO voice.');next.speed=Math.max(.7,Math.min(1.3,Number(next.speed)||1));localStorage.setItem(PREF_KEY,JSON.stringify(next));return next;}

export function encodeWav(samples,rate=24000){
  if(!(samples instanceof Float32Array)||!Number.isInteger(rate)||rate<8000||rate>192000||samples.length>rate*600)throw Error('Invalid PCM audio.');
  const buffer=new ArrayBuffer(44+samples.length*2),v=new DataView(buffer);
  const str=(offset,s)=>[...s].forEach((c,i)=>v.setUint8(offset+i,c.charCodeAt(0)));
  str(0,'RIFF');v.setUint32(4,buffer.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,samples.length*2,true);
  for(let i=0;i<samples.length;i++){const n=Math.max(-1,Math.min(1,Number.isFinite(samples[i])?samples[i]:0));v.setInt16(44+i*2,Math.round(n*(n<0?32768:32767)),true)}
  return new Blob([buffer],{type:'audio/wav'});
}
export function chunks(text,max=240){
  const words=String(text).trim().split(/\s+/),out=[];let part='';
  for(const word of words){if(!word)continue;if(word.length>max){if(part)out.push(part);part='';for(let i=0;i<word.length;i+=max)out.push(word.slice(i,i+max));continue;}if(part.length+word.length+1>max){out.push(part);part='';}part+=(part?' ':'')+word;}
  if(part)out.push(part);return out;
}
export function voiceRequest(text,options={}){
  text=String(text??'').trim();if(!text||text.length>2400)throw Error('Enter 1–2,400 characters of English text.');
  const voice=options.voice??'af_heart';if(!VOICES.some(v=>v.id===voice))throw Error('Unknown KIO voice.');
  const speed=Number(options.speed??1);if(!Number.isFinite(speed)||speed<.7||speed>1.3)throw Error('Speed must be 0.7–1.3×.');
  return {text,voice,speed};
}
export function combineAudio(parts,rate=24000,gap=.09){
  const silence=Math.round(rate*gap),length=parts.reduce((n,p)=>n+p.length,0)+Math.max(parts.length-1,0)*silence;
  if(length>rate*600)throw Error('Audio is too long.');const out=new Float32Array(length);let at=0;
  for(const p of parts){out.set(p,at);at+=p.length+silence;}return out;
}
let shared;
export function createVoiceEngine({workerFactory=()=>new Worker(new URL('./neural-worker.js',import.meta.url),{type:'module'})}={}){
 let worker=null,current=null,seq=0;
 const stop=()=>{if(current){current.cleanup();current.reject(new DOMException('Canceled','AbortError'));current=null;}worker?.terminate();worker=null;};
 const start=()=>{if(worker)return;worker=workerFactory();worker.onmessage=e=>{const m=e.data;if(!current||current.id!==m.id)return;if(m.type==='progress'){current.progress(m);return;}const job=current;current=null;job.cleanup();if(m.type==='error'){worker?.terminate();worker=null;job.reject(Error(m.message||'Neural voice failed.'));}else if(m.type==='result'){try{const samples=new Float32Array(m.samples);if(!samples.length)throw Error('Model returned no audio.');job.resolve({samples,sampleRate:m.sampleRate,blob:encodeWav(samples,m.sampleRate),voice:job.voice,engine:'kokoro'});}catch(error){job.reject(error);}}else job.reject(Error('Unexpected model response.'));};worker.onerror=e=>{const job=current;current=null;job?.cleanup();job?.reject(Error(e.message||'The neural voice engine could not load.'));worker?.terminate();worker=null;};};
 return {cancel:stop,async synthesize(text,opts={}){
   const req=voiceRequest(text,opts);if(current)throw Error('A voice generation is already running.');
   if(opts.signal?.aborted)throw new DOMException('Canceled','AbortError');start();
   return new Promise((resolve,reject)=>{const id=++seq,abort=()=>stop();const timeout=setTimeout(()=>{if(current?.id!==id)return;const job=current;current=null;job.cleanup();worker?.terminate();worker=null;job.reject(Error('The model took too long. Check your internet/device memory or try a shorter script.'));},300000);
    const cleanup=()=>{clearTimeout(timeout);opts.signal?.removeEventListener('abort',abort);};current={id,resolve,reject,cleanup,progress:opts.onProgress??(()=>{}),voice:req.voice};opts.signal?.addEventListener('abort',abort,{once:true});try{worker.postMessage({id,...req});}catch(e){current=null;cleanup();reject(e);}});
 }};
}
export function synthesize(text,options){shared??=createVoiceEngine();return shared.synthesize(text,options);}
export function cancelSynthesis(){shared?.cancel();}
export function deviceVoices(){return globalThis.speechSynthesis?.getVoices()??[];}
export function speakDevice(text,{voiceURI,speed=1,signal,onStart}={}){
 if(!globalThis.speechSynthesis||typeof SpeechSynthesisUtterance==='undefined')return Promise.reject(Error('Device voice playback is not available here.'));
 if(signal?.aborted)return Promise.reject(new DOMException('Canceled','AbortError'));
 return new Promise((resolve,reject)=>{const u=new SpeechSynthesisUtterance(String(text).slice(0,2400));const voice=deviceVoices().find(v=>v.voiceURI===voiceURI);if(voice){u.voice=voice;u.lang=voice.lang;}else u.lang=navigator.language||'en-US';u.rate=speed;
 const abort=()=>{speechSynthesis.cancel();finish(new DOMException('Canceled','AbortError'));};let ended=false;const finish=e=>{if(ended)return;ended=true;signal?.removeEventListener('abort',abort);e?reject(e):resolve();};
 u.onstart=()=>onStart?.();u.onend=()=>finish();u.onerror=e=>finish(Error('Device speech: '+e.error));signal?.addEventListener('abort',abort,{once:true});speechSynthesis.cancel();speechSynthesis.speak(u);});
}
