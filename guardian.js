/* Shared checks for the chat composer and Worker. No file extraction or network I/O on import. */
(function(root){
"use strict";
function requireValid(ok,message="Unsupported or incomplete file."){if(!ok)throw Error(message);}
function dimensions(kind,width,height){
 requireValid(width>0&&height>0&&width<=8192&&height<=8192&&width*height<=24000000,
  "Image dimensions exceed the decoding limit.");
 return {kind,width,height};
}
function picture(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const str=(i,n)=>String.fromCharCode(...bytes.subarray(i,i+n));
 const u16=i=>d.getUint16(i,true);
 if(str(0,8)==="\x89PNG\r\n\x1a\n"&&str(12,4)==="IHDR"){
  const info=dimensions("png",d.getUint32(16),d.getUint32(20));
  for(let i=8;i+8<=bytes.length;){
   const type=str(i+4,4);
   requireValid(type!=="acTL","Select a still PNG or a short GIF.");
   if(type==="IDAT")return info;
   i+=12+d.getUint32(i);
  }
 }else if(str(0,2)==="\xff\xd8"){
  let info;
  for(let i=2;i+3<bytes.length;){
   requireValid(bytes[i++]===255);
   while(bytes[i]===255)i++;
   const mark=bytes[i++],size=d.getUint16(i);
   requireValid(size>=2&&i+size<=bytes.length);
   if([192,193,194].includes(mark)){
    requireValid(!info&&size>=11);
    info=dimensions("jpeg",d.getUint16(i+5),d.getUint16(i+3));
   }
   if(mark===218&&info)return info;
   i+=size;
  }
 }else if(str(0,4)==="RIFF"&&str(8,4)==="WEBP"){
  const type=str(12,4);
  if(type==="VP8 ")return dimensions("webp",u16(26)&16383,u16(28)&16383);
  if(type==="VP8L"&&bytes[20]===47)return dimensions("webp",1+(u16(21)&16383),1+((d.getUint32(21,true)>>>14)&16383));
  if(type==="VP8X"&&!(bytes[20]&2))return dimensions("webp",1+u16(24)+65536*bytes[26],1+u16(27)+65536*bytes[29]);
 }else if(/^GIF8[79]a$/.test(str(0,6))){
  const info=dimensions("gif",u16(6),u16(8));
  let frames=0,i=13,blocks=0;
  const table=b=>b&128?6<<(b&7):0;
  i+=table(bytes[10]);
  while(i<bytes.length){
   const code=bytes[i++];
   if(code===59&&frames)return {...info,frames};
   if(code===33)i++;
   else{
    requireValid(code===44&&i+10<bytes.length);
    const w=u16(i+4),h=u16(i+6);
    requireValid(w&&h&&u16(i)+w<=info.width&&u16(i+2)+h<=info.height);
    requireValid(++frames<=300&&frames*info.width*info.height<=40000000,"Choose a shorter or smaller GIF.");
    i+=10+table(bytes[i+8]);
   }
   while(i<bytes.length&&bytes[i]){
    requireValid(++blocks<100000);
    i+=bytes[i]+1;
   }
   i++;
  }
 }
 throw Error("Use a still PNG, WebP, JPEG or a short GIF.");
}
function jpeg(value){
 try{
  if(typeof value!=="string"||value.length>1100000||!/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(value))return false;
  const s=atob(value.slice(23));
  if(!s.endsWith("\xff\xd9"))return false;
  const p=picture(Uint8Array.from(s,c=>c.charCodeAt(0)));
  return p.kind==="jpeg"&&Math.max(p.width,p.height)<=1600;
 }catch{return false;}
}
function plain(value){
 return typeof value==="string"&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value)&&!/^(?:PK\x03\x04|Rar!|7z\xbc|\x1f\x8b)/.test(value);
}
async function bounded(source,max,ms=12000,signal){
 requireValid(!Number(source.headers.get("content-length"))||Number(source.headers.get("content-length"))<=max,"Size limit exceeded.");
 const reader=source.body?.getReader();
 requireValid(reader,"Missing data.");
 let reason="",total=0,result="";
 const stop=()=>{reason="Read cancelled or timed out.";reader.cancel().catch(()=>{});};
 const timer=setTimeout(stop,ms),decoder=new TextDecoder("utf-8",{fatal:true});
 signal?.addEventListener("abort",stop,{once:true});
 try{
  for(;;){
   signal?.throwIfAborted();
   const part=await reader.read();
   if(reason)throw Error(reason);
   if(part.done)return result+decoder.decode();
   total+=part.value.byteLength;
   requireValid(total<=max,"Size limit exceeded.");
   result+=decoder.decode(part.value,{stream:true});
  }
 }catch(e){reader.cancel().catch(()=>{});throw e;}
 finally{clearTimeout(timer);signal?.removeEventListener("abort",stop);reader.releaseLock();}
}
const note="I stopped because my answer started repeating.";
function allow(text,dev){
 return !!dev||/\b(?:repeat|repetition|chant|lyrics|poem|pattern|répète|répéter|herhaal)\b/i.test(text.split(/\n\s*\[/,1)[0]);
}
// Scan a small rolling suffix. Send a correction for bytes the client already painted.
function loopGuard(skip=false){
 let tail="",offset=0,stopped=null;
 function push(piece){
  if(skip||stopped)return stopped;
  for(let k=0;k<piece.length;k+=12){
   tail+=piece.slice(k,k+12);
   if(tail.length>768){offset+=tail.length-768;tail=tail.slice(-768);}
   if(/\x60{3}|~{3}|\[ORIVANE_(?:CARD|ACTIONS)\]/.test(tail)){skip=true;return null;}
   const end=tail.length;
   for(let n=4;n<=96&&n*3<=end;n++){
    const count=n<12?4:3;
    if(n*count>end)continue;
    if(tail.charCodeAt(end-1)!==tail.charCodeAt(end-n-1))continue;
    const unit=tail.slice(-n);
    if(!tail.endsWith(unit.repeat(count))||unit.trim().length<3||!/\p{L}/u.test(unit))continue;
    let pos=end-n*count;
    while(pos>0&&tail[pos-1]===tail[pos+n-1])pos--;
    // Keep an ordinary sentence terminator shared by the previous answer and this loop.
    const prefix=tail.slice(0,pos);
    if(prefix&&/[.!?]/.test(tail[pos])&&/\p{L}$/u.test(prefix))pos++;
    return stopped={keep:offset+pos,note};
   }
  }
  return null;
 }
 return {push};
}
function clean(text,skip){
 const hit=loopGuard(skip).push(text);
 if(!hit)return text;
 return corrected(text,hit.keep);
}
function corrected(text,n){
 const prefix=text.slice(0,n).replace(/&#[^;\s]*$/,"").trimEnd();
 return (prefix?prefix+"\n\n":"")+note;
}
root.OrivaneGuard=Object.freeze({picture,jpeg,bounded,plain,loopGuard,allow,corrected,clean,note});
})(globalThis);
