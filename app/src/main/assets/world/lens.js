'use strict';
// State shared by the map, the ranch and the object browser. Derived rows are
// discarded when the save, the patch set or either calibration changes.
const Lens=(()=>{
 let cache=null,state,selected=null,includeHints=true,plotType='all',visiblePlots=[];
 const categories=[['all','Всё'],['plots','Участки'],['actors','Объекты'],['slime','Слаймы'],['largo','Ларго'],['food','Еда'],['plort','Плорты'],['other','Прочие'],['marks','Метки'],['places','Места']];
 const empty=()=>({q:'',kind:'all',area:'all',page:0});
 function reset(){
  cache=null;state=empty();selected=null;includeHints=true;plotType='all';visiblePlots=[]
 }
 function index(){
  if(!cache||cache.w!==w||cache.changes!==changes||cache.cal!==calibrations){
   cache={w,changes,cal:calibrations,table:WorldIndex.build(w,changes,mapPixel,itemName)}
  }
  return cache.table
 }
 function plots(){
  const personal=FarmUI.layout(),hints=FarmUI.hints();
  return w.plots.map((p,i)=>{
   const b=personal[p.id],h=b?null:hints[p.id],m=b?.xyz?b:h;
   const source=b?.xyz?'Личный центр':h?.method==='crop'?'≈ По урожаю':h?'≈ По справочному миру':'Без координат';
   const zone=b?.zone||h?.zone,area=zone?FarmUI.zoneName(zone):'';
   return {i,p,b,h,m,area,source}
  })
 }
 function siteRow(t){
  return line('plot',FarmUI.siteName(t.i),[t.area,t.source].filter(Boolean).join(' · '),'ranch',t.i)
 }
 function panel(){
  visiblePlots=[];
  if(layer!=='plots')return '';
  const list=plots(),types=Array.from(new Set(list.map(t=>t.p.type))).sort((a,b)=>a-b);
  visiblePlots=list.filter(t=>t.m&&(!t.h||includeHints)&&(plotType==='all'||+plotType===t.p.type));
  const active=visiblePlots.find(t=>t.i===selected);
  if(!active)selected=null;
  return (active?siteRow(active):'')+
   split(text('Ферма · '+visiblePlots.length+' из '+list.length,'Квадрат — центр, ромб — ориентир'),btn('lensFind','Список','mini tone','plots'))+
   chips('lensType',[['all','Все'],...types.map(t=>[''+t,t===1?'Свободные':Farm.names[t]||'Тип '+t])],plotType)+
   sw('lensHints','Показывать ориентиры','Примерные точки без привязки животных',includeHints)
 }
 function draw(ctx,camera,visible,scale){
  const onScreen=[];
  for(const t of visiblePlots){
   const pt=camera(t.m.xyz,t.m.region);
   if(visible(pt))onScreen.push({pt,plot:t.i,hint:!!t.h,color:FarmUI.colors[t.p.type]||'#bac9dc'})
  }
  onScreen.sort((a,b)=>Number(a.plot===selected)-Number(b.plot===selected));
  ctx.save();
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 11px SRNunito, sans-serif';
  for(const {pt:[x,y],plot:i,hint,color} of onScreen){
   const r=i===selected?15:scale>=1.8?12:scale>=1?7:4;
   ctx.save();ctx.translate(x,y);
   if(i===selected){
    ctx.lineWidth=5;ctx.strokeStyle='#04121d';ctx.beginPath();ctx.arc(0,0,r+4,0,Math.PI*2);ctx.stroke();
    ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.stroke()
   }
   ctx.save();if(hint)ctx.rotate(Math.PI/4);
   const v=hint?r*.79:r;
   ctx.beginPath();
   if(ctx.roundRect)ctx.roundRect(-v,-v,2*v,2*v,Math.min(v/2,4));else ctx.rect(-v,-v,2*v,2*v);
   ctx.lineWidth=2;ctx.strokeStyle='#101b28';ctx.fillStyle=color;ctx.fill();ctx.stroke();ctx.restore();
   if(r>9){ctx.fillStyle='#101b28';ctx.fillText(String(i+1),0,.8)}
   ctx.restore()
  }
  ctx.restore();
  return onScreen
 }
 function findFarm(){
  mode=atlasError?'coords':'atlas';focusId=null;selected=null;viewRegion=0;layer='plots';
  viewport=null;close();
  if(page==='map')render(true);else changePage('map');
  const c=$('canvas'),s=Math.min(c.clientWidth/339,c.clientHeight/259);
  if(mode==='atlas')recenter(mapPixel([94,0,-184],0),s);else recenter([94,184],s*.725);
  redraw()
 }
 function showPlot(i){
  const t=plots()[i];
  if(!t?.m)return plotSheet(i);
  if(t.h)includeHints=true;
  if(plotType!=='all'&&t.p.type!==+plotType)plotType='all';
  const point=atlasError?null:mapPixel(t.m.xyz,t.m.region);
  mode=point?'atlas':'coords';layer='plots';selected=i;focusId=null;viewRegion=t.m.region;
  close();viewport=null;
  if(page==='map')render();else changePage('map');
  recenter(point||worldXY(t.m.xyz),Math.max(3,$('canvas').clientWidth/(point?58:80)));redraw()
 }
 function searchHeader(){
  const regions=new Set([0,1,...index().actors.map(x=>x.region),...markList.map(m=>m.region)]);
  const list=[['all','Везде'],['atlas','На карте'],['off','Без карты'],...Array.from(regions).filter(Number.isInteger).map(n=>[''+n,Atlas.frame(n)?.name||'Регион '+n])];
  $('lensControls').innerHTML=chips('lensKind',categories,state.kind)+chips('lensArea',list,state.area);
  for(const c of $('lensControls').querySelectorAll('.chips')){
   const el=c.querySelector('.selected');if(el)c.scrollLeft=Math.max(0,el.offsetLeft-c.offsetLeft-c.offsetWidth/2+el.offsetWidth/2)
  }
 }
 function nearby(rows){
  state={...empty(),kind:'actors',ids:new Set(rows.map(t=>t.actor).filter(Number.isInteger))};
  return show()
 }
 function show(scope){
  if(scope)state={...empty(),kind:scope};
  sheet('lens','Поиск на карте',search('lensSearch','Название, место или #номер')+
   '<div class="stack" id="lensControls"></div><div class="stack" id="lensResults"></div>');
  $('lensSearch').value=state.q;searchHeader();results()
 }
 function results(){
  if(!$('lensResults'))return;
  const {kind,area,q}=state,terms=WorldIndex.norm(q),items=[];
  const match=(s,id)=>terms.every(t=>/^[#№]\d+$/.test(t)?id===+t.slice(1):WorldIndex.words(s).includes(t));
  const include=m=>area==='all'||(area==='atlas'||area==='off'?!!(m&&mapPixel(m.xyz,m.region))===(area==='atlas'):m?.region===+area);
  if(kind==='all'||kind==='plots'){
   for(const t of plots()){
    const {p,i,m,area:zone,source}=t;
    if(!include(m))continue;
    const label=FarmUI.siteName(i),crop=p.type===4?FarmUI.cropName(Farm.crop(w,changes,p)):'';
    if(match([label,Farm.names[p.type],zone,p.id,source,crop,...Farm.stock(w,changes,p).map(s=>itemName(s[0]))].join(' '),i+1))
     items.push(()=>m?row(line('lensSite',label,[zone,crop,source].filter(Boolean).join(' · '),'map',i),ib('plot','gear','Открыть участок',i)):siteRow(t))
   }
  }
  for(const key of ['marks','places'])if(kind==='all'||kind===key){
   const base=key==='places',rows=base?Atlas.places.map(m=>destination(m.id)):markList;
   rows.forEach((m,i)=>{
    if(!include(m)||!match([m.name,m.short,regionTitle(m.region)].join(' '),i+1))return;
    items.push(()=>row(line(base?'findPlace':'findMark',m.name,(base?'Место':'Метка')+' · '+regionTitle(m.region),'pin',i),ib(base?'place':'mark','dots','Подробнее',i)))
   })
  }
  if(!['plots','marks','places'].includes(kind)){
   const list=index().search(q,{kind:kind==='actors'?'all':kind,region:/^\d+$/.test(area)?+area:null,mapOnly:area==='atlas',unmapped:area==='off'});
   for(const t of list)if(!state.ids||state.ids.has(t.id))items.push(()=>{
    const where=t.point?Atlas.nearby(t.xyz,t.region):'Схема · регион '+(t.region??'?');
    return row(btn('showActor',pic(t.type)+text(t.label,(prefs.technical?'№'+t.id+' · ':'')+where+(Number.isFinite(t.distance)?' · '+fmt(t.distance)+' м':''))+ico('map'),'line',t.id),
      ib('actor','gear','Открыть объект',t.id))
   })
  }
  const size=20,count=Math.ceil(items.length/size);
  state.page=Math.max(0,Math.min(count-1,state.page));
  const tabs=split(btn('lensPage','←','mini',-1,state.page?'':'disabled'),hint(items.length+' шт. · '+(state.page+1)+' / '+Math.max(1,count)),btn('lensPage','→','mini',1,state.page+1<count?'':'disabled'));
  $('lensResults').innerHTML=(q||kind!=='all'||area!=='all'||state.page?split(hint(state.ids?'Вокруг точки · '+items.length:count>1?'Фильтры поиска':'Найдено · '+items.length),btn('lensClear','Сбросить','mini')):'')+
   (count>1?tabs:'')+log(items.slice(state.page*size,(state.page+1)*size).map(fn=>fn()).join(''))+(count>1?tabs:'')
 }
 function input(){state.q=$('lensSearch').value;state.page=0;results()}
 function action(a,id){
  switch(a){
   case 'lensFind':return show(id);
   case 'lensKind':state.kind=id;state.page=0;delete state.ids;searchHeader();return results();
   case 'lensNear':return nearby(edit.nearby);
   case 'lensArea':state.area=id;state.page=0;searchHeader();return results();
   case 'lensClear':state=empty();return show();
   case 'lensPage':state.page+=+id;$('sheet').scrollTop=0;return results();
   case 'lensSite':return showPlot(+id);
   case 'lensFarm':return findFarm();
   case 'lensHints':includeHints=!includeHints;return render(true);
   case 'lensType':plotType=id;return render(true)
  }
 }
 return {reset,index,panel,draw,findFarm,action,input,siteRow,plots,focus:()=>selected}
})();
