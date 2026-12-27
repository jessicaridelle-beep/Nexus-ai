// Build with node scripts/build-blender-preview.mjs, then run this script.
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.ORIVANE_TEST_CHROMIUM||undefined,
     args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
 try{
  for(const width of [1120,390]){
   const p=await browser.newPage({viewport:{width,height:850},hasTouch:true,isMobile:true})
   const errors=[]
   p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
   await p.context().setOffline(true)
   p.setDefaultTimeout(12000)
   await p.goto(pathToFileURL(path.resolve(process.argv[2]||'ORIVANE-Studio.html')).href)
   const l=s=>p.locator(s),tap=s=>l(s).tap()
   const snap=async step=>{
    if(process.env.PREVIEW_SCREENSHOTS)await p.screenshot({path:path.join(process.env.PREVIEW_SCREENSHOTS,'studio-'+width+'-'+step+'.png')})
   }
   await l('#export-toggle').waitFor()
   await tap('#file-toggle');await tap('#offline-actions')
   await l('#offline-input').fill('Add a blue sphere named Sky')
   await tap('#offline-command [type=submit]')
   assert.match(await l('#offline-info').innerText(),/Add Sphere/)
   await snap('command')
   await tap('#offline-apply')
   await l('#offline-panel').waitFor({state:'hidden'})
   await tap('#file-toggle');await tap('#offline-actions')
   await l('#offline-input').fill('Move Sky to 0, 3, 0')
   await tap('#offline-command [type=submit]');await tap('#offline-apply')
   await l('#offline-panel').waitFor({state:'hidden'})
   await snap('scene')
   await tap('#export-toggle');await tap('#offline-export')
   await l('#offline-save').waitFor()
   assert.ok(await l('#offline-panel').evaluate(n=>n.scrollWidth<=n.clientWidth))
   await snap('export')
   const get=async id=>{const download=p.waitForEvent('download');await tap(id);return fs.readFile(await (await download).path())}
   const scene=JSON.parse(await get('#offline-save'))
   const sky=scene.objects.find(o=>o.name==='Sky')
   assert.equal(scene.format,'orivane-mesh-1');assert.equal(sky.material.color,'#4b89fa')
   assert.deepEqual(sky.position,[0,3,0]);assert.equal(sky.mesh.t.length,1216*3)
   assert.deepEqual(await get('#offline-helper'),await fs.readFile(path.join(__dirname,'../modeling/blender_bridge.py')))
   await tap('#offline-games summary')
   assert.equal(await l('#offline-games select').inputValue(),'Roblox')
   await tap('#offline-games label:first-of-type')
   for(const engine of ['Roblox','Unity','Unreal']){
    await l('#offline-games select').selectOption(engine)
    await tap('#offline-games button')
    const zip=await get('#offline-games a')
    assert.equal(zip.readUInt32LE(0),0x04034b50)
    assert.equal(zip.readUInt32LE(30+zip.readUInt16LE(26)),0x46546c67)
    if(process.env.GAME_OUTPUT){
     await fs.mkdir(process.env.GAME_OUTPUT,{recursive:true})
     await fs.writeFile(path.join(process.env.GAME_OUTPUT,engine+'-'+width+'.zip'),zip)
     await fs.writeFile(path.join(process.env.GAME_OUTPUT,'scene-'+width+'.json'),JSON.stringify(scene))
    }
   }
   assert.ok(await l('#offline-panel').evaluate(n=>n.scrollWidth<=n.clientWidth))
   await snap('games')
   assert.deepEqual(errors,[]);console.log('Offline Studio passed at '+width+' px, '+scene.objects.length+' objects')
   await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
