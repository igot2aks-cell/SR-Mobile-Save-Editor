'use strict';
const {scenario,assert}=require('./browser');
scenario('lens',async({p,s,b,ev,snap,check,until,open})=>{
 const tapCenter=async()=>{
  const canvas=await p.locator('#canvas').boundingBox();
  await p.touchscreen.tap(canvas.x+canvas.width/2,canvas.y+canvas.height/2)
 };
 await open();await b('page','map');await b('layer','plots');
 await until('hits.some(t=>t.plot!=null)');
 assert(await ev('hits.every(t=>t.plot!=null&&t.hint)'));
 await check();await snap('overview');await b('lensHints');
 await until('hits.length===0');await b('lensHints');await b('lensFind','plots');
 await check();await snap('search');
 const plotId=await ev('Lens.plots().find(t=>t.h).i');
 const missing=await ev('Lens.plots().find(t=>!t.m).i');
 await p.fill('#lensSearch','#'+(missing+1));
 assert.equal(await p.locator('#sheet '+s('lensSite')).count(),0);
 await p.locator('#sheet '+s('plot',missing)).click();
 assert.equal(await p.locator('#sheet '+s('lensSite')).count(),0);
 await b('close');await b('lensFind','plots');
 await p.fill('#lensSearch','№'+(plotId+1));await b('lensSite',plotId);
 await until('hits.some(t=>t.plot===Lens.focus())');
 assert.equal(await ev('Lens.focus()'),plotId);await snap('site');
 await tapCenter();await until('modal==="plot"');
 assert((await p.locator('#sheet h2').first().textContent()).includes('№'+(plotId+1)));
 assert.equal(await ev('dirty()'),0);assert.deepEqual(await ev('FarmUI.layout()'),{});
 await b('farmBind',plotId);await p.selectOption('#farmZone','ranch');await p.selectOption('#farmCenter','saved');
 await b('farmSet',plotId);await b('yes');await p.locator('#sheet '+s('lensSite',plotId)).click();
 await until('hits.some(t=>t.plot===Lens.focus()&&!t.hint)');
 await b('lensHints');await until('hits.length===1');await snap('personal');
 await b('lensFind','');await b('lensClear');await b('lensKind','slime');await b('lensArea','atlas');
 await check();const id=await ev('Lens.index().search("",{kind:"slime",mapOnly:true})[0].id');
 await p.fill('#lensSearch','#'+id);assert.equal(await p.locator('#sheet '+s('showActor')).count(),1);
 await b('showActor',id);await until('focusId!=null&&hits.some(t=>t.actor===focusId)');
 assert.equal(await ev('focusId'),id);await snap('actor');
 await tapCenter();await until('modal==="actor"');await check();
 await b('close');await b('lensFind','');await b('lensClear');await b('lensKind','actors');await b('lensArea','off');
 const off=await ev('Lens.index().search("",{unmapped:true}).sort((a,b)=>b.region-a.region)[0]');
 await p.fill('#lensSearch','#'+off.id);await b('showActor',off.id);await until('mode==="coords"&&hits.some(t=>t.actor===focusId)');
 assert.equal(await ev('chartRegion()'),off.region);
 assert(await ev('hits.filter(t=>t.actor!=null).every(t=>actor(t.actor).region===chartRegion())'));
 await check();await snap('offscreen');await tapCenter();await until('modal==="actor"');await b('close');await b('where');
 assert(await ev('chartRegion()===regionNow()'));
 await b('addMark');await p.fill('#newName','Родник');await b('nameOK');
 if(await ev('!!modal'))await b('close');
 await b('lensFind','');await b('lensClear');await b('lensKind','marks');await p.fill('#lensSearch','родник');await b('findMark',0);
 await b('lensFind','');await b('lensClear');await b('lensKind','places');await p.fill('#lensSearch','Грот');await b('findPlace',9);
 await until('hits.some(t=>t.place===9)');
 await b('places');await b('place',2);await b('extraPoint',2);await b('goExtra',2);await b('yes');
 assert.deepEqual(await ev('val("position")'),[-5.7,11.9,42.1]);await b('undo');
 await b('places');await b('place',3);await b('extraPoint',3);await b('saveExtra',3);
 assert(await ev('markList.length===2&&markList[1].pc&&settingsSnapshot().entries.some(e=>e[0]===keyOf("marks"))'));await b('close');
 for(const width of [320,412,715]){
  await p.setViewportSize({width,height:800});await check();await b('lensFind','');await b('lensClear');await check();
  await b('lensPage',1);await check();await b('close')
 }
 assert.equal(await ev('dirty()'),0);assert.equal(await ev('window.saved.length'),0);
 assert.equal(await ev('window.calls.includes("save")'),false)
}).catch(e=>{console.error(e);process.exitCode=1});
