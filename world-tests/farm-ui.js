'use strict';
const {scenario,fixture,R,assert}=require('./browser');
const data=fixture(),model=R.read(data),p20=model.plots[19];
const older=R.patch(model,{[p20.key]:p20.up.includes(1)?p20.up.filter(n=>n!==1):[...p20.up,1]});
scenario('farm',async({p,s,b,ev,snap,check,until,open})=>{
 await open();await b('page','ranch');await snap('ranch');await b('section','plots');
 assert.equal(await p.locator(s('plot')).count(),41);
 await check();await snap('overview');
 await b('farmTypeMenu');await b('farmType','2');
 assert.equal(await p.locator(s('plot')).count(),model.plots.filter(p=>p.type===2).length);
 await p.fill('#farmSearch','20');
 assert.equal(await p.locator(s('plot')).count(),1);
 await b('plot',19);await snap('corral');
 await b('namePlot',19);await p.fill('#newName','Загон <№20> & луг');await b('nameOK');
 assert((await p.locator('#sheet h2').first().textContent()).includes('Загон <№20> & луг'));
 await b('farmBind',19);await p.selectOption('#farmZone','ranch');await p.selectOption('#farmCenter','saved');
 await b('farmSet',19);await b('yes');
 assert.deepEqual(await ev('FarmUI.layout()[w.plots[19].id].xyz'),model.fields.position.value);
 await ev(()=>markList.push({name:'Тестовая точка',source:'manual',region:0,xyz:[-550,22,-850]}));
 await b('farmBind',19);await p.selectOption('#farmCenter','m0');await p.fill('#farmRadius','5');await b('farmSet',19);await b('yes');
 assert.equal(await ev('dirty()'),0);
 assert(await ev('settingsSnapshot().entries.some(x=>x[0].startsWith("farmLayout:"))'));
 await b('farmAnimals',19);await b('farmBring',19);
 const id=+(await p.locator(s('farmMove')).first().getAttribute('data-id'));
 await b('farmMove',id);await b('yes');
 assert.deepEqual(await ev('pos(actor('+id+'))'),[-550,22,-850]);
 await b('close');await b('undo');assert.equal(await ev('dirty()'),0);
 await b('farmClear');await b('farmZoneMenu');await b('farmZone','ranch');
 assert.equal(await p.locator(s('plot')).count(),1);
 await b('plot',19);await b('plotUp','19,9');await b('slot','plot19s2_0');await b('choose',19);await p.fill('#amount','7');await b('useItem');
 assert.deepEqual(await ev('val("plot19s2_0")'),[19,7]);
 await b('plot',19);await snap('configured');await b('farmRevert',19);await b('yes');assert.equal(await ev('dirty()'),0);
 await b('close');await b('undo');assert.equal(await ev('dirty()'),2);await b('farmClear');
 const garden=model.plots.findIndex(p=>p.type===4),coop=model.plots.findIndex(p=>p.type===3);
 if(garden>=0){
  await b('plot',garden);await b('farmCrop',garden);await snap('crops');
  await b('farmSeed',garden+','+(model.plots[garden].crop===2?8:2));await b('yes');await b('close');
 }
 if(coop>=0){
  await b('plot',coop);await b('slot',model.plots[coop].slots[0].key);
  assert.equal(await p.locator(s('choose')).count(),2);await b('choose',49);await b('useItem')
 }
 await ev(raw=>window.inputFiles.compare=raw,Buffer.from(older).toString('base64'));
 await b('farmTools');await b('farmFind');await b('yes');await until('modal==="farmFound"&&!busy');
 assert.equal(await p.locator('#sheet '+s('plot',19)).count(),1);
 assert.equal(await ev('session.token'),'uid');assert.equal(await ev('window.saved.length'),0);
 await b('close');
 for(const width of [320,412,715]){
  await p.setViewportSize({width,height:800});await check();
  if(width===412){await b('page','opts');await b('theme','light');await b('page','ranch');await b('section','plots');await snap('light')}
 }
 await b('review');await snap('review');await check();
 assert((await p.locator('#sheet').textContent()).includes('Автокормушка'));
 await b('export');await until('!busy&&window.saved.length===1');
 const actual=R.read(Buffer.from(await ev('window.saved[0]'),'base64'));
 assert.equal(actual.uid,model.uid);assert.deepEqual(actual.fields.plot19s2_0.value,[19,7]);
 assert(actual.plots[19].up.includes(9));assert(!actual.plots[19].up.includes(14));
 assert.deepEqual(actual.warnings,[]);
 assert.equal(await ev('window.calls.includes("save")'),false)
}).catch(e=>{console.error(e);process.exitCode=1});
