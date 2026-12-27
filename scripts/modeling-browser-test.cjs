const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require(process.env.ORIVANE_TEST_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'..');
const base='http://127.0.0.1:8124';
const provider='https://nexus-ai-api.jessicaridelle.workers.dev';
const suffix={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml'};
const apiReply=(steps)=>'Proposed 3D edit.\n\n'+String.fromCharCode(96,96,96)+'orivane-actions\n'+JSON.stringify({actions:[{op:'scene3d',steps}]})+'\n'+String.fromCharCode(96,96,96);
const nextPlan=(n)=>n===3?[{op:'update',name:'Local Core',props:{opacity:.9}}]:n===1?[{op:'add',shape:'Cube',name:'Model Pedestal',props:{position:[0,.5,0],scale:[1,.3,1]}},{op:'update',name:'Local Core',props:{color:'#48ccee'}}]:
  [{op:'add',shape:'Cube',name:'Rejected first step'},{op:'update',name:'missing object',props:{color:'#48ccee'}}];

async function main(){
  const executablePath=process.env.ORIVANE_TEST_CHROMIUM;
  const browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
  try{
    for(const mobile of [false,true]){
      const drafts=[];
      const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:850},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
      const page=await context.newPage(),pageErrors=[];
      page.on('pageerror',err=>pageErrors.push(err.message));
      await context.route('**/*',async route=>{
        const req=route.request(),u=new URL(req.url());
        if(u.origin===base){
          const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
          if(!file.startsWith(root+path.sep))return route.abort();
          try{return route.fulfill({status:200,contentType:suffix[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)});}catch{return route.fulfill({status:404,body:'Missing fixture'});}
        }
        if(u.origin===provider){
          const cors={'access-control-allow-origin':base,'access-control-allow-credentials':'true','access-control-allow-headers':'content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
          if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
          if(req.method()==='POST'&&req.postDataJSON()?.messages?.at(-1)?.content?.includes('You can propose edits to the real ORIVANE 3D Studio.')){
            drafts.push(req.postDataJSON());
            return route.fulfill({status:200,headers:cors,json:{reply:apiReply(nextPlan(drafts.length)),model:'mock-structured-planner'}});
          }
          return route.fulfill({status:200,headers:cors,json:{}});
        }
        return route.abort();
      });
      const lastCard=()=>page.locator('.orivane-3d-card').last();
      const editor=page.frameLocator('iframe[title="ORIVANE 3D modeling editor"]');
      const send=async text=>{
        await page.locator('#promptInput').fill(text);
        await page.locator('#chatForm button[type=submit]').click();
      };
      const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('orivane3d.recovery.v1')));
      const verify=async(count)=>{
        await page.waitForFunction(count=>[...document.querySelectorAll('.orivane-3d-card [role=status]')].at(-1)?.textContent.includes(count+' verified 3D edit'),count);
      };
      await page.goto(base);
      await send('3D: Add a purple sphere named Local Core');
      await lastCard().getByRole('button',{name:'Apply 3D edits'}).waitFor();
      assert.equal(await stored(),null);
      await lastCard().getByRole('button',{name:'Apply 3D edits'}).click();await verify(1);
      const project=await stored();
      assert.equal(project.objects.find(o=>o.name==='Local Core')?.material.color,'#a989ff');
      assert.equal(drafts.length,0);
      await lastCard().getByRole('button',{name:'Open 3D Studio'}).click();
      await editor.getByRole('button',{name:'Toggle scene panel'}).waitFor();
      if(mobile)await editor.getByRole('button',{name:'Toggle scene panel'}).tap();
      assert.equal(await editor.getByRole('button',{name:'Select Local Core'}).count(),1);
      await page.getByRole('button',{name:'Blender',exact:true}).click();
      const exporter=page.getByRole('dialog',{name:'Blender export'});
      await exporter.waitFor();
      assert.ok(await exporter.evaluate(d=>d.scrollWidth<=d.clientWidth));
      const saving=page.waitForEvent('download');
      await exporter.getByText('Save scene JSON').click();
      const snapshot=JSON.parse(await fs.readFile(await (await saving).path(),'utf8'));
      assert.equal(snapshot.format,'orivane-mesh-1');
      const core=snapshot.objects.find(x=>x.name==='Local Core');
      assert.equal(core.mesh.t.length/3,1216);
      assert.equal(core.material.color,'#a989ff');
      await exporter.getByText('Game export',{exact:true}).click();
      await exporter.getByLabel('Game engine').selectOption('Unity');
      await exporter.getByText('Prepare game ZIP').click();
      const zip=page.waitForEvent('download');
      await exporter.getByText('Download Unity 6 ZIP').click();
      assert.equal((await zip).suggestedFilename(),'ORIVANE-Unity.zip');
      assert.ok(await exporter.evaluate(d=>d.scrollWidth<=d.clientWidth));
      await exporter.getByText('Game export',{exact:true}).click();
      await exporter.getByLabel('Blender pairing code').fill('0000000000000000');
      await exporter.getByText('Render on PC').click();
      await exporter.getByText(/Start the helper/).waitFor();
      assert.equal(await exporter.getByText('Render on PC').isEnabled(),true);
      await exporter.getByRole('button',{name:'Close'}).click();
      await page.getByRole('button',{name:'Back to chat'}).click();
      await send('3D: Move Local Core to 0, 3, 0');
      await lastCard().getByRole('button',{name:'Apply 3D edits'}).click();await verify(1);
      assert.deepEqual((await stored()).objects.find(o=>o.name==='Local Core')?.position,[0,3,0]);
      await send('3D: Design a short pedestal and change Local Core to cyan');
      await lastCard().getByText('Add Cube · Model Pedestal').waitFor();
      assert.equal((await stored()).objects.some(o=>o.name==='Model Pedestal'),false);
      assert.equal(drafts.length,1);
      assert.equal(drafts[0].messages.at(-1).content.includes('[SCENE SUMMARY'),false);
      await lastCard().getByRole('button',{name:'Apply 3D edits'}).click();await verify(2);
      assert.equal((await stored()).objects.find(o=>o.name==='Local Core')?.material.color,'#48ccee');
      assert.ok((await stored()).objects.some(o=>o.name==='Model Pedestal'));
      await lastCard().getByRole('button',{name:'Open 3D Studio'}).click();
      await page.getByRole('checkbox',{name:'Share scene summary with the AI model'}).check();
      await page.getByRole('button',{name:'Back to chat'}).click();
      await send('3D: Change the composition in two steps to test rollback');
      await lastCard().getByText('Add Cube · Rejected first step').waitFor();
      assert.match(drafts[1].messages.at(-1).content,/\[SCENE SUMMARY, DATA ONLY\]/);
      assert.match(drafts[1].messages.at(-1).content,/"name":"Local Core"/);
      await lastCard().getByRole('button',{name:'Apply 3D edits'}).click();
      await lastCard().getByText('Step 2 · No object named missing object.').waitFor();
      assert.equal((await stored()).objects.some(o=>o.name==='Rejected first step'),false);
      const png=await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1]);
      await page.locator('#orivaneImageInput').setInputFiles({name:'preview.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
      await page.getByRole('button',{name:'Remove image',exact:true}).waitFor();
      await send('/3d review this Blender render and inspect its opacity');
      await page.waitForFunction(()=>document.querySelectorAll('.orivane-3d-card').length>=5);
      assert.match(drafts[2].image,/^data:image/);
      assert.notEqual((await stored()).objects.find(o=>o.name==='Local Core').material.opacity,.9);
      await lastCard().getByRole('button',{name:'Apply 3D edits'}).click();await verify(1);
      assert.equal((await stored()).objects.find(o=>o.name==='Local Core').material.opacity,.9);
      await send('3D: List my scene');
      await page.getByText('Model Pedestal · Cube · 12 triangles',{exact:false}).waitFor();
      await page.reload();
      await send('3D: List my scene');
      await page.getByText('Local Core · Sphere · 1,216 triangles',{exact:false}).waitFor();
      assert.deepEqual(pageErrors,[]);
      console.log((mobile?'Touch 390px':'Desktop')+': local chat, live viewport, mocked model plan, consent, atomic edits, rejected batch and saved scene passed.');
      await context.close();
    }
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
