'use strict';
const Management=((R,F)=>{
 const eligible=n=>F.accepts({type:2},n);
 function group(w,changes,ids,target){
  if(w.warnings.length||!eligible(target)||!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)throw Error('Проверь мир, выбор и целевой вид');
  const actors=new Map(w.actors.map(o=>[o.id,o])),set={},conflicts=[],same=[];
  for(const id of ids){
   const o=actors.get(id),key='kind'+id;
   if(!o||!w.fields[key]||!eligible(o.type)||!eligible(F.kind(w,changes,o)))conflicts.push([id,'Не обычный наземный слайм']);
   else if(F.kind(w,changes,o)===target)same.push(id);
   else if(Object.hasOwn(changes,key))conflicts.push([id,'Есть правка вида в черновике']);
   else {w.fields[key].encode(target);set[key]=target}
  }
  return {set,conflicts,same}
 }
 function rows(w,c={},individual=false){
  const out=new Map(),value=k=>R.value(w,c,k);
  function add(section,kind,id,v,extra={}){
   const key=kind+':'+id;
   if(out.has(key))throw Error('Повтор идентификатора при сравнении');
   out.set(key,{section,kind,id,v,...extra})
  }
  const tally=(k,id,n=1)=>{const entry=out.get(k+':'+id);if(entry)entry.v+=n;else add('totals',k,id,n)};
  for(const k of Object.keys(w.fields)){
   if(/^slot\d+$/.test(k))add('player','slot',k,value(k));
   else if(/^price\d+$/.test(k))add('lab','price',+k.slice(5),value(k));
   else if(['skills','plans'].includes(k))for(const id of value(k))add(k==='plans'?'lab':'player',k,id,true);
   else if(['gadgets','refinery'].includes(k))for(const [id,n] of value(k))add('lab',k,id,n);
   else if(['hp','cash','energy','rad','region','position','facing','keys','zee','time'].includes(k))add('player','field',k,value(k))
  }
  for(const [i,p] of w.plots.entries()){
   const info={i,type:p.type};
   tally('building',p.type);
   add('plots','plot',p.id,p.type,info);
   add('plots','up',p.id,value(p.key).slice().sort((a,b)=>a-b),info);
   if(p.type===4)add('plots','crop',p.id,F.crop(w,c,p),info);
   for(const s of p.slots){
    const pair=value(s.key);
    if(pair[0])tally('stock',pair[0],pair[1]);
    add('plots','storage',p.id+'/'+s.storage+'/'+s.index,pair,{...info,slot:s})
   }
  }
  for(const kind of ['doors','pods','gordos'])for(const [i,p] of w[kind].entries())
   add('world',kind,p.id,w.fields[p.key]?value(p.key):p.value,{i});
  for(const o of w.actors){
   const type=F.kind(w,c,o);
   tally('actor',type);tally('region',o.region);
   if(individual)add('objects','unit',o.id,[type,o.region,...F.actorPosition(w,c,o)])
  }
  return out
 }
 function compare(w,other){
  if(w.version!==other.version||w.warnings.length||other.warnings.length)throw Error('Нужны два полностью прочитанных мира одной версии');
  const same=!!w.uid&&w.uid===other.uid&&w.name===other.name;
  const before=rows(w,{},same),after=rows(other,{},same),diff=[];
  for(const k of new Set([...before.keys(),...after.keys()])){
   const a=before.get(k),b=after.get(k);
   if(!a||!b||!R.same(a.v,b.v)||a.type!==b.type)diff.push({row:a||b,a,b})
  }
  return {same,diff}
 }
 return {eligible,group,rows,compare}
})(typeof module!=='undefined'?require('./engine'):Ranch,typeof module!=='undefined'?require('./farm'):Farm);
if(typeof module!=='undefined')module.exports=Management;
