'use strict';
let mode='atlas',expanded=false,atlasImage=null,atlasError=false;
let viewport=null,picture=null,layer='marks',hits=[],focusId=null,photoVersion=0,paintId=0;
const regionNow=()=>has('region')?val('region'):null;
let viewRegion=null;
const chartRegion=()=>mode==='coords'&&viewRegion!=null?viewRegion:regionNow();
const worldXY=v=>[v[0],-v[2]];
// Translate the drawing and its inverse together. Never change saved world coordinates.
let offsets={},anchors={},calibrations={};
Portable.register('mapAnchors',(value,world)=>{
 if(!world||!Portable.keys(value,['0','1']))return false;
 for(const [region,rows] of Object.entries(value)){
  if(!Portable.list(rows,12,s=>Portable.keys(s,['xyz','region','pixel'])&&Portable.vector(s.xyz,3,-10000,10000)))return false;
  Atlas.calibration(+region,rows)
 }
 return true
});
function rebuildCalibration(){
 calibrations={};
 for(const r of [0,1]){
  try{calibrations[r]=Atlas.calibration(r,anchors[r],offsets[r])}
  catch(e){toast(e.message)}
 }
}
function mapPixel(xyz,r){
 return Atlas.calibratedPixel(xyz,r,calibrations)
}
function mapPoint(pt){
 return Atlas.calibratedPoint(pt,calibrations)
}
function resetMap(){
 Lens.reset();viewRegion=null;
 offsets=w?get(keyOf('mapShift'),{}):{};
 anchors=w?get(keyOf('mapAnchors'),{}):{};rebuildCalibration();
 viewport=null;picture=null;layer='marks';focusId=null;hits=[];photoVersion++;
 mode='atlas';expanded=false;
 if(!w)return;
 const uri=get(keyOf('photo'),null);
 if(uri)loadPicture(uri,false)
}
function loadPicture(uri,save){
 const version=++photoVersion,image=new Image();
 image.onload=()=>{
  if(version!==photoVersion)return;
  try{
   if(save){
    let scale=Math.min(1,2200/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    let compressed=canvas.toDataURL('image/jpeg',.84);
    if(compressed.length>2300000)compressed=canvas.toDataURL('image/jpeg',.62);
    put(keyOf('photo'),compressed);
    saveMarks(markList.map(m=>({...m,pin:null})));
   }
   picture=image;
   if(save){mode='image';viewport=null;layer='marks'}
   if(page==='map')render(true);
   if(save)toast('Коснись места на картинке и привяжи к нему метку')
  }catch(e){fail(e)}
 };
 image.onerror=()=>toast('Не удалось прочитать изображение');image.src=uri
}
function saveMarks(next){put(keyOf('marks'),next);markList=next}
function addMark(name,asHome,location=locationNow(),pin=null){
 let marks=asHome?markList.filter(m=>!m.home):markList.slice();
 if(marks.length>=200)throw Error('Максимум 200 меток на мир');
 let mark={...location,name,home:asHome,pin};
 saveMarks(asHome?[mark,...marks]:[...marks,mark]);close();render(true);toast('Метка сохранена на телефоне')
}
function setHome(){
 if(changes.position||changes.region)return toast('Сначала сохрани перенос или отмени его.');
 ask('Задать дом?',hint('Встань возле дома в игре и сохранись, затем открой свежий мир. Дома будет вот эта позиция из файла.')+card('<b>'+xyz(val('position'))+'</b>'+hint('Регион '+(regionNow()??'не распознан')))+(home()?warn('Старая точка дома заменится.'):''),
 'Я дома',()=>addMark('Дом',true))
}
function coordinates(at,key='position',region=regionNow()){
 needAdvanced();edit={k:key};
 sheet('coords',key==='position'?'Телепорт по XYZ':'Позиция объекта',warn('Высота Y задаётся вручную. Проверь, что точка находится над землёй и в нужной области.')+
 ['X','Y','Z'].map((s,i)=>num('v'+i,at[i]==null?'':Number(at[i].toFixed(6)),s)).join('')+
 (key==='position'&&has('region')?num('region',region,'Регион'):'')+big('coordOK','Применить','check'))
}
// An affine projection can be calibrated independently for each region.
// Prefer well-separated points to reduce error from finger placement.
function projection(){
 if(!picture)return null;
 let marks=markList.filter(m=>m.pin&&Atlas.canFly(m)&&m.region===regionNow()).slice(0,40);
 if(marks.length<3)return null;
 let area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
 let best=0,result=null;
 for(let i=0;i<marks.length-2;i++)for(let j=i+1;j<marks.length-1;j++)for(let k=j+1;k<marks.length;k++){
  const trio=[marks[i],marks[j],marks[k]],a=trio.map(m=>worldXY(m.xyz)),b=trio.map(m=>m.pin);
  const x=Math.abs(area(...a)),y=Math.abs(area(...b));
  if(x>5&&y>.0001&&x*y>best){best=x*y;result=[a,b]}
 }
 if(!result)return null;
 function map(p,[a,b,c],[d,e,f]){
  const t=area(a,b,c),u=area(a,p,c)/t,v=area(a,b,p)/t;
  return d.map((n,i)=>n+(e[i]-n)*u+(f[i]-n)*v)
 }
 let [a,b]=result;
 return {to:p=>map(p,a,b),from:p=>map(p,b,a)}
}

const mapColors=['#78c9ff','#ff91ba','#ffca69','#7bedb5','#c6a0ff','#fff3de'];
const mapIcons=['pin','star','home','target','lab','box'];
const mapLabels=['Метка','Звезда','Дом','Цель','Колба','Ящик'];
const shadeOf=m=>(/^#[a-f0-9]{6}$/i.test(m.color)?m.color:m.home?'#ffca69':mapColors[0]);
const shapeOf=m=>glyphs[m.icon]?m.icon:m.home?'home':'pin';
const regionTitle=r=>Atlas.frame(r)?.name||(prefs.technical?'Регион '+(r??'?'):'Вне основной карты');
const hasRisk=m=>m.source==='trial'||m.source==='manual'||m.region!==regionNow();
const coordText=m=>Atlas.canFly(m)?'XYZ  '+xyz(m.xyz):'X ≈ '+fmt(m.xyz[0])+'   ·   Z ≈ '+fmt(m.xyz[2]);
function travel(m){
 if(!Atlas.canFly(m))throw Error('Для телепорта нужна точная высота Y');
 if(m.region==null||regionNow()==null)throw Error('Не удалось определить регион мира');
 if(!Number.isInteger(m.region)||m.region<0||m.region>999)throw Error('Проверь регион');
 if(m.source==='manual'&&m.region!==regionNow()&&!Atlas.frame(m.region))throw Error('Для этой области используй позицию из сохранения.');
 if((m.region===1&&m.xyz[1]<900)||(m.region===0&&m.xyz[1]>900))throw Error('Высота не соответствует региону. Проверь Y.');
 if(hasRisk(m))needAdvanced();
 let set={position:m.xyz};
 if(m.dir)set.facing=m.dir;
 if(m.region!==regionNow())set.region=m.region;
 for(const k in set)w.fields[k].encode(set[k]);
 ask('Переместиться?',card('<h3>'+esc(m.name)+'</h3>'+hint(regionTitle(m.region)+' · '+coordText(m))+
   (m.source?hint(Atlas.description(m)):'')+
   (set.region!=null?warn('Смена региона '+regionNow()+' → '+m.region+'. Проверь, что область открыта в игре.'):'') )+
   (m.pc&&!m.bound?warn('Координаты взяты из ПК-версии. Геометрия мобильной игры может отличаться. Сначала проверь на копии.'):m.rough?warn('Мало данных по высоте. Возможны падение, вода или стена. Используй копию мира.'):hasRisk(m)?warn('Рельеф и препятствия не проверены. Возможен перенос за границы мира. Сначала проверь на копии.'):
    m.source==='player'?hint('В этом мире постройки и доступ к участкам могут отличаться.'):'')+
   hint('Сейчас изменится только позиция в редакторе. Сохрани правки и заново загрузи мир в игре.'),'Перенести',()=>{
    expanded=false;viewport=null;focusId=null;viewRegion=null;
    editChanges('Телепорт · '+m.name,set);
    toast(changes.position||changes.region?'Позиция выбрана. Нажми «Сохранить» вверху.':'Ты уже здесь.')
   })
}
function markerRow(m,i,base=false){
 if(base)m=destination(i);
 const name=(m.star?'★  ':'')+m.name;
 return btn(base?'place':'mark','<span class="markerIcon" style="background:'+shadeOf(m)+'">'+ico(shapeOf(m))+'</span>'+
  text(name,base?Atlas.description(m):coordText(m))+
  (Atlas.canFly(m)?ico('target'):ico('right')),'line',i)
}
function myMarks(){
 let list=markList.map((m,i)=>({m,i})).sort((a,b)=>Number(!!b.m.star)-Number(!!a.m.star));
 return list.map(({m,i})=>markerRow(m,i)).join('')
}
function indexSheet(){
 const section=(name,rows)=>rows.length?group(name)+log(rows.map(m=>markerRow(m,m.id,true)).join('')):'';
 const list=Atlas.places.map(m=>destination(m.id));
 sheet('places','Локации и метки',
  (markList.length?group('Мои метки')+log(myMarks()):'')+
  section('Позиции из сохранений',list.filter(m=>m.source==='player'))+
  section('Проверено на телефоне',list.filter(m=>m.tested&&!m.bound))+
  section('По объектам мобильного мира',list.filter(m=>m.source==='trial'&&!m.tested&&!m.pc))+
  section('Ориентиры ПК · экспериментально',list.filter(m=>m.pc&&!m.bound))+
  hint('Можно уточнить любое место по позиции из сохранения.'))
}
function confirmedPositions(){
 return [{xyz:w.fields.position.value,region:w.fields.region?.value},
  ...markList.filter(m=>!m.source||m.source==='player'),...Atlas.places.map(m=>destination(m.id)).filter(m=>m.bound)]
}
function localLevels(spot){
 if(!spot||spot.xyz[1]!=null||confirmedPositions().some(p=>p.region===spot.region&&Atlas.canFly(p)&&Math.hypot(p.xyz[0]-spot.xyz[0],p.xyz[2]-spot.xyz[2])<.1))return [];
 return Atlas.levels(spot,w.actors)
}
function autoTarget(spot){
 return Atlas.landing(spot,w.actors,confirmedPositions())
}
function autoButton(spot,action,id=''){
 const levels=localLevels(spot);
 if(levels.length>1)return warn('В этом месте видны разные уровни. Уточни высоту по сохранению или выбери оценку. X и Z останутся прежними.')+
  (prefs.advanced?grid(levels.map((m,i)=>btn('jumpLevel','Y ≈ '+fmt(m.xyz[1]),'tone',[id,i].join(','))).join('')):expertHint());
 const m=autoTarget(spot);
 if(!m)return hint('Здесь недостаточно данных о высоте. Сохрани позицию в игре или укажи высоту вручную.');
 if(!prefs.advanced)return line('page','Включить экспериментальные правки','Для телепорта с автоматической высотой','gear','opts');
 return big(action,'Телепорт сюда · авто','target',id)+hint(Atlas.description(m)+(m.rough?' · возможна ошибка по высоте':''))
}
function jumpAuto(spot){
 if(localLevels(spot).length>1)throw Error('На этой точке несколько уровней. Коснись карты и выбери высоту.');
 const m=autoTarget(spot);
 if(!m)throw Error('Недостаточно данных о высоте');
 return travel({...m,name:spot.name||'Точка карты'})
}
function destination(i){return get(keyOf('place:'+i),null)||Atlas.places[i]}
function pointSheet(i,base=false){
 let m=base?destination(i):markList[i];
 let info=hint(regionTitle(m.region)+' · '+coordText(m))+hint(Atlas.description(m));
 let action=Atlas.canFly(m)?(hasRisk(m)&&!prefs.advanced?
  line('page','Перейти в настройки','Для этого перехода включи «Экспериментальные правки»','gear','opts'):
  big(base?'goPlace':'goMark',m.source==='trial'?'Опытный телепорт':'Телепорт','target',i)):
  autoButton(m,'autoMark',i);
 if(m.rough)info+=warn('Высота приблизительная. Возможны падение или появление внутри рельефа.');
 let details=base?btn('copyPlace',ico('star')+' В мои метки','tone',i):
  btn('starMark',ico('star')+(m.star?' Из избранного':' В избранное'),m.star?'selected':'tone',i);
 sheet(base?'place':'mark',m.name,info+action+
  (base&&Atlas.approaches[i]?line('extraPoint',Atlas.approaches[i].name,'Ещё одна точка · ПК, нужна проверка','pin',i):'')+
  (base&&m.region===regionNow()?btn('bindPlace','Запомнить мою позицию для этого места','tone',i):'')+
  (base&&m.bound?btn('resetPlace','Вернуть стандартную точку','',i):'')+
  grid(btn(base?'findPlace':'findMark',ico('locate')+'Показать','',i)+details)+
  (!base?grid(btn('renameMark','Изменить имя','',i)+btn('styleMark','Цвет и значок','',i)):'')+
  (!Atlas.canFly(m)&&!base?btn('captureMark','Привязать позицию игрока','tone',i)+
    (prefs.advanced?btn('markHeight','Указать высоту Y','',i):hint('Для ручного ввода высоты открой «Ещё» и включи экспериментальные правки.')):'')+
  (!base&&m.pin?btn('unpin','Убрать привязку к фото','',i):'')+
  (!base?btn('delMark','Удалить метку','danger',i):''))
}
function updateMark(i,patch){
 saveMarks(markList.map((m,j)=>j===i?{...m,...patch}:m));close();render(true)
}
function manualMark(){
 const field=(id,name)=>num(id,'',name);
 sheet('manualMark','Перенести метку',
  hint('Перепиши точку из прежней версии. Координаты нужны в порядке X, Y, Z. Мир останется без изменений.')+
  inp('oldName','','Название','text','maxlength="44"')+
  grid(field('oldX','X')+field('oldY','Y · высота')+field('oldZ','Z')+
   '<label>Регион<select id="oldRegion"><option value="0">Запределье</option><option value="1">Пустыня</option><option value="4">Регион 4</option></select></label>')+
  hint('Старое приложение округляет координаты на экране. Для точного возврата лучше заново привязать позицию из сохранения.')+
  big('saveManualMark','Запомнить на телефоне','pin'))
}
function saveAnchor(region,rows){
 const next={...anchors};
 if(rows.length){Atlas.calibration(region,rows);next[region]=rows}else delete next[region];
 put(keyOf('mapAnchors'),next);anchors=next;rebuildCalibration();close();render(true)
}
function calibrateView(){
 const r=regionNow(),list=anchors[r]||[],m=calibrations[r];
 if(!m)throw Error('Для этой области нет атласа');
 const details=m.count>1?'Масштаб '+fmt(m.scale*100)+' % · поворот '+fmt(m.angle*180/Math.PI)+'°':
  m.count?'Одна точка задаёт сдвиг карты.':offsets[r]?'Сохранена прежняя поправка.':'Используется исходная проекция.';
 sheet('calibration','Калибровка · '+regionTitle(r),
  hint('1. Встань у заметного ориентира в игре и сохранись. Открой свежий мир в редакторе.')+
  hint('2. Увеличь карту и подведи прицел к этому месту. Добавь позицию. Для уточнения масштаба повтори с другим далёким ориентиром.')+
  card(hint(details)+hint('Точек · '+list.length+' из 12. Позиция в игре не меняется.'))+
  big('alignMap','Добавить позицию в прицеле','locate')+
  (list.length?log(list.map((p,i)=>split(text('Ориентир '+(i+1),xyz(p.xyz)+(list.length>2?' · отклонение '+fmt(m.errors[i])+' пкс':'')),ib('dropAnchor','trash','Убрать ориентир',i))).join('')):'')+
  (list.length||offsets[r]?btn('clearShift','Сбросить поправки этой области','danger'):''))
}
function styleMark(i){
 let m=markList[i];
 sheet('styleMark','Оформление метки',hint('Цвет')+
 '<div class="markerChoices">'+mapColors.map((c,j)=>btn('markerColor',shadeOf(m)===c?ico('check'):'','',i+','+j,'style="background:'+c+';color:#141b23" aria-label="Цвет '+(j+1)+'"')).join('')+'</div>'+
 hint('Значок')+'<div class="markerChoices">'+mapIcons.map((g,j)=>btn('markerIcon',ico(g),shapeOf(m)===g?'selected':'',i+','+j,'aria-label="'+mapLabels[j]+'"')).join('')+'</div>'+
 big('close','Готово','check'))
}
function loadAtlas(){
 if(atlasImage||atlasError)return;
 try{
  let image=new Image(),src=N.atlas();
  image.onerror=()=>{atlasError=true;atlasImage=null;if(page==='map'&&mode==='atlas'){mode='coords';viewport=null;render(true);toast('Не удалось открыть встроенную карту. Доступна схема.')}};
  image.onload=()=>{
   if(image.naturalWidth!==Atlas.width||image.naturalHeight!==Atlas.height)return image.onerror();
   if(page==='map'&&mode==='atlas')redraw()
  };
  atlasImage=image;image.src='data:image/webp;base64,'+src
 }catch(e){atlasError=true;atlasImage=null;mode='coords';viewport=null;toast('Доступна только схема')}
}
function mapView(){
 const back=get(keyOf('return'),null),isPhoto=mode==='image',isAtlas=mode==='atlas';
 let calibrated=isPhoto&&projection();
 let playerKnown=mapPixel(val('position'),regionNow());
 let legend=chartRegion()!==regionNow()?'Схема показывает регион '+chartRegion()+'. Нажми прицел, чтобы вернуться к игроку.':isPhoto?(calibrated?'Карта привязана по трём точкам. Положение объектов приблизительное.':
  'Коснись фото и привяжи три разнесённые метки одного региона. Привязано '+markList.filter(m=>m.pin&&m.region===regionNow()).length+'.'):
  isAtlas?(playerKnown?'Нажми на значок или удерживай карту, чтобы поставить метку.':'Игрок вне этой карты. Его позиция доступна на схеме.'):
  'Вверх по схеме — ось +Z. Показаны объекты текущего региона.';
 let tabs=[['atlas','Мир'],['coords','Схема']].filter(([key])=>key!=='atlas'||!atlasError);
 if(picture)tabs.push(['image','Моё фото']);
 let layers=[['marks','Метки'],['plots','Ферма'],['slime','Слаймы'],['food','Еда'],['plort','Плорты'],['all','Все']];
 const focus=focusId!=null?actor(focusId):null;
 return stack(split(titleRow('Карта'),row(ib('lensFind','search','Поиск на карте'),btn('places',ico('pin')+'Места','tone mini')+ib('mapHelp','dots','Помощь')))+
  '<div class="mapPanel'+(expanded?' expanded':'')+'">'+
  '<div class="map'+(isAtlas?' atlas':'')+'"><canvas id="canvas" aria-label="Карта мира"></canvas>'+
  '<div class="maptools">'+ib('fullMap',expanded?'close':'expand',expanded?'Свернуть':'На весь экран')+
  ib('zoom','plus','Приблизить',1)+ib('zoom','minus','Отдалить',-1)+ib('center','map','Вся карта')+
  ib('where','locate','Где я?')+'</div><div class="caption" id="caption"></div>'+
  (isAtlas?'<div class="mapShortcuts">'+btn('area','Ранчо','',0)+btn('area','Пустыня','',1)+'</div>':'')+
  '</div>'+((!isPhoto||calibrated)?chips('layer',layers,layer):'')+
  (expanded?grid(btn('lensFind',ico('search')+'Поиск','tone')+btn('places',ico('pin')+'Места','tone')+btn('addMark',ico('plus')+'Метка','tone'),3):'')+'</div>'+
  Lens.panel()+
  (focus?line('actor',itemName(kind(focus)),regionTitle(focus.region)+' · '+xyz(pos(focus)),'gear',focus.id):'')+
  grid(btn('home',ico('home')+'Домой','primary')+btn('addMark',ico('plus')+'Метка','tone'))+
  hint(legend)+
  (isAtlas&&Atlas.frame(regionNow())?grid(btn('centerJump','В прицел','tone')+btn('calibration','Калибровка','tone'))+
   hint('Привязок в регионе · '+(anchors[regionNow()]?.length||0)+'. Для точности используй несколько ориентиров.'):'')+
  (session.remote?btn('refreshWorld',ico('refresh')+' Обновить из игры','tone')+hint('Сохранись и закрой игру. Обновится весь открытый мир.'):'')+
  hint((changes.position||changes.region?'Цель · ':'Ты здесь · ')+Atlas.nearby(val('position'),regionNow()))+
  (changes.position||changes.region?card(line('savedLocation','Позиция из файла',xyz(w.fields.position.value),'locate')):'')+
  card(split(text(regionTitle(regionNow()),'XYZ  '+xyz(val('position'))),ib('where','locate','Найти игрока'))+
   '<div class="wrap">'+btn('setHome',home()?'Изменить дом':'Задать дом','mini')+(prefs.advanced?btn('coords','XYZ','mini'):'')+
   (home()?btn('resetHome','Дом по умолчанию','mini'):'')+'</div>'+
   (back?line('return','Вернуться',xyz(back.xyz),'undo'):'') )+
  group('Мои метки',btn('addMark','Добавить','mini tone'))+
  btn('manualMark','Перенести метку из 0.3.2','mini')+
  (markList.length?card(log(myMarks())):hint('«Метка» запоминает позицию игрока с высотой. Метки хранятся на телефоне отдельно для каждого мира.'))+
  group('Вид карты')+chips('viewMode',tabs,mode)+
  line('image',picture?'Заменить скриншот':'Свой скриншот','Необязательная подложка с ручной привязкой','pic')+
  line('sectionActors','Все объекты',w.actors.length+' в файле · поиск по названию и ID','box'))
}
const photoXY=pin=>[pin[0]*picture.width,pin[1]*picture.height];
function recenter(center=null,scale=null){
 let c=$('canvas');if(!c)return;
 let v=viewport={x:0,y:0,s:1,region:regionNow()};
 if(mode==='coords'){[v.x,v.y]=worldXY(val('position'));v.s=Math.max(1,c.clientWidth/120)}
 else{
  let img=mode==='image'?picture:Atlas;
  v.s=Math.min(c.clientWidth/img.width,c.clientHeight/img.height);v.x=img.width/2;v.y=img.height/2;
  if(mode==='atlas'&&center===null){
   // Default portrait framing keeps the entire mainland visible.
   v.s=Math.min(c.clientWidth/1030,c.clientHeight/1265);v.x=535;v.y=644;
   if(regionNow()===1&&mapPixel(val('position'),1)){
    v.x=1244;v.y=618;v.s=Math.min(c.clientWidth/510,c.clientHeight/1060)
   }else if(c.clientWidth/c.clientHeight>=1.15){v.x=768;v.s=Math.min(c.clientWidth/1536,c.clientHeight/1265)}
  }
 }
 if(center)[v.x,v.y]=center;
 if(scale)v.s=scale
}
function whole(){
 const c=$('canvas');
 if(mode==='atlas')recenter([768,632.5],Math.min(c.clientWidth/1536,c.clientHeight/1265));
 else recenter();
 redraw()
}
function toggleFull(){
 let c=$('canvas'),s=viewport?.s,old=c.clientWidth;
 expanded=!expanded;render(true);
 if(s&&old)zoom($('canvas').clientWidth/old)
}
function locate(m,actorId=null){
 let photo=picture&&m.pin&&(mode==='image'||!mapPixel(m.xyz,m.region));
 let p=photo?photoXY(m.pin):atlasError?null:mapPixel(m.xyz,m.region);
 if(!p&&!Number.isInteger(m.region))throw Error('Не удалось определить регион');
 mode=photo?'image':p?'atlas':'coords';
 viewRegion=p?null:m.region;
 focusId=actorId;layer=actorId!=null?'all':'marks';
 close();viewport=null;
 if(page!=='map')changePage('map');else render();
 recenter(p||worldXY(m.xyz),mode==='coords'?3:Math.max(1.6,$('canvas').clientWidth/165));redraw()
}
function zoom(f,at){
 let v=viewport,c=$('canvas');if(!c||!v)return;
 let min=mode==='coords'? .025 :mode==='image'?Math.min(c.clientWidth/picture.width,c.clientHeight/picture.height)*.65:Math.min(c.clientWidth/1536,c.clientHeight/1265)*.8;
 let s=Math.max(min,Math.min(v.s*f,mode==='coords'?85:14));
 if(at){v.x+=(at[0]-c.clientWidth/2)*(1/v.s-1/s);v.y+=(at[1]-c.clientHeight/2)*(1/v.s-1/s)}
 v.s=s;redraw()
}
function redraw(){cancelAnimationFrame(paintId);paintId=requestAnimationFrame(draw)}
function draw(){
 const canvas=$('canvas');if(!canvas||page!=='map')return;
 if(!viewport)recenter();
 let ctx=canvas.getContext('2d'),d=Math.min(devicePixelRatio||1,3),width=canvas.clientWidth,height=canvas.clientHeight;
 let cw=Math.round(width*d),ch=Math.round(height*d);
 if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,width,height);
 const v=viewport,s=v.s,isAtlas=mode==='atlas',isPhoto=mode==='image';
 let background=isAtlas?atlasImage:isPhoto?picture:null;
 if(background?.naturalWidth){
  v.x=Math.min(background.width+width*.28/s,Math.max(-width*.28/s,v.x));
  v.y=Math.min(background.height+height*.28/s,Math.max(-height*.28/s,v.y))
 }
 const {x,y}=v,css=getComputedStyle(document.documentElement),ink=k=>css.getPropertyValue('--'+k).trim();
 let project=isPhoto?projection():null;
 const screen=p=>p&&[(p[0]-x)*s+width/2,(p[1]-y)*s+height/2];
 function camera(xyz,r){
  if(isAtlas)return screen(mapPixel(xyz,r));
  if(r!==chartRegion())return null;
  if(isPhoto)return project?screen(photoXY(project.to(worldXY(xyz)))):null;
  return screen(worldXY(xyz))
 }
 const visible=pt=>pt&&pt[0]>=-12&&pt[1]>=-12&&pt[0]<width+12&&pt[1]<height+12;
 hits=[];
 if(isAtlas||isPhoto){
  if(!background?.naturalWidth){$('caption').textContent='Загружаю карту…';return}
  ctx.drawImage(background,...screen([0,0]),background.width*s,background.height*s)
 }else{
  let unit=10**Math.round(Math.log10(59/s));if(unit*s<34)unit*=2;if(unit*s>110)unit/=2;
  const step=unit*s,origin=screen([0,0]);ctx.strokeStyle=ink('line');ctx.lineWidth=.8;ctx.beginPath();
  for(let i=origin[0]%step;i<width;i+=step){ctx.moveTo(i,0);ctx.lineTo(i,height)}
  for(let i=origin[1]%step;i<height;i+=step){ctx.moveTo(0,i);ctx.lineTo(width,i)}
  ctx.stroke();ctx.fillStyle=ink('muted');ctx.font='11px sans-serif';ctx.fillText('↑ Z     X →',12,20)
 }
 function dot(pt,r,color,outline=false){
  ctx.beginPath();ctx.arc(...pt,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  if(outline){ctx.lineWidth=1.6;ctx.strokeStyle='#101b28';ctx.stroke()}
 }
 let count=0,target=null;
 if((!isPhoto||project)&&layer!=='marks'&&layer!=='plots'){
  let radius=isAtlas?Math.min(4,Math.max(1.7,s*3)):3.6;
  const index=Lens.index(),dx=(width/2+12)/s,dy=(height/2+12)/s;
  const objects=isAtlas?index.rect(x-dx,y-dy,x+dx,y+dy):index.actors;
  for(let entry of objects){
   const {o,type:id}=entry;
   if(layer!=='all'&&layer!==entry.kind)continue;
   let pt=isAtlas?screen(entry.point):camera(entry.xyz,entry.region);if(!visible(pt))continue;
   count++;let color=R.slimes.includes(id)?'#ff83be':R.food.includes(id)?'#ffd172':R.plorts.includes(id)?'#70cffd':'#b298f8';
   dot(pt,radius,color,radius>2.5);
   if(o.id===focusId)target=pt;
   hits.push({pt,actor:o.id})
  }
 }
 if(target){dot(target,9,'#fff',true);dot(target,5,'#ff4091')}
 let pins=[],player=camera(val('position'),regionNow());
 if(isAtlas&&layer!=='plots')for(let original of Atlas.places){
  let m=destination(original.id);
  let pt=camera(m.xyz,m.region);
  if(!visible(pt)||layer!=='marks'&&s<.7||s<.52&&m.id>7||s<.52&&m.id===1)continue;
  if(m.id===0&&home()&&Math.hypot(m.xyz[0]-home().xyz[0],m.xyz[2]-home().xyz[2])*s<24&&home().region===0)continue;
  pins.push({pt,m,place:m.id})
 }
 if(layer!=='plots')for(let [i,m] of markList.entries()){
  let pt=isPhoto&&m.pin?screen(photoXY(m.pin)):camera(m.xyz,m.region);
  if(visible(pt))pins.push({pt,m,mark:i})
 }
 if(layer==='plots'){
  const icons=Lens.draw(ctx,camera,visible,s);count=icons.length;hits.push(...icons)
 }
 // Label placement runs in screen space, independent of bitmap zoom.
 let occupied=pins.map(({pt:[x,y]})=>[x-10,y-10,x+10,y+10]);
 if(visible(player))occupied.push([player[0]-9,player[1]-9,player[0]+9,player[1]+9]);
 occupied.push([width-51,0,width,237],[0,height-32,148,height]);
 if(isAtlas)occupied.push([width-164,height-47,width,height]);
 for(let pin of pins){
  let {pt,m}=pin,base=pin.place!=null,rad=base&&m.id!==0?(s<.52?6:9):10;
  dot(pt,rad,shadeOf(m),true);
  if(rad>=9&&typeof Path2D!=='undefined'){
   ctx.save();ctx.translate(pt[0],pt[1]);ctx.scale(.56,.56);ctx.translate(-12,-12);
   ctx.strokeStyle='#172230';ctx.lineWidth=2.6;ctx.lineJoin='round';ctx.lineCap='round';
   ctx.stroke(new Path2D(glyphs[shapeOf(m)]));ctx.restore()
  }
  hits.push(pin)
 }
 ctx.font='bold 12px SRNunito, sans-serif';ctx.textBaseline='middle';
 for(let pin of pins.slice().reverse()){
  let {pt:[a,b],m}=pin;
  if(pin.place!=null&&layer!=='marks')continue;
  let label=(m.star?'★ ':'')+(s<.55&&m.short?m.short:m.name).slice(0,21);
  const len=ctx.measureText(label).width+14;
  for(let [u,v] of [[a+11,b-10],[a-len-11,b-10],[a-len/2,b-32],[a-len/2,b+12]]){
   if(u<3||u+len>width-3||v<4||v+20>height-4)continue;
   if(occupied.some(([l,t,r,h])=>u<r&&u+len>l&&v<h&&v+20>t))continue;
   occupied.push(pin.rect=[u,v,u+len,v+20]);
   ctx.fillStyle='rgba(8,21,32,.88)';ctx.beginPath();
   if(ctx.roundRect)ctx.roundRect(u,v,len,20,8);else ctx.rect(u,v,len,20);
   ctx.fill();ctx.fillStyle='#fff';ctx.fillText(label,u+7,v+11);break
  }
 }
 function pointer(pt,yaw,region,target){
  if(!visible(pt))return;
  ctx.save();ctx.translate(...pt);
  const color=target?'#ff8b38':'#00edc5';
  ctx.shadowColor='#081728';ctx.shadowBlur=5;
  ctx.beginPath();ctx.arc(0,0,13,0,Math.PI*2);ctx.fillStyle='#102239';ctx.fill();
  ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();
  ctx.save();ctx.fillStyle=color;ctx.beginPath();
  if(isPhoto)ctx.arc(0,0,7,0,Math.PI*2);
  else{
   ctx.rotate(yaw*Math.PI/180+(isAtlas?((region===1?Math.PI:0)+(calibrations[region]?.angle||0)):0));
   ctx.moveTo(0,-11);ctx.lineTo(8,8);ctx.lineTo(0,4);ctx.lineTo(-8,8);ctx.closePath()
  }
  ctx.fill();ctx.restore();
  ctx.textAlign='center';ctx.font='bold 12px sans-serif';ctx.lineWidth=4;ctx.strokeStyle='#102239';
  const label=target?'Цель':'Я',dy=pt[1]<32?29:-19;
  ctx.strokeText(label,0,dy);ctx.fillStyle='#fff';ctx.fillText(label,0,dy);ctx.restore()
 }
 const moving=!!(changes.position||changes.region);
 if(moving){
  const r=w.fields.region?.value;
  pointer(camera(w.fields.position.value,r),w.fields.facing.value[1],r,false)
 }
 pointer(player,val('facing')[1],regionNow(),moving)
 const centred=hits.some(t=>(t.actor!=null&&t.actor===focusId||t.plot!=null&&t.plot===Lens.focus())&&Math.hypot(t.pt[0]-width/2,t.pt[1]-height/2)<13);
 if(isAtlas&&!centred){
  ctx.save();ctx.beginPath();
  for(const sign of [-1,1]){
   ctx.moveTo(width/2+sign*4,height/2);ctx.lineTo(width/2+sign*11,height/2);
   ctx.moveTo(width/2,height/2+sign*4);ctx.lineTo(width/2,height/2+sign*11)
  }
  ctx.strokeStyle='#142238';ctx.lineWidth=3;ctx.stroke();ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.stroke();ctx.restore()
 }
 $('caption').textContent=(isAtlas?'≈ '+Math.round(s/Math.min(width/1536,height/1265)*100)+'%':isPhoto?(project?'Проекция':'Скриншот'):'X '+fmt(x)+'  Z '+fmt(-y))+
  (layer!=='marks'?' · '+count+' шт.':'')
}
function mapTap(at,hold=false){
 let c=$('canvas'),v=viewport;if(!v)return;
 const [x,y]=[v.x+(at[0]-c.clientWidth/2)/v.s,v.y+(at[1]-c.clientHeight/2)/v.s];
 let nearby=[];
 for(let h of hits){
  let rect=h.rect;
  if(!hold&&rect&&at[0]>=rect[0]&&at[0]<=rect[2]&&at[1]>=rect[1]&&at[1]<=rect[3])
   return pointSheet(h.mark??h.place,h.place!=null);
  const dist=Math.hypot(h.pt[0]-at[0],h.pt[1]-at[1]);
  if(dist<17)nearby.push({...h,dist})
 }
 const score=t=>t.dist<12&&(t.plot!=null&&t.plot===Lens.focus()||t.actor!=null&&t.actor===focusId)?-1:t.actor!=null?1:0;
 nearby.sort((a,b)=>score(a)-score(b)||a.dist-b.dist);
 if(!hold&&nearby.length&&score(nearby[0])<0)
  return nearby[0].plot!=null?plotSheet(nearby[0].plot):actorSheet(nearby[0].actor);
 if(!hold&&layer==='plots'&&nearby.length){
  if(nearby.length===1)return plotSheet(nearby[0].plot);
  const rows=Lens.plots();
  return sheet('nearPlots','Участки рядом',log(nearby.map(h=>Lens.siteRow(rows[h.plot])).join('')))
 }
 if(!hold&&mode!=='image'&&nearby.length===1&&nearby[0].actor==null)
  return pointSheet(nearby[0].mark??nearby[0].place,nearby[0].place!=null);
 let near=nearby.filter(h=>h.plot==null).slice(0,12).map(h=>h.mark!=null?markerRow(markList[h.mark],h.mark):h.place!=null?
   markerRow(Atlas.places[h.place],h.place,true):line('actor',itemName(kind(actor(h.actor))),prefs.technical?'№'+h.actor:objectArea(actor(h.actor)),'box',h.actor)).join('');
 let pin=null,spot;
 if(nearby.length>12&&nearby.some(t=>t.actor!=null))near+=btn('lensNear','Все объекты рядом','tone full');
 if(chartRegion()!==regionNow()){
  edit={nearby};
  if(near)return sheet('tap','Объекты региона '+chartRegion(),log(near));
  return toast('Нажми «Где я?», чтобы вернуться в регион игрока')
 }
 if(mode==='image'){
  pin=[x/picture.width,y/picture.height];
  if(pin.some(t=>t<0||t>1))return toast('Выбери место внутри изображения');
  let p=projection()?.from(pin);if(p)spot={xyz:[p[0],null,-p[1]],region:regionNow(),source:'pin'}
 }else if(mode==='atlas')spot=mapPoint([x,y]);
 else spot={xyz:[x,null,-y],region:regionNow(),source:'pin'};
 if(!spot&&!pin&&!near)return toast('Выбери точку на основной карте или в пустыне');
 edit={pin,spot,nearby};
 if(hold&&spot)return newPin(spot);
 sheet('tap','Точка карты',(spot?hint(regionTitle(spot.region)+' · '+coordText(spot))+
  autoButton(spot,'autoSpot')+btn('newPin',ico('pin')+'Поставить метку','tone')+
  (prefs.advanced?btn('tapCoords','Ввести высоту и перейти'):''):'')+
  (near?log(near):'')+
  
  (pin?group('Привязать к скриншоту')+btn('pinHere','Текущее место игрока','tone')+
   markList.map((m,i)=>Atlas.canFly(m)&&m.region===regionNow()?line('pinMark',m.name,m.pin?'Переместить значок':'Привязать метку','pin',i):'').join(''):''))
}
function newPin(spot){
 nameSheet('Поставить ориентир','Точка '+(markList.length+1),name=>{addMark(name,false,spot);pointSheet(markList.length-1)})
}
function bindMap(){
 if(mode==='atlas')loadAtlas();
 if(atlasError&&mode==='atlas'){mode='coords';viewport=null}
 let c=$('canvas'),pointers=new Map(),initial=null,moved=false,down=0;
 const point=e=>{let r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.clientWidth/r.width,(e.clientY-r.top)*c.clientHeight/r.height]};
 if(!viewport||viewport.region!==regionNow())recenter();redraw();
 function hold(p,e){
  if(moved||modal||busy||pointers.size>1||c!==$('canvas'))return;
  moved=true;
  // WebView can retarget the synthetic click from this finger to the newly
  // opened backdrop. Consume only this release, never the next deliberate tap.
  const {clientX,clientY}=e;
  function clear(){
   window.removeEventListener('click',consume,true);
   window.removeEventListener('pointerdown',clear,true)
  }
  function consume(click){
   clear();
   if(Math.hypot(click.clientX-clientX,click.clientY-clientY)<12){
    click.preventDefault();click.stopImmediatePropagation()
   }
  }
  window.addEventListener('click',consume,true);
  window.addEventListener('pointerdown',clear,true);
  setTimeout(clear,650);
  try{mapTap(p,true)}catch(err){fail(err)}
 }
 c.onpointerdown=e=>{
  c.setPointerCapture(e.pointerId);let p=point(e);pointers.set(e.pointerId,p);
  if(pointers.size===1){initial=p;moved=false;down=e.timeStamp}else moved=true
 };
 c.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  let p=point(e),last=pointers.get(e.pointerId);
  if(Math.hypot(p[0]-initial[0],p[1]-initial[1])>6)moved=true;
  if(modal)return;
  if(pointers.size>1){
   let other=Array.from(pointers).find(t=>t[0]!==e.pointerId)[1],dist=t=>Math.max(3,Math.hypot(other[0]-t[0],other[1]-t[1]));
   zoom(dist(p)/dist(last),other)
  }else if(moved){viewport.x-=(p[0]-last[0])/viewport.s;viewport.y-=(p[1]-last[1])/viewport.s;redraw()}
  pointers.set(e.pointerId,p)
 };
 c.oncontextmenu=e=>e.preventDefault();
 c.onpointercancel=e=>{pointers.delete(e.pointerId);moved=true};
 c.onpointerup=e=>{
  if(pointers.delete(e.pointerId)&&!pointers.size&&e.timeStamp-down>=480)hold(point(e),e)
 };
 c.onclick=e=>{if(!moved&&!pointers.size)try{mapTap(point(e))}catch(err){fail(err)}};
 c.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.2:1/1.2,point(e))}
}
function runMap(a,id,n){
 switch(a){
  case 'fullMap':return toggleFull();
  case 'centerJump':return jumpAuto(mapPoint([viewport.x,viewport.y]));
  case 'calibration':return calibrateView();
  case 'alignMap':{
   const r=regionNow(),p=Atlas.pixel(w.fields.position.value,r);
   if(!p||changes.position||changes.region||mode!=='atlas'||!viewport)throw Error('Нужна сохранённая позиция на карте');
   const sample={xyz:w.fields.position.value.slice(),region:r,pixel:[viewport.x,viewport.y]};
   const old=anchors[r]||[],list=old.filter(m=>Math.hypot(m.xyz[0]-sample.xyz[0],m.xyz[2]-sample.xyz[2])>=2);
   if(list.length>=12)throw Error('Уже есть 12 ориентиров. Убери один из них.');
   const replace=list.length<old.length;
   list.push(sample);
   const m=Atlas.calibration(r,list);
   return ask(replace?'Уточнить ориентир?':'Добавить ориентир?',
    hint('Точка в прицеле · '+xyz(sample.xyz))+hint('Поправка для '+regionTitle(r)+'. Привязок · '+list.length+
     (m.count>1?' · масштаб '+fmt(m.scale*100)+' % · поворот '+fmt(m.angle*180/Math.PI)+'°':''))+
    hint('Изменится отображение и расчёт новых касаний. Сохранённые координаты останутся прежними.'),
    'Применить',()=>saveAnchor(r,list))
  }
  case 'dropAnchor':{
   const r=regionNow(),list=anchors[r].filter((_,i)=>i!==n);
   return ask('Убрать ориентир?',hint('Остальные привязки сохранятся.'),'Убрать',()=>saveAnchor(r,list),true)
  }
  case 'clearShift':return ask('Сбросить калибровку?',hint('Останутся все метки. Для этого региона будет возвращена исходная проекция.'),'Сбросить',()=>{
   const r=regionNow(),next={...offsets};delete next[r];put(keyOf('mapShift'),next);offsets=next;saveAnchor(r,[])
  },true);
  case 'where':return locate(locationNow());
  case 'savedLocation':return locate({region:w.fields.region?.value,xyz:w.fields.position.value});
  case 'places':return indexSheet();
  case 'place':return pointSheet(n,true);
  case 'extraPoint':{
   const m=Atlas.approaches[n];
   return sheet('extra',m.name,hint(regionTitle(m.region)+' · '+coordText(m))+
    warn('Взято из ПК-версии. Рядом есть объекты мобильного мира на похожей высоте. Безопасность посадки в игре не подтверждена.')+
    (prefs.advanced?big('goExtra','Опытный телепорт','target',n):expertHint())+
    btn('saveExtra','Сохранить отдельной меткой','tone full',n)+btn('place','К основной точке','',n))
  }
  case 'goExtra':return travel(Atlas.approaches[n]);
  case 'saveExtra':{
   const m=Atlas.approaches[n];
   const index=markList.findIndex(t=>t.region===m.region&&R.same(t.xyz,m.xyz));
   if(index>=0)return pointSheet(index);
   addMark(m.name,false,m);return pointSheet(markList.length-1)
  }
  case 'autoSpot':return jumpAuto(edit.spot);
  case 'jumpLevel':{
   needAdvanced();const [i,j]=id.split(','),spot=i===''?edit.spot:markList[+i];
   const level=localLevels(spot)[+j];if(!level)throw Error('Повтори выбор высоты');
   return travel({...level,name:spot.name||'Уровень в выбранной точке'})
  }
  case 'autoMark':return jumpAuto(markList[n]);
  case 'bindPlace':{
   const m=Atlas.places[n],p=locationNow();
   if(changes.position||changes.region||m.region!==p.region)throw Error('Открой сохранение в нужной локации');
   const d=Math.round(Math.hypot(p.xyz[0]-m.xyz[0],p.xyz[2]-m.xyz[2]));
   return ask('Уточнить место?',hint(m.name+' · '+d+' м от стандартной точки. Будет сохранена позиция игрока из файла для этого мира на телефоне.'),'Запомнить',()=>{
    put(keyOf('place:'+n),{...m,...p,bound:true,source:'player',rough:false,pc:false,tested:false});render(true);pointSheet(n,true)
   })
  }
  case 'resetPlace':put(keyOf('place:'+n),null);render(true);return pointSheet(n,true);
  case 'goPlace':return travel(destination(n));
  case 'findPlace':return locate(destination(n));
  case 'area':{
   let c=$('canvas');
   if(n===0)recenter([603,1046],Math.min(c.clientWidth/391,c.clientHeight/358));
   else recenter([1244,618],Math.min(c.clientWidth/510,c.clientHeight/1060));
   return redraw()
  }
  case 'copyPlace':{
   let m=destination(n);
   if(markList.some(t=>t.placeId===n))return toast('Место уже есть в твоих метках');
   return addMark(m.name,false,{...m,placeId:n,star:true})
  }
  case 'showActor':return locate({xyz:pos(actor(id)),region:actor(id).region},n);
  case 'home':return travel(home()||destination(0));
  case 'setHome':return setHome();
  case 'resetHome':return ask('Вернуть стандартный дом?',hint('Твой дом останется в списке обычных меток.'),'Вернуть',()=>updateMark(markList.indexOf(home()),{home:false}));
  case 'return':return travel(get(keyOf('return'),null));
  case 'addMark':return nameSheet('Запомнить позицию','Метка '+(markList.length+1),name=>addMark(name,false,
   {...locationNow(),source:changes.position||changes.region?'manual':undefined}));
  case 'manualMark':return manualMark();
  case 'saveManualMark':{
   const name=$('oldName').value.trim(),xyz=['oldX','oldY','oldZ'].map(getNum),region=getNum('oldRegion');
   if(!name)throw Error('Введи название');
   w.fields.position.encode(xyz);
   if((region===1&&xyz[1]<900)||(region===0&&xyz[1]>900))throw Error('Высота не соответствует региону');
   return addMark(name,false,{xyz,region,source:'manual'})
  }
  case 'newPin':return newPin(edit.spot);
  case 'mark':return pointSheet(n);
  case 'starMark':updateMark(n,{star:!markList[n].star});return pointSheet(n);
  case 'styleMark':return styleMark(n);
  case 'markerIcon':case 'markerColor':{
   let [i,j]=id.split(',').map(Number);
   updateMark(i,a==='markerIcon'?{icon:mapIcons[j]}:{color:mapColors[j]});return styleMark(i)
  }
  case 'renameMark':return nameSheet('Изменить имя',markList[n].name,name=>updateMark(n,{name}));
  case 'delMark':return ask('Удалить метку?',hint(markList[n].name),'Удалить',()=>{saveMarks(markList.filter((m,i)=>i!==n));render(true)},true);
  case 'goMark':return travel(markList[n]);
  case 'findMark':return locate(markList[n]);
  case 'captureMark':{
   let m=markList[n],p=locationNow();
   if(changes.position||changes.region)throw Error('Сначала сохрани перенос или отмени его.');
   if(p.region==null||p.region!==m.region)throw Error('Игрок должен быть в том же регионе');
   let d=Math.hypot(m.xyz[0]-p.xyz[0],m.xyz[2]-p.xyz[2]);
   return ask('Привязать позицию?',hint('Метка переместится на '+fmt(d)+' м к игроку. Для телепорта запомним все три координаты из открытого сохранения.')+hint(xyz(p.xyz)),'Привязать',()=>updateMark(n,{...p,source:undefined,pin:null}))
  }
  case 'markHeight':{
   needAdvanced();let m=markList[n];edit={index:n};
   return sheet('height',m.name,warn('Карта не показывает высоту или препятствия. Введи известную высоту в этом регионе.')+hint(coordText(m))+num('markY','','Высота Y')+big('saveHeight','Сохранить высоту','check'))
  }
  case 'saveHeight':{
   needAdvanced();let i=edit.index,m=markList[i],xyz=[m.xyz[0],getNum('markY'),m.xyz[2]];
   w.fields.position.encode(xyz);updateMark(i,{xyz,source:'manual'});return pointSheet(i)
  }
  case 'coords':return coordinates(val('position'));
  case 'coordOK':{
   needAdvanced();let xyz=[0,1,2].map(i=>getNum('v'+i));
   if(edit.k==='position')return travel({name:'Ручные координаты',xyz,region:has('region')?getNum('region'):null,source:'manual'});
   return editChanges('Позиция объекта',{[edit.k]:xyz})
  }
  case 'zoom':return zoom(n>0?1.55:1/1.55);
  case 'center':return whole();
  case 'layer':
   if(id==='plots')return Lens.findFarm();
   if(chartRegion()!==regionNow())viewport=null;
   layer=id;focusId=null;viewRegion=null;return render(true);
  case 'sectionActors':return changePage('ranch','actors');
  case 'viewMode':mode=id;layer='marks';viewport=null;focusId=null;viewRegion=null;render();return;
  case 'image':return picture?ask('Заменить скриншот?',hint('Список меток сохранится, привязки к прежней картинке будут сброшены.'),'Выбрать',()=>N.ui('image')):N.ui('image');
  case 'mapHelp':return sheet('maphelp','Как пользоваться картой',
   hint('Бирюзовая стрелка показывает позицию из файла, оранжевая — цель до записи. Для обновления заново прочитай мир. Щипок меняет масштаб. Кнопка с картой покажет весь мир.')+
   hint('«Домой» ведёт на ранчо. Для своей точки сохранись у дома в игре и открой мир здесь. Под картой нажми «Задать дом».')+
   hint('Коснись карты для перехода. Удерживай палец, чтобы сохранить метку. Автовысота оставляет выбранные X и Z, но не распознаёт воду, стены и этажи. Для точной посадки привяжи позицию из игры.')+
   hint('«Места» открывает список локаций. Выбери точку, подтверди перенос и нажми «Сохранить». После записи доступно «Вернуться».')+
   hint('Лупа ищет по названию, месту и #номеру. В слое «Ферма» открой участок касанием. Ромбы — примерные ориентиры, квадраты — личные привязки.')+
   hint('Основной мир и пустыня совмещены с картой приблизительно. Другие регионы смотри на схеме. Розовые точки — слаймы, жёлтые — еда, голубые — плорты.')+
   hint('Для своего скриншота привяжи три далёкие друг от друга позиции одного региона, не лежащие на одной линии.')+
   hint('Карта 1.4.4 · Slime Rancher Wiki на русском, «Карта».')+
   (picture?btn('delImage','Удалить фото','danger'):''));
  case 'delImage':return ask('Удалить фото?',hint('Метки сохранятся на карте.'),'Удалить',()=>{put(keyOf('photo'),null);saveMarks(markList.map(m=>({...m,pin:null})));resetMap();render()},true);
  case 'tapCoords':return coordinates(edit.spot.xyz,'position',edit.spot.region);
  case 'pinHere':{let pin=edit.pin;return nameSheet('Где находится игрок?','Метка '+(markList.length+1),name=>addMark(name,false,{...locationNow(),source:changes.position||changes.region?'manual':undefined},pin))}
  case 'pinMark':case 'unpin':updateMark(n,{pin:a==='pinMark'?edit.pin:null});return;
 }
}
