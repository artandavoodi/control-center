import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';

let source,controlled;
test.beforeAll(async()=>{
 const options={stdin:{resolveDir:fileURLToPath(new URL('../../',import.meta.url)),contents:"import {mountInternalDocumentFixture} from './scripts/internal-document-fixture.mjs';window.mountInternalDocumentFixture=mountInternalDocumentFixture;"},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.ttf':'binary','.css':'text'},logLevel:'silent'};
 const worker={name:'layout-test-worker',setup(build){build.onLoad({filter:/pdf\.worker\.mjs$/},async args=>({contents:await readFile(args.path,'utf8'),loader:'text'}));}};
 source=(await build({...options,plugins:[worker]})).outputFiles[0].text;
 controlled=(await build({...options,plugins:[worker,{name:'controlled-internal-preview',setup(build){
  build.onResolve({filter:/\/cv-internal-document-pdf\.js$/},args=>({path:args.path,namespace:'controlled-internal-pdf'}));
  build.onLoad({filter:/.*/,namespace:'controlled-internal-pdf'},()=>({contents:`export function internalDocumentPdf(value){return new Promise(resolve=>{(window.internalPdfJobs||=[]).push({value:structuredClone(value),resolve:()=>resolve(new TextEncoder().encode(JSON.stringify(value)))});});}`}));
  build.onResolve({filter:/\/shared\/agreement-pdf-view\.js$/},args=>({path:args.path,namespace:'controlled-internal-view'}));
  build.onLoad({filter:/.*/,namespace:'controlled-internal-view'},()=>({contents:`export async function printAgreementPdf(){};export async function renderAgreementPdf(container,url,{signal}){const value=await(await fetch(url)).json();return new Promise(resolve=>{(window.internalRenderJobs||=[]).push({signal,value,resolve:()=>{if(!signal.aborted){const canvas=document.createElement('canvas');canvas.textContent=value.body+' / '+value.layout.fontSize;container.replaceChildren(canvas);}resolve();}});});}`}));
 }}]})).outputFiles[0].text;
});

test.beforeEach(async({page},testInfo)=>{
 await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');
 for(const style of ['00-orchestrator/00-control-center-all.css','shared/themes.css','shared/loaders.css','operations.css','shared/close-button.css','shared/toggle.css'])await page.addStyleTag({url:'/assets/css/layers/control-center/'+style});
 await page.addScriptTag({content:testInfo.title.includes('cancellation')?controlled:source});await page.evaluate(()=>window.mountInternalDocumentFixture());
 await page.getByRole('tab',{name:'Internal documents',exact:true}).click();await page.getByRole('button',{name:'Add document',exact:true}).click();
});
const dialog=page=>page.getByRole('dialog',{name:'Internal document',exact:true});
const preview=page=>dialog(page).locator('[data-internal-preview]');
const layout=page=>dialog(page).getByRole('tab',{name:'Layout',exact:true}).click();
const range=(page,name)=>dialog(page).getByRole('slider',{name,exact:true});
const setRange=(page,name,value)=>range(page,name).evaluate((input,value)=>{input.value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}));},value);
async function fill(page,body='Unsaved internal document text.'){
 await dialog(page).getByRole('textbox',{name:'Document title',exact:true}).fill('Live layout');
 await dialog(page).getByRole('textbox',{name:'Body',exact:true}).fill(body);
}
const noWrites=async page=>expect(await page.evaluate(()=>({saves:window.internalFixture.saveCalls,exports:window.internalFixture.exportCalls,files:window.internalFixture.rows.length}))).toEqual({saves:0,exports:0,files:0});

