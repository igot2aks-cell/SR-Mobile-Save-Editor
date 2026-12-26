'use strict';
// A separate format compatibility probe. A PC SRLP is used exclusively as a
// test fixture inside an in-memory copy. No file is written, no template ships.
const fs=require('node:fs'),assert=require('node:assert/strict');
const R=require('../app/src/main/assets/world/engine'),F=require('../app/src/main/assets/world/farm');
const [file,ref]=process.argv.slice(2);
const a=fs.readFileSync(file),w=R.read(a),pc=fs.readFileSync(ref);
assert.equal(require('node:crypto').createHash('sha256').update(pc).digest('hex'),'5953d9610bc09cb20b6a353a2b2dc9f7ddd6b74ef43051c66e6bd15b80a75b2e');
assert.throws(()=>R.read(pc));
const p=w.plots.find(p=>p.id==='plot1585829687'),start=pc.indexOf(p.id)-52,end=pc.indexOf('SRLP',start+11)-1;
assert.equal(end-start,590);
const sample=Buffer.concat([a.subarray(0,p.offset),pc.subarray(start,end),a.subarray(p.end)]);
const v=R.read(sample),s=v.plots.find(r=>r.id===p.id);
assert.deepEqual(v.warnings,[]);
assert.equal(s.type,5);
assert.deepEqual(s.up,[3,4,5]);
assert.deepEqual(s.groups,[{storage:0,count:12}]);
assert(s.slots.every(row=>row.typ==='storage'&&F.editable(v,row)));
assert.deepEqual(s.slots.map(sl=>v.fields[sl.key].value),Array.from({length:12},(_,i)=>[[7,11015,14014,148][i%4],300]));
for(const row of s.slots)assert.throws(()=>v.fields[row.key].encode([3,5]));
assert.throws(()=>v.fields[s.key].encode([3,4]));
const carrot={[s.slots[2].key]:[19,7]},changed=R.patch(v,carrot),expected=Buffer.from(sample);
const offset=v.fields[s.slots[2].key].start;
expected.writeInt32LE(19,offset);expected.writeInt32LE(7,offset+4);
assert(Buffer.from(changed).equals(expected));
assert(Buffer.from(R.patch(R.read(changed),{[s.slots[2].key]:[14014,300]})).equals(sample));
console.log('PASS existing SRLP v8 silo · 12 slots · PC reference in memory only, no mobile silo fixture');
