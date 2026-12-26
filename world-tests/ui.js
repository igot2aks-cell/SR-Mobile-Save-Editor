const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('assert').strict;
const folder=process.env.ASSET_DIR||'app/src/main/assets/world';
const html=require('./bundle')(folder);
const R=require('../'+folder+'/engine');
(async()=>{
 const browser=await chromium.launch(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'});
 try{
 for(const data of ['fixture']){
 const context=await browser.newContext({viewport:{width:384,height:826},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ru-RU'}),p=await context.newPage();
 p.setDefaultTimeout(5000);
 const errors=[];
 p.on('pageerror',e=>{errors.push(e);console.error(e)});
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))});
 await p.route('**/*',route=>route.fulfill({contentType:'text/html',body:html}));
 await p.addInitScript(({payload,atlas})=>{
  window.saves=[];window.importTest=()=>window.receiveWorld('opened',JSON.stringify({ok:true,token:'uid',payload,remote:false,source:'Файл'}));
  window.NativeWorld={
   atlas(){return atlas},state(){return 2}, icon(path){return ''},ui(name){if(name==='image')window.receiveWorld('image','')}, photo(){let can=document.createElement('canvas');can.width=1000;can.height=900;let g=can.getContext('2d');g.fillStyle='#45795e';g.fillRect(0,0,1000,900);return can.toDataURL('image/jpeg').split(',')[1]},
   call(op,arg){let out={ok:true};if(['refresh','copy','open'].includes(op))Object.assign(out,{token:'uid',payload,remote:op!=='copy',source:'world'});
    if(op==='preferences')Object.assign(out,{classic:window.classicPrefs||{},undo:!!window.restoreSettings});
    if(op==='setPreferences')window.classicPrefs=JSON.parse(arg);
    if(op==='saveRollback')window.restoreSettings=arg;
    if(op==='readRollback')out.text=window.restoreSettings;
    if(op==='exportSettings')window.portableSettings=arg;
    if(op==='scan')Object.assign(out,{rows:[{label:'Тестовый мир',source:'20261220223243-1-0',id:0,ready:true},{source:'unknown.dat',id:1,ready:false,reason:'В ZIP нет gamesave-sav'}],skipped:1});
    if(op==='save'||op==='export'){let raw=arg.split(':')[1];window.saves.push(raw);out.backup='backup.sav';if(op==='save')payload=raw;else setTimeout(()=>window.receiveWorld('exported','uid'),120)}
    return JSON.stringify(out)}
  }
 },{atlas:fs.readFileSync(folder+'/range.webp').toString('base64'),payload:fs.readFileSync(process.env.WORLD_FIXTURE||'/tmp/'+data+'.bin').toString('base64')});
 await p.goto('https://world.srml.invalid/');
 let s=(a,i)=>'[data-a="'+a+'"]'+(i!==undefined?'[data-id="'+i+'"]':'');
 const b=async(a,i)=>{let el=p.locator(s(a,i)).first();await el.click()};
 const snap=name=>p.screenshot({path:'screens/'+name+'-'+data+'.png'});
 const ev=code=>p.evaluate(code);
 const until=async fn=>{for(let i=0;i<100;i++){if(await ev(fn))return;await p.waitForTimeout(50)}throw Error('Timed out waiting for '+fn)};
 const vis=sel=>p.locator(sel).first().waitFor({state:'visible'});
 const check=async()=>{let over=await ev('document.documentElement.scrollWidth>window.innerWidth');assert(!over);assert.equal(errors.length,0)};
 try{
 await vis(s('open'));await b('fileIssue',1);await p.getByText('В ZIP нет gamesave-sav',{exact:true}).waitFor();await vis(s('classicOpen',1));await b('close');await snap('start');await b('open');await vis(s('number'));await check();await snap('player');
 await b('page','map');await b('refreshWorld');await until(()=>!busy);await vis(s('where'));await b('center');await b('page','player');await b('number','cash');await p.fill('#amount','77777');await b('setNumber');assert.equal(await ev('val("cash")'),77777);
 await b('undo'); await b('page','opts');await b('history');await b('redo');await b('theme','light');await b('color','#fa80ae');await b('theme','oled');await p.locator('#tonePad').tap({position:{x:120,y:62}});await p.locator('#hue').fill('240');assert(await ev('accent!=="#fa80ae"'));await p.fill('#hex','#8b5cf6');await b('setHex');assert.equal(await ev('accent'),'#8b5cf6');await p.locator('#rgb0').fill('32');assert.equal(await ev('accent'),'#205cf6');await p.locator('#colorPicker').fill('#1264ae');assert.equal(await ev('accent'),'#1264ae');await b('expert');await snap('settings');
 await b('page','player');await b('slot','slot0');await snap('picker');await b('choose',3);await b('favorite');await b('amount',50);await b('useItem');
 await b('presets');await b('savePreset');await b('nameOK');await b('usePreset',0);await b('skills');await b('maxSkills');
 await b('page','map');
 await until(()=>mode==='atlas'&&atlasImage?.naturalWidth===1536&&hits.some(h=>h.place===0));
 await snap('map');await check();
 await b('area',0);await p.waitForTimeout(120);await snap('ranch');
 const pin=await ev('hits.find(h=>h.place===0).pt');
 await p.locator('#canvas').tap({position:{x:pin[0],y:pin[1]}});
 await b('goPlace',0);await b('yes');assert(await ev('Math.abs(val("position")[0]-97.386)<.001'));await b('undo');
 await b('fullMap');await b('area',1);await b('layer','slime');await p.waitForTimeout(100);await snap('desert');
 assert(await ev('hits.some(h=>h.actor)&&hits.filter(h=>h.actor).every(h=>actor(h.actor).region===1)'));
 await b('fullMap');await b('layer','marks');await b('places');await snap('places');
 await b('place',6);await b('goPlace',6);await b('yes');assert.equal(await ev('regionNow()'),1);assert.equal(await ev('viewport.x'),1244);await b('undo');
 await b('area',0);await p.waitForTimeout(100);
 await ev("newPin({xyz:[-46.25,null,-148.25],region:0,source:'pin'})");
 await b('nameOK');await b('autoMark',0);await b('yes');
 assert.deepEqual(await ev("val('position')"),[-46.25,16,-148.25]);await b('undo');
 await b('mark',0);await b('delMark',0);await b('yes');await b('area',0);await p.waitForTimeout(100);
 const box=await p.locator('#canvas').boundingBox();
 let touch=await context.newCDPSession(p);
 let press=(type,pts)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>({x:box.x+x,y:box.y+y,id}))});
 let before=await ev('viewport.s');
 await press('touchStart',[[132,137],[182,137]]);await press('touchMove',[[112,137],[202,137]]);await press('touchEnd',[]);
 await p.waitForTimeout(120);assert(await ev('viewport.s')>before);assert.equal(await ev('modal'),'');
 await ev(`window.trace=[];for(const k of ['pointerdown','pointerup','pointercancel','click','contextmenu']) document.addEventListener(k,e=>window.trace.push([e.type,e.target.id,e.timeStamp,modal]),true)`);
 await press('touchStart',[[137,163]]);
 await until(()=>window.trace.some(r=>r[0]==='pointerdown'&&r[1]==='canvas'));
 await p.waitForTimeout(620);await press('touchEnd',[]);
 await vis('#newName');await p.fill('#newName','Ориентир');await b('nameOK');
 assert.equal(await ev('markList[0].xyz[1]'),null);assert.equal(await p.locator(s('goMark')).count(),0);
 await b('styleMark',0);await b('markerColor','0,3');await b('markerIcon','0,2');await b('close');
 await b('mark',0);await b('starMark',0);await b('markHeight',0);await p.fill('#markY','12,4');await b('saveHeight');assert(await ev('markList[0].xyz[1]===12.4&&markList[0].star'));
 await b('delMark',0);await b('yes');await b('setHome');await b('yes');
 await b('layer','all');await p.waitForTimeout(100);await snap('all');await check();
 await b('coords');await p.fill('#v0','222');await b('coordOK');await b('yes');await b('addMark');await b('nameOK');
 await b('image');await until(()=>mode==='image');await p.waitForTimeout(120);
 await ev(`window.trace=[]; for (let k of ["pointerdown","pointerup","click","pointercancel"]) document.addEventListener(k,e=>window.trace.push([e.type,e.target.id,modal]),true)`);await p.locator('#canvas').tap({position:{x:120,y:139}});await b('pinMark',0);await p.waitForTimeout(75);
 await b('home');await b('yes');await check();
 await b('page','ranch');await b('section','actors');await p.fill('#objectSearch','розовый слайм');await check();await b('actor');await b('actorHere');
 await b('back');await b('section','plots');await b('plot',19);await b('plotUp','19,1');await b('close');await b('back');await b('section','market');await b('marketReset');await b('yes');
 await b('page','lab');await b('section','refinery');await b('fillLab');await b('yes');await b('back');await b('section','plans');await b('plan',101);
 await b('review');await snap('review');await b('save');await b('yes');await vis('#sheet h2');await p.getByText('Мир сохранён',{exact:true}).waitFor();await check();
 let output=R.read(Buffer.from(await ev('window.saves[0]'),'base64'));assert.deepEqual(output.fields.slot0.value,[3,50]);assert.equal(output.fields.cash.value,77777);
 await b('close');await b('page','opts');await b('leave');await vis(s('file'));assert.equal(await p.locator(s('demo')).count(),0);await p.locator('#wait').waitFor({state:'hidden'});await ev('window.importTest()');await vis(s('number'));assert(await ev('home()!==undefined'));await b('review');await b('export');await p.getByText('Копия экспортирована. Оригинал не изменён.',{exact:true}).waitFor();assert.equal(await ev('window.saves.length'),2);await check();
 await b('page','opts');await b('transfer');await b('exportSettings');
 await until(()=>!!window.portableSettings&&!busy);
 await b('close');await b('theme','light');
 await ev("receiveWorld('settings',window.portableSettings)");await vis(s('applySettings','replace'));
 await b('applySettings','replace');await b('yes');await until(()=>theme==='oled'&&!busy);
 assert.equal(await ev('accent'),'#1264ae');assert.equal(await ev('presets.length'),1);
 await b('transfer');await b('rollbackSettings');await vis(s('applySettings','replace'));await b('applySettings','replace');
 await until(()=>!busy&&theme==='light');assert.equal(await ev('window.saves.length'),2);
 await b('page','map');await b('where');await p.waitForTimeout(100);
 await b('calibration');await b('alignMap');await b('yes');
 assert.equal(await ev('calibrations[regionNow()].count'),1);
 await b('calibration');await b('clearShift');await b('yes');
 assert.equal(await ev('calibrations[regionNow()].count'),0);
 await b('manualMark');await p.fill('#oldName','Перенос');
 for(const [field,value] of [['oldX','-47'],['oldY','16,125'],['oldZ','-149']])await p.fill('#'+field,value);
 await b('saveManualMark');assert.deepEqual(await ev('markList.at(-1).xyz'),[-47,16.125,-149]);
 assert(!await ev('dirty()'));
 if(await ev('w.actors.length===3924')){
  await ev("edit={spot:{xyz:[241,null,323],region:0}};sheet('test','Уровни',autoButton(edit.spot,'autoSpot'))");
  assert.equal(await p.locator(s('jumpLevel')).count(),2);await b('jumpLevel',',1');await b('yes');
  const [x,y,z]=await ev('val("position")');assert(x===241&&y>14&&z===323);await b('undo');
 }
 await check();console.log('PASS UI',data,'file, inventory, map, world, settings, review, save, export and settings rollback');
 }catch(e){console.error(await ev('[typeof page,window.trace?.slice(-5),document.getElementById("sheet").innerText.slice(0,200),document.getElementById("toast").innerText,document.body.innerText.slice(0,280)]'));await snap('error');throw e}
 await context.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
