'use strict';
// A revision-local index. No save bytes, names or coordinates are persisted here.
const WorldIndex=((R,A,F)=>{
 const words=value=>String(value??'').toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
 const norm=q=>words(q).split(/\s+/).filter(Boolean);
 function category(type,label){
  if(R.slimes.includes(type))return 'slime';
  if(R.food.includes(type))return 'food';
  if(R.plorts.includes(type))return 'plort';
  if(/ларго/i.test(label))return 'largo';
  return 'other'
 }
 function build(w,edits,project,name){
  const byId=new Map(),actors=[],ordered=[],player=R.value(w,edits,'position'),region=w.fields.region?R.value(w,edits,'region'):null;
  for(const o of w.actors){
   const xyz=F.actorPosition(w,edits,o),type=F.kind(w,edits,o),label=name(type),kind=category(type,label);
   const item={o,id:o.id,region:o.region,type,kind,xyz,label,point:project(xyz,o.region),changed:!!(edits['kind'+o.id]||edits['obj'+o.id]),
    distance:o.region===region?Math.hypot(xyz[0]-player[0],xyz[1]-player[1],xyz[2]-player[2]):Infinity};
   byId.set(o.id,item);actors.push(item);if(item.point)ordered.push(item)
  }
  ordered.sort((a,b)=>a.point[0]-b.point[0]);
  const lower=x=>{let l=0,r=ordered.length;while(l<r){let m=(l+r)>>>1;if(ordered[m].point[0]<x)l=m+1;else r=m}return l};
  function rect(x0,y0,x1,y1){
   const rows=[];
   for(let j=lower(x0);j<ordered.length&&ordered[j].point[0]<=x1;j++){
    const t=ordered[j];if(t.point[1]>=y0&&t.point[1]<=y1)rows.push(t)
   }
   return rows
  }
  function search(query='',filter={}){
   const terms=norm(query);
   return actors.filter(t=>{
    if(filter.region!=null&&filter.region!==t.region)return false;
    if(filter.kind&&filter.kind!=='all'&&filter.kind!==t.kind)return false;
    if(filter.types&&!filter.types.includes(t.type))return false;
    if(filter.changed&&!t.changed||filter.radius!=null&&t.distance>filter.radius)return false;
    if(filter.mapOnly&&!t.point||filter.unmapped&&t.point)return false;
    if(!terms.length)return true;
    if(!t.searchText)t.searchText=words(t.label+' '+A.nearby(t.xyz,t.region)+' '+t.id+' '+t.type+' регион '+t.region);
    return terms.every(q=>/^[#№]\d+$/.test(q)?t.id===+q.slice(1):t.searchText.includes(q))
   }).sort((a,b)=>a.distance-b.distance||a.id-b.id)
  }
  return {byId,actors,ordered,rect,search}
 }
 return {words,norm,category,build}
})(typeof module!=='undefined'?require('./engine'):Ranch,typeof module!=='undefined'?require('./atlas'):Atlas,typeof module!=='undefined'?require('./farm'):Farm);
if(typeof module!=='undefined')module.exports=WorldIndex;
