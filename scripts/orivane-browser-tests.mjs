import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import assert from "node:assert/strict";
const reportPath=process.env.ORIVANE_BROWSER_REPORT||"/tmp/orivane-browser-report.json";
const checks=[];
let stage="start";
const check=async(name,fn)=>{stage="start";try{await fn();checks.push({name,status:"pass"});}catch(e){const code=e?.name==="TimeoutError"?"timeout":e?.name==="AssertionError"?"assertion_failed":"browser_error";checks.push({name,status:"fail",code,stage});console.log("Failed browser check:",name,code,stage);}};
const root=process.cwd();
const mime={".html":"text/html",".js":"application/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".png":"image/png"};
let browser,server;
const LIVE="https://jessicaridelle-beep.github.io/Nexus-ai/";
const API="https://nexus-ai-api.jessicaridelle.workers.dev";
const card=(type,question,options)=>"[ORIVANE_CARD]"+JSON.stringify({type,question,options})+"[/ORIVANE_CARD]";
const sse=(reply)=>({status:200,contentType:"text/event-stream",body:[{orivaneEvent:"answer-started"},{response:reply.slice(0,5)},{response:reply.slice(5)},{orivaneEvent:"done"}].map(x=>"data: "+JSON.stringify(x)+"\n\n").join("")});
const json=reply=>({status:200,contentType:"application/json",body:JSON.stringify({reply})});
const submitSelector="#chatForm button[type=submit]";
async function withPage(url,fixture,fn,hasTouch=false){
 // Local fixtures run over HTTP, where install.js skips registration. Playwright's
 // block shim reads navigator.serviceWorker even inside Forge's opaque iframe.
 const context=await browser.newContext({locale:"en-US",hasTouch,serviceWorkers:fixture?"allow":"block"});
 try{
  const page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];
  page.on("pageerror",error=>{
   // Only the local, synthetic fixture can report source locations. Never log page content.
   if(fixture){
    const location=error.stack?.match(/127\.0\.0\.1:\d+\/([a-z0-9./-]+\.(?:js|html))(?:\?v=\d+)?:(\d+):(\d+)/i);
    const kind=["TypeError","SyntaxError","ReferenceError","RangeError","SecurityError"].includes(error.name)?error.name:"Error";
    console.log("Fixture page error",stage,kind,location?.slice(1).join(":")||"inline");
   }
   errors.push("uncaught_page_error");
  });
  let requests=0;
  if(fixture){
   await page.route(API+"/**",async route=>{
    const req=route.request(),u=new URL(req.url());
    const headers={"access-control-allow-origin":new URL(url).origin,"access-control-allow-credentials":"true","access-control-allow-methods":"POST,GET,OPTIONS","access-control-allow-headers":req.headers()["access-control-request-headers"]||"content-type"};
    if(req.method()==="OPTIONS")return route.fulfill({status:204,headers});
    if(req.method()==="POST"&&!u.searchParams.get("action")){
      requests++;const res=await fixture(requests,req.postDataJSON());return route.fulfill({...res,headers});
    }
    return route.fulfill({status:200,contentType:"application/json",headers,body:JSON.stringify({ok:true,user:null,authenticated:false})});
   });
   await page.route("**/*",route=>{const u=new URL(route.request().url());if(u.origin===new URL(url).origin||u.origin===API)return route.fallback();return route.abort();});
  }
  stage="page_load";await page.goto(url,{waitUntil:"domcontentloaded",timeout:30000});
  stage="composer_ready";await page.locator("#promptInput").waitFor({state:"visible"});
  await fn(page,()=>requests);
  stage="page_error_check";assert.equal(errors.length,0,"uncaught browser JavaScript error");
 }finally{await context.close();}
}
async function send(page,text){
 const rows=page.locator("#chatContent .assistant-message:not(.orivane-typing)");
 const before=await rows.count();
 stage="fill_prompt";await page.locator("#promptInput").fill(text);
 stage="submit_prompt";await page.locator(submitSelector).click();
 stage="wait_reply";
 await page.waitForFunction(({before,selector})=>{
   const rows=document.querySelectorAll("#chatContent .assistant-message:not(.orivane-typing)");
   return rows.length>before&&!document.querySelector(selector)?.disabled;
 },{before,selector:submitSelector},{timeout:65000});
 stage="reply_rendered";return rows.last();
}
async function body(row){return row.locator(".assistant-message-content").innerText();}
// A visible control can appear before the preview finishes loading. Let the
// nested viewport settle after scrolling, then perform one real pointer click.
async function clickPreviewControl(target){
 await target.waitFor({state:"visible"});
 await target.evaluate(async el=>{
  const doc=el.ownerDocument;
  if(doc.readyState!=="complete")await new Promise(resolve=>doc.defaultView.addEventListener("load",()=>resolve(),{once:true}));
  await doc.fonts.ready;
  el.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
 });
 await target.hover();
 await target.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 await target.click();
}
try{
 const {chromium}=await import("playwright");
 browser=await chromium.launch({headless:true,...(process.env.ORIVANE_CHROME_PATH?{executablePath:process.env.ORIVANE_CHROME_PATH}:{})});
 server=http.createServer((req,res)=>{
   try{
    const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
    const file=path.resolve(root,"."+ (pathname==="/"?"/index.html":pathname));
    if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
    res.writeHead(200,{"content-type":mime[path.extname(file)]||"application/octet-stream"});fs.createReadStream(file).pipe(res);
   }catch{res.writeHead(404);res.end();}
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const local="http://127.0.0.1:"+server.address().port+"/";
 const {axiomChecks}=await import("./axiom-browser.mjs");
 await axiomChecks({check,withPage,local,sse,stage:value=>{stage=value;}});
 await check("Browser: city command and reviewed specialist proposals",()=>withPage(local,(_,payload)=>{
  const question=payload.messages.at(-1).content;
  return json(question.includes("Architecture")?'{"look":"autumn","density":41}':
   question.includes("Population")?'{"people":23}':question.includes("Transport")?'{"blocks":3,"bridges":2}':"Check the blocked attempts.");
 },async(page,count)=>{
  const row=await send(page,"/agent a dense night city with 15 residents");
  await row.getByText("Play city here").click();
  const inline=row.frameLocator("iframe");
  await inline.locator("#models").waitFor();
  assert.equal(await inline.locator("#people").inputValue(),"15");
  await row.getByText("Close preview").click();await row.getByText("Open Agent Studio").click();
  const studio=page.frameLocator("#odPanel iframe");
  await studio.locator("#models").waitFor();
  assert.equal(await studio.locator("#look").inputValue(),"midnight");assert.equal(count(),0);
  page.once("dialog",d=>d.accept());await studio.locator("#models").click();
  stage="city_model_proposal";await studio.locator("#accept").waitFor();
  assert.equal(await studio.locator("#people").inputValue(),"15");
  await studio.locator("#accept").click();assert.equal(await studio.locator("#people").inputValue(),"23");
  assert.equal(count(),3);
  await studio.locator("#run").click();page.once("dialog",d=>d.accept());await studio.locator("#analyze").click();
  await studio.getByText(/Model review · Check/).waitFor();assert.equal(count(),4);
 }));
 await check("Browser: synthetic Evolution Lab replay controls",()=>withPage(local,()=>json("Unexpected remote answer"),async(page,count)=>{
  await page.evaluate(()=>OrivaneDesk.tools.open("lab"));
  const view=page.locator("#odPanel .ev-replay");await view.locator("summary").click();
  await view.getByText("Play",{exact:true}).click();
  await page.waitForFunction(()=>Number(document.querySelector(".ev-replay input").value)>0);
  await view.getByText("Run again").click();assert.equal(await view.locator("input").inputValue(),"0");assert.equal(count(),0);
 }));
 await check("Browser: public connector on mobile, link navigation and consent",()=>withPage(local,()=>json("Unexpected remote answer"),async page=>{
  const endpoint="https://orivane-mcp.jessicaridelle.workers.dev/mcp";
  const panel=page.locator("#odPanel");
  let requests=0;
  await page.route(endpoint,route=>{requests++;return route.abort();});
  for(const width of [320,390,768,1280]){
   stage="connector_layout_"+width;
   await page.setViewportSize({width,height:820});
   await page.goto(local+"?layout="+width+"#workspace=chatgpt",{waitUntil:"domcontentloaded"});
   await panel.getByLabel("Server URL").waitFor();
   assert.equal(await panel.getByLabel("Server URL").inputValue(),endpoint);
   assert.equal(await panel.getByRole("link",{name:"Open ChatGPT",exact:true}).getAttribute("href"),"https://chatgpt.com/");
   assert.ok(await panel.locator(".od-view").evaluate(el=>el.scrollWidth-el.clientWidth<=1));
  }
  stage="decline_listing";
  let asked=false;
  page.once("dialog",async d=>{asked=d.message().includes(endpoint);await d.dismiss();});
  await panel.getByRole("button",{name:/^Feature guides/}).click();
  await panel.getByText("Connection cancelled.",{exact:true}).waitFor();
  assert.ok(asked);assert.equal(requests,0);
  stage="open_workspace";
  await page.goto(local+"?fresh=1#workspace=builder",{waitUntil:"domcontentloaded"});
  await page.locator('#odPanel[open][data-page="builder"]').waitFor();
  stage="ignore_arguments";
  await page.goto(local+"?fresh=2#workspace=builder&action=run",{waitUntil:"domcontentloaded"});
  assert.equal(await panel.evaluate(n=>n.open),false);
  assert.equal(requests,0);
 }));
 await check("Browser: render approved MCP results with first-party links",()=>withPage(local+"#workspace=chatgpt",()=>json("Unexpected remote answer"),async page=>{
  const panel=page.locator("#odPanel");
  await page.setViewportSize({width:360,height:800});
  let calls=0;
  const data={
    orivane_features:{features:[{name:"Arena",workspace:"arena",steps:"Compare two replies."}]},
    orivane_workspaces:{workspaces:[{id:"builder",title:"Forge Projects",url:"https://example.org/"}]},
    orivane_test_totals:{reportedAt:"2026-01-01T00:00:00.000Z",code:{passed:3,failed:0,skipped:0},browser:{passed:2,failed:0,skipped:1,status:"completed"}}
  };
  await page.route("https://orivane-mcp.jessicaridelle.workers.dev/mcp",route=>{
   const headers={"access-control-allow-origin":new URL(local).origin,"access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"Content-Type, MCP-Protocol-Version"};
   if(route.request().method()==="OPTIONS")return route.fulfill({status:204,headers});
   const {id,method,params}=route.request().postDataJSON();
   if(method==="notifications/initialized")return route.fulfill({status:202,headers});
   let result={protocolVersion:"2025-11-25"};
   if(method==="tools/list")result={tools:Object.keys(data).map(name=>({name,annotations:{readOnlyHint:true}}))};
   if(method==="tools/call"){calls++;result={structuredContent:data[params.name],content:[]};}
   return route.fulfill({status:200,headers,json:{jsonrpc:"2.0",id,result}});
  });
  page.on("dialog",dialog=>dialog.accept());
  for(const [which,display,id] of [["Workspace links","Open Forge Projects","builder"],["Feature guides","Open workspace","arena"],["Test totals","2 passed · 0 failed · 1 skipped",""]]){
   stage="render_"+which.split(" ")[0].toLowerCase();
   await panel.getByRole("button",{name:new RegExp("^"+which)}).click();
   await panel.getByRole("button",{name:"Review and call"}).click();
   if(id)assert.equal(await panel.getByRole("link",{name:display,exact:true}).getAttribute("href"),LIVE+"#workspace="+id);
   else await panel.getByText(display,{exact:true}).waitFor();
   assert.ok(await panel.locator(".od-view").evaluate(el=>el.scrollWidth-el.clientWidth<=1));
   await panel.getByRole("button",{name:"ChatGPT & MCP",exact:true}).click();
  }
  assert.equal(calls,3);
 }));
 if(process.env.GITHUB_ACTIONS==="true"||process.env.ORIVANE_MCP_LIVE==="true"){
  await check("Live: public MCP lists only the three approved tools and returns test counts",async()=>{
   const page=await browser.newPage();
   try{
    stage="live_public_mcp";
    const url="https://orivane-mcp.jessicaridelle.workers.dev/mcp";
    const send=async(method,params,id)=>{
     const r=await page.request.post(url,{headers:{Accept:"application/json, text/event-stream",...(method==="initialize"?{}:{"MCP-Protocol-Version":"2025-11-25"})},
      data:{jsonrpc:"2.0",method,params,id},maxRedirects:0,timeout:14000});
     assert.equal(r.status(),id===undefined?202:200);
     if(id===undefined)return;
     const message=await r.json();assert.equal(message.id,id);assert.ok(message.result);return message.result;
    };
    const hello=await send("initialize",{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"orivane-checks",version:"1"}},1);
    assert.equal(hello.protocolVersion,"2025-11-25");
    await send("notifications/initialized",{});
    const {tools}=await send("tools/list",{},2);
    assert.deepEqual(tools.map(t=>t.name).sort(),["orivane_features","orivane_test_totals","orivane_workspaces"]);
    assert.ok(tools.every(t=>t.annotations.readOnlyHint&&!t.annotations.destructiveHint));
    const call=async(name,args,id)=>{
     stage=name;
     const r=await send("tools/call",{name,arguments:args},id);assert.equal(r.isError,false);return r.structuredContent;
    };
    assert.equal((await call("orivane_features",{query:"Arena"},3)).features[0].name,"Arena");
    const list=await call("orivane_workspaces",{workspace:"builder"},4);
    assert.equal(list.workspaces[0].url,LIVE+"#workspace=builder");
    const totals=await call("orivane_test_totals",{},5);
    assert.deepEqual(Object.keys(totals).sort(),["browser","code","reportedAt"]);
    assert.ok(Number.isInteger(totals.code.passed)&&Number.isInteger(totals.browser.failed));
   }finally{await page.close();}
  });
 }
 await check("Browser: phone workspace navigation, chart and Forge preview",()=>withPage(local,()=>json("Unexpected remote answer"),async(page,count)=>{
  stage="viewport";for(const width of [320,390,768,1024,1440]){
   await page.setViewportSize({width,height:830});
   const overflow=await page.locator("#chatForm .composer-tools").evaluate(n=>n.scrollWidth-n.clientWidth);
   assert.ok(overflow<=1,"Composer overflow at "+width);
  }
  await page.setViewportSize({width:390,height:830});
  stage="open_forge";await page.getByRole("button",{name:"Build a tool",exact:true}).click();
  const panel=page.locator("#odPanel");
  const preview=page.frameLocator(".od-preview");
  // Forge starts its sample automatically. Wait for that document to leave
  // before interacting with the new preview, which has identical controls.
  stage="start_forge";await preview.getByRole("button",{name:"Complete one",exact:true}).waitFor();
  stage="stop_forge";
  await panel.getByRole("button",{name:"Stop",exact:true}).click();
  await panel.getByText("Select Preview to run this HTML.").waitFor();
  assert.equal(await panel.locator(".od-preview").count(),0);
  stage="preview_forge";await panel.getByRole("button",{name:"Preview",exact:true}).click();
  assert.equal(await panel.locator(".od-preview").getAttribute("sandbox"),"allow-scripts");
  stage="use_forge";
  const complete=preview.getByRole("button",{name:"Complete one",exact:true});
  await panel.locator(".od-preview").evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  stage="counter_start";await complete.waitFor();
  assert.equal(await preview.locator("#count").innerText(),"0 / 5");
  stage="counter_click";await clickPreviewControl(complete);
  stage="counter_changed";await preview.getByText("1 / 5",{exact:true}).waitFor();
  assert.equal(await preview.locator("#count").innerText(),"1 / 5");
  stage="leave_forge";await panel.getByRole("button",{name:"All workspaces"}).click();
  await panel.getByRole("searchbox").fill("evolution");
  stage="evolution_lab";await panel.getByRole("button",{name:/Evolution Lab/}).click();
  await panel.getByRole("button",{name:"Failures",exact:true}).click();
  assert.match(await panel.locator(".ev-list").innerText(),/No failures/);
  stage="close_lab";await panel.getByRole("button",{name:"Close workspace"}).click();
  const reply=await send(page,"/chart Mon=4, Tue=9");
  await reply.getByRole("button",{name:"Sort by value"}).click();
  assert.match(await reply.locator(".od-bar").first().innerText(),/Tue/);
  assert.equal(count(),0);
 }));
 await check("Browser: one reply with Overdrive followed by normal mode",()=>withPage(local,(_,payload)=>json(payload.reviewOnly?"Review":"Final answer"),async(page,count)=>{
  await page.getByRole("button",{name:"Overdrive",exact:true}).click();
  await page.getByRole("button",{name:"Arm next text reply"}).click();
  const first=await send(page,"Explain motion.");
  assert.match(await first.locator(".od-time summary").innerText(),/Overdrive.+3 model requests/);
  assert.equal(count(),3);
  assert.equal(await page.locator(".od-drive").getAttribute("aria-pressed"),"false");
  await send(page,"Why?");
  assert.equal(count(),4);
 }));
 await check("Browser: Studio discovery and launcher work without owner access or model calls",()=>withPage(local,()=>json("Unexpected remote answer"),async(page,count)=>{
  const row=await send(page,"Can you find the editing app?");
  assert.ok((await body(row)).includes("ORIVANE Studio"));
  assert.equal(count(),0);
  await row.getByRole("button",{name:"Open tool",exact:true}).click();
  await page.locator("#orivaneStudios").waitFor({state:"visible"});
  const link=page.getByRole("link",{name:"Open video editor",exact:false});
  assert.equal(await link.getAttribute("href"),"https://orivane-studio.vividthyme65.chatgpt.site/");
  await page.getByRole("button",{name:"Close workspace",exact:true}).click();
  const model=await send(page,"Where is the modeling studio?");
  assert.ok((await body(model)).includes("3D Studio is installed"));
  await model.getByRole("button",{name:"Open tool",exact:true}).click();
  await page.getByRole("dialog",{name:"3D Studio"}).waitFor({state:"visible"});
  await page.getByRole("button",{name:"Back to chat",exact:true}).click();
  assert.equal(count(),0);
 }));
 await check("Browser: legacy action protocol renders as a clickable Studio button",()=>withPage(local,()=>json('Try **Studio**.\n\n[ORIVANE_ACTIONS]{"actions":[{"op":"open","view":"video"}]}[/ORIVANE_ACTIONS]'),async page=>{
  const row=await send(page,"Test workspace action rendering");
  assert.equal(await row.locator(".assistant-message-content strong").first().innerText(),"Studio");
  assert.ok(!(await body(row)).includes("ORIVANE_ACTIONS"));
  await row.getByRole("button",{name:"Open tool",exact:true}).click();
  await page.locator("#orivaneStudios").waitFor({state:"visible"});
  assert.ok(await page.getByRole("link",{name:"Open video editor",exact:false}).isVisible());
 }));
 await check("Browser: invalid action protocol does not render a tool button",()=>withPage(local,()=>json('[ORIVANE_ACTIONS]{"actions":[{"op":"open","view":"admin"}]}[/ORIVANE_ACTIONS]'),async page=>{
  const row=await send(page,"Test invalid workspace action");
  assert.ok(!(await body(row)).includes("ORIVANE_ACTIONS"));
  assert.equal(await row.getByRole("button",{name:"Open tool",exact:true}).count(),0);
 }));
 await check("Browser: typed streamed reply renders bold, italics, and clickable link",()=>withPage(local,()=>sse("**Bold** and *italic*. [Example](https://example.com/)"),async page=>{
  const row=await send(page,"Formatting test");
  stage="bold_render";assert.equal(await row.locator(".assistant-message-content strong").innerText(),"Bold");
  stage="italic_render";assert.equal(await row.locator(".assistant-message-content em").innerText(),"italic");
  stage="link_render";assert.equal(await row.locator(".assistant-message-content a").getAttribute("href"),"https://example.com/");
  assert.ok(!(await body(row)).includes("**"));
 }));
 await check("Browser: one image error, visible retry and recovery with Overdrive armed",async()=>{
  const sent=[];
  await withPage(local,(n,payload)=>{
   sent.push(payload);
   if(n===1)return {status:200,contentType:"text/event-stream",body:'data: {"orivaneEvent":"error","status":502,"code":"vision_failed","message":"Image analysis failed. Try again in a moment."}\n\n'};
   if(n===2)return {status:504,contentType:"application/json",body:JSON.stringify({error:"Image analysis timed out.",code:"vision_timeout"})};
   return sse("A blue background.");
  },async(page,count)=>{
   await page.setViewportSize({width:390,height:815});
   const drive=page.locator("#chatForm .od-drive"),input=page.locator("#promptInput");
   await drive.click();
   await page.getByRole("button",{name:"Arm next text reply"}).click();
   const jpg=await page.evaluate(()=>{
    // Fill the viewport to check that the sticky form can't cover Retry.
    for(let i=0;i<5;i++){
     addMessage("user","A previous question");
     addMessage("assistant","This is an earlier reply.");
    }
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
    ctx.fillStyle="blue";ctx.fillRect(0,0,canvas.width,canvas.height);
    return canvas.toDataURL("image/jpeg").split(",")[1];
   });
   await page.locator("#orivaneImageInput").setInputFiles({name:"11210.jpg",mimeType:"image/jpeg",buffer:Buffer.from(jpg,"base64")});
   const preview=page.locator("#orivaneAttachmentTray img"),error=page.locator("#chatContent [role=alert]");
   await preview.waitFor();
   const image=await preview.getAttribute("src");
   await input.fill("What color is this?");
   await page.locator(submitSelector).click();
   for(const [index,expected] of ["Image analysis failed.","Image analysis timed out."].entries()){
    stage="vision_failure_"+index;
    await error.filter({hasText:expected}).waitFor();
    assert.equal(await error.count(),1);
    assert.equal(count(),index+1);
    assert.equal(await page.locator("#chatContent .user-message,#chatContent .assistant-message").count(),10);
    assert.equal(await input.inputValue(),"What color is this?");
    assert.equal(await preview.getAttribute("src"),image);
    assert.equal(await drive.getAttribute("aria-pressed"),"true");
    await page.waitForFunction(()=>{
     const box=document.querySelector(".orivane-send-error")?.getBoundingClientRect();
     return box&&box.top>=0&&box.bottom<=document.querySelector("#chatForm").getBoundingClientRect().top;
    });
    await page.getByRole("button",{name:"Retry",exact:true}).click();
   }
   stage="vision_recovery";
   await page.locator("#chatContent .assistant-message-content").filter({hasText:"A blue background."}).waitFor();
   await preview.waitFor({state:"detached"});
   assert.equal(await error.count(),0);
   assert.equal(await page.locator("#chatContent .user-message").count(),6);
   assert.equal(await page.locator("#chatContent .assistant-message").count(),6);
   assert.equal(count(),3);
   assert.ok(sent.every(x=>x.image===image&&x.messages.length===1&&!x.reviewOnly&&!x.overdrive));
   assert.equal(await drive.getAttribute("aria-pressed"),"true");
  });
 });
 await check("Browser: pasted and keyboard-inserted GIFs stay animated and send one vision attachment",()=>withPage(local,(_,payload)=>{
  assert.match(payload.image,/^data:image\/jpeg;base64,/);
  assert.match(payload.messages.at(-1).content,/3 sampled frames/);
  return json("The GIF changes colors.");
 },async(page,count)=>{
  const encoded="R0lGODlhEAAMAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAEgAAACwAAAAAEAAMAAAIGQABCBxIsKDBgwgTKlzIsKHDhxAjSpwoMCAAIfkEARIAAQAsAAAAABAADACBAAD/AAAAAAAAAAAACBkAAQgcSLCgwYMIEypcyLChw4cQI0qcKDAgACH5BAESAAEALAAAAAAQAAwAgQD/AAAAAAAAAAAAAAgZAAEIHEiwoMGDCBMqXMiwocOHECNKnCgwIAA7";
  const input=page.locator("#promptInput");
  assert.equal(await input.evaluate(element=>getComputedStyle(element).getPropertyValue("-webkit-user-modify")),"read-write");
  const insertGIF=type=>input.evaluate((element,{gif,type})=>{
   const transfer=new DataTransfer();
   transfer.items.add(new File([Uint8Array.from(atob(gif),char=>char.charCodeAt(0))],"colors.gif",{type:"image/gif"}));
   const options={bubbles:true,cancelable:true};
   const event=type==="beforeinput"
    ? new InputEvent(type,{...options,inputType:"insertFromPaste",dataTransfer:transfer})
    : new ClipboardEvent(type,{...options,clipboardData:transfer});
   element.dispatchEvent(event);
   return event.defaultPrevented;
  },{gif:encoded,type});
  assert.equal(await insertGIF("paste"),true);
  await page.locator("#orivaneAttachmentTray img").waitFor();
  await page.getByRole("button",{name:"Remove GIF"}).click();
  assert.equal(await insertGIF("beforeinput"),true);
  const preview=page.locator("#orivaneAttachmentTray img");
  await preview.waitFor();
  assert.equal(await preview.getAttribute("src"),"data:image/gif;base64,"+encoded);
  assert.equal(count(),0);
  const row=await send(page,"What changes in this GIF?");
  assert.match(await body(row),/changes colors/);
  assert.equal(count(),1);
  assert.equal(await page.locator("#chatContent .user-message img").getAttribute("src"),"data:image/gif;base64,"+encoded);
  assert.equal(await preview.count(),0);
 }));
 await check("Browser: native Ctrl+V and explicit clipboard read attach PNG with removable preview",()=>withPage(local,(_,payload)=>{
  assert.match(payload.image,/^data:image\/jpeg;base64,/);
  return json("Image received.");
 },async(page,count)=>{
  await page.context().grantPermissions(["clipboard-read","clipboard-write"]);
  await page.evaluate(async()=>{
   const canvas=document.createElement("canvas");canvas.width=32;canvas.height=32;
   canvas.getContext("2d").fillRect(0,0,32,32);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
   await navigator.clipboard.write([new ClipboardItem({"image/png":blob})]);
  });
  const input=page.locator("#promptInput"),preview=page.locator("#orivaneAttachmentTray img");
  await input.fill("Keep this draft");
  await input.press("Control+V");
  await preview.waitFor();
  assert.equal(await input.inputValue(),"Keep this draft");
  await page.getByRole("button",{name:"Remove image",exact:true}).click();
  await page.getByRole("button",{name:"Attachments and tools",exact:true}).click();
  await page.getByRole("button",{name:"Paste image",exact:true}).click();
  await preview.waitFor();
  assert.match(await preview.getAttribute("src"),/^data:image\/jpeg;base64,/);
  assert.equal(count(),0);
  const row=await send(page,"Describe this screenshot");
  assert.match(await body(row),/Image received/);
  assert.equal(count(),1);
  assert.equal(await preview.count(),0);
 }));
 await check("Browser: clipboard denial, missing API, text-only clipboard, file picker and drop fallbacks",()=>withPage(local,()=>json("Unexpected reply"),async(page,count)=>{
  await page.getByRole("button",{name:"Attachments and tools",exact:true}).click();
  const button=page.getByRole("button",{name:"Paste image",exact:true});
  const preview=page.locator("#orivaneAttachmentTray img");
  await page.evaluate(()=>{Object.defineProperty(navigator.clipboard,"read",{configurable:true,value:async()=>{throw new DOMException("Denied","NotAllowedError");}});});
  await button.click();
  await page.waitForFunction(()=>document.querySelector(".chat-note").textContent.includes("blocked"));
  assert.equal(await preview.count(),0);
  await page.evaluate(()=>{Object.defineProperty(navigator.clipboard,"read",{configurable:true,value:undefined});});
  await button.click();
  assert.match(await page.locator(".chat-note").innerText(),/unavailable/);
  await page.evaluate(()=>{Object.defineProperty(navigator.clipboard,"read",{configurable:true,value:async()=>[{types:["text/plain"]}]});});
  await button.click();
  await page.waitForFunction(()=>document.querySelector(".chat-note").textContent.includes("No image"));
  const png=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=16;c.height=16;return c.toDataURL("image/png").split(",")[1];});
  await page.locator("#orivaneImageInput").setInputFiles({name:"screenshot.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
  await preview.waitFor();
  await page.getByRole("button",{name:"Remove image",exact:true}).click();
  const prevented=await page.locator("#chatForm").evaluate((form,png)=>{
   const transfer=new DataTransfer();transfer.items.add(new File([Uint8Array.from(atob(png),c=>c.charCodeAt(0))],"drop.png",{type:"image/png"}));
   const event=new DragEvent("drop",{bubbles:true,cancelable:true,dataTransfer:transfer});
   form.dispatchEvent(event);return event.defaultPrevented;
  },png);
  assert.equal(prevented,true);
  await preview.waitFor();
  assert.match(await page.locator("#orivaneAttachmentTray").innerText(),/drop.png/);
  assert.equal(count(),0);
 }));
 await check("Browser: Gboard rich GIF field accepts keyboard media and preserves animation and draft",()=>withPage(local,(_,payload)=>{
  assert.match(payload.image,/^data:image\/jpeg;base64,/);
  assert.match(payload.messages.at(-1).content,/3 sampled frames/);
  return json("Keyboard GIF received.");
 },async(page,count)=>{
  const encoded="R0lGODlhEAAMAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAEgAAACwAAAAAEAAMAAAIGQABCBxIsKDBgwgTKlzIsKHDhxAjSpwoMCAAIfkEARIAAQAsAAAAABAADACBAAD/AAAAAAAAAAAACBkAAQgcSLCgwYMIEypcyLChw4cQI0qcKDAgACH5BAESAAEALAAAAAAQAAwAgQD/AAAAAAAAAAAAAAgZAAEIHEiwoMGDCBMqXMiwocOHECNKnCgwIAA7";
  const input=page.locator("#promptInput"),picker=page.getByRole("button",{name:"Keyboard GIF",exact:true});
  const target=page.getByRole("textbox",{name:"Gboard GIF insertion field"}),preview=page.locator("#orivaneAttachmentTray img");
  await input.fill("Preserve my message");
  await page.getByRole("button",{name:"Attachments and tools",exact:true}).click();
  await picker.click();
  assert.equal(await target.evaluate(e=>e.isContentEditable&&document.activeElement===e),true);
  const insert=type=>target.evaluate((element,{gif,type})=>{
   const data=new DataTransfer();
   if(type==="paste"){
    data.setData("text/html","<img src='https://invalid.example/gif.gif'>");
   }else{
    const canvas=document.createElement("canvas");canvas.width=2;canvas.height=2;
    const png=canvas.toDataURL().split(",")[1];
    data.items.add(new File([Uint8Array.from(atob(png),c=>c.charCodeAt(0))],"still.png",{type:"image/png"}));
    data.items.add(new File([Uint8Array.from(atob(gif),c=>c.charCodeAt(0))],"keyboard.gif",{type:"application/octet-stream"}));
   }
   const event=type==="paste"?new ClipboardEvent("paste",{bubbles:true,cancelable:true,clipboardData:data}):new InputEvent("beforeinput",{bubbles:true,cancelable:true,inputType:"insertFromPaste",dataTransfer:data});
   element.dispatchEvent(event);return event.defaultPrevented;
  },{gif:encoded,type});
  assert.equal(await insert("paste"),true);
  assert.equal(await target.locator("img").count(),0);
  assert.equal(await preview.count(),0);
  assert.equal(await insert("beforeinput"),true);
  await preview.waitFor();
  assert.equal(await preview.getAttribute("src"),"data:image/gif;base64,"+encoded);
  assert.equal(await input.inputValue(),"Preserve my message");
  assert.equal(await page.locator("#orivaneKeyboardGIFPanel").isVisible(),false);
  assert.equal(count(),0);
  const row=await send(page,"Describe my Gboard GIF");
  assert.match(await body(row),/Keyboard GIF received/);
  assert.equal(count(),1);
 }));
 await check("Browser: unfinished bold is repaired and reported",()=>withPage(local,()=>json("Here is **bold..."),async page=>{
  const row=await send(page,"Unfinished markup test");
  stage="unfinished_bold_render";assert.ok((await body(row)).includes("bold..."));assert.ok(!(await body(row)).includes("**"));assert.equal(await row.locator(".assistant-message-content strong").innerText(),"bold...");
  const events=await page.evaluate(()=>JSON.parse(localStorage.getItem("orivane-report-local-v1")||"[]"));
  stage="unfinished_bold_report";assert.ok(events.some(e=>e.code==="browser_unclosed_bold"&&e.count>0));
 }));
 await check("Browser: clarification card appears without refreshing and submits typed answer",()=>withPage(local,n=>json(n===1?card("clarification","Which color?",[]):"Answer received"),async(page,count)=>{
  const row=await send(page,"Ask a clarification");
  stage="clarification_render";const field=row.locator(".orivane-interactive-card input");
  await field.fill("Blue");stage="clarification_submit";await row.locator(".orivane-interactive-card button").click();
  await page.waitForFunction(()=>!document.querySelector("#chatForm button[type=submit]")?.disabled&&Array.from(document.querySelectorAll("#chatContent .assistant-message")).at(-1)?.textContent.includes("Answer received"));
  assert.equal(count(),2);
  assert.ok(!(await body(row)).includes("ORIVANE_CARD"));
 }));
 await check("Browser: ordinary clarification stays plain text",()=>withPage(local,()=>json("Which color?"),async page=>{
  const row=await send(page,"Ask a normal question");assert.equal(await body(row),"Which color?");assert.equal(await row.locator(".orivane-interactive-card").count(),0);
 }));
 await check("Browser: poll and checklist controls work without refresh",()=>withPage(local,n=>json(n===1?card("poll","Choose",["Blue","Green"]):card("checklist","Tasks",["One","Two"])),async(page,count)=>{
  const row=await send(page,"Make a poll");
  await row.locator(".orivane-interactive-card button").first().click();
  await page.locator(".orivane-interactive-card input[type=checkbox]").first().waitFor();
  await page.waitForFunction(()=>!document.querySelector("#chatForm button[type=submit]")?.disabled);
  const boxes=page.locator(".orivane-interactive-card input[type=checkbox]");assert.equal(await boxes.count(),2);
  await boxes.first().check();assert.equal(await boxes.first().isChecked(),true);assert.equal(count(),2);
 }));
 await check("Browser: empty stream retries and records failure",()=>withPage(local,n=>n===1?sse(""):json("Recovered"),async(page,count)=>{
  const row=await send(page,"Retry test");assert.equal(count(),2);assert.ok((await body(row)).includes("Recovered"));
  const events=await page.evaluate(()=>JSON.parse(localStorage.getItem("orivane-report-local-v1")||"[]"));
  assert.ok(events.some(e=>e.code==="browser_empty_stream"));
 }));
 await check("Browser: compact code, exact clipboard, wrapping and expansion on phone",async()=>{
  const code=["const star = '💡';","  // a blank line follows","","  const html = '<span>literal</span>';",
   ...Array.from({length:90},(_,i)=>"  const veryLongName"+i+" = Math.round("+i+" + 0.3);"),"\tconsole.log(star);"].join("\n");
  const mark="\x60\x60\x60";
  await withPage(local,()=>sse("Example\n"+mark+"file:src/main.js\n"+code+"\n"+mark+"\n\n"+mark+"py\nprint(42)\n"+mark),async(page,count)=>{
   await page.setViewportSize({width:360,height:800});
   const row=await send(page,"Please show the snippet.");
   const cards=row.locator(".oc-card"),first=cards.first();
   stage="card_summary";
   assert.equal(await cards.count(),2);
   assert.equal(await first.locator(".oc-name").innerText(),"src/main.js");
   assert.equal(await first.locator(".oc-count").innerText(),"95 lines");
   assert.equal(await cards.last().locator(".oc-name").innerText(),"Python");
   assert.ok(await first.locator(".oc-key").count());
   assert.equal(await first.locator("code span span").count(),0);
   assert.ok((await first.boundingBox()).height<400);
   const more=first.getByRole("button",{name:"Show all 95 lines"});
   assert.equal(await more.getAttribute("aria-expanded"),"false");
   const wrap=first.getByRole("button",{name:"Wrap lines"});
   assert.equal(await wrap.getAttribute("aria-pressed"),"true");
   stage="copy_compact";
   await page.context().grantPermissions(["clipboard-read","clipboard-write"],{origin:local});
   await first.getByRole("button",{name:"Copy code",exact:true}).click();
   await first.getByRole("button",{name:"Copied",exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),code);
   stage="expand_source";await more.click();
   assert.equal(await first.locator("pre code").textContent(),code);
   await wrap.click();assert.equal(await wrap.getAttribute("aria-pressed"),"false");
   for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:800});
    const bounds=await first.boundingBox();assert.ok(bounds.x>=-1&&bounds.x+bounds.width<=width+1);
    assert.ok(await first.evaluate(el=>el.scrollWidth-el.clientWidth<=1));
   }
   await first.getByRole("button",{name:"Collapse code"}).click();
   assert.equal(await more.getAttribute("aria-expanded"),"false");
   assert.equal(count(),1);
  });
 });
 await check("Browser: speech toggle, live code updates and Stop work during a delayed stream",()=>withPage(local,()=>json("Unexpected remote request"),async(page,count)=>{
  await page.setViewportSize({width:360,height:800});
  // Use a speech spy before the local fixture initializes, independent of OS voices.
  stage="voice_fixture";
  await page.addInitScript(()=>{
   if(window!==window.top)return;
   window.spoken=[];window.stopped=0;
   Object.defineProperty(window,"speechSynthesis",{value:{
    speak(line){window.spoken.push(line.text);},cancel(){window.stopped++;}
   }});
   Object.defineProperty(window,"SpeechSynthesisUtterance",{value:class {constructor(text){this.text=text;}}});
  });
  await page.reload({waitUntil:"domcontentloaded"});
  await page.locator("#promptInput").waitFor();
  stage="simulate_stream";
  // Hold a synthetic response open until the user presses Stop.
  await page.evaluate(()=>{
   const real=window.fetch;
   window.fetch=async(url,options)=>{
    if(!options?.body||!String(options.body).includes("test a long snippet"))return real(url,options);
    const encoder=new TextEncoder(),msg=packet=>encoder.encode("data: "+JSON.stringify(packet)+"\n\n");
    return new Response(new ReadableStream({start(c){
     c.enqueue(msg({orivaneEvent:"request-started"}));
     c.enqueue(msg({orivaneEvent:"answer-started"}));
     c.enqueue(msg({response:"Here it is.\n\x60\x60\x60js\nconst n = 1;\nconsole.log(n);"}));
     window.moreCode=()=>c.enqueue(msg({response:"\nconst m = n+1;"}));
    }}),{headers:{"Content-Type":"text/event-stream"}});
   };
  });
  await page.locator("#promptInput").fill("test a long snippet");
  await page.locator(submitSelector).click();
  stage="live_preview";
  const writing=page.locator(".oc-writing");await writing.waitFor();
  assert.match(await page.locator(".od-stage").innerText(),/writing the code/i);
  assert.equal(await page.locator(".od-measure").innerText(),"2 lines");
  assert.equal(await page.locator(".od-live .od-speaker").getAttribute("aria-pressed"),"false");
  assert.ok(await page.locator(".od-live").evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  assert.equal(await writing.locator("pre code").textContent(),"const n = 1;\nconsole.log(n);");
  stage="live_speech";
  await page.locator(".od-live .od-speaker").click();
  assert.equal(await page.locator(".od-live .od-speaker").getAttribute("aria-pressed"),"true");
  assert.deepEqual(await page.evaluate(()=>window.spoken),["I’m writing the code…"]);
  stage="incremental_update";
  const first=await writing.elementHandle();
  await page.evaluate(()=>window.moreCode());
  await page.getByText("3 lines",{exact:true}).waitFor();
  assert.ok(await first.evaluate(el=>el.isConnected));
  assert.match(await writing.locator("pre code").textContent(),/const m = n\+1;/);
  stage="stop_live_code";
  await page.getByRole("button",{name:"Stop generation"}).click();
  await page.locator(".od-live").waitFor({state:"hidden"});
  assert.equal(await page.locator("#promptInput").inputValue(),"test a long snippet");
  assert.equal(await writing.count(),0);assert.equal(count(),0);
  assert.equal(await page.evaluate(()=>window.stopped),1);
 }));
 await check("Browser: a misplaced file label stays out of the source and download",()=>withPage(local,()=>sse("\x60\x60\x60html\nfile:index.html\n<!doctype html>\n<main>Hello</main>\n\x60\x60\x60"),async page=>{
  const row=await send(page,"File test");
  stage="file_metadata";
  assert.equal(await row.locator(".oc-name").innerText(),"index.html");
  assert.equal(await row.locator("pre code").textContent(),"<!doctype html>\n<main>Hello</main>");
  const save=row.getByRole("button",{name:"Download file",exact:true});
  assert.equal(await save.count(),1);
  stage="file_data";
  const [file]=await Promise.all([page.waitForEvent("download"),save.click()]);
  assert.equal(file.suggestedFilename(),"index.html");
  assert.equal(fs.readFileSync(await file.path(),"utf8"),"<!doctype html>\n<main>Hello</main>");
 }));
 await check("Browser: inline code and file fences stay literal",()=>withPage(local,()=>json("Example: \x60**literal**\x60\n\n\x60\x60\x60file:example.txt\n**unchanged**\n\x60\x60\x60"),async page=>{
  const row=await send(page,"Code test");
  stage="inline_code_render";assert.equal(await row.locator(".assistant-message-content p code").innerText(),"**literal**");
  stage="file_code_render";assert.ok((await row.locator(".assistant-message-content pre code").innerText()).includes("**unchanged**"));
  stage="file_download_control";assert.equal(await row.getByRole("button",{name:"Download file",exact:true}).count(),1);
 }));
 await check("Browser: expandable answers, saved replies and follow-up drafts",()=>withPage(local,()=>json("Main answer.\n\n> [!TIP]\n> **Useful advice**\n\n> [!DETAILS]\n> Extra detail"),async(page,count)=>{
  const row=await send(page,"Test new chat tools");
  assert.equal(await row.locator(".orivane-callout-tip strong").first().innerText(),"Tip");
  const detail=row.locator("details.orivane-callout-details");
  assert.equal(await detail.getAttribute("open"),null);
  await detail.locator("summary").click();
  assert.notEqual(await detail.getAttribute("open"),null);
  await row.getByRole("button",{name:"Save reply",exact:true}).click();
  if(!(await page.locator("details.compact-more").evaluate(n=>n.open)))await page.locator("details.compact-more > summary").click();
  await page.getByRole("button",{name:"Saved replies",exact:true}).click();
  assert.ok((await page.locator("#orivaneSavedReplies").innerText()).includes("Main answer"));
  await row.getByRole("button",{name:"Follow-up",exact:true}).click();
  await row.getByRole("button",{name:"Shorter",exact:true}).click();
  assert.ok((await page.locator("#promptInput").inputValue()).includes("Make this reply shorter"));
  assert.equal(count(),1);
  await page.locator("#orivaneSavedReplies").getByRole("button",{name:"Remove",exact:true}).click();
  assert.ok((await page.locator("#orivaneSavedReplies").innerText()).includes("No saved replies"));
 }));
 await check("Browser: Reflex arithmetic, loop cleanup, and timing history",()=>withPage(local,()=>sse("Useful answer.\n"+"X T$$\n".repeat(20)),async(page,count)=>{
  const calc=await send(page,"What is 17 times 6? Answer with the number only.");
  stage="local_result";assert.equal((await body(calc)).trim(),"102");assert.equal(count(),0);
  const answer=await send(page,"Explain how plants grow in spring.");
  stage="loop_cleanup";const content=await body(answer);
  assert.match(content,/Useful answer/);assert.doesNotMatch(content,/X T\$/);
  assert.match(content,/stopped because my answer started repeating/i);
  stage="saved_answer";assert.doesNotMatch(await page.evaluate(()=>conversation.at(-1).content),/X T\$/);
  stage="open_observatory";
  await page.getByRole("button",{name:"Observatory",exact:true}).click();
  const panel=page.locator("#odPanel");
  await panel.getByText("First text",{exact:true}).waitFor();
  assert.match(await panel.locator(".od-log").innerText(),/Reflex/);assert.equal(count(),1);
 }));
 await check("Browser: multi-file preview, inspector and snapshot restore",()=>withPage(local,()=>json("Unexpected remote answer"),async(page,count)=>{
  stage="projects_nav";await page.getByRole("button",{name:"Workspaces",exact:true}).click();
  const panel=page.locator("#odPanel");
  await panel.getByRole("button",{name:/^Forge Projects/i}).click();
  const source=panel.getByLabel("File source");
  stage="default_project";assert.match(await source.inputValue(),/main\.js/);
  stage="run_project";await panel.getByRole("button",{name:"Run preview"}).click();
  const frame=page.frameLocator(".od-preview");
  await frame.getByText("0 of 4 complete",{exact:true}).waitFor();
  stage="debugger_ready";await panel.locator(".od-console").getByText(/Ready.*5 interactive/).waitFor();
  // Wait for the loaded iframe and the debugger row to settle before the real pointer click.
  const box=frame.getByRole("checkbox",{name:"Write down the expected result",exact:true});
  stage="project_click";await clickPreviewControl(box);
  stage="project_checked";await frame.getByText("1 of 4 complete",{exact:true}).waitFor();
  assert.ok(await box.isChecked());
  stage="project_reset";await frame.getByRole("button",{name:"Reset",exact:true}).click();
  await frame.getByText("0 of 4 complete",{exact:true}).waitFor();assert.ok(!await box.isChecked());
  await panel.getByRole("button",{name:"Stop preview"}).click();
  assert.equal(await panel.locator("iframe").count(),0);
  stage="save_version";await panel.getByRole("button",{name:"Snapshot",exact:true}).click();
  await panel.getByText(/Saved a project snapshot/).waitFor();
  await source.fill("<h1>changed</h1>");
  await panel.getByText("Code Time Machine",{exact:true}).click();
  page.once("dialog",d=>d.accept());
  stage="restore_version";await panel.getByRole("button",{name:"Restore",exact:true}).click();
  await page.waitForFunction(()=>document.querySelector("#odPanel .od-code").value.includes("main.js"));
  stage="phone_builder";await page.setViewportSize({width:390,height:830});
  assert.ok(await panel.locator(".od-view").evaluate(el=>el.scrollWidth-el.clientWidth<=1));
  assert.equal(count(),0);
 }));
 await check("Browser: offline workflow, Dream and World on a phone",()=>withPage(local,()=>json("Unexpected remote answer"),async(page,count)=>{
  await page.setViewportSize({width:390,height:830});
  stage="phone_workspace";await page.getByRole("button",{name:"Build a tool",exact:true}).click();
  const panel=page.locator("#odPanel");
  const open=async name=>{
   await panel.getByRole("button",{name:"All workspaces"}).click();
   await panel.getByRole("button",{name}).click();
  };
  stage="workflow";await open(/^Workflow builder/i);
  await panel.getByRole("button",{name:"Add",exact:true}).click();
  await panel.getByLabel("Input",{exact:true}).fill(" First\nFirst\n Second ");
  await panel.getByRole("button",{name:"Run locally"}).click();
  assert.equal(await panel.getByLabel("Output",{exact:true}).inputValue(),"First\nSecond");
  stage="world";await open(/^World\b/i);
  await panel.getByRole("button",{name:"Step one day"}).click();await panel.getByText(/Day 1 .*plants/).waitFor();
  stage="dream";await open(/^Dream\b/i);
  await panel.getByRole("button",{name:"Generate idea"}).click();await panel.getByRole("button",{name:"Draft in chat"}).waitFor();
  assert.equal(count(),0);
 }));
 await check("Browser: Arena compares two modes without adding chat turns",()=>withPage(local,(_,payload)=>json("Model mode "+payload.mode),async(page,count)=>{
  stage="arena_open";await page.getByRole("button",{name:"Workspaces",exact:true}).click();
  const panel=page.locator("#odPanel");
  await panel.getByRole("button",{name:/^Arena\b/}).click();
  await panel.getByLabel("Task",{exact:true}).fill("Describe this planet.");
  stage="arena_run";await panel.getByRole("button",{name:"Run reviews"}).click();
  await panel.getByText("Model mode fast",{exact:true}).waitFor();
  await panel.getByText("Model mode pro",{exact:true}).waitFor();
  stage="arena_select";await panel.getByRole("button",{name:"Prefer Answer B"}).click();
  assert.match(await panel.locator(".od-pick").innerText(),/Model mode pro/);
  assert.equal(count(),2);
  assert.equal(await page.evaluate(()=>conversation.length),0);
 }));
 const webFixture=["\x60\x60\x60file:index.html",'<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><button id="ready">Toggle button</button><script src="main.js"><\/script></body></html>',"\x60\x60\x60","\x60\x60\x60file:main.js",'document.querySelector("#ready").onclick=e=>e.target.textContent="Changed";',"\x60\x60\x60"].join("\n");
 await check("Browser: phone preview measures its frame and accepts a touch after a one-pass fix",()=>withPage(local,()=>json("Unexpected model request"),async(page,count)=>{
  const panel=page.locator("#odPanel");
  await page.setViewportSize({width:430,height:880});
  await page.evaluate(()=>{
   const files=new Map([["index.html",'<html><head></head><body><button style="height:26px" id="try">Try it</button><script src="main.js?v=4"></script></body></html>'],
    ["main.js",'document.getElementById("try").onclick=e=>e.target.textContent="Tapped"']]);
   window.OrivaneDesk.open("builder",{files,name:"Phone check"});
  });
  const phone=panel.getByRole("button",{name:"Test phone layout"});
  const output=panel.locator(".od-console");
  stage="phone_preview";await phone.click();
  await output.getByText(/Missing viewport/).waitFor();
  assert.match(await output.innerText(),/390 × 740 px.*1 under 40 px/);
  assert.equal(await panel.locator("iframe").getAttribute("sandbox"),"allow-scripts");
  page.once("dialog",d=>d.accept());
  stage="viewport_fix";await panel.getByRole("button",{name:"Add viewport"}).click();
  await panel.locator("iframe").waitFor({state:"detached"});
  assert.match(await panel.getByLabel("File source").inputValue(),/width=device-width/);
  await phone.click();
  await output.getByText(/390 × 740 px/).waitFor();
  assert.doesNotMatch(await output.innerText(),/Missing viewport/);
  stage="tap_control";
  const preview=panel.frameLocator('iframe[title="Phone preview"]');
  await preview.getByRole("button",{name:"Try it"}).tap();
  await preview.getByRole("button",{name:"Tapped"}).waitFor();
  await output.getByText(/touch reached BUTTON/).waitFor();
  await panel.getByRole("button",{name:"Stop preview"}).click();
  assert.equal(await panel.locator("iframe").count(),0);assert.equal(count(),0);
 },true));
 await check("Browser: Overdrive V2 reserves one Phoenix repair and keeps both project files",()=>withPage(local,(n,b)=>{
  if(n===1&&b.reviewOnly)return json("Use a small page.");
  if(n===2&&b.developerMode)return json(webFixture.slice(0,-12));
  if(n===3&&!b.stream)return json(webFixture);
  return json("Unexpected response.");
 },async(page,count)=>{
  stage="arm_code";await page.getByRole("button",{name:"Overdrive",exact:true}).click();
  await page.getByRole("button",{name:"Arm next text reply"}).click();
  const reply=await send(page,"Write JavaScript code for a web app with index.html and main.js.");
  stage="checked_replacement";assert.equal(count(),3);
  assert.match(await body(reply),/2 complete files/);
  assert.equal(await reply.locator("iframe[src],iframe[srcdoc],iframe:visible").count(),0);
  assert.match(await reply.locator(".od-time").textContent(),/All file blocks recovered/);
 }));
 await check("Browser: interrupted developer stream stays inert if the retry drops a file",()=>withPage(local,n=>{
  if(n>1)return json("Here is something else.");
  const draft=sse(webFixture.slice(0,-12));
  draft.body=draft.body.split('data: {"orivaneEvent":"done"}')[0];
  return draft;
 },async(page,count)=>{
  stage="partial_stream";
  await page.locator("#promptInput").fill("Write JavaScript code for a web app with index.html and main.js.");
  await page.locator(submitSelector).click();
  const notice=page.locator(".orivane-send-error");
  await notice.getByText(/View unfinished code/).click();
  assert.match(await notice.locator("pre").innerText(),/file:main.js/);
  assert.equal(await notice.locator("iframe,script").count(),0);
  assert.equal(count(),2);
  await notice.getByRole("button",{name:"Dismiss"}).click();
  assert.equal(await notice.count(),0);
 }));
 await check("Browser: game targets, source checks and one authorized Forge recovery",()=>withPage(local,n=>json(n===1?webFixture.slice(0,-12):webFixture),async(page,count)=>{
  await page.getByRole("button",{name:"Workspaces",exact:true}).click();
  const panel=page.locator("#odPanel");
  await panel.getByRole("button",{name:/^Forge Projects/i}).click();
  const brief=panel.getByLabel("Brief",{exact:true}),target=panel.getByLabel("Target",{exact:true});
  stage="target";await brief.fill("Make a Roblox game");assert.equal(await target.inputValue(),"Roblox");
  stage="manual_target";await target.selectOption("Unity");await brief.fill("Build a web app");assert.equal(await target.inputValue(),"Unity");
  stage="detect_target";await panel.getByText("Auto-detect target",{exact:true}).click();assert.equal(await target.inputValue(),"Web");
  stage="preflight";await panel.getByText("Check project",{exact:true}).click();await panel.getByText(/Web source checks passed/).waitFor();
  stage="recovery";await panel.getByRole("checkbox",{name:/Allow one Phoenix/}).check();
  page.once("dialog",d=>d.accept());await panel.getByRole("button",{name:"Build with AI",exact:true}).click();
  await panel.getByText(/Phoenix recovered a complete replacement/).waitFor();
  assert.equal(count(),2);assert.equal(await panel.locator("iframe").count(),0);
  assert.match(await panel.getByLabel("File source").inputValue(),/Launch plan/);
  stage="zip";const zip=page.waitForEvent("download");
  await panel.getByRole("button",{name:"Source ZIP"}).click();
  assert.match((await zip).suggestedFilename(),/\.zip$/);
 }));
 await check("Browser: build from a brief, inspect files, then explicitly preview",()=>withPage(local,()=>json(webFixture),async(page,count)=>{
  stage="new_project";await page.getByRole("button",{name:"Workspaces",exact:true}).click();
  const panel=page.locator("#odPanel");
  await panel.getByRole("button",{name:/^Forge Projects/i}).click();
  await panel.getByLabel("Brief",{exact:true}).fill("Make a toggle button.");
  const source=panel.getByLabel("File source");
  const original=await source.inputValue();
  page.once("dialog",d=>d.accept());stage="generate_project";
  await panel.getByRole("button",{name:"Build with AI",exact:true}).click();
  await panel.getByLabel("Review file").waitFor();
  assert.equal(await source.inputValue(),original);assert.equal(await panel.locator("iframe").count(),0);
  assert.equal(count(),1);
  stage="inspect_generated_files";await panel.getByLabel("Review file").selectOption("main.js");
  assert.match(await panel.locator(".od-output:visible").innerText(),/Changed/);
  page.once("dialog",d=>d.accept());
  await panel.getByRole("button",{name:"Open proposed project",exact:true}).click();
  stage="generated_editor";assert.match(await source.inputValue(),/Toggle button/);
  assert.equal(await panel.locator("iframe").count(),0);
  await panel.getByRole("button",{name:"Run preview"}).click();
  const frame=page.frameLocator(".od-preview");
  stage="generated_ready";await panel.locator(".od-console").getByText(/Ready.*1 interactive/).waitFor();
  stage="generated_interaction";await clickPreviewControl(frame.getByRole("button",{name:"Toggle button"}));
  stage="generated_changed";
  await frame.getByRole("button",{name:"Changed"}).waitFor();
 }));
 await check("Browser: preview chat files and open the original source tree in Forge",()=>withPage(local,()=>json(webFixture),async(page,count)=>{
  const reply=await send(page,"Write a web button in two files.");
  stage="chat_project_preview";await reply.getByRole("button",{name:/Play \/ Preview/}).click();
  const frame=reply.frameLocator("iframe[title='Generated application preview']");
  await clickPreviewControl(frame.getByRole("button",{name:"Toggle button"}));
  await frame.getByRole("button",{name:"Changed"}).waitFor();
  stage="stop_chat_project";await reply.getByRole("button",{name:"Stop preview"}).click();
  assert.equal(await reply.locator("iframe:visible").count(),0);
  stage="chat_to_forge";await reply.getByRole("button",{name:"Open files in Forge Projects"}).click();
  const panel=page.locator("#odPanel");
  stage="chat_project_opened";await panel.getByRole("heading",{name:"Forge · Projects",exact:true}).waitFor();
  const editing=panel.getByRole("combobox",{name:"Editing",exact:true});
  stage="chat_project_file_list";await editing.waitFor();
  assert.deepEqual(await editing.locator("option").allTextContents(),["index.html","main.js"]);
  assert.equal(await editing.inputValue(),"index.html");
  stage="chat_select_script";await editing.selectOption({value:"main.js"});
  stage="chat_project_script";assert.match(await panel.getByLabel("File source").inputValue(),/Changed/);
  stage="chat_select_html";await editing.selectOption({value:"index.html"});
  assert.match(await panel.getByLabel("File source").inputValue(),/Toggle button/);
  assert.equal(await panel.locator("iframe").count(),0);assert.equal(count(),1);
 }));
 await check("Browser: instant preview and conversions use zero model requests",()=>withPage(local,()=>json("Unexpected remote answer"),async(page,count)=>{
  const input=page.locator("#promptInput"),preview=page.locator(".od-predict");
  stage="inline_conversion";await input.fill("2 GiB to MiB");
  await preview.filter({hasText:"2048 MiB"}).waitFor();
  assert.equal(count(),0);assert.equal(await page.locator("#chatContent .user-message").count(),0);
  stage="clear_preview";await input.fill("1 GB to kg");await preview.waitFor({state:"hidden"});
  const result=await send(page,"2 GiB to MiB");
  stage="byte_units";assert.equal((await body(result)).trim(),"2048 MiB");assert.equal(count(),0);
  const pct=await send(page,"15% of 240");
  stage="percentage";assert.equal((await body(pct)).trim(),"36");assert.equal(count(),0);
  await preview.waitFor({state:"hidden"});
 }));
 await check("Browser: edit and retry preserve earlier versions and unsent drafts",()=>withPage(local,(n,p)=>json("Version "+n+" from "+p.messages.length+" messages."),async(page,count)=>{
  await send(page,"Tell me about Mars.");const row=await send(page,"Describe Venus.");
  const editor=page.locator("dialog.od-edit"),input=page.locator("#promptInput");
  const ctl=(parent,name)=>parent.getByRole("button",{name,exact:true});
  stage="continue_draft";await ctl(row,"Follow-up").click();await ctl(row,"Continue").click();
  assert.match(await input.inputValue(),/^Continue from the end/);assert.equal(count(),2);
  await input.fill("My unsent draft");
  stage="cancel_editor";const user=page.locator("#chatContent .user-message").first();
  await ctl(user,"Edit").click();assert.equal(await editor.locator("textarea").inputValue(),"Tell me about Mars.");
  await ctl(editor,"Cancel").click();assert.equal(count(),2);
  stage="fork_first";await ctl(user,"Edit").click();await editor.locator("textarea").fill("Tell me about Jupiter.");
  await ctl(editor,"Send as new chat").click();
  await row.getByText("Version 3 from 1 messages.",{exact:true}).first().waitFor();
  stage="retained_draft";assert.equal(await input.inputValue(),"My unsent draft");
  assert.equal(await page.locator("#chatContent .user-message").count(),1);
  assert.equal(await page.locator("#chatHistory .history-item").count(),2);
  stage="open_original";await ctl(row,"Original chat").click();
  assert.match(await body(row),/Version 2 from 3 messages/);
  stage="retry_last";await ctl(row,"Follow-up").click();await ctl(row,"Try again").click();
  assert.equal(await editor.locator("textarea").inputValue(),"Describe Venus.");
  await ctl(editor,"Send as new chat").click();
  await row.getByText("Version 4 from 3 messages.",{exact:true}).first().waitFor();
  stage="separate_histories";assert.equal(await page.locator("#chatHistory .history-item").count(),3);
  assert.equal(count(),4);
 }));
 await check("Browser: interrupted edit restores the original and keeps failed text available",()=>withPage(local,n=>n===1?json("Saved response."):{status:429,contentType:"application/json",body:JSON.stringify({error:"Please retry later.",code:"model_rate_limited"})},async(page,count)=>{
  const row=await send(page,"What makes the sky blue?");
  stage="mobile_editor";await page.setViewportSize({width:390,height:790});
  await page.locator("#chatContent .user-message").getByRole("button",{name:"Edit",exact:true}).click();
  const dialog=page.locator("dialog.od-edit");
  assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth));
  await dialog.locator("textarea").fill("What makes sunsets red?");
  stage="provider_refuses";await dialog.getByRole("button",{name:"Send as new chat"}).click();
  await page.locator(".orivane-send-error").waitFor();
  stage="restore_original";assert.match(await body(row),/Saved response/);
  assert.equal(await page.locator("#promptInput").inputValue(),"What makes sunsets red?");
  assert.equal(await page.locator("#chatHistory .history-item").count(),1);assert.equal(count(),2);
 }));
 await check("Browser: a busy provider preserves new and failed draft text without resubmitting",async()=>{
  let release,seen;
  const pending=new Promise(resolve=>{release=resolve;}),started=new Promise(resolve=>{seen=resolve;});
  await withPage(local,async()=>{seen();await pending;return {status:429,contentType:"application/json",body:JSON.stringify({code:"model_rate_limited",error:"Please retry later."})};},async(page,count)=>{
   const input=page.locator("#promptInput");
   stage="hold_reply";await input.fill("Where is Mercury?");await page.locator(submitSelector).click();
   try{
    await Promise.race([started,new Promise((_,reject)=>setTimeout(()=>reject(Error("No request")),5000))]);
    await input.fill("New draft");
   }finally{release();}
   stage="recover_text";await page.getByText("View failed prompt",{exact:true}).click();
   await input.fill("My newer draft");
   assert.equal(await page.locator(".od-recover pre").innerText(),"Where is Mercury?");
   assert.equal(await input.inputValue(),"My newer draft");assert.equal(count(),1);
   assert.equal(await page.locator("#chatContent .user-message").count(),0);
   stage="dismiss_recovery";await page.locator(".orivane-send-error").getByRole("button",{name:"Dismiss"}).click();
   assert.equal(await page.locator(".od-recover").count(),0);
   assert.equal(await input.inputValue(),"My newer draft");assert.equal(count(),1);
  });
 });
 await check("Browser: Fast reply length applies only when appropriate",async()=>{
  const texts=[];
  await withPage(local,(n,p)=>{texts.push(p.messages.at(-1).content);return json("Sample text.");},async(page,count)=>{
   stage="open_speed";await page.getByRole("button",{name:"Workspaces",exact:true}).click();
   const panel=page.locator("#odPanel");
   await panel.getByRole("button",{name:/^Chat speed/i}).click();
   stage="select_brief";await panel.getByLabel("Fast reply length").selectOption("brief");
   await panel.getByRole("button",{name:"Save settings",exact:true}).click();
   await panel.getByRole("button",{name:"Close workspace"}).click();
   await send(page,"Why are clouds white?");
   stage="brief_sent";assert.match(texts[0],/Lead with the answer/);
   await send(page,"Give a detailed answer about rain.");
   stage="explicit_request_wins";assert.doesNotMatch(texts[1],/Lead with the answer/);assert.equal(count(),2);
  });
 });
 const chatPanel=page=>page.locator('#odPanel[data-page="chatTools"]');
 const tap=(area,name)=>area.getByRole("button",{name,exact:true}).click();
 async function openChatTools(page){
  stage="tools_open";await page.locator(".od-chat-tools").click();
  const panel=chatPanel(page);await panel.getByRole("button",{name:"Turns",exact:true}).waitFor();return panel;
 }
 await check("Browser: turn notes, tasks, bookmarks, focus mode and history privacy",async()=>{
  const requests=[];
  await withPage(local,(n,p)=>{requests.push(p);return json("- [ ] Take the train\n- Visit the square\n\nWalk 250 m.");},async(page,count)=>{
   await send(page,"Plan a trip to the city.");
   const panel=await openChatTools(page);
   stage="save_turn_note";await tap(panel,"Star turn 1");
   await panel.getByText("Add note",{exact:true}).click();
   await panel.getByLabel("Note for turn 1").fill("Personal reminder ABC");
   await tap(panel,"Save note");
   await panel.getByLabel("Filter turns").selectOption("star");
   assert.equal(await panel.locator(".ct-note").innerText(),"Personal reminder ABC");
   stage="task_list";await tap(panel,"Tasks");
   await panel.getByRole("button",{name:"Add from turn 1"}).first().click();
   await panel.getByRole("checkbox",{name:"Take the train"}).check();
   await panel.getByLabel("New task").fill("Private item XYZ");await tap(panel,"Add task");
   await panel.getByText("1 of 2 done",{exact:true}).waitFor();
   stage="rename_history";await tap(panel,"Turns");await tap(panel,"Rename");
   await panel.getByLabel("Conversation title").fill("Saturday trip");await tap(panel,"Save title");
   stage="focus_mode";await tap(panel,"Focus mode");
   assert.ok(!(await page.locator("#chatContent .message-actions").first().isVisible()));
   await tap(page,"Exit focus");assert.ok(await page.locator("#chatContent .message-actions").first().isVisible());
   stage="history_restore";await page.locator("#newChat").click();
   await page.locator("#chatHistory .history-open").filter({hasText:"Saturday trip"}).click();
   await openChatTools(page);await tap(panel,"Tasks");
   await panel.getByText("1 of 2 done",{exact:true}).waitFor();await tap(panel,"Close workspace");
   await send(page,"How far is it?");
   stage="metadata_omitted";assert.equal(count(),2);
   assert.doesNotMatch(JSON.stringify(requests[1]),/Personal reminder ABC|Private item XYZ|chatNotes/);
  });
 });
 await check("Browser: compare saved answers, mix two chats in reverse order and keep the original",()=>withPage(local,(n)=>json(n===1?"Use 120 Hz for the first display.":"Use 240 Hz for the second display."),async(page,count)=>{
  await send(page,"First display question");await page.locator("#newChat").click();
  await send(page,"Second display question");await page.locator("#promptInput").fill("Keep this draft.");
  const panel=await openChatTools(page);
  stage="saved_comparison";await tap(panel,"Compare");
  stage="second_chat";await panel.getByLabel("Other chat",{exact:true}).selectOption("1");
  stage="compare_highlights";
  assert.match(await panel.locator("mark.ct-new").first().innerText(),/120/);
  assert.match(await panel.locator("mark.ct-old").first().innerText(),/240/);
  stage="mix_from_saved";await tap(panel,"Remix");
  await panel.getByRole("checkbox",{name:"Turn 1",exact:true}).check();
  await panel.getByLabel("Mix from",{exact:true}).selectOption("1");
  await panel.getByRole("checkbox",{name:"Turn 1",exact:true}).check();
  await tap(panel,"Move pair 2 up");await tap(panel,"Start mixed chat");
  stage="remix_copy";await panel.waitFor({state:"hidden"});
  assert.deepEqual(await page.evaluate(()=>conversation.map(m=>m.content)),["First display question","Use 120 Hz for the first display.","Second display question","Use 240 Hz for the second display."]);
  assert.equal(await page.locator("#chatHistory .history-item").count(),3);
  assert.equal(await page.locator("#promptInput").inputValue(),"Keep this draft.");assert.equal(count(),2);
 }));
 await check("Browser: collection, masked transcript and flashcard review use existing replies",()=>withPage(local,n=>json(n===1?"Nora has a 240 Hz screen. Email name@example.test. [Docs](https://example.com/doc)\n\n\x60\x60\x60js\nconst a = 1;\n\x60\x60\x60":"The second answer."),async(page,count)=>{
  await send(page,"First question about a display");await send(page,"Another question");
  const panel=await openChatTools(page);
  stage="link_collection";await tap(panel,"Collect");
  assert.equal(await panel.locator("a.ct-link").getAttribute("href"),"https://example.com/doc");
  await tap(panel,"Code · 1");assert.equal(await panel.locator(".ct-snippet code").textContent(),"const a = 1;");
  await tap(panel,"Numbers · 1");assert.equal(await panel.locator(".ct-number").innerText(),"240 Hz");
  stage="transcript_mask";await tap(panel,"Share");
  await panel.getByLabel("Also hide these words or phrases").fill("Nora");
  stage="transcript_roles";await panel.getByLabel("Include",{exact:true}).selectOption("answers");
  const exported=await panel.getByLabel("Transcript preview").inputValue();
  assert.doesNotMatch(exported,/Nora|example\.com|name@|First question/);assert.match(exported,/240 Hz/);
  stage="save_transcript";const [file]=await Promise.all([page.waitForEvent("download"),tap(panel,"Save text file")]);
  assert.equal(fs.readFileSync(await file.path(),"utf8"),exported);
  stage="study_repeat";await tap(panel,"Study");await tap(panel,"Reveal answer");await tap(panel,"Review again");
  await tap(panel,"Reveal answer");await tap(panel,"Got it");await tap(panel,"Repeat missed cards");
  assert.equal(await panel.locator(".ct-question").innerText(),"First question about a display");
  assert.equal(count(),2);
 }));
 await check("Browser: selecting a passage, parking drafts, swapping text and appending a quote",()=>withPage(local,()=>json("The visible passage can be reused."),async(page,count)=>{
  const reply=await send(page,"A question about the ocean");
  stage="select_passage";await reply.locator(".assistant-message-content").evaluate(node=>{
   const range=document.createRange();range.selectNodeContents(node);
   const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
  });
  await tap(page.locator(".ct-selection"),"Keep clip");
  stage="check_clip";const panel=chatPanel(page),input=page.locator("#promptInput");
  assert.match(await panel.getByLabel("Edit draft 1").inputValue(),/visible passage/);await tap(panel,"Close workspace");
  stage="park_prompt";await input.fill("Keep this question");await openChatTools(page);await tap(panel,"Drafts");
  await tap(panel,"Park current draft");assert.equal(await input.inputValue(),"");
  await panel.getByRole("checkbox",{name:"Draft 2"}).check();await panel.getByRole("checkbox",{name:"Draft 1"}).check();
  await tap(panel,"Combine selected");assert.match(await input.inputValue(),/visible passage.*\n\nKeep this question/);
  stage="swap_draft";await openChatTools(page);await tap(panel,"Drafts");
  await panel.getByRole("button",{name:"Swap with composer"}).first().click();
  assert.equal(await input.inputValue(),"Keep this question");
  await openChatTools(page);await tap(panel,"Remix");
  await panel.getByRole("checkbox",{name:"Turn 1",exact:true}).check();await tap(panel,"Quote replies");
  assert.match(await input.inputValue(),/^Keep this question\n\n> The visible passage/);
  assert.equal(count(),1);
 }));
 await check("Browser: chat tools fit narrow phones, tablets and desktop",()=>withPage(local,()=>json("One answer with 32 GB of memory and a 240 Hz display."),async(page,count)=>{
  await send(page,"Which memory and display?");
  for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:800});
   const panel=await openChatTools(page);
   for(const name of ["Turns","Remix","Compare","Collect","Tasks","Study","Share","Drafts"]){
    stage="layout_"+width+"_"+name.toLowerCase();
    await tap(panel,name);
    assert.ok(await panel.evaluate(n=>n.getBoundingClientRect().right<=innerWidth+1&&n.scrollWidth<=n.clientWidth+1&&n.querySelector(".od-view").scrollWidth<=n.querySelector(".od-view").clientWidth+1));
   }
   await tap(panel,"Close workspace");
  }
  assert.equal(count(),1);
 }));
 await check("Browser: Chessy opens in chat, respects mute and keeps the game on touch screens",()=>withPage(local,()=>json("Unexpected model request"),async(page,count)=>{
  stage="chess_command";
  await page.setViewportSize({width:390,height:844});
  await page.locator("#promptInput").fill("@Chessy");
  await page.locator("#promptInput").press("Enter");
  const pane=page.locator("#orivane-chessy-pane");
  const frame=pane.frameLocator("iframe");
  const square=name=>frame.locator('[data-square="'+name+'"]');
  await square("e2").waitFor();
  assert.equal(await frame.locator(".sq").count(),64);
  assert.equal(await frame.locator(".sq .piece").count(),32);
  assert.ok(await frame.locator("#board").evaluate(el=>el.clientWidth>=300&&document.body.scrollWidth<=innerWidth));
  stage="chess_audio";
  await frame.locator("body").evaluate(()=>{
   window.chessSounds=[];
   const start=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(...args){
    const samples=this.buffer?.getChannelData(0);
    if(samples?.some(v=>Math.abs(v)>.02)) window.chessSounds.push(this.buffer.duration);
    return start.apply(this,args);
   };
  });
  const sounds=()=>frame.locator("body").evaluate(()=>window.chessSounds.length);
  await square("e2").tap();
  assert.equal(await frame.locator(".sq.target").count(),2);
  await square("e4").tap();
  await frame.locator("#moves .pair button").nth(1).waitFor();
  assert.ok(await sounds()>=4);
  assert.equal(await frame.locator(".sq.last").count(),2);
  await frame.locator("#sound").tap();
  const before=await sounds();
  await frame.locator("#undo").tap();
  await square("d2").tap();await square("d4").tap();
  await frame.locator("#moves .pair button").nth(1).waitFor();
  assert.equal(await sounds(),before);
  stage="chess_reopen";
  await pane.getByRole("button",{name:"Close Chessy"}).tap();
  assert.ok(!await pane.isVisible());
  await page.locator("#promptInput").fill("@chessy play");
  await page.locator(submitSelector).tap();
  await square("d4").locator(".white").waitFor();
  assert.equal(await frame.locator("#sound").getAttribute("aria-pressed"),"false");
  assert.equal(count(),0);
 },true));
 await check("Browser: Chessy local play, replay, checkmate and undo",()=>withPage(local,()=>json("Unexpected model request"),async(page,count)=>{
  await page.goto(local+"chess.html");
  await page.locator(".sq").first().waitFor();
  stage="chess_new_game";
  await page.locator("#new").click();
  await page.locator("#mode").selectOption("local");
  await page.locator("#start button[type=submit]").click();
  const square=name=>page.locator('[data-square="'+name+'"]');
  stage="chess_checkmate";
  await square("f2").dragTo(square("f3"));
  await square("f3").locator(".white").waitFor();
  for(const name of ["e7","e5","g2","g4","d8","h4"])await square(name).click();
  assert.equal(await page.locator("#status").textContent(),"Checkmate");
  assert.equal(await page.locator(".sq.check").getAttribute("data-square"),"e1");
  stage="chess_replay";
  await page.locator("#first").click();
  assert.equal(await page.locator(".sq .piece").count(),32);
  assert.ok(await page.locator("#undo").isDisabled());
  await page.locator("#latest").click();
  await page.locator("#undo").click();
  assert.equal(await page.locator("#moves .pair button").count(),3);
  assert.equal(await page.locator(".sq.check").count(),0);
  assert.equal(count(),0);
 }));
 if(process.env.ORIVANE_LIVE_TEST==="true"){
  await check("Live: deployed ORIVANE receives a typed prompt and renders its reply",()=>withPage(LIVE,null,async page=>{
   const row=await send(page,"For a harmless formatting check, reply with the word Bold in bold, Italic in italics, and a clickable link to https://example.com/. Keep it short.");
   const text=await body(row);assert.ok(text.trim().length>0);
   assert.ok(!(text.includes("**")||text.includes("[ORIVANE_CARD]")));
   assert.ok(await row.locator(".assistant-message-content strong").count());
   assert.ok(await row.locator(".assistant-message-content em").count());
   assert.ok(await row.locator('.assistant-message-content a[href^="https://example.com"]').count());
  }));
 }else checks.push({name:"Live: deployed ORIVANE",status:"skip",code:"scheduled_or_manual_only"});
}catch{checks.push({name:"Browser: test environment starts",status:"fail",code:"browser_setup_failed"});}
finally{
 if(browser)await browser.close().catch(()=>{});
 if(server)await new Promise(resolve=>server.close(resolve));
 fs.writeFileSync(reportPath,JSON.stringify({checks},null,2)+"\n");
 console.log("Browser diagnostics:",checks.filter(x=>x.status==="pass").length,"passed,",checks.filter(x=>x.status==="fail").length,"failed");
 if(checks.some(x=>x.status==="fail"))process.exitCode=1;
}
