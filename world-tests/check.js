'use strict';
const fs=require('fs'),assert=require('assert').strict;
const path=require('path');
const R=require(fs.existsSync(path.resolve(__dirname,'../web/engine.js'))?'../web/engine':'../app/src/main/assets/world/engine');
assert(process.argv.length>2);
for(const file of process.argv.slice(2)){
 const a=Uint8Array.from(fs.readFileSync(file)),w=R.read(a),v=k=>w.fields[k].value;
 assert.deepEqual(w.warnings,[]);
 assert.equal(w.version,'1.1.1103');
 assert.equal(w.market.length,17);
 assert.equal(w.plots.length,41);
 assert.equal(w.doors.length,16);
 assert.equal(w.pods.length,181);
 assert.deepEqual(R.patch(w,{}),a);
 assert.deepEqual(R.patch(w,{position:v('position')}),a);
 let moved=v('position').map((x,i)=>x+i+1);
 const only=R.patch(w,{position:moved}),start=w.fields.position.start;
 assert.deepEqual(only.slice(0,start),a.slice(0,start));
 assert.deepEqual(only.slice(start+12),a.slice(start+12));
 for(const id of R.slimes)assert.deepEqual(R.read(R.patch(w,{slot0:[id,25]})).fields.slot0.value,[id,25]);
 const grow=(old,ids)=>[...new Set(old.concat(ids))];
 function fill(k,ids,n){let next=new Map(v(k));for(const id of ids)next.set(id,n);return [...next]}
 const obj=w.actors.find(o=>R.slimes.includes(o.type));
 assert(obj);
 const change={cash:333333,hp:202,energy:291,keys:27,rad:1,time:v('time')+130.5,position:moved,facing:[0,34,0],slot0:[3,100],slot1:[19,35],slot2:[52,23],slot3:[31,5],slot4:[48,50],
  skills:grow(v('skills'),R.skills),plans:grow(v('plans'),[101,121,307]),refinery:fill('refinery',R.resources,999),gadgets:fill('gadgets',[100,111],9),['obj'+obj.id]:[99,11,-22],['kind'+obj.id]:obj.type===3?1:3};
 for(const id of w.market)change['price'+id]=.25;
 for(const p of w.plots)if(p.type===2){
  change[p.key]=grow(v(p.key),[1,2,11,12]);
  for(const s of p.slots)change[s.key]=s.typ==='food'?[19,21]:[6,20];
 }
 for(const p of [...w.doors,...w.pods])if(w.fields[p.key])change[p.key]=1-v(p.key);
 for(const p of w.gordos)if(w.fields[p.key])change[p.key]=3;
 const b=R.patch(w,change),after=R.read(b);
 assert.equal(after.fields.cash.value,333333);
 assert.equal(after.fields['kind'+obj.id].value,change['kind'+obj.id]);
 assert.equal(after.actors.length,w.actors.length);
 assert.deepEqual(R.patch(after,{}),b);
 assert.throws(()=>R.read(a.slice(0,-1)));
 assert.throws(()=>R.read(new Uint8Array(130)));
 for(const invalid of [{cash:-1},{slot0:[-1,4]},{slot4:[31,10]},{position:[NaN,0,1]},{hp:0},{skills:[100,100]},{slot1:[0,32]},{slot0:[3,1.3]},{plans:[-5]},{time:Infinity},{unknown:true}])assert.throws(()=>R.patch(w,invalid));
 console.log('PASS',file,a.length,'bytes,',w.actors.length,'actors,',Object.keys(change).length,'simultaneous field edits and all slime IDs');
}
