import {chunks,combineAudio,voiceRequest} from './engine.js';
const MODEL='onnx-community/Kokoro-82M-v1.0-ONNX';
const LIB='https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm';
let engine=null,busy=false;
self.onmessage=async({data})=>{
 if(busy)return;busy=true;const {id}=data;
 const progress=(stage,detail={})=>self.postMessage({id,type:'progress',stage,...detail});
 try{
  const {text,voice,speed}=voiceRequest(data.text,data);
  if(!engine){progress('Loading the speech runtime');const {KokoroTTS}=await import(LIB);progress('Downloading the local voice model');
   engine=await KokoroTTS.from_pretrained(MODEL,{dtype:'q8',device:'wasm',progress_callback:p=>{if(p.status==='progress')progress('Downloading voice model',{file:p.file,percent:Math.round(p.progress||0)});}});}
  const sentences=chunks(text),parts=[];let sampleRate=24000;
  for(let i=0;i<sentences.length;i++){progress('Synthesizing speech',{percent:Math.round(i/sentences.length*100),part:i+1,total:sentences.length});const result=await engine.generate(sentences[i],{voice,speed});if(!result.audio?.length)throw Error('Speech model returned empty audio.');sampleRate=result.sampling_rate||24000;parts.push(Float32Array.from(result.audio));}
  const samples=combineAudio(parts,sampleRate);self.postMessage({id,type:'result',samples:samples.buffer,sampleRate},[samples.buffer]);
 }catch(error){engine=null;self.postMessage({id,type:'error',message:('KIO neural speech: '+(error.message||error)).slice(0,350)});}
 finally{busy=false;}
};
