'use strict'
const assert = require('node:assert/strict')
const {createEditor} = require(require('node:path').resolve(process.argv[2]))
const tick = () => new Promise(r => setImmediate(r))
const A = 'draft-11', B = 'draft-29'
function setup() {
 const db=new Map([[A,'seed A'],[B,'seed B']]), q=[], trace=[]
 const store = Object.freeze({
  read: id=>db.get(id) ?? '',
  write(id,text) {
   trace.push(['send', id, text])
   return new Promise((resolve,reject)=>q.push({id,text,resolve,reject}))
  }
 })
 const e=createEditor(store)
 e.open(A)
 function see(status,text,id=A) { assert.deepEqual(e.view(),{id,text,status}) }
 function fresh(id=A) {
  const x=createEditor(store)
  x.open(id)
  return x.view().text
 }
 async function settle({last=false,err=false,id}={}) {
  await tick()
  const idx=id!==undefined?q.findIndex(v=>v.id===id):last?q.length-1:0
  assert.ok(q[idx],'missing write '+(id||''))
  const [job]=q.splice(idx,1)
  trace.push([err?'fail':'commit',job.id,job.text])
  if (err) job.reject(new Error('write failed'))
  else {db.set(job.id,job.text);job.resolve()}
  await tick()
 }
 async function drain(last=true) {
  await tick()
  for(let i=0;i<12&&q.length;i++) await settle({last})
  assert.equal(q.length,0,'did not settle')
 }
 return {e,db,q,see,fresh,settle,drain,trace}
}
const cases={
 async reload(t) {
  t.e.input('First');await tick();t.e.input('First. Last.');await tick()
  await t.drain()
  t.see('saved','First. Last.')
  assert.equal(t.fresh(),'First. Last.','lost after reload')
 },
 async triple(t) {
  for(const v of ['a','ab','abc']){t.e.input(v);await tick()}
  await t.drain();assert.equal(t.fresh(),'abc');t.see('saved','abc')
 },
 async noFalseSaved(t) {
  t.e.input('a');await tick();t.e.input('b');await tick()
  await t.settle()
  t.see('saving','b')
  await t.drain();t.see('saved','b');assert.equal(t.fresh(),'b')
 },
 async retry(t) {
  t.e.input('retry me');await t.settle({err:true})
  t.see('error','retry me');assert.equal(t.q.length,0)
  t.e.retry();await t.drain()
  t.see('saved','retry me');assert.equal(t.fresh(),'retry me')
 },
 async staleFailure(t) {
  t.e.input('old');await tick();t.e.input('new');await t.settle({err:true})
  t.see('saving','new');await t.drain();assert.equal(t.fresh(),'new');t.see('saved','new')
 },
 async lastFails(t) {
  t.e.input('old');await tick();t.e.input('new');await t.settle();await t.settle({err:true})
  t.see('error','new');assert.equal(t.db.get(A),'old');assert.equal(t.q.length,0)
  t.e.input('newer');await t.drain()
  assert.equal(t.fresh(),'newer');t.see('saved','newer')
 },
 async repeatText(t) {
  t.e.input('red');await tick();t.e.input('blue');t.e.input('red')
  await t.settle({err:true});await t.drain()
  assert.equal(t.fresh(),'red');t.see('saved','red')
 },
 async twoDocs(t) {
  t.e.input('a1');await tick();t.e.open(B);t.see('saved','seed B',B)
  t.e.input('b1');await t.settle({id:B})
  t.see('saved','b1',B);await t.settle({id:A,err:true});t.see('saved','b1',B)
  t.e.open(A);t.see('error','a1');t.e.retry();await t.drain()
  assert.equal(t.fresh(A),'a1');assert.equal(t.fresh(B),'b1')
 },
 async returnPending(t) {
  t.e.input('v1');await tick();t.e.input('v2');t.e.open(B);t.e.input('b');t.e.open(A)
  t.see('saving','v2');t.e.input('v3');await t.drain()
  assert.equal(t.fresh(A),'v3');assert.equal(t.fresh(B),'b');t.see('saved','v3')
 },
 async typing(t) {
  t.e.input('one');await tick();assert.ok(t.q.length)
  t.e.input('two');t.see('saving','two')
  await t.drain(false);assert.equal(t.fresh(),'two')
 },
 async single(t) {
  t.e.input('');await tick();assert.equal(t.q.length,1);await t.settle()
  t.see('saved','');assert.equal(t.fresh(),'')
 },
 async retryWhileSaving(t) {
  t.e.input('one');await tick();t.e.retry();t.e.retry();await tick()
  assert.equal(t.q.length,1);await t.drain()
  assert.equal(t.fresh(),'one');t.see('saved','one')
 }
}
;(async()=>{
 const results={}
 for(const [k,f] of Object.entries(cases)){
  const t=setup()
  try {await f(t);results[k]='ok'} catch(e){results[k]=e.message}
  if(k==='reload' || k==='repeatText') results[k+'Trace']={trace:t.trace,view:t.e.view(),reloaded:t.fresh()}
 }
 console.log(JSON.stringify(results))
})()
