import assert from "node:assert/strict";

// Run against the same isolated local server and network fixtures as the main ORIVANE tests.
export async function axiomChecks({check,withPage,local,sse,stage}) {
  const url = local + "?axiom=1";
  const send = async (page, text) => {
    const field = page.locator("#axiom #question");
    await field.fill(text);
    await page.locator("#axiom #send").tap();
  };
  await check("AXIOM: tablet chat, pointer, sketch, code review and workspace isolation", () =>
    withPage(url, (n,body) => {
      assert.ok(!JSON.stringify(body).includes("PRIVATE COMPOSER"));
      assert.equal(body.stream,true);
      if (n === 1) return sse("Open Forge <b>example</b>");
      return sse("```html\n<h1>Review me</h1>\n```");
    }, async (page,count) => {
      stage("axiom_start");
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
}
