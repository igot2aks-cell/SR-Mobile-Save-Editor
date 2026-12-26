'use strict';
// A plot's stable string id is a level asset. An actor id belongs to just one world.
// No inference from crop centres or nearby actors is ever used as a write target.
const Farm=((R,P)=>{
 const zones={ranch:'Главное ранчо',grotto:'Грот',overgrowth:'Заросли',lab:'Лаборатория',docks:'Доки',other:'Другая зона'};
 const poultry=[16,17,18,49,50,68,69,70,71,110,111];
 const names={1:'Свободный участок',2:'Загон',3:'Курятник',4:'Огород',5:'Силос',6:'Пруд',7:'Инсинератор'};
 const upgrades={1:'Высокие стены',2:'Музыкальная шкатулка',3:'Второй отсек',4:'Третий отсек',5:'Четвёртый отсек',6:'Питательная почва',7:'Разбрызгиватель',8:'Пугало',9:'Автокормушка',10:'Ускоритель',11:'Воздушная сетка',12:'Сборщик плортов',13:'Защита от солнца',14:'Зольный жёлоб',15:'Чудо-смесь',16:'Улучшенный огород',17:'Улучшенный курятник'};
 const upgrade=(type,n)=>type===3&&n===9?'Травяное покрытие':upgrades[n]||'Улучшение №'+n;
 const cropItem=id=>R.crops[id>11?id-11:id];
 const slotNames={plort:'Сборщик',food:'Кормушка',elder:'Пожилые птицы',storage:'Силос',read:'Особый слот'};
 const within=(a,b,r)=>Math.abs(a[1]-b[1])<=5&&Math.hypot(a[0]-b[0],a[2]-b[2])<=r;
 const validId=s=>typeof s==='string'&&/^plot\d{1,20}$/.test(s);
 const validPoint=m=>P.keys(m,['zone','xyz','region','radius'])&&Object.hasOwn(zones,m.zone)&&typeof m.zone==='string'&&
  (Object.keys(m).length===1||m.region===0&&P.vector(m.xyz,3,-10000,10000)&&Number.isInteger(m.radius)&&m.radius>=2&&m.radius<=9);
 function validLayout(v){
  if(v===null||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length>300)return false;
  const points=[];
  for(const [id,m] of Object.entries(v)){
   if(!validId(id)||!validPoint(m))return false;
   if(m.xyz){
    if(points.some(p=>within(p.xyz,m.xyz,p.radius+m.radius)))return false;
    points.push(m)
   }
  }
  return true
 }
 P.register('farmLayout',(v,world)=>world&&validLayout(v));
 function bind(layout,id,where){
  if(!validId(id)||!validLayout(layout))throw Error('Проверь привязки фермы');
  let next={...layout};if(where==null)delete next[id];else next[id]=where;
  if(!validLayout(next))throw Error('Проверь зону и координаты. Круги участков не должны пересекаться. Уменьши радиус или укажи другой центр.');
  return next
 }
 const val=(w,c,k)=>R.value(w,c,k);
 const kind=(w,c,o)=>w.fields['kind'+o.id]?val(w,c,'kind'+o.id):o.type;
 const actorPosition=(w,c,o)=>val(w,c,'obj'+o.id);
 const nearby=(w,c,m)=>!m?.xyz?[]:w.actors.filter(o=>m.region===o.region&&within(m.xyz,actorPosition(w,c,o),m.radius));
 const crop=(w,c,p)=>p.cropKey?val(w,c,p.cropKey):p.crop;
 const keys=p=>[p.key,...(p.cropKey?[p.cropKey]:[]),...p.slots.map(s=>s.key)];
 const dirty=(c,p)=>keys(p).some(k=>Object.hasOwn(c,k));
 const editable=(w,s)=>s.typ!=='read'&&(!w.fields[s.key].value[0]||R.contents[s.typ]?.includes(w.fields[s.key].value[0]));
 const stock=(w,c,p)=>p.slots.map(s=>val(w,c,s.key)).filter(([id])=>id);
 function move(w,c,layout,p,o){
  const m=layout[p.id];
  if(!validLayout(layout)||!m?.xyz||!w.plots.includes(p)||!w.actors.includes(o))throw Error('Нужна личная привязка центра участка');
  if(m.region!==o.region)throw Error('Объект в другом регионе');
  if(!accepts(p,kind(w,c,o)))throw Error('Этот объект нельзя переместить в постройку');
  const inside=nearby(w,c,m);
  if(inside.includes(o))throw Error('Объект уже рядом с центром');
  if(inside.some(it=>Math.hypot(...actorPosition(w,c,it).map((v,k)=>v-m.xyz[k]))<1))throw Error('Центр занят. Сначала освободи место.');
  return {['obj'+o.id]:m.xyz.slice()}
 }
 const accepts=(p,type)=>p.type===2?R.slimes.includes(type)&&![72,108].includes(type):p.type===3&&poultry.includes(type);
 // A position table keyed by SRV3 precedes the player. A planted garden can
 // contribute a row at its end. Corroborate every row with live produce, or
 // discard the entire match. A match remains a suggestion, never a binding.
 function gardenHints(w){
  const plots=w.plots.filter(p=>p.type===4&&p.crop);
  const rows=w.resourcePoints.slice(-plots.length);
  const result={};
  if(!plots.length||plots.length>60||rows.length!==plots.length)return {};
  for(let i=0;i<plots.length;i++){
   const p=plots[i],xyz=rows[i],item=cropItem(p.crop);
   if(!item||rows.some((v,j)=>j!==i&&within(v,xyz,12)))return {};
   const group=w.actors.filter(o=>o.region===0&&within(o.xyz,xyz,8)&&R.food.includes(o.type));
   const hits=group.filter(o=>o.type===item).length;
   if(hits<5||group.some(o=>o.type!==item&&!(item===88&&o.type===19)))return {};
   result[p.id]={xyz,region:0,radius:7,count:hits,item,method:'crop'}
  }
  return result
 }
 // These are reference observations from the two public fixtures, not a map
 // of every world. A hint is never persisted, used to assign an actor, or
 // accepted as a teleport target. Reference locations are tested by stable ID.
 const observations={
  plot0447595696:['lab',204.14,14.76,-281.97],plot0206229813:['ranch',64.34,12.26,-116],
  plot1924356083:['ranch',113.8,12.26,-99],plot1396469869:['overgrowth',-74.55,13.48,-171.58],
  plot1671111819:['ranch',130.8,14.22,-152],plot1585829687:['ranch',130.8,12.26,-116],
  plot1858116711:['lab',186.14,14.76,-263.97],plot2072834083:['grotto',268.1,8.05,-121.22],
  plot0359741256:['ranch',113.8,14.22,-152]
 };
 function hints(w){
  const cropMatch=gardenHints(w),out={};
  for(let p of w.plots){
   const ref=observations[p.id],m=cropMatch[p.id];
   if(m)out[p.id]={...m,zone:ref&&within(ref.slice(1),m.xyz,1)?ref[0]:null};
   else if(ref&&w.plots.length===41)out[p.id]={zone:ref[0],xyz:ref.slice(1),region:0,radius:7,method:'reference'}
  }
  return out
 }
 function changesBetween(before,after){
  if(before.version!==after.version||before.uid!==after.uid||before.name!==after.name)throw Error('Для поиска участка нужны две версии одного мира');
  if(!before.plots.length||before.plots.length!==after.plots.length)throw Error('Разный состав участков');
  const list=[];
  for(const p of after.plots){
   const prior=before.plots.find(x=>x.id===p.id);
   if(!prior)throw Error('Список ID участков не совпадает');
   const diff=[];
   if(prior.type!==p.type)diff.push('type');
   if(prior.crop!==p.crop)diff.push('crop');
   if(!R.same(prior.up.slice().sort(),p.up.slice().sort()))diff.push('up');
   if(!R.same(prior.groups,p.groups)||!R.same(prior.slots.map(s=>before.fields[s.key].value),p.slots.map(s=>after.fields[s.key].value)))diff.push('slots');
   if(diff.length)list.push({prior,p,diff})
  }
  return list
 }
 return {zones,poultry,names,upgrades,upgrade,cropItem,slotNames,within,validId,validPoint,validLayout,bind,kind,actorPosition,nearby,crop,keys,dirty,editable,stock,move,accepts,gardenHints,hints,changesBetween}
})(typeof module!=='undefined'?require('./engine'):Ranch,typeof module!=='undefined'?require('./portable'):Portable);
if(typeof module!=='undefined')module.exports=Farm;
