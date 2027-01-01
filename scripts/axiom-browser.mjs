import assert from "node:assert/strict";

// Run against the same isolated local server and network fixtures as the main ORIVANE tests.
export async function axiomChecks({check,withPage,local,sse,stage}) {
  const url = local + "?axiom=1";
  const send = async (page, text) => {
    const field = page.locator("#axiom #question");
    await field.fill(text);
    await page.locator("#axiom #send").tap();
  };
  await check("AXIOM: top button, OS setup, opt-in, YouTube and turn off", () =>
    withPage(local, () => sse("Unexpected model request"), async (page,count) => {
      stage("setup_entry");
      const entry=page.locator("#axiomEntry"), dialog=page.locator("#axiomSetup");
      const field=page.locator("#axiom #question"), logo=page.locator("#axiom #logo");
      for(const width of [320,375,420,820,1280]) {
        await page.setViewportSize({width,height:700});
        await entry.waitFor({state:"visible"});
        assert.equal(await logo.isVisible(),false);
        const fits=await page.locator(".topbar").evaluate(h=>h.scrollWidth<=h.clientWidth+1);
        assert.ok(fits,"Header must fit at "+width);
      }
      await page.setViewportSize({width:375,height:640});
      await entry.tap();
      assert.equal(await dialog.isVisible(),true);
      await page.locator("#axOff").tap();
      assert.equal(await logo.isVisible(),false);
      await entry.tap();
      stage("setup_platforms");
      await page.locator("[data-platform=android]").tap();
      assert.equal(await page.locator("#axAndroidOpen").getAttribute("href"),"axiom://setup");
      const steps=await page.locator("#axSteps").innerText();
      assert.match(steps,/AXIOM-Android-1[.]4[.]1[.]apk/);
      assert.match(steps,/AI actions|Actions IA/i);
      assert.match(steps,/one capture|une capture/i);
      assert.match(steps,/Live Guide|Guide en direct/i);
      assert.match(steps,/90 s/);
      assert.match(steps,/8 changed screenshots|8 captures différentes/);
      assert.match(steps,/signing key|clé de signature/i);
      assert.match(steps,/Play Protect/);
      assert.match(steps,/visual pointer|pointeur visuel/i);
      assert.doesNotMatch(steps,/accessibilit|press click|touche clic/i);
      assert.match(await page.locator("#axBuild").innerText(),/Android 1[.]4[.]1/);
      assert.equal(await page.locator("#axContent").evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
      const androidURL=await page.locator("#axBuild").getAttribute("href");
      assert.equal(androidURL,"https://github.com/jessicaridelle-beep/Nexus-ai/actions/runs/53171799683/artifacts/18414164736");
      await page.locator("[data-platform=windows]").tap();
      assert.notEqual(await page.locator("#axBuild").getAttribute("href"),androidURL);
      assert.equal(await page.locator("#axAndroidOpen").isVisible(),false);
      await page.locator("[data-platform=web]").tap();
      const bounds=await dialog.boundingBox();
      assert.ok(bounds && bounds.x>=0 && bounds.y>=0 && bounds.width<=375 && bounds.height<=640);
      stage("setup_enable");
      await page.locator("#axOK").tap();
      await field.waitFor({state:"visible"});
      await send(page,"Hey AXIOM, open YouTube");
      assert.equal(await page.locator("#axiom #reply a").getAttribute("href"),"https://www.youtube.com/");
      assert.equal(count(),0);
      await page.reload();
      assert.equal(await logo.isVisible(),true);
      await entry.tap();
      await page.locator("#axOff").tap();
      await page.reload();
      assert.equal(await logo.isVisible(),false);
      assert.equal(count(),0);
    },true));
  await check("AXIOM: spoken YouTube launch uses a fixed, opted-in destination", () =>
    withPage(local, () => sse("Unexpected model request"), async(page,count)=>{
      stage("setup_voice_opt_in");
      await page.route("https://www.youtube.com/**", route=>route.fulfill({contentType:"text/html",body:"<p>Local YouTube fixture</p>"}));
      await page.addInitScript(()=>{
        window.SpeechRecognition=class {
          start(){this.onresult({results:[Object.assign([{transcript:"Hey AXIOM, open YouTube"}],{isFinal:true})]});}
          abort(){}
        };
      });
      await page.reload();
      await page.locator("#axiomEntry").tap();
      await page.locator("[data-platform=web]").tap();
      await page.locator("#axYoutube").check();
      await page.locator("#axOK").tap();
      stage("setup_voice_launch");
      await page.locator("#axiom #mic").tap();
      await page.getByText("Local YouTube fixture").waitFor();
      assert.equal(page.url(),"https://www.youtube.com/");
      assert.equal(count(),0);
    },true));
  await check("AXIOM: Windows draft waits for setup and manual submission", () =>
    withPage(url+"#axiom-draft=Open%20Forge", () => sse("Unexpected model request"), async(page,count)=>{
      stage("draft_setup");
      await page.locator("#axOK").tap();
      assert.equal(await page.locator("#axiom #question").inputValue(),"Open Forge");
      assert.ok(!page.url().includes("axiom-draft"));
      assert.equal(await page.locator("#odPanel").isVisible(),false);
      assert.equal(count(),0);
    },true));
  await check("AXIOM: a Windows draft and follow-up use automatic routing in a single chat", () =>
    withPage(url+"#axiom-draft=Write%20a%20Python%20function", (n,body)=>{
      assert.equal(body.assistant,"axiom");
      assert.equal(body.localAssistantName,"AXIOM");
      assert.equal(body.mode,n<3?"pro":"fast");
      assert.equal(body.developerMode,n<3);
      if (n===2) assert.equal(body.messages[0].content,"Write a Python function");
      return sse("Reply "+n);
    }, async(page,count)=>{
      await page.locator("#axOK").tap();
      const a=page.locator("#axiom");
      assert.equal(count(),0);
      assert.equal(await a.locator("#question").inputValue(),"Write a Python function");
      for (const [i,text] of ["","Make it faster","What is the capital of Belgium?"].entries()) {
        stage("auto_task_"+i);
        if (text) await a.locator("#question").fill(text);
        await a.locator("#send").tap();
        await a.getByText("Reply "+(i+1),{exact:true}).waitFor();
        await a.locator("#copy").waitFor();
        assert.equal(await page.locator("#modeMenu").isVisible(),false);
        assert.equal(await a.locator("select").count(),0);
      }
      assert.equal(count(),3);
    },true));
  await check("AXIOM: tablet chat, pointer, sketch, code review and workspace isolation", () =>
    withPage(url, (n,body) => {
      assert.ok(!JSON.stringify(body).includes("PRIVATE COMPOSER"));
      assert.equal(body.stream,true);
      assert.equal(body.assistant,"axiom");
      assert.equal(body.axiomSurface,"web");
      if (n === 1) return sse("Open Forge <b>example</b>");
      return sse("```html\n<h1>Review me</h1>\n```");
    }, async (page,count) => {
      stage("axiom_start");
      await page.locator("#axOK").tap();
      await page.setViewportSize({width:820,height:1180});
      const a = page.locator("#axiom");
      const field = a.locator("#question");
      await field.waitFor({state:"visible"});
      await page.locator("#promptInput").fill("PRIVATE COMPOSER");
      stage("axiom_draw");
      await send(page,"Draw a blue cat");
      await a.locator("#sketch > svg").waitFor({state:"visible"});
      assert.equal(await a.locator("#sketch > svg path").count(),9);
      const drawing = await a.locator("#sketch > svg").boundingBox();
      const composer = await page.locator("#chatForm").boundingBox();
      assert.ok(drawing.y + drawing.height < composer.y);
      assert.ok(await page.locator("#welcome").isHidden());
      await send(page,"make it purple");
      assert.equal(await a.locator("#sketch").getAttribute("data-color"),"lilac");
      await send(page,"Clear drawing");
      assert.ok(await a.locator("#sketch").isHidden());
      assert.ok(await page.locator("#welcome").isVisible());
      await send(page,"Show me the mic");
      await a.locator("#ring").waitFor({state:"visible"});
      assert.equal(count(),0);
      stage("axiom_reply");
      await send(page,"Suggest a tool for prototyping.");
      await a.locator("#copy").waitFor({state:"visible"});
      assert.equal(await a.locator("#reply").textContent(),"Open Forge <b>example</b>");
      assert.equal(await a.locator("#reply b").count(),0);
      assert.ok(await page.locator("#odPanel").isHidden());
      assert.equal(await page.locator("#promptInput").inputValue(),"PRIVATE COMPOSER");
      assert.equal(await page.locator("#chatContent .assistant-message").count(),0);
      stage("axiom_code");
      await send(page,"Write a little HTML example");
      await a.locator("#forge").tap();
      await page.locator('#odPanel[data-page="forge"][open]').waitFor();
      assert.equal(await page.locator("#odPanel .od-code").inputValue(),"<h1>Review me</h1>");
      assert.equal(await page.locator("#odPanel iframe").count(),0);
      await field.waitFor({state:"visible"});
      assert.equal(count(),2);
      stage("axiom_minimize");
      await a.locator("#close").tap();
      await page.getByRole("button",{name:"Close workspace",exact:true}).click();
      await page.setViewportSize({width:375,height:720});
      await a.locator("#logo").tap();
      await field.waitFor({state:"visible"});
      const bounds = await a.locator("#bar").boundingBox();
      assert.ok(bounds && bounds.x>=0 && bounds.x+bounds.width<=375);
      assert.equal(await page.locator("#promptInput").inputValue(),"PRIVATE COMPOSER");
    },true));

  await check("AXIOM: simulated speech, automatic next turn, interrupt and stale results", () =>
    withPage(url, () => sse("Fixture reply"), async (page,count) => {
      stage("axiom_voice_setup");
      await page.addInitScript(() => {
        window.testMics=[];window.testSpeech=[];
        class Recognition {
          start(){window.testMics.push(this);}
          abort(){this.onend?.();}
          say(transcript,isFinal){
            this.onresult({results:[Object.assign([{transcript}],{isFinal})]});
          }
        }
        Object.defineProperty(window,"SpeechRecognition",{configurable:true,value:Recognition});
        Object.defineProperty(window,"SpeechSynthesisUtterance",{configurable:true,value:class {constructor(text){this.text=text;}}});
        Object.defineProperty(window,"speechSynthesis",{configurable:true,value:{
          getVoices(){return [];},addEventListener(){},speak(u){window.testSpeech.push(u);},cancel(){}
        }});
      });
      await page.reload({waitUntil:"domcontentloaded"});
      await page.locator("#axOK").tap();
      const a = page.locator("#axiom"), mic = a.locator("#mic");
      await mic.waitFor();
      assert.equal(await page.evaluate(()=>window.testMics.length),0);
      await mic.tap();
      stage("axiom_voice_input");
      await page.evaluate(()=>window.testMics[0].say("Open Vision",false));
      assert.ok(await page.locator("#odPanel").isHidden());
      await page.evaluate(()=>window.testMics[0].say("Tell me about Mars",true));
      await page.waitForFunction(()=>window.testSpeech.length===1);
      assert.equal(await page.evaluate(()=>window.testSpeech[0].text),"Fixture reply");
      await page.evaluate(()=>window.testSpeech[0].onend());
      assert.equal(await page.evaluate(()=>window.testMics.length),2);
      stage("axiom_voice_mute");
      await mic.tap();
      await page.evaluate(()=>window.testMics[1].say("Open Vision",true));
      assert.equal(await mic.getAttribute("aria-pressed"),"false");
      assert.ok(await page.locator("#odPanel").isHidden());
      assert.equal(count(),1);
      await mic.tap();
      await page.evaluate(()=>window.testMics[2].onerror({error:"not-allowed"}));
      assert.match(await a.locator("#status").textContent(),/permissions/);
      await send(page,"9 * 7");
      assert.equal(await a.locator("#reply").textContent(),"63");
      assert.equal(count(),1);
    },true));

  await check("AXIOM: review before touching an ORIVANE control", () =>
    withPage(url,(n,body)=>{
      assert.ok(body.axiomTools.includes("control"));
      assert.ok(!body.axiomTools.includes("media"));
      return sse('{"tool":"control","value":"mode"}');
    },async(page,count)=>{
      await page.setViewportSize({width:390,height:720});
      await page.locator("#axOK").tap();
      stage("control_confirmation");
      const button=page.locator("#axiom #confirm"), picker=page.locator("#modeMenu");
      await send(page,"Could you get the model selector ready for me?");
      await button.waitFor();
      assert.equal(await button.innerText(),"Toggle ORIVANE model picker");
      assert.equal(await picker.isVisible(),false);
      await button.tap();
      await picker.waitFor({state:"visible",timeout:2500});
      assert.equal(await button.isVisible(),false);
      assert.equal(count(),1);
    },true));

  await check("AXIOM: game search needs review, screenshot is single-use, inline power survives reload", () =>
    withPage(url,(n,body)=>{
      if (n===1) {
        assert.ok(body.axiomTools.includes("roblox"));
        assert.ok(!body.axiomTools.includes("app"));
        return sse('{"tool":"roblox","value":"DOORS"}');
      }
      if (n===2) {
        assert.equal(body.messages.length,1);
        assert.equal(body.axiomTask,"vision");
        assert.deepEqual(body.axiomTools,[]);
        assert.match(body.image,/^data:image\/jpeg;base64,/);
        return {status:200,contentType:"application/json",body:JSON.stringify({reply:"A green square."})};
      }
      assert.ok(!body.image && !JSON.stringify(body).includes("green square"));
      return sse("OK");
    }, async(page,count)=>{
      await page.setViewportSize({width:360,height:720});
      await page.locator("#axOK").tap();
      const a=page.locator("#axiom");
      stage("suggestion");
      await send(page,"Could we find DOORS on Roblox?");
      await a.locator("#confirm").waitFor();
      assert.equal(await a.locator("#confirm").innerText(),"Search Roblox games");
      assert.equal(page.url(),url);
      assert.equal(page.context().pages().length,1);
      await a.locator("#question").fill("Which color?");
      assert.equal(await a.locator("#confirm").isVisible(),false);
      stage("screenshot_preview");
      const sample=await page.evaluate(()=>{
        const canvas=document.createElement("canvas");
        canvas.width=canvas.height=32;
        const c=canvas.getContext("2d"); c.fillStyle="green"; c.fillRect(0,0,32,32);
        return canvas.toDataURL().split(",")[1];
      });
      const choose=async()=>{
        await a.locator("#more").tap();
        const [picker]=await Promise.all([page.waitForEvent("filechooser"),a.locator("#pick").tap()]);
        await picker.setFiles({name:"sample.png",mimeType:"image/png",buffer:Buffer.from(sample,"base64")});
        await a.locator("#photo").waitFor();
      };
      await choose();
      assert.equal(count(),1);
      assert.equal(await a.locator("#mic").isEnabled(),false);
      await a.locator("#remove").tap();
      assert.equal(count(),1);
      await choose();
      await a.locator("#send").tap();
      await a.getByText("A green square.",{exact:true}).waitFor();
      assert.equal(await a.locator("#photo").isVisible(),false);
      await send(page,"What is a cube?");
      await a.getByText("OK",{exact:true}).waitFor();
      assert.equal(count(),3);
      stage("off_persisted");
      await page.reload();
      await a.locator("#more").tap();
      await a.locator("#off").tap();
      await page.reload();
      assert.equal(await a.locator("#logo").isVisible(),false);
      await page.locator("#axiomSetup[open]").waitFor();
      await page.locator("#axOK").tap();
      assert.ok(await a.locator("#question").isVisible());
    },true));
  await check("AXIOM: separate image provider receives the reviewed prompt only", () =>
    withPage(url,()=>sse("Unexpected model request"),async(page,count)=>{
      await page.locator("#axOK").tap();
      const a=page.locator("#axiom");
      const sample=await page.evaluate(()=>document.createElement("canvas").toDataURL());
      let images=0;
      await page.route("**/?action=create-image",route=>{
        const headers={"access-control-allow-origin":new URL(url).origin,"access-control-allow-methods":"POST,OPTIONS","access-control-allow-headers":"content-type"};
        if (route.request().method()==="OPTIONS") return route.fulfill({status:204,headers});
        assert.deepEqual(route.request().postDataJSON(),{prompt:"A lighthouse in winter",assistant:"axiom"});
        images++;
        return route.fulfill({headers,contentType:"application/json",body:JSON.stringify({image_data_url:sample})});
      });
      await a.locator("#question").fill("A lighthouse in winter");
      await a.locator("#more").tap();
      await a.locator("#art").tap();
      assert.equal(images,0);
      assert.equal(await a.locator("#confirm").innerText(),"Generate image");
      await a.locator("#confirm").tap();
      await a.locator("#reply img").waitFor();
      assert.equal(await a.locator("#reply a").getAttribute("download"),"AXIOM.png");
      assert.equal(images,1);
      assert.equal(count(),0);
    },true));
}
