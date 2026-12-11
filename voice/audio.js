import {encodeWav} from './engine.js';
const TAU=Math.PI*2,clip=n=>Math.max(-1,Math.min(1,n));
export const EFFECTS=Object.freeze([
 ['clean','Clean','Original audio'],['deep','Deep bass','Lower pitch · offline'],['baritone','Baritone','Lower pitch · offline'],['bright','Bright','Higher pitch · offline'],['airy','Airy','Higher pitch · offline'],
 ['robot','Robot','Ring modulation'],['radio','Radio','Filtered distortion'],['telephone','Telephone','Narrow band'],['echo','Echo','Repeating reflections'],['underwater','Underwater','Low-pass filtering'],
 ['alien','Alien','Modulated voice'],['megaphone','Megaphone','Hard distortion'],['space','Space','Long ambience'],['whisper','Whisper tone','High-pass effect'],['cinematic','Cinema','Warm, spacious filter'],['glitch','Glitch','Digital gating']
].map(([id,name,description])=>({id,name,description})));
export const SOUNDS=Object.freeze([
 ['whoosh','Whoosh','Transitions'],['sweep','Sweep up','Transitions'],['reverse','Reverse swell','Transitions'],['zap','Electric zap','Sci-fi'],
 ['laser','Laser','Sci-fi'],['glitch','Digital glitch','Sci-fi'],['teleport','Teleport','Sci-fi'],['scanner','Scanner','Sci-fi'],
 ['impact','Impact','Cinematic'],['boom','Sub boom','Cinematic'],['rumble','Rumble','Cinematic'],['rise','Tension rise','Cinematic'],
 ['click','Click','Interface'],['pop','Pop','Interface'],['confirm','Confirm','Interface'],['error','Error','Interface'],['chime','Chime','Interface'],['bell','Bell','Interface'],
 ['wind','Wind','Ambience'],['rain','Rain','Ambience'],['waves','Waves','Ambience'],['heartbeat','Heartbeat','Ambience'],['tick','Tick','Interface'],['spark','Spark','Sci-fi']
].map(([id,name,category])=>({id,name,category})));
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),lerp=(a,b,t)=>a+(b-a)*t;
export function normalizeAudio(input,peak=.85){
 let max=0;for(const x of input)max=Math.max(max,Math.abs(Number.isFinite(x)?x:0));const gain=max>peak?peak/max:1;return Float32Array.from(input,x=>Number.isFinite(x)?clip(x*gain):0);
}
export function renderSound(id,duration=1.2,rate=24000){
 if(!SOUNDS.some(s=>s.id===id))throw Error('Choose a sound.');
 duration=clamp(Number(duration)||1.2,.15,8);const n=Math.round(rate*duration),out=new Float32Array(n);let seed=482719,lp=0,phase=0;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1};
 for(let i=0;i<n;i++){
  const t=i/rate,u=i/n,noise=rnd();lp+=.035*(noise-lp);
  const pulse=(f,a=1)=>Math.sin(TAU*f*t)*a,decay=(k=5)=>Math.exp(-k*u),ramp=Math.sin(Math.PI*u)**1.4;
  let x=0;
  switch(id){
   case'whoosh': x=(noise*.18+lp*2)*ramp;break;
   case'sweep': phase+=TAU*(180+u*u*2400)/rate;x=Math.sin(phase)*ramp*.6;break;
   case'reverse':x=(noise*.18+lp*2)*u**3;break;
   case'zap':x=(pulse(560+Math.sin(u*50)*160)+noise*.35)*decay(6);break;
   case'laser':phase+=TAU*(1600*Math.exp(-4*u)+55)/rate;x=Math.sin(phase)*decay(4);break;
   case'glitch':x=(noise*.5+pulse(350+Math.floor(u*12)*55))*(Math.sin(u*105)>0?1:0)*decay(2);break;
   case'teleport':x=(pulse(520)+pulse(780)+pulse(1040))*ramp*(.55+.45*Math.sin(u*75))*.33;break;
   case'scanner':phase+=TAU*(400+Math.sin(u*TAU*3)*170)/rate;x=Math.sin(phase)*ramp*.6;break;
   case'impact':x=(pulse(56+80*decay(12))*.9+noise*.32)*decay(9);break;
   case'boom':phase+=TAU*(95-50*u)/rate;x=Math.sin(phase)*decay(6);break;
   case'rumble':x=(lp*2.5+pulse(45,.3))*ramp;break;
   case'rise':phase+=TAU*(85+500*u*u)/rate;x=(Math.sin(phase)*.5+lp*1.4)*u**1.8;break;
   case'click':x=(noise*.9+pulse(1500,.3))*Math.exp(-t*80);break;
   case'pop':phase+=TAU*(320-220*u)/rate;x=Math.sin(phase)*Math.exp(-t*18);break;
   case'confirm':x=pulse(u<.35?523.25:783.99)*decay(3);break;
   case'error':x=(pulse(220)+pulse(233))*.48*(u<.32||u>.42?.8:0)*decay(2);break;
   case'chime':x=(pulse(659,.65)+pulse(988,.35)+pulse(1318,.12))*decay(4);break;
   case'bell':x=(pulse(440,.65)+pulse(881,.2)+pulse(1191,.15))*decay(3);break;
   case'wind':x=lp*2.8*(.6+.4*Math.sin(u*TAU*2));break;
   case'rain':x=noise*.25+lp*.5+(Math.abs(noise)>.985?noise*.5:0);break;
   case'waves':x=(lp*2.4+noise*.11)*(Math.sin(u*Math.PI*3)**2);break;
   case'heartbeat':x=pulse(55)*Math.exp(-((u%.5)*18))*.7+pulse(68,.45)*Math.exp(-Math.abs((u%.5)-.12)*36);break;
   case'tick':x=(pulse(1800,.55)+noise*.4)*Math.exp(-t*150);break;
   case'spark':x=(pulse(2100+u*3000,.25)+noise*.7)*Math.exp(-t*12);break;
  }
  const fade=Math.min(1,i/Math.max(1,rate*.008),(n-1-i)/Math.max(1,rate*.025));out[i]=clip(x*fade*.8);
 }
 return {samples:normalizeAudio(out),sampleRate:rate};
}
export function processPCM(input,rate,effect='clean',amount=.65){
 if(!EFFECTS.some(e=>e.id===effect))throw Error('Unknown voice effect.');amount=clamp(Number(amount)||0,0,1);
 if(!input.length||!amount||effect==='clean')return input.slice();
 const pitch={deep:.66,baritone:.85,bright:1.18,airy:1.32}[effect];let x=input;
 if(pitch){const speed=lerp(1,pitch,amount);x=new Float32Array(Math.ceil(input.length/speed));for(let i=0;i<x.length;i++){const at=i*speed,j=Math.floor(at);x[i]=lerp(input[j]??0,input[j+1]??0,at-j);}return normalizeAudio(x);}
 const delaySec=effect==='echo'?.28:effect==='space'?.42:effect==='cinematic'?.055:0,tail=delaySec?Math.round(rate*delaySec*3):0,out=new Float32Array(input.length+tail);
 let low=0,high=0,prev=0;const dc=clamp((effect==='underwater'?500:effect==='radio'?2300:effect==='telephone'?1600:3000)/rate*TAU,.001,.8),delay=Math.max(1,Math.round(delaySec*rate));
 for(let i=0;i<out.length;i++){
 const a=input[i]||0;low+=dc*(a-low);high=.88*(high+a-prev);prev=a;let b=a;
 switch(effect){case'robot':b=a*Math.sin(TAU*42*i/rate);break;case'alien':b=a*Math.sin(TAU*(31*i/rate+4*Math.sin(i/rate*TAU*3)));break;case'radio':b=Math.tanh((low*.65+high*.6)*3.2);break;case'telephone':b=(low-a*.2)*.8+high*.19;break;case'underwater':b=low;break;case'megaphone':b=Math.tanh(high*5+low*3);break;case'whisper':b=high;break;case'echo':case'space':case'cinematic':b=a+(i>=delay?out[i-delay]*(effect==='cinematic'?.2:.38):0);break;case'glitch':b=a*(Math.sin(i/rate*TAU*9)>-.25?1:0);break;}
 out[i]=a+(b-a)*amount;
 }return normalizeAudio(out);
}
export async function decodeAudio(file){
 if(!file||file.size>50*1024*1024)throw Error('Choose an audio file under 50 MB.');
 const ac=new AudioContext();try{const b=await ac.decodeAudioData(await file.arrayBuffer());if(b.duration>180)throw Error('Choose an audio clip under 3 minutes.');const out=new Float32Array(b.length);for(let c=0;c<b.numberOfChannels;c++){const channel=b.getChannelData(c);for(let i=0;i<out.length;i++)out[i]+=channel[i]/b.numberOfChannels;}return {samples:out,sampleRate:b.sampleRate};}finally{await ac.close();}
}
export function wavResult(samples,sampleRate){return {samples,sampleRate,blob:encodeWav(samples,sampleRate)};}
