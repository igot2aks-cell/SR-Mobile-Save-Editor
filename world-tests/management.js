'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const root='../app/src/main/assets/world/',R=require(root+'engine'),M=require(root+'management');
const B=require(root+'recipes');
let first;
for(const file of process.argv.slice(2)){
 const data=fs.readFileSync(file),w=R.read(data),stats=[...M.rows(w).values()];
 assert.equal(stats.filter(x=>x.kind==='actor').reduce((n,x)=>n+x.v,0),w.actors.length);
 assert.equal(stats.filter(x=>x.kind==='building').reduce((n,x)=>n+x.v,0),w.plots.length);
 assert.deepEqual(M.compare(w,w).diff,[]);
 if(w.actors.length===3924){
  const [src,...dest]=w.plots.filter(t=>t.type===2);
  const draft={[src.key]:[...new Set([...src.up,9])]};
  const selection=B.capture(w,draft,{},[src.id],'Источник');
  const copied=B.plan(w,draft,{},selection,dest.map(p=>p.id),{merge:true,contents:false});
  assert.equal(copied.blocks.length,0);assert.equal(copied.rows.length,7);
  const result=R.read(R.patch(w,{...draft,...copied.set}));
  assert(result.plots.filter(t=>t.type===2).every(t=>t.up.includes(9)));
  assert(M.compare(w,result).diff.every(d=>d.row.kind==='up'))
 }
 const ids=w.actors.filter(o=>M.eligible(o.type)&&o.type!==2).slice(0,30).map(o=>o.id);
 assert(ids.length>1);const plan=M.group(w,{},ids,2);
 assert.equal(plan.conflicts.length,0);assert.equal(Object.keys(plan.set).length,ids.length);
 assert.throws(()=>M.group(w,{},ids,72));assert.throws(()=>M.group(w,{},ids.concat(ids[0]),2));
 const draft={['kind'+ids[0]]:1};
 assert.equal(M.group(w,draft,[...ids,-1],2).conflicts.length,2);
 const out=R.patch(w,{...plan.set,cash:17002}),other=R.read(out);
 const diff=M.compare(w,other);assert(diff.same);assert.equal(diff.diff.filter(d=>d.row.kind==='unit').length,ids.length);
 assert(diff.diff.some(d=>d.row.id==='cash'));
 assert.deepEqual(Buffer.from(R.patch(other,Object.fromEntries([...Object.keys(plan.set),'cash'].map(k=>[k,w.fields[k].value])))),data);
 assert.deepEqual(M.compare(w,{...w,plots:w.plots.slice().reverse()}).diff,[]);
 if(first){
  const pair=M.compare(w,first);assert(!pair.same);assert(pair.diff.length);assert(!pair.diff.some(d=>d.row.kind==='unit'))
 }else first=w;
 assert.throws(()=>M.compare(w,{...w,warnings:['partial']}));
 console.log('PASS management',ids.length,'typed edits, byte-exact rollback, statistics and read-only comparison')
}
