import {cp, readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';

if(!process.argv[2])throw Error('Usage: node modeling/integration/build.mjs PATH_TO_ORIVANE_3D_CHECKOUT');
const source=resolve(process.argv[2]),here=fileURLToPath(new URL('.',import.meta.url));
const root=resolve(here,'..');
const require=createRequire(join(source,'package.json'));
const {build}=await import(pathToFileURL(require.resolve('esbuild')).href);
const work=await mkdtemp(join(tmpdir(),'orivane-integration-'));
try{
  await cp(join(source,'src'),work,{recursive:true});
  await cp(join(here,'scene-executor.js'),join(work,'scene-executor.js'));
  await cp(join(root,'protocol.js'),join(work,'protocol.js'));
  const appPath=join(work,'app.js');
  const app=await readFile(appPath,'utf8');
  function patch(text,original,replacement){
    if(!text.includes(original))throw Error('3D editor integration anchor has changed: '+original);
    return text.replace(original,()=>replacement);
  }
  let integrated="import {evaluated as exportMesh,sampleKeys as snapshotPose} from './model.js';\nimport {runScenePlan,summarizeScene,startSceneBridge} from './scene-executor.js';\n"+app;
  integrated=patch(integrated,'let stage;', "let stage;\nconst bridgeSession=identity();let sceneRevision=0;");
  integrated=patch(integrated,'  dirty=true;scheduleSave();return true;', '  sceneRevision++;dirty=true;scheduleSave();return true;');
  integrated=patch(integrated,'  dirty=true;scheduleSave();sync();', '  sceneRevision++;dirty=true;scheduleSave();sync();');
  await writeFile(appPath,integrated);
  // Load only validated data from the integrated editor's existing same-origin recovery.
  integrated=patch(integrated,'\nboot();',`
try{
  const saved=localStorage.getItem(RECOVERY);
  if(saved){
    project=validateProject(JSON.parse(saved));
    selected=project.objects[0]?.id??null;
  }
}catch{ /* The editor opens its sample rather than loading an invalid file. */ }
boot();
if(stage){
  if(project.shot)stage.setCamera(project.shot);else if(project.title!=='Orbital Study')stage.frame();
  startSceneBridge({
    state:()=>summarizeScene(project,selected,bridgeSession+'-'+sceneRevision+'-'+(selected??'')),
    snapshot:()=>{
      if(sim)throw Error('Exit Play before exporting.');
      return {title:project.title,revision:bridgeSession+'-'+sceneRevision,objects:project.objects.filter(o=>o.visible).map(o=>({
        name:o.name,smooth:o.smooth,mesh:exportMesh(o),material:o.material,...(snapshotPose(o.keys,0)??{position:o.position,rotation:o.rotation,scale:o.scale})
      }))};
    },
    apply:steps=>{
      if(sim)throw Error('Exit Play before applying chat edits.');
      const next=runScenePlan(project,selected,steps);
      transaction('Chat applied '+next.audit.length+' verified 3D changes.',()=>{
        project=next.project;selected=next.selected;sub=null;
      });
      if(stage.objects.size!==project.objects.length||project.objects.some(o=>!stage.objects.has(o.id)))throw Error('The viewport could not sync the scene.');
      flushSave();
      return next.audit;
    }
  });
}
`);
  await writeFile(appPath,integrated);
  const nodePaths=[join(source,'node_modules'),join(source,'..','node_modules')];
  const bundle=await build({entryPoints:[appPath],bundle:true,format:'iife',target:'safari15.4',write:false,legalComments:'inline',minify:true,nodePaths});
  const template=await readFile(join(work,'index.html'),'utf8'),css=await readFile(join(work,'style.css'),'utf8');
  const js=bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
  const commit=execFileSync('git',['-C',source,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
  const buildId='orivane-3d-integration-v1';
  await writeFile(join(root,'index.html'),template.replace('/* STUDIO_CSS */',()=>css).replace('/* STUDIO_JS */',()=>js)
    .replace('<meta charset="utf-8">','<meta charset="utf-8">\n<meta name="orivane-modeling-build" content="'+buildId+'">\n<!-- ORIVANE 3D base '+commit+' -->'));
  await cp(join(source,'THIRD_PARTY_LICENSES.txt'),join(root,'third-party-licenses.txt'));
}finally{await rm(work,{recursive:true,force:true});}
