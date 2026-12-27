import {test} from 'node:test'
import assert from 'node:assert/strict'
import '../agent-tools.js'
import '../reply-ui.js'
import '../guardian.js'
import '../connect.js'
import '../runtime.js'
import '../project-kit.js'

const P=globalThis.OrivaneProjects,R=globalThis.OrivaneRuntime
const block=(path,text)=>['```file:'+path,text,'```'].join('\n')
const html=block('index.html','<script src="app.js?v=1"></script>')
const incomplete=html+'\n```file:app.js\nlet value='
test('Forge resolves versioned paths, flags missing and remote references and malformed dependency ranges',()=>{
 const files=new Map([
  ['pages/index.html','<link rel="stylesheet" href="../demo.css?v=1"><script src="./app.js#tag"></script><script src="https://example.org/a.js"></script>'],
  ['demo.css','h1{}'],['package.json','{"dependencies":{"three":null},"peerDependencies":{"react":"*"}}'],
  ['index.js','import {jsx} from "react/jsx-runtime"; import "three"']
 ])
 const data=P.scan(files)
 assert.deepEqual(data.missing,['three'])
 assert.equal(data.problems.length,3)
 assert.match(data.problems.join(' '),/pages\/app.js/)
 assert.match(data.problems.join(' '),/external/)
 assert.match(data.problems.join(' '),/three/)
})
test('Viewport repair leaves the previous version intact and runs once',()=>{
 const files=new Map([['index.html','<html><head></head><body>OK</body></html>']])
 const next=P.phonePatch(files)
 assert.match(next.get('index.html'),/width=device-width/)
 assert.doesNotMatch(files.get('index.html'),/viewport/)
 assert.equal(P.phonePatch(next),null)
})
test('Phoenix requires complete nonempty files, closed blocks, known dependencies and no action plans',()=>{
 const script=block('app.js','const value=1;'),final=html+'\n'+script
 assert.equal(P.replacement(incomplete,final),final)
 for(const unsafe of [null,incomplete,html,script,html+'\n'+block('app.js',' '),final+'\n'+block('extra.json','{'),
   final+'\n'+block('extra.js','import "unlisted"'),final+'\n```orivane-actions\n{}\n```',final+'\n'+script]){
   assert.equal(P.replacement(incomplete,unsafe),null)
 }
})
test('Overdrive coding roles share bounded notes and leave a single request for recovery',async()=>{
 const log=[],job=R.job({count:4},true),body={developerMode:true,messages:[{role:'user',content:'Build a calculator.'}]}
 const send=async b=>{log.push(b);return Response.json({reply:'Use index.html.'})}
 try{
  job.enable(true)
  await job.review(body,send)
  assert.equal(log.length,2)
  assert.match(log[1].messages.at(-2).content,/Architect/)
  assert.match(body.messages.at(-2).content,/Test designer/)
  await job.request(body,send);assert.equal(job.canRepair,true)
  await job.request(body,send);assert.equal(job.canRepair,false)
  await assert.rejects(job.request(body,send),/limit/)
 }finally{job.finish('Complete')}
})
test('Stopping prevents the reserved call',async()=>{
 const job=R.job({count:3},true),body={developerMode:true,messages:[{role:'user',content:'Build'}]}
 const send=async()=>Response.json({reply:'Check controls'})
 try{
  job.enable(true);await job.review(body,send);await job.request(body,send)
  job.stop();assert.equal(job.canRepair,false)
  await assert.rejects(job.request(body,send),{name:'AbortError'})
 }finally{job.finish('Stopped')}
})
test('Forge only makes a second request when authorized and retains complete source paths',async()=>{
 const base={name:'One',goal:'Build a game',target:'Web',reply:incomplete}
 let count=0
 const retry=async prompt=>{
  count++;assert.match(prompt,/app.js/);assert.doesNotMatch(prompt,/let value=/)
  return html+'\n'+block('app.js','const value=2;')
 }
 await assert.rejects(P.reviewDraft(base))
 assert.equal(count,0)
 const done=await P.reviewDraft({...base,retry})
 assert.equal(count,1);assert.equal(done.recovered,true);assert.equal(done.files.get('app.js'),'const value=2;')
 await assert.rejects(P.reviewDraft({...base,retry:async()=>html}),/one retry/)
 await assert.rejects(P.reviewDraft({...base,retry,signal:AbortSignal.abort()}),{name:'AbortError'})
 assert.equal(count,1)
})
test('Mobile repair works on the proposed copy, avoids remote calls and regenerates tests',async()=>{
 const reply=block('index.html','<html><head></head><body>Hi</body></html>')
 let count=0
 const draft=await P.reviewDraft({name:'one',goal:'Hi',target:'Web',reply,retry:async()=>count++})
 assert.equal(count,0);assert.equal(draft.viewport,true);assert.equal(draft.issues.length,0)
 assert.match(draft.files.get('index.html'),/name="viewport"/)
 assert.doesNotMatch(reply,/viewport/)
})
