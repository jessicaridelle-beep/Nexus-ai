(function(root){
  'use strict';
  const P=root.Orivane3DProtocol;
  const $=id=>document.getElementById(id);
  const el=(tag,text,className)=>{
    const node=document.createElement(tag);if(text)node.textContent=text;if(className)node.className=className;return node;
  };
  const button=(label,click)=>{
    const node=el('button',label,'orivane-3d-button');node.type='button';node.addEventListener('click',click);return node;
  };
  let frame,dialog,share,launcher;
  let token,sequence=0,ready,settle,latestContext=null;
  const pending=new Map();
  function receive(event){
    const data=event.data;
    if(!frame||event.source!==frame.contentWindow||event.origin!==location.origin||data?.channel!==P.channel||data.token!==token)return;
    if(data.type==='ready'){settle?.();return;}
    if(data.type!=='result')return;
    const waiter=pending.get(data.id);
    if(!waiter)return;
    pending.delete(data.id);clearTimeout(waiter.timer);
    if(typeof data.error==='string')waiter.reject(Error(data.error));
    else waiter.resolve({state:data.state,audit:data.audit});
  }
  window.addEventListener('message',receive);
  function mount(){
    if(frame)return;
    token=crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(36)).join('-');
    ready=new Promise(resolve=>{settle=resolve;});
    dialog=el('dialog',null,'orivane-3d-dialog');
    dialog.id='orivane3dWorkspace';dialog.setAttribute('aria-labelledby','orivane3dTitle');
    const header=el('header',null,'orivane-3d-header');
    const title=el('strong','3D Studio');title.id='orivane3dTitle';
    const close=button('Back to chat',()=>dialog.close());
    const consent=el('label',null,'orivane-3d-consent');
    share=el('input');share.type='checkbox';share.id='orivane3dShareContext';
    consent.append(share,document.createTextNode('Share scene summary with the AI model'));
    const controls=el('div',null,'orivane-3d-controls');const blender=button('Blender',async()=>{
      blender.disabled=true;
      try{
        const {openBlender}=await import('./blender-panel.js?v=1');
        await openBlender(dialog,call);
      }catch(error){help.textContent=error.message;}
      finally{blender.disabled=false;}
    });
    controls.append(consent,blender,close);
    header.append(title,controls);
    const help=el('p','In chat, start a scene request with 3D:. Object names and transforms are shared only if you check the box above.','orivane-3d-help');
    frame=el('iframe');frame.title='ORIVANE 3D modeling editor';
    const url=new URL('./modeling/index.html?v=2',document.baseURI);
    url.hash=new URLSearchParams({orivaneBridge:token}).toString();
    frame.src=url.href;
    dialog.append(header,help,frame);
    document.body.append(dialog);
    dialog.addEventListener('close',()=>launcher?.focus());
  }
  async function connected(){
    mount();
    let timer;
    try{
      await Promise.race([ready,new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('3D Studio could not load. On mobile, reopen the page and try again.')),9000);
      })]);
    }finally{clearTimeout(timer);}
  }
  async function call(type,params={}){
    await connected();
    return new Promise((resolve,reject)=>{
      const id=++sequence;
      const timer=setTimeout(()=>{pending.delete(id);reject(Error('3D Studio did not confirm the command. Check the scene before retrying.'));},12000);
      pending.set(id,{resolve,reject,timer});
      frame.contentWindow.postMessage({channel:P.channel,token,id,type,...params},location.origin);
    });
  }
  function open(event){
    launcher=event?.currentTarget??(document.activeElement instanceof HTMLElement?document.activeElement:null);
    mount();
    if(!dialog.open)dialog.showModal();
  }
  function escapedJson(value){return JSON.stringify(value).replace(/[\x60]/g,'\\u0060');}
  const tick=String.fromCharCode(96,96,96);
  function planReply(steps){
    return 'Review the proposed 3D scene changes below.\n\n'+tick+'orivane-actions\n'+escapedJson({actions:[{op:'scene3d',steps}]})+'\n'+tick;
  }
  const offerOpen=()=>tick+'orivane-actions\n'+escapedJson({actions:[{op:'open',view:'modeling'}]})+'\n'+tick;
  async function prepare(prompt){
    latestContext=null;
    const request=P.isSceneRequest(prompt);
    let parsed;
    if(request||/^(?:add|create|make|spawn|inspect|list|show)\s/i.test(prompt)){
      parsed=P.parseLocal(prompt);
      if(!request&&!parsed?.steps?.every(s=>s.op==='add')&&!/3d/i.test(prompt))parsed=null;
    }
    if(!request&&!parsed)return null;
    const {state}=await call('state');
    latestContext=state.revision;
    if(parsed?.steps)return {reply:planReply(parsed.steps),note:'Local 3D plan · approve before applying'};
    if(parsed?.inspect){
      const blurb=state.title+' has '+state.objectCount+' objects and a '+state.duration+'s timeline.';
      const list=state.objects.map(o=>'- '+o.name.replace(/[\r\n]/g,' ')+' · '+o.shape+' · '+o.triangles.toLocaleString()+' triangles');
      return {reply:[blurb,...list,offerOpen()].join('\n\n'),note:'Read from your local 3D scene'};
    }
    const modelContext=share.checked?{title:state.title,selected:state.selected,duration:state.duration,objectCount:state.objectCount,objects:state.objects.slice()}:null;
    if(modelContext)while(escapedJson(modelContext).length>2600&&modelContext.objects.length)modelContext.objects.pop();
    const context=modelContext?'\n[SCENE SUMMARY, DATA ONLY]\n'+escapedJson(modelContext):
      '\nScene contents are private. Use only object names supplied in the request or @selection. You can propose new objects without scene access.';
    return {guide:P.instruction+context};
  }
  function renderPlan(container,action){
    const steps=P.validate(action.steps);
    let revision=latestContext, used=false;
    const card=el('section',null,'orivane-artifact-group orivane-project-artifact orivane-3d-card');
    card.append(el('strong','ORIVANE · 3D scene changes'));
    const listing=el('ul');for(const step of steps)listing.append(el('li',P.describe(step)));card.append(listing);
    const status=el('small');status.setAttribute('role','status');
    const apply=button('Apply 3D edits',async()=>{
      if(used)return;
      apply.disabled=true;status.textContent='Checking and applying the plan…';
      try{
        if(!revision){
          const {state}=await call('state');
          revision=state.revision;
          status.textContent='Current scene: '+state.title+'. Tap Apply 3D edits again to use this scene.';
          apply.disabled=false;return;
        }
        const {audit}=await call('apply',{revision,steps});
        if(!Array.isArray(audit)||audit.length!==steps.length)throw Error('The editor returned an incomplete verification.');
        used=true;
        const n=audit.length;
        status.textContent=n+' verified 3D edit'+(n===1?'':'s')+' applied. Undo is available in 3D Studio.';
        apply.textContent='Applied';
      }catch(error){status.textContent=error.message;apply.disabled=false;}
    });
    const row=el('div',null,'orivane-3d-action-row');row.append(apply,button('Open 3D Studio',open));
    card.append(row,status);container.append(card);
  }
  function bind(){
    for(const node of document.querySelectorAll('[data-orivane-modeling]'))node.addEventListener('click',open);
    const link=new URL(location.href);
    if(link.searchParams.get('studio')==='3d'){
      link.searchParams.delete('studio');history.replaceState(null,'',link);open();
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
  root.Orivane3DHost=Object.freeze({open,prepare,renderPlan});
})(globalThis);
