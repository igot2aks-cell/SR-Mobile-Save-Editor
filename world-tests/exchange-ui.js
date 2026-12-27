'use strict';
const {scenario,assert}=require('./browser');
scenario('exchange',async({p,b,s,ev,check,until,open,snap})=>{
 await open();await b('page','ranch');await b('section','plots');await b('plot',19);await b('recipeList',19);
 await b('recipeCapture');await b('recipeNext');await p.fill('#newName','Ранчо <солнце>');await b('nameOK');
 await b('recipeMenu',0);await b('exchangeOne',0);await check();await snap('export');
 await b('exchangeNone');assert(await p.locator(s('exchangeFinish')).isDisabled());await b('exchangeAll');
 await b('exchangeFinish');await until('!busy&&!!window.docs.exportPresets');
 const farm=await ev('window.docs.exportPresets');assert.equal(JSON.parse(farm).format,'srml-world-farm');
 assert(!farm.includes('xyz'));assert(!farm.includes('profile'));
 await b('exchangeBack');await ev(()=>{window.inputFiles.presets=window.docs.exportPresets});
 await b('exchangeImport','farm');await until('!busy&&modal==="exchange"');
 assert(await p.locator(s('exchangeFinish')).isDisabled());assert((await p.locator('#sheet').textContent()).includes('Уже есть'));
 await b('exchangeBack');
 await ev(async()=>{
  const [item]=await Exchange.decode('farm',window.docs.exportPresets);
  const fields=item.plots[0];
  fields.up=fields.up.includes(9)?fields.up.filter(x=>x!==9):fields.up.concat(9);
  window.inputFiles.presets=await Exchange.encode('farm',[item,{...item,name:'Место №1'}])
 });
 await b('exchangeImport','farm');await until('!busy&&modal==="exchange"');await check();await snap('collision');
 await b('exchangePick',1);await b('exchangeFinish');
 assert.deepEqual(await ev('RecipeUI.library().map(p=>p.name)'),['Ранчо <солнце>','Ранчо <солнце> (2)']);
 await b('exchangeUndo','farm');await b('yes');assert.equal(await ev('RecipeUI.library().length'),1);
 await ev(()=>window.inputFiles.presets=window.docs.exportPresets.replace('солнце','луна'));
 await b('exchangeImport','farm');await until('!busy&&$("toast").innerText.includes("сумма")');
 assert.equal(await ev('RecipeUI.library().length'),1);await b('close');
 await b('page','player');await b('presets');await b('savePreset');await p.fill('#newName','Поход');await b('nameOK');
 await b('exchangeExport','vac');await b('exchangeFinish');await until('!busy&&window.docs.exportPresets.includes("srml-world-vacpack")');
 const vac=await ev('window.docs.exportPresets');
 assert.deepEqual(JSON.parse(vac).data.items,await ev('presets'));await b('exchangeBack');
 await b('delPreset',0);await b('yes');assert.equal(await ev('presets.length'),0);
 await ev(v=>window.inputFiles.presets=v,farm);
 await b('exchangeImport','vac');await until('!busy&&$("toast").innerText.includes("другого типа")');
 assert.equal(await ev('presets.length'),0);
 await ev(v=>window.inputFiles.presets=v,vac);await b('exchangeImport','vac');await until('!busy&&modal==="exchange"');
 await check();await snap('vacpack');await b('exchangeFinish');assert.deepEqual(await ev('presets'),JSON.parse(vac).data.items);
 await b('exchangeUndo','vac');await b('yes');assert.deepEqual(await ev('presets'),[]);
 assert.equal(await ev('dirty()'),0);assert.equal(await ev('saved.length'),0);
 assert(!(await ev('calls')).includes('checkpoint'));assert.equal(await ev('session.token'),'uid')
}).catch(e=>{console.error(e);process.exitCode=1});
