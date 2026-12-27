/* ORIVANE Agent: validated, explicit local workspace actions, no arbitrary execution. */
(function(root){
"use strict";
const deskViews=[
 ["city","Agent Studio","Describe a city, play the route, run checks and export the project."],
 ["connect","Connect","Choose a connection and review the permission before sharing any data."],
 ["observatory","Observatory","Measure response time, inspect service status and check the latest deployment report."],
 ["council","Council","Choose independent reviewers and check their conclusions."],
 ["collective","Collective","Combine proposals from several specialist roles."],
 ["builder","Forge Projects","Import source or create a starter and test the web preview."],
 ["speed","Chat speed","Set a coding model or adjust Fast mode."],
 ["arena","Arena","Compare two replies to the same prompt."],
 ["world","World","Explore a simulation and export results."],
 ["dream","Dream","Choose a topic and schedule local creative prompts."],
 ["forge", "Forge", "Start with the example, edit the HTML and select Preview. Save a version on this device or download the tool."],
 ["vision", "Vision", "Choose a recording, then step through frames or scan for changes. You can attach one still to a message."],
 ["lab", "Evolution Lab", "Explore synthetic chat tests and filter the results by category."],
 ["overdrive", "Overdrive", "Set a request limit and a time limit, then arm the next text reply."],
 ["personality", "Personality Studio", "Choose a voice or test a custom phrase and reply."],
 ["genesis", "Genesis", "Create a specialist for your next message with an objective and optional notes."],
 ["vault", "Knowledge Vault", "Save private reference notes here. Select a note to attach it to the next message."],
 ["timeline", "Timeline", "Pick an earlier reply to start a separate conversation."],
 ["dna", "DNA", "Choose an earlier version of your chat preferences to restore it."],
 ["handoff", "Team handoff", "Exchange a project brief and feedback with a teammate using a review file."],
 ["hub", "Workspaces", "Search all the tools available in ORIVANE."]
];
const views=[...deskViews.map(v=>v[0]),"dashboard","projects","images","gif","plugins","canvas","settings","code","models","modeling","engine","native","memory","automation","operations","video","voice","research","study","help"];
const shapes=["cube","sphere","cylinder","cone","plane","torus","pyramid"];
const effects=["matte","metal","glow","wireframe","glass"];
const numeric=["x","y","z","rx","rot","rz","sx","sy","sz","taper","twist","strength"];
const pose=["x","y","z","rx","rot","rz","sx","sy","sz"];
const key="orivane-agent-pending-v1";
const finite=(x,a,b)=>typeof x==="number"&&Number.isFinite(x)&&x>=a&&x<=b;
const plain=x=>x&&typeof x==="object"&&!Array.isArray(x);
const safePath=x=>typeof x==="string"&&x.length<=100&&x.split("/").every(p=>/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(p)&&p!=="."&&p!==".."&&!["constructor","prototype","__proto__"].includes(p));
const identifier=x=>typeof x==="string"&&x.length>0&&x.length<=100;
function mesh(m){if(!plain(m)||!Array.isArray(m.v)||m.v.length<3||m.v.length>4000||!m.v.every(p=>Array.isArray(p)&&p.length===3&&p.every(n=>finite(n,-1000,1000)))||!Array.isArray(m.f)||m.f.length<1||m.f.length>3000||!m.f.every(f=>Array.isArray(f)&&f.length>=3&&f.length<=64&&f.every(i=>Number.isInteger(i)&&i>=0&&i<m.v.length)))throw Error("Invalid mesh geometry");return {v:m.v.map(p=>p.slice()),f:m.f.map(p=>p.slice())};}
function props(p){if(!plain(p))throw Error("Object properties required");const out={};for(const [k,v] of Object.entries(p)){if(numeric.includes(k)){const min=k.startsWith("s")&&k!=="strength"?.05:k==="strength"?0:k==="taper"?-.95:-1000;const max=k==="strength"?1:k==="taper"?.95:1000;if(!finite(v,min,max))throw Error("Invalid "+k);out[k]=v;}else if(k==="color"&&typeof v==="string"&&/^#[a-f0-9]{6}$/i.test(v))out[k]=v;else if(k==="effect"&&effects.includes(v))out[k]=v;else if(k==="name"&&identifier(v))out[k]=v;else if(["hidden","locked"].includes(k)&&typeof v==="boolean")out[k]=v;else throw Error("Unsupported property: "+k);}return out;}
function validate(plan){if(!plain(plan)||!Array.isArray(plan.actions)||!plan.actions.length||plan.actions.length>40)throw Error("Expected 1–40 actions");if(plan.actions.some(a=>a?.op==="scene3d")&&plan.actions.length!==1)throw Error("A 3D plan must be separate from other workspace actions");return {actions:plan.actions.map(a=>{if(!plain(a))throw Error("Invalid action");switch(a.op){
case "open":if(!views.includes(a.view))throw Error("Unknown view");return {op:a.op,view:a.view};
case "scene3d":if(!root.Orivane3DProtocol)throw Error("3D Studio is unavailable");return {op:a.op,steps:root.Orivane3DProtocol.validate(a.steps)};
case "write_file":if(!safePath(a.path)||typeof a.content!=="string"||a.content.length>100000)throw Error("Invalid file");return {op:a.op,path:a.path,content:a.content};
case "add_object":if(!shapes.includes(a.type)||!identifier(a.name))throw Error("Invalid object");return {op:a.op,type:a.type,name:a.name,props:props(a.props||{})};
case "add_mesh":if(!identifier(a.name))throw Error("Mesh name required");return {op:a.op,name:a.name,mesh:mesh(a.mesh),props:props(a.props||{})};
case "replace_mesh":if(!identifier(a.name))throw Error("Object name required");return {op:a.op,name:a.name,mesh:mesh(a.mesh)};
case "duplicate_object":if(!identifier(a.name)||!identifier(a.newName))throw Error("Object names required");return {op:a.op,name:a.name,newName:a.newName,props:props(a.props||{})};
case "delete_object":if(!identifier(a.name))throw Error("Object name required");return {op:a.op,name:a.name};
case "export_scene":return {op:a.op};
case "update_object":if(!identifier(a.name))throw Error("Object name required");return {op:a.op,name:a.name,props:props(a.props||{})};
case "keyframe":if(!identifier(a.name)||!finite(a.t,0,10))throw Error("Invalid keyframe");const p=props(a.props||{});if(Object.keys(p).some(k=>!pose.includes(k)))throw Error("Keyframes use transforms only");return {op:a.op,name:a.name,t:Math.round(a.t*10)/10,props:p};
default:throw Error("Unknown operation: "+a.op);
}})};}
function normalizeActionReply(raw){
 const lines=String(raw||"").replace(/\r\n?/g,"\n").split("\n"),out=[];
 let fenced=false;
 const tick=String.fromCharCode(96,96,96);
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(/^\s*\x60{3}/.test(line)){fenced=!fenced;out.push(line);continue;}
  if(!fenced&&/^\s*\[ORIVANE_ACTIONS\]/i.test(line)){
   let block=line.trim();
   while(!/\[\/ORIVANE_ACTIONS\]\s*$/i.test(block)&&i+1<lines.length&&block.length<=16000&&!/^\s*$/.test(lines[i+1]))block+="\n"+lines[++i];
   const m=block.match(/^\[ORIVANE_ACTIONS\]\s*([\s\S]*?)\s*\[\/ORIVANE_ACTIONS\]$/i);
   if(m&&m[1].length<=16000){try{const plan=validate(JSON.parse(m[1]));out.push("",tick+"orivane-actions",JSON.stringify(plan),tick,"");continue;}catch{}}
   out.push("An invalid workspace action was omitted. Please ask ORIVANE to try again.");continue;
  }
  out.push(line);
 }
 return out.join("\n");
}
function parseReply(raw){const lines=normalizeActionReply(raw).split("\n"),files=new Map(),plans=[];let incomplete=false,invalid=false;for(let i=0;i<lines.length;i++){let m=lines[i].match(/^\s*\x60{3}(?:file:([A-Za-z0-9._/-]+)|([\w+-]*))\s*$/);if(!m)continue;let lang=(m[2]||"").toLowerCase(),path=m[1];if(!path&&lang!=="orivane-actions"&&i>0){const prev=lines[i-1].trim().replace(/^\s*#{1,6}\s+/,"").replace(/^FILE:\s*/i,"").replace(/^[*\x60]+|[*\x60]+$/g,"");if(safePath(prev)&&/\.(html?|css|js|mjs|py|java|lua|cs|cpp|json|txt|md|svg)$/i.test(prev))path=prev;}
let parts=[];while(++i<lines.length&&!/^\s*\x60{3}\s*$/.test(lines[i]))parts.push(lines[i]);if(i>=lines.length){incomplete=true;break;}let content=parts.join("\n");if(lang==="orivane-actions"){try{plans.push(validate(JSON.parse(content)))}catch{invalid=true;}continue;}if(path){if(!safePath(path)||files.has(path)){invalid=true;continue;}files.set(path,content);}}
return {files,plans,incomplete,invalid};}
function apply(project,raw){const plan=validate(raw),next=JSON.parse(JSON.stringify(project));if(plan.actions.some(a=>a.op==="scene3d"))throw Error("Open this 3D plan from the main ORIVANE chat.");if(!plain(next.files)||!Array.isArray(next.objects))throw Error("Invalid workspace");let view=null,changed=0,exportScene=false;for(const a of plan.actions){if(a.op==="open"){view=a.view;continue;}if(a.op==="export_scene"){exportScene=true;continue;}if(a.op==="write_file"){Object.defineProperty(next.files,a.path,{value:a.content,enumerable:true,writable:true,configurable:true});changed++;continue;}if(a.op==="add_object"||a.op==="add_mesh"){if(next.objects.length>=200||next.objects.some(o=>o.name===a.name))throw Error("Object name exists or scene is full");const id=Math.max(0,...next.objects.map(o=>o.id))+1;next.objects.push({id,name:a.name,type:a.op==="add_mesh"?"mesh":a.type,...(a.op==="add_mesh"?{mesh:a.mesh}:{}),x:0,y:.5,z:0,sx:1,sy:1,sz:1,rx:0,rot:0,rz:0,taper:0,twist:0,color:"#8aa2c1",effect:"matte",strength:.55,keys:[],...a.props});changed++;continue;}
const matches=next.objects.filter(o=>o.name===a.name);if(matches.length!==1)throw Error("Object name must identify exactly one object: "+a.name);const o=matches[0];if(o.locked&&!(a.op==="update_object"&&Object.keys(a.props).every(k=>k==="locked"||k==="hidden")))throw Error("Unlock object first: "+a.name);
if(a.op==="delete_object"){next.objects=next.objects.filter(x=>x.id!==o.id);}else if(a.op==="duplicate_object"){if(next.objects.length>=200||next.objects.some(x=>x.name===a.newName))throw Error("Duplicate name or scene limit");next.objects.push({...JSON.parse(JSON.stringify(o)),id:Math.max(0,...next.objects.map(x=>x.id))+1,name:a.newName,...a.props});}else if(a.op==="replace_mesh"){o.mesh=a.mesh;}else if(a.op==="update_object")Object.assign(o,a.props);else if(a.op==="keyframe"){const k={t:a.t};for(const p of pose)k[p]=a.props[p]??o[p]??(p.startsWith("s")?1:0);o.keys=(o.keys||[]).filter(k=>k.t!==a.t);o.keys.push(k);o.keys.sort((a,b)=>a.t-b.t);}changed++;}
if(Object.keys(next.files).length>80)throw Error("File limit reached");return {project:next,view,changed,exportScene};}
function queue(plan){sessionStorage.setItem(key,JSON.stringify({plan:validate(plan),time:Date.now()}));}
function take(){const raw=sessionStorage.getItem(key);sessionStorage.removeItem(key);if(!raw)return null;const item=JSON.parse(raw);if(!finite(item.time,Date.now()-600000,Date.now()+1000))throw Error("Action plan expired");return validate(item.plan);}
const instruction="ORIVANE developer tools: For a requested complete runnable app/game/script, output COMPLETE named files in fenced file:path blocks, no ellipses or partial files. For small browser games prefer a single self-contained index.html. Do not claim execution or test success. To propose real workspace operations output exactly one fenced orivane-actions JSON object {\"actions\":[...]} using only: {\"op\":\"open\",\"view\":\"dashboard|projects|images|gif|plugins|canvas|settings|code|models|modeling|engine|native|memory|automation|operations|video|research|study|help\"}; {\"op\":\"write_file\",\"path\":\"main.py\",\"content\":\"complete file\"}; {\"op\":\"add_object\",\"type\":\"cube|sphere|cylinder|cone|plane|torus|pyramid\",\"name\":\"unique name\",\"props\":{\"x\":0,\"y\":1,\"z\":0,\"rx\":0,\"rot\":0,\"rz\":0,\"sx\":1,\"sy\":1,\"sz\":1,\"color\":\"#ff8800\",\"effect\":\"matte|metal|glow|wireframe|glass\",\"strength\":0.5,\"taper\":0,\"twist\":0}}; {\"op\":\"update_object\",\"name\":\"existing name\",\"props\":{...}}; {\"op\":\"keyframe\",\"name\":\"existing name\",\"t\":2,\"props\":{\"x\":2,\"rot\":90}}. Additional modeling ops: add_mesh with name, mesh {v:[[x,y,z],...],f:[[zero-based vertex indices],...]}, props; replace_mesh with name and mesh; duplicate_object with name,newName,props; delete_object with name; export_scene (writes scene.js with globalThis.ORIVANE_SCENE after all changes). Props may include hidden and locked booleans. For 3D games, use export_scene and reference scene.js before game scripts; the scene has objects with mesh (world vertices v and faces f), sourceMesh, transform, color, effect, strength, taper, twist and keys. Use existing object names, create custom meshes for detailed geometry, and do not claim a finished game without tested code. Include only needed properties. User must approve tool changes. Never propose arbitrary shell commands, privileged changes, or claim a native app launched. Native tool setup and local ML training require hardware and explicit local execution. For ordinary chat do not use action blocks.";
const codeInstruction="For a runnable project, provide complete files in fenced file:path blocks, including every dependency you create. Use a single index.html for a small browser game. Only propose changes. The user reviews files before opening them in Developer. Do not claim execution or test success.";
const studioCapability="ORIVANE 3D Studio is installed inside the main ORIVANE workspace. Open it with the Modeling launcher or an open action with view modeling. Start a message with 3D: to ask for actual scene edits in the new editor. Chat proposes validated edits for user approval. The older Developer model workspace and the separate ORIVANE video editor are still available. Avoid claiming work was executed before approval and verification.";
// Navigation may suggest one button. It never clicks, writes, or applies an edit.
function studioReply(input,turn=root.OrivaneChat?.interpret(input)){
 const raw=String(input||"").trim();
 if(raw.length>220 || turn && !turn.canSuggest)return null;
 const q=(turn?.query??raw.normalize("NFD").toLowerCase().replace(/\p{M}/gu,"").replace(/[’‘]/g,"'").replace(/[^\p{L}\d']+/gu," ").trim())
   .replace(/^(?:hey |hi |bro |orivane )?(?:(?:please|can you|could you|would you|peux tu|s'il te plait|s'il vous plait) )+/,"")
   .replace(/ (?:please|for me|s'il te plait|s'il vous plait)$/,"");
 const french=/\b(?:ouvre|ouvrir|trouver|ou|acces|montage|modelisation|disponible|reglages|parametres|editeur|studio video)\b/.test(q);
 function offer(view,message){
  const fence=String.fromCharCode(96,96,96);
  return message+"\n\n"+fence+"orivane-actions\n"+JSON.stringify({actions:[{op:"open",view}]})+"\n"+fence;
 }
 const target=q.replace(/^(?:(?:where (?:is|are)|where's|where can i find|how (?:do|can) i (?:open|access)|open|launch|find|show(?: me)?|access|locate|unlock|do you (?:have|know)|is there|what is|what's|are|is|ou (?:est|sont)|ouvre|ouvrir|trouver|openen) )?(?:(?:a|an|the|my|le|la|les|mes|de|het) )?/,"")
   .replace(/ (?:available|unlocked|disponible)$/,"");
 const name=target.replace(/^(?:help me use|how do i use|how to use|comment utiliser|aide moi a utiliser) /,"").replace(/^orivane /,"");
 const deskTarget=deskViews.find(([id,label])=>name===label.toLowerCase() && (q!==target||target!==name||["workspaces","evolution lab","personality studio","knowledge vault"].includes(name)));
 if(deskTarget){
  const [view,label,help]=deskTarget;
  return offer(view,french?"Ouvre "+label+" dans les espaces de travail ORIVANE.":"**"+label+"** · "+help);
 }
 if(/^(?:orivane )?(?:settings|reglages|parametres|instellingen)$/.test(target) ||
    /^(?:change|changer|modifie) (?:the |my |les |mes )?(?:settings|reglages|parametres)$/.test(q)){
  return offer("settings",french?"Ouvre les paramètres pour choisir ce que tu veux modifier.":"Open Settings to choose what you’d like to change.");
 }
 if(/^(?:kio ?voice|voice studio|audio studio)$/.test(target)){
  return offer("voice",french?"Ouvre KIO Voice pour créer des voix et des effets sonores.":"KIO Voice 2.0 is part of ORIVANE. Create local neural speech, voice effects and WAV sound effects. Open it to choose a voice or generate audio.");
 }
 if(/^(?:orivane 3d|(?:orivane )?(?:3d studio|studio 3d|studio de modelisation|(?:3d )?(?:modeling|modelling|modelisation) (?:studio|app|editor|3d)))$/.test(target)){
  return offer("modeling",french?"ORIVANE 3D Studio est installé. Ouvre l’éditeur de modélisation ou commence un message par 3D: pour proposer une modification.":"ORIVANE 3D Studio is installed. Open it here, or start a message with 3D: to ask for a scene edit.");
 }
 if(/^(?:orivane studio|(?:dp editing|video|editing|video editing|montage|montage video) (?:app|studio|editor|tools?|application)|video editing|studio video|montage video|editeur video)$/.test(target)){
  return offer("video",french?"ORIVANE Studio est le studio de montage vidéo. Tu peux ouvrir le raccourci sans rôle propriétaire. Le site peut demander une connexion ChatGPT. Le montage direct par IA n’est pas encore connecté.":"ORIVANE Studio is the video editor. You don't need an owner role to open its workspace launcher. The hosted editor may require ChatGPT sign-in. Direct AI editing is not connected yet.");
 }
 return null;
}
root.OrivaneAgent={deskViews,normalizeActionReply,studioReply,studioCapability,codeInstruction,validate,parseReply,apply,queue,take,instruction,views,safePath};
})(globalThis);
