'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const R=require('../app/src/main/assets/world/engine');
const F=require('../app/src/main/assets/world/farm');
const P=require('../app/src/main/assets/world/portable');
const point={zone:'lab',xyz:[123,12,-175],region:0,radius:5};
const bound=F.bind({},'plot1',point);
assert(F.validLayout(bound));
assert.deepEqual(F.bind(bound,'plot1',null),{});
assert.throws(()=>F.bind(bound,'plot2',{...point,xyz:[129,12,-175]}));
assert.throws(()=>F.bind(bound,'__proto__',point));
for(const bad of [{region:1},{xyz:[0,0,Infinity]},{radius:10},{zone:'constructor'},{radius:4.1},{evil:2},{xyz:[0,0,10001]}])
 assert(!F.validLayout({plot1:{...point,...bad}}));
assert(F.validLayout({plot1:{zone:'ranch'}}));
assert(!F.validLayout({plot1:{zone:'lab',region:0}}));
assert(P.validate({entries:[['farmLayout:abc|def',bound]],classic:{}}));
assert.throws(()=>P.validate({entries:[['farmLayout',bound]],classic:{}}));
assert.equal(F.upgrade(2,9),'Автокормушка');
assert.equal(F.upgrade(3,9),'Травяное покрытие');
assert.equal(F.upgrade(7,14),'Зольный жёлоб');
assert(F.accepts({type:2},59)&&!F.accepts({type:2},72)&&!F.accepts({type:2},108));
assert(F.accepts({type:3},16)&&!F.accepts({type:3},3));
const files=process.argv.slice(2);assert(files.length);
for(const file of files){
 const bytes=fs.readFileSync(file),w=R.read(bytes);
 assert.deepEqual(w.warnings,[]);
 assert.equal(new Set(w.plots.map(p=>p.id)).size,41);
 const gardens=w.plots.filter(p=>p.type===4);
 assert.equal(w.resourcePoints.length,({0:367,2:410,8:416})[gardens.length]);
 assert.equal(Object.keys(F.gardenHints(w)).length,gardens.length);
 assert.deepEqual(Object.values(F.gardenHints(w)).map(m=>m.item),({0:[],2:[88,8],8:[29,8,29,26,20,9,20,20]})[gardens.length]);
 assert.deepEqual(F.gardenHints({...w,actors:[]}),{});
 assert.deepEqual(F.gardenHints({...w,resourcePoints:w.resourcePoints.slice().reverse()}),{});
 assert(!Object.keys(F.hints(w)).some(id=>!w.plots.find(p=>p.id===id)));
 const testPoint={...point,zone:'ranch',xyz:[-550,22,-850]};
 const corral=w.plots[19],layout=F.bind({},corral.id,testPoint);
 const o=w.actors.find(x=>F.accepts(corral,x.type)&&x.region===0);
 const move=F.move(w,{},layout,corral,o);
 assert.deepEqual(F.nearby(w,move,testPoint),[o]);
 assert.throws(()=>F.move(w,move,layout,corral,o));
 assert.throws(()=>F.move(w,{},F.hints(w),corral,o));
 assert.throws(()=>F.move(w,{},layout,corral,{...o,region:1}));
 assert.throws(()=>F.move(w,{},layout,corral,{...o,id:0}));
 const plan={...move};
 for(const p of w.plots){
  assert(p.end>p.offset&&bytes[p.end-2]===0&&bytes[p.end-1]===64);
  if(p.type===2){
   assert.throws(()=>w.fields[p.key].encode([14]));
   assert.throws(()=>w.fields[p.key].encode([10]));
   plan[p.key]=[...new Set([...p.up,9])];
  }else if(p.type===3)plan[p.key]=p.up.filter(v=>v!==1);
  if(p.type===4){
   assert(p.cropKey);
   assert.equal(w.fields[p.cropKey].start,p.offset+47);
   const v=p.crop===2?8:2,single=Buffer.from(bytes);
   single.writeInt32LE(v,p.offset+47);
   const result=R.patch(w,{[p.cropKey]:v});
   assert(Buffer.from(result).equals(single));
   assert.equal(F.changesBetween(w,R.read(result))[0].p.id,p.id);
   assert.deepEqual(F.changesBetween(w,R.read(result))[0].diff,['crop']);
   for(const id of [11,12,22,0,-1,'1'])assert.throws(()=>w.fields[p.cropKey].encode(id));
   plan[p.cropKey]=v
  }
  for(const s of p.slots){
   assert(F.editable(w,s));
   const can={plort:5,food:19,elder:49}[s.typ];
   const cant={plort:19,food:5,elder:16}[s.typ];
   plan[s.key]=[can,10];
   for(const wrong of [[cant,1],[0,1],[can,-1],[can,10000],[can,NaN]])assert.throws(()=>w.fields[s.key].encode(wrong));
  }
 }
 const altered=R.patch(w,plan),test=R.read(altered);
 assert.equal(test.actors.length,w.actors.length);
 assert.deepEqual(test.resourcePoints,w.resourcePoints);
 assert.deepEqual(test.plots.map(p=>p.id),w.plots.map(p=>p.id));
 assert.deepEqual(F.changesBetween(w,w),[]);
 assert.throws(()=>F.changesBetween(w,{...test,uid:'different'}));
 assert(Buffer.from(R.patch(test,Object.fromEntries(Object.keys(plan).map(k=>[k,w.fields[k].value])))).equals(bytes));
 const dup=Buffer.from(bytes);dup.write(w.plots[0].id,dup.indexOf(w.plots[1].id));
 assert.equal(R.read(dup).plots.length,0);
 const badTable=Buffer.from(bytes);badTable.writeInt32LE(999999,badTable.indexOf('SRRW')-30);
 assert.equal(R.read(badTable).resourcePoints.length,0);
 const badGroup=Buffer.from(bytes);badGroup.writeInt32LE(77,w.fields[corral.key].end+4);
 const other=R.read(badGroup),unknown=other.plots[19].slots[0];
 assert.equal(unknown.typ,'read');
 assert.throws(()=>R.patch(other,{[unknown.key]:[5,3]}));
 assert(Buffer.from(R.patch(other,{})).equals(badGroup));
 console.log('PASS',w.actors.length,'actors,',gardens.length,'garden hints,',Object.keys(plan).length,'reversible edits, 41 plot boundaries');
}
