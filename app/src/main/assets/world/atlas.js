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
 // Similarity in bitmap pixels. The two regional frames, including their
 // opposite directions, are applied first. The exact inverse is used for taps.
 function calibration(region,samples=[],shift=[0,0]){
  const f=frame(region);
  if(!f||!Array.isArray(samples)||samples.length>12)throw Error('Неверные точки калибровки');
  const good=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
  if(!good(shift)||Math.hypot(...shift)>35.001)throw Error('Слишком большой сдвиг карты');
  const rows=samples.map(m=>{
   const from=m&&canFly(m)&&m.region===region?pixel(m.xyz,region):null,to=m?.pixel;
   if(!from||!good(to)||!inside(to,f)||Math.hypot(to[0]-from[0],to[1]-from[1])>35.001)
    throw Error('Привязка вне области карты или слишком далеко от позиции игрока');
   return [...from,...to]
  });
  let a=1,b=0,[dx,dy]=shift;
  if(rows.length){
   const mean=[0,1,2,3].map(i=>rows.reduce((s,p)=>s+p[i],0)/rows.length);
   const [x,y,u,v]=mean;
   if(rows.length>1){
    let denom=0,real=0,imag=0,span=0;
    for(let [px,py,tx,ty] of rows){
     const X=px-x,Y=py-y,U=tx-u,V=ty-v;
     denom+=X*X+Y*Y;real+=X*U+Y*V;imag+=X*V-Y*U;
     span=Math.max(span,Math.hypot(X,Y))
    }
    if(span<35)throw Error('Нужны более далёкие ориентиры. Выбери позицию в другой части этого региона.');
    a=real/denom;b=imag/denom;
    if(Math.hypot(a-1,b)>.08)throw Error('Точки слишком сильно меняют масштаб или поворот. Проверь привязки.');
   }
   dx=u-a*x+b*y;dy=v-b*x-a*y
  }
  const norm=a*a+b*b,to=([x,y])=>[a*x-b*y+dx,b*x+a*y+dy];
  const from=([x,y])=>[(a*(x-dx)+b*(y-dy))/norm,(a*(y-dy)-b*(x-dx))/norm];
  const errors=rows.map(([x,y,u,v])=>{let [i,j]=to([x,y]);return Math.hypot(i-u,j-v)});
  if(errors.some(d=>d>8))throw Error('Ориентиры расходятся больше чем на 8 пикселей. Проверь место прицела.');
  return {to,from,errors,angle:Math.atan2(b,a),scale:Math.sqrt(norm),count:rows.length}
 }
 function calibratedPixel(xyz,r,models){
  const p=pixel(xyz,r);
  if(!p)return null;
  const q=models[r]?models[r].to(p):p;
  return inside(q,frame(r))?q:null
 }
 function calibratedPoint(pt,models){
  const raw=point(pt);if(!raw)return null;
  const m=models[raw.region];
  if(!m)return raw;
  const back=point(m.from(pt));
  return back?.region===raw.region?back:null
 }
 // Two SRPL positions, two user-tested mobile points, local clusters and
 // named PC landmarks. See docs/ATLAS.md for source and confidence.
 const places=[
  {name:'Ранчо',short:'Дом',xyz:[97.3863754272461,12.329999923706055,-117.85253143310547],dir:[-0,8.366496086120605,0],source:'player',icon:'home',color:'#ffca69'},
  {name:'Лаборатория',short:'Лаба',xyz:[190.50746154785156,15.132999420166016,-308.5113525390625],dir:[-0,325.3788146972656,0],source:'player',icon:'lab',color:'#a9eaff'},
  {name:'Сухой риф',xyz:[-86,7,149],color:'#ff9d67'},
  {name:'Мшистый покров',xyz:[-238,2.4,410],color:'#7ae18b'},
  {name:'Индиговый карьер',short:'Карьер',xyz:[239.8,12.1,300.6],dir:[0,273.6,0],pc:true,color:'#b6a2ff'},
  {name:'Древние руины',short:'Руины',xyz:[136,5,626],color:'#ffeb99'},
  {name:'Стеклянная пустыня',short:'Пустыня',xyz:[100,1027.5,630],region:1,color:'#ffc289'},
  {name:'Кольцевой остров',short:'Остров',xyz:[-580,6.8,-196],color:'#ff97a8'},
  {name:'Заросли',xyz:[-47,16,-149],tested:true,color:'#90dbad'},
  {name:'Грот',xyz:[248,11,-139],tested:true,color:'#a7aeff'},
  {name:'Доки',xyz:[-87.5,-1.1,-257.9],dir:[0,217,0],pc:true,color:'#78d6ff'},
  {name:'Пепельный остров',short:'Пепельный',xyz:[380.5,-4.2,636.7],dir:[0,28.6,0],pc:true,color:'#d8a9ff'},
  {name:'Портал в пустыню',short:'Портал',xyz:[60,-4.5,1047],dir:[0,0,0],pc:true,icon:'target',color:'#84ffec'},
  {name:'Вход в пустыню',short:'Вход',xyz:[118.8,1065.9,780.7],dir:[0,180,0],region:1,pc:true,icon:'target',color:'#84ffec'},
  {name:'Северные руины пустыни',short:'Руины',xyz:[38.3,1003.8,-157.3],dir:[0,180,0],region:1,pc:true,icon:'ranch',color:'#ffb2b7'}
 ].map((place,id)=>{
  return {id,icon:'pin',region:0,source:'trial',...place}
 });
 // Optional named waypoints observed on PC with nearby mobile samples on the same level.
 // They do not replace previously shipped locations or personal positions.
 const approaches={
  2:{name:'Сухой риф · начало',xyz:[-5.7,11.9,42.1],dir:[0,54.1,0]},
  3:{name:'Мшистый покров · поляна',xyz:[-295.1,.4,395.5],dir:[0,0,0]},
  7:{name:'Кольцевой остров · берег',xyz:[-523.4,-2,-134.7],dir:[0,240.9,0]}
 };
 for(const p of Object.values(approaches))Object.assign(p,{source:'trial',region:0,pc:true});
 function canFly(m){return !!m&&Array.isArray(m.xyz)&&m.xyz.length===3&&m.xyz.every(Number.isFinite)}
 // Rounded 16 m cells with multiple object samples from the mobile test world.
 const reference=[[0,-560,-192,6],[0,-608,-240,-2],[0,112,160,0],[1,48,656,1058],[0,-272,240,5],[0,128,368,15],[0,-256,128,0],[0,208,-288,15],[0,-80,400,-3],[0,384,144,6],[0,368,160,2],[0,-272,-64,4],[0,-560,-208,5],[0,384,160,-3],[0,112,-144,16],[0,64,-96,13],[0,160,864,31],[0,144,160,4],[0,128,656,21],[0,-32,720,-1],[0,-16,704,-1],[0,80,592,21],[0,-32,688,15],[0,64,880,-4],[0,80,864,25],[0,-528,-144,-2],[0,112,784,47],[0,-288,560,5],[0,-160,752,-2],[0,-16,-160,13],[0,48,624,21],[0,-576,-192,5],[0,48,592,22],[0,-224,432,6],[0,-128,448,13],[0,128,-96,13],[1,0,496,1035],[0,-64,-160,13],[0,-80,-176,14],[0,64,576,21],[1,-48,208,1013],[0,496,176,-4],[0,-336,416,4],[0,304,352,17],[0,128,-112,13],[0,336,368,12],[0,32,592,22],[0,384,128,6],[0,512,208,-1],[0,-336,400,1],[0,240,272,2],[0,-80,160,5],[0,240,320,1],[0,384,384,3],[0,-192,672,10],[0,16,0,8],[0,-576,-224,16],[0,-240,416,1],[0,80,672,-5],[0,368,384,1],[0,128,208,0],[0,176,-256,15],[0,112,368,15],[0,112,-96,13],[0,368,144,6],[0,-544,-160,4],[0,208,-272,15],[0,144,864,22],[0,-240,144,4],[0,128,32,20],[0,144,32,20],[0,-176,752,2],[0,-240,400,1],[0,144,176,2],[0,-272,128,0],[0,-224,128,0],[0,192,-256,15],[0,-608,-160,-4],[0,112,32,10],[0,-32,-128,13],[0,352,192,14],[0,208,304,3],[0,-400,400,1],[0,256,64,14],[1,112,640,1027],[0,-112,-96,-1],[0,-416,624,6],[0,272,64,14],[0,128,-160,15],[0,-272,432,4],[0,-32,128,2],[0,64,-112,13],[0,96,-144,17],[0,224,304,3],[0,-240,-96,5],[1,32,592,1027],[0,-240,64,-3],[0,128,16,10],[0,-256,576,2],[0,128,176,2],[0,176,48,15],[0,-128,128,1],[0,-208,784,3],[0,384,352,1],[0,-464,608,11],[0,272,-128,8],[0,352,176,10],[0,-80,144,5],[0,400,368,1],[0,-336,384,1],[0,-208,672,7],[0,-224,-160,-3],[0,-128,144,1],[0,496,208,-5],[0,-144,432,-1],[0,320,368,8],[0,288,384,8],[0,-256,144,1],[0,0,80,5],[0,176,-272,15],[0,192,-272,15],[0,-544,-256,1],[0,384,368,1],[0,-240,576,2],[0,128,160,5],[1,96,640,1025],[0,128,192,1],[0,144,208,0],[0,208,288,4],[0,-272,144,0],[0,80,-144,17],[0,400,176,-3],[0,400,224,-1],[0,-288,368,2],[0,-32,-176,13],[0,160,208,2],[0,288,352,6],[0,368,176,-3],[0,352,144,-3],[0,368,128,2],[0,336,176,10],[0,160,192,1],[0,416,240,-1],[0,400,160,6],[0,496,144,-5],[0,496,192,-5],[0,512,192,-2],[0,400,240,-1],[0,448,400,0],[0,-240,-48,3],[0,480,160,3],[0,48,672,-6],[0,176,848,31],[0,-112,128,1],[0,192,864,7],[0,-224,-128,1],[1,48,640,1058],[0,272,-112,8],[0,-32,144,1],[0,-400,592,7],[0,-336,448,15],[0,-192,768,-2],[1,128,624,1026],[0,-560,-240,5],[0,32,0,8],[0,96,160,0],[0,-240,48,1],[0,112,-112,14],[0,208,-256,16],[0,-416,608,7],[0,-448,624,8],[0,320,288,1],[0,368,368,0],[0,256,272,15],[0,64,560,22],[0,256,288,13],[0,240,288,2],[0,512,176,-4],[0,192,352,13],[0,240,304,12],[0,208,320,2],[0,384,224,-1],[0,0,48,12],[0,48,880,-4],[0,-624,-224,-2],[0,-80,432,12],[0,-448,608,7],[0,-176,-144,0],[0,-16,0,11],[0,192,-288,16],[0,-64,416,-3],[0,-256,-48,3],[0,-256,32,6],[0,-96,112,8],[0,-240,32,9],[0,-16,80,5],[0,-560,-144,-2],[0,80,624,21],[0,-384,384,2],[0,160,48,15],[0,-416,400,9],[0,64,592,22],[0,-160,416,10],[0,-240,672,7],[1,-64,640,1026],[1,-48,624,1026],[0,-304,400,1],[0,-416,368,0],[0,112,-160,15],[0,128,-144,15],[0,-288,576,-3],[0,0,96,5],[0,-320,368,1],[0,144,672,-1],[0,-592,-208,5],[0,-592,-240,4],[0,-304,384,1],[0,112,48,10],[0,-416,416,1],[0,-416,432,1],[0,-400,416,2],[0,-400,384,1],[0,-448,576,5],[0,-304,576,-3],[0,-320,464,12],[0,-272,592,1],[0,-160,400,8],[0,-96,160,6],[0,-464,624,8],[0,16,48,12],[0,-64,400,10],[0,-304,464,12],[0,-192,816,7],[0,48,352,-6],[0,-128,416,4],[0,-416,384,0],[0,-160,800,10],[0,-368,896,-4],[0,-432,896,-3],[0,-432,640,7],[1,96,624,1026],[0,-480,592,12],[0,-192,688,8],[0,-80,-144,12],[0,-224,672,24],[0,-496,624,7],[1,-48,592,1021],[0,-336,816,8],[0,-320,832,6],[0,-480,624,7],[0,-368,816,-3],[0,-368,752,-3],[0,-160,448,1],[0,64,656,-4],[0,-160,432,-1],[0,-64,384,17],[0,-240,128,0],[0,0,-16,-4],[0,-592,-176,6],[0,208,32,1],[0,-16,32,13],[0,-32,704,-1],[0,-48,208,0],[0,32,48,12],[1,-64,624,1026],[0,64,848,10],[0,48,848,-4],[0,-96,16,2],[0,-224,64,-4],[0,-112,144,1],[0,144,192,-1],[0,-592,-192,5],[0,-208,416,6],[0,-544,-240,13],[0,-528,-272,-3],[0,-576,-208,6],[0,128,688,-1],[0,-576,-128,9],[0,16,656,21],[0,48,720,20],[0,112,752,7],[0,-272,-16,3],[0,-64,-176,14],[0,-624,-208,-2],[0,-480,-192,17],[0,-560,-224,6],[0,64,624,21],[0,-496,-208,37],[0,-16,672,21],[0,0,704,21],[0,128,624,3],[0,-208,-176,2],[0,-272,-32,3],[0,-16,-176,13],[0,-32,-144,13],[0,-256,-64,5],[0,-528,-288,-2],[0,-240,688,9],[1,-48,640,1023],[0,80,752,5],[0,-544,-144,-2],[0,80,768,4],[1,-32,640,1021],[0,48,576,8],[1,112,624,1026],[0,-560,-160,3],[0,-48,384,5],[0,-240,-64,4],[0,176,640,21],[0,-48,416,6],[1,112,448,1025],[1,-16,496,1025],[0,-608,-208,-3],[0,96,656,20],[1,-144,480,1016],[0,160,688,20],[0,48,784,22],[0,144,624,4],[1,-192,400,1024],[1,160,608,1025],[0,128,720,0],[0,64,640,3],[0,-192,-144,0],[0,32,576,22],[0,160,832,21],[0,128,736,1],[0,112,736,15],[0,80,784,21],[0,112,768,2],[0,0,672,3],[0,64,864,-5],[0,-480,-208,16],[0,64,688,0],[0,-608,-128,5],[0,176,832,13],[0,80,640,21],[0,128,640,3],[0,32,704,21],[1,-64,592,1021],[0,48,832,-4],[0,-16,720,-1],[0,64,832,-3],[0,16,704,21],[0,112,640,20],[0,80,880,25],[0,96,704,0],[0,16,672,21],[0,192,848,7],[1,128,448,1025],[0,160,672,-1],[0,32,688,21],[0,48,560,8],[0,32,624,35],[0,112,656,21],[0,48,864,-3],[0,64,816,25],[0,48,768,22],[1,-208,416,1031],[0,96,768,3],[0,-32,640,19],[0,32,656,21],[1,-32,624,1021],[0,112,720,5],[0,-32,656,19],[0,96,752,7],[0,96,688,0],[0,32,880,10],[0,192,832,14],[1,-16,512,1035],[0,-96,144,5],[0,-400,608,14],[1,-64,464,1025],[0,-32,-160,12],[1,96,592,1025],[0,32,-16,8],[1,-192,416,1021],[0,48,16,20],[0,176,864,22],[0,-80,416,-3],[0,-256,464,6],[1,-160,496,1004],[1,0,512,1035],[1,0,480,1025],[1,-176,480,1004],[1,48,272,997],[1,-128,496,1017],[0,-112,-16,7],[0,16,96,8],[1,-192,384,1021],[1,-128,480,1017],[1,-144,464,1016],[0,-208,448,6],[1,-16,400,1026],[1,128,432,1025],[1,-64,384,1027],[1,-128,512,1016],[1,-160,480,1016],[0,256,-128,10],[1,-144,512,1016],[1,-176,496,1004],[1,-32,480,1029],[1,112,432,1025],[1,48,288,997],[1,96,432,1026],[1,-16,480,1026],[1,64,352,1021],[1,96,448,1026],[1,64,272,996],[1,-80,240,1015],[1,80,336,1019],[1,80,448,1026],[1,80,288,996],[1,-144,208,1014],[1,32,272,996],[1,-128,256,1028],[1,-32,208,1014],[1,-80,160,1011],[1,-128,224,1019],[1,-48,224,1014],[1,-144,192,1013],[1,-96,160,1031],[1,-16,224,1017],[1,-48,240,1014],[1,-32,144,1014],[1,-32,256,1014],[1,-64,256,1015],[1,-128,208,1013],[1,-32,224,1015],[1,-64,128,1012],[1,-80,112,1004],[1,-64,160,1011],[1,-48,80,998],[1,-48,144,1011],[1,-96,128,1015],[1,-48,128,1039],[1,-64,112,1003],[1,-64,96,1001],[1,-128,176,1013],[1,-48,160,1013],[1,64,-128,1004],[1,-128,192,1014],[1,48,-128,1004],[1,32,-64,1018],[1,-224,304,1006],[1,-144,256,1028],[1,-144,224,1013],[1,-192,320,1007],[1,-224,288,1005],[1,-240,304,1006],[1,-192,288,1007],[1,-208,304,1023],[1,-192,304,1008],[1,-208,288,1023],[0,272,-160,10],[0,256,-144,11],[0,96,-160,18],[0,-48,-176,12],[0,-240,-112,1],[0,-256,-32,3],[0,272,-144,10],[0,-160,-128,4],[0,96,-96,13],[0,288,64,2],[0,400,32,9],[0,288,48,1],[0,384,0,2]];
 // X/Z always come from the tap. Only Y is inferred, in the same region.
 function landing(spot,actors=[],known=[]){
  if(!spot||!frame(spot.region)||!Array.isArray(spot.xyz)||spot.xyz.length!==3||!pixel(spot.xyz,spot.region))return null;
  if(canFly(spot))return spot;
  if(spot.xyz[1]!==null)return null;
  const [x,,z]=spot.xyz,r=spot.region,base=r===1?1000:0;
  const dist=p=>Math.hypot(p.xyz[0]-x,p.xyz[2]-z);
  const target=(y,method,rough=false)=>({...spot,xyz:[x,y,z],source:'trial',method,rough});
  const valid=p=>p.region===r&&canFly(p)&&p.xyz[1]>=base-15&&p.xyz[1]<=base+85;
  const saved=known.filter(valid).sort((a,b)=>dist(a)-dist(b))[0];
  if(saved&&dist(saved)<4)return target(saved.xyz[1]+(dist(saved)<.1?0:1),'По сохранённой позиции');
  const anchor=places.filter(valid).sort((a,b)=>dist(a)-dist(b))[0];
  if(anchor&&dist(anchor)<6)return target(anchor.xyz[1],'По отметке «'+anchor.name+'»',!!(anchor.rough||anchor.pc));
  // One sample per 5 m cell so a crowded corral cannot dominate the estimate.
  const cells=new Map();
  for(const a of actors){
   if(!valid(a))continue;
   const d=dist(a);if(d>48)continue;
   const key=Math.floor(a.xyz[0]/5)+','+Math.floor(a.xyz[2]/5);
   if(!cells.has(key)||cells.get(key).d>d)cells.set(key,{d,y:a.xyz[1]})
  }
  const local=[...cells.values()].sort((a,b)=>a.d-b.d).slice(0,12);
  if(local.length>=3&&local[0].d<=25){
   let best=[],score=0;
   for(const a of local){
    const group=local.filter(b=>Math.abs(a.y-b.y)<=3);
    const weight=group.reduce((v,b)=>v+1/(5+b.d),0);
    if(weight>score){best=group;score=weight}
   }
   if(best.length>=3&&best[0].d<=25){
    const ys=best.map(a=>a.y).sort((a,b)=>a-b);
    return target(ys[Math.floor(ys.length*.65)]+3,'По объектам вокруг метки · '+ys.length+' участков',best.length*2<=local.length||best[0].d>15)
   }
  }
  const grid=reference.filter(([region,u,v])=>region===r&&Math.hypot(u-x,v-z)<=40)
    .sort((a,b)=>Math.hypot(a[1]-x,a[2]-z)-Math.hypot(b[1]-x,b[2]-z)).slice(0,5);
  if(grid.length>=2){
   const heights=grid.map(row=>row[3]).sort((a,b)=>a-b);
   return target(heights[Math.floor(heights.length*.6)]+4,'По сетке высот тестового мира',true)
  }
  if(anchor&&dist(anchor)<=100)return target(anchor.xyz[1]+3,'Грубая оценка по высоте локации',true);
  return null
 }
 // Separate well populated height bands instead of averaging two floors.
 // Multiple actors in the same tiny footprint count as one measurement per band.
 function levels(spot,actors=[]){
  if(!spot||!frame(spot.region)||!Array.isArray(spot.xyz)||!pixel(spot.xyz,spot.region))return [];
  const [x,,z]=spot.xyz,base=spot.region===1?1000:0;
  let samples=[];
  for(const o of actors){
   if(o.region!==spot.region||!canFly(o))continue;
   const [u,y,v]=o.xyz,d=Math.hypot(u-x,v-z);
   if(d<=13&&y>=base-15&&y<=base+85)samples.push({d,y,cell:Math.round(u/2)+','+Math.round(v/2)})
  }
  const bands=[];
  for(const sample of samples.sort((a,b)=>a.y-b.y)){
   let band=bands[bands.length-1];
   if(!band||sample.y-band.low>3){band={low:sample.y,cells:new Map()};bands.push(band)}
   if((band.cells.get(sample.cell)?.d??Infinity)>sample.d)band.cells.set(sample.cell,sample)
  }
  const options=[];
  for(const band of bands){
   const group=[...band.cells.values()];
   if(group.length<2||!group.some(s=>s.d<=8))continue;
   const y=group.map(s=>s.y).sort((a,b)=>a-b)[Math.floor(group.length*.65)]+2.5;
   if(options.length&&y-options[options.length-1].xyz[1]<5)continue;
   options.push({...spot,xyz:[x,y,z],source:'trial',rough:true,method:'Возможный уровень · '+group.length+' ориентиров'})
  }
  return options
 }
 function description(m){
  if(!canFly(m))return 'Метка на карте';
  if(m.bound)return 'Твоя позиция из сохранения';
  if(m.tested&&places.some(p=>p.tested&&p.region===m.region&&p.xyz.every((v,i)=>v===m.xyz[i])))return 'Проверено на телефоне владельца';
  if(m.pc)return 'Ориентир из ПК-версии · требуется проверка';
  if(m.method)return m.method;
  if(m.rough)return 'Примерная высота · мало данных';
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
 return {nearby,width,height,frames,frame,pixel,point,places,approaches,canFly,landing,levels,description,calibration,calibratedPixel,calibratedPoint}
})();
if(typeof module!=='undefined')module.exports=Atlas;
