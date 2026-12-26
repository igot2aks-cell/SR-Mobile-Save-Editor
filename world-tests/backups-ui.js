'use strict';
const {scenario,assert}=require('./browser');
scenario('backups',async({p,b,s,ev,check,until,snap,open})=>{
 const ready=id=>until('!busy&&modal==="'+id+'"');
 await ev(()=>{
  window.online=false;
  window.NativeWorld.state=()=>online?2:0;
  window.inventory=[{id:'p',name:'20260101000000-test-1',local:true,stamp:'01.01.2026 10-10'},
   {id:'g',name:'20260101000000-test-1',local:false,stamp:'02.01.2026 12-55'}];
  window.onNative=(op,arg)=>{
   switch(op){
    case 'copies':return {ok:true,online,bytes:314294,rows:inventory.filter(r=>r.local||online)};
    case 'copyInfo':return {ok:true,sha256:'c'.repeat(64),size:314294,payload:fixture};
    case 'copyDelete':inventory=inventory.filter(x=>x.id!==arg);return {ok:true};
    case 'copyProtect':inventory.push({id:'protected',name:'Защищённая копия',local:true,stamp:'02.01.2026 12-55'});return {ok:true};
    case 'restorePreview':return {ok:true,payload:fixture,exists:arg==='g',token:'restore-id',...inventory.find(x=>x.id===arg)};
    case 'restore':return {ok:arg==='restore-id'};
    case 'copyExport':setTimeout(()=>window.receiveWorld('exported','backup'),70);return {ok:true};
   }
  }
 });
 await b('copies');await ready('copies');await snap('offline');
 assert.equal(await p.locator(s('backupInfo')).count(),1);
 await b('backupInfo','p');await ready('backupInfo');
 assert.equal(await p.locator(s('restore')).count(),0);
 await b('backupExport');await until('!busy&&window.calls.includes("copyExport")');
 await b('backupBack');await ev(()=>window.online=true);await b('backupRefresh');await ready('copies');
 assert.equal(await p.locator(s('backupInfo')).count(),2);await check();await snap('list');
 await p.fill('#backupSearch','02.01');assert.equal(await p.locator(s('backupInfo')).count(),1);
 await b('backupInfo','g');await ready('backupInfo');await check();await snap('details');
 await b('restore','g');await ready('ask');
 assert((await p.locator('#sheet').textContent()).includes('перед заменой'));
 await b('close');assert.equal(await ev('window.calls.includes("restore")'),false);
 await b('copies');await ready('copies');await b('backupTab','game');
 await b('backupInfo','g');await ready('backupInfo');await b('backupProtect');await ready('copies');
 assert.equal(await p.locator(s('backupInfo')).count(),2);
 await b('backupInfo','p');await ready('backupInfo');await b('restore','p');await ready('ask');
 assert((await p.locator('#sheet').textContent()).includes('отсутствует'));await snap('absent');
 await b('yes');await until('!busy&&window.calls.includes("restore")');await until('!busy&&!!worlds');
 await b('copies');await ready('copies');await b('backupInfo','protected');await ready('backupInfo');
 await b('backupDelete','protected');await b('yes');await ready('copies');
 assert.deepEqual(await ev('inventory.map(r=>r.id)'),['p','g']);
 await b('backupFolder');await b('yes');await until('!busy&&window.calls.includes("folderBackup")');
 await open();await b('page','opts');await b('backupNow');await ready('checkpoint');
 assert.equal(await ev('window.saved.length'),0);await b('close');
 await b('leave');await until('!busy&&!w&&!!worlds');
 await b('copies');await ready('copies');await b('backupInfo','g');await ready('backupInfo');await b('copy','g');
 await until('!busy&&!!w');assert.equal(await ev('session.remote'),false);
 await b('review');assert.equal(await p.locator(s('save')).count(),0);await check()
}).catch(e=>{console.error(e);process.exitCode=1});
