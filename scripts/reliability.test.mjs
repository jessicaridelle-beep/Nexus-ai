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
