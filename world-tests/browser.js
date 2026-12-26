'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const folder=process.env.ASSET_DIR||'app/src/main/assets/world';
const html=require('./bundle')(folder);
const fixture=()=>fs.readFileSync(process.env.WORLD_FIXTURE||'/tmp/fixture.bin');
const R=require(path.resolve(folder,'engine'));
async function scenario(name,fn,{width=384,height=826,remote=true,advanced=true}={}){
 const browser=await chromium.launch(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'});
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ru-RU'});
 const p=await context.newPage(),errors=[];
 p.setDefaultTimeout(7500);
 p.on('pageerror',e=>{errors.push(e);console.error(e.message.slice(0,200))});
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))});
 const s=(a,i)=>'[data-a="'+a+'"]'+(i!==undefined?'[data-id="'+i+'"]':'');
 const b=(a,i)=>p.locator(s(a,i)).first().click();
 const ev=(code,arg)=>p.evaluate(code,arg);
 const until=async code=>{
  for(let attempt=0;attempt<160;attempt++){
   if(await ev(code))return;
   await p.waitForTimeout(55)
  }
  throw Error('Timed out waiting for '+code)
 };
 const snap=async label=>{
  const dir=process.env.SCREENS||'screens';
  fs.mkdirSync(dir,{recursive:true});
  await p.screenshot({path:path.join(dir,name+'-'+label+'.png')})
 };
 const check=async()=>{
  assert.equal(await ev('document.documentElement.scrollWidth>window.innerWidth'),false);
  assert.deepEqual(errors,[]);
  const wide=await ev(()=>Array.from(document.querySelectorAll('button:not(.chips button),input,select,.farmGrid')).filter(e=>e.getBoundingClientRect().right>innerWidth+2&&e.offsetWidth&&!e.closest('.chips,.hscroll')).map(e=>[e.dataset.a,e.className,e.offsetWidth]));
  assert.deepEqual(wide,[])
 };
 try{
  await p.route('**/*',route=>route.fulfill({contentType:'text/html',body:html}));
  await p.addInitScript(({payload,atlas,remote,advanced})=>{
   localStorage.setItem('sr2:prefs',JSON.stringify({advanced,technical:false}));
   window.calls=[];window.saved=[];window.docs={};window.picked=[];window.inputFiles={};window.fixture=payload;
   window.NativeWorld={
    version(){return 'test'},atlas(){return atlas},state(){return 2}, icon(){return ''},
    ui(name){
     picked.push(name);
     if(name in inputFiles)setTimeout(()=>window.receiveWorld(name,inputFiles[name]),30)
    },
    call(op,arg){
     calls.push(op);const out={ok:true};
     if(window.onNative){const v=window.onNative(op,arg);if(v)return JSON.stringify(v)}
     if(op==='scan')out.rows=[{id:0,label:'Тестовый мир',ready:true,source:'game'}];
     if(['open','refresh','copy'].includes(op))Object.assign(out,{token:'uid',payload,remote:op==='copy'?false:remote,source:'game'});
     if(op==='preferences')Object.assign(out,{classic:{},undo:false});
     if(op==='checkpoint')Object.assign(out,{backup:'verified-backup'});
     if(op==='save'||op==='export'){
      if(!arg.startsWith('uid:'))throw Error('Document token changed');
      const raw=arg.split(':')[1];saved.push(raw);out.backup='backup.sav';
      if(op==='save')payload=raw;
      else setTimeout(()=>window.receiveWorld('exported','uid'),90)
     }
     if(op==='exportSettings'||op==='exportPresets')docs[op]=arg;
     return JSON.stringify(out)
    }
   }
  },{payload:fixture().toString('base64'),atlas:fs.readFileSync(folder+'/range.webp').toString('base64'),remote,advanced});
  await p.goto('https://world.srml.invalid/');
  await p.locator(s('open')).first().waitFor();
  await fn({p,s,b,ev,snap,check,until,open:async()=>{await b('open',0);await p.locator(s('number','cash')).waitFor()}});
  assert.deepEqual(errors,[]);
  console.log('PASS',name)
 }catch(e){
  await snap('failure');
  console.error('Screen',await ev('JSON.stringify({page,sub,modal,toast:$("toast").innerText.slice(0,180)})'));
  throw e
 }finally{await browser.close()}
}
module.exports={scenario,fixture,R,assert};
