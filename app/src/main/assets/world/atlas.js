'use strict';
// Pixel coordinates refer to the unmodified Russian 1536 × 1265 map (1.4.4).
// These are visual fits, not a collision or height map. In the inset BOTH axes reverse.
const Atlas=(()=>{
 const width=1536,height=1265;
 const frames=[
  {name:'Запределье',origin:[546,927],scale:.725,box:[45,88,978,1225]},
  {name:'Стеклянная пустыня',origin:[1226,380],scale:-.722,box:[1030,133,1450,1070]}
 ];
 const frame=r=>Number.isInteger(r)?frames[r]:null;
 const inside=([x,y],f)=>x>=f.box[0]&&x<=f.box[2]&&y>=f.box[1]&&y<=f.box[3];
 function pixel([x,,z],r){
  const f=frame(r);
  if(!f)return null;
  let p=[f.origin[0]+x*f.scale,f.origin[1]-z*f.scale];
  return inside(p,f)?p:null;
 }
 // Never assign a height, borrow the player's region or silently snap to land.
 function point(p){
  let region=frames.findIndex(f=>inside(p,f));
  if(region<0)return null;
  let {origin,scale}=frames[region];
  return {region,xyz:[(p[0]-origin[0])/scale,null,(origin[1]-p[1])/scale],source:'pin'}
 }
 // The first two are actual SRPL positions. Trial destinations use flat clusters
 // of objects in a mobile test save plus headroom. Landmarks have no invented Y.
 const places=[
  {name:'Ранчо',short:'Дом',xyz:[97.3863754272461,12.329999923706055,-117.85253143310547],dir:[-0,8.366496086120605,0],source:'player',icon:'home',color:'#ffca69'},
  {name:'Лаборатория',short:'Лаба',xyz:[190.50746154785156,15.132999420166016,-308.5113525390625],dir:[-0,325.3788146972656,0],source:'player',icon:'lab',color:'#a9eaff'},
  {name:'Сухой риф',xyz:[-86,7,149],color:'#ff9d67'},
  {name:'Мшистый покров',xyz:[-238,2.4,410],color:'#7ae18b'},
  {name:'Индиговый карьер',short:'Карьер',xyz:[241,3,323],color:'#b6a2ff'},
  {name:'Древние руины',short:'Руины',xyz:[136,5,626],color:'#ffeb99'},
  {name:'Стеклянная пустыня',short:'Пустыня',xyz:[100,1027.5,630],region:1,color:'#ffc289'},
  {name:'Кольцевой остров',short:'Остров',xyz:[-580,6.8,-196],color:'#ff97a8'},
  {name:'Заросли',xyz:[-47,16,-149],color:'#90dbad'},
  {name:'Грот',xyz:[248,11,-139],color:'#a7aeff'},
  {name:'Доки',xy:[469,1137],color:'#78d6ff'},
  {name:'Пепельный остров',short:'Пепельный',xy:[862,394],color:'#d8a9ff'},
  {name:'Портал в пустыню',short:'Портал',xy:[586,128],icon:'target',color:'#84ffec'},
  {name:'Вход в пустыню',short:'Вход',xy:[1149,1014],icon:'target',color:'#84ffec'},
  {name:'Северные руины пустыни',short:'Руины',xy:[1205,277],icon:'ranch',color:'#ffb2b7'}
 ].map((place,id)=>{
  let p=place.xy?point(place.xy):{region:0,source:'trial'};
  return {id,icon:'pin',...p,...place}
 });
 function canFly(m){return !!m&&Array.isArray(m.xyz)&&m.xyz.length===3&&m.xyz.every(Number.isFinite)}
 // A nearby jump always uses the candidate's full XYZ, never its height at another XZ.
 function nearest(spot,marks,advanced){
  if(spot.region==null)return null;
  let best=null;
  function consider(m,id,base){
   if(m.region!==spot.region||!canFly(m))return;
   if(!advanced&&['trial','manual'].includes(m.source))return;
   let d=Math.hypot(m.xyz[0]-spot.xyz[0],m.xyz[2]-spot.xyz[2]);
   if(Number.isFinite(d)&&(!best||d<best.d))best={m,id,base,d}
  }
  marks.forEach((m,i)=>consider(m,i,false));places.forEach((m,i)=>consider(m,i,true));
  return best
 }
 function description(m){
  if(!canFly(m))return 'Ориентир · высота неизвестна';
  if(m.source==='trial')return 'Опытная точка · высота оценена';
  if(m.source==='manual')return 'Координаты заданы вручную';
  if(m.source==='player')return 'Позиция игрока из тестового мира';
  return 'Сохранённая позиция'
 }
 // Label proximity only. A nearby building need not be in the same room.
 function nearby([x,,z],region){
  let nearest=null,d=Infinity;
  for(const p of places){
   if(p.region!==region)continue;
   const delta=Math.hypot(p.xyz[0]-x,p.xyz[2]-z);
   if(delta<d){nearest=p;d=delta}
  }
  return nearest&&d<180?nearest.name+' · ≈ '+Math.round(d)+' м':frame(region)?.name||'Вне основной карты'
 }
 return {nearby,width,height,frames,frame,pixel,point,places,canFly,nearest,description}
})();
if(typeof module!=='undefined')module.exports=Atlas;
