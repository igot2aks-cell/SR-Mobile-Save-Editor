'use strict';
// A single JS -> native ZIP -> JS loop for the combinations exposed by the UI.
// Every output path belongs to the test's private mktemp folder.
const {execFileSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const R=require('../app/src/main/assets/world/engine'),B=require('../app/src/main/assets/world/recipes');
const [out,...files]=process.argv.slice(2);
for(const zip of files){
 let bytes;
 try{bytes=execFileSync('unzip',['-p',zip,'gamesave-sav'],{maxBuffer:32*1024*1024})}
 catch(e){throw Error('ZIP read failure: '+(e.code||e.status))}
 const w=R.read(bytes),get=k=>w.fields[k].value,slime=w.actors.find(x=>R.slimes.includes(x.type));
 const ids=w.plots.map(p=>p.id),p20=w.plots[19],picks=[];
 const supply=B.plan(w,{}, {},B.builtins[1].data,ids).set;
 const mixed={...supply,cash:123456,slot0:[3,42],position:[-47,16,-149],slot4:[48,99],
  ['obj'+slime.id]:[122,12,-114],['kind'+slime.id]:slime.type===3?2:3,
  skills:[...new Set([...get('skills'),...R.skills])],plans:[...new Set([...get('plans'),101,121])]};
 for(const p of w.plots)if(p.cropKey)mixed[p.cropKey]=p.crop===1?8:1;
 mixed[p20.slots[0].key]=[5,7];
 const changes=[{},supply,mixed],payloads=changes.map((c,i)=>{
  const name=path.join(out,'case'+i);
  const raw=R.patch(w,c);fs.writeFileSync(name,raw,{mode:0o600});picks.push(raw);
  return name
 });
 execFileSync('java',['-cp',out,'com.srmlmobile.saveeditor.EditCheck',zip,...payloads]);
 payloads.forEach((f,i)=>{
  const raw=fs.readFileSync(f);assert(Buffer.from(picks[i]).equals(raw));
  const read=R.read(raw);assert.deepEqual(read.warnings,[]);assert.equal(read.uid,w.uid);
  assert.equal(read.actors.length,w.actors.length);
  for(const [k,v] of Object.entries(changes[i]))assert.deepEqual(read.fields[k].value,v,k)
 });
 console.log('PASS JS → Java ZIP → JS,',w.actors.length,'actors, no-op, supply and mixed edits')
}
