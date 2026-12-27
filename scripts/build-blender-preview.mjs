// Single-file tablet edition. The same snapshot and validated transactions as the
// integrated editor, with no remote model, parent frame, or local server needed.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
let html=read('modeling/index.html')
const replace=(before,after)=>{
 if(html.split(before).length!==2)throw Error('Recheck the Studio integration point: '+before)
 html=html.replace(before,()=>after)
}
function mount(api,helper){
 const P=globalThis.OrivaneOfflineProtocol,byId=id=>document.getElementById(id)
 const panel=byId('offline-panel'),info=byId('offline-info'),form=byId('offline-command')
 const input=byId('offline-input'),save=byId('offline-save'),apply=byId('offline-apply')
 let disposeGames
 const links=[]
 function reset(){
  disposeGames?.();disposeGames=null
  apply.hidden=true;apply.onclick=null;input.value='';info.textContent=''
  links.splice(0).forEach(url=>URL.revokeObjectURL(url))
 }
 function open(command){
  reset()
  for(const id of ['file','export']){
   byId(id+'-menu').hidden=true;byId(id+'-toggle').setAttribute('aria-expanded','false')
  }
  byId('offline-title').textContent=command?'Quick commands':'Blender export'
  form.hidden=!command;byId('offline-blender').hidden=command
  panel.showModal()
 }
 function download(link,data){
  const url=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}))
  links.push(url);link.href=url
 }
 byId('offline-close').onclick=()=>panel.close()
 panel.addEventListener('close',reset)
 panel.addEventListener('keydown',e=>e.stopPropagation())
 byId('offline-actions').onclick=()=>{open(true);input.focus()}
 byId('offline-export').onclick=()=>{
  open(false);save.hidden=true;download(byId('offline-helper'),helper)
  try{
   const {title,objects}=api.snapshot()
   const triangles=objects.reduce((n,o)=>n+o.mesh.t.length/3,0)
   const vertices=objects.reduce((n,o)=>n+o.mesh.p.length/3,0)
   const data=JSON.stringify({format:'orivane-mesh-1',objects})
   if(!objects.length||objects.length>100||triangles>200000||vertices>120000||new Blob([data]).size>10000000)
    throw Error('Show 1–100 meshes, up to 120k vertices, 200k triangles and 10 MB.')
   info.textContent=title+' · '+objects.length+' visible meshes · '+triangles.toLocaleString()+' triangles'
   download(save,data);save.hidden=false
   disposeGames=globalThis.OrivaneGamePanel.mount(byId('offline-games'),objects)
  }catch(e){info.textContent=e.message}
 }
 input.oninput=()=>{apply.hidden=true;apply.onclick=null;info.textContent=''}
 form.onsubmit=event=>{
  event.preventDefault();input.oninput()
  try{
   const parsed=P.parseLocal(input.value),state=api.state()
   if(!parsed)throw Error('Try one command at a time. Use an exact object name or “selected”.')
   if(parsed.inspect){
    info.textContent=state.objectCount+' objects\n'+state.objects.map(o=>o.name+' · '+o.triangles+' triangles').join('\n')
    return
   }
   const steps=P.validate(parsed.steps)
   info.textContent=steps.map(s=>P.describe(s)+(s.props?' · '+Object.values(s.props).join(' '):'')).join('\n')
   apply.hidden=false
   apply.onclick=()=>{
    apply.hidden=true
    try{
     if(api.state().revision!==state.revision)throw Error('The scene changed. Review this command again.')
     api.apply(steps);panel.close()
    }catch(e){info.textContent=e.message}
   }
  }catch(e){info.textContent=e.message}
 }
}
const chat=read('script.js')
const zip=chat.match(/function orivaneSafePath\(path\)[\s\S]*?\n\}/)?.[0]
if(!zip?.includes('function orivaneZip(files)'))throw Error('Missing ZIP writer')
const protocol=read('modeling/protocol.js').replace('root.Orivane3DProtocol=', 'root.OrivaneOfflineProtocol=')
const kit=[zip,protocol,read('modeling/game-kit.js'),read('modeling/game-panel.js')].join('\n')
replace('</head>', '<script>'+kit.replace(/<\/script/gi,'<\\/script')+'</script></head>')
const helper=JSON.stringify(read('modeling/blender_bridge.py')).replace(/<\/script/gi,'<\\/script')
replace('function sx(s){let t=new URLSearchParams(location.hash.slice(1)).get("orivaneBridge");',
 'function sx(s){if(parent===window){('+mount.toString()+')(s,'+helper+');return}let t=new URLSearchParams(location.hash.slice(1)).get("orivaneBridge");')
