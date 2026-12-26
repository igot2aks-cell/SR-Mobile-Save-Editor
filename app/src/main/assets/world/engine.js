/* SRML World. Binary reader and typed patch planner for the mobile v12 archive. */
'use strict';
const Ranch = (() => {
 const slimes=[3,2,37,31,1,21,59,51,72,79,89,102,104,106,108];
 const plorts=[6,5,38,36,4,25,60,52,73,78,99,103,105,107,109,164,7,167];
 const food=[8,9,16,17,18,19,20,26,27,28,29,49,50,68,69,70,71,88,100,110,111,148,149,165];
 const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
 const raw=[...range(11000,11011),...range(11016,11019)];
 const resources=[...plorts.filter(x=>x!==167),...raw];
 const other=[...range(11012,11015),...range(12000,12012),12099,...range(14000,14037),...range(17000,17011)];
 const allowed=new Set([0,...slimes,...food,...plorts,...raw,...other]);
 const skills=[0,1,2,15,3,4,5,6,7,8,14,9,10,11,12,16,13,100,101,102];
 const gadgetIds=[...range(100,103),...range(110,113),...range(120,123),...range(200,210),...range(300,310),390,400,410,411,430,460,461,462,463,464,465,...range(500,510),...range(600,611),699,700,701,702,...range(11000,11003),...range(12000,12004),...range(13000,13004),...range(14000,14005),...range(15000,15007),...range(16000,16006),...range(17000,17005),...range(17100,17105),18000,18001,19000,19001,19002,19003,19005,19006,19007];
 // Mobile LandPlot.Upgrade. FEEDER (9) is shared by corral and coop.
 // 14 is ASH_TROUGH, never the corral feeder. See docs/FARM.md.
 const plotUp={2:[1,2,11,12,13,9],3:[1,9,10],4:[6,7,8],5:[3,4,5],7:[14]};
 const crops={1:8,2:9,3:19,4:20,5:26,6:27,7:28,8:29,9:88,10:100,11:148};
 const observedCrops=[1,2,4,5,8,9];
 const elders=[49,50];
 const contents={plort:plorts,food,elder:elders,storage:[...food,...plorts,...raw,...other],water:[48,113],read:[]};
 const bad=(ok,why='Неверная структура сохранения')=>{if(!ok)throw Error(why)};
 const int=(v,lo=0,hi=2147483647)=>{bad(Number.isInteger(v)&&v>=lo&&v<=hi,'Целое число от '+lo+' до '+hi);return v};
 const real=(v,lo,hi)=>{bad(Number.isFinite(v)&&v>=lo&&v<=hi,'Число от '+lo+' до '+hi);return v};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const tag=(s,v)=>String.fromCharCode(s.length)+s+String.fromCharCode(v,0,0,0,0,48);
 const bytes=(n,fn)=>{const a=new Uint8Array(n);fn(new DataView(a.buffer));return a};
 const I=n=>bytes(4,d=>d.setInt32(0,n,true));
 const F=n=>bytes(4,d=>d.setFloat32(0,n,true));
 const D=n=>bytes(8,d=>d.setFloat64(0,n,true));
 const vector=v=>bytes(12,d=>{bad(v.length===3);v.forEach((n,j)=>d.setFloat32(j*4,real(n,-10000,10000),true))});
 const list=v=>bytes(4+4*v.length,d=>{d.setInt32(0,v.length,true);v.forEach((n,j)=>d.setInt32(4+4*j,n,true))});
 const dict=v=>bytes(4+10*v.length,d=>{d.setInt32(0,v.length,true);v.forEach(([k,n],j)=>{d.setInt32(4+10*j,k,true);d.setInt32(8+10*j,n,true);d.setUint8(13+10*j,32)})});
 const join=chunks=>{let len=0;for(let c of chunks)len+=c.length;bad(len<=32*1024*1024,'Слишком большой файл');let out=new Uint8Array(len),i=0;for(let c of chunks){out.set(c,i);i+=c.length}return out};
 function binary(a){let s='';for(let j=0;j<a.length;j+=8192)s+=String.fromCharCode.apply(null,a.subarray(j,j+8192));return s}
 function un64(s){const t=atob(s),a=new Uint8Array(t.length);for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return a}
 function read(a){
  bad(a instanceof Uint8Array&&a.length>=128&&a.length<=32*1024*1024,'Неподходящий размер gamesave-sav');
  const b=binary(a),d=new DataView(a.buffer,a.byteOffset,a.byteLength);
  const fields=Object.create(null), warnings=[],world={a,fields,warnings,plots:[],doors:[],gordos:[],pods:[],actors:[],market:[],modes:[]};
  const u=p=>d.getInt32(p,true),f=p=>d.getFloat32(p,true),double=p=>d.getFloat64(p,true);
  const one=(name,v)=>{let t=tag(name,v),p=b.indexOf(t);bad(p>=0&&b.indexOf(t,p+1)<0,'Ожидался один блок '+name+' v'+v);return p};
  const make=(key,start,end,value,encode)=>{bad(!fields[key]&&start>=0&&end<=a.length&&start<=end,key);fields[key]={start,end,value,encode};return key};
  const scalar=(k,pos,min,max)=>make(k,pos,pos+4,u(pos),x=>I(int(x,min,max)));
  const coord=(k,pos)=>{let arr=[f(pos),f(pos+4),f(pos+8)];bad(arr.every(Number.isFinite),'Повреждены координаты');return make(k,pos,pos+12,arr,vector)};
  let p=0;
  function take(n){let z=p;p+=n;bad(n>=0&&p<=a.length);return z}
  function i(){return u(take(4))}
  function num(max=20000){return int(i(),0,max)}
  function at(s){bad(b.startsWith(s,p),'Неожиданная запись на позиции '+p);take(s.length)}
  function start(t,v){at(tag(t,v))}
  function end(){at('\x00@')}
  function pair(){at('\x00 ')}
  function str(){let n=0,s=0,x;do{x=a[take(1)];n+=(x&127)*2**s;s+=7;bad(s<=28)}while(x&128);let j=take(n);return new TextDecoder().decode(a.subarray(j,p))}
  function flag(){return int(a[take(1)],0,1)}
  function arr(){const n=num();return Array.from({length:n},()=>i())}
  function readList(key,choices,max=4096){
   let j=p,old=arr();bad(old.length<=max);
   make(key,j,p,old,v=>{bad(Array.isArray(v)&&v.length<=max&&new Set(v).size===v.length);
     bad(old.filter(n=>!choices.includes(n)).every(n=>v.includes(n)),'Нельзя убрать неизвестный ID');
     v.forEach(n=>bad(old.includes(n)||choices.includes(int(n)),'Неизвестный ID улучшения'));return list(v)});
   return old
  }
  function pairs(){let n=num(),v=[];for(let j=0;j<n;j++){let id=i(),value=i();pair();v.push([id,value])}return v}
  function bag(k,choices,max){
   let j=p,old=pairs();bad(new Set(old.map(x=>x[0])).size===old.length);
   make(k,j,p,old,v=>{bad(Array.isArray(v)&&new Set(v.map(x=>x[0])).size===v.length&&v.length<=5000);
    for(let [id,count] of v){if(choices.includes(id)){if(!old.some(t=>t[0]===id&&t[1]===count))int(count,0,max)}else bad(old.some(t=>t[0]===id&&t[1]===count),'Неизвестный ресурс')}
    for(let [id] of old)bad(v.some(t=>t[0]===id));return dict(v)});
   return old
  }
  function slot(k,type){
   start('SRAD',2);let j=p,id=i(),n=i();start('SRSED',2);let body=p;take(num(64)*8);let tail=p;end();end();
   const old=[id,n];if(!k)return;
   make(k,j,tail,old,v=>{
    bad(type!=='read','Назначение этого слота не подтверждено');
    bad(Array.isArray(v)&&v.length===2);int(v[0]);int(v[1],0,type==='pack'?999999:9999);bad((v[0]===0)===(v[1]===0),'Проверь количество в слоте');
    if(['food','plort','storage','elder'].includes(type))bad(!id||contents[type].includes(id),'Неизвестный предмет в хранилище. Слот защищён.');
    const allowedId=type==='pack'?allowed.has(v[0]):!v[0]||contents[type]?.includes(v[0]);
    bad(allowedId||v[0]===id,'Неверный тип предмета');
    return join([I(v[0]),I(v[1]),a.subarray(j+8,body),v[0]===id?a.subarray(body,tail):I(0)])
   })
  }
  const opts=(name,fn)=>{const before=new Set(Object.keys(fields));let prev=p;
   try{fn()}catch(e){for(let key of Object.keys(fields))if(!before.has(key))delete fields[key];warnings.push(name+' · '+e.message);p=prev}};
  start('SRGAME',12);world.uid=str();world.name=str();
  bad(b.endsWith('\x00@\x00@'),'Сохранение обрезано');start('SRGSUMM',4);world.version=str();
  bad(world.version==='1.1.1103','Сборка поддерживает сохранения 1.1.1103. Версия файла — '+world.version);
  take(8);const sumMoney=p;take(8);const sumTime=p;
  const w=one('SRW',22),player=one('SRPL',14),ranch=one('SRRANCH',7);
  bad(sumTime+8<w&&w<player&&player<ranch);
  p=player;start('SRPL',14);
  const base=p;
  scalar('hp',p,1,999999);scalar('energy',p+4,0,999999);scalar('rad',p+8,0,1000);
  scalar('cash',p+12,0,999999999);scalar('keys',p+16,0,999);
  take(24);str();take(8);
  start('SRV3',2);coord('position',p);take(12);end();start('SRV3',2);coord('facing',p);take(12);end();
  world.upgrades=readList('skills',skills,128);
  const modes=num(16);for(let j=0;j<modes;j++){
    const mode=i(),n=num(32);world.modes.push([mode,n]);
    for(let h=0;h<n;h++)slot(mode===0&&h<5?'slot'+h:null,h===4?'water':'pack');pair()
  }
  bad(world.modes.filter(t=>t[0]===0&&t[1]>=4).length===1,'Не распознаны основные слоты');
  if(u(sumMoney)===u(base+12))world.summaryMoney=sumMoney;
  if(double(w+10)===double(sumTime)&&Number.isFinite(double(sumTime))&&double(sumTime)>=0){
   world.summaryTime=sumTime;make('time',w+10,w+18,double(sumTime),n=>D(real(n,0,86400*100000)))
  }
  opts('Лаборатория',()=>{
   let n=num(3000);for(let j=0;j<n;j++){start('SRMAIL',2);i();str();flag();end()}
   function locks(){let n=num(3000);for(let j=0;j<n;j++){i();flag();take(8);pair()}}
   world.offers=arr();locks();
   n=num();for(let j=0;j<n;j++){let id=i();if(id===3000&&u(p)>=0&&u(p)<=28)scalar('zee',p,0,28);i();pair()}
   n=num();for(let j=0;j<n;j++){take(12);pair()}
   readList('plans',gadgetIds);world.shop=arr();locks();
   bag('gadgets',gadgetIds,99);bag('refinery',resources,999);
   scalar('region',p,0,999);i();world.maps=arr();if(flag())take(8);flag();start('SRDZR',1);
   bad(p<ranch)
  });
  opts('Рынок',()=>{
   const matches=[];
   for(let q=w+10;q<Math.min(player-4,w+65536);q++){
    let n=u(q);if(n<10||n>40||q+4+10*n>player)continue;
    let v=[];for(let t=q+4;t<q+4+10*n;t+=10){if(!plorts.includes(u(t))||!Number.isFinite(f(t+4))||f(t+4)<0||b.slice(t+8,t+10)!=='\x00 ')break;v.push([u(t),t+4])}
    if(v.length===n&&new Set(v.map(x=>x[0])).size===n)matches.push(v)
   }
   bad(matches.length===1,'Не найдена однозначная таблица');
   for(let [id,j] of matches[0])make('price'+id,j,j+4,f(j),v=>F(real(v,0,100000)));
   world.market=matches[0].map(t=>t[0])
  });
  for(let [name,v,prefix,prop] of [['SRG',1,'gordo','gordos'],['SRTP',1,'pod','pods']]){
   opts(prefix==='pod'?'Капсулы':'Гордо',()=>{
    const marker=tag(name,v);let q=b.indexOf(marker,w);bad(q>w&&q<player);
    let len=prefix.length+10;
    p=q-len-5;let n=num(3000),data=[];
    for(let j=0;j<n;j++){
     let id=str();bad(id.startsWith(prefix)&&/^[A-Za-z0-9_-]+$/.test(id));start(name,v);
     let key=prefix+j, value=i(),extra=i();end();pair();
     if(!extra&&(name==='SRTP'?[0,1].includes(value):value>=-1&&value<=1000))scalar(key,p-12,name==='SRTP'?0:-1,name==='SRTP'?1:100);
     data.push({id,key,value,extra})
    }
    bad(p<=player);world[prop]=data
   })
  }
  // SRV3/SRRW is an optional observation, never a source of writable keys.
  // Ignore ambiguous, missing or unrecognised tables instead of guessing offsets.
  world.resourcePoints=[];
  {
   const prev=p,marker=tag('SRRW',3),first=b.indexOf(marker,w);
   if(first>=w+29&&first<player)try{
    p=first-25-4;const n=num(20000),points=[];
    bad(n>0&&p+52*n<=player);
    for(let j=0;j<n;j++){
     start('SRV3',2);
     const xyz=[f(take(4)),f(take(4)),f(take(4))];end();
     bad(xyz.every(x=>Number.isFinite(x)&&Math.abs(x)<=10000));
     start('SRRW',3);take(12);end();pair();points.push(xyz)
    }
    const next=b.indexOf(marker,p);bad(next<0||next>=player);
    world.resourcePoints=points
   }catch(_){/* Points are intentionally optional and read-only. */}
   p=prev
  }
  let actorStart=-1;
  opts('Ранчо',()=>{
   p=ranch;start('SRRANCH',7);let count=num(300),plots=[],doors=[],plotIds=new Set();
   for(let j=0;j<count;j++){
    const offset=p;start('SRLP',8);take(32);let type=i(),cropAt=p,crop=i(),id=str();
    bad(/^plot\d{1,20}$/.test(id)&&!plotIds.has(id),'Неверный или повторный ID участка');plotIds.add(id);
    const key='plot'+j,up=readList(key,plotUp[type]||[],100);
    const cropKey=type===4&&observedCrops.includes(crop)&&!up.includes(16)?key+'crop':null;
    if(cropKey)make(cropKey,cropAt,cropAt+4,crop,v=>{
     bad(observedCrops.includes(v),'Культура не подтверждена в мобильном огороде');return I(v)
    });
    const groupCount=num(100),slots=[],groups=[];
    bad(new Set(up).size===up.length,'Повторное улучшение участка');
    for(let k=0;k<groupCount;k++){
     const storage=i(),n=num(128);
     bad(!groups.some(g=>g.storage===storage),'Повторная группа в участке');
     groups.push({storage,count:n});
     for(let h=0;h<n;h++){
      const sk=key+'s'+storage+'_'+h;
      const typ=type===2&&storage===1&&n===2?'plort':type===2&&storage===2&&n===1?'food':
       type===3&&storage===4&&n===2?'elder':type===5&&storage===0&&n<=12?'storage':'read';
      slot(sk,typ);slots.push({key:sk,storage,typ,index:h})
     }
     pair()
    }
    arr();take(4);end();
    if(type===5){
     const encode=fields[key].encode;
     fields[key].encode=v=>{
      bad(groups.length===1&&groups[0].storage===0&&groups[0].count===12,'Форма отсеков силоса не подтверждена');
      bad((!v.includes(5)||v.includes(4))&&(!v.includes(4)||v.includes(3)),'Отсеки открываются по порядку');
      bad(up.every(id=>v.includes(id)),'Закрытие отсеков заблокировано');return encode(v)
     }
    }
    plots.push({id,key,type,crop,cropKey,up,slots,groups,offset,end:p})
   }
   let n=num(200);for(let j=0;j<n;j++){let id=str();bad(/^door\d+$/.test(id));let key='door'+j,value=i();pair();if([0,1].includes(value))scalar(key,p-6,0,1);doors.push({id,key,value})}
   world.plots=plots;world.doors=doors;actorStart=p
  });
  opts('Объекты',()=>{
   let head=tag('SRAD',9),j=b.indexOf(head,ranch),stop=one('SRPED',3)-2;
   bad(j>ranch&&j>actorStart&&j<stop);p=j-4;const countPos=p,n=num(100000),data=[],ids=new Set();
   bad(n>0&&n*120<=stop-j);
   for(let h=0;h<n;h++){
    let startAt=p;start('SRAD',9);start('SRV3',2);let pos=p;take(12);end();start('SRV3',2);take(12);end();
    let id=i(),hi=i(),type=i();bad(hi===0&&id>0&&!ids.has(id));ids.add(id);
    start('SRSED',2);let emotions=num(100);take(8*emotions);end();
    const next=h===n-1?stop:b.indexOf(head,p);bad(next>p&&next<=stop&&b.slice(next-2,next)==='\0@');
    const xyz=[f(pos),f(pos+4),f(pos+8)];
    bad(xyz.every(Number.isFinite));
    // Mobile SRAD v9 ends in an Int32 region set before the end tag.
    // Unknown sets still load, but must never project onto the mainland.
    const region=next-p>=6?u(next-6):null;
    data.push({id,type,xyz,start:startAt,end:next,pos,emotions,region});p=next
   }
   at('\0\x10');bad(data.length===n);world.actors=data;world.countPos=countPos;world.stop=stop;
   for(const obj of data){
    const key='obj'+obj.id;
    coord(key,obj.pos);
    if(slimes.includes(obj.type))make('kind'+obj.id,obj.start+69,obj.start+73,obj.type,v=>{bad(slimes.includes(v));return I(v)})
   }
  });
  return world
 }
 function value(w,changes,k){return Object.prototype.hasOwnProperty.call(changes,k)?changes[k]:w.fields[k].value}
 function patch(w,changes){
  const ops=[],a=w.a,add=(s,e,data)=>ops.push({s,e,data});
  for(let key of Object.keys(changes)){
   const field=w.fields[key];bad(field,'Неизвестный параметр '+key);let v=changes[key];
   if(same(field.value,v))continue;
   add(field.start,field.end,field.encode(v));
   if(key==='cash'&&w.summaryMoney!=null)add(w.summaryMoney,w.summaryMoney+4,I(v));
   if(key==='time'&&w.summaryTime!=null)add(w.summaryTime,w.summaryTime+8,D(v))
  }
  ops.sort((a,b)=>a.s-b.s);
  const chunks=[];let cursor=0;
  for(let op of ops){bad(op.s>=cursor,'Пересечение изменений');chunks.push(a.subarray(cursor,op.s),op.data);cursor=op.e}
  chunks.push(a.subarray(cursor));const out=join(chunks);
  const check=read(out);
  bad(w.uid===check.uid&&w.name===check.name&&same(w.warnings.map(x=>x.split(" · ")[0]),check.warnings.map(x=>x.split(" · ")[0]))&&w.actors.length===check.actors.length&&w.plots.length===check.plots.length,'Контрольное чтение не прошло');
  bad(Object.keys(w.fields).length===Object.keys(check.fields).length,'Изменилась структура файла');
  for(let j=0;j<w.plots.length;j++){
   const before=w.plots[j],after=check.plots[j];
   const crop=before.cropKey?value(w,changes,before.cropKey):before.crop;
   bad(before.id===after.id&&before.type===after.type&&crop===after.crop&&same(before.groups,after.groups),'Изменилась структура участка')
  }
  for(const key of Object.keys(w.fields)){
   let v=value(w,changes,key);if(key.startsWith('price'))v=Math.fround(v);
   if(/^(position|facing|obj\d+)$/.test(key))v=v.map(Math.fround);
   bad(check.fields[key]&&same(check.fields[key].value,v),'Ошибка проверки поля '+key)
  }
  if(w.summaryMoney!=null)bad(check.summaryMoney!=null);if(w.summaryTime!=null)bad(check.summaryTime!=null);
  return out
 }
 return {read,patch,same,value,binary,un64,int,real,slimes,plorts,food,raw,other,allowed,resources,skills,gadgetIds,plotUp,crops,observedCrops,elders,contents}
})();
if(typeof module!=='undefined')module.exports=Ranch;
