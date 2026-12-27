/* node scripts/agent-browser.cjs path/to/ORIVANE-Agent-Studio.html */
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs/promises'),os=require('node:os');
const assert=require('node:assert/strict');
(async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'orivane-city-'));
 const browser=await chromium.launch({executablePath:process.env.ORIVANE_TEST_CHROMIUM||undefined,
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle']});
 try{
 for(const width of [1280,390]){
  const context=await browser.newContext({viewport:{width,height:820},hasTouch:true,isMobile:width<600,offline:true});
  const page=await context.newPage();page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
  const url=pathToFileURL(path.resolve(process.argv[2]||'ORIVANE-Agent-Studio.html')).href;
  await page.goto(url);const tap=s=>page.locator(s).tap();
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
  assert.equal(await page.locator('#models').isVisible(),false);
  await tap('[data-preset="autumn"]');
  await tap('[data-tab="citizens"]');await page.locator('#person').selectOption('2');
  await page.locator('#tempo').selectOption('0');assert.match(await page.locator('#journey').textContent(),/steps per loop/);
  await page.locator('#tempo').selectOption('2');await tap('#run');
  await tap('#break');assert.equal(await page.locator('#result').getAttribute('class'),'bad');
  await tap('#export');await tap('#game');await page.locator('#fileStatus').filter({hasText:'Repair'}).waitFor();
  await tap('#files [data-close]');await tap('#repair');
  assert.match(await page.locator('#result').textContent(),/4 of 4/);
  await tap('#sweep');await page.locator('#coverage').filter({hasText:'24 passed'}).waitFor();
  await tap('#events button:first-child');
  await tap('#play');await tap('[data-move="left"]');await tap('[data-move="right"]');
  await page.waitForFunction(()=>document.querySelector('#frame').textContent==='1 / 1');
  await tap('[data-tab="memo"]');await page.locator('#notes').fill('keep this private');
  await tap('#save');await page.reload();await tap('#projects');await tap('#items button:first-of-type');
  assert.equal(await page.locator('#notes').inputValue(),'keep this private');
  await tap('[data-tab="test"]');assert.match(await page.locator('#observations').textContent(),/1 blocked/);
  await tap('#watch');await tap('#export');
  for(const kind of ['game','native','glb','project','report']){
   const download=page.waitForEvent('download');await tap('#'+kind);const file=await download;
   const dest=path.join(dir,file.suggestedFilename());await file.saveAs(dest);
   const data=await fs.readFile(dest);assert.ok(data.length>100);
   assert.equal(data.includes('keep this private'),kind==='project');
   if(kind==='native')assert.equal(data.readUInt16LE(data.length-14),6);
   if(kind==='glb')assert.equal(data.toString('ascii',0,4),'glTF');
   if(kind==='report')assert.deepEqual(JSON.parse(data).walk,[0,1]);
  }
  await page.goto(pathToFileURL(path.join(dir,'City-deliveries.html')).href);
  await page.locator('#goal').filter({hasText:'Reach stop'}).waitFor();
  if(width===390){
   const {x,y,width:w,height:h}=await page.locator('#map').boundingBox();
   const unit=Math.min(w/(13*1.52),h/(13*1.02)),d=6*Math.SQRT2*unit;
   for(const [i,[ox,oy]] of [[-d,0],[0,d*.59],[d,0]].entries()){
    await page.touchscreen.tap(x+w/2+ox,y+h/2+oy+.47*.807*unit-20);
    await page.waitForFunction(count=>document.querySelector('#goal').textContent.startsWith(count===3?'All deliveries':count+' / 3'),i+1, {timeout:50000});
   }
   console.log('Three delivery stops reached using touch controls');
  }
  await tap('[data-move="right"]');await tap('#zoom');await tap('#restart');
  assert.equal(await page.locator('#name').textContent(),'Oak Hill');
  assert.deepEqual(errors,[]);await context.close();console.log(width,'passed · repairs, batch, replay, memory, five exports, offline game');
 }
 }finally{await browser.close();await fs.rm(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
