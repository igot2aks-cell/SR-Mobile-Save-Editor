'use strict';
const fs=require('fs'),assert=require('node:assert/strict');
const Atlas=require('../app/src/main/assets/world/atlas');
const R=require('../app/src/main/assets/world/engine');
assert.equal(Atlas.places.length,15);
assert.equal(Atlas.places.filter(Atlas.canFly).length,15);
for(const m of Atlas.places){
 const p=Atlas.pixel(m.xyz,m.region),inv=Atlas.point(p);
 assert(p);assert.equal(inv.region,m.region);
 assert.equal(inv.xyz[1],null);assert(!Atlas.canFly(inv));
 for(let i of [0,2])assert(Math.abs(inv.xyz[i]-m.xyz[i])<1e-8)
}
for(const p of [[0,0],[999,444],[1500,1111],[800,1265]])assert.equal(Atlas.point(p),null);
for(const r of [2,3,4,8,null,-1])assert.equal(Atlas.pixel([3,5,20],r),null);
assert(!Atlas.pixel([-960,5,740],0));
assert(!Atlas.pixel([917,6,9],0));
assert(!Atlas.canFly({xyz:[0,Infinity,1]}));
assert(!Atlas.canFly({xyz:[1,null,1]}));
assert(Atlas.canFly({xyz:[0,0,0]}));
const inside=(pos,r,x,y,t)=>{let [a,b]=Atlas.pixel(pos,r);assert(Math.hypot(a-x,b-y)<t)};
// Independent visual checks on the supplied 1536 × 1265 map.
for(const id of [8,9]){
 const m=Atlas.places[id];
 assert.equal(m.source,'trial');assert(Atlas.nearby(m.xyz,0).startsWith(m.name))
}
inside(Atlas.places[8].xyz,0,504,1039,10);
inside(Atlas.places[9].xyz,0,721,1026,7);
inside(Atlas.places[0].xyz,0,616,1013,8);
inside(Atlas.places[1].xyz,0,686,1148,8);
inside([103,1026,448],1,1150,699,15);
inside([100,1026,630],1,1151,827,14);
inside([-571,6,-203],0,136,1075,15);
inside([495,-4,185],0,903,792,15);
for(let f of process.argv.slice(2)){
 const data=Uint8Array.from(fs.readFileSync(f)),w=R.read(data);
 const counts={};
 for(let a of w.actors)counts[a.region]=(counts[a.region]||0)+1;
 if(w.actors.length===3924){
  assert.deepEqual(counts,{0:2837,1:425,4:662});
  for(let o of w.actors.filter(o=>o.region===1))assert(o.xyz[1]>990&&Atlas.pixel(o.xyz,1));
  assert(w.actors.filter(o=>o.region===0&&o.type===89).every(o=>{
   const [x,y]=Atlas.pixel(o.xyz,o.region);return x>500&&x<730&&y>250&&y<520
  }))
 }
 for(let m of Atlas.places.filter(Atlas.canFly)){
  const fields={position:m.xyz,region:m.region};if(m.dir)fields.facing=m.dir;
  let out=R.patch(w,fields),test=R.read(out);
  assert.deepEqual(test.fields.position.value,m.xyz.map(Math.fround));
  assert.equal(test.fields.region.value,m.region);
  for(let j=0;j<data.length;j++)if(data[j]!==out[j])
   assert(Object.keys(fields).some(k=>j>=w.fields[k].start&&j<w.fields[k].end));
  assert.deepEqual(R.patch(test,Object.fromEntries(Object.keys(fields).map(k=>[k,w.fields[k].value]))),data)
 }
 console.log('PASS map frames, region isolation and round-trip for every destination',counts)
}
const spot={xyz:[100.12,null,632.23],region:1};
const landed=Atlas.landing(spot);
assert.deepEqual(landed.xyz,[100.12,1027.5,632.23]);
assert.equal(spot.xyz[1],null);
assert.equal(Atlas.landing({...spot,region:4}),null);
assert.equal(Atlas.landing({xyz:[99999,null,99999],region:0}),null);
const sample={xyz:[13.25,null,21.5],region:0};
const objects=[0,6,12,18,24].map((i,j)=>({region:0,xyz:[13+i,j===4?66:11,22]}));
objects.push({region:1,xyz:[13,1010,21]});
assert.deepEqual(Atlas.landing(sample,objects).xyz,[13.25,14,21.5]);
assert.deepEqual(Atlas.landing(sample,objects,[{region:0,xyz:[13.25,9,21.5]}]).xyz,[13.25,9,21.5]);
assert.equal(Atlas.landing({xyz:[-655,null,1100],region:0}),null);
console.log('PASS auto height, exact horizontal coordinates, outliers, missing data and region isolation');
