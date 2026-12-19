/* Run from the repository root. This produces a private, single-file, offline demo.
   The production shell and the hosted Worker are never changed by the build. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
const out=path.resolve(process.argv[2]||"ORIVANE-Workspace-Preview.html");
const read=file=>fs.readFileSync(file,"utf8");
const policy="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; worker-src 'none'; frame-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'";
function embed(js,file){
 const encoded=js.replace(/<\/script/gi,"<\\/script");
 new vm.Script(encoded,{filename:file});
 return '<script data-part="'+file+'">\n'+encoded+'\n</script>';
}
const offline=()=>{
 const message="This offline preview includes local tools. Online services and separate apps require the full installation.";
 // Avoid touching any data stored by a normal ORIVANE session, including history.
 const store=(key,prefix)=>{
  let backing=null;
  try{backing=window[key];backing.getItem(prefix);}catch{backing=null;}
  const values=new Map();
  if(backing)for(let i=0;i<backing.length;i++){
   const k=backing.key(i);if(k?.startsWith(prefix))values.set(k.slice(prefix.length),backing.getItem(k));
  }
  const proxy={
    get length(){return values.size;},key(i){return [...values.keys()][i]??null;},
    getItem(k){return values.get(String(k))??null;},
    setItem(k,v){backing?.setItem(prefix+k,String(v));values.set(String(k),String(v));},
    removeItem(k){backing?.removeItem(prefix+k);values.delete(String(k));},
    clear(){for(const k of [...values.keys()])this.removeItem(k);}
  };
  Object.defineProperty(window,key,{value:proxy,configurable:true});
 };
 store("localStorage","orivane-preview-v1.");store("sessionStorage","orivane-preview-v1.");
 window.fetch=async()=>new Response(JSON.stringify({error:message}),{status:503,headers:{"Content-Type":"application/json"}});
 window.orivaneOfflineNotice=()=>{
  const text=document.querySelector("#previewInfo");if(text)text.textContent=message;
  const dialog=document.querySelector("#odPanel");
  if(dialog?.open)window.OrivaneDesk.tools.notice(message);
  else if(text)text.scrollIntoView({block:"nearest"});
 };
 document.addEventListener("click",event=>{
  const link=event.target.closest?.("a");
  if((link&&link.getAttribute("href")!=="#"&&!/^(?:blob:|data:)/i.test(link.getAttribute("href")||""))||
    event.target.closest?.("#voiceInput,#profileOpen,#orivaneCompareOpen,#actionStudioToolOpen,[data-local-ai-button]")){
   event.preventDefault();event.stopImmediatePropagation();window.orivaneOfflineNotice();
  }
 },true);
};
const controls=()=>{
 document.title="ORIVANE · Offline preview";
 const make=(name,text)=>{const n=document.createElement(name);n.textContent=text;return n;};
 const block=make("div","");block.id="previewStrip";
 const label=make("span","Offline preview · AI requests disabled");label.id="previewInfo";
 const demo=make("button","Try a chart"),lab=make("button","Evolution Lab");
 demo.type=lab.type="button";
 demo.onclick=()=>{
  const target=document.getElementById("promptInput");
  if(!target.value.trim()){target.value="/chart Mon=12, Tue=18, Wed=9";target.dispatchEvent(new Event("input",{bubbles:true}));}
  target.focus();
 };
 lab.onclick=()=>OrivaneDesk.open("lab");
 block.append(label,demo,lab);
 document.querySelector(".chat-note").before(block);
 document.querySelector(".chat-note").textContent="Try “help me use ORIVANE Forge” or open a workspace.";
};
let html=read("index.html");
html=html.replace(/<link[^>]*rel="(?:manifest|canonical)"[^>]*>|<link[^>]*href="\.\/orivane-icon\.svg"[^>]*>/gi,"")
 .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/gi,"")
 .replace(/<meta charset="UTF-8">/i,'<meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'">')
 .replace(/<link([^>]*?)rel="stylesheet" href="([^"]+)"[^>]*>/gi,(_,attrs,src)=>{
   const css=read(src.split("?")[0]).replace(/@import\s+url\([^)]*\)\s*;/gi,"").replace(/<\/style/gi,"<\\/style");
   return '<style'+attrs+'>\n'+css+'\n</style>';
 })
 .replace('</head>',()=>'<style>#previewStrip{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px;margin:17px auto 0;font:12px system-ui;color:var(--muted)}#previewStrip button{color:var(--accent);border:0;background:transparent;padding:5px;font:inherit;cursor:pointer}#odPanel a[href="./lab.html"]{display:none!important}.compact-profile,[data-local-ai-button]{display:none!important}</style>'+embed("("+offline+")();","preview-offline")+'</head>')
 .replace(/<script src="([^"]+)"><\/script>/gi,(_,src)=>{
   const file=src.split("?")[0];
   if(file==="install.js")return "";
   let js=read(file);
   if(file==="script.js"){
    // Keep commands, navigation and settings runnable without pretending a model answered.
    const marker=" const validOutgoing=OrivaneChat.recentMessages(conversation,turn);";
    assert.ok(js.includes(marker));
    js=js.replace(marker,()=>{
     return ' if(run){\n'+
      '  const note="**Offline preview** · "+(withAttachment?"Your attachment is still on this device. Open Vision to inspect a recording.":turn.development?"I recognized a coding request. Open Forge to edit and preview HTML locally.":turn.reset?"I recognized a new topic. Saved notes from the previous topic are left out.":"Text generation requires a connected model. Try /chart Mon=12, Tue=18 or ask how to use ORIVANE Forge.");\n'+
      '  run.step("Checked the request locally");conversation.push({role:"assistant",content:note});saveMemory();finalRow=addMessage("assistant",note);chatNote.textContent="Offline preview · No model request sent";return note;\n }\n'+marker;
    });
    js=js.replaceAll('location.assign("./developer.html#agent")','window.orivaneOfflineNotice()')
      .replace("const imagePrompt=withAttachment?null:orivaneImagePrompt(value);","const imagePrompt=null;");
   }
   if(file==="./modeling/host.js")js="globalThis.Orivane3DHost={open:window.orivaneOfflineNotice,prepare:async()=>null};";
   return embed(js,file);
 })
 .replace(/<\/body><\/html>\s*$/i,()=>embed("("+controls+")();","preview-controls")+"</body></html>");
assert.ok(html.includes('id="odStyle"')&&html.includes('data-part="preview-controls"'));
assert.ok(html.includes(policy));
assert.doesNotMatch(html,/<script\s+src=|<link[^>]*rel="stylesheet"|@import\s|fonts\.googleapis\.com|&family=Space\+Grotesk/i);
const scripts=[...html.matchAll(/<script data-part="([^"]+)">([\s\S]*?)<\/script>/g)];
for(const [,file,js] of scripts)new vm.Script(js,{filename:file});
new vm.Script(scripts.map(m=>m[2]).join("\n;\n"),{filename:"all-preview-scripts"});
fs.writeFileSync(out,html);
console.log("Built",path.basename(out),scripts.length,"inline scripts",Buffer.byteLength(html),"bytes.");
