'use strict';
const FarmUI=(()=>{
 const F=Farm,colors={1:'#9aa3ae',2:'#e889ae',3:'#e6ab54',4:'#65bd91',5:'#aea0ed',6:'#6abedb',7:'#ed8e66'};
 const drawings={
  1:'<path d="M24 39 61 24 99 39 61 55Z" stroke-dasharray="4 5"/><path d="M60 25v15m-8-7h16"/>',
  2:'<path fill="currentColor" opacity=".19" d="M21 25 61 9 102 25V42L61 59 21 42Z"/><path d="M21 25 61 9 102 25 61 42Zm0 17 40 17 41-17M21 19v27m40-10v26m41-43v27M61 6v11"/><path d="M22 33 61 50 101 33" opacity=".6"/><path stroke-width="4" d="M18 18h6m34 17h6m35-17h6m-47-12h6"/>',
  3:'<path fill="currentColor" opacity=".24" d="M30 29 60 17 91 29V46L60 57 30 47Z"/><path d="M30 29v18l30 11 31-12V28M60 58V34m-18 17V37l9 3v15M74 44v-8l9-4v8Z"/><path fill="currentColor" stroke="none" d="m22 27 20-19 31 8 25 10-35 14Z"/><path d="m41 8 36 7 21 11M24 29l24-11 13 19"/>',
  4:'<path fill="currentColor" opacity=".2" d="M19 39 61 23 103 39 61 57Z"/><path d="M19 39 61 23 103 39 61 57Zm15 6 18-7m0 12 22-9m-15-3V21"/> <path fill="currentColor" d="M59 27Q43 27 42 13q13-2 17 14Zm2-6Q62 5 79 6q-1 14-18 15Z"/><path d="M82 34v-6m0 2 6-5M37 34l-4-5"/>',
  5:'<path fill="currentColor" opacity=".24" d="M39 18a22 9 0 0 1 44 0v30a22 9 0 0 1-44 0Z"/><ellipse cx="61" cy="18" rx="22" ry="9"/><path d="M39 18v30a22 9 0 0 0 44 0V18M39 33a22 9 0 0 0 44 0M51 27v25M73 27v25M91 22v29m-8-22h8m-8 9h8m-8 9h8"/>',
  6:'<path fill="currentColor" opacity=".23" d="M19 38Q21 23 44 26T81 22Q99 19 103 37T64 56Q18 57 19 38Z"/><path d="M31 38q6 5 13 0t13 0 13 0m-21 8q6 5 13 0t13 0M80 34V15m0 17L70 20m11 10 8-11"/>',
  7:'<path d="M37 32 61 23 85 32V48L61 57 37 48Zm0 0 24 9 24-9M61 41v16"/><path fill="currentColor" d="M53 30Q44 23 55 15l4 4 5-13q16 23 1 24Z"/>'
 };
 const art=(type)=>'<svg class="farmArt" style="color:'+colors[type]+'" viewBox="0 0 122 68" stroke="currentColor" fill="none" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+
  '<path fill="currentColor" opacity=".09" stroke="none" d="M6 42 61 22 116 42 61 65Z"/>'+(drawings[type]||drawings[1])+'</svg>';
 let filter,animal,identifying=null;
 const evidence=new WeakMap();
 function reset(){filter={zone:'all',type:'all',q:''};animal=null;identifying=null}
 reset();
 const layout=()=>{const v=get(keyOf('farmLayout'),{});return F.validLayout(v)?v:{}};
 const hints=()=>{if(!evidence.has(w))evidence.set(w,F.hints(w));return evidence.get(w)};
 const cropName=n=>n?(F.cropItem(n)?itemName(F.cropItem(n))+(n>11?' · улучш.':''):'Культура №'+n):'Без посадки';
 const siteName=i=>plotTitle(w.plots[i])+' №'+(i+1);
 const fields=p=>F.keys(p).filter(k=>Object.hasOwn(changes,k));
 const zoneName=(z)=>F.zones[z]||({all:'Все зоны',none:'Без привязки',hints:'Ориентиры'})[z]||'Без зоны';
 function title(p){return F.names[p.type]||'Тип '+p.type}
 function hero(){
  const n=w.plots.filter(p=>p.type>1).length;
  return btn('section','<span class="grow"><b>Моя ферма</b><small>'+n+' построек · '+(w.plots.length-n)+' свободно</small></span>'+art(4)+ico('right'),'farmHero','plots')
 }
 function view(){
  if(!w.plots.length)return stack(titleRow('Моя ферма')+warn('Участки не прочитаны. Подробности в разделе «Ещё».'));
  const bound=layout(),count=w.plots.filter(p=>bound[p.id]).length;
  return stack(split(titleRow('Моя ферма','Привязано к зонам · '+count+' из '+w.plots.length),row(btn('recipeList','Пресеты','mini tone'),ib('farmTools','dots','Инструменты фермы')))+
   '<div class="row farmSelectors">'+btn('farmZoneMenu',ico('layers')+esc(zoneName(filter.zone)),'tone')+
   btn('farmTypeMenu',esc(typeLabel(filter.type)),'grow')+'</div>'+
   '<input type="search" autocomplete="off" id="farmSearch" aria-label="Поиск участков" placeholder="Номер, название, урожай…" value="'+esc(filter.q)+'">'+
   '<div id="farmList" class="stack"></div>')
 }
 function typeLabel(t){
  return ({all:'Все типы',used:'Постройки',changed:'С правками',1:'Свободные'})[t]||F.names[t]||'Тип '+t
 }
 function isType(p,t){return t==='all'||(t==='used'?p.type>1:t==='changed'?F.dirty(changes,p):p.type===+t)}
 function isZone(p,z,b,h){return z==='all'||(z==='hints'?!!h[p.id]&&!b[p.id]:z==='none'?!b[p.id]:b[p.id]?.zone===z)}
 function tools(){
  sheet('farmTools','Инструменты фермы',
   log(line('lensFarm','Ферма на карте','Привязанные центры и ориентиры','map')+
   line('farmFind','Найти изменённый участок','Сравнить с другой копией этого мира','folder')+
   line('farmZoneMenu','Зоны и ориентиры','Показать привязанные и свободные участки','layers')+
   line('review','Предпросмотр правок','Изменено полей · '+dirty(),'checklist')+
   line('farmHelp','Как привязать площадку','Положение, зона и объекты рядом','pin')))
 }
 function help(){
  sheet('farmHelp','Привязка участка',
   hint('1. В игре встань в центр площадки и сохрани мир. Запомни, что на ней построено.')+
   hint('2. Найди площадку в списке. Если несколько одинаковых, сравни две копии мира, между которыми поменялась одна постройка или улучшение.')+
   hint('3. Открой карточку, нажми «Привязать», выбери зону и сохранённую позицию игрока. Для обзора можно выбрать только зону.')+
   hint('Координат участка в SRLP нет. Ориентиры получены по урожаю или справочным мирам. Только собственный центр используется для поиска животных и их переноса.')+
   btn('farmFind','Сравнить участки','tone full'))
 }
 function choose(byZone){
  const b=layout(),h=hints(),kind=byZone?'zone':'type',names=byZone?zoneName:typeLabel;
  const list=byZone?['all','none','hints',...Object.keys(F.zones)]:
   ['all','used','changed',...new Set(w.plots.map(p=>String(p.type)).sort())];
  const options=list.map(id=>{
   const n=w.plots.filter(p=>byZone?isZone(p,id,b,h):isType(p,id)).length;
   return line(byZone?'farmZone':'farmType',names(id),'','',id,'<b>'+n+'</b>'+(filter[kind]===id?ico('check'):''))
  }).join('');
  sheet('farmFilter',byZone?'Зоны фермы':'Постройки',log(options)+(byZone?line('farmHelp','Как привязать площадку','','pin'):''))
 }
 function tile(p,i,b,h){
  const upgradeCount=val(p.key).length,goods=F.stock(w,changes,p),itemCount=goods.reduce((s,pair)=>s+pair[1],0);
  const titleText=plotTitle(p),alias=titleText!==title(p);
  const info=p.type===1?'Свободно':p.type===4?cropName(F.crop(w,changes,p)):
   (p.slots.length?fmt(itemCount)+' шт. · ':'')+(R.plotUp[p.type]?upgradeCount+' улучш.':title(p));
  const badge=F.dirty(changes,p)?'<span class="dot"></span>':'';
  const label=b?.xyz?'Центр привязан':h&&!b&&h.method==='crop'?'По урожаю':'';
  return btn('plot','<span class="farmNo">№'+(i+1)+badge+'</span>'+art(p.type)+
   '<b>'+esc(p.type===1&&!alias?'Участок':titleText)+'</b><small>'+esc((alias&&p.type!==1?title(p)+' · ':'')+info)+'</small>'+
   (label?'<small class="farmZone">'+esc(label)+'</small>':'')+(prefs.technical?'<small>'+esc(p.id)+'</small>':''),
   'farmTile'+(p.type===1?' vacant':'')+(badge?' changed':''),i,'aria-label="'+esc(siteName(i)+' · '+info+' '+label)+'"')
 }
 function draw(){
  if(!$('farmSearch'))return;
  filter.q=$('farmSearch').value;const b=layout(),h=hints(),all=[];
  w.plots.forEach((p,i)=>{
   const m=b[p.id],hintPoint=h[p.id];
   if(!isType(p,filter.type)||!isZone(p,filter.zone,b,h))return;
   const q=filter.q.trim().replace(/^№\s*/,'');
   const words=[i+1,plotTitle(p),title(p),p.id,m&&zoneName(m.zone),hintPoint?.zone&&zoneName(hintPoint.zone),
    ...val(p.key).map(n=>F.upgrade(p.type,n)),...F.stock(w,changes,p).map(([id])=>itemName(id)),p.type===4?cropName(F.crop(w,changes,p)):''];
   if(q&&!(/^\d{1,3}$/.test(q)?i+1===+q:includesText(words.join(' '),q)))return;
   all.push({p,i,m,hintPoint})
  });
  const selected=filter.q||filter.zone!=='all'||filter.type!=='all';
  const result=selected?split(hint('Найдено · '+all.length),btn('farmClear','Сбросить','mini')):'';
  const chunks=[];
  for(const z of [...Object.keys(F.zones),'hints','none']){
   const items=all.filter(x=>x.m?x.m.zone===z:(x.hintPoint?'hints':'none')===z);
   if(!items.length)continue;
   items.sort((a,b)=>Number(a.p.type===1)-Number(b.p.type===1)||a.i-b.i);
   const name=z==='none'?'Без зоны':zoneName(z);
   const cards=list=>'<div class="farmGrid">'+list.map(({p,i,m,hintPoint})=>tile(p,i,m,hintPoint)).join('')+'</div>';
   if(z==='hints'){
    chunks.push(group('Ориентиры · '+items.length,btn('farmHelp','Как уточнить','mini'))+hint('≈ По урожаю или справочному миру. Уточни зону в карточке.'));
    for(let k of [...Object.keys(F.zones),null]){
     const list=items.filter(x=>x.hintPoint.zone===k);
     if(list.length)chunks.push('<span class="heading">≈ '+esc(k?zoneName(k):'Зона неизвестна')+'</span>'+cards(list))
    }
   }else chunks.push(group(name+' · '+items.length)+cards(items))
  }
  $('farmList').innerHTML=result+(chunks.join('')||card(hint('Нет подходящих участков. Измени фильтры или привяжи готовую площадку к зоне.')+btn('farmHelp','Как привязать','tone')))
 }
 function plot(i,keep=false){
  const p=w.plots[i],values=val(p.key),opts=R.plotUp[p.type]||[],extras=values.filter(n=>!opts.includes(n));
  const b=layout()[p.id],h=hints()[p.id],here=b?.xyz?F.nearby(w,changes,b):[],changed=fields(p);
  const zone=b?zoneName(b.zone):'Без зоны';
  const section=split('<div class="grow"><b>'+esc(title(p))+'</b>'+hint((prefs.technical?p.id+' · тип '+p.type+' · ':'')+zone)+'</div>',art(p.type));
  const evidenceText=h?.method==='crop'?'По урожаю в этом мире · '+itemName(h.item)+' × '+h.count:'По справочному миру';
  const slots=p.slots.map(sl=>{
   const text=F.slotNames[sl.typ]+(sl.typ==='food'?'':' '+(sl.index+1));
   const control=F.editable(w,sl)?slotButton(sl.key):'<div class="item">'+esc(display(sl.key,val(sl.key)))+hint('Только чтение')+'</div>';
   return stack(control+hint(text))
  }).join('');
  sheet('plot',siteName(i),section+
   (!b&&h?hint('≈ '+(h.zone?zoneName(h.zone)+' · ':'')+evidenceText):'')+
   (b?.xyz?hint('Центр · '+xyz(b.xyz)+' · радиус '+b.radius+' м'):'')+
   (b?.xyz||!b&&h?btn('lensSite',ico('map')+(b?'Показать на карте':'Показать ориентир'),'tone full',i):'')+
   grid(btn('farmBind',ico('pin')+(b?'Привязка':'Привязать'),'tone',i)+btn('namePlot','Назвать','',i))+
   btn('recipeList',ico('layers')+'Пресеты участка','tone full',i)+
   (p.type>1?btn('manageCopy',ico('copy')+'Копировать настройки','full',i):'')+
   (p.type===1?hint('Площадка свободна. Для строительства нужны связанные записи игры. Можно задать имя и зону.'):'')+
   (p.type===4?card(split(text(cropName(F.crop(w,changes,p)),'Культура'),p.cropKey?btn('farmCrop','Сменить','mini',i):'')+
    hint('Уже созревший урожай остаётся на месте.')):'')+
   (p.type===5?warn('Силос проверен на записи для ПК. Сначала экспортируй копию для проверки на телефоне.'):'')+
   (slots?group('Содержимое')+grid(slots,p.slots.length===3&&innerWidth>355?3:2):'')+
   (p.type===2&&((!values.includes(9)&&p.slots.some(s=>s.typ==='food'&&val(s.key)[0]))||(!values.includes(12)&&p.slots.some(s=>s.typ==='plort'&&val(s.key)[0])))?warn('В хранилище есть предметы, но не установлено соответствующее улучшение.'):'')+
   (opts.length?group('Улучшения')+expertHint()+log(opts.map(n=>sw('plotUp',F.upgrade(p.type,n),tech(n),values.includes(n),i+','+n)).join('')):'')+
   (extras.length?hint('Сохраняются без правки · '+extras.map(n=>F.upgrade(p.type,n)+' ('+n+')').join(', ')):'')+
   (b?.xyz?line('farmAnimals','Объекты у центра','Рядом · '+here.length+' · радиус '+b.radius+' м','locate',i):
    [2,3].includes(p.type)?line('farmBind','Животные и объекты','Привяжи центр участка, чтобы показать объекты рядом','locate',i):'')+
   (changed.length?group('Правки участка',btn('farmRevert','Сбросить','mini',i))+log(changed.map(k=>'<div class="line">'+text(keyTitle(k),describe(k))+'</div>').join(''))+btn('review','Все изменения','tone'):'')
  ,keep)
 }
 function cropPicker(i){
  needAdvanced();
  const p=w.plots[i],cur=F.crop(w,changes,p);
  if(!p.cropKey)throw Error('Для этой посадки доступен только просмотр');
  sheet('crop','Культура · №'+(i+1),hint('Меняется только вид следующего урожая. Состояние таймеров и существующие плоды сохранятся.')+
   grid(R.observedCrops.map(id=>btn('farmSeed',pic(F.cropItem(id))+esc(cropName(id)),'item'+(cur===id?' chosen':''),i+','+id)).join(''),3)+
   warn('Наблюдавшиеся культуры обычного огорода. Сначала проверь изменение на копии.'))
 }
 const opt=(key,name,selected=false)=>'<option value="'+esc(key)+'"'+(selected?' selected':'')+'>'+esc(name)+'</option>';
 function bindSheet(i){
  const p=w.plots[i],m=layout()[p.id],h=hints()[p.id];
  const saved=w.fields.region?.value===0&&w.fields.position?.value;
  const marks=markList.map((o,j)=>o.region===0&&Portable.vector(o.xyz,3,-10000,10000)&&['player','manual'].includes(o.source)?opt('m'+j,'Метка · '+o.name):'').join('');
  sheet('farmBind','Привязка · №'+(i+1),hint('Уточни положение по своему миру. Эта настройка хранится в редакторе и переносится с остальными настройками.')+
   '<label>Зона<select id="farmZone">'+opt('','Выбери зону',!m)+Object.entries(F.zones).map(([z,name])=>opt(z,name,z===m?.zone)).join('')+'</select></label>'+
   '<label>Центр участка<select id="farmCenter">'+(m?.xyz?opt('keep','Оставить центр',true):'')+opt('none','Только зона')+
   (saved?opt('saved','Игрок в исходном мире'):'')+marks+'</select></label>'+
   (saved?hint('Сохранённая позиция · '+xyz(saved)):hint('Игрок за пределами основного региона. Можно выбрать свою метку.'))+
   (h?.xyz?hint('Ориентир для сверки · '+xyz(h.xyz)):'')+
   num('farmRadius',m?.radius||6,'Радиус поиска рядом с центром · 2–9 м')+
   hint('Выбирай реальную точку внутри постройки. Для поиска учитывается разница по высоте до 5 м.')+
   big('farmSet','Проверить привязку','check',i)+(m?btn('farmUnbind','Снять привязку','danger',i):''))
 }
 function storeBinding(i,next){
  put(keyOf('farmLayout'),next);
  if(filter.zone!=='all')filter.zone='all';
  render(true);plot(i)
 }
 function setBinding(i){
  const b=layout(),p=w.plots[i],source=$('farmCenter').value,zone=$('farmZone').value;
  if(!Object.hasOwn(F.zones,zone))throw Error('Выбери зону');
  const m={zone};
  if(source!=='none'){
   const point=source==='keep'?b[p.id]:source==='saved'?{xyz:w.fields.position.value,region:w.fields.region?.value}:markList[+source.slice(1)];
   Object.assign(m,{xyz:point.xyz,region:point.region,radius:getNum('farmRadius')})
  }
  const next=F.bind(b,p.id,m);
  ask('Сохранить привязку?',card('<b>'+esc(siteName(i))+'</b>'+hint(zoneName(zone))+(m.xyz?
   hint('XYZ · '+xyz(m.xyz))+hint('В радиусе '+m.radius+' м · '+F.nearby(w,changes,m).length+' объектов'):hint('Только зона, без центра')))+
   hint('Файл игры не меняется.'),'Сохранить',()=>storeBinding(i,next))
 }
 function animals(i,adding=false){
  const p=w.plots[i],center=layout()[p.id];if(!center?.xyz)throw Error('Сначала привяжи центр участка');
  const inside=F.nearby(w,changes,center);
  if(adding)needAdvanced();
  const objects=adding?w.actors.filter(o=>F.accepts(p,kind(o))&&o.region===center.region&&!inside.includes(o)):inside;
  const dist=o=>Math.hypot(...pos(o).map((v,i)=>v-center.xyz[i]));
  animal={i,adding,dist,objects:objects.sort((a,b)=>dist(a)-dist(b)),index:0};
  sheet('farmAnimals',adding?'Выбери животное':'У участка №'+(i+1),
   hint(adding?'Выбери существующий объект того же региона. Его координаты изменятся только после подтверждения.':
   'Объекты попали в радиус '+center.radius+' м по координатам. Принадлежность постройке не проверена.')+
   (!adding&&[2,3].includes(p.type)?btn('farmBring',ico('pin')+(p.type===2?'Перенести слайма':'Перенести птицу'),'tone',i):'')+
   search('farmAnimalSearch','Название или номер объекта')+'<div id="farmAnimals"></div>'+btn('plot','К участку','',i));
  animalList()
 }
 function animalList(resetPage=true){
  if(resetPage)animal.index=0;
  const q=$('farmAnimalSearch').value,rows=animal.objects.filter(o=>includesText(o.id+' '+itemName(kind(o)),q));
  const size=24,offset=animal.index*size;
  $('farmAnimals').innerHTML=split(hint('Найдено · '+rows.length),row(
   btn('farmAnimalPage','←','mini',-1,offset?'':'disabled'),btn('farmAnimalPage','→','mini',1,offset+size<rows.length?'':'disabled')))+
   log(rows.slice(offset,offset+size).map(o=>btn(animal.adding?'farmMove':'actor',pic(kind(o))+text(itemName(kind(o)),'№'+o.id+' · '+fmt(animal.dist(o))+' м')+ico('right'),'line',o.id)).join(''))
 }
 function move(id){
  needAdvanced();
  const i=animal.i,p=w.plots[i],o=actor(id),set=F.move(w,changes,layout(),p,o);
  ask('Перенести к центру?',card('<b>'+esc(itemName(kind(o)))+' №'+o.id+'</b>'+hint(siteName(i))+hint(xyz(pos(o))+' → '+xyz(set['obj'+o.id])))+
   warn('Будет перемещён один существующий объект. Границы стен и высоту пола нужно проверить в игре.'),'Перенести',()=>{
    needAdvanced();editChanges('Перенос · '+siteName(i),F.move(w,changes,layout(),p,o));animals(i)
   })
 }
 function identify(raw){
  if(!w||identifying!==w)return;
  identifying=null;
  return task('Сравниваю участки…',()=>{
   const before=R.read(R.un64(raw));
   const all=F.changesBetween(before,w);
   const names={type:'постройка',crop:'посадка',up:'улучшения',slots:'содержимое'};
   const important=all.filter(x=>x.diff.some(k=>k!=='slots'));
   const show=important.length?important:all;
   sheet('farmFound','Отличия площадок',
    hint('Сравнение с открытым файлом до правок. Изменено участков · '+all.length+'.')+
    (show.length===1?hint('Если ты менял одну площадку, проверь эту запись.'):hint('Выбери участок для просмотра. Позиции не назначаются автоматически.'))+
    (important.length&&all.length>important.length?hint('Отдельно изменилось только содержимое ещё у '+(all.length-important.length)+' участков.'):'')+
    (show.length?log(show.map(({p,prior,diff})=>line('plot',siteName(w.plots.indexOf(p)),title(prior)+' → '+title(p)+' · '+diff.map(k=>names[k]).join(', '),'ranch',w.plots.indexOf(p))).join('')):hint('Постройки, урожай, улучшения и содержимое совпадают.'))+
    btn('close','Закрыть','tone'))
  })
 }
 function action(a,id){
  const n=+id;
  switch(a){
   case 'farmTools':return tools();
   case 'farmHelp':return help();
   case 'farmZoneMenu':return choose(true);
   case 'farmTypeMenu':return choose(false);
   case 'farmClear':reset();return render();
   case 'farmZone':case 'farmType':filter[a==='farmZone'?'zone':'type']=id;close();return render();
   case 'farmBind':return bindSheet(n);
   case 'farmSet':return setBinding(n);
   case 'farmUnbind':return ask('Снять привязку?',hint(siteName(n)+'. Имя и постройка сохранятся.'),'Снять',()=>storeBinding(n,F.bind(layout(),w.plots[n].id,null)),true);
   case 'farmCrop':return cropPicker(n);
   case 'farmSeed':{
    needAdvanced();const [i,v]=id.split(',').map(Number),p=w.plots[i];
    const current=F.crop(w,changes,p);if(current===v)return plot(i);
    return ask('Изменить посадку?',hint(siteName(i))+hint(cropName(current)+' → '+cropName(v)),'Изменить',()=>{
     editChanges('Культура · '+siteName(i),{[p.cropKey]:v});plot(i)
    })
   }
   case 'farmRevert':{
    const p=w.plots[n],list=fields(p);
    return ask('Сбросить правки площадки?',hint('Будут отменены посадки, улучшения и содержимое · '+list.length+' полей. Отдельные изменения объектов сохранятся.'),'Сбросить',()=>{
     editChanges('Сброс · '+siteName(n),Object.fromEntries(list.map(k=>[k,w.fields[k].value])));plot(n)
    },true)
   }
   case 'farmAnimals':return animals(n);
   case 'farmBring':return animals(n,true);
   case 'farmAnimalPage':animal.index+=n;return animalList(false);
   case 'farmMove':return move(id);
   case 'farmFind':return ask('Узнать номер участка',hint('Выбери копию этого же мира до изменения одной постройки. Сравнение затронет только сохранённые данные. Текущий файл и правки останутся открыты.'),'Выбрать',()=>{identifying=w;N.ui('compare')})
  }
 }
 return {reset,layout,hints,hero,view,plot,draw,action,animalList,siteName,identify,zoneName,cropName,art,colors}
})();
