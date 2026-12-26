'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const R=require('../app/src/main/assets/world/engine'),F=require('../app/src/main/assets/world/farm');
const P=require('../app/src/main/assets/world/portable'),B=require('../app/src/main/assets/world/recipes');
const clone=v=>JSON.parse(JSON.stringify(v));
assert(process.argv.length>2);
for(const file of process.argv.slice(2)){
 const a=fs.readFileSync(file),w=R.read(a),p=w.plots[19],ids=[p.id];
 const single=B.capture(w,{}, {},ids,'Участок 20');
 assert(B.valid(single));
 assert.equal(single.plots.length,1);
 assert.equal(JSON.stringify(single).includes(w.uid),false);
 assert.deepEqual(B.plan(w,{}, {},single,ids).set,{});
 assert.throws(()=>B.capture(w,{}, {},[], 'Нет'));
 assert.throws(()=>B.capture(w,{}, {},[p.id,p.id], 'Два раза'));
 const fill=B.builtins.find(x=>x.key==='supply').data;
 const plan=B.plan(w,{}, {},fill,ids);
 assert(plan.count===1&&!plan.blocks.length);
 assert(plan.set[p.key].includes(9)&&!plan.set[p.key].includes(14));
 assert.deepEqual(plan.set[p.slots[2].key],[19,25]);
 const out=R.patch(w,plan.set);
 assert.equal(R.read(out).uid,w.uid);
 assert.deepEqual(B.plan(w,plan.set,{},fill,ids).set,{});
 const occupied={[p.slots[2].key]:[20,8]};
 const conflict=B.plan(w,occupied,{},fill,ids);
 assert.equal(conflict.blocks.length,1);
 assert.deepEqual(conflict.set,{});
 assert.equal(B.plan(w,occupied,{},fill,ids,{replace:true}).count,1);
 const revert=B.plan(w,plan.set,{},single,ids,{replace:true});
 const back=R.patch(w,{...plan.set,...revert.set});
 assert(Buffer.from(back).equals(a));
 const empty=w.plots.find(o=>o.type===1);
 const blocked=B.plan(w,{}, {},single,[empty.id],{replace:true});
 assert.deepEqual(blocked.set,{});assert.equal(blocked.blocks.length,1);
 assert.throws(()=>B.plan(w,{}, {},single,['plot1','plot1']));
 const all=w.plots.map(o=>o.id);
 const full=B.capture(w,{}, {},all,'Ферма');
 assert.equal(full.plots.length,w.plots.length);
 assert(B.valid(full));
 assert(P.validate({entries:[['farmPresets',[full]]],classic:{}}));
 assert.throws(()=>P.validate({entries:[['farmPresets:bad|world',[full]]],classic:{}}));
 const copied=B.plan(w,{}, {},full,all,{replace:true});
 assert.deepEqual(copied.set,{});
 const candidate=w.actors.find(x=>x.region===0&&F.accepts(p,x.type));
 const center={zone:'ranch',xyz:candidate.xyz.slice(),radius:2,region:0},layout={[p.id]:center};
 const withSlimes=B.capture(w,{},layout,ids,'Слаймы');
 const slimes=withSlimes.plots[0].animals;assert(slimes?.length);
 assert.equal(slimes.length,F.nearby(w,{},center).filter(o=>F.accepts(p,o.type)).length);
 const nextKind=candidate.type===3?2:3;
 const remap=B.plan(w,{['kind'+candidate.id]:nextKind},layout,withSlimes,ids,{replace:true});
 assert(remap.count===1);
 assert.equal(Object.keys(remap.set).filter(k=>k.startsWith('kind')).length,1);
 assert.equal(B.plan(w,{}, {},withSlimes,ids,{replace:true}).blocks.length,1);
 const noAnimals=B.plan(w,{}, {},withSlimes,ids,{replace:true,animals:false});
 assert.deepEqual(noAnimals.set,{});
 for(const change of [
  b=>b.name=' ', b=>b.name='a'.repeat(90),b=>b.version=2,b=>b.plots=[],
  b=>b.plots.push(clone(b.plots[0])),b=>b.plots[0].type=21,b=>b.plots[0].id='__proto__',
  b=>b.plots[0].up=[14],b=>b.plots[0].up=[1,1],b=>b.plots[0].xyz=[0,0,0],
  b=>b.plots[0].slots[0].value=[3,20],b=>b.plots[0].slots[0].value=[0,3],
  b=>b.plots[0].slots[0].value=[6,10000],b=>b.plots[0].slots[0].index=8,
  b=>b.plots[0].slots.push(clone(b.plots[0].slots[0])),
  b=>b.plots[0].animals=[72],b=>b.plots[0].crop=8,b=>b.plots[0].actorId=55
 ]){
  const b=clone(single);change(b);assert(!B.valid(b),change.toString());
  assert.throws(()=>B.plan(w,{}, {},b,ids))
 }
 for(const item of B.builtins){
  assert(B.valid(item.data,true));
  const result=B.plan(w,{}, {},item.data,all);
  assert.deepEqual(R.read(R.patch(w,result.set)).warnings,[]);
 }
 console.log('PASS recipes ·',w.actors.length,'actors · targeted, whole farm, conflicts, livestock, untrusted input and byte-exact rollback');
}
