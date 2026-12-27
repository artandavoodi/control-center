import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeContactOverrides,profileContacts} from '../assets/js/layers/control-center/operations/cv-contact.js';
import {normalizeCv,visibleCv} from '../assets/js/layers/control-center/operations/cv-model.js';
import {build} from 'esbuild';
import {chromium,webkit} from '@playwright/test';

test('Profile contact overrides preserve canonical account identity and use absent fields as defaults',()=>{
 const account={first_name:'Original',last_name:'Identity',email:'account@example.test',phone:'+358401234567'},original=structuredClone(account);
 assert.deepEqual(normalizeContactOverrides(),{});
 assert.deepEqual(profileContacts(account,{email:' public@example.test '}),{...account,email:'public@example.test'});
 assert.deepEqual(profileContacts(account,{phone:'+4915123456789'}),{...account,phone:'+4915123456789'});
 assert.deepEqual(account,original);
 assert.deepEqual(profileContacts(account,{}),account);
});

test('Contact overrides reject unknown fields, wrong types, header injection and invalid phone/email values',()=>{
 for(const value of [null,[],true,'',1,{first_name:'Other'},{email:''},{phone:''},{email:null},{email:'x@example.test\r\nBcc: other@example.test'},{phone:'+35840\n1234567'},{phone:'0401234567'},{phone:'+01234567'},{phone:'+123456'},{phone:'+1234567890123456'},{email:'bad address@example.test'},{email:'name@-example.test'},{email:'name@example..test'},{email:'x'.repeat(65)+'@example.test'}])assert.throws(()=>normalizeContactOverrides(value),undefined,JSON.stringify(value));
 assert.deepEqual(normalizeContactOverrides({email:'artist+profile@example.test',phone:'+358401234567'}),{email:'artist+profile@example.test',phone:'+358401234567'});
});

test('Saved profiles keep canonical contacts while public and PDF projections use chosen display contacts',()=>{
 const saved=normalizeCv({first_name:'Public',last_name:'Person',email:'account@example.test',phone:'+358401234567',contact_overrides:{email:'public@example.test',phone:'+4915123456789'}});
 assert.equal(saved.email,'account@example.test');assert.equal(saved.phone,'+358401234567');
 assert.deepEqual(saved.contact_overrides,{email:'public@example.test',phone:'+4915123456789'});
 const visible=visibleCv(saved);assert.equal(visible.email,'public@example.test');assert.equal(visible.phone,'+4915123456789');
 assert.equal(saved.email,'account@example.test');
 assert.deepEqual(normalizeCv({...saved,contact_overrides:{}}).contact_overrides,{});
});

for(const [name,engine]of [['Chromium',chromium],['WebKit',webkit]])test(name+': personal More contact options validate overrides and restore account defaults',async()=>{
 const bundle=await build({stdin:{resolveDir:process.cwd(),contents:"import {bindCvContactOverrides} from './assets/js/layers/control-center/operations/cv-contact.js';window.bindContacts=bindCvContactOverrides;"},bundle:true,format:'iife',write:false});
 const browser=await engine.launch();
 try{
  const page=await browser.newPage();await page.setContent('<form><div><p data-cv-identity="email">account@example.test</p></div><div><p data-cv-identity="phone">+358401234567</p></div></form>');await page.addScriptTag({content:bundle.outputFiles[0].text});
  await page.evaluate(()=>{window.changes=0;window.contacts=window.bindContacts({host:document.querySelector('form'),icon:()=>'',changed:()=>window.changes++});});
  for(const [field,title,toggle,value]of [['email','Profile email options','Show another email instead','public@example.test'],['phone','Profile phone options','Show another phone number instead','+4915123456789']]){
   const more=page.locator('[data-cv-identity='+field+']').locator('..').getByRole('button',{name:'More',exact:true});await more.click();const dialog=page.getByRole('dialog',{name:title,exact:true}),input=dialog.locator('input');assert.equal(await input.isDisabled(),true);
   const before=await page.evaluate(()=>window.changes);await dialog.getByRole('switch',{name:toggle,exact:true}).click();assert.equal(await input.isDisabled(),false);assert.deepEqual(await page.evaluate(()=>window.contacts.read()),{});assert.equal(await page.evaluate(()=>window.changes),before);
   await dialog.getByRole('button',{name:'Apply',exact:true}).click();assert.deepEqual(await page.evaluate(()=>window.contacts.read()),{});assert.equal(await page.evaluate(()=>window.changes),before);
   await input.fill('partial');assert.equal(await page.evaluate(()=>document.querySelector('form').checkValidity()),true);await dialog.getByRole('button',{name:'Close '+title.toLowerCase(),exact:true}).click();await more.click();assert.equal(await input.inputValue(),'partial');assert.equal(await input.isDisabled(),false);assert.deepEqual(await page.evaluate(()=>window.contacts.read()),{});
   await dialog.getByRole('button',{name:'Apply',exact:true}).click();assert.deepEqual(await page.evaluate(()=>window.contacts.read()),{});assert.equal(await page.evaluate(()=>window.changes),before);
   await input.fill(value);assert.equal(await page.evaluate(()=>document.querySelector('form').checkValidity()),true);assert.deepEqual(await page.evaluate(()=>window.contacts.read()),{});await dialog.getByRole('button',{name:'Apply',exact:true}).click();assert.deepEqual(await page.evaluate(()=>window.contacts.read()),{[field]:value});
   await dialog.getByRole('switch',{name:toggle,exact:true}).click();assert.deepEqual(await page.evaluate(()=>window.contacts.read()),{});await dialog.getByRole('button',{name:'Close '+title.toLowerCase(),exact:true}).click();
  }
  assert.equal(await page.locator('[data-cv-identity=email]').textContent(),'account@example.test');assert.equal(await page.locator('[data-cv-identity=phone]').textContent(),'+358401234567');assert.equal(await page.evaluate(()=>window.changes),4);
 }finally{await browser.close();}
});
