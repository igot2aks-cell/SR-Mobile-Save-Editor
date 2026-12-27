'use strict';
// A batch is an in-memory edit. Its preview holds the exact world, session
// and draft it was computed against. A live file is checkpointed before staging.
const Batch=(()=>{
 function check(set){
  if(!w||w.warnings.length||!Object.keys(set).length)throw Error('Для этой операции нужен полностью прочитанный мир с изменениями');
  R.patch(w,{...changes,...set});
  return {model:w,session,previous:changes,set:JSON.parse(JSON.stringify(set))}
 }
 function stage(preview,title){
  needAdvanced();
  if(!w||preview.model!==w||preview.session!==session||preview.previous!==changes)throw Error('Данные изменились. Повтори предпросмотр.');
  check(preview.set);
  if(session.remote){
   const b=call('checkpoint',session.token);
   if(!b.backup)throw Error('Резервная копия не подтверждена')
  }
  editChanges(title,preview.set);
  toast('Правки подготовлены. Проверь их перед сохранением. Откат — одной кнопкой.',5000)
 }
 function field(k,v){
  return '<div class="line">'+text(keyTitle(k),display(k,val(k))+' → '+display(k,v))+'</div>'
 }
 return {check,stage,field}
})();
const RecipeUI=(()=>{
 const B=Recipes;
 let origin='',state=null;
 const library=()=>{
  const values=get('farmPresets',[]);
  if(!B.validList(values))throw Error('Не удалось проверить сохранённые пресеты. Проверь резервную копию настроек.');
  return values
 };
 function save(values){
  if(values.length>B.MAX)throw Error('Доступно до '+B.MAX+' пресетов');
  if(!B.validList(values))throw Error('Введи уникальное название длиной до 44 символов');
  put('farmPresets',values)
 }
 function reset(){origin='';state=null}
 function summary(item){
  const n=item.plots.length,count=item.plots.reduce((a,p)=>a+(p.animals?.length||0),0);
  return (n===1?Farm.names[item.plots[0].type]:'Участков · '+n)+(count?' · слаймов '+count:'')
 }
 function list(i=origin){
  origin=String(i);state=null;
  const mine=library();
  sheet('recipeList','Пресеты фермы',
   hint(origin!==''?'Выбран участок · '+FarmUI.siteName(+origin):'Выбери готовый набор или сохрани настройки своих участков.')+
   big('recipeCapture','Сохранить текущие настройки','plus')+
   ExchangeUI.buttons('farm',mine.length)+
   (mine.length?group('Мои пресеты')+log(mine.map((item,k)=>row(line('recipeUse',item.name,summary(item),'layers',k),ib('recipeMenu','dots','Настроить пресет',k))).join('')):'')+
   group('Готовые')+log(B.builtins.map(item=>line('recipeBuiltin',item.data.name,item.note,'ranch',item.key)).join(''))+
   hint('Пресет настраивает существующие постройки. Места, числа объектов и номера слаймов в другой мир не переносятся.'))
 }
 function menu(n){
  const item=library()[n];if(!item)throw Error('Пресет не найден');
  sheet('recipeMenu',item.name,hint(summary(item))+log(line('recipeUse','Применить','Выбрать участки','check',n)+
   line('exchangeOne','Экспортировать','Сохранить в отдельный JSON','folder',n)+
   line('recipeRename','Переименовать','','gear',n)+line('recipeDelete','Удалить пресет','Мир не изменится','trash',n))+
   btn('recipeReturn','Все пресеты','tone'))
 }
 const site=id=>FarmUI.siteName(w.plots.findIndex(p=>p.id===id));
 function copy(i){
  origin=i;begin(null,false,true)
 }
 function begin(recipe=null,builtin=false,copying=false){
  const ids=origin!==''?[w.plots[+origin].id]:recipe?
   w.plots.filter(p=>builtin?recipe.plots.some(x=>x.type===p.type):recipe.plots.some(x=>x.id===p.id)).map(p=>p.id):[];
  state={recipe,builtin,copying,ids:new Set(ids),flags:{contents:true,animals:true,merge:builtin,replace:false},skip:false,sources:{},preview:null,q:''};
  picker()
 }
 function picker(){
  const {recipe}=state,b=FarmUI.layout();
  const zones=Object.entries(Farm.zones).filter(([z])=>w.plots.some(p=>b[p.id]?.zone===z));
  const actions=[['all','Всё ранчо'],['used','Постройки'],...(recipe?[['match','По типу']]:[]),...zones,['clear','Снять выбор']];
  state.q='';
  sheet('recipeTargets',recipe?recipe.name:state.copying?'Откуда копировать':'Свой пресет',
   hint(recipe?'Выбери одну или несколько площадок. Список можно уточнить по зонам.':'Запомнятся улучшения, известные слоты и культуры. Включаются подготовленные правки.')+
   chips('recipeScope',actions,null)+
   search('recipeSearch','Номер, постройка или зона')+
   '<div id="recipeTargets" class="inner"></div>'+
   '<div class="footer stack">'+(recipe?'':sw('recipeAnimals','Состав загонов','Обычные слаймы у личных центров',state.flags.animals))+
   split(btn('recipeReturn','Назад'),'<span id="recipeCount"></span>',btn('recipeNext',recipe?'Проверить':state.copying?'Далее':'Назвать','primary'))+'</div>');
  renderTargets()
 }
 function renderTargets(){
  const b=FarmUI.layout(),q=state.q=$('recipeSearch').value.trim(),list=$('recipeTargets');
  const before=list.scrollTop;
  list.innerHTML=log(w.plots.map((p,i)=>{
   const zone=b[p.id]?FarmUI.zoneName(b[p.id].zone):'Без зоны';
   const title=FarmUI.siteName(i);
   if(q&&!(/^\d{1,3}$/.test(q)?i+1===+q:includesText([title,p.id,Farm.names[p.type],zone].join(' '),q)))return '';
   return sw('recipeTarget',title,zone+(prefs.technical?' · '+p.id:''),state.ids.has(p.id),p.id)
  }).join(''));
  list.scrollTop=before;
  $('recipeCount').textContent=state.ids.size+' из '+w.plots.length
 }
 function scope(which){
  const b=FarmUI.layout();
  const accept=p=>which==='all'||(which==='used'&&p.type>1)||(which==='match'&&state.recipe.plots.some(t=>t.type===p.type))||b[p.id]?.zone===which;
  state.ids=new Set(w.plots.filter(accept).map(p=>p.id));
  state.sources={};$('recipeSearch').value='';renderTargets()
 }
 function next(){
  const ids=[...state.ids];
  if(!ids.length)throw Error('Выбери хотя бы один участок');
  if(state.copying){
   const item=B.capture(w,changes,FarmUI.layout(),ids,'Куда копировать',state.flags);
   origin='';begin(item);state.ids.clear();return renderTargets()
  }
  if(!state.recipe)return nameSheet('Название пресета','Ферма '+(library().length+1),name=>{
   const item=B.capture(w,changes,FarmUI.layout(),ids,name,state.flags);save([...library(),item]);list();toast('Пресет сохранён')
  });
  state.skip=false;return preview()
 }
 function mapping(){
  const options=state.recipe.plots;
  sheet('recipeMapping','Соответствие участков',
   hint('Для каждой выбранной площадки укажи источник того же типа. Свободные участки останутся свободными.')+
   '<div class="inner stack">'+[...state.ids].map(id=>{
    const dst=w.plots.find(p=>p.id===id);
    const same=options.filter(p=>p.type===dst.type);
    const chosen=state.sources[id]||id;
    return '<label>'+esc(site(id))+'<select data-pair="'+id+'"><option value="">По ID</option>'+
     same.map(p=>'<option value="'+p.id+'"'+(chosen===p.id?' selected':'')+'>'+esc(w.plots.some(x=>x.id===p.id)?site(p.id):Farm.names[p.type]+' · '+p.id)+'</option>').join('')+'</select></label>'
   }).join('')+'</div>'+big('recipePairs','Проверить соответствие','check'))
 }
 function preview(keep=false){
  return task('Проверяю пресет и файл…',()=>{
   const {recipe,ids,flags,sources,builtin}=state;
   const result=B.plan(w,changes,FarmUI.layout(),recipe,[...ids],{...flags,sources});
   const {set,blocks,rows,unchanged}=result;
   state.preview=rows.length?Batch.check(set):null;
   const controls=
    (!builtin?sw('recipeOption','Оставить установленные улучшения','Добавить недостающие без снятия',flags.merge,'merge'):'')+
    (recipe.plots.some(p=>p.slots.length||p.crop)?sw('recipeOption','Содержимое и посадки','Применить значения из пресета',flags.contents,'contents'):'')+
    (recipe.plots.some(p=>p.animals?.length)?sw('recipeOption','Виды слаймов','Без изменения количества',flags.animals,'animals'):'')+
    (flags.replace||blocks.some(t=>t.canReplace)?sw('recipeOption','Разрешить замену','Занятые слоты, посадки, улучшения и виды',flags.replace,'replace'):'')+
    (!builtin&&recipe.plots.length>1?line('recipeMapping','Связать участки','Для применения к другой зоне','layers'):'');
   const blocked=blocks.length?group('Конфликты · '+blocks.length)+
    log(blocks.map(t=>'<div class="line">'+text(site(t.id),t.reason)+'</div>').join(''))+
    (rows.length?sw('recipeSkip','Пропустить эти участки','Ни одно их поле не изменится',state.skip):''):'';
   const contents=rows.map(t=>'<details class="batchRow"'+(rows.length<4?' open':'')+'><summary>'+esc(site(t.id))+
    ' · '+Object.keys(t.fields).length+'</summary>'+t.notes.map(warn).join('')+
    log(Object.entries(t.fields).map(([k,v])=>Batch.field(k,v)).join(''))+'</details>').join('');
   const ready=state.preview&&(!blocks.length||state.skip)&&prefs.advanced;
   state.allowed=!!ready;
   sheet('recipePreview','Предпросмотр',
    '<b>'+esc(recipe.name)+'</b>'+hint('Площадок к изменению · '+rows.length+' из '+ids.size+'. Уже совпадают · '+unchanged.length+'.')+
    (controls?log(controls):'')+blocked+
    (rows.length?group('Изменения · '+Object.keys(set).length)+contents:!blocks.length?hint('Изменения не нужны. Выбранные площадки уже настроены.'):'')+
    (prefs.advanced?hint(session.remote?'Перед применением будет создана копия исходного файла. Запись в игру подтверждается отдельно.':'Файл открыт для экспорта в отдельную копию.') :expertHint())+
    '<div class="footer">'+grid(btn('recipeBack','К выбору')+btn('recipeApply','Применить','primary','',ready?'':'disabled'))+'</div>',keep)
  })
 }
 function action(a,id){
  const n=+id;
  switch(a){
   case 'recipeList':return list(id);
   case 'recipeReturn':return list();
   case 'recipeCapture':return begin();
   case 'recipeBuiltin':return begin(B.builtins.find(x=>x.key===id).data,true);
   case 'recipeUse':return begin(library()[n]);
   case 'recipeMenu':return menu(n);
   case 'recipeRename':return nameSheet('Переименовать',library()[n].name,name=>{
    const items=library();items[n]={...items[n],name};save(items);list()
   });
   case 'recipeDelete':return ask('Удалить пресет?',hint(library()[n].name),'Удалить',()=>{
    const items=library();items.splice(n,1);save(items);list()
   },true);
   case 'recipeScope':return scope(id);
   case 'recipeTarget':
    if(state.ids.has(id))state.ids.delete(id);else state.ids.add(id);
    return renderTargets();
   case 'recipeAnimals':{
    state.flags.animals=!state.flags.animals;
    $('sheet').querySelector('[data-a="recipeAnimals"] .switch').classList.toggle('on',state.flags.animals);return
   }
   case 'recipeBack':return picker();
   case 'recipeNext':return next();
   case 'recipeOption':state.flags[id]=!state.flags[id];state.skip=false;return preview(true);
   case 'recipeSkip':state.skip=!state.skip;return preview(true);
   case 'recipeMapping':return mapping();
   case 'recipePairs':{
    state.sources={};
    for(const select of $('sheet').querySelectorAll('[data-pair]'))if(select.value)state.sources[select.dataset.pair]=select.value;
    state.skip=false;return preview()
   }
   case 'recipeApply':{
    const preview=state.preview;
    if(!preview||!state.allowed)throw Error('Проверь пресет и конфликты');
    needAdvanced();
    const label=state.recipe.name;
    return ask('Применить пресет?',hint(label+' · полей '+Object.keys(preview.set).length)+
     hint('Можно отменить все эти правки одним действием. Мир будет записан только после нажатия «Сохранить».'),
     'Применить',()=>task('Проверяю исходный мир…',()=>{Batch.stage(preview,'Пресет · '+label);reset()}))
   }
  }
 }
 return {reset,action,renderTargets,library,save,list,copy}
})();
