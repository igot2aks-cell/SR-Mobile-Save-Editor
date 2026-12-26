'use strict';
// A single real corral before exercising other plots. The ID is a level asset
// shared by both fixtures, never a save UID. This test never writes to disk.
const fs=require('node:fs'),assert=require('node:assert/strict');
const R=require('../app/src/main/assets/world/engine');
assert(process.argv.length>2,'Pass either or both unpacked mobile fixtures');
for(const file of process.argv.slice(2)){
 const a=fs.readFileSync(file),w=R.read(a),p=w.plots[19],field=w.fields[p.key];
 assert.equal(p.id,'plot1796182480');
 assert.equal(p.type,2);
 assert.equal(p.crop,0);
 const start=a.indexOf(p.id)-52;
 assert.equal(a.subarray(start,start+11).toString('hex'),'0453524c50080000000030');
 assert.equal(a.readInt32LE(start+43),2);
 assert.equal(field.start,start+66);
 assert.equal(a.readInt32LE(field.start),p.up.length);
 const size=a.indexOf('SRLP',start+11)-1-start;
 assert.equal(size,237+4*p.up.length);
 assert.deepEqual(p.slots.map(s=>[s.storage,s.typ]),[[1,'plort'],[1,'plort'],[2,'food']]);
 const gardens=w.plots.filter(p=>p.type===4).length;
 assert.deepEqual(p.up,gardens?[1,11,12]:[]);
 const slots={0:[[0,0],[0,0],[0,0]],2:[[78,52],[6,52],[0,0]],8:[[0,0],[5,8],[0,0]]};
 assert.deepEqual(p.slots.map(s=>w.fields[s.key].value),slots[gardens]);
 const k=p.slots[1].key,f=w.fields[k],next=R.patch(w,{[k]:[5,9]});
 const expected=Buffer.from(a);
 expected.writeInt32LE(5,f.start);expected.writeInt32LE(9,f.start+4);
 assert(Buffer.from(next).equals(expected),'Only the intended item/count pair can change');
 const reverted=R.patch(R.read(next),{[k]:f.value});
 assert(Buffer.from(reverted).equals(a),'The round trip must be byte-exact');
 const up=p.up.includes(1)?p.up.filter(id=>id!==1):p.up.concat(1);
 const result=Buffer.from(R.patch(w,{[p.key]:up}));
 assert(result.subarray(0,field.start).equals(a.subarray(0,field.start)));
 assert(result.subarray(field.start+4*(up.length+1)).equals(a.subarray(field.end)));
 for(const edits of [{[k]:[3,1]},{[p.slots[2].key]:[5,1]},{[p.key]:[14]},{[p.key]:[1,1]}])
  assert.throws(()=>R.patch(w,edits));
 console.log('PASS SRLP v8 #20,',size,'bytes, 3 slots, reversible byte-level edits');
}
