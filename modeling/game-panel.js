// Shared by the offline tablet build and the paired studio. No network calls.
(function(root){
'use strict';
const kit=root.OrivaneGameKit;
function node(tag,text){const n=document.createElement(tag);if(text)n.textContent=text;return n;}
function draw(canvas,scene,report){
  const ctx=canvas.getContext('2d'),[x,y,z]=scene.extent;
  const zoom=126/Math.max(.001,x,y,z),center=scene.min.map((v,i)=>(v+scene.max[i])/2+report.offset[i]);
  ctx.fillStyle='#181521';ctx.fillRect(0,0,600,190);
  for(const [index,[label,u,v]] of [['Front',0,1],['Side',2,1],['Top',0,2]].entries()){
    const origin=100+200*index;
    ctx.save();ctx.beginPath();ctx.rect(origin-98,0,196,160);ctx.clip();
    const axisY=82+center[v]*zoom;
    ctx.fillStyle='#625576';ctx.fillRect(origin-95,axisY,190,2);ctx.fillRect(origin-center[u]*zoom,8,2,146);
    for(const part of scene.parts){
      const p=part.position,t=part.indices;
      ctx.fillStyle=part.material.color;
      ctx.globalAlpha=report.opaque&&part.material.opacity===0?1:part.material.opacity;
      // Use batches to keep paths bounded. Silhouettes, not shaded renders.
      for(let start=0;start<t.length;start+=1500){
        ctx.beginPath();
        for(let i=start;i<Math.min(t.length,start+1500);i+=3){
          const a0=t[i]*3,a1=t[i+1]*3,a2=t[i+2]*3;
          const reversed=(p[a1+u]-p[a0+u])*(p[a2+v]-p[a0+v])<(p[a1+v]-p[a0+v])*(p[a2+u]-p[a0+u]);
          for(let k=0;k<3;k++){
            const a=t[i+(k&&reversed?3-k:k)]*3,dx=origin+(p[a+u]+report.offset[u]-center[u])*zoom,dy=axisY-(p[a+v]+report.offset[v])*zoom;
            if(k)ctx.lineTo(dx,dy);else ctx.moveTo(dx,dy);
          }
          ctx.closePath();
        }
        ctx.fill();
      }
    }
    ctx.restore();ctx.font='19px system-ui';ctx.textAlign='center';ctx.fillStyle='#d9cfea';ctx.fillText(label,origin,181);
  }
}
function mount(parent,objects,initial){
  const box=node('details'),label=node('summary','Game export'),content=node('section');
  box.className='game-panel';box.append(label,content);parent.replaceChildren(box);
  let link,scene;
  const clear=()=>{if(link){URL.revokeObjectURL(link.href);link.remove();link=null;}};
  box.ontoggle=()=>{
    if(!box.open||scene)return;
    try{
      scene=kit.inspect(objects);
      const select=node('select'),info=node('p'),canvas=node('canvas'),status=node('p');
      canvas.width=600;canvas.height=190;canvas.style.cssText='display:block;width:100%;border-radius:8px';
      canvas.setAttribute('aria-label','Front, side and top silhouette checks');
      select.setAttribute('aria-label','Game engine');
      for(const [key,profile] of Object.entries(kit.targets))select.add(new Option(profile.label,key));
      if(Object.hasOwn(kit.targets,initial))select.value=initial;
      select.style.cssText='display:block;background:#292435;color:#fff;border:1px solid #625477;min-height:44px;padding:8px 12px;border-radius:10px;width:100%;font-size:16px';
      content.append(select,info,canvas);
      function toggle(name,checked){
        const label=node('label'),input=node('input');input.type='checkbox';input.checked=checked;
        label.style.cssText='display:flex;align-items:center;gap:10px;min-height:44px;font:14px system-ui;color:#eee';
        input.style.cssText='flex:none;margin:0;width:18px;height:18px;min-width:0;min-height:0;padding:0;appearance:auto';
        label.append(input,document.createTextNode(name));content.append(label);return input;
      }
      const ground=toggle('Center and place base on floor',false);
      const simple=toggle('Flat shading and solid colors',select.value==='Roblox');
      const opaque=toggle('Reveal fully transparent parts',false);
      if(!scene.hidden)opaque.parentNode.style.display='none';
      const pack=node('button','Prepare game ZIP');pack.type='button';pack.className='orivane-3d-button ob-go';
      status.setAttribute('role','status');
      const options=()=>({ground:ground.checked,simple:simple.checked,opaque:opaque.checked});
      const refresh=()=>{
        clear();pack.hidden=false;
        const report=kit.optionsFor(scene,select.value,options());
        info.textContent=scene.extent.join(' × ')+' units · '+scene.triangles.toLocaleString()+' triangles. '+report.inputNotes.join(' ');
        draw(canvas,scene,report);
        status.textContent=kit.targets[select.value].guide;
      };
      select.onchange=()=>{simple.checked=select.value==='Roblox';refresh();};
      ground.onchange=simple.onchange=opaque.onchange=refresh;
      pack.onclick=()=>{
        try{
          clear();
          const files=kit.pack(scene,select.value,options()),zip=orivaneZip(files);
          link=node('a','Download '+select.selectedOptions[0].text+' ZIP');
          link.href=URL.createObjectURL(zip);link.download='ORIVANE-'+select.value+'.zip';
          link.className='orivane-3d-button ob-go';pack.hidden=true;pack.after(link);link.focus();
        }catch(e){status.textContent=e.message;}
      };
      content.append(node('p','Changes apply only to the frame-zero GLB in this ZIP. The editable scene stays intact.'),pack,status);refresh();
    }catch(error){content.replaceChildren(node('p',error.message));}
  };
  return ()=>{clear();box.remove();};
}
root.OrivaneGamePanel={mount};
})(globalThis);
