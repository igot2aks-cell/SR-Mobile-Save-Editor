'use strict';
// Preset files contain one library only. Never accept settings, raw patch fields,
// device paths, actor IDs, positions or a save as an interchange document.
const Exchange=((P,B,R)=>{
 const targets={
  farm:{format:B.FILE,title:'name',limit:B.MAX,key:'farmPresets',game:'SRGAME12-SRLP8'},
  vac:{format:'srml-world-vacpack',title:'title',limit:40,key:'presets',game:'SRGAME12-SRAD2'}
 };
 function target(kind){
  P.valid(Object.hasOwn(targets,kind),'Неизвестный вид набора');
  return targets[kind]
 }
 function library(kind,items){
  const t=target(kind);
  if(kind==='farm')P.valid(B.validList(items),'Недопустимый состав пресета фермы');
  else P.validate({entries:[[t.key,items]],classic:{}})
 }
 function validate(kind,items){
  library(kind,items);
  P.valid(items.length,'В файле нет наборов');
  if(kind==='vac'){
   for(const p of items){
    P.valid(B.usableName(p.title),'Проверь название набора вакпака');
    for(const [key,[type,amount]] of Object.entries(p.set)){
     P.valid(key==='slot4'?(!type||R.contents.water.includes(type))&&amount<=9999:R.allowed.has(type),
      'Этот предмет или количество не подходит для слота вакпака')
    }
   }
  }
  return items
 }
 async function encode(kind,items){
  const t=target(kind);
  return P.encode({game:t.game,items:validate(kind,items)},t.format)
 }
 async function decode(kind,text){
  const t=target(kind),data=await P.decode(text,t.format);
  P.valid(P.keys(data,['game','items'])&&data.game===t.game,'Несовместимый формат игры');
  return validate(kind,data.items)
 }
 // Compare dictionaries by value even if another editor reordered JSON keys.
 function canonical(value){
  if(Array.isArray(value))return value.map(canonical);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
  return value
 }
 function plan(kind,current,incoming,selected=incoming.map((_,i)=>i)){
  library(kind,current);validate(kind,incoming);
  const t=target(kind),title=t.title,indices=new Set(selected),lower=name=>name.normalize('NFC').toLowerCase();
  P.valid(Array.isArray(selected)&&indices.size===selected.length&&selected.every(i=>P.int(i,incoming.length-1)));
  const next=current.slice(),rows=[];
  for(const [i,item] of incoming.entries()){
   const original=item[title],row={i,original,name:original,action:'skip'};rows.push(row);
   if(!indices.has(i))continue;
   for(let j=1;j<=t.limit+1;j++){
    const suffix=j===1?'':' ('+j+')';
    const name=original.slice(0,44-suffix.length).replace(/[\uD800-\uDBFF]$/,'').trimEnd()+suffix;
    const candidate={...item,[title]:name};
    const matches=next.filter(p=>lower(p[title])===lower(name));
    if(matches.some(p=>R.same(canonical({...p,[title]:name}),canonical(candidate)))){
     row.action='same';row.name=name;break
    }
    if(matches.length)continue;
    if(next.length>=t.limit){row.action='full';break}
    next.push(candidate);row.name=name;row.action=j===1?'add':'copy';break
   }
  }
  library(kind,next);
  return {next,rows,added:next.length-current.length,full:rows.filter(r=>r.action==='full').length}
 }
 return {target,encode,decode,plan,validate}
})(typeof module!=='undefined'?require('./portable'):Portable,typeof module!=='undefined'?require('./recipes'):Recipes,typeof module!=='undefined'?require('./engine'):Ranch);
if(typeof module!=='undefined')module.exports=Exchange;
