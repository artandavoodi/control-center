import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
let source;
test.beforeAll(async()=>{
 const result=await build({stdin:{resolveDir:new URL('../../',import.meta.url).pathname,contents:`import {personalFields,bindPersonalFields} from './assets/js/layers/control-center/operations/profile-personal.js';const e=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');window.mountNationality=()=>{document.body.innerHTML='<main class="control-center-app"><form id="identity"></form></main>';const form=document.getElementById('identity');form.innerHTML=personalFields({nationality:'IR'},e)+'<label>Country or region<select name="country_code"><option value="IR">Iran</option><option value="HR">Croatia</option></select></label>';bindPersonalFields(form,path=>'<span class="control-center-operation-icon" aria-hidden="true"></span>');window.submitted=0;form.onsubmit=event=>{event.preventDefault();window.submitted++;};window.identityValues=()=>Object.fromEntries(new FormData(form));};`},bundle:true,format:'iife',write:false});source=result.outputFiles[0].text;
});
test.beforeEach(async({page})=>{
 await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');await page.addStyleTag({url:'/registry/tokens/manifests/tokens.css'});await page.addStyleTag({url:'/assets/css/layers/control-center/operations.css'});await page.addScriptTag({content:source});await page.evaluate(()=>window.mountNationality());
});
test('Nationality displays the registered flag in the field and searchable choices without changing country codes',async({page})=>{
 const trigger=page.getByRole('button',{name:'Nationality: Iranian',exact:true});await expect(trigger).toBeVisible();await expect(trigger.locator('img')).toHaveAttribute('src',/core\/identity\/profile\/iran-lion-sun\.svg/);
 await expect.poll(()=>trigger.locator('img').evaluate(image=>image.complete&&image.naturalWidth>0)).toBe(true);
 await trigger.click();const picker=page.getByRole('dialog',{name:'Nationality',exact:true});await expect(picker).toBeVisible();
 await picker.getByRole('searchbox',{name:'Search nationalities',exact:true}).fill('Iranian');const iran=picker.getByRole('radio',{name:'Iranian',exact:true});await expect(iran).toHaveAttribute('aria-checked','true');await expect(iran.locator('img')).toHaveAttribute('src',/iran-lion-sun\.svg/);
 await picker.getByRole('searchbox').fill('Croatia');await picker.getByRole('radio',{name:'Croatia',exact:true}).click();await expect(picker).not.toBeVisible();
 expect(await page.evaluate(()=>window.identityValues())).toMatchObject({nationality:'HR',country_code:'IR'});await expect(page.getByRole('button',{name:'Nationality: Croatia',exact:true})).toBeFocused();expect(await page.evaluate(()=>window.submitted)).toBe(0);
});
test('Nationality supports keyboard selection, cancellation and stable theme-aware field tokens',async({page})=>{
 const trigger=page.getByRole('button',{name:'Nationality: Iranian',exact:true});
 for(const theme of ['light','dark']){
  await page.evaluate(theme=>document.documentElement.dataset.themeEffective=theme,theme);const before=await trigger.evaluate(node=>{const style=getComputedStyle(node);return [style.borderColor,style.backgroundColor,style.borderWidth];});await trigger.hover();const after=await trigger.evaluate(node=>{const style=getComputedStyle(node);return [style.borderColor,style.backgroundColor,style.borderWidth];});expect(after).toEqual(before);
 }
 await trigger.click();const picker=page.getByRole('dialog',{name:'Nationality',exact:true});await picker.getByRole('searchbox').fill('Iranian');await picker.getByRole('searchbox').press('ArrowDown');await expect(picker.getByRole('radio',{name:'Iranian',exact:true})).toBeFocused();await picker.getByRole('radio',{name:'Iranian',exact:true}).press('Space');await expect(picker).not.toBeVisible();
 await trigger.click();await picker.getByRole('searchbox').fill('Croatia');await picker.getByRole('searchbox').press('Escape');await expect(picker).not.toBeVisible();expect(await page.evaluate(()=>window.identityValues())).toMatchObject({nationality:'IR',country_code:'IR'});expect(await page.evaluate(()=>window.submitted)).toBe(0);
});
test('Nationality flags share one frame and choices meet the search and bottom edges',async({page})=>{
 await page.getByRole('button',{name:'Nationality: Iranian',exact:true}).click();
 const picker=page.getByRole('dialog',{name:'Nationality',exact:true});
 const geometry=await picker.evaluate(panel=>{
  const iran=panel.querySelector('[role=radio][aria-checked=true]'),flag=iran.querySelector('.ui-nationality-flag'),content=flag.parentElement;
  const frames=[...panel.querySelectorAll('.ui-nationality-flag')].map(node=>{const s=getComputedStyle(node);return [s.width,s.height];});
  const list=panel.querySelector('[role=radiogroup]'),search=panel.querySelector('.ui-nationality-search');
  return {frames,horizontal:getComputedStyle(content).display==='flex'&&getComputedStyle(content).flexDirection==='row',bottomPadding:getComputedStyle(panel).paddingBottom,listPadding:getComputedStyle(list).paddingBottom,innerPadding:getComputedStyle(panel.querySelector('header')).paddingTop,gap:Math.abs(list.getBoundingClientRect().top-search.getBoundingClientRect().bottom)};
 });
 expect(geometry.frames.length).toBeGreaterThan(1);expect(new Set(geometry.frames.map(frame=>frame.join(':'))).size).toBe(1);expect(geometry.horizontal).toBe(true);expect(geometry.bottomPadding).toBe('0px');expect(geometry.listPadding).toBe(geometry.innerPadding);expect(parseFloat(geometry.listPadding)).toBeGreaterThan(0);expect(geometry.gap).toBeLessThan(1);
});
