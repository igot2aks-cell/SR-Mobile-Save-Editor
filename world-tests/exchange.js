'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const root='../app/src/main/assets/world/',R=require(root+'engine'),P=require(root+'portable'),B=require(root+'recipes'),X=require(root+'exchange');
if(!globalThis.crypto)globalThis.crypto=require('node:crypto').webcrypto;
async function test(){
 for(const file of process.argv.slice(2)){
  const w=R.read(fs.readFileSync(file));
  const farm=B.capture(w,{}, {},[w.plots[19].id],'Мой загон');
  if(w.actors.length===3924){
   const all=B.capture(w,{}, {},w.plots.map(p=>p.id),'Полная ферма');
   const full=Array.from({length:B.MAX},(_,i)=>({...all,name:'Ферма '+i}));
   const copy=await X.decode('farm',await X.encode('farm',full));
   assert.deepEqual(copy,full);
   assert.equal(X.plan('farm',[],copy).added,B.MAX);
   assert.equal(X.plan('farm',full,copy).added,0)
  }
  const vac={title:'Рюкзак',set:{slot0:[3,17],slot1:[19,5],slot2:[0,0],slot3:[1,1],slot4:[48,25]}};
  for(const [kind,item,field] of [['farm',farm,'name'],['vac',vac,'title']]){
   const doc=await X.encode(kind,[item]);
   assert.deepEqual(await X.decode(kind,doc),[item]);
   assert(!doc.includes(w.uid+'|'));assert(!doc.includes('"xyz"'));assert(!doc.includes('"actor"'));
   assert(!doc.includes('"fields"'));assert(!doc.includes('sr2:'));
   await assert.rejects(X.decode(kind,doc.replace(item[field],'Подмена')),/сумм/);
   await assert.rejects(X.decode(kind==='farm'?'vac':'farm',doc));
   await assert.rejects(X.decode(kind,'{'));
   await assert.rejects(X.encode(kind,[]));
   await assert.rejects(X.encode(kind,[{...item,path:'/tmp'}]));
   const changed=kind==='farm'?{...item,plots:[{...item.plots[0],up:item.plots[0].up.length?[]:[1]}]}:{...vac,set:{...vac.set,slot0:[3,16]}};
   const same=X.plan(kind,[item],[item]);assert.equal(same.rows[0].action,'same');assert.deepEqual(same.next,[item]);
   const both=X.plan(kind,[item],[changed]);
   assert.equal(both.rows[0].action,'copy');assert.equal(both.next.length,2);
   assert.notEqual(both.next[1][field],item[field]);assert.deepEqual(both.next[0],item);
   assert.deepEqual(X.plan(kind,[item],[changed],[]).next,[item]);
   assert.throws(()=>X.plan(kind,[],[item],[0,0]));
   const limit=kind==='farm'?60:40;
   const full=Array.from({length:limit},(_,i)=>({...item,[field]:'Мой '+i}));
   const blocked=X.plan(kind,full,[item]);assert.equal(blocked.rows[0].action,'full');assert.deepEqual(blocked.next,full);
   const payload=JSON.parse(doc);
   const foreign=await P.encode({...payload.data,game:'SRGAME-v10'},payload.format);
   await assert.rejects(X.decode(kind,foreign));
   const bad=await P.encode({...payload.data,items:[{...item,bytes:'bad'}]},payload.format);
   await assert.rejects(X.decode(kind,bad));
   assert.deepEqual(w.a,fs.readFileSync(file))
  }
  for(const set of [{slot5:[3,1]},{slot4:[19,1]},{slot4:[48,10000]},{slot2:[-1,2]},{slot3:[0,3]},{slot0:[9999999,1]}])
   await assert.rejects(X.encode('vac',[{...vac,set}]));
  console.log('PASS farm and vacpack exchange, valid SHA-256, collisions, capacity, malformed and foreign files')
 }
}
test().catch(err=>{console.error(err);process.exitCode=1});
