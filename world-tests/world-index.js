'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const root='../app/src/main/assets/world/',R=require(root+'engine'),I=require(root+'world-index'),A=require(root+'atlas');
for(const file of process.argv.slice(2)){
 const data=fs.readFileSync(file),w=R.read(data),name=n=>({3:'Розовый слайм'}[n]||'Вид '+n);
 const table=I.build(w,{},A.pixel,name),count=w.actors.length;
 assert.equal(table.byId.size,count);assert.equal(table.actors.length,count);
 assert.equal(table.search().length,count);
 const on=table.search('',{mapOnly:true}),off=table.search('',{unmapped:true});
 assert.equal(on.length+off.length,count);
 assert(off.every(t=>!A.pixel(t.xyz,t.region)));assert(on.every(t=>t.region===0||t.region===1));
 assert.equal(table.search('СЛАЙМ рОзОвЫй').length,w.actors.filter(o=>o.type===3).length);
 assert.equal(table.search('',{changed:true}).length,0);
 assert.equal(table.search('',{radius:45}).length,table.actors.filter(t=>t.region===w.fields.region.value&&t.distance<=45).length);
 for(const id of [w.actors[0].id,w.actors[count-1].id]){
  assert.deepEqual(table.search('#'+id).map(t=>t.o),[table.byId.get(id).o]);
  assert.equal(table.search('№'+id).length,1)
 }
 assert.equal(table.search('',{kind:'slime'}).length,w.actors.filter(o=>R.slimes.includes(o.type)).length);
 const first=table.search('',{kind:'slime',region:0,mapOnly:true})[0],change={['kind'+first.id]:first.type===3?2:3,['obj'+first.id]:[10,12,10]};
 const next=I.build(w,change,A.pixel,name);
 assert.deepEqual(next.search('',{changed:true}).map(t=>t.id),[first.id]);
 assert.deepEqual(next.byId.get(first.id).point,A.pixel([10,12,10],0));
 assert.notDeepEqual(next.byId.get(first.id).point,first.point);
 const ids=rows=>rows.map(t=>t.id).sort((a,b)=>a-b);
 for(let i=0;i<100;i++){
  const [x,y]=on[(i*79)%on.length].point,dx=i%61*4,dy=i%77*5;
  assert.deepEqual(ids(table.rect(x-dx,y-dy,x+dx,y+dy)),ids(on.filter(t=>t.point[0]>=x-dx&&t.point[0]<=x+dx&&t.point[1]>=y-dy&&t.point[1]<=y+dy)))
 }
 assert.deepEqual(Buffer.from(R.patch(w,{})),data);
 console.log('PASS index',count,'actors,',on.length,'atlas,',off.length,'list only, 100 viewports, full term, ID and range search')
}
