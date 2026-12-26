const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('assert').strict;
const folder=process.env.ASSET_DIR||'app/src/main/assets/world',f=n=>fs.readFileSync(folder+'/'+n,'utf8');
let html=f('index.html');
for(const [id,file] of Object.entries({CSS:'style.css',APP:'app.js',ENGINE:'engine.js',CATALOG:'catalog.js'}))html=html.replace('/*WORLD_'+id+'*/',()=>f(file));
const R=require('../'+folder+'/engine');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 for(const data of ['fixture']){
 const context=await browser.newContext({viewport:{width:384,height:826},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ru-RU'}),p=await context.newPage();
 p.setDefaultTimeout(5000);
 const errors=[];
 p.on('pageerror',e=>{errors.push(e);console.error(e)});
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))});
 await p.route('**/*',route=>route.fulfill({contentType:'text/html',body:html}));
 await p.addInitScript(({payload})=>{
  window.saves=[];
  window.NativeWorld={
   state(){return 2}, icon(path){return ''},ui(name){if(name==='image')window.receiveWorld('image','')}, photo(){let can=document.createElement('canvas');can.width=1000;can.height=900;let g=can.getContext('2d');g.fillStyle='#45795e';g.fillRect(0,0,1000,900);return can.toDataURL('image/jpeg').split(',')[1]},
   call(op,arg){let out={ok:true};if(['template','copy','open'].includes(op))Object.assign(out,{token:'uid',payload,remote:op==='open',source:'world'});
    if(op==='scan')Object.assign(out,{rows:[{label:'Тестовый мир',source:'20261220223243-1-0',id:0,ready:true},{source:'unknown.dat',id:1,ready:false,reason:'В ZIP нет gamesave-sav'}],skipped:1});
    if(op==='save'||op==='export'){let raw=arg.split(':')[1];window.saves.push(raw);out.backup='backup.sav';if(op==='save')payload=raw;else setTimeout(()=>window.receiveWorld('exported','uid'),120)}
    return JSON.stringify(out)}
  }
 },{payload:fs.readFileSync('/tmp/'+data+'.bin').toString('base64')});
 await p.goto('https://world.srml.invalid/');
 let s=(a,i)=>'[data-a="'+a+'"]'+(i!==undefined?'[data-id="'+i+'"]':'');
 const b=async(a,i)=>{let el=p.locator(s(a,i)).first();await el.click()};
 const snap=name=>p.screenshot({path:'screens/'+name+'-'+data+'.png'});
 const ev=code=>p.evaluate(code);
 const vis=sel=>p.locator(sel).first().waitFor({state:'visible'});
 const check=async()=>{let over=await ev('document.documentElement.scrollWidth>window.innerWidth');assert(!over);assert.equal(errors.length,0)};
 try{
 await vis(s('open'));await b('fileIssue',1);await p.getByText('В ZIP нет gamesave-sav',{exact:true}).waitFor();await vis(s('classicOpen',1));await b('close');await snap('start');await b('open');await vis(s('number'));await check();await snap('player');
 await b('number','cash');await p.fill('#amount','77777');await b('setNumber');assert.equal(await ev('val("cash")'),77777);
 await b('undo'); await b('page','opts');await b('history');await b('redo');await b('theme','light');await b('color','#fa80ae');await b('theme','oled');await p.locator('#tonePad').tap({position:{x:120,y:62}});await p.locator('#hue').fill('240');assert(await ev('accent!=="#fa80ae"'));await p.fill('#hex','#8b5cf6');await b('setHex');assert.equal(await ev('accent'),'#8b5cf6');await p.locator('#rgb0').fill('32');assert.equal(await ev('accent'),'#205cf6');await p.locator('#colorPicker').fill('#1264ae');assert.equal(await ev('accent'),'#1264ae');await b('expert');await snap('settings');
 await b('page','player');await b('slot','slot0');await snap('picker');await b('choose',3);await b('favorite');await b('amount',50);await b('useItem');
 await b('presets');await b('savePreset');await b('nameOK');await b('usePreset',0);await b('skills');await b('maxSkills');
 await b('page','map');await b('home');await b('yes');await b('layer','all');await p.waitForTimeout(100);await snap('map');await check();
 await b('coords');await p.fill('#v0','222');await b('coordOK');await b('yes');await b('addMark');await b('nameOK');
 await b('image');await vis(s('viewMode'));await p.waitForTimeout(120);
 await ev(`window.trace=[]; for (let k of ["pointerdown","pointerup","click","pointercancel"]) document.addEventListener(k,e=>window.trace.push([e.type,e.target.id,modal]),true)`);await p.locator('#canvas').tap({position:{x:120,y:139}});await b('pinMark',0);await p.waitForTimeout(75);
 await b('home');await b('yes');await check();
 await b('page','ranch');await b('section','actors');await p.fill('#objectSearch','розовый слайм');await check();await b('actor');await b('actorHere');
 await b('back');await b('section','plots');await b('plot',19);await b('plotUp','19,1');await b('close');await b('back');await b('section','market');await b('marketReset');await b('yes');
 await b('page','lab');await b('section','refinery');await b('fillLab');await b('yes');await b('back');await b('section','plans');await b('plan',101);
 await b('review');await snap('review');await b('save');await b('yes');await vis('#sheet h2');await p.getByText('Мир сохранён',{exact:true}).waitFor();await check();
 let output=R.read(Buffer.from(await ev('window.saves[0]'),'base64'));assert.deepEqual(output.fields.slot0.value,[3,50]);assert.equal(output.fields.cash.value,77777);
 await b('close');await b('page','opts');await b('leave');await vis(s('demo'));await p.locator('#wait').waitFor({state:'hidden'});await b('demo');await vis(s('number'));assert(await ev('home()!==undefined'));await b('review');await b('export');await p.getByText('Копия экспортирована. Оригинал не изменён.',{exact:true}).waitFor();assert.equal(await ev('window.saves.length'),2);await check();
 console.log('PASS UI',data,'file, inventory, map, world, settings, review, save and export');
 }catch(e){console.error(await ev('[typeof page,window.trace?.slice(-5),document.getElementById("sheet").innerText.slice(0,200),document.getElementById("toast").innerText,document.body.innerText.slice(0,280)]'));await snap('error');throw e}
 await context.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
