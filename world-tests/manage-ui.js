'use strict';
const {scenario,fixture,R,assert}=require('./browser');
const w=R.read(fixture()),other=R.patch(w,{cash:17770});
scenario('manage',async({p,b,s,ev,check,until,open,snap})=>{
 await open();await b('page','ranch');await b('manageStats');await check();await snap('stats');await b('close');
 await b('manageGroup');await check();await snap('pick');
 const ids=await ev('Lens.index().actors.filter(t=>Management.eligible(t.type)&&t.type!==2).slice(0,2).map(t=>t.id)');
 for(const id of ids){await p.fill('#bulkQuery','#'+id);await b('managePick',id)}
 await b('manageTarget');await b('manageSpecies',2);await until('modal==="groupPreview"&&!busy');
 await check();await snap('preview');await b('manageApply');await b('yes');await until('!busy&&dirty()===2');
 assert(await ev('calls.includes("checkpoint")'));assert.equal(await ev('saved.length'),0);
 await ev(raw=>window.inputFiles.compare=raw,Buffer.from(other).toString('base64'));
 await b('manageCompare');await b('yes');await until('modal==="comparison"&&!busy');
 await p.fill('#diffQuery','ньюбаксы');assert((await p.locator('#diffRows').textContent()).includes('Ньюбаксы'));await check();await snap('comparison');
 assert.equal(await ev('dirty()'),2);assert.equal(await ev('session.token'),'uid');await b('close');await b('undo');assert.equal(await ev('dirty()'),0);
 await b('manageCopy');await b('recipeTarget',w.plots[19].id);await b('recipeNext');await b('recipeTarget',w.plots[19].id);await b('recipeNext');
 await until('modal==="recipePreview"&&!busy');assert(await p.locator(s('recipeApply')).isDisabled());assert.deepEqual(await ev('RecipeUI.library()'),[]);
 await b('close');assert.equal(await ev('saved.length'),0)
}).catch(e=>{console.error(e);process.exitCode=1});
