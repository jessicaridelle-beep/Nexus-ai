/* Local, bounded inspection of ordinary non-fragmented AVC MP4s.
   Separate decode and presentation order so B-frames and variable frame rates work. */
(function(root){
"use strict";
const MAX=120000;
function requireValue(ok,why="Missing or invalid MP4 sample data"){if(!ok)throw Error(why);}
function indexMP4(buffer){
 requireValue(buffer.byteLength<=256*1024*1024,"Use a recording under 256 MB for precise decoding.");
 const data=new DataView(buffer);
 const u32=i=>data.getUint32(i),u64=i=>u32(i)*4294967296+u32(i+4);
 const tag=i=>String.fromCharCode(...new Uint8Array(buffer,i,4));
 let boxes=0;
 function children(box,skip=0){
  const entries=[];
  for(let i=box.start+skip;i+8<=box.end;){
   const type=tag(i+4),len=u32(i),size=len===1?u64(i+8):len||box.end-i;
   const start=i+(len===1?16:8),end=i+size;
   requireValue(++boxes<12000&&start<=end&&end<=box.end);
   entries.push({type,start,end});i=end;
  }
  return entries;
 }
 const get=(box,type,skip=0)=>children(box,skip).find(x=>x.type===type);
 const file={start:0,end:buffer.byteLength},moov=get(file,"moov");
 requireValue(moov&&!get(file,"moof"),"Precise stepping needs a non-fragmented MP4.");
 const tracks=children(moov).filter(t=>t.type==="trak").map(t=>get(t,"mdia")).filter(Boolean);
 const media=tracks.find(m=>{const h=get(m,"hdlr");return h&&tag(h.start+8)==="vide";});
 requireValue(media);
 const head=get(media,"mdhd"),scale=u32(head.start+(data.getUint8(head.start)===1?20:12));
 requireValue(scale>0);
 const table=get(get(media,"minf"),"stbl"),box=t=>get(table,t);
 const desc=get(box("stsd"),"avc1",8);
 requireValue(desc,"Precise decoding currently supports H.264 / AVC MP4.");
 const avc=get(desc,"avcC",78);
 requireValue(avc&&avc.end-avc.start>=7&&avc.end-avc.start<=65536);
 const description=new Uint8Array(buffer,avc.start,avc.end-avc.start);
 const codec="avc1."+[...description.slice(1,4)].map(b=>b.toString(16).padStart(2,"0")).join("");
 const width=data.getUint16(desc.start+24),height=data.getUint16(desc.start+26);
 requireValue(width&&height&&width*height<=16777216,"Recording dimensions exceed the decoder limit.");
 const sizes=box("stsz"),fixed=u32(sizes.start+4),length=u32(sizes.start+8);
 requireValue(length&&length<=MAX&&sizes.start+12+(fixed?0:length*4)<=sizes.end,"Unsupported frame count.");
 function rows(b,stride){
  const n=u32(b.start+4);
  requireValue(n<=MAX&&b.start+8+stride*n<=b.end);
  return Array.from({length:n},(_,i)=>b.start+8+stride*i);
 }
 function timing(b,signed=false){
  const output=[];
  for(const off of rows(b,8)){
   const n=u32(off),v=signed?data.getInt32(off+4):u32(off+4);
   requireValue(n&&output.length+n<=length);
   for(let i=0;i<n;i++)output.push(v);
  }
  requireValue(output.length===length);
  return output;
 }
 const durations=timing(box("stts")),ctts=box("ctts"),offsets=ctts?timing(ctts,data.getUint8(ctts.start)===1):null;
 const stss=box("stss"),keys=stss?new Set(rows(stss,4).map(n=>u32(n)-1)):null;
 const wide=box("co64"),chunks=rows(wide||box("stco"),wide?8:4),layout=rows(box("stsc"),12);
 requireValue(layout.length&&u32(layout[0])===1);
 const samples=[];
 let column=0,dts=0;
 for(let i=0;i<chunks.length;i++){
  if(column+1<layout.length&&u32(layout[column+1])<=i+1)column++;
  const perChunk=u32(layout[column]+4);
  requireValue(perChunk>0&&samples.length+perChunk<=length);
  let byte=wide?u64(chunks[i]):u32(chunks[i]);
  for(let j=0;j<perChunk;j++){
   const id=samples.length,size=fixed||u32(sizes.start+12+id*4);
   requireValue(size>0&&byte+size<=buffer.byteLength&&durations[id]>0);
   samples.push({id,byte,size,key:!keys||keys.has(id),pts:dts+(offsets?.[id]||0)});
   byte+=size;dts+=durations[id];
  }
 }
 requireValue(samples.length===length&&samples[0].key);
 const sorted=samples.slice().sort((a,b)=>a.pts-b.pts);
 const first=sorted[0].pts;
 sorted.forEach((s,i)=>{
  s.time=Math.round((s.pts-first)*1e6/scale);s.frame=i;
  requireValue(Number.isSafeInteger(s.time)&&(i===0||s.time>sorted[i-1].time),"Ambiguous frame times.");
 });
 return {config:{codec,description,codedWidth:width,codedHeight:height},samples,sorted,buffer};
}
async function decode(index,target,signal,onFrame){
 const {samples,sorted,buffer,config}=index;
 let first=target===null?0:sorted[target].id;
 while(first>0&&!samples[first].key)first--;
 let failure,found=false,count=0;
 const decoder=new VideoDecoder({
  output(frame){
   try{
    if(signal.aborted||failure||found)return;
    const i=nearest(sorted,frame.timestamp);
    requireValue(sorted[i].time===frame.timestamp,"Unexpected decoder timestamp.");
    if(target===null)requireValue(i===count,"Unexpected presentation order or missing frame.");
    if(target===null||target===i){
     onFrame(frame,i);count++;
     if(target!==null)found=true;
    }
   }catch(e){failure=e;}finally{frame.close();}
  },error(e){failure=e;}
 });
 const cancel=()=>{if(decoder.state!=="closed")decoder.close();};
 signal.addEventListener("abort",cancel,{once:true});
 try{
  signal.throwIfAborted();decoder.configure(config);
  for(let i=first;i<samples.length&&!found;i++){
   signal.throwIfAborted();if(failure)throw failure;
   const s=samples[i];
   decoder.decode(new EncodedVideoChunk({type:s.key?"key":"delta",timestamp:s.time,data:new Uint8Array(buffer,s.byte,s.size)}));
   if(decoder.decodeQueueSize>8||i%32===31)await new Promise(r=>setTimeout(r,0));
   while(decoder.decodeQueueSize>8&&!failure&&!found){signal.throwIfAborted();await new Promise(r=>setTimeout(r,4));}
  }
  if(!found)await decoder.flush();
  if(failure)throw failure;
  signal.throwIfAborted();
  requireValue(count===(target===null?samples.length:1),"The decoder did not return every requested frame.");
  return count;
 }finally{signal.removeEventListener("abort",cancel);cancel();}
}
function nearest(rows,time){
 let l=0,h=rows.length-1;
 while(l<h){const mid=(l+h)>>1;if(rows[mid].time<time)l=mid+1;else h=mid;}
 return l>0&&time-rows[l-1].time<rows[l].time-time?l-1:l;
}
const stamp=s=>{
 const ms=Math.round(s*1000),pad=n=>String(n).padStart(2,"0");
 return pad(Math.floor(ms/60000))+":"+pad(Math.floor(ms/1000)%60)+"."+String(ms%1000).padStart(3,"0");
};
function captions(raw){
 const seconds=x=>x.replace(",",".").split(":").reduce((n,v)=>60*n+Number(v),0);
 const cues=[];
 for(const group of raw.slice(0,1000000).replace(/\r/g,"").split(/\n\s*\n/)){
  const m=group.match(/^(?:[^\n]*\n)?((?:\d{1,4}:)?\d{1,3}:\d\d[,.]\d{1,6})[ \t]*-->[ \t]*((?:\d{1,4}:)?\d{1,3}:\d\d[,.]\d{1,6})[^\n]*\n([\s\S]+)/);
  if(!m)continue;
  const start=seconds(m[1]),end=seconds(m[2]);
  if(Number.isFinite(start)&&Number.isFinite(end)&&end>start)cues.push({start,end,text:m[3].replace(/<[^>]*>/g,"").trim().slice(0,450)});
 }
 return cues.slice(0,10000).sort((a,b)=>a.start-b.start);
}
function transcript(chunks,duration){
 const cues=[];
 for(const row of chunks.slice(0,10000)){
  if(!Array.isArray(row?.timestamp)||typeof row.text!=="string")continue;
  const [a,b]=row.timestamp,start=Math.max(0,a),end=Math.min(duration,b??duration);
  const text=row.text.replace(/[<>]/g,"").replace(/\s+/g," ").trim().slice(0,450);
  if(text&&Number.isFinite(a)&&Number.isFinite(end)&&end>start)cues.push({start,end,text});
 }
 return cues.sort((a,b)=>a.start-b.start);
}
function mono(buffer){
 if(buffer.sampleRate!==16000||!buffer.length||buffer.length>16000*300||buffer.numberOfChannels<1||buffer.numberOfChannels>8)throw Error("Choose a shorter supported audio track.");
 const out=new Float32Array(buffer.length);
 for(let c=0;c<buffer.numberOfChannels;c++){
  const channel=buffer.getChannelData(c);
  for(let i=0;i<out.length;i++)out[i]+=channel[i]/buffer.numberOfChannels;
 }
 return out;
}
function webVTT(cues){
 const time=t=>{const ms=Math.round(t*1000),hours=Math.floor(ms/3600000);
  return String(hours).padStart(2,"0")+":"+stamp((ms-hours*3600000)/1000);};
 return "WEBVTT\n\n"+cues.map(c=>time(c.start)+" --> "+time(c.end)+"\n"+c.text.replace(/-->/g,"→")).join("\n\n")+"\n";
}
function difference(a,b){
 if(!a)return 0;
 let total=0;for(let i=0;i<a.length;i++)total+=Math.abs(a[i]-b[i]);
 return total/(a.length*255);
}
// Mark intervals to inspect. A paused game and a frozen game can look identical.
function gameplay(){
 let last=null,lastTime=0,still=null,black=null,prev=null,previousDelta=0;
 const findings=[];
 function add(kind,start,end){
  if(findings.length<120)findings.push({kind,start:+start.toFixed(3),end:+end.toFixed(3)});
 }
 function closeStill(){
  if(still!==null&&lastTime-still>=1.2)add("Static view",still,lastTime);
  still=null;
 }
 function closeBlack(){
  if(black!==null&&lastTime-black>=.35)add("Dark screen",black,lastTime);
  black=null;
 }
 function push(gray,seconds){
  const delta=difference(last,gray);
  let dark=0;
  for(const sample of gray)if(sample<14)dark++;
  if(dark>=gray.length*.985){
   closeStill();if(black===null)black=seconds;
  }else{
   if(black===null&&last&&delta<.002){if(still===null)still=lastTime;}
   else closeStill();
   closeBlack();
  }
  if(prev&&previousDelta>.28&&delta>.28&&seconds-lastTime<.25&&difference(prev,gray)<.034)add("Brief visual jump",lastTime,seconds);
  prev=last;last=gray;lastTime=seconds;previousDelta=delta;
 }
 function finish(){closeStill();closeBlack();return findings.slice();}
 return {push,finish};
}
// Match a selected 7x7 luminance patch in a small search window.
function track(previous,current,point,w=64,h=36){
 const x=Math.min(w-4,Math.max(3,point.x)),y=Math.min(h-4,Math.max(3,point.y));
 let best=Infinity,result={x,y};
 for(let j=Math.max(y-5,3);j<=Math.min(y+5,h-4);j++){
  for(let i=Math.max(x-5,3);i<=Math.min(x+5,w-4);i++){
   let err=(i-x)**2+(j-y)**2;
   for(let b=-3;b<=3;b++)for(let a=-3;a<=3;a++)err+=Math.abs(previous[(y+b)*w+x+a]-current[(j+b)*w+i+a]);
   if(err<best){best=err;result={x:i,y:j};}
  }
 }
 return best/49>48?null:result;
}
root.OrivaneFrames=Object.freeze({indexMP4,decode,nearest,stamp,captions,transcript,mono,webVTT,difference,track,gameplay});
})(globalThis);
