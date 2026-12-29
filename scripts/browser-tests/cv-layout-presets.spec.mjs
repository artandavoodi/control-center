import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

let source;
test.beforeAll(async()=>{
 const result=await build({stdin:{resolveDir:fileURLToPath(new URL('../../',import.meta.url)),contents:`
  import {bindCvLayoutEditor} from './assets/js/layers/control-center/operations/cv-layout.js';
  import {normalizeCvPresentation} from './assets/js/layers/control-center/operations/cv-presentation.js';
  import {cvLayoutPresetFields,cvLayoutPresetValues} from './assets/js/layers/control-center/operations/cv-layout-presets.js';
  import {monochromeIcon} from './assets/js/layers/control-center/operations/assets.js';
  const e=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  window.mountPresetLayout=(initial={})=>{
   const host=document.createElement('main');host.className='control-center-app';host.innerHTML='<form><input name="draft" value="Keep my profile draft"><button data-cv-save data-save-state="unsaved">Save</button></form><p data-cv-status></p>';document.body.replaceChildren(host);
   const canvas=document.createElement('canvas');canvas.width=canvas.height=8;
   let channel='public';const values=Object.fromEntries(['public','pdf'].map(channel=>[channel,normalizeCvPresentation({photo:false,photoScale:135,photoData:canvas.toDataURL('image/jpeg'),headerData:canvas.toDataURL('image/jpeg'),logoData:canvas.toDataURL('image/png'),nameLogoRole:'symbol',brandLogoRole:'symbol',nameLogoScale:125,dobDisplay:'age',hiddenSections:['skills'],publicLinksSections:['personal'],linksStyle:'label',textColor:'#123456',motion:{targets:{name:{effect:'reveal',duration:450}}},...initial[channel]},{channel})]));
   window.layoutUpdates=[];window.saved=0;window.published=0;
   const output=async({channel:target})=>values[target];output.preferences=(target=channel)=>values[target];output.channel=()=>channel;output.selectChannel=next=>{channel=next;};output.update=(value,target=channel)=>{values[target]=normalizeCvPresentation(value,{channel:target});window.layoutUpdates.push(target);};
   window.readLayouts=()=>structuredClone(values);window.layoutFields=cvLayoutPresetFields;window.layoutValues=cvLayoutPresetValues;
   const options={host,output,e,icon:monochromeIcon,render:()=>'<article>PDF preview</article>',renderPublic:target=>{target.innerHTML='<article class="control-center-cv-public-profile"><h1>Layout preview</h1></article>';return {root:target.firstElementChild};},onSave:async()=>{window.saved++;return true;},onPublish:async()=>{window.published++;return true;},isPublished:()=>Boolean(window.published)};
   window.openLayout=bindCvLayoutEditor(options);window.openMotion=bindCvLayoutEditor({...options,mode:'motion'});window.openLayout();
  };
 `},bundle:true,write:false,format:'iife',platform:'browser',loader:{'.css':'text'},logLevel:'silent',plugins:[{name:'layout-preset-fixture',setup(build){
  build.onResolve({filter:/\/shared\/agreement-pdf-view\.js$/},args=>({path:args.path,namespace:'preset-pdf-view'}));build.onLoad({filter:/.*/,namespace:'preset-pdf-view'},()=>({contents:'export async function renderAgreementPdf(){};export function printAgreementPdf(){}'}));
  build.onResolve({filter:/\/cv-pdf-output\.js$/},args=>({path:args.path,namespace:'preset-pdf'}));build.onLoad({filter:/.*/,namespace:'preset-pdf'},()=>({contents:'export async function profilePdfBlob(){return new Blob();}'}));
  build.onResolve({filter:/\/cv-fonts\.js$/},args=>({path:args.path,namespace:'preset-fonts'}));build.onLoad({filter:/.*/,namespace:'preset-fonts'},()=>({contents:'export const cvFonts=new Proxy({},{get:()=>({family:"serif"})});export async function loadCvFonts(){}'}));
 }}]});source=result.outputFiles[0].text;
});
test.beforeEach(async({page})=>{await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');await page.addStyleTag({url:'/registry/tokens/manifests/tokens.css'});await page.addStyleTag({url:'/assets/css/layers/control-center/operations.css'});await page.addScriptTag({content:source});});
const layout=page=>page.getByRole('dialog',{name:'Edit profile layout',exact:true});
const preset=page=>layout(page).getByRole('combobox',{name:'Layout preset',exact:true});
const nonLayout=(page,channel)=>page.evaluate(channel=>{const value=window.readLayouts()[channel],fields=window.layoutFields(channel);return Object.fromEntries(Object.entries(value).filter(([field])=>!fields.includes(field)));},channel);

test('Layout preset is topmost, preserves custom state until confirmation, and does not affect the other channel',async({page})=>{
 await page.evaluate(()=>window.mountPresetLayout({public:{bodyScale:110,sectionSpacing:{experience:{before:42}}}}));
 const before=await page.evaluate(()=>window.readLayouts()),protectedValues=await nonLayout(page,'public');
 await expect(preset(page)).toHaveValue('custom');await expect(preset(page).locator('option:not(:disabled)')).toHaveText(['Original','Editorial','Compact','Spacious']);await expect(preset(page).locator('option[value=custom]')).toHaveAttribute('disabled','');expect(await page.evaluate(()=>window.layoutUpdates)).toEqual([]);
 expect(await layout(page).locator('[data-layout-controls]').evaluate(node=>node.firstElementChild.contains(node.querySelector('[data-layout-preset]')))).toBe(true);
 page.once('dialog',dialog=>dialog.dismiss());await preset(page).selectOption('editorial');expect(await page.evaluate(()=>window.readLayouts())).toEqual(before);await expect(preset(page)).toHaveValue('custom');
 page.once('dialog',dialog=>dialog.accept());await preset(page).selectOption('editorial');await expect(preset(page)).toHaveValue('editorial');await expect(layout(page).locator('select[name=nameFont]')).toHaveValue('noto-serif');expect(await nonLayout(page,'public')).toEqual(protectedValues);expect((await page.evaluate(()=>window.readLayouts())).pdf).toEqual(before.pdf);
 await layout(page).locator('input[name=bodyScale]').evaluate(input=>{input.value='105';input.dispatchEvent(new Event('input',{bubbles:true}));});await expect(preset(page)).toHaveValue('custom');
 const publicValue=(await page.evaluate(()=>window.readLayouts())).public;await layout(page).getByRole('tab',{name:'PDF',exact:true}).click();await expect(preset(page)).toHaveValue('original');await preset(page).selectOption('compact');await expect(preset(page)).toHaveValue('compact');await expect(layout(page).locator('input[name=entryGap]')).toHaveValue('10');expect((await page.evaluate(()=>window.readLayouts())).public).toEqual(publicValue);
 await layout(page).getByRole('tab',{name:'Public profile',exact:true}).click();await expect(preset(page)).toHaveValue('custom');expect((await page.evaluate(()=>window.readLayouts())).public).toEqual(publicValue);
});

test('Original restores canonical layout inheritance without touching media, privacy or Motion; Motion has no Layout preset',async({page})=>{
 await page.evaluate(()=>window.mountPresetLayout({public:{footerGap:55,publicSideMargin:30,bodyScale:115,entryOrganizationGap:12}}));const protectedValues=await nonLayout(page,'public');
 page.once('dialog',dialog=>dialog.accept());await preset(page).selectOption('original');await expect(preset(page)).toHaveValue('original');expect(await nonLayout(page,'public')).toEqual(protectedValues);
 const value=(await page.evaluate(()=>window.readLayouts())).public;expect(value.footerGap).toBeUndefined();expect(value.publicSideMargin).toBeUndefined();expect(value.entryOrganizationGap).toBe(0);
 const company=layout(page).getByRole('slider',{name:'Company spacing',exact:true});await expect(company).toHaveAttribute('min','0');await expect(company).toHaveAttribute('max','24');await expect(company).toHaveAttribute('step','1');
 await layout(page).getByRole('button',{name:'Close layout editor',exact:true}).click();await page.evaluate(()=>window.openMotion());await expect(page.getByRole('dialog',{name:'Edit profile motion',exact:true}).getByRole('combobox',{name:'Layout preset',exact:true})).toHaveCount(0);
});

test('Preset selection materializes layout only, keeps the shared Save/Publish dialog open and retains channel selection',async({page})=>{
 await page.evaluate(()=>window.mountPresetLayout());await expect(preset(page)).toHaveValue('original');await preset(page).selectOption('spacious');await layout(page).getByRole('button',{name:'Save',exact:true}).click();await expect(layout(page)).toBeVisible();expect(await page.evaluate(()=>window.saved)).toBe(1);
 await layout(page).getByRole('button',{name:'Publish',exact:true}).click();await expect(layout(page).getByRole('button',{name:'Save and update public profile',exact:true})).toBeVisible();await expect(preset(page)).toHaveValue('spacious');expect(await page.evaluate(()=>document.querySelector('[name=draft]').value)).toBe('Keep my profile draft');
 await layout(page).getByRole('button',{name:'Close layout editor',exact:true}).click();await page.evaluate(()=>window.openLayout());await expect(preset(page)).toHaveValue('spacious');expect(await page.evaluate(()=>window.readLayouts().public.layoutPreset)).toBeUndefined();
});
