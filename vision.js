/* Vision works on user-selected files in memory. Sending a frame requires an explicit attachment. */
(function(root){
"use strict";
const F=root.OrivaneFrames;
function waitFor(media,event,signal){
 return new Promise((resolve,reject)=>{
  const finish=err=>{clearTimeout(timer);media.removeEventListener(event,ok);media.removeEventListener("error",bad);signal.removeEventListener("abort",cancel);err?reject(err):resolve();};
  const ok=()=>finish(),bad=()=>finish(Error("The browser could not decode this recording.")),cancel=()=>finish(new DOMException("Stopped","AbortError"));
  const timer=setTimeout(()=>finish(Error("Video decoding timed out.")),12000);
  media.addEventListener(event,ok);media.addEventListener("error",bad);signal.addEventListener("abort",cancel,{once:true});
  if(signal.aborted)cancel();
 });
}
root.OrivaneDesk.tools.register("vision","Vision",(v,u)=>{
 const {el,button,field,group,select,notice}=u;
 let analysis=null,index=null,url="",current=0,cues=[],action=null,raf=0,live=true,frameIndex=0,ready=false,point=null,last=null,trackPath=[],report=null,resizeTimer;
 const file=el("input");file.type="file";file.accept="video/*,.mp4,.mov,.webm";
 const video=el("video");video.preload="auto";video.playsInline=true;video.hidden=true;
 const mode=select(["Smart","Fast","Standard","Detailed","Frame by frame"],"Smart");
 const stage=el("div","ov-stage"),board=el("div","ov-board"),frame=el("canvas"),pin=el("span","ov-pin");
 const ctx=frame.getContext("2d",{alpha:false});frame.width=896;frame.height=440;
 ctx.fillStyle="#101014";ctx.fillRect(0,0,896,440);ctx.fillStyle="#b6b5b4";ctx.textAlign="center";ctx.font="22px system-ui";ctx.fillText("Choose a recording to inspect",448,220);
 frame.setAttribute("aria-label","Inspected video frame");pin.hidden=true;board.append(frame,pin);stage.append(board);
 const proxy=el("canvas");proxy.width=64;proxy.height=36;
 const sensor=proxy.getContext("2d",{willReadFrequently:true});
 const status=el("div","od-muted","Video stays on this device. Exact stepping requires a supported H.264 MP4 and WebCodecs.");
 const clock=el("strong","ov-clock","00:00.000"),info=el("span","od-muted",""),caption=el("div","ov-caption"),events=el("div","ov-events");
 const range=el("input","ov-range"),zoom=select([1,1.5,2,3,4].map(n=>[n,n+"×"]),1);
 range.type="range";range.min="0";range.max="1";range.step="1";range.value="0";range.setAttribute("aria-label","Video timeline");
 zoom.setAttribute("aria-label","Frame zoom");zoom.onchange=()=>{
  const scale=Number(zoom.value);
  board.style.width="min("+(100*scale)+"%,"+(46*scale*frame.width/frame.height)+"dvh)";
 };
 const scan=button("Scan recording",()=>inspect(),"lab","od-btn od-primary"),stop=button("Stop",()=>cancel(true),"stop");
 const play=button("Play",toggle),prev=button("Previous",()=>step(-1),"back"),next=button("Next",()=>step(1),"forward");
 const track=button("Clear marker",()=>{point=null;last=null;updatePin();});
 const send=button("Attach frame",attach,"image"),save=button("Save PNG",()=>frame.toBlob(blob=>{if(blob)orivaneDownload(blob,"frame-"+Math.round(current*1000)+".png");}));
 const reportButton=button("Export scan",()=>{if(report)u.download("ORIVANE-scan.json",report);});
 const ocr=button("Read visible text",async()=>{
  if(!root.TextDetector)return notice("This browser has no local text detector. Attach the frame to ask the vision model to read it.");
  try{const hits=await new TextDetector().detect(frame);if(live)notice(hits.map(x=>x.rawValue).join(" ").slice(0,1600)||"No text detected.");}
  catch{notice("Local text detection is unavailable. Attach a frame for vision analysis.");}
 });
 const language=select([["auto","Auto detect"],["english","English"],["french","Français"],["dutch","Nederlands"],["german","Deutsch"],["spanish","Español"]],"auto");
 language.setAttribute("aria-label","Spoken language");
 const speech=button("Transcribe locally",transcribe,"mic");
 const exportCaptions=button("Save VTT",()=>u.download("ORIVANE-captions.vtt",F.webVTT(cues),"text/vtt;charset=utf-8"));
 const transcriptView=el("details","ov-transcript"),transcriptLabel=el("summary"),cueList=el("div");
 transcriptView.append(transcriptLabel,cueList);
 function drawCues(){
  cueList.replaceChildren();exportCaptions.disabled=transcriptView.hidden=!cues.length;
  transcriptLabel.textContent="Review captions · "+cues.length;
  const pageSize=50;
  function show(start){
   cueList.replaceChildren();
   for(const cue of cues.slice(start,start+pageSize)){
    const go=button(F.stamp(cue.start),()=>{if(ready&&!range.disabled)jump(index?F.nearest(index.sorted,cue.start*1e6):cue.start*1000);});
    const text=u.inputBox(cue.text,450,true);text.rows=2;text.setAttribute("aria-label","Caption at "+F.stamp(cue.start));
    text.oninput=()=>{cue.text=text.value.replace(/\n\s*\n/g,"\n").replace(/[<>]/g,"");updateTime();};
    cueList.append(group(go,text));
   }
   const links=group();
   if(start>0)links.append(button("Previous captions",()=>show(start-pageSize)));
   if(cues.length>start+pageSize)links.append(button("More captions",()=>show(start+pageSize)));
   if(links.children.length)cueList.append(links);
  }
  show(0);updateTime();
 }
 async function transcribe(){
  if(!ready||!file.files[0])return;
  const clip=file.files[0];
  if(!root.Worker||!root.OfflineAudioContext)return notice("This browser cannot run the local transcriber. Import VTT or SRT captions.");
  if(clip.size>64*1024*1024||video.duration>300)return notice("Choose a recording up to 64 MB and five minutes for local transcription.");
  if(!confirm("Download the speech runtime and model from jsDelivr and Hugging Face if needed? This can use significant data and memory. Audio is processed on this device."+(cues.length?" A successful transcript will replace the open captions.":"")))return;
  const signal=task();lock(true);notice("");
  let worker,timer,abortJob;
  try{
   status.textContent="Reading audio…";
   const bytes=await clip.arrayBuffer();signal.throwIfAborted();
   const decoder=new OfflineAudioContext(1,1,16000);
   const sound=await decoder.decodeAudioData(bytes);signal.throwIfAborted();
   const audio=F.mono(sound);
   worker=new Worker("./captions-worker.js?v=1",{type:"module"});
   status.textContent="Preparing local transcription…";
   const chunks=await new Promise((resolve,reject)=>{
    abortJob=()=>reject(new DOMException("Stopped","AbortError"));
    timer=setTimeout(()=>reject(Error("Transcription took longer than ten minutes.")),600000);
    signal.addEventListener("abort",abortJob,{once:true});
    worker.onmessage=({data})=>{
     if(signal.aborted)return;
     if(data.type==="status"){status.textContent=data.text;return;}
     if(data.type==="done")resolve(data.chunks);else reject(Error(data.text||"Transcription failed."));
    };
    worker.onerror=()=>{reject(Error("Unable to start transcription. You can import VTT or SRT captions."));};
    worker.postMessage({audio,language:language.value},[audio.buffer]);
   });
   signal.throwIfAborted();
   const nextCues=F.transcript(chunks,video.duration);
   if(!nextCues.length)throw Error("No timed speech was detected.");
   cues=nextCues;drawCues();transcriptView.open=true;
   status.textContent=cues.length+" draft captions. Check words and timing before exporting.";
  }catch(e){fail(e.name==="EncodingError"?Error("Cannot decode this audio track. Import VTT or SRT captions."):e,signal);}
  finally{clearTimeout(timer);if(abortJob)signal.removeEventListener("abort",abortJob);worker?.terminate();if(!signal.aborted)lock(false);}
 }
 const captions=el("input");captions.type="file";captions.accept=".srt,.vtt";
 captions.onchange=async()=>{
  const f=captions.files[0];if(!f)return;if(f.size>1000000)return notice("Choose a caption file smaller than 1 MB.");
  try{const next=F.captions(await f.text());if(!live||captions.files[0]!==f)return;
   if(!next.length)return notice("No valid timed captions found. Check the SRT or VTT format.");
   cues=next;drawCues();notice(cues.length+" synchronized captions.");}
  catch{notice("Unable to read captions.");}
 };
 function lock(busy){
  for(const n of [range,mode,play,prev,next,scan,send,save,track,ocr])n.disabled=busy||!ready;
  stop.hidden=!busy;reportButton.disabled=!report||busy;
  captions.disabled=busy||!ready;speech.disabled=language.disabled=busy||!ready;
 }
 function updatePin(){
  pin.hidden=!point;
  if(point){pin.style.left=(point.x+.5)*100/64+"%";pin.style.top=(point.y+.5)*100/36+"%";}
 }
 function updateTime(){
  clock.textContent=F.stamp(current);
  info.textContent=index?"Frame "+(frameIndex+1)+" / "+index.sorted.length:"Approximate time";
  range.value=String(index?frameIndex:Math.round(current*1000));
  const cue=cues.find(x=>x.start<=current&&x.end>current);
  caption.textContent=cue?.text||"";caption.hidden=!cue;
 }
 function luminance(image){
  sensor.drawImage(image,0,0,64,36);
  const bytes=sensor.getImageData(0,0,64,36).data,gray=new Uint8Array(64*36);
  for(let i=0;i<gray.length;i++)gray[i]=(bytes[4*i]*3+bytes[4*i+1]*6+bytes[4*i+2])/10;
  return gray;
 }
 function paint(image,seconds,i,gray){
  ctx.drawImage(image,0,0,frame.width,frame.height);current=seconds;
  frameIndex=i??(index?F.nearest(index.sorted,seconds*1e6):0);
  if(point){
   const imageData=gray||luminance(image);
   if(last)point=F.track(last,imageData,point);
   last=imageData;updatePin();
  }
  updateTime();
 }
 function pause(){
  cancelAnimationFrame(raf);video.pause();play.textContent="Play";
 }
 function cancel(tell=false){
  clearTimeout(resizeTimer);pause();
  action?.abort();action=null;analysis?.abort();analysis=null;
  lock(false);if(tell)status.textContent="Stopped. No further frames are being processed.";
 }
 function reset(){
  ready=false;cancel();video.removeAttribute("src");video.load();
  if(url)URL.revokeObjectURL(url);
  url="";cues=[];index=last=point=report=null;trackPath=[];current=0;frameIndex=0;
  frame.width=frame.width;events.replaceChildren();updatePin();drawCues();lock(false);
 }
 function task(){cancel();action=new AbortController();return action.signal;}
 function fail(e,signal){
  if(!signal.aborted&&live){status.textContent=e.message||"Unable to read this frame.";lock(false);}
 }
 async function seek(seconds,signal){
  if(!video.seeking&&Math.abs(video.currentTime-seconds)<.00001&&video.readyState>=2)return;
  const done=waitFor(video,"seeked",signal);video.currentTime=seconds;await done;signal.throwIfAborted();
 }
 async function jump(value){
  if(!ready)return;
  const signal=task(),n=Math.max(0,Math.min(+range.max,Math.round(value)));
  lock(true);
  try{
   if(index){
    await F.decode(index,n,signal,(img,i)=>paint(img,index.sorted[i].time/1e6,i));
   }else{
    await seek(n/1000,signal);paint(video,video.currentTime);
   }
   if(!signal.aborted){status.textContent=index?"Decoded frame · "+index.config.codec:"Time sample · frame accuracy is unavailable.";lock(false);}
  }catch(e){fail(e,signal);}
 }
 function step(delta){jump(index?frameIndex+delta:current*1000+delta*1000/30);}
 async function toggle(){
  if(!video.paused){pause();if(index)await jump(frameIndex);return;}
  const signal=task();
  try{
   if(current>=video.duration-.01)current=0;
   await seek(current,signal);signal.throwIfAborted();await video.play();signal.throwIfAborted();
   play.textContent="Pause";status.textContent="Playing with synchronized captions";
   const draw=()=>{if(signal.aborted||video.paused||!live)return;paint(video,video.currentTime);raf=requestAnimationFrame(draw);};
   draw();
  }catch(e){fail(e,signal);}
 }
 video.onended=()=>{pause();if(ready)jump(+range.max);};
 range.oninput=()=>{pause();clearTimeout(resizeTimer);const n=+range.value;clock.textContent=F.stamp(index?index.sorted[n].time/1e6:n/1000);resizeTimer=setTimeout(()=>jump(n),135);};
 range.onchange=()=>{clearTimeout(resizeTimer);if(!range.disabled)jump(+range.value);};
 frame.onclick=e=>{
  if(!ready||range.disabled)return;
  const b=frame.getBoundingClientRect();
  point={x:Math.min(63,Math.floor((e.clientX-b.left)/b.width*64)),y:Math.min(35,Math.floor((e.clientY-b.top)/b.height*36))};
  last=luminance(frame);updatePin();notice("Tracking this small patch by brightness. It can drift or lose fast-moving subjects.");
 };
 file.onchange=async()=>{
  const f=file.files[0];if(!f)return;
  reset();cues=[];captions.value="";notice("");
  const signal=task();lock(true);status.textContent="Reading recording…";
  try{
   url=URL.createObjectURL(f);const loaded=waitFor(video,"loadeddata",signal);video.src=url;await loaded;signal.throwIfAborted();
   if(!Number.isFinite(video.duration)||!video.videoWidth||!video.duration)throw Error("Choose a finite, playable recording.");
   const scale=Math.min(1,1920/Math.max(video.videoWidth,video.videoHeight));
   frame.width=Math.max(1,Math.round(video.videoWidth*scale));frame.height=Math.max(1,Math.round(video.videoHeight*scale));
   zoom.value="1";zoom.onchange();
   let why="This browser does not support precise decoding.";
   if(root.VideoDecoder&&f.size<=256*1024*1024){
    try{
     const bytes=await f.arrayBuffer();signal.throwIfAborted();const candidate=F.indexMP4(bytes);
     if(candidate.config.codedWidth!==video.videoWidth||candidate.config.codedHeight!==video.videoHeight)throw Error("Rotated or scaled recording.");
     const support=await VideoDecoder.isConfigSupported(candidate.config);signal.throwIfAborted();
     if(!support.supported)throw Error("Unsupported hardware or codec.");
     index=candidate;
    }catch(e){why=e.message;}
   }else if(f.size>256*1024*1024)why="Above 256 MB.";
   signal.throwIfAborted();
   range.max=String(index?index.sorted.length-1:Math.floor(video.duration*1000));
   mode.lastElementChild.disabled=!index;if(!index&&mode.value==="Frame by frame")mode.value="Smart";
   ready=true;paint(video,0,0);lock(false);
   status.textContent=F.stamp(video.duration)+" · "+(index?"Exact frame stepping available.":why+" Time sampling only.");
   prev.title=next.title=index?"Step by one decoded frame":"Seek by about 33 ms";
  }catch(e){fail(e,signal);}
 };
 async function inspect(){
  const signal=task();lock(true);const exact=mode.value==="Frame by frame";
  if(exact&&!index){lock(false);return notice("Precise decoding is unavailable for this recording.");}
  events.replaceChildren();report=null;trackPath=[];
  const samples=exact?index.sorted.length:Math.min(600,Math.max(1,Math.ceil(video.duration*({Smart:3,Fast:1,Standard:2,Detailed:6}[mode.value]||2))));
  const watch=F.gameplay(),diffs=[],changes=[];let prior=null,count=0,duplicates=0;
  const initial=point?{...point}:null;last=null;
  const measure=(img,seconds,i)=>{
   const gray=luminance(img),delta=F.difference(prior,gray);
   watch.push(gray,seconds);
   if(prior&&delta<.002)duplicates++;
   if(prior&&delta>.115)changes.push({seconds,delta,i});
   if(prior&&point)point=F.track(prior,gray,point);
   if(point&&trackPath.length<4000)trackPath.push({seconds,x:(point.x+.5)/64,y:(point.y+.5)/36});
   prior=gray;count++;
   const bin=Math.min(119,Math.floor(120*(count-1)/samples));diffs[bin]=Math.max(diffs[bin]||0,delta);
   if(count===1||count%15===0||count===samples){
    last=null;paint(img,seconds,i,gray);status.textContent="Inspecting "+count+" / "+samples+(exact?" frames":" samples");
   }
  };
  try{
   if(exact)await F.decode(index,null,signal,(img,i)=>measure(img,index.sorted[i].time/1e6,i));
   else for(let j=0;j<samples;j++){
    const t=j*video.duration/samples;await seek(t,signal);signal.throwIfAborted();measure(video,t);
   }
   signal.throwIfAborted();
   const ranked=changes.sort((a,b)=>b.delta-a.delta).slice(0,80).sort((a,b)=>a.seconds-b.seconds);
   const findings=watch.finish();
   report={findings,mode:mode.value,exact,count,duplicates,changeCount:changes.length,highlights:ranked,trackPath};
   status.textContent=count+(exact?" decoded frames":" time samples")+" · "+duplicates+" near repeats · "+changes.length+" sharp changes"+(initial&&!point?" · marker lost":"");
   const bars=el("div","ov-bars"),marks=el("div","od-row");
   for(let j=0;j<120;j++){
    const b=el("i");b.style.height=(3+97*Math.min(1,(diffs[j]||0)*4))+"%";bars.append(b);
   }
   for(const hit of ranked.slice(0,16)){
    const item=button(F.stamp(hit.seconds),()=>jump(index?F.nearest(index.sorted,hit.seconds*1e6):hit.seconds*1000));marks.append(item);
   }
   events.append(bars,el("p","od-muted","Brightness changes over time. Markers flag possible cuts, UI changes or glitches for you to review."),marks);
   const inspectList=el("div","od-row");
   events.append(el("h3","od-label","Gameplay review · "+findings.length+" intervals"),
    el("p","od-muted","Static views, dark screens and sudden jumps can include pauses or transitions. Scrub each interval before filing a bug."),inspectList);
   for(const hit of findings.slice(0,20)){
    const pos=Math.max(0,hit.start-.15);
    inspectList.append(button(hit.kind+" · "+F.stamp(hit.start)+" – "+F.stamp(hit.end),()=>jump(index?F.nearest(index.sorted,pos*1e6):pos*1000)));
   }
   if(findings.length&&root.OrivaneCity?.review){
    const response=el("p","od-muted");
    const ask=button("Review measurements with AI",async()=>{
     if(analysis){analysis.abort();return;}
     const ctl=analysis=new AbortController();
     response.textContent="Reviewing the scan…";ask.textContent="Cancel review";
     try{
      const answer=await root.OrivaneCity.review({exact,count,duplicates,findings:findings.slice(0,15)},ctl.signal,true);
      if(!ctl.signal.aborted)response.textContent=answer;
     }catch(e){response.textContent=ctl.signal.aborted?"":e.message;}
     finally{if(analysis===ctl)analysis=null;ask.textContent="Review measurements with AI";}
    });
    events.append(ask,response);
   }
   if(mode.value==="Smart"&&ranked.length&&!initial){
    const peak=ranked.reduce((a,b)=>a.delta>b.delta?a:b);
    const saved=status.textContent;
    const jumping=jump(index?F.nearest(index.sorted,peak.seconds*1e6):peak.seconds*1000);
    const jumpTask=action;await jumping;
    if(jumpTask!==action||!live)return;
    if(live)status.textContent=saved+" · strongest change at "+F.stamp(peak.seconds);
   }
   lock(false);
  }catch(e){fail(e,signal);}
 }
 async function attach(){
  if(u.busy||preparingImage)return notice("Wait for the current chat operation to finish.");
  if(attachedImage&&!confirm("Replace the current image attachment?"))return;
  pause();const t=F.stamp(current),blob=await new Promise(r=>frame.toBlob(r,"image/jpeg",.9));
  if(!blob||!live)return;
  u.close();await orivaneAttachImage(new File([blob],"frame.jpg",{type:"image/jpeg"}),"Recording · "+t);
  if(attachedImage)u.draft("Inspect the attached recording frame at "+t+". Describe the visible UI and accurately transcribe readable text.");
 }
 drawCues();lock(false);
 const speechControls=root.orivaneOfflineNotice?el("p","od-muted","Import captions to try synchronization. Speech model downloads are disabled in this preview."):group(language,speech);
 v.append(group(field("Local recording",file),field("Scan mode",mode)),status,video,stage,caption,range,
  group(play,prev,next,clock,info,zoom),group(scan,stop,reportButton,track,save,ocr,send),events,
  group(field("Sync subtitles or a transcript (.vtt or .srt)",captions),exportCaptions),speechControls,transcriptView,
  el("p","od-muted","Select a patch in the frame to follow it during playback or stepping. Scans start at the beginning. Sampled scans inspect up to 600 moments. A full scan decodes every indexed frame. Only an attached still is shared when you send it."));
 return ()=>{live=false;reset();};
});
})(globalThis);
