/* A code block owns its original string. Labels, wrap settings and colors never enter the clipboard. */
(function(root){
"use strict";
const languages={
 js:"JavaScript",javascript:"JavaScript",jsx:"JSX",ts:"TypeScript",typescript:"TypeScript",tsx:"TSX",
 py:"Python",python:"Python",html:"HTML",htm:"HTML",css:"CSS",json:"JSON",xml:"XML",svg:"SVG",
 sh:"Shell",bash:"Bash",shell:"Shell",ps1:"PowerShell",powershell:"PowerShell",lua:"Lua",luau:"Luau",
 cpp:"C++","c++":"C++",cs:"C#","c#":"C#",csharp:"C#",rs:"Rust",go:"Go",java:"Java",sql:"SQL",
 rb:"Ruby",md:"Markdown",txt:"Text",text:"Text",yml:"YAML",php:"PHP","orivane-ui":"HTML"
};
// Some models put the file directive on its own line immediately after
// a language tag. Accept it only for the matching type, never inside text.
function normalizeFiles(text){
 if(!/file:/i.test(text))return text;
 return text.replace(/^([ \t]*\x60{3})([\w+#-]+)[ \t]*\r?\n[ \t]*file:[ \t]*([A-Za-z0-9._/-]+)[ \t]*(?=\r?\n)/gim,
  (all,open,language,path)=>{
   const lang=language.toLowerCase(),ext=path.split(".").at(-1).toLowerCase();
   if(!path.includes(".")||/^(?:text|txt|md|markdown|orivane-ui|orivane-actions|orivane-chart)$/.test(lang))return all;
   if(!Object.hasOwn(languages,lang)||!Object.hasOwn(languages,ext)||languages[lang]!==languages[ext])return all;
   return open+"file:"+path;
  });
}
function fence(line){
 const m=/^[ \t]*(\x60{3,}|~{3,})[ \t]*(?:file:([A-Za-z0-9._/-]+)|([\w.+#-]*))(?:[ \t]+[^\x60]*)?[ \t]*$/.exec(line);
 if(!m)return null;
 const path=m[2]||"",language=(path?path.split(".").pop():m[3]||"").toLowerCase();
 return {marker:m[1],path,language};
}
const closes=(line,marker)=>line.trim().startsWith(marker)&&/^(?:\x60+|~+)$/.test(line.trim());
const node=(tag,cls="",value)=>{
 const n=document.createElement(tag);if(cls)n.className=cls;if(value!=null)n.textContent=value;return n;
};
const paths={
 code:"m7 6-5 6 5 6m10-12 5 6-5 6M14 4l-4 16",
 copy:"M9 8h10a2 2 0 0 1 2 2v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1ZM15 5V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h1",
 wrap:"M3 5h18M3 11h14a4 4 0 0 1 0 8h-4m3-3-3 3 3 3M3 17h5",
 download:"M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",down:"m6 9 6 6 6-6",ok:"m4 12 5 5L20 6"
};
function icon(kind){
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");
 const path=document.createElementNS(svg.namespaceURI,"path");path.setAttribute("d",paths[kind]);svg.append(path);return svg;
}
function control(kind,label,action,caption){
 const b=node("button","oc-"+kind);b.type="button";b.title=label;b.setAttribute("aria-label",label);b.append(icon(kind));
 if(caption)b.append(node("span","",caption));
 b.addEventListener("click",action);return b;
}
const highlight=/\/\*[\s\S]*?(?:\*\/|$)|<!--[\s\S]*?(?:-->|$)|\/\/[^\n]*|(?:^|(?<=\s))(?:#|--)[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\x60(?:\\.|[^\x60\\])*\x60|\b(?:async|await|break|case|catch|class|const|continue|def|do|else|elseif|end|enum|export|extends|false|finally|for|from|function|if|import|in|interface|let|local|new|null|of|private|public|return|static|switch|then|this|throw|true|try|type|undefined|var|void|while|yield|and|or|not|nil|None|True|False)\b|\b(?:0x[\da-fA-F]+|\d+(?:\.\d+)?)\b|\b[a-zA-Z_$][\w$]*(?=\s*\()|<\/?[a-zA-Z][\w:-]*/gm;
function color(code,source,language){
 if(source.length>60000||/^(txt|text|md|markdown)$/.test(language)){code.textContent=source;return;}
 const fragment=document.createDocumentFragment();let offset=0,tokens=0;
 for(const match of source.matchAll(highlight)){
  if(++tokens>3200)break;
  const word=match[0],start=match.index;
  const type=/^(?:\/[/*]|#|--|<!--)/.test(word)?"note":/^['"\x60]/.test(word)?"str":
    /^\d/.test(word)?"num":/^\s*\(/.test(source.slice(start+word.length,start+word.length+12))&&!/^(if|for|while|switch|catch)$/.test(word)?"call":"key";
  if(offset<start)fragment.append(source.slice(offset,start));
  fragment.append(node("span","oc-"+type,word));offset=start+word.length;
 }
 fragment.append(source.slice(offset));code.replaceChildren(fragment);
}
async function clipboard(text){
 try{await navigator.clipboard.writeText(text);return true;}catch{}
 // Older WebViews may only support copying a selection during a tap.
 const box=node("textarea"),back=document.activeElement;
 box.value=text;box.readOnly=true;box.style.cssText="position:fixed;left:-9999px;top:0;opacity:0";
 try{
  document.body.append(box);box.select();box.setSelectionRange(0,text.length);
  return !!document.execCommand?.("copy");
 }catch{return false;}finally{box.remove();back?.focus?.({preventScroll:true});}
}
function card(host,info,source,{stream=false,download,warning=""}={}){
 const label=info.path||(Object.hasOwn(languages,info.language)?languages[info.language]:info.language)||"Code";
 const shell=node("section","oc-card"),bar=node("div","orivane-code-tools oc-bar"),name=node("strong","oc-name",label);
 const pre=node("pre"),code=node("code"),footer=node("div","oc-foot"),count=node("span","oc-count");
 shell.setAttribute("aria-label",label+" code");name.title=label;pre.tabIndex=0;
 pre.setAttribute("aria-label",label+" source");code.dataset.language=info.language;
 let expanded=false,copiedTimer,raw=source,lineCount=1,full=true;
 const setWrap=on=>{shell.classList.toggle("oc-wrap-on",on);wrap.setAttribute("aria-pressed",String(on));};
 const wrap=control("wrap","Wrap lines",()=>setWrap(!shell.classList.contains("oc-wrap-on")));
 setWrap(root.matchMedia?.("(max-width: 700px)")?.matches??true);
 const copy=control("copy","Copy code",async()=>{
  const copied=await clipboard(raw);
  if(!copied){
   if(!full)showAll(true);
   const range=document.createRange();range.selectNodeContents(code);
   const selection=root.getSelection();selection?.removeAllRanges();selection?.addRange(range);
  }
  clearTimeout(copiedTimer);
  const title=copied?"Copied":"Selected";
  copy.setAttribute("aria-label",copied?"Copied":"Code selected. Use your device’s Copy command.");
  copy.replaceChildren(icon(copied?"ok":"copy"),node("span","",title));
  copiedTimer=setTimeout(()=>{copy.setAttribute("aria-label","Copy code");copy.replaceChildren(icon("copy"),node("span","","Copy"));},1600);
 },"Copy");
 copy.setAttribute("aria-live","polite");
 bar.append(icon("code"),name);
 if(download){
  const save=control("download","Download file",download);
  save.dataset.orivaneLabel="Download file";bar.append(save);
 }
 bar.append(wrap,copy);
 const more=control("down","Show all lines",()=>showAll(!expanded),"Show all");
 function showAll(open){
  expanded=open;shell.classList.toggle("oc-expanded",open);
  const label=open?"Collapse":"Show all";
  more.lastChild.textContent=label;more.title=open?"Collapse code":"Show all lines";more.setAttribute("aria-label",open?"Collapse code":"Show all "+lineCount+" lines");
  more.setAttribute("aria-expanded",String(open));pre.scrollTop=0;
  if(!full){color(code,raw,info.language);full=true;}
 }
 function update(value){
  const added=value.length>=raw.length&&value.startsWith(raw)?value.slice(raw.length):value;
  if(added===value)lineCount=1;
  for(let i=0;i<added.length;i++)if(added.charCodeAt(i)===10)lineCount++;
  raw=value;
  const n=Math.max(1,lineCount-(raw.endsWith("\n")?1:0));
  const liveLabel=stream?"Writing · ":warning?warning+" · ":"";
  const meta=liveLabel+n+(n===1?" line":" lines");
  if(count.textContent!==meta)count.textContent=meta;
  if(stream){
   const tail=value.slice(-1400).split("\n").slice(-8).join("\n");
   code.textContent=tail;full=tail===raw;
  }else{
   const compact=n>9||value.length>440;
   if(compact){
    const sample=value.slice(0,800).split("\n").slice(0,9).join("\n");
    full=sample===value;color(code,sample,info.language);
    shell.classList.add("oc-compact");footer.append(more);
    more.setAttribute("aria-expanded","false");more.setAttribute("aria-label","Show all "+n+" lines");
   }else color(code,value,info.language);
  }
  return n;
 }
 pre.append(code);footer.append(count);shell.append(bar,pre,footer);
 if(stream)shell.classList.add("oc-writing");
 if(warning){count.title=warning;shell.classList.add("oc-warning");}
 raw="";update(source);host.append(shell);
 return {update,shell};
}

// Retain the active card between frames. Only the tail changes as code arrives.
const previews=new WeakMap();
function preview(host,text,prose){
 const header=/^[ \t]*(?:\x60{3,}|~{3,})[^\n]*\n/gm;
 let state=previews.get(host);
 if(!state||!text.startsWith(state.previous)){
  if(!header.test(text))return null;
  host.replaceChildren();state={position:0,previous:"",active:null};previews.set(host,state);
 }
 state.previous=text;
 const writeProse=value=>{if(value.trim()){const box=node("div","oc-prose");prose(box,value.trim());host.append(box);return box;}};
 state.after?.remove();state.after=null;
 while(true){
  if(!state.active){
   header.lastIndex=state.position;
   const hit=header.exec(text);
   if(!hit){state.after=writeProse(text.slice(state.position));return {writing:false};}
   const info=fence(hit[0].slice(0,-1).trimEnd());
   if(!info||/^(orivane-actions|orivane-chart)$/.test(info.language)){previews.delete(host);return null;}
   writeProse(text.slice(state.position,hit.index));
   state.position=header.lastIndex;
   state.active={...card(host,info,"",{stream:true}),info};
  }
  const body=text.slice(state.position),end=/^[ \t]*(?:\x60{3,}|~{3,})[ \t]*$/gm;
  let m;
  while((m=end.exec(body))&&!closes(m[0],state.active.info.marker)){}
  if(!m){
   const lines=state.active.update(body.replace(/(^|\n)[ \t]*(?:\x60{1,2}|~{1,2})$/,"$1"));
   return {writing:true,lines};
  }
  const value=body.slice(0,m.index).replace(/\n$/,"");
  state.active.update(value);
  state.active.shell.classList.remove("oc-writing");
  const count=state.active.shell.querySelector(".oc-count");
  count.textContent=count.textContent.replace(/^Writing · /,"");
  state.position+=end.lastIndex;state.active=null;
 }
}
root.OrivaneReplies={card,fence,closes,preview,normalizeFiles};
})(globalThis);
