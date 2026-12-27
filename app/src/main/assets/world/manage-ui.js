'use strict';
const Manage=(()=>{
 const M=Management;
 let bulk,report,request;
 function reset(){bulk=null;report=null;request=null}
 function links(){
  return card(log(line('manageStats','Статистика','Ферма, объекты и запасы','layers')+
   line('manageGroup','Групповая правка','Поиск и смена вида слаймов','checklist')+
   line('manageCopy','Копировать площадки','Один участок или целая зона','copy')+
   line('manageCompare','Сравнить сохранения','Открыть второй файл для чтения','folder')))
 }
 const sections={all:'Все',totals:'Итоги',plots:'Ферма',lab:'Наука и рынок',player:'Игрок',world:'Мир',objects:'Объекты'};
 function label(r){
  const {kind:k,id,i}=r;
  switch(k){
   case 'building':return 'Участки · '+(Farm.names[id]||id);
   case 'stock':return 'Запас · '+itemName(id);
   case 'actor':return 'В мире · '+itemName(id);
   case 'region':return 'Объекты · '+(Atlas.frame(id)?.name||'Регион '+id);
   case 'field':return props[id];
   case 'slot':return slotTitle(id);
   case 'skills':return skillNames[id]||'Улучшение '+id;
   case 'price':return 'Рынок · '+itemName(id);
   case 'refinery':return 'НПЗ · '+itemName(id);
   case 'plans':case 'gadgets':return props[k]+' · '+gadgetTitle(id);
   case 'unit':return 'Объект №'+id;
   case 'doors':case 'pods':case 'gordos':return recordType[k]+' №'+(i+1);
   default:return 'Участок №'+(i+1)+' · '+({plot:'Постройка',up:'Улучшения',crop:'Посадка'}[k]||Farm.slotNames[r.slot.typ]+' '+(r.slot.index+1))
  }
 }
 function show(r){
  if(!r)return '—';
  const {kind:k,v,id}=r;
  switch(k){
   case 'field':return display(id,v);
   case 'price':return String(v);
   case 'storage':case 'slot':return display('slot0',v);
   case 'crop':return FarmUI.cropName(v);
   case 'plot':return Farm.names[v]||'Тип '+v;
   case 'up':return v.map(n=>Farm.upgrade(r.type,n)).join(', ')||'Нет';
   case 'unit':return itemName(v[0])+' · '+(Atlas.frame(v[1])?.name||'Регион '+v[1])+' · '+xyz(v.slice(2));
   case 'doors':case 'pods':case 'gordos':return recordInfo(k,v);
   default:return v===true?'Есть':fmt(v)
  }
 }
 function stats(){
  const data=[...M.rows(w,changes).values()].filter(t=>t.section==='totals'||t.kind==='refinery'||t.kind==='gadgets');
  const groups={building:'Участки',region:'Регионы',actor:'Объекты',stock:'Содержимое построек',refinery:'НПЗ',gadgets:'Гаджеты'};
  const list=[];
  for(const [key,title] of Object.entries(groups)){
   const items=data.filter(x=>x.kind===key).sort((a,b)=>b.v-a.v);
   if(items.length)list.push('<details class="batchRow"'+(key==='building'?' open':'')+'><summary>'+title+' · '+fmt(items.reduce((s,x)=>s+x.v,0))+'</summary>'+
    log(items.map(t=>'<div class="line">'+text(label(t).split(' · ').slice(1).join(' · '),tech(t.id))+'<b>'+fmt(t.v)+'</b></div>').join(''))+'</details>')
  }
  sheet('stats','Статистика ранчо',hint('Построек · '+w.plots.filter(p=>p.type>1).length+' из '+w.plots.length+'. Объектов · '+w.actors.length+'. Учтены правки черновика.')+
   (w.warnings.length?warn('Доступны только прочитанные разделы.'):'')+list.join('')+btn('manageGroup','Выбрать объекты','tone'))
 }
 function receive(raw){
  if(!request)return FarmUI.identify(raw);
  const owner=request;request=null;
  if(owner!==w)return;
  return task('Сравниваю два файла…',()=>{
   const other=R.read(R.un64(raw)),result=M.compare(w,other);
   report={...result,section:'all',page:0,title:w.name+' → '+other.name};
   sheet('comparison','Сравнение файлов',hint(report.title)+hint('Слева открытый файл, справа выбранный. Черновик исключён. Только чтение.')+
    hint(result.same?'Объекты сопоставлены по ID одного мира.':'Разные миры. Объекты сопоставлены по количеству и виду.')+
    search('diffQuery','Название, значение или ID')+'<div id="diffRows" class="stack"></div>');
   differences()
  })
 }
 function pager(action,n,page,size){
  return split(btn(action,'←','mini',-1,page?'':'disabled'),hint(n+' шт. · '+(page+1)+' / '+Math.max(1,Math.ceil(n/size))),btn(action,'→','mini',1,(page+1)*size<n?'':'disabled'))
 }
 function differences(step=0){
  const q=WorldIndex.words($('diffQuery').value),r=report;
  const list=r.diff.filter(x=>(r.section==='all'||x.row.section===r.section)&&(!q||WorldIndex.words([label(x.row),x.row.id,show(x.a),show(x.b)].join(' ')).includes(q)));
  r.page=step?Math.max(0,Math.min(Math.ceil(list.length/25)-1,r.page+step)):0;
  $('diffRows').innerHTML=chips('manageSection',Object.entries(sections).filter(([id])=>id==='all'||r.diff.some(x=>x.row.section===id)),r.section)+pager('manageDiffPage',list.length,r.page,25)+
   (r.diff.length?log(list.slice(r.page*25,r.page*25+25).map(x=>{
    const a=show(x.a),b=show(x.b);
    return '<div class="line">'+text(label(x.row)+(prefs.technical?' · '+x.row.id:''),a===b?JSON.stringify(x.a?.v)+' → '+JSON.stringify(x.b?.v):a+' → '+b)+'</div>'
   }).join('')):hint('В разобранных полях различий нет. Неизвестные блоки не сравниваются.'))
 }
 function group(){
  bulk={ids:new Set(),page:0,area:'all',range:'all',q:'',skip:false};
  picker()
 }
 function picker(){
  sheet('group','Выбор слаймов',hint('Только обычные наземные слаймы. Дистанция считается от игрока в том же регионе. Выбор сохраняется при фильтрации.')+
   search('bulkQuery','Вид, место или #номер')+'<div class="stack" id="bulkList"></div>'+
   '<div class="footer">'+split(btn('manageClear','Снять'),btn('manageTarget','Выбрать вид','primary'))+'</div>');
  $('bulkQuery').value=bulk.q;list()
 }
 function list(){
  const t=bulk;t.q=$('bulkQuery').value;
  const rows=Lens.index().search(t.q,{kind:'slime',types:R.slimes.filter(M.eligible),region:t.area==='all'?null:+t.area,
   changed:t.range==='edited',radius:/^\d+$/.test(t.range)?+t.range:null});
  const areas=[...new Set(Lens.index().actors.filter(a=>M.eligible(a.type)).map(a=>a.region))].filter(Number.isInteger);
  const selected=t.ids;t.rows=rows;
  t.page=Math.max(0,Math.min(t.page,Math.ceil(rows.length/20)-1));
  $('bulkList').innerHTML=chips('manageArea',[['all','Весь мир'],...areas.map(n=>[''+n,Atlas.frame(n)?.name||'Регион '+n])],t.area)+
   chips('manageRange',[['all','Все'],['10','До 10 м'],['50','До 50 м'],['150','До 150 м'],['edited','С правками']],t.range)+
   split(hint('Выбрано · '+selected.size),btn('manageAll','Все найденные','mini tone'))+pager('managePage',rows.length,t.page,20)+
   log(rows.slice(t.page*20,t.page*20+20).map(a=>sw('managePick',a.label,'№'+a.id+' · '+(Number.isFinite(a.distance)?fmt(a.distance)+' м':regionTitle(a.region)),selected.has(a.id),a.id)).join(''));
  $('sheet').querySelector('[data-a="manageTarget"]').disabled=!selected.size
 }
 function preview(){
  const t=bulk,r=M.group(w,changes,[...t.ids],t.target);
  const keys=Object.keys(r.set);
  t.preview=null;
  if(keys.length&&(!r.conflicts.length||t.skip))t.preview=Batch.check(r.set);
  const rows=keys.slice(t.at*25,t.at*25+25);
  sheet('groupPreview','Проверка правок',hint('Новый вид · '+itemName(t.target)+'. Изменится · '+keys.length+'. Уже совпадают · '+r.same.length+'.')+
   warn('Меняется только вид. Позиции, количество, ID и состояние сохраняются. Проверь совместимость с местностью на копии.')+
   (r.conflicts.length?groupTitle(r.conflicts)+sw('manageSkip','Исключить конфликты','Оставить эти объекты без правок',t.skip):'')+
   (keys.length>25?pager('managePreviewPage',keys.length,t.at,25):'')+log(rows.map(k=>Batch.field(k,r.set[k])).join(''))+
   (prefs.advanced?hint(session.remote?'Перед применением редактор создаст копию файла. Запись подтверждается отдельно.':'Оригинал останется без изменений.') :expertHint())+
   '<div class="footer">'+grid(btn('manageBack','К выбору')+btn('manageApply','Применить','primary','',prefs.advanced&&t.preview?'':'disabled'))+'</div>')
 }
 const groupTitle=items=>'<details class="batchRow"><summary>Конфликты · '+items.length+'</summary>'+items.map(([id,msg])=>hint('№'+id+' · '+msg)).join('')+'</details>';
 function action(a,id){
  const t=bulk;
  switch(a){
   case 'manageStats':return stats();
   case 'manageCompare':return ask('Открыть второй файл?',hint('Сравнение доступно только для чтения. Текущий мир и черновик останутся открыты.'),'Выбрать',()=>{request=w;N.ui('compare')});
   case 'manageSection':report.section=id;return differences();
   case 'manageDiffPage':$('sheet').scrollTop=0;return differences(+id);
   case 'manageCopy':return RecipeUI.copy(id);
   case 'manageGroup':return group();
   case 'manageArea':t.area=id;t.page=0;return list();
   case 'manageRange':t.range=id;t.page=0;return list();
   case 'managePage':t.page+=+id;$('sheet').scrollTop=0;return list();
   case 'manageAll':for(const row of t.rows)t.ids.add(row.id);return list();
   case 'manageClear':t.ids.clear();return list();
   case 'managePick':if(t.ids.has(+id))t.ids.delete(+id);else t.ids.add(+id);return list();
   case 'manageTarget':return sheet('species','Новый вид',hint('Выбрано · '+t.ids.size)+grid(R.slimes.filter(M.eligible).map(n=>btn('manageSpecies',pic(n)+esc(itemName(n)),'item',n)).join(''),3));
   case 'manageBack':return picker();
   case 'manageSpecies':t.target=+id;t.skip=false;t.at=0;return task('Проверяю мир…',preview);
   case 'managePreviewPage':t.at+=+id;return preview();
   case 'manageSkip':t.skip=!t.skip;return preview();
   case 'manageApply':{
    const p=t.preview;if(!p)throw Error('Повтори проверку');
    return ask('Подготовить изменения?',hint('Слаймов · '+Object.keys(p.set).length+'. Можно отменить одним действием.'),'Подготовить',()=>task('Проверяю файл…',()=>{Batch.stage(p,'Группа · '+itemName(t.target));bulk=null}))
   }
  }
 }
 return {reset,links,action,receive,cancel:()=>request=null,input:id=>{if(id==='diffQuery')return differences();bulk.page=0;list()}}
})();
