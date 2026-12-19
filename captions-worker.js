/* This worker exists only for a user-requested transcript. The main thread can terminate it. */
"use strict";
const runtime="https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js";
const model="onnx-community/whisper-tiny";
self.onmessage=async({data})=>{
 try{
  if(!(data.audio instanceof Float32Array)||!data.audio.length||data.audio.length>16000*300)throw Error("Choose up to five minutes of audio.");
  const {pipeline,env}=await import(runtime);
  env.allowLocalModels=false;
  env.backends.onnx.wasm.numThreads=1;
  const transcriber=await pipeline("automatic-speech-recognition",model,{
   device:"wasm",dtype:"q8",
   progress_callback:info=>{
    if(info.status==="progress"&&Number.isFinite(info.progress)){
     self.postMessage({type:"status",text:"Loading speech model · current file "+Math.round(info.progress)+"%"});
    }
   }
  });
  self.postMessage({type:"status",text:"Transcribing on this device…"});
  const language=["english","french","dutch","german","spanish"].includes(data.language)?data.language:undefined;
  const result=await transcriber(data.audio,{
   return_timestamps:true,chunk_length_s:28,stride_length_s:4,task:"transcribe",...(language?{language}:{})
  });
  self.postMessage({type:"done",chunks:result.chunks||[]});
 }catch{
  self.postMessage({type:"error",text:"Local transcription was unavailable. Check model download access or import an SRT or VTT file."});
 }
};
