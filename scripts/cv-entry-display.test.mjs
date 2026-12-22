import {test} from 'node:test';
import assert from 'node:assert/strict';
import config from '../assets/data/control-center/cv.json' with {type:'json'};
import {normalizeEntryDisplay} from '../assets/js/layers/control-center/operations/cv-entry-display.js';
import {normalizeCv,visibleCv} from '../assets/js/layers/control-center/operations/cv-model.js';
import {entryOptions} from '../assets/js/layers/control-center/operations/cv-entry-options.js';

test('Entry display defaults to both and accepts only registered display IDs',()=>{
 for(const value of ['organization','title','both','inline'])assert.equal(normalizeEntryDisplay(value),value);
 for(const value of [undefined,null,'',true,1,{},[],'issuer','certificate','BOTH'])assert.equal(normalizeEntryDisplay(value),'both');
});
test('Display normalization preserves both stored texts without changing other row options',()=>{
 for(const section of ['experience','education','certifications','skills','languages','projects'])for(const display of ['organization','title','both',undefined,'invalid']){
  const row=normalizeCv({[section]:[{title:'Original title',organization:'Original organization',entry_display:display,visible:false,name_as_logo:true,name_logo_role:'wordmark',name_logo_target:'organization'}]})[section][0];
  if(config.entryDisplay.values.includes(display))assert.equal(row.entry_display,display);else assert.equal(Object.hasOwn(row,'entry_display'),false);
  assert.equal(normalizeEntryDisplay(row.entry_display),normalizeEntryDisplay(display));assert.equal(row.title,'Original title');assert.equal(row.organization,'Original organization');assert.equal(row.visible,false);assert.equal(row.name_logo_target,'organization');assert.equal(row.name_logo_role,'wordmark');
 }
});
test('Legacy rows keep display absent until an explicit menu choice is saved',()=>{
 const legacy=normalizeCv({certifications:[{title:'Certificate',organization:'Issuer',name_as_logo:true,name_logo_target:'organization',name_logo_role:'icon'}]});
 assert.equal(Object.hasOwn(legacy.certifications[0],'entry_display'),false);
 assert.equal(Object.hasOwn(normalizeCv(legacy).certifications[0],'entry_display'),false);
 assert.equal(normalizeCv({certifications:[{...legacy.certifications[0],entry_display:'both'}]}).certifications[0].entry_display,'both');
});
test('Entry datasets persist display independently from wordmark replacement and visibility',()=>{
 const value=entryOptions({dataset:{cvEntryDisplay:'title',cvNameLogo:'true',cvNameLogoRole:'wordmark',cvNameLogoTarget:'organization',cvVisible:'false'}});
 assert.equal(value.entry_display,'title');assert.equal(value.name_logo_target,'organization');assert.equal(value.visible,false);assert.equal(entryOptions({dataset:{}}).entry_display,'both');
});
test('Certificate choices are explicit while compact skills expose no second text choice',()=>{
 assert.deepEqual(config.sections.find(section=>section.id==='certifications').displayOptions,[{id:'organization',label:'Issuer only'},{id:'title',label:'Certificate only'},{id:'both',label:'Issuer and certificate'},{id:'inline',label:'Certificate and issuer, inline'}]);
 assert.equal(config.sections.find(section=>section.id==='skills').displayOptions,undefined);
 const cv=normalizeCv({certifications:[{title:'Title',organization:'Issuer',entry_display:'organization'}]});assert.equal(visibleCv(cv).certifications[0].entry_display,'organization');
});
