/** Live, user-initiated export only. No scene data goes through the model API. */
const endpoint='http://127.0.0.1:8769/render';
function node(type,text,cls){
  const n=document.createElement(type);
  if(text)n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
export async function openBlender(studio,call){
  const {state}=await call('snapshot');
  if(!studio.open)return;
  const objects=state.objects.map(({name,smooth,mesh,material,position,rotation,scale})=>{
    const {color,emission,metalness,roughness,opacity,texture}=material;
    return {name,smooth,mesh:{p:mesh.p,t:mesh.t,uv:mesh.uv||[]},material:{color,emission,metalness,roughness,opacity,texture},position,rotation,scale};
  });
  const payload=new Blob([JSON.stringify({format:'orivane-mesh-1',objects})],{type:'application/json'});
  const tris=objects.reduce((n,o)=>n+o.mesh.t.length/3,0);
  const dialog=node('dialog',null,'ob-panel'),head=node('header'),close=node('button','Close','orivane-3d-button');
  dialog.setAttribute('aria-label','Blender export');
  const urls=[],abort=new AbortController();
  close.onclick=()=>dialog.close();
  const done=()=>dialog.close();
  studio.addEventListener('close',done,{once:true});
  dialog.onclose=()=>{
    abort.abort();urls.forEach(url=>URL.revokeObjectURL(url));
    studio.removeEventListener('close',done);dialog.remove();
  };
  function link(label,name,target){
    const a=node('a',label,'orivane-3d-button');
    if(target instanceof Blob){target=URL.createObjectURL(target);urls.push(target);}
    a.href=target;a.download=name;return a;
  }
  const tools=node('div',null,'ob-row'),results=node('section'),stats=node('p'),form=node('form');
  const status=node('p'),key=node('input'),submit=node('button','Render on PC','orivane-3d-button ob-go');
  status.setAttribute('role','status');
  head.append(node('strong','Blender & games'),close);
  stats.textContent=objects.length+' visible meshes  ·  '+tris.toLocaleString()+' triangles  ·  '+(payload.size/1e6).toFixed(2)+' MB';
  const title=node('h2',state.title);
  const explain=node('p','Frame 0 includes mesh edits, modifiers and materials. The render uses studio lighting and a fitted camera.');
  tools.append(link('Save scene JSON','scene.json',payload),link('Get PC helper','blender_bridge.py','./modeling/blender_bridge.py'));
  const guide=node('details'),summary=node('summary','PC setup and offline conversion');
  guide.append(summary,node('p','Install Python 3.10+ and Blender 4.3+. Review the helper. In its folder, start it with this command and keep the window open.'),
    node('code','python blender_bridge.py'),node('p','On the same PC, paste the code below. On a tablet, transfer the scene JSON to the PC and run this command there instead. Choose a new output folder.'),
    node('code','python blender_bridge.py scene.json --out MyModel'));
  key.type='password';key.autocomplete='off';key.placeholder='Pairing code from PC';key.setAttribute('aria-label','Blender pairing code');
  key.required=true;key.maxLength=16;key.pattern='[0-9a-fA-F]{16}';
  form.append(key,submit);
  const games=node('div');
  dialog.append(head,title,stats,games,explain,tools,guide,form,status,results);
  const dispose=globalThis.OrivaneGamePanel.mount(games,objects,globalThis.OrivaneForge?.target?.());
  dialog.addEventListener('close',dispose,{once:true});
  if(!objects.length||objects.length>100||payload.size>10000000||tris>200000||objects.reduce((n,o)=>n+o.mesh.p.length/3,0)>120000){
    status.textContent='Show 1–100 objects, up to 10 MB, 120k vertices and 200k triangles.';form.hidden=true;
  }else status.textContent='Renders run on this computer. Only the scene snapshot goes to the local helper.';
  studio.append(dialog);dialog.showModal();
  form.onsubmit=async event=>{
    event.preventDefault();if(submit.disabled)return;
    submit.disabled=true;status.textContent='Rendering in Blender…';
    const timeout=setTimeout(()=>abort.abort(),130000);
    try{
      const response=await fetch(endpoint,{method:'POST',headers:{'X-Orivane-Pair':key.value.toLowerCase()},
        body:payload,signal:abort.signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
      const data=await response.json();if(!response.ok)throw Error(data.error||'Render failed.');
      if(!dialog.open)return;
      const {stats:s,files}=data;
      const png=new Blob([Uint8Array.from(atob(files['preview.png']),v=>v.charCodeAt(0))],{type:'image/png'});
      const picture=node('img'),row=node('div',null,'ob-row');
      const preview=link('PNG','preview.png',png);
      picture.alt='Blender render of '+state.title;picture.src=preview.href;
      row.append(preview);
      for(const [label,file] of [['Blender file','scene.blend'],['GLB','scene.glb'],['FBX','scene.fbx']]){
        if(!files[file])continue;
        row.append(link(label,file,new Blob([Uint8Array.from(atob(files[file]),v=>v.charCodeAt(0))])));
      }
      const review=node('button','Review image in chat','orivane-3d-button');
      review.onclick=async()=>{
        const input=document.getElementById('promptInput');
        if((typeof attachedImage!=='undefined'&&attachedImage)||typeof preparingImage!=='undefined'&&preparingImage){
          status.textContent='Finish or remove the current attachment in chat first.';return;
        }
        await orivaneAttachImage(new File([png],'preview.png',{type:'image/png'}),'Blender preview');
        if(!attachedImage){status.textContent='Could not attach the preview. Download the PNG instead.';return;}
        if(!input.value.trim()){
          input.value='/3d review this Blender render for clipping, proportions and materials. If a fix is visible, propose only the necessary edits for my approval. Otherwise explain what looks good.';
          input.dispatchEvent(new Event('input',{bubbles:true}));
        }
        dialog.close();studio.close();input.focus();
      };
      row.append(review);
      status.textContent='Blender '+s.blender+'  ·  '+s.seconds+' s  ·  '+s.triangles.toLocaleString()+' faces';
      const report=s.visual?node('p',Math.round(s.visual.final.coverage*100)+'% visible pixel coverage · '+(s.visual.adjusted?'Camera reframed and checked again.':'Original camera framing.')):null;
      results.replaceChildren(picture,row,...(report?[report]:[]),...s.warnings.map(w=>node('p',w)),node('small','Review attaches the PNG to a draft. You decide when to send it.'));
      form.hidden=true;guide.open=false;key.value='';results.scrollIntoView({block:'nearest'});
    }catch(error){
      status.textContent=error.name==='AbortError'?'Render timed out. Reopen Blender to retry.':
        error instanceof TypeError?'Start the helper on this PC and allow access to localhost, or save the scene for offline conversion.':error.message;
      submit.disabled=abort.signal.aborted;
    }finally{clearTimeout(timeout);}
  };
}
