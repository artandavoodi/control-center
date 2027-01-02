import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
let bundle;
test.beforeAll(async()=>{bundle=(await build({stdin:{resolveDir:fileURLToPath(new URL('../../',import.meta.url)),contents:`import {bindCvLinks} from './assets/js/layers/control-center/operations/cv-links.js';import {monochromeIcon} from './assets/js/layers/control-center/operations/assets.js';import './assets/js/layers/control-center/operations/shared/close-button.js';window.mountLinks=links=>{document.body.innerHTML='<main class="control-center-app"><section class="control-center-cv" id="links"></section><p role="status"></p></main>';window.linkSource=structuredClone(links);window.links=bindCvLinks({host:document.getElementById('links'),cv:{links},e:value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),icon:monochromeIcon,changed:()=>{},status:document.querySelector('[role=status]')});};`},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.ttf':'binary','.css':'text'},plugins:[{name:'worker-text',setup(b){b.onLoad({filter:/pdf\.worker\.mjs$/},async a=>({contents:await readFile(a.path,'utf8'),loader:'text'}));}}],logLevel:'silent'})).outputFiles[0].text;});
test.beforeEach(async({page})=>{await page.route('https://**',route=>route.abort());await page.route('**/social-link-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body></body></html>'}));await page.goto('/social-link-fixture');await page.addScriptTag({content:bundle});});
test('LinkedIn fill/read/blur/refill retains trailing slash, nested paths and absolute company URLs',async({page})=>{
 const urls=['https://www.linkedin.com/in/example/','https://www.linkedin.com/in/example/?trk=review#about','https://www.linkedin.com/in/example/details/experience/','https://www.linkedin.com/company/example/?trk=review#about','https://linkedin.com/in/example/','http://www.linkedin.com/in/example/'];
 await page.evaluate(urls=>window.mountLinks(urls.map((url,i)=>({platform:'linkedin_url',label:'Saved '+i,url}))),urls);
 expect(await page.evaluate(()=>window.links.read().map(row=>row.url))).toEqual(urls);
 for(const input of await page.getByRole('textbox',{name:'LinkedIn profile',exact:true}).all())await input.evaluate(node=>node.dispatchEvent(new Event('blur')));
 expect(await page.evaluate(()=>{const first=window.links.read();window.links.fill({links:first});return window.links.read().map(row=>row.url);})).toEqual(urls);
 const input=page.getByRole('textbox',{name:'LinkedIn profile',exact:true}).first();await input.fill('edited/?trk=review#about');await input.evaluate(node=>node.dispatchEvent(new Event('blur')));expect(await page.evaluate(()=>window.links.read()[0].url)).toBe('https://www.linkedin.com/in/edited/?trk=review#about');
});
test('Medium is selectable without changing saved custom links, including article fragments',async({page})=>{
 const source=[{platform:'website',label:'Existing custom publication',url:'https://journal.example.test/post#notes'},{platform:'medium_url',label:'Saved Medium article',url:'https://medium.com/@example/story-123?source=profile#section'}];await page.evaluate(source=>window.mountLinks(source),source);
 await expect(page.getByRole('combobox',{name:'Platform',exact:true}).first().locator('option[value=medium_url]')).toHaveText('Medium');
 expect(await page.evaluate(()=>window.links.read().map(({platform,label,url})=>({platform,label,url})))).toEqual(source);
 const input=page.getByRole('textbox',{name:'Medium',exact:true});await input.evaluate(node=>node.dispatchEvent(new Event('blur')));expect(await page.evaluate(()=>window.links.read()[1].url)).toBe(source[1].url);
 expect(await page.evaluate(()=>window.linkSource)).toEqual(source);
});
