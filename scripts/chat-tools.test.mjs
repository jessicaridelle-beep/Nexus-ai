import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import "../chat-intent.js";
import "../reply-ui.js";
import "../chat-tools.js";
const T=globalThis.OrivaneChatTools;
const pair=(q,a,extra={})=>[{role:"user",content:q,...extra},{role:"assistant",content:a}];
const first=pair("Où trouver mes résumés ?","Ouvre les archives.",{hadAttachment:true,chatNotes:{star:true,note:"Revision notes",tasks:[{text:"Read chapter 2",done:false}]}});
const second=pair("What was the result?","We reached 240 Hz and 90 fps.");
const third=pair("Why?", "Here is an example.\n\x60\x60\x60js\nlet test = 42;\n\x60\x60\x60");
const log=[...first,...second,...third];
test("Use only complete exchanges and preserve original message positions",()=>{
 const turns=T.turns([{role:"assistant",content:"older"},...log,{role:"user",content:"in progress"}]);
 assert.deepEqual(turns.map(t=>t.i),[1,3,5]);
 assert.equal(turns[1].user,second[0]);
 assert.deepEqual(T.turns([null,{role:"system",content:"bad"},{role:"assistant"}]),[]);
});
test("Search combines accent-insensitive terms and scopes results to questions, replies and annotations",()=>{
 const turns=T.turns(log);
 for(const [filter,query,indices] of [
  ["all","OU resumes",[1]],["questions","archives",[]],["answers","archives",[1]],["star","",[1]],
  ["files","",[1]],["tasks","chapter",[1]],["note","revision",[1]],["code","example",[3]],["all","90 hz",[2]]
 ])assert.deepEqual(T.selectTurns(turns,filter,query).map(t=>t.n),indices);
});
test("Notes and tasks are bounded, isolated from requests, and excluded from remix and transcript",()=>{
 const t=T.turns(log);
 const dirty={chatNotes:{note:"!".repeat(800),tasks:Array(50).fill({text:"Hi"}),star:"true"}};
 const m=T.mark(dirty);assert.equal(m.note.length,600);assert.equal(m.tasks.length,30);
 assert.equal(m.star,false);m.tasks[0].done=true;assert.equal(T.mark(dirty).tasks[0].done,false);
 const prompt={role:"user",content:"What should I do next?"};
 const recent=OrivaneChat.recentMessages([...log,prompt],OrivaneChat.interpret(prompt.content));
 for(const item of [recent,T.remix(t),T.combine(t)])assert.doesNotMatch(JSON.stringify(item),/chatNotes|Read chapter 2|Revision notes/);
});
test("A mixed conversation has fresh message objects and retains chosen order and file notices",()=>{
 const list=T.turns(log),mixed=T.remix([list[2],list[0]]);
 assert.deepEqual(mixed.map(x=>x.role),["user","assistant","user","assistant"]);
 assert.equal(mixed[0].content,"Why?");assert.equal(mixed[2].hadAttachment,true);
 mixed[0].content="new";assert.equal(third[0].content,"Why?");
 assert.throws(()=>T.remix([]));assert.throws(()=>T.remix(list.concat(list)));
});
test("Compare word changes, handle duplicate words and limit large comparisons",()=>{
 const d=T.diff("red dark red 240 Hz","red red 360 Hz");
 assert.equal(d.removed,2);assert.equal(d.added,1);
 assert.equal(d.next.find(x=>!x.same).s.trim(),"360");
 assert.equal(T.diff("alpha\nbeta","alpha   beta").removed,0);
 assert.equal(T.diff("a ".repeat(12000),"b ".repeat(9000)).old.length,420);
 assert.ok(T.diff("a ".repeat(500),"").limited);
});
test("Code retains whitespace, inline and fenced text never become links or tasks",()=>{
 const q="Check https://example.com/a_(b). \x60https://ignore.example/4\x60";
 const a="[Read](https://example.com/a_(b))\nhttps://user:pass@example.com/404\n~~~file:src/main.js\n  // https://ignore.example/1\n- compile 9\n\n~~~\n\x60\x60\x60js\nincomplete";
 const data=T.collect(T.turns(pair(q,a)));
 assert.deepEqual(data.links.map(x=>x.text),["https://example.com/a_(b)"]);
 assert.equal(data.snippets.length,1);assert.equal(data.snippets[0].name,"src/main.js");
 assert.equal(data.snippets[0].text,"  // https://ignore.example/1\n- compile 9\n");
 assert.equal(data.tasks.length,0);assert.equal(data.numbers.length,0);
});
test("Measurements retain units and list suggestions preserve checkbox state and source",()=>{
 const data=T.collect(T.turns(pair("- Ignore plain user bullet\n- [ ] Plan Sunday","1. Read\n- [x] Test\n- Test\n\nLatency 285 ms, 240 Hz, 85%, -5 °C, €12.")));
 assert.deepEqual(data.tasks.map(x=>[x.text,x.done]),[["Plan Sunday",false],["Read",false],["Test",true]]);
 assert.deepEqual(data.numbers.map(x=>x.text),["285 ms","240 Hz","85%","-5 °C","€12"]);
 assert.equal(data.tasks[1].turn.n,1);
});
test("Transcript can include only one side, with literal custom masks and automatic contact filtering",()=>{
 const cards=T.turns(pair("Where is A+B?","A+B at Example [key] (demo) user@test.example +32 444 12 34 56 https://example.com/path 240 Hz."));
 const text=T.combine(cards,"answers");assert.doesNotMatch(text,/Where/);
 assert.doesNotMatch(T.combine(cards,"questions"),/Example/);
 const m=T.mask(text,true,"a+b\n[KEY]\n(demo)");
 assert.equal(m.count,6);assert.doesNotMatch(m.text,/A\+B|user@|\+32|https|key|demo/i);
 assert.match(m.text,/240 Hz/);assert.match(cards[0].answer,/user@test/);
 assert.match(T.quote("a\nb"),/^> a\n> b$/);
});
test("Study waits for reveal, scores the deck and restarts only misses",()=>{
 const cards=T.turns(log),deck=T.deck(cards);
 assert.equal(deck.grade(true),false);
 deck.flip();deck.grade(true);deck.flip();deck.grade(false);deck.flip();deck.grade(true);
 assert.equal(deck.current,undefined);assert.equal(deck.known,2);assert.deepEqual(deck.missed,[cards[1]]);
 const redo=T.deck(deck.missed);assert.equal(redo.total,1);
 assert.notEqual(T.deck(cards,true,()=>0).current,cards[0]);assert.equal(cards[0].n,1);
});
test("The tools load in the offline shell and require no network transport",()=>{
 const index=readFileSync("index.html","utf8"),cache=readFileSync("sw.js","utf8");
 for(const file of ["chat-tools.js","chat-tools-ui.js","chat-tools.css"]){
  const version=index.match(new RegExp(file.replace(".","\\.")+"\\?v=\\d+"))[0];
  assert.ok(cache.includes("./"+version));
  if(file.endsWith(".js"))assert.doesNotMatch(readFileSync(file,"utf8"),/innerHTML|XMLHttpRequest|sendMessage\(|\bfetch\(|\.requestSubmit\(/);
 }
});