test('Cover letters use canonical identity choices and layout presets through private save reopen and export',async({page},info)=>{
 test.setTimeout(90000);
 const url='https://example.test/profile/?name=synthetic-staff&ref=1234567890123456';
 await dialog(page).getByRole('button',{name:'Close document',exact:true}).click();
 await page.evaluate(url=>{window.internalFixture.documentDefaults={sender:'Canonical Staff',signerName:'Canonical Staff',contactEmail:'account@example.test',contactPhone:'+38512345678',profileUrl:url};},url);
 await page.getByRole('button',{name:'Add document',exact:true}).click();
 await fill(page,'Dear hiring team,\n\nThis draft is tailored for the stated opportunity.\n\nKind regards,\nSynthetic Staff');
 await dialog(page).getByRole('combobox',{name:'Type',exact:true}).selectOption('cover-letter');await dialog(page).getByRole('textbox',{name:'Recipient',exact:true}).fill('Recruitment team\nExample organization');await dialog(page).getByRole('textbox',{name:'Subject',exact:true}).fill('Application for the stated role');
 await dialog(page).getByRole('tab',{name:'Header',exact:true}).click();await dialog(page).getByRole('button',{name:'Use account details',exact:true}).click();await expect(dialog(page).getByRole('textbox',{name:'Sender',exact:true})).toHaveValue('Canonical Staff');await expect(dialog(page).getByRole('textbox',{name:'Contact email',exact:true})).toHaveValue('account@example.test');
 await dialog(page).getByRole('textbox',{name:'Contact email',exact:true}).fill('opportunity@example.test');await dialog(page).getByRole('button',{name:'Use published profile link',exact:true}).click();await expect(dialog(page).getByRole('textbox',{name:'Professional profile URL',exact:true})).toHaveValue(url);await dialog(page).getByRole('textbox',{name:'Profile link label',exact:true}).fill('Read my professional profile');
 await layout(page);const template=dialog(page).getByRole('combobox',{name:'Document layout',exact:true});await template.selectOption('letter');await expect(range(page,'Left margin')).toHaveValue('54');await dialog(page).getByRole('combobox',{name:'Contact placement',exact:true}).selectOption('header');await dialog(page).getByRole('combobox',{name:'Profile link placement',exact:true}).selectOption('footer');
 await setRange(page,'Left margin',55);await expect(template).toHaveValue('custom');page.once('dialog',prompt=>prompt.dismiss());await template.selectOption('compact');await expect(template).toHaveValue('custom');await expect(range(page,'Left margin')).toHaveValue('55');page.once('dialog',prompt=>prompt.accept());await template.selectOption('letter');await expect(range(page,'Left margin')).toHaveValue('54');
 await expect(preview(page)).toHaveAttribute('data-render-state','ready',{timeout:30000});await expect(preview(page).locator('canvas').first()).toContainText('opportunity@example.test');await expect(preview(page).locator('canvas').first()).toContainText('Read my professional profile');await noWrites(page);await dialog(page).screenshot({path:info.outputPath('private-cover-letter-layout.png')});
 await dialog(page).locator('[data-internal-save]').click();await expect(dialog(page).locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved',{timeout:30000});
 const saved=await page.evaluate(()=>({source:[...window.internalFixture.sources.values()][0],files:window.internalFixture.rows}));expect(saved.source.content).toMatchObject({category:'cover-letter',recipient:'Recruitment team\nExample organization',contactEmail:'opportunity@example.test',profileUrl:url,profileLinkLabel:'Read my professional profile',layout:{marginLeft:54,profileLinkPlacement:'footer',contactPlacement:'header'}});expect(saved.files.every(file=>!file.public_visible)).toBe(true);
 await dialog(page).getByRole('button',{name:'Close document',exact:true}).click();await page.locator('[data-internal-edit]').click();await dialog(page).getByRole('tab',{name:'Content',exact:true}).click();await expect(dialog(page).getByRole('combobox',{name:'Type',exact:true})).toHaveValue('cover-letter');await expect(dialog(page).getByRole('textbox',{name:'Recipient',exact:true})).toHaveValue('Recruitment team\nExample organization');await layout(page);await expect(template).toHaveValue('letter');await expect(dialog(page).getByRole('combobox',{name:'Profile link placement',exact:true})).toHaveValue('footer');
 const pending=page.waitForEvent('download');await dialog(page).getByRole('button',{name:'Download PDF',exact:true}).click();expect(await (await pending).path()).toBeTruthy();
});

test('Field More controls label only their own section and preview without saving',async({page})=>{
 await fill(page);await dialog(page).getByRole('textbox',{name:'Subject',exact:true}).fill('Job application');await dialog(page).getByRole('textbox',{name:'Recipient',exact:true}).fill('Hiring team');
 for(const [field,title] of [['subject','Subject'],['recipient','Recipient'],['category','Type']]){
  await dialog(page).locator(`[data-internal-field=${field}]`).getByRole('button',{name:'More',exact:true}).click();
  const options=page.getByRole('dialog',{name:title,exact:true});await expect(options.getByRole('switch',{name:'Show label',exact:true})).toHaveAttribute('aria-checked','false');
  await options.getByRole('switch',{name:'Show label',exact:true}).click();await options.getByRole('button',{name:'Close '+title.toLowerCase(),exact:true}).click();
 }
 await layout(page);await expect(preview(page)).toHaveAttribute('data-render-state','ready',{timeout:30000});
 const canvas=preview(page).locator('canvas').first();await expect(canvas).toContainText('Subject: Job application');await expect(canvas).toContainText('Recipient: Hiring team');await expect(canvas).toContainText('Type: Motivation letter');await noWrites(page);
});

test('Letter typography and manually entered contacts update actual PDF preview with tokenized groups',async({page},testInfo)=>{
 test.setTimeout(60000);await fill(page,'Custom letter body remains selectable.');await dialog(page).getByRole('textbox',{name:'Subject',exact:true}).fill('Independent subject');
 await dialog(page).getByRole('tab',{name:'Header',exact:true}).click();await dialog(page).getByRole('switch',{name:'Show date',exact:true}).click();await dialog(page).locator('[name=date]').fill('2026-12-26');
 await dialog(page).getByRole('textbox',{name:'Contact email',exact:true}).fill('letters@example.test');await dialog(page).getByRole('textbox',{name:'Contact phone',exact:true}).fill('+385 01 234 567');await layout(page);
 await expect(dialog(page).getByRole('group',{name:'Letter typography',exact:true})).toBeVisible();await expect(dialog(page).getByRole('group',{name:'Date typography',exact:true})).toBeVisible();
 await expect(range(page,'Contact font size')).toBeHidden();await dialog(page).getByRole('combobox',{name:'Contact placement',exact:true}).selectOption('both');await expect(range(page,'Contact font size')).toBeVisible();
 await setRange(page,'Title font size',25);await setRange(page,'Subject font size',18);await setRange(page,'Date font size',15);await setRange(page,'Date opacity',40);await dialog(page).getByRole('combobox',{name:'Date alignment',exact:true}).selectOption('right');await setRange(page,'Contact font size',12);await setRange(page,'Contact opacity',70);
 await expect(range(page,'Date opacity').locator('..').locator('output')).toHaveText('40 %');await expect(preview(page)).toHaveAttribute('data-render-state','ready',{timeout:30000});await expect(preview(page).locator('canvas').first()).toContainText('letters@example.test');await expect(preview(page).locator('canvas').first()).toContainText('Independent subject');await noWrites(page);
 await page.screenshot({path:testInfo.outputPath('internal-letter-customization.png')});
 await dialog(page).getByRole('combobox',{name:'Contact placement',exact:true}).selectOption('none');await expect(range(page,'Contact font size')).toBeHidden();await expect(preview(page)).toHaveAttribute('data-render-state','ready',{timeout:30000});await expect(preview(page).locator('canvas').first()).not.toContainText('letters@example.test');await noWrites(page);
});

test('Opening legacy sources and changing tabs does not materialize custom defaults or add revisions',async({page})=>{
 await fill(page);await dialog(page).locator('[data-internal-save]').click();await expect(dialog(page).locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved',{timeout:30000});
 const before=await page.evaluate(()=>({content:structuredClone([...window.internalFixture.sources.values()][0].content),saves:window.internalFixture.saveCalls,exports:window.internalFixture.exportCalls,files:window.internalFixture.rows.length}));
 expect(before.content).not.toHaveProperty('showCategoryLabel');expect(before.content).not.toHaveProperty('contactEmail');expect(before.content.layout).not.toHaveProperty('titleFontSize');
 await dialog(page).getByRole('button',{name:'Close document',exact:true}).click();await page.getByRole('button',{name:'Live layout',exact:true}).click();await layout(page);
 await expect(dialog(page).getByRole('group',{name:'Date typography',exact:true})).toBeHidden();await expect(preview(page)).toHaveAttribute('data-render-state','ready',{timeout:30000});await expect(dialog(page).locator('[data-internal-save]')).toHaveAttribute('data-save-state','unchanged');
 await dialog(page).locator('[data-internal-save]').click();await expect(dialog(page).locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');
 expect(await page.evaluate(()=>({content:[...window.internalFixture.sources.values()][0].content,saves:window.internalFixture.saveCalls,exports:window.internalFixture.exportCalls,files:window.internalFixture.rows.length}))).toEqual(before);
});

test('Custom letter settings survive saving and reopening without changing the prior export',async({page})=>{
 test.setTimeout(60000);await fill(page);await dialog(page).locator('[data-internal-save]').click();await expect(dialog(page).locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');
 const first=await page.evaluate(async()=>{const f=window.internalFixture,row=[...f.sources.values()][0],key='control-center-cv-files/'+f.user.id+'/'+row.export_file_id;return {id:row.export_file_id,bytes:Array.from(new Uint8Array(await f.objects.get(key).arrayBuffer()))};});
 await dialog(page).locator('[data-internal-field=subject]').getByRole('button',{name:'More',exact:true}).click();const options=page.getByRole('dialog',{name:'Subject',exact:true});await options.getByRole('switch',{name:'Show label',exact:true}).click();await options.getByRole('button',{name:'Close subject',exact:true}).click();
 await dialog(page).getByRole('tab',{name:'Header',exact:true}).click();await dialog(page).getByRole('textbox',{name:'Contact email',exact:true}).fill('synthetic@example.test');await layout(page);
 await dialog(page).getByRole('combobox',{name:'Contact placement',exact:true}).selectOption('footer');await dialog(page).getByRole('combobox',{name:'Title font',exact:true}).selectOption('noto-serif');await setRange(page,'Title font size',24);await setRange(page,'Subject font size',17);
 await dialog(page).locator('[data-internal-save]').click();await expect(dialog(page).locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');
 const saved=await page.evaluate(async first=>{const f=window.internalFixture,row=[...f.sources.values()][0],key='control-center-cv-files/'+f.user.id+'/'+first.id;return {row,files:f.rows.length,oldBytes:Array.from(new Uint8Array(await f.objects.get(key).arrayBuffer())),saves:f.saveCalls,exports:f.exportCalls};},first);
 expect(saved.row.revision).toBe(2);expect(saved.row.export_file_id).not.toBe(first.id);expect(saved.files).toBe(2);expect(saved.oldBytes).toEqual(first.bytes);expect(saved.row.content).toMatchObject({showSubjectLabel:true,contactEmail:'synthetic@example.test',layout:{contactPlacement:'footer',titleFont:'noto-serif',titleFontSize:24,subjectFontSize:17}});
 await dialog(page).getByRole('button',{name:'Close document',exact:true}).click();await page.getByRole('button',{name:'Live layout',exact:true}).click();await layout(page);
 await expect(dialog(page).getByRole('combobox',{name:'Title font',exact:true})).toHaveValue('noto-serif');await expect(range(page,'Title font size')).toHaveValue('24');await expect(range(page,'Subject font size')).toHaveValue('17');await expect(dialog(page).getByRole('combobox',{name:'Contact placement',exact:true})).toHaveValue('footer');await expect(dialog(page).locator('[data-internal-save]')).toHaveAttribute('data-save-state','unchanged');
 await dialog(page).locator('[data-internal-save]').click();await expect(dialog(page).locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');expect(await page.evaluate(()=>({saves:window.internalFixture.saveCalls,exports:window.internalFixture.exportCalls}))).toEqual({saves:saved.saves,exports:saved.exports});
});

test('Unchanged typography inherits body controls until explicitly customized',async({page})=>{
 await fill(page);await layout(page);await setRange(page,'Body font size',14);await dialog(page).getByRole('combobox',{name:'Body font',exact:true}).selectOption('noto-serif');
 await expect(range(page,'Title font size')).toHaveValue('14');await expect(range(page,'Subject font size')).toHaveValue('14');await expect(dialog(page).getByRole('combobox',{name:'Title font',exact:true})).toHaveValue('noto-serif');
 await setRange(page,'Title font size',24);await setRange(page,'Body font size',12);await expect(range(page,'Title font size')).toHaveValue('24');await expect(range(page,'Subject font size')).toHaveValue('12');await noWrites(page);
});

test('Layout renders a live multipage PDF beside controls and retains unsaved source across tabs and PDF mode',async({page},testInfo)=>{
 test.setTimeout(90000);const body=Array.from({length:90},(_,i)=>`Layout line ${i+1}: complete selectable content.`).join('\n');await fill(page,body);await layout(page);
 await expect(dialog(page)).toHaveAttribute('data-layout-open','true');await expect(dialog(page).locator('[data-internal-form]')).toBeVisible();await expect(preview(page)).toBeVisible();
 const background=await dialog(page).evaluate(node=>{const probe=document.createElement('span');probe.style.backgroundColor='var(--bg-color)';node.append(probe);const actual=getComputedStyle(node).backgroundColor,expected=getComputedStyle(probe).backgroundColor;probe.remove();const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const context=canvas.getContext('2d');context.fillStyle=actual;context.fillRect(0,0,1,1);return {actual,expected,alpha:context.getImageData(0,0,1,1).data[3]};});expect(background.actual).toBe(background.expected);expect(background.alpha).toBe(255);
 await expect(preview(page)).toHaveAttribute('data-render-state','ready',{timeout:30000});expect(await preview(page).locator('canvas').count()).toBeGreaterThan(1);
 await page.evaluate(()=>{window.previousLayoutCanvas=document.querySelector('[data-internal-preview] canvas');});await setRange(page,'Body font size',16);await setRange(page,'Left margin',60);
 await expect.poll(()=>page.evaluate(()=>{const target=document.querySelector('[data-internal-preview]');return target.dataset.renderState==='ready'&&target.querySelector('canvas')!==window.previousLayoutCanvas;}),{timeout:30000}).toBe(true);
 await expect(preview(page).locator('canvas').last()).toContainText('Layout line 90');await expect(range(page,'Body font size')).toHaveValue('16');await noWrites(page);
 const toggle=dialog(page).getByRole('switch',{name:'View as PDF',exact:true});await toggle.check();await expect(dialog(page).locator('[data-internal-form]')).toBeVisible();
 await dialog(page).getByRole('tab',{name:'Header',exact:true}).click();await expect(dialog(page).locator('[data-internal-form]')).toBeHidden();await expect(preview(page)).toBeVisible();await toggle.uncheck();
 await expect(dialog(page).getByRole('tab',{name:'Header',exact:true})).toHaveAttribute('aria-selected','true');await expect(dialog(page).locator('[data-internal-form]')).toBeVisible();await expect(preview(page)).toBeHidden();
 await dialog(page).getByRole('tab',{name:'Content',exact:true}).click();await expect(dialog(page).getByRole('textbox',{name:'Body',exact:true})).toHaveValue(body);
 await layout(page);await expect(range(page,'Left margin')).toHaveValue('60');await expect(range(page,'Body font size')).toHaveValue('16');await expect(dialog(page).locator('[data-internal-save]')).toHaveAttribute('data-save-state','unsaved');await noWrites(page);
 await expect(preview(page)).toHaveAttribute('data-render-state','ready',{timeout:30000});await page.screenshot({path:testInfo.outputPath('internal-document-live-layout.png')});
});

test('Layout controls and multipage preview scroll independently, with mobile panes stacked',async({page},testInfo)=>{
 test.setTimeout(90000);await fill(page,Array.from({length:110},(_,i)=>`Scrollable body line ${i+1}.`).join('\n'));await layout(page);await expect(preview(page)).toHaveAttribute('data-render-state','ready',{timeout:30000});
 const geometry=await dialog(page).evaluate(node=>{
  const controls=node.querySelector('[data-layout-controls]'),preview=node.querySelector('[data-layout-preview]'),body=node.querySelector('.control-center-internal-document-body');
  const rect=element=>{const box=element.getBoundingClientRect();return {left:box.left,right:box.right,top:box.top,bottom:box.bottom};};
  return {controls:rect(controls),preview:rect(preview),body:rect(body),width:innerWidth,controlsOverflow:controls.scrollHeight-controls.clientHeight,previewOverflow:preview.scrollHeight-preview.clientHeight};
 });
 expect(geometry.controlsOverflow).toBeGreaterThan(0);expect(geometry.previewOverflow).toBeGreaterThan(0);
 if(geometry.width<=1024)expect(geometry.controls.bottom).toBeLessThanOrEqual(geometry.preview.top+1);else expect(geometry.controls.right).toBeLessThanOrEqual(geometry.preview.left+1);
 const result=await dialog(page).evaluate(node=>{
  const controls=node.querySelector('[data-layout-controls]'),preview=node.querySelector('[data-layout-preview]'),body=node.querySelector('.control-center-internal-document-body');
  controls.scrollTop=0;preview.scrollTop=0;const bodyTop=body.scrollTop;controls.scrollTop=120;const first={tools:controls.scrollTop,pdf:preview.scrollTop};preview.scrollTop=180;
  return {first,tools:controls.scrollTop,pdf:preview.scrollTop,bodyBefore:bodyTop,bodyAfter:body.scrollTop};
 });
 expect(result.first.tools).toBeGreaterThan(0);expect(result.first.pdf).toBe(0);expect(result.tools).toBe(result.first.tools);expect(result.pdf).toBeGreaterThan(0);expect(result.bodyAfter).toBe(result.bodyBefore);await noWrites(page);
 await page.screenshot({path:testInfo.outputPath('internal-document-independent-scroll.png')});
});

test('Blank Layout preview gives inline feedback without toast loops or saving',async({page})=>{
 await layout(page);await expect(preview(page)).toHaveAttribute('data-render-state','empty');await expect(preview(page).locator('[data-internal-preview-feedback]')).toContainText('Body:');await expect(preview(page).locator('[data-internal-preview-feedback]')).not.toHaveText('Body: ');
 await setRange(page,'Left margin',55);await expect(preview(page)).toHaveAttribute('data-render-state','empty');await expect(dialog(page).locator('.system-save-confirmation')).toHaveCount(0);await noWrites(page);
 await dialog(page).getByRole('tab',{name:'Content',exact:true}).click();await fill(page,'Now there is preview content.');await layout(page);await expect(preview(page)).toHaveAttribute('data-render-state','ready',{timeout:30000});await expect(preview(page).locator('canvas').first()).toContainText('Now there is preview content.');await noWrites(page);
});

test('Header logo position and optional dividers save independently of text alignment',async({page})=>{
 test.setTimeout(60000);await fill(page);await dialog(page).getByRole('tab',{name:'Header',exact:true}).click();
 await expect(dialog(page).getByRole('combobox',{name:'Logo position',exact:true})).toBeHidden();await dialog(page).getByRole('switch',{name:'Header divider',exact:true}).click();
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><path d="M10 10H100V30H10Z"/></svg>';
 await dialog(page).locator('.control-center-cv-logo-dialog input[type=file]').setInputFiles({name:'Layout wordmark.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});
 await expect(dialog(page).getByRole('combobox',{name:'Logo position',exact:true})).toBeVisible();await dialog(page).getByRole('combobox',{name:'Logo position',exact:true}).selectOption('right');
 await dialog(page).getByRole('tab',{name:'Footer',exact:true}).click();await dialog(page).getByRole('switch',{name:'Footer divider',exact:true}).click();await dialog(page).getByRole('textbox',{name:'Footer text',exact:true}).fill('First footer row\nSecond footer row');
 await layout(page);await dialog(page).getByRole('combobox',{name:'Header alignment',exact:true}).selectOption('center');await expect(preview(page)).toHaveAttribute('data-render-state','ready',{timeout:30000});
 expect(await page.evaluate(()=>window.internalFixture.saveCalls)).toBe(0);await dialog(page).locator('[data-internal-save]').click();await expect(dialog(page).locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved',{timeout:30000});
 const saved=await page.evaluate(()=>[...window.internalFixture.sources.values()][0].content);expect(saved.layout.logoPosition).toBe('right');expect(saved.layout.headerAlignment).toBe('center');expect(saved.layout.headerDivider).toBe(true);expect(saved.layout.footerDivider).toBe(true);expect(saved.footer).toBe('First footer row\nSecond footer row');expect(saved.logo).toMatch(/^data:image\/svg\+xml;/);
 await dialog(page).getByRole('tab',{name:'Header',exact:true}).click();await expect(dialog(page).getByRole('combobox',{name:'Logo position',exact:true})).toHaveValue('right');await dialog(page).getByRole('button',{name:'Remove logo',exact:true}).click();await expect(dialog(page).getByRole('combobox',{name:'Logo position',exact:true})).toBeHidden();
});

test('Preview cancellation rejects stale PDF work and rendering after edits, tab changes and close',async({page})=>{
 await fill(page,'Cancellation test body.');await layout(page);await expect.poll(()=>page.evaluate(()=>window.internalPdfJobs?.length||0)).toBe(1);
 await range(page,'Body font size').evaluate(input=>{for(const value of [10,11,12]){input.value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}));}});await expect.poll(()=>page.evaluate(()=>window.internalPdfJobs.length)).toBe(2);
 await page.evaluate(()=>window.internalPdfJobs[0].resolve());await expect.poll(()=>page.evaluate(()=>window.internalRenderJobs?.length||0)).toBe(0);
 await page.evaluate(()=>window.internalPdfJobs[1].resolve());await expect.poll(()=>page.evaluate(()=>window.internalRenderJobs?.length||0)).toBe(1);
 await setRange(page,'Body font size',13);await expect.poll(()=>page.evaluate(()=>window.internalPdfJobs.length)).toBe(3);expect(await page.evaluate(()=>window.internalRenderJobs[0].signal.aborted)).toBe(true);
 await page.evaluate(()=>window.internalRenderJobs[0].resolve());await expect(preview(page)).not.toHaveAttribute('data-render-state','ready');
 await page.evaluate(()=>window.internalPdfJobs[2].resolve());await expect.poll(()=>page.evaluate(()=>window.internalRenderJobs.length)).toBe(2);await page.evaluate(()=>window.internalRenderJobs[1].resolve());await expect(preview(page)).toHaveAttribute('data-render-state','ready');await expect(preview(page).locator('canvas')).toContainText('/ 13');
 await setRange(page,'Body font size',14);await expect.poll(()=>page.evaluate(()=>window.internalPdfJobs.length)).toBe(4);await dialog(page).getByRole('tab',{name:'Content',exact:true}).click();await page.evaluate(()=>window.internalPdfJobs[3].resolve());await expect(preview(page)).toBeHidden();expect(await page.evaluate(()=>window.internalRenderJobs.length)).toBe(2);
 await layout(page);await expect.poll(()=>page.evaluate(()=>window.internalPdfJobs.length)).toBe(5);await page.evaluate(()=>window.internalPdfJobs[4].resolve());await expect.poll(()=>page.evaluate(()=>window.internalRenderJobs.length)).toBe(3);
 page.once('dialog',prompt=>prompt.accept());await dialog(page).getByRole('button',{name:'Close document',exact:true}).click();expect(await page.evaluate(()=>window.internalRenderJobs[2].signal.aborted)).toBe(true);await page.evaluate(()=>window.internalRenderJobs[2].resolve());await expect(dialog(page)).toHaveCount(0);await noWrites(page);
});
