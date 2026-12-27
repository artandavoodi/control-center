import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium,webkit} from '@playwright/test';

for(const [name,engine]of [['Chromium',chromium],['WebKit',webkit]])test(name+': entry date toggles preserve original dates and normalize active state',async()=>{
 const bundle=await build({stdin:{resolveDir:process.cwd(),contents:"import {bindCvEntryDates,readEntryDate} from './assets/js/layers/control-center/operations/cv-entry-dates.js';import {normalizeCv} from './assets/js/layers/control-center/operations/cv-model.js';window.dates={bindCvEntryDates,readEntryDate,normalizeCv};"},bundle:true,format:'iife',write:false});
 const browser=await engine.launch();
 try{
  const page=await browser.newPage();await page.setContent('<main></main>');await page.addScriptTag({content:bundle.outputFiles[0].text});
  const result=await page.evaluate(async()=>{
   const results=[];
   for(const section of ['experience','education','projects','certifications'])for(const end of ['0025-04-03','2020','2020-05','']){
    const entry=document.createElement('section');entry.dataset.cvRow='';entry.innerHTML='<input type="date" data-cv-field="start" aria-label="From"><input type="date" data-cv-field="end" aria-label="Until">';document.querySelector('main').append(entry);
    const field=entry.querySelector('[data-cv-field=end]');field.value=end;let changes=0;const api=window.dates.bindCvEntryDates({entry,value:{end},section,changed:()=>changes++});
    const before=window.dates.readEntryDate(field),initial=field.disabled;
    await api.button.onclick();const first={disabled:field.disabled,end:window.dates.readEntryDate(field)};await api.button.onclick();
    const restored=window.dates.readEntryDate(field),normalized=window.dates.normalizeCv({[section]:[{title:'Preserved',start:'0025-01-02',end:restored}]})[section][0];
    results.push({section,end,before,initial,first,restored,changes,start:normalized.start,saved:normalized.end});entry.remove();
   }
   const entry=document.createElement('section');entry.dataset.cvRow='';entry.innerHTML='<input type="date" data-cv-field="end">';document.body.append(entry);const api=window.dates.bindCvEntryDates({entry,value:{end:'Present'},section:'experience',changed:()=>{}});results.push({present:window.dates.readEntryDate(entry.firstElementChild),disabled:entry.firstElementChild.disabled});await api.button.onclick();results.push({stopped:window.dates.readEntryDate(entry.firstElementChild),disabled:entry.firstElementChild.disabled});return results;
  });
  for(const row of result.slice(0,-2)){
   assert.equal(row.before,row.end);assert.equal(row.restored,row.end);assert.equal(row.saved,row.end);assert.equal(row.start,'0025-01-02');assert.equal(row.changes,2);
   if(row.section==='certifications'){assert.equal(row.initial,!row.end);assert.equal(row.first.disabled,Boolean(row.end));assert.equal(row.first.end,'');}
   else{assert.equal(row.initial,false);assert.equal(row.first.disabled,true);assert.equal(row.first.end,'Present');}
  }
  assert.deepEqual(result.slice(-2),[{present:'Present',disabled:true},{stopped:'',disabled:false}]);
 }finally{await browser.close();}
});
