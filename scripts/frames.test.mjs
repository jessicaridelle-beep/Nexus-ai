import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import "../frames.js";
const F=globalThis.OrivaneFrames;
function invoke(name,args){
 const r=spawnSync(name,args,{encoding:"utf8",timeout:12000});
 assert.equal(r.status,0,r.stderr||r.error?.message);
 return r.stdout;
}
const available=["ffmpeg","ffprobe"].every(name=>spawnSync(name,["-version"]).status===0)
 &&/libx264\s/.test(invoke("ffmpeg",["-hide_banner","-encoders"]));
for(const [name,args] of [
 ["30000/1001 fps with B-frames",["-movflags","+faststart"]],
 ["variable frame rate",["-vf","select=not(mod(n\\,2))+not(mod(n\\,5))","-fps_mode","vfr"]],
 ["signed composition offsets",["-movflags","+negative_cts_offsets"]],
 ["interleaved audio",["-f","lavfi","-i","sine=frequency=300:duration=2","-c:a","aac"]]
]){
 test("MP4 sample table agrees with ffprobe · "+name,{skip:available?false:"FFmpeg with libx264 required"},()=>{
  const dir=mkdtempSync(join(tmpdir(),"orivane-fixture-"));
  try{
   const file=join(dir,"clip.mp4");
   invoke("ffmpeg",["-v","error","-f","lavfi","-i","testsrc2=size=160x96:rate=30000/1001:duration=2",...args,"-c:v","libx264","-threads","1","-g","12","-bf","3",file]);
   const {frames}=JSON.parse(invoke("ffprobe",["-v","error","-select_streams","v:0","-show_entries","frame=best_effort_timestamp_time,pkt_pos,pkt_size,key_frame","-of","json",file]));
   const bytes=readFileSync(file);
   const index=F.indexMP4(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
   assert.match(index.config.codec,/^avc1\.[\da-f]{6}$/);
   assert.equal(index.config.codedWidth,160);
   assert.equal(index.config.codedHeight,96);
   assert.equal(index.sorted.length,frames.length);
   assert.equal(frames.length,name==="variable frame rate"?36:60);
   for(const [i,s] of index.sorted.entries()){
    const expected=frames[i],t=(+expected.best_effort_timestamp_time-frames[0].best_effort_timestamp_time)*1e6;
    assert.ok(Math.abs(s.time-t)<=2,"Timestamp mismatch at "+i);
    assert.equal(s.byte,+expected.pkt_pos);
    assert.equal(s.size,+expected.pkt_size);
    assert.equal(s.key,!!expected.key_frame);
    assert.equal(s.frame,i);
    assert.equal(F.nearest(index.sorted,t),i);
   }
  }finally{rmSync(dir,{recursive:true,force:true});}
 });
}
test("Truncated or unrecognized containers stay out of exact mode",()=>{
 for(const size of [0,7,8,50])assert.throws(()=>F.indexMP4(new ArrayBuffer(size)));
});
test("Frame deltas, marker displacement and lost markers",()=>{
 const a=new Uint8Array(64*36),b=a.slice();
 assert.equal(F.difference(null,b),0);
 assert.equal(F.difference(a,b),0);
 b.fill(255);assert.equal(F.difference(a,b),1);
 assert.equal(F.track(a,b,{x:10,y:12}),null);b.fill(0);
 for(let y=9;y<=15;y++)for(let x=7;x<=13;x++){
  const n=1+(x*19+y*13)%255;a[y*64+x]=n;b[(y+1)*64+x+3]=n;
 }
 assert.deepEqual(F.track(a,b,{x:10,y:12}),{x:13,y:13});
});
test("SRT, WebVTT and timestamp display",()=>{
 const source="WEBVTT\n\n00:04.500 --> 00:06.010 align:start\n<b>yes</b>\n\n2\r\n00:00:02,100 --> 00:00:03,200\r\nHi\nthere\n\n00:05.0 --> 00:04.0\nbad";
 assert.deepEqual(F.captions(source),[{start:2.1,end:3.2,text:"Hi\nthere"},{start:4.5,end:6.01,text:"yes"}]);
 assert.equal(F.stamp(61.003),"01:01.003");
});
test("Decoder releases every output, seeks from keyframes and stops on abort",async t=>{
 let sent=[],released=0,closed=0;
 class Decoder {
  constructor(opts){this.state="configured";this.options=opts;this.decodeQueueSize=0;}
  configure(){}
  decode(chunk){sent.push(chunk.timestamp);this.options.output({timestamp:chunk.timestamp,close(){released++;}});}
  flush(){}
  close(){closed++;this.state="closed";}
 }
 globalThis.VideoDecoder=Decoder;globalThis.EncodedVideoChunk=class{constructor(opts){Object.assign(this,opts);}};
 t.after(()=>{delete globalThis.VideoDecoder;delete globalThis.EncodedVideoChunk;});
 const samples=Array.from({length:6},(_,id)=>({id,time:id*40000,key:id%3===0,byte:id,size:1}));
 const idx={samples,sorted:samples,buffer:new ArrayBuffer(6),config:{}},ctl=new AbortController();
 const seen=[];
 await F.decode(idx,4,ctl.signal,(_,i)=>seen.push(i));
 assert.deepEqual(sent,[120000,160000]);assert.deepEqual(seen,[4]);
 assert.equal(await F.decode(idx,null,ctl.signal,()=>{}),6);
 await assert.rejects(F.decode(idx,null,ctl.signal,()=>ctl.abort()),{name:"AbortError"});
 assert.equal(sent.length,released);
 assert.equal(closed,3);
});

test("Local speech input downmixes resampled audio and enforces duration and channel limits",()=>{
 const stereo={length:3,numberOfChannels:2,sampleRate:16000,getChannelData:i=>i?[0,-1,.25]:[1,0,.25]};
 assert.deepEqual(Array.from(F.mono(stereo)),[.5,-.5,.25]);
 for(const invalid of [{sampleRate:8000},{numberOfChannels:9},{length:16000*301}])assert.throws(()=>F.mono({...stereo,...invalid}));
});
test("Model output uses bounded, editable captions and round-trips through VTT",()=>{
 const cues=F.transcript([{timestamp:[1.234,3.456],text:" Bonjour ! "},{timestamp:[4,null],text:"Good morning."},{timestamp:[30,31],text:"outside"}],10);
 assert.deepEqual(cues,[{start:1.234,end:3.456,text:"Bonjour !"},{start:4,end:10,text:"Good morning."}]);
 cues.push({start:3601.003,end:3603,text:"Test"});
 const vtt=F.webVTT(cues);assert.match(vtt,/01:00:01.003/);
 assert.deepEqual(F.captions(vtt),cues);
});

test("Gameplay monitor separates sustained stalls, dark screens and transient jumps",()=>{
 const watch=F.gameplay();
 for(const [t,v] of [[0,85],[.4,85],[1.3,85],[1.4,120],[1.5,0],[2,0],[2.5,150],[2.6,240],[2.7,150]]){
  watch.push(new Uint8Array(64*36).fill(v),t);
 }
 const flags=watch.finish();
 assert.deepEqual(flags.map(f=>f.kind),["Static view","Dark screen","Brief visual jump"]);
 assert.deepEqual(flags[0],{kind:"Static view",start:0,end:1.3});
 assert.equal(flags[1].end,2);assert.equal(flags[2].start,2.6);
 const clear=F.gameplay();for(let i=0;i<60;i++)clear.push(new Uint8Array(64*36).fill(60+i),i/30);
 assert.deepEqual(clear.finish(),[]);
});
