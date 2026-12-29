import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';

let source;
test.beforeAll(async()=>{
 const result=await build({stdin:{contents:`
  import config from './assets/data/control-center/cv.json';
  import {bindCvEntryOptions,entryOptions} from './assets/js/layers/control-center/operations/cv-entry-options.js';
  import {personalDetailsMarkup} from './assets/js/layers/control-center/operations/profile-personal.js';
  import {mountCvPublicProfile} from './assets/js/layers/control-center/operations/cv-public-profile.js';
  import {normalizeCv} from './assets/js/layers/control-center/operations/cv-model.js';
  window.mountEntry=(id,value={})=>{
   const entry=document.createElement('article');entry.innerHTML='<button class="global-close-button">Remove</button><div class="control-center-cv-logo"></div>';document.body.replaceChildren(entry);
   bindCvEntryOptions({entry,value,section:config.sections.find(section=>section.id===id),changed:()=>{window.savedEntry=entryOptions(entry);},icon:()=>'<svg aria-hidden="true"></svg>'});
  };
  window.birthMarkup=()=>personalDetailsMarkup({date_of_birth:'2000-06-15'},String,path=>'<span data-registered-icon="'+path+'"></span>',{dobDisplay:'age'},'2026-12-13');
  window.mountPublic=(overrides={})=>{
   const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
   const canvas=document.createElement('canvas');canvas.width=canvas.height=32;canvas.getContext('2d').fillRect(0,0,32,32);const logo=canvas.toDataURL();
   const file={id:'96000000-0000-0000-0000-000000000001',name:'Certificate PDF'};
   document.body.dataset.cvPublic='true';document.body.innerHTML='<div class="control-center-app"><main class="control-center-cv-public"><div id="profile-fixture"></div></main></div>';
   const cv=normalizeCv({first_name:'Public',last_name:'Person',email:'public@example.test',personal_details:{date_of_birth:'2000-06-15'},documents:[file],
    experience:[{title:'Designer',organization:'Company',start:'2024-06-15',date_precision:'month-year',url:'https://example.test/career',logos:overrides.iconFixtures?{icon:logo}:{symbol:logo}}],
    education:[{title:'Degree',organization:'University',start:'2020-09-10',date_precision:'full-date'}],
    certifications:[{title:'Certificate',organization:'Institute',start:'2023-04-15',date_precision:'month-year',documents:[file]}],
    skills:[{title:'Design',organization:'80%'},{title:'Product strategy',organization:'60%'}],languages:[{title:'English',organization:'Fluent'},{title:'French',organization:'Basic'}],
    links:[{label:'Portfolio',url:'https://example.test/work',logos:{favicon:logo}}],
    publicPresentation:{photo:false,useNameLogo:true,nameLogoRole:'wordmark',brandLogos:{wordmark:logo,...(overrides.iconFixtures?{icon:logo}:{})},brandLogoRole:'wordmark',dobDisplay:'age',entryLogoRole:'wordmark',...overrides}});
   const mounted=mountCvPublicProfile({host:document.getElementById('profile-fixture'),cv,e:escape,icon:()=>'<svg class="control-center-operation-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="2"/></svg>',chrome:false,documentUrl:file=>'https://example.test/file/'+file.id});
   mounted.root.dataset.tabsPosition=cv.publicPresentation.tabsPosition;return mounted.root.outerHTML;
  };
 `,resolveDir:fileURLToPath(new URL('../../',import.meta.url)),sourcefile:'cv-presentation-options-fixture.js'},bundle:true,write:false,format:'iife',platform:'browser',logLevel:'silent'});
 source=result.outputFiles[0].text;
});
test.beforeEach(async({page})=>{await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');await page.addScriptTag({content:source});});

test('Entry More keeps subtype controls hidden until Use logo for name is enabled',async({page})=>{
 await page.evaluate(()=>window.mountEntry('experience'));
 await page.getByRole('button',{name:'More',exact:true}).click();
 const role=page.getByLabel('Logo type',{exact:true}),target=page.getByLabel('Replace text',{exact:true});
 await expect(role).toBeHidden();await expect(role).toBeDisabled();await expect(target).toBeHidden();
 await page.getByRole('switch',{name:'Use logo for name',exact:true}).click();
 await expect(role).toBeVisible();await expect(role).toBeEnabled();await expect(target).toBeVisible();
 await role.selectOption('favicon');await expect(target).toBeHidden();await expect(page.getByLabel('Display',{exact:true})).toHaveValue('both');await page.getByRole('switch',{name:'Use logo for name',exact:true}).click();
 await expect(role).toBeHidden();await expect(target).toBeHidden();
 expect(await page.evaluate(()=>window.savedEntry)).toMatchObject({name_as_logo:false,name_logo_role:'favicon'});
});
test('Experience, education and certification entries independently retain date precision',async({page})=>{
 for(const section of ['experience','education','certifications']){
  await page.evaluate(section=>window.mountEntry(section),section);await page.getByRole('button',{name:'More',exact:true}).click();
  const precision=page.getByLabel('Date display',{exact:true});await expect(precision).toHaveValue('full-date');await precision.selectOption('month-year');
  expect(await page.evaluate(()=>window.savedEntry.date_precision)).toBe('month-year');
  await page.getByRole('button',{name:/^Close .* options$/}).click();await page.getByRole('button',{name:'More',exact:true}).click();await expect(precision).toHaveValue('month-year');
 }
 await page.evaluate(()=>window.mountEntry('skills'));await page.getByRole('button',{name:'More',exact:true}).click();await expect(page.getByLabel('Date display',{exact:true})).toHaveCount(0);
});
test('Age markup contains no raw birthday and uses its registered icon slot',async({page})=>{
 const markup=await page.evaluate(()=>window.birthMarkup());expect(markup).not.toContain('2000-06-15');
 await page.setContent(markup);await expect(page.getByLabel('Age',{exact:true})).toHaveText('26');await expect(page.locator('[data-registered-icon]')).toHaveAttribute('data-registered-icon','core/identity/profile/age.svg');
});
async function publicFixture(page,settings={}){
 await page.addStyleTag({content:await readFile(new URL('../../registry/tokens/manifests/tokens.css',import.meta.url),'utf8')});
 await page.addStyleTag({url:'/assets/css/layers/control-center/operations.css'});
 await page.evaluate(settings=>window.mountPublic(settings),settings);
}
test('Compact skills and languages share left-aligned names and right-aligned indicators without overflow',async({page})=>{
 for(const meterView of ['default','compact','custom']){
  await publicFixture(page,{meterView,meterGap:22});
  for(const name of ['Skills','Languages']){
   await page.getByRole('tab',{name,exact:true}).click();
   const row=page.locator('[data-workspace-panel]:not([hidden]) .ui-proficiency-row');
   const bounds=await row.evaluateAll(nodes=>nodes.map(node=>{const box=node.getBoundingClientRect(),panel=node.closest('[data-workspace-panel]'),parent=panel.parentElement.getBoundingClientRect(),name=node.querySelector(':scope > span:not([class])').getBoundingClientRect(),meter=node.querySelector('[role=meter]').getBoundingClientRect();return {width:box.width,parent:parent.width,center:box.left+box.width/2,parentCenter:parent.left+parent.width/2,name:name.left,meter:meter.right};}));
   expect(bounds).toHaveLength(2);for(const box of bounds){expect(box.width).toBeLessThanOrEqual(box.parent+1);if(meterView!=='default'){expect(box.width).toBeLessThan(box.parent);expect(Math.abs(box.center-box.parentCenter)).toBeLessThan(1);}}
   expect(Math.abs(bounds[0].name-bounds[1].name)).toBeLessThan(1);expect(Math.abs(bounds[0].meter-bounds[1].meter)).toBeLessThan(1);
   if(meterView==='custom')for(const entry of await row.all())await expect(entry).toHaveCSS('column-gap','22px');
  }
 }
});
test('Public profile binds DOB mode, entry date precision and library document links',async({page})=>{
 await publicFixture(page);
 await expect(page.getByLabel('Age',{exact:true})).toContainText(/^\d+$/);await expect(page.getByLabel('Age',{exact:true}).locator('.control-center-operation-icon')).toHaveCount(1);
 await expect(page.getByRole('link',{name:'Certificate PDF'})).toHaveAttribute('href',/\/file\/96000000/);
 await page.getByRole('tab',{name:'Experience',exact:true}).click();await expect(page.locator('time')).toHaveText('Jun 2024');await expect(page.locator('time')).toHaveAttribute('datetime','2024-06');
 await page.getByRole('tab',{name:'Education',exact:true}).click();await expect(page.locator('[data-workspace-panel=education] time')).toHaveText(/^10 Sept? 2020$/);
 await page.getByRole('tab',{name:'Certifications',exact:true}).click();await expect(page.locator('[data-workspace-panel=certifications] time')).toHaveText('Apr 2023');await expect(page.locator('[data-workspace-panel=certifications] a')).toHaveAttribute('href',/\/file\/96000000/);
});
test('Opacity interaction applies only to requested public anchors and removes tooltip triggers',async({page})=>{
 await publicFixture(page,{linkInteraction:'opacity'});
 const document=page.getByRole('link',{name:'Certificate PDF'});await expect(document).not.toHaveClass(/ui-hover-tooltip/);await expect(document).not.toHaveAttribute('data-label',/.+/);
 const quiet=await document.evaluate(node=>getComputedStyle(node).opacity);expect(Number(quiet)).toBeLessThan(1);
 await document.focus();await expect(document).toHaveCSS('opacity','1');
 await expect(page.locator('a[href^="mailto:"]')).not.toHaveAttribute('data-profile-link-interaction',/.+/);
 await expect(page.getByRole('tab',{name:'Experience',exact:true})).not.toHaveAttribute('data-profile-link-interaction',/.+/);
 await page.getByRole('tab',{name:'Experience',exact:true}).click();await expect(page.locator('[data-workspace-panel=experience] a')).toHaveAttribute('data-profile-link-interaction','opacity');await expect(page.locator('[data-workspace-panel=experience] a')).not.toHaveClass(/ui-hover-tooltip/);
 await page.getByRole('tab',{name:'Links',exact:true}).click();await expect(page.getByRole('link',{name:'Portfolio',exact:true})).toHaveAttribute('data-profile-link-interaction','opacity');
});
test('Default tooltip mode preserves profile, career and document tooltips',async({page})=>{
 await publicFixture(page);
 await expect(page.getByRole('link',{name:'Certificate PDF'})).toHaveClass(/ui-hover-tooltip/);
 await page.getByRole('tab',{name:'Experience',exact:true}).click();await expect(page.locator('[data-workspace-panel=experience] a')).toHaveAttribute('data-label','https://example.test/career');
 await page.getByRole('tab',{name:'Links',exact:true}).click();await expect(page.getByRole('link',{name:'Portfolio',exact:true})).toHaveClass(/ui-hover-tooltip/);
});
test('Actual fallback logo role and public spacing controls affect canonical layout',async({page})=>{
 await publicFixture(page,{symbolLogoScale:150,wordmarkLogoScale:75,logoCompanyGap:22,logoNameGap:18,publicSideMargin:14,bottomSpacing:40,footerGap:26,tabsPosition:'bottom'});
 const root=page.locator('.control-center-cv-public-profile');await expect(root).toHaveCSS('padding-bottom','40px');await expect(page.locator('[data-public-hero]')).toHaveCSS('gap','18px');await expect(page.locator('[data-public-sections] > nav')).toHaveCSS('padding-top','26px');
 const hero=page.locator('[data-public-hero]');expect(await hero.evaluate(node=>Math.abs(node.getBoundingClientRect().width-(node.parentElement.getBoundingClientRect().width-28)))).toBeLessThan(1);
 await page.getByRole('tab',{name:'Experience',exact:true}).click();await expect(page.locator('.control-center-cv-public-entry')).toHaveAttribute('data-logo-role','symbol');await expect(page.locator('.control-center-cv-public-entry > div')).toHaveCSS('column-gap','22px');
 const ratio=await page.locator('.control-center-cv-public-entry-logo img').evaluate(node=>parseFloat(getComputedStyle(node).height)/node.parentElement.getBoundingClientRect().width);expect(ratio).toBeCloseTo(1);
 await expect(page.locator('.control-center-cv-public-entry')).toHaveCSS('--cv-logo-scale','1.5');
 await expect(page.locator('.control-center-cv-public-name h1 > img')).toHaveAttribute('data-logo-role','wordmark');
});
test('Icon role uses square 24px to 72px boxes for name, branding and employer icons',async({page})=>{
 for(const [iconLogoScale,size]of [[100,24],[300,72]]){
  await publicFixture(page,{iconFixtures:true,iconLogoScale,nameLogoRole:'icon',entryLogoRole:'icon'});
  const name=page.locator('.control-center-cv-public-name h1 > img');await expect(name).toHaveCSS('width',size+'px');await expect(name).toHaveCSS('height',size+'px');await expect(name).toHaveCSS('object-fit','contain');
  await page.getByRole('tab',{name:'Experience',exact:true}).click();const employer=page.locator('.control-center-cv-public-entry-logo img');await expect(employer).toHaveCSS('width',size+'px');await expect(employer).toHaveCSS('height',size+'px');
  const centers=await page.locator('.control-center-cv-public-entry').evaluate(node=>['.control-center-cv-public-entry-logo','[data-entry-organization]'].map(selector=>{const box=node.querySelector(selector).getBoundingClientRect();return box.top+box.height/2;}));expect(Math.abs(centers[0]-centers[1])).toBeLessThan(1);
  await publicFixture(page,{iconFixtures:true,iconLogoScale,useNameLogo:false,brandLogoRole:'icon'});const brand=page.locator('.control-center-cv-public-logo');await expect(brand).toHaveCSS('width',size+'px');await expect(brand).toHaveCSS('height',size+'px');
 }
});
test('Public name artwork follows the assigned logo colour and restores the original when cleared',async({page})=>{
 const original='data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#ff0000" d="M2 2H22V22H2Z"/></svg>').toString('base64');
 let color='#123456';await page.route('https://hahtbepdrjkjluhespbs.supabase.co/**',route=>route.fulfill({json:{first_name:'Colour',last_name:'Profile',publicPresentation:{useNameLogo:true,nameLogoRole:'wordmark',brandLogos:{wordmark:original},...(color?{logoColor:color}:{})}}}));
 await page.goto('/profile/?name=colour-profile&ref=9800000000000000');const logo=page.locator('.control-center-cv-public-name h1 > img');
 await expect(logo).toBeVisible();await expect.poll(async()=>Buffer.from((await logo.getAttribute('src')).split(',')[1],'base64').toString('utf8')).toContain('#123456');
 color='';await page.reload();await expect(logo).toHaveAttribute('src',original);
});