replace('<div id="file-menu" class="menu" hidden>','<div id="file-menu" class="menu" hidden><button id="offline-actions">Quick commands</button>')
replace('<div id="export-menu" class="menu" hidden>','<div id="export-menu" class="menu" hidden><button id="offline-export">Blender & games</button>')
replace('</head>',`
<style>
#offline-panel{width:min(460px,92vw);max-height:88dvh;box-sizing:border-box;overflow:auto;padding:22px;border:1px solid #67577d;border-radius:16px;color:#f7f5ff;background:#211e2f;font:14px/1.5 system-ui}
#offline-panel::backdrop{background:#080613b0;backdrop-filter:blur(4px)}
#offline-panel h2{font-size:21px;margin:2px 0 12px}
#offline-panel p{color:#d7cee7;margin:12px 0;white-space:pre-wrap}
#offline-panel #offline-info{color:#ffbd83;overflow-wrap:anywhere}
#offline-panel code{display:block;background:#15121f;border-radius:10px;padding:10px;overflow-wrap:anywhere;white-space:normal;user-select:text}
#offline-panel button,#offline-panel a{display:inline-flex;align-items:center;font:600 14px system-ui;border-radius:10px;padding:8px 12px;color:#f9f7ff;background:#4a3768;min-height:41px;box-sizing:border-box;text-decoration:none;margin:3px 0}
#offline-panel #offline-close{float:right;min-height:32px}
#offline-panel #offline-save,#offline-panel #offline-apply{background:#f9b770;color:#28170e}
#offline-panel input{width:100%;min-height:44px;box-sizing:border-box;display:block;font-size:16px;margin:12px 0}
#offline-games summary{cursor:pointer;color:#ffbd83;font-weight:650;padding:10px 0}
#offline-games{border-block:1px solid #574c69;margin:10px 0}
#offline-panel [hidden]{display:none!important}
</style></head>`)
replace('<body>',`<body>
<dialog id="offline-panel" aria-labelledby="offline-title">
<button id="offline-close" type="button">Close</button>
<h2 id="offline-title">Blender export</h2>
<p id="offline-info" role="status"></p>
<div id="offline-blender">
<div id="offline-games"></div>
<a id="offline-save" download="scene.json">Save scene JSON</a>
<a id="offline-helper" download="blender_bridge.py">Get PC helper</a>
<p>Frame 0 includes visible meshes and materials. Transfer both files to a PC with Python 3.10+ and Blender 4.3+. In their folder run</p>
<code>python blender_bridge.py scene.json --out MyModel</code>
<p>Choose a new folder name. Open it to find the Blender file, GLB, FBX and PNG render.</p>
</div>
<form id="offline-command">
<p>Offline shortcuts for adding, moving, painting or animating objects. Review each edit before applying it.</p>
<code>Add a blue sphere named Sky<br>Move Sky to 0, 3, 0<br>Paint Sky gold<br>Texture Sky with pinstripes<br>Rotate Sky to 0, 90, 0<br>Set Sky roughness to 40%<br>Spin selected<br>List my scene</code>
<input id="offline-input" aria-label="Scene command" maxlength="240" placeholder="Add a blue sphere named Sky" autocomplete="off" required>
<button type="submit">Review</button> <button type="button" id="offline-apply" hidden>Apply edit</button>
</form></dialog>`)
const notices=read('LICENSE')+'\n'+read('modeling/third-party-licenses.txt')
replace('</body>','<script type="text/plain" id="third-party-licenses">'+notices.replace(/<\/script/gi,'<\\/script')+'</script></body>')
writeFileSync(resolve(process.argv[2]||'ORIVANE-Studio.html'),html)
