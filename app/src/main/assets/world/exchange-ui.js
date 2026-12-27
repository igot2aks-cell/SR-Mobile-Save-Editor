'use strict';
const ExchangeUI=(()=>{
 let state=null,request=null,undo=null;
 function reset(){state=null;request=null;undo=null}
 const library=kind=>kind==='farm'?RecipeUI.library():get('presets',[]);
 const refresh=kind=>kind==='farm'?RecipeUI.list():presetsSheet();
 const caption=kind=>kind==='farm'?'Пресеты фермы':'Наборы вакпака';
 function buttons(kind,n){
  const writable=undo?.kind===kind&&R.same(library(kind),undo.next);
  return grid(btn('exchangeImport',ico('folder')+'Импорт','tone',kind)+
   btn('exchangeExport',ico('save')+'Экспорт','tone',kind,n?'':'disabled'))+
   (writable?btn('exchangeUndo',ico('undo')+'Отменить импорт','',kind):'')
 }
 function describeItem(kind,p){
  if(kind==='vac')return Object.values(p.set).filter(e=>e[0]).map(([t,n])=>itemName(t)+' × '+n).join(', ')||'Пустой набор';
  const counts={};
  for(const plot of p.plots)counts[plot.type]=(counts[plot.type]||0)+1;
  return Object.entries(counts).map(([k,n])=>Farm.names[k]+' × '+n).join(', ')
 }
 function start(kind,mode,items,only=null){
  if(mode==='import')Exchange.validate(kind,items);
  const indices=items.map((_,i)=>i).filter(i=>only==null||only===i);
  state={kind,mode,items,selected:new Set(indices),before:library(kind),owner:w};
  menu()
 }
 function menu(keep=false){
  const {kind,mode,items,selected,before}=state,t=Exchange.target(kind),receive=mode==='import';
  const result=receive?Exchange.plan(kind,before,items,[...selected]):null;
  const labels={add:'Будет добавлен',same:'Уже есть',full:'Нет места',skip:'Пропустить'};
  const list=items.map((p,i)=>{
   const row=result?.rows[i],intro=!row?'':(row.action==='copy'?'Новое имя · '+row.name:labels[row.action])+' · ';
   return sw('exchangePick',p[t.title],intro+describeItem(kind,p),selected.has(i),i)
  }).join('');
  const allowed=receive?result.added>0&&!result.full:selected.size>0;
  sheet('exchange',caption(kind),
   hint(receive?'Проверены версия файла, контрольная сумма и состав. Совпадающие имена получат номер. Мир останется без изменений.':
     'Выбери наборы для файла JSON. В него попадут названия и конфигурации без личных меток, координат и сохранений.')+
   split(btn('exchangeAll','Все','mini tone'),hint('Выбрано · '+selected.size+' из '+items.length),btn('exchangeNone','Снять','mini'))+
   log(list)+(receive?hint('Добавится · '+result.added+'. В библиотеке будет '+result.next.length+' из '+t.limit+'.'):'')+
   (result?.full?warn('Не хватает места. Сними выбор с лишних наборов.'):'')+
   '<div class="footer">'+grid(btn('exchangeBack','Назад')+btn('exchangeFinish',receive?'Добавить':'В файл','primary','',allowed?'':'disabled'))+'</div>',keep)
 }
 function receive(text){
  if(!request||request.owner!==w||!w)throw Error('Повтори импорт из открытой библиотеки');
  const {kind}=request;request=null;
  return task('Проверяю наборы…',async()=>start(kind,'import',await Exchange.decode(kind,text)))
 }
 function write(kind,expected,items){
  if(!R.same(library(kind),expected))throw Error('Библиотека изменилась. Открой её заново.');
  if(kind==='farm')RecipeUI.save(items);
  else {put('presets',items);presets=items}
 }
 function finish(){
  const {kind,mode,items,selected,owner,before}=state;
  if(!w||w!==owner||!selected.size)throw Error('Повтори выбор наборов');
  if(mode==='export')return task('Подготавливаю файл…',async()=>{
   const json=await Exchange.encode(kind,items.filter((_,i)=>selected.has(i)));
   call('exportPresets',json)
  });
  const result=Exchange.plan(kind,before,items,[...selected]);
  if(!result.added||result.full)throw Error('Проверь выбор и свободное место');
  write(kind,before,result.next);
  undo={kind,before,next:result.next};state=null;refresh(kind);
  toast('Добавлено · '+result.added+'. Мир не изменён.')
 }
 function action(a,id){
  switch(a){
   case 'exchangeImport':request={kind:id,owner:w};return N.ui('presets');
   case 'exchangeExport':return start(id,'export',library(id));
   case 'exchangeOne':return start('farm','export',library('farm'),+id);
   case 'exchangePick':if(state.selected.has(+id))state.selected.delete(+id);else state.selected.add(+id);return menu(true);
   case 'exchangeAll':state.selected=new Set(state.items.map((_,i)=>i));return menu(true);
   case 'exchangeNone':state.selected.clear();return menu(true);
   case 'exchangeBack':return refresh(state.kind);
   case 'exchangeFinish':return finish();
   case 'exchangeUndo':{
    const previous=undo;if(previous?.kind!==id)throw Error('Импорт уже завершён');
    return ask('Отменить импорт?',hint('Будут убраны только добавленные наборы. Игровые данные не изменятся.'),'Отменить импорт',()=>{
     write(id,previous.next,previous.before);undo=null;refresh(id)
    })
   }
  }
 }
 return {buttons,receive,action,reset,cancel:()=>{request=null}}
})();
