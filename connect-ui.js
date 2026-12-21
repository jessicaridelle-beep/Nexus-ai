(function(root){
"use strict";
const u=root.OrivaneDesk.tools,{el,field,group,inputBox,select,read,write,intro,download,draft,notice}=u;
const C=root.OrivaneConnect,P=root.OrivaneProjects;
const muted=t=>el("p","od-muted",t),heading=t=>el("h3","od-label",t),panel=(...nodes)=>{const box=el("section","od-card");box.append(...nodes);return box;};
function action(label,fn,icon="",primary=false){
 const b=u.button(label,async()=>{
  b.disabled=true;notice("");
  try{await fn();}catch(e){if(b.isConnected)notice(e.message||"Action cancelled.");}
  finally{b.disabled=false;}
 },icon,primary?"od-btn od-primary":"od-btn");
 return b;
}
function link(text,url){
 const a=el("a","od-link",text);a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a;
}
function tile(label,desc,icon,fn){
 const b=action("",fn,icon);b.className="od-tile";
 const s=el("span");s.append(el("strong","",label),el("small","",desc));b.append(s,u.icon("forward"));return b;
}
const open=id=>()=>u.open(id);
const publicMCP="https://orivane-mcp.jessicaridelle.workers.dev/mcp";
// Only open a known panel on an initial visit. Links never carry tool arguments.
const destinations=new Set(["hub","speed","overdrive","personality","council","arena","collective","builder",
 "vision","connect","chatgpt","mcp","github","servers","workflow","creative","plugins-local","permissions",
 "genesis","dream","world","observatory"]);
document.addEventListener("DOMContentLoaded",()=>{
 const id=/^#workspace=([a-z-]+)$/.exec(location.hash)?.[1];
 if(destinations.has(id)&&!document.getElementById("previewStrip")&&!document.querySelector("dialog[open]"))u.open(id);
},{once:true});
u.register("connect","Connect",v=>{
 const cards=el("div","od-grid");
 for(const [name,what,icon,id] of [
  ["ChatGPT & MCP","Copy the server URL or try the three public tools","spark","chatgpt"],
  ["GitHub","Public repos, issues, commits and pull requests","folder","github"],
  ["MCP client","Discover a server and inspect a read-only tool","globe","mcp"],
  ["Model servers","Connect a PC or a second inference server","bolt","servers"],
  ["Creative Connect","Blender scene exchange, palettes and KIO","box","creative"],
  ["Plugin marketplace","Install local tools or make your own","grid","plugins-local"],
  ["Workflow builder","Chain installed tools on this device","forward","workflow"],
  ["Permission center","Review grants and stop connections","tune","permissions"],
  ["Existing plugins","Open the original plugin manager","panel","legacy"]
 ])cards.append(tile(name,what,icon,id==="legacy"?()=>{u.close();document.getElementById("pluginsOpen")?.click();}:open(id)));
 v.append(intro("Your connections","Network tools ask before connecting. Credentials and private keys don’t belong in these fields."),cards,
  group(link("ChatGPT setup","https://orivane-mcp.jessicaridelle.workers.dev/"),link("Connect guide","https://github.com/jessicaridelle-beep/Nexus-ai/blob/main/CONNECT.md")));
});
u.register("chatgpt","ChatGPT & MCP",v=>{
 const address=inputBox(publicMCP,300);
 address.readOnly=true;address.onclick=()=>address.select();
 const copy=action("Copy URL",async()=>{
  try{await navigator.clipboard.writeText(publicMCP);notice("Server URL copied.");}
  catch{address.focus();address.select();notice("The URL is selected. Use your device’s Copy command.");}
 },"",true);
 const example=(name,summary,tool,args)=>tile(name,summary,"forward",()=>u.open("mcp",{tool,args}));
 const cards=el("div","od-grid");
 cards.append(example("Feature guides","Look up Arena in the feature guide","orivane_features",{query:"Arena"}),
  example("Workspace links","Get a link to Forge Projects","orivane_workspaces",{workspace:"builder"}),
  example("Test totals","Check the latest published results","orivane_test_totals",{}));
 v.append(intro("Connect ORIVANE to ChatGPT","The public server can read feature guides, workspace links and test totals. It has no access to files, chats or accounts."),
  panel(field("Server URL",address),group(copy,link("ChatGPT Plugins","https://chatgpt.com/plugins"),link("Open ChatGPT","https://chatgpt.com/")),
   muted("On ChatGPT’s website, choose + → Add custom MCP server if available. Paste the URL, choose No authentication and review the tools before installing. In a new chat, select @ORIVANE.")),
  heading("Try a tool here"),muted("Choose an example to list the tools. You can edit the arguments before approving the call."),cards,
  group(action("Connections",open("connect")),action("Permissions",open("permissions"))));
});
u.register("permissions","Permission center",v=>{
 const list=el("div","od-stack"),events=el("div","od-log");
 function refresh(){
  list.replaceChildren();events.replaceChildren();
  for(const key of C.grants.keys())list.append(panel(el("strong","",key),group(action("Revoke",()=>{C.revoke(key);refresh();}))));
  if(!C.grants.size)list.append(muted("No active Connect permissions."));
  for(const entry of C.log)events.append(group(el("time","",new Date(entry.at).toLocaleTimeString()),el("span","",entry.action+" · "+entry.detail)));
 }
 refresh();
 v.append(intro("This tab","GitHub access is public and read-only. Each MCP tool or server generation needs a separate confirmation. The activity log omits arguments, responses and file contents."),
  list,group(action("Disconnect all",()=>{C.disconnect();refresh();},"stop",true),action("Clear activity",()=>{C.log.length=0;refresh();})),
  heading("Recent access"),events,muted("Disconnect stops Connect requests and the current chat. It leaves local projects and your regular AI backend settings in place."));
});
u.register("github","GitHub Connect",v=>{
 const repo=inputBox("jessicaridelle-beep/Nexus-ai",140),part=select([["tree","Files"],["commits","Commits"],["issues","Issues"],["pulls","Pull requests"]],"tree");
 const items=el("div","od-stack"),summary=muted(""),controller=new AbortController(),chosen=new Map(),add=action("Import selected into Forge",()=>{
  if(!chosen.size)throw Error("Select at least one source file.");
  if(root.OrivaneForge.importFiles(chosen,repo.value.split("/").pop()))u.open("builder");
 },"code",true);
 const update=()=>{add.disabled=!chosen.size;add.querySelector("span").textContent="Open in Forge · "+chosen.size;};
 const reset=()=>{chosen.clear();items.replaceChildren();summary.textContent="";update();};
 repo.oninput=part.onchange=reset;update();
 const load=action("Read repository",async()=>{
  reset();const name=repo.value.trim(),view=part.value;
  summary.textContent="Reading public information…";
  const data=await C.github(name,view,null,controller.signal);
  if(name!==repo.value.trim()||view!==part.value||controller.signal.aborted)return;
  if(view!=="tree"){
   summary.textContent=data.length+" recent entries";
   for(const item of data)items.append(link(item.title,item.url));return;
  }
  summary.textContent=data.files.length+" supported files"+(data.truncated?" · Incomplete tree":"")+" · Select up to 80 files";
  const search=inputBox("",90),results=el("div","od-log");search.placeholder="Filter by path";
  const render=()=>{
   results.replaceChildren();
   for(const path of data.files.filter(p=>p.toLowerCase().includes(search.value.toLowerCase())).slice(0,100)){
    const row=u.check(path,chosen.has(path)),box=row.firstChild;
    box.onchange=async()=>{
     if(!box.checked)chosen.delete(path);
     else{
      box.disabled=true;
      try{
       const content=await C.github(name,"file",path,controller.signal);
       if(!row.isConnected||controller.signal.aborted)return;
       P.validate(new Map(chosen).set(path,content));chosen.set(path,content);
      }catch(e){box.checked=false;if(row.isConnected)notice(e.message);}
      finally{box.disabled=false;}
     }
     update();
    };results.append(row);
   }
  };
  search.oninput=render;render();items.append(search,results);
 },"globe",true);
 v.append(intro("Browse public code","Files stay in this tab until you save or share them. Imports open as text. Use a pull request link to review changes on GitHub."),group(field("Owner / repository",repo),field("Show",part),load),group(add,action("Permissions",open("permissions"))),summary,items);
 return ()=>controller.abort();
});
function showPublicResult(out,name,result){
 const data=result.structuredContent;
 if(result.isError||!data){out.append(muted("No result was available. Try again later."));return;}
 if(name==="orivane_test_totals"){
  const rows=[["Code",data.code],["Browser",data.browser]].map(([label,n])=>{
   if(![n?.passed,n?.failed,n?.skipped].every(v=>Number.isSafeInteger(v)&&v>=0))throw Error("Invalid test totals.");
   const state=n.status==="not_run"?"No run":n.status==="unavailable"?"Unavailable":
    n.passed+" passed · "+n.failed+" failed · "+n.skipped+" skipped";
   return panel(el("strong","",label+" checks"),muted(state));
  });
  const grid=el("div","od-grid");grid.append(...rows);
  out.append(heading("Published tests"),grid,muted("Report from "+new Date(data.reportedAt).toLocaleString()));
  return;
 }
 const features=name==="orivane_features",items=features?data.features:data.workspaces;
 if(!Array.isArray(items))throw Error("Unexpected reply.");
 if(!items.length){out.append(muted("No matches. Try a shorter keyword."));return;}
 for(const item of items.slice(0,30)){
  const id=features?item?.workspace:item?.id;
  if(!destinations.has(id))continue;
  const title=String(features?item.name:item.title).slice(0,90);
  const card=panel(el("strong","",title));
  if(features)card.append(muted(String(item.steps).slice(0,500)));
  // Compose first-party links locally. A tool response can never choose a hostname.
  card.append(group(link(features?"Open workspace":"Open "+title,
   "https://jessicaridelle-beep.github.io/Nexus-ai/#workspace="+id)));
  out.append(card);
 }
 if(features&&Number.isInteger(data.nextOffset))out.append(muted("To see more, set offset to "+data.nextOffset+" in the arguments."));
}
u.register("mcp","MCP client",(v,ui,example)=>{
 const address=inputBox(example?publicMCP:"",300),revision=select(["2025-11-25","2025-06-18","2026-07-28"],"2025-11-25"),list=el("div","od-stack");
 address.placeholder="https://your-server.example/mcp";
 const load=action("List tools",async()=>{
  list.replaceChildren();const url=address.value,rev=revision.value;
  const session=await C.connectMCP(url,rev);
  if(!list.isConnected||url!==address.value||rev!==revision.value)return;
  if(!session.tools.length)return list.append(muted("This server didn’t list any tools."));
  const preset=url===publicMCP&&session.tools.some(t=>t.name===example?.tool)?example:null;
  const tool=select(session.tools.map(t=>t.name),preset?.tool||session.tools[0].name);
  const details=el("pre","od-output"),args=inputBox("{}",4000,true),out=el("div","od-stack"),schema=el("details");
  out.setAttribute("aria-live","polite");schema.append(el("summary","","Tool description and input format"),details);
  schema.open=url!==publicMCP;
  const invoke=action("Review and call",async()=>{
   const selected=tool.value,raw=args.value;out.textContent="Waiting for a reply…";
   try{
    const r=await session.invoke(selected,raw);
    if(!out.isConnected||tool.value!==selected||args.value!==raw)return;
    const rawResult=el("pre","od-output",C.pretty(r).slice(0,16000));
    out.replaceChildren();
    if(url===publicMCP){
     showPublicResult(out,selected,r);
     const extra=el("details");extra.append(el("summary","","View JSON response"),rawResult);out.append(extra);
     out.scrollIntoView({block:"nearest"});
    }else out.append(rawResult);
   }catch(e){out.textContent="";throw e;}
  },"forward",true);
  tool.onchange=()=>{
   const value=session.tools.find(t=>t.name===tool.value);
   invoke.disabled=value.annotations?.readOnlyHint!==true||value.annotations?.destructiveHint===true;
   details.textContent=(invoke.disabled?"Inspection only\n":"")+String(value.description||"").slice(0,650)+"\n"+C.pretty(value.inputSchema||{}).slice(0,3000);
   args.value=preset&&preset.tool===tool.value?C.pretty(preset.args):"{}";
   out.textContent="";
  };tool.onchange();
  args.oninput=()=>{out.textContent="";};
  list.append(field("Remote tool",tool),schema,field("JSON arguments",args),group(invoke),out);
 },"globe",true);
 address.oninput=revision.onchange=()=>list.replaceChildren();
 v.append(intro("Connect a trusted tool server","Requires browser access to the endpoint and exposed session headers. Only use services you trust. Server descriptions and read-only hints are self-reported. No background tool calls."),
 group(field("Streamable HTTP endpoint",address),field("Protocol",revision)),group(load,action("ChatGPT & MCP",open("chatgpt")),action("Manage access",open("permissions"))),list);
 if(example)load.click();
});
u.register("servers","Distributed Server Connect",v=>{
 const address=inputBox("http://127.0.0.1:8080/v1",300),prompt=inputBox("",5500,true),out=el("pre","od-output"),pool=el("div","od-stack"),pick=select([],""),control=new AbortController();
 const refresh=()=>{
  pool.replaceChildren();pick.replaceChildren(new Option("Automatic · least busy","auto"));
  C.servers.forEach((s,i)=>{
   if(!s.active)return;
   const models=select(s.models,s.model);models.onchange=()=>s.model=models.value;
   pick.add(new Option(s.url,String(i)));
   pool.append(panel(el("strong","",s.url),group(field("Model",models),muted(Math.round(s.latency)+" ms · last response · "+s.jobs+" active"))));
  });
 };
 refresh();
 const add=action("Connect",async()=>{await C.attachServer(address.value,control.signal);refresh();},"globe",true);
 const send=action("Send once",async()=>{
  const server=pick.value==="auto"?C.choose():C.servers[+pick.value];
  out.textContent="Waiting for server…";
  try{
   const r=await C.generate(prompt.value,control.signal,server);
   out.textContent=r.model+" · "+Math.round(r.ms)+" ms"+(r.tokens?" · "+r.tokens+" tokens":"")+"\n\n"+r.reply;
  }catch(e){out.textContent="";throw e;}finally{refresh();}
 },"forward",true);
 v.append(intro("Use your own models","Add up to four trusted OpenAI-compatible endpoints. Each run sends only the visible prompt. Automatic routing chooses the fewest active jobs, then the fastest recent response."),
 group(field("Model API",address),add),group(action("Permissions",open("permissions")),link("PC launcher","./orivane-local.py")),pool,
 field("Destination",pick),field("One-off prompt",prompt),group(send,action("Open Council",open("council"))),out,
 muted("The PC launcher supports a draft model and GPU splitting. Browser and server must both permit the connection."));
 return ()=>control.abort();
});
const saved=()=>read("local-tools",[]).filter(t=>t&&typeof t.name==="string"&&Array.isArray(t.steps));
u.register("plugins-local","Plugin marketplace",v=>{
 const catalog=el("div","od-grid"),installed=el("div","od-stack");
 function install(name,steps){
  if(!name||name.length>60||!steps.length||steps.length>12||!steps.every(s=>Object.values(C.catalog).flat().includes(s)))throw Error("Choose a name and at least one supported step.");
  const list=saved();if(list.length>=30)throw Error("Remove a plugin to make room.");
  if(list.some(x=>x.name===name))throw Error("A plugin with this name is already installed.");
  if(write("local-tools",[...list,{name,steps}])){C.audit("Installed locally",name);draw();}
 }
 function draw(){
  catalog.replaceChildren();installed.replaceChildren();
  for(const [name,steps] of Object.entries(C.catalog)){
   const active=saved().some(t=>t.name===name);
   const item=tile(name,active?"Installed":steps.join(" → ")+" · Install",active?"check":"plus",()=>install(name,steps));
   item.disabled=active;catalog.append(item);
  }
  for(const t of saved())installed.append(group(el("strong","",t.name),muted(t.steps.join(" → ")),action("Export",()=>download("tool.json",t)),action("Remove",()=>{
   if(write("local-tools",saved().filter(x=>x.name!==t.name)))draw();
  })));
 }
 draw();
 const creator=inputBox("",60),steps=select([...new Set(Object.values(C.catalog).flat())],"trim"),preview=muted(""),parts=[];
 const file=el("input");file.type="file";file.accept=".json";
 file.onchange=async()=>{try{
  const f=file.files[0];if(!f||f.size>4096)throw Error("Choose a plugin JSON file up to 4 KB.");
  const data=JSON.parse(await f.text());
  if(typeof data.name!=="string"||!Array.isArray(data.steps))throw Error("Invalid plugin.");
  if(confirm("Install "+data.name+" with the following local steps?\n"+data.steps.join(" → ")))install(data.name,data.steps);
 }catch(e){notice(e.message);}finally{file.value="";}};
 v.append(intro("Local tools","Choose a text tool or combine approved steps. These plugins can only transform the text you give them. They cannot run scripts or make network requests."),catalog,
 heading("Installed"),installed,group(action("Open workflow builder",open("workflow"),"forward",true)),heading("Plugin creator"),
 group(field("Name",creator),field("Operation",steps),action("Add step",()=>{if(parts.length<12)parts.push(steps.value);preview.textContent=parts.join(" → ");})),
 preview,group(action("Undo",()=>{parts.pop();preview.textContent=parts.join(" → ");}),action("Save plugin",()=>install(creator.value.trim(),[...parts]),"check",true)),field("Import JSON",file));
});
u.register("workflow","Workflow builder",v=>{
 const options=[...Object.entries(C.catalog).map(([name,steps])=>({name,steps})),...saved().filter(x=>!Object.hasOwn(C.catalog,x.name))];
 const choice=select(options.map(x=>x.name),options[0].name),text=inputBox("",30000,true),out=inputBox("",50000,true),preview=muted("");
 const list=read("pipeline",[]).filter(n=>options.some(x=>x.name===n)).slice(0,12);
 const draw=()=>preview.textContent=list.join(" → ")||"Add a tool above to start.";
 draw();out.readOnly=true;
 v.append(intro("Chain text tools","The sequence saves on this device. Input and output remain in the open workspace."),group(choice,action("Add",()=>{if(list.length<12)list.push(choice.value);draw();},"plus"),action("Undo",()=>{list.pop();draw();}),action("Save sequence",()=>{if(write("pipeline",list))notice("Saved locally.");})),preview,
 field("Input",text),group(action("Run locally",()=>{
  out.value=C.apply(text.value,list.flatMap(name=>options.find(x=>x.name===name).steps));C.audit("Workflow",list.length+" tools");
 },"forward",true),action("Plugin creator",open("plugins-local"))),field("Output",out),group(action("Download",()=>download("output.txt",out.value,"text/plain")),action("Copy to chat draft",()=>{if(out.value.length>5500)throw Error("Shorten the result before drafting.");draft(out.value);})));
});
u.register("creative","Creative Connect",v=>{
 const color=el("input");color.type="color";color.value="#fab451";
 const shape=select(["Cube","Sphere","Cylinder","Plane"],"Cube"),label=inputBox("Object",40),objects=[],summary=muted(""),swatches=el("div","od-palette"),palette=[];
 function draw(){
  swatches.replaceChildren();
  for(const hex of palette){
   const b=action(hex,()=>{color.value=hex;});b.style.borderLeft="18px solid "+hex;swatches.append(b);
  }
  summary.textContent=objects.map(x=>x.name+" · "+x.type+" · "+x.color).join("  /  ")||"Add a shape to create a scene.";
 }
 draw();
 v.append(intro("Share a palette or a scene","Choose colors, then add shapes to a row. The Blender importer reads a data file and adds objects to a new collection. It leaves existing objects in place."),
 group(field("Color",color),action("Add color",()=>{if(palette.length<16&&!palette.includes(color.value))palette.push(color.value);draw();}),
 action("Export CSS",()=>{if(!palette.length)throw Error("Add a color first.");download("palette.css",":root {\n"+palette.map((hex,i)=>"  --color-"+(i+1)+": "+hex+";").join("\n")+"\n}","text/css");})),swatches,
 heading("Blender Connect"),group(field("Name",label),field("Shape",shape),action("Add object",()=>{
  if(objects.length>=24)throw Error("Limit of 24 objects.");
  objects.push({name:P.cleanName(label.value),type:shape.value,color:color.value,x:objects.length*3});draw();
 })),summary,group(action("Undo",()=>{objects.pop();draw();}),action("Export Blender scene",()=>{
  if(!objects.length)throw Error("Add a shape first.");download("scene.orivane.json",{format:"orivane-shapes-1",objects});
 },"box",true),link("Blender importer","./blender-import.py")),heading("Other creative tools"),
 group(link("KIO Voice","./voice/"),action("3D Studio",()=>{u.close();root.Orivane3DHost.open();}),action("Vision",open("vision"))));
});
})(globalThis);
