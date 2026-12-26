'use strict';
// Versioned offline interchange. Only known settings may cross the document boundary.
const Portable = (() => {
 const PREFIX='sr2:', MAX=12*1024*1024;
 const extensions=new Map();
 const valid=(ok,reason='Неподходящий формат настроек')=>{if(!ok)throw Error(reason)};
 const record=v=>v!=null&&typeof v==='object'&&!Array.isArray(v);
 const keys=(v,names)=>record(v)&&Object.keys(v).every(k=>names.includes(k));
 const int=(v,n=2147483647)=>Number.isInteger(v)&&v>=0&&v<=n;
 const str=(v,n=128)=>typeof v==='string'&&v.length<=n&&!/[\x00-\x1f]/.test(v);
 const list=(v,n,fn)=>Array.isArray(v)&&v.length<=n&&v.every(fn);
 const vector=(v,n,lo,hi)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&x>=lo&&x<=hi);
 const color=v=>typeof v==='string'&&/^#[a-f\d]{6}$/i.test(v);
 function mark(m){
  if(!keys(m,['xyz','dir','region','source','name','home','pin','icon','color','star','placeId','id','short','xy','estimate','rough','bound','method','tested','pc']))return false;
  const xyz=m.xyz;
  return str(m.name)&&Array.isArray(xyz)&&xyz.length===3&&vector([xyz[0],xyz[2]],2,-10000,10000)&&
   (xyz[1]===null||Number.isFinite(xyz[1])&&Math.abs(xyz[1])<=10000)&&
   (m.region===null||int(m.region,999))&&(!('dir' in m)||vector(m.dir,3,-10000,10000))&&
   (m.pin==null||vector(m.pin,2,0,1))&&(!('color' in m)||color(m.color))&&
   (!('icon' in m)||['pin','star','home','target','lab','box','ranch'].includes(m.icon))&&
   (!('source' in m)||['manual','player','trial','pin'].includes(m.source))&&
   ['home','star','bound','rough','tested','pc'].every(k=>!(k in m)||typeof m[k]==='boolean')&&
   ['short','method'].every(k=>!(k in m)||str(m[k]))&&['id','placeId'].every(k=>!(k in m)||int(m[k],14))&&
   (!('xy' in m)||vector(m.xy,2,0,1536))&&(!('estimate' in m)||Number.isFinite(m.estimate))&&
   (!m.home||xyz[1]!=null)
 }
 function pack(p){
  return keys(p,['title','set'])&&str(p.title)&&record(p.set)&&Object.keys(p.set).length>0&&
   Object.entries(p.set).every(([k,v])=>/^slot[0-4]$/.test(k)&&Array.isArray(v)&&v.length===2&&
    int(v[0])&&int(v[1],999999)&&(v[0]===0)===(v[1]===0))
 }
 function check(key,v){
  if(key==='theme')return ['light','night','oled'].includes(v);
  if(key==='accent')return color(v);
  if(key==='prefs')return keys(v,['technical','advanced'])&&Object.values(v).every(x=>typeof x==='boolean');
  if(key==='favorites')return list(v,5000,x=>int(x));
  if(key==='presets')return list(v,40,pack);
  const match=/^((?:place:\d+|alias:[a-zA-Z0-9_-]+|plotNameplot\d+|[a-zA-Z]+)):(.{1,512}\|.{0,512})$/.exec(key);
  const name=match?match[1]:key;
  if(extensions.has(name))return extensions.get(name)(v,!!match);
  if(!match)return false;
  if(name==='marks')return list(v,200,mark)&&v.filter(m=>m.home).length<=1;
  if(name==='return')return mark(v)&&v.xyz[1]!=null;
  if(name.startsWith('place:'))return int(+name.slice(6),14)&&(v===null||mark(v)&&v.id===+name.slice(6)&&v.bound===true&&v.xyz[1]!=null&&v.region===(v.id===6||v.id===13||v.id===14?1:0));
  if(name==='photo')return v===null||typeof v==='string'&&v.length<=5242880&&/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(v);
  if(name==='mapShift')return keys(v,['0','1'])&&Object.values(v).every(p=>vector(p,2,-35,35)&&Math.hypot(...p)<=35.001);
  if(name.startsWith('plotName')||name.startsWith('alias:'))return str(v);
  if(name==='history')return list(v,15,h=>keys(h,['date','list'])&&str(h.date)&&list(h.list,100000,s=>str(s,300)));
  return false
 }
 function validate(doc){
  valid(keys(doc,['entries','classic'])&&Array.isArray(doc.entries)&&doc.entries.length<=20000);
  valid(keys(doc.classic,['russian','dark_theme'])&&Object.values(doc.classic).every(x=>typeof x==='boolean'));
  const unique=new Set();
  for(const entry of doc.entries){
   valid(Array.isArray(entry)&&entry.length===2);
   const [key,value]=entry;
   valid(str(key,1100)&&!unique.has(key)&&check(key,value),'Не удалось проверить параметр «'+String(key).split(':')[0].slice(0,32)+'». Ничего не импортировано.');
   unique.add(key)
  }
  return doc
 }
 function snapshot(storage,classic={}){
  const entries=[];
  for(let i=0;i<storage.length;i++){
   const k=storage.key(i);if(!k.startsWith(PREFIX))continue;
   entries.push([k.slice(PREFIX.length),JSON.parse(storage.getItem(k))])
  }
  entries.sort(([a],[b])=>a<b?-1:a>b?1:0);
  return validate({entries,classic})
 }
 async function digest(text){
  const bytes=new TextEncoder().encode(text);
  valid(bytes.length<=MAX,'Файл превышает 12 МБ');
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
 }
 async function encode(data,format='srml-world-settings'){
  const body={format,version:1,data};
  return JSON.stringify({...body,sha256:await digest(JSON.stringify(body))})
 }
 async function decode(text,format='srml-world-settings'){
  valid(typeof text==='string'&&text.length<=MAX);
  let body;
  try{body=JSON.parse(text)}catch(e){throw Error('Не удалось прочитать файл JSON')}
  valid(keys(body,['format','version','data','sha256'])&&body.format===format&&body.version===1&&body.data!=null,'Файл другого типа или версии');
  const expected=await digest(JSON.stringify({format,version:1,data:body.data}));
  valid(body.sha256===expected,'Контрольная сумма файла не совпала. Изменений нет.');
  return body.data
 }
 function plan(before,incoming,replace=false,exact=false){
  validate(before);validate(incoming);
  const entries=new Map(exact?[]:before.entries),classic=exact?{}:{...before.classic};
  let conflicts=0,added=0;
  function merge(key,v,has,old,apply){
   if(!has)added++;else if(JSON.stringify(old)!==JSON.stringify(v))conflicts++;
   if(!has||replace)apply(key,v)
  }
  for(const [k,v] of incoming.entries)merge(k,v,entries.has(k),entries.get(k),(key,val)=>entries.set(key,val));
  for(const [k,v] of Object.entries(incoming.classic))merge(k,v,k in classic,classic[k],(key,val)=>classic[key]=val);
  return {after:{entries:[...entries],classic},conflicts,added}
 }
 // Write smaller values first. On quota/storage failure restore the original keys.
 function commit(storage,before,after,writeClassic){
  validate(before);validate(after);
  const raw=new Map();
  for(const [k] of [...before.entries,...after.entries])raw.set(PREFIX+k,storage.getItem(PREFIX+k));
  const next=new Map(after.entries.map(([k,v])=>[PREFIX+k,JSON.stringify(v)]));
  const apply=map=>{
   for(const k of raw.keys())if(map.get(k)==null)storage.removeItem(k);
   const items=[...map].filter(([k,v])=>v!=null&&v!==storage.getItem(k));
   const delta=([k,v])=>v.length-(storage.getItem(k)||'').length;
   items.sort((a,b)=>delta(a)-delta(b));
   for(const [k,v] of items)storage.setItem(k,v);
   for(const [k,v] of map)valid(storage.getItem(k)===v)
  };
  try{apply(next);writeClassic(after.classic)}
  catch(e){
   try{apply(raw);writeClassic(before.classic)}catch(e){throw Error('Сбой импорта. Используй копию настроек до переноса.')}
   throw Error('Импорт отменён. Проверь свободное место. Прежние настройки сохранены.')
  }
 }
 return {encode,decode,validate,snapshot,plan,commit,register:(key,test)=>extensions.set(key,test),valid,keys,vector,int,list,str}
})();
if(typeof module!=='undefined')module.exports=Portable;
