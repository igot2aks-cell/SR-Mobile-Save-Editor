'use strict';
// Presets describe supported settings only. No raw bytes, timers, coordinates,
// actor IDs, game paths, world identifiers or privileged operations cross this boundary.
const Recipes=((R,F,P)=>{
 const FILE='srml-world-farm',VERSION=1,MAX=60;
 const unique=(v,id)=>new Set(v.map(id)).size===v.length;
 const slotsByType={2:{1:['plort',2],2:['food',1]},3:{4:['elder',2]},5:{0:['storage',12]}};
 const supported=type=>[1,2,3,4,5,6,7].includes(type);
 const usableName=name=>P.str(name,44)&&name.trim()===name&&name!=='';
 function validSlot(type,s){
  if(!P.keys(s,['group','index','value'])||!P.int(s.group,4)||!P.int(s.index,11))return false;
  const desc=slotsByType[type]?.[s.group];
  if(!desc||desc[1]<=s.index||!Array.isArray(s.value)||s.value.length!==2)return false;
  const [id,n]=s.value;
  return P.int(id)&&P.int(n,9999)&&(id===0?n===0:R.contents[desc[0]].includes(id)&&n>0)
 }
 function validPlot(p,builtin=false){
  if(!P.keys(p,['id','type','up','slots','crop','animals'])||!supported(p.type))return false;
  if(builtin?'id' in p:!F.validId(p.id))return false;
  if(!P.list(p.up,12,n=>R.plotUp[p.type]?.includes(n))||new Set(p.up).size!==p.up.length)return false;
  if(!P.list(p.slots,12,s=>validSlot(p.type,s))||!unique(p.slots,s=>s.group+':'+s.index))return false;
  if('crop' in p&&(p.type!==4||!R.observedCrops.includes(p.crop)))return false;
  if('animals' in p&&(p.type!==2||!P.list(p.animals,100,id=>F.accepts(p,id))))return false;
  return true
 }
 function valid(recipe,builtin=false){
  return P.keys(recipe,['version','name','plots'])&&recipe.version===VERSION&&usableName(recipe.name)&&
   P.list(recipe.plots,300,p=>validPlot(p,builtin))&&recipe.plots.length>0&&unique(recipe.plots,p=>builtin?p.type:p.id)
 }
 function validList(v){return P.list(v,MAX,item=>valid(item))&&unique(v,item=>item.name.toLowerCase())}
 P.register('farmPresets',(v,world)=>!world&&validList(v));
 const rule=(type,up,slots=[])=>({type,up,slots});
 const add=(key,name,note,...plots)=>({key,note,data:{name,plots,version:VERSION}});
 const builtins=[
  add('stable','Крепкий загон','Стены и воздушная сетка',rule(2,[1,11])),
  add('supply','Корм и сбор','Сборщик, автокормушка и 25 морковок',rule(2,[12,9],[{group:2,index:0,value:[19,25]}])),
  add('shade','Защита от солнца','Стены, сетка и солнечный щит',rule(2,[1,11,13])),
  add('garden','Урожай','Почва, полив и пугало без смены культуры',rule(4,[6,7,8])),
  add('coop','Курятник','Стены, травяное покрытие и ускоритель',rule(3,[1,9,10])),
  add('ranch','Базовая ферма','Улучшения загонов, огородов и курятников',rule(2,[1,11]),rule(3,[1,9]),rule(4,[6,7]))
 ];
 function targets(w,ids){
  if(!Array.isArray(ids)||!ids.length||ids.length>w.plots.length||new Set(ids).size!==ids.length)throw Error('Выбери участки без повторов');
  return ids.map(id=>{
   const p=w.plots.find(t=>t.id===id);
   if(!p)throw Error('Площадка не найдена в этом мире');
   return p
  })
 }
 const animals=(w,c,m)=>F.nearby(w,c,m).filter(o=>w.fields['kind'+o.id]&&F.accepts({type:2},F.kind(w,c,o))).sort((a,b)=>a.id-b.id);
 function capture(w,c,layout,ids,name,options={}){
  if(!F.validLayout(layout))throw Error('Некорректная привязка фермы');
  const plots=targets(w,ids).map(p=>{
   if(!supported(p.type))throw Error('Неизвестный тип постройки');
   const known=R.plotUp[p.type]||[];
   const up=R.value(w,c,p.key).filter(n=>known.includes(n));
   const slots=p.slots.filter(s=>F.editable(w,s)).map(s=>({group:s.storage,index:s.index,value:R.value(w,c,s.key).slice()}));
   const record={id:p.id,type:p.type,up,slots};
   if(p.cropKey)record.crop=F.crop(w,c,p);
   if(p.type===2&&layout[p.id]?.xyz&&options.animals!==false){
    const herd=animals(w,c,layout[p.id]);
    if(herd.length)record.animals=herd.map(o=>F.kind(w,c,o))
   }
   return record
  });
  const result={version:VERSION,name,plots};
  if(!valid(result))throw Error('Проверь название и содержимое. Для одного участка допустимо до 100 обычных слаймов.');
  return result
 }
 // Match by original ID for sets, with an explicit optional destination mapping.
 // A single card may be copied to multiple same-type plots.
 function plan(w,c,layout,recipe,ids,options={}){
  const built=builtins.some(x=>x.data===recipe);
  if(!valid(recipe,built)||!F.validLayout(layout))throw Error('Не удалось проверить пресет или расположение участков');
  if(w.warnings.length)throw Error('В мире есть непрочитанные блоки. Групповая правка отключена.');
  const set={},blocks=[],rows=[],unchanged=[],reserved=new Set();
  const current=k=>R.value(w,c,k);
  for(const p of targets(w,ids)){
   const source=options.sources?.[p.id]||p.id;
   const src=built?recipe.plots.find(t=>t.type===p.type):recipe.plots.length===1?recipe.plots[0]:recipe.plots.find(t=>t.id===source);
   const fields={},notes=[];
   let replaced=false;
   const stop=(reason,canReplace=false)=>{const e=Error(reason);e.canReplace=canReplace;throw e};
   const conflict=why=>{if(!options.replace)stop(why,true);replaced=true;notes.push(why)};
   const setField=(key,v)=>{
    if(R.same(current(key),v))return;
    if(!w.fields[key])stop('Параметр отсутствует');
    w.fields[key].encode(v);
    if(reserved.has(key))stop('Эта правка уже включена у другого участка');
    fields[key]=v
   };
   try{
    if(!src)stop(built?'Нет правила для этой постройки':'Нет записи с таким ID');
    if(src.type!==p.type)stop(p.type===1?'Свободно. Нужна постройка «'+F.names[src.type]+'»':'Требуется «'+F.names[src.type]+'»');
    const known=R.plotUp[p.type]||[],up=current(p.key);
    const remove=built||options.merge?[]:up.filter(n=>known.includes(n)&&!src.up.includes(n));
    if(remove.length)conflict('Снимутся улучшения · '+remove.map(n=>F.upgrade(p.type,n)).join(', '));
    const next=up.filter(n=>!remove.includes(n)).concat(src.up.filter(n=>!up.includes(n)));
    setField(p.key,next);
    if(options.contents!==false){
     if('crop' in src){
      if(!p.cropKey)stop('Нужен обычный засаженный огород');
      if(current(p.cropKey)!==src.crop)conflict('Изменится культура');
      setField(p.cropKey,src.crop)
     }
     for(const sl of src.slots){
      const s=p.slots.find(s=>s.storage===sl.group&&s.index===sl.index);
      if(!s||!F.editable(w,s))stop('Отсутствует подходящий слот');
      const old=current(s.key);
      if(old[0]&&!R.same(old,sl.value))conflict('Будет заменено содержимое · '+F.slotNames[s.typ]+' '+(s.index+1));
      setField(s.key,sl.value.slice())
     }
    }
    if(p.type===2)for(const sl of p.slots){
     const need=sl.typ==='food'?9:sl.typ==='plort'?12:null;
     if(!need||next.includes(need))continue;
     const item=fields[sl.key]||current(sl.key);
     if(item[0]&&(fields[sl.key]||remove.includes(need)))stop('Содержимое требует улучшения «'+F.upgrade(2,need)+'»')
    }
    if(src.animals?.length&&options.animals!==false){
     const m=layout[p.id];
     if(!m?.xyz)stop('Для слаймов нужен лично привязанный центр');
     const objects=animals(w,c,m),remaining=src.animals.slice(),swap=[];
     if(objects.length!==remaining.length)stop('Обычных слаймов рядом · '+objects.length+'. Нужно · '+remaining.length);
     for(const o of objects){
      const index=remaining.indexOf(F.kind(w,c,o));
      if(index===-1)swap.push(o);else remaining.splice(index,1)
     }
     if(swap.length)conflict('Изменится вид слаймов · '+swap.length);
     swap.forEach((o,j)=>setField('kind'+o.id,remaining[j]))
    }
    if(Object.keys(fields).length){
     for(const key of Object.keys(fields))reserved.add(key);
     Object.assign(set,fields);rows.push({id:p.id,fields,notes,replaced})
    }else unchanged.push(p.id)
   }catch(e){blocks.push({id:p.id,reason:e.message,canReplace:!!e.canReplace})}
  }
  return {set,blocks,rows,unchanged,count:rows.length}
 }
 return {FILE,MAX,VERSION,valid,validList,usableName,capture,builtins,plan,targets}
})(typeof module!=='undefined'?require('./engine'):Ranch,typeof module!=='undefined'?require('./farm'):Farm,typeof module!=='undefined'?require('./portable'):Portable);
if(typeof module!=='undefined')module.exports=Recipes;
