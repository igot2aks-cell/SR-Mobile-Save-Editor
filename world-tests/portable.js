'use strict';
const assert=require('node:assert/strict');
if(!globalThis.crypto)globalThis.crypto=require('crypto').webcrypto;
const P=require('../app/src/main/assets/world/portable');
const uid='world|Тестовый мир';
const mark={name:'Моя точка',xyz:[0,12,4],region:0,dir:[0,1.52,0],home:true,pin:[0.2,0.3]};
const entries=[
 ['theme','oled'],['accent','#f81Ba3'],['prefs',{technical:false,advanced:true}],
 ['presets',[{title:'Проверка',set:{slot0:[3,100],slot4:[48,50]}}]],['favorites',[3,1]],
 ['marks:'+uid,[mark,{name:'Без высоты',xyz:[-1,null,9],source:'pin',region:1}]],
 ['place:8:'+uid,{...mark,id:8,bound:true,source:'player',rough:false,icon:'pin'}],
 ['history:'+uid,[{date:'01.01.2026',list:['Ньюбаксы','Позиция игрока']}]],
 ['mapShift:'+uid,{0:[3,-1],1:[0,-4]}],['return:'+uid,mark],
 ['alias:door1234:'+uid,'Грот'],['plotNameplot123:'+uid,'Первый'],['photo:'+uid,null]
];
function storage(data){
 const m=new Map(data.map(([k,v])=>['sr2:'+k,JSON.stringify(v)]));
 m.set('other','keep');
 return {get length(){return m.size},key:i=>[...m.keys()][i],getItem:k=>m.get(k)??null,
   removeItem:k=>m.delete(k),setItem:(k,v)=>{if(v.length>10000)throw Error('quota');m.set(k,v)}}
}
(async()=>{
 const classic={russian:true,dark_theme:false},s=storage(entries);
 const one=P.snapshot(s,classic),text=await P.encode(one);
 assert.deepEqual(P.validate(await P.decode(text)),one);
 assert(!text.includes('other'));
 for(const bad of ['{','{}',text.replace('oled','night'),text.replace('"version":1','"version":2')])
  await assert.rejects(P.decode(bad));
 await assert.rejects(P.decode(text,'srml-world-farm'));
 for(const invalid of [['theme','dark'],['accent','url()'],['prefs',{secret:true}],['__proto__',{}],
    ['favorites',[-1]],['marks:'+uid,[mark,mark]],['marks:'+uid,[{...mark,icon:'toString'}]],
    ['mapShift:'+uid,{4:[2,3]}],['photo:'+uid,'data:text/html;base64,xxx'],['place:6:'+uid,{...mark,id:6,bound:true}],
    ['presets',[{title:'Тест',set:{cash:[3,1]}}]],['history:'+uid,[{list:['ok']}]]]){
  assert.throws(()=>P.validate({entries:[invalid],classic:{}}),JSON.stringify(invalid))
 }
 assert.throws(()=>P.validate({entries:[...entries,entries[0]],classic:{}}));
 const target=storage([['theme','light']]),before=P.snapshot(target,{russian:false});
 const plan=P.plan(before,one);
 assert.equal(plan.conflicts,2);assert.equal(plan.added,entries.length);
 P.commit(target,before,plan.after,()=>{});
 assert.equal(target.getItem('sr2:theme'),'"light"');
 const after=P.plan(before,one,true).after;
 P.commit(target,plan.after,after,()=>{});
 assert.deepEqual(P.snapshot(target,classic),one);
 assert.equal(target.getItem('other'),'keep');
 const large={entries:[['theme','night'],['photo:'+uid,'data:image/jpeg;base64,/9j/'+('a'.repeat(12000))]],classic:{}};
 assert.throws(()=>P.commit(target,after,large,()=>{}));
 assert.deepEqual(P.snapshot(target,classic),one);
 P.commit(target,after,P.plan(after,before,true,true).after,()=>{});
 assert.deepEqual(P.snapshot(target,before.classic),before);
 console.log('PASS settings v1 • round-trip, foreign keys, tampering, malformed values, conflicts, quota rollback and undo');
})().catch(err=>{console.error(err);process.exitCode=1});
