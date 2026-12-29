import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

let source,tokens;
const sections=['experience','education','certifications','skills'];
test.beforeAll(async()=>{
 tokens=await readFile(new URL('../../registry/tokens/manifests/tokens.css',import.meta.url),'utf8');
 const result=await build({stdin:{resolveDir:fileURLToPath(new URL('../../',import.meta.url)),contents:`
  import config from './assets/data/control-center/cv.json';
  import {normalizeCv} from './assets/js/layers/control-center/operations/cv-model.js';
  import {mountCvPublicProfile} from './assets/js/layers/control-center/operations/cv-public-profile.js';
  import {bindCvEntryOptions,entryOptions} from './assets/js/layers/control-center/operations/cv-entry-options.js';
  import {cvPdf} from './assets/js/layers/control-center/operations/cv-pdf.js';
  import {applyCvPresentation,renderCvLayoutControls} from './assets/js/layers/control-center/operations/cv-layout.js';
  import {percentageRingTokens} from './assets/js/layers/control-center/operations/shared/percentage-ring.js';
  import {getDocument,GlobalWorkerOptions,OPS} from 'pdfjs-dist/legacy/build/pdf.mjs';
  import worker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
  const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
  let workerUrl;
  window.mountEntryTypography=async(preferences={},entry={})=>{
   const canvas=document.createElement('canvas');canvas.width=canvas.height=32;canvas.getContext('2d').fillRect(0,0,32,32);
   const row={title:'Designer',organization:'Company',location:'Zagreb',description:'Entry description',start:'2024',entry_display:'both'};
   const cv=normalizeCv({first_name:'Typography',last_name:'Fixture',experience:[{...row,...entry,logos:{icon:canvas.toDataURL(),symbol:canvas.toDataURL(),favicon:canvas.toDataURL()}},{...row,title:'No-logo designer',organization:'No-logo company'}],skills:[{title:'Typography skill',organization:'80%',description:'Skill description'}],languages:[{title:'English',organization:'Fluent',description:'Language description'}],publicPresentation:{photo:false,...preferences}});
   document.body.dataset.cvPublic='true';document.body.innerHTML='<div class="control-center-app"><main class="control-center-cv-public"><div id="type-profile"></div></main><div id="type-controls"></div></div>';
   const mounted=mountCvPublicProfile({host:document.getElementById('type-profile'),cv,e:escape,chrome:false,icon:()=>'<svg></svg>'});await applyCvPresentation(mounted.root,cv.publicPresentation);
   let p=cv.publicPresentation;renderCvLayoutControls(document.getElementById('type-controls'),{read:()=>p,update:value=>{p=value;window.typographySaved=p;},channel:()=> 'public',e:escape,icon:()=>'<svg></svg>',groups:config.entryTypography.roles.map(role=>role.font.slice(0,-4))});return p;
  };
  window.mountEntryTarget=(section,role,target,display)=>{
   const canvas=document.createElement('canvas');canvas.width=canvas.height=32;canvas.getContext('2d').fillRect(0,0,32,32);const logo=canvas.toDataURL();
   const title='Target '+section,organization=section==='skills'?'75%':'Target Organization';
   const cv=normalizeCv({first_name:'Target',last_name:'Fixture',[section]:[{title,organization,...(display?{entry_display:display}:{}),logos:{[role]:logo},name_as_logo:true,name_logo_role:role,name_logo_target:target}],
    presentation:{photo:false,entryLogoRole:'icon',logoCompanyGap:8},publicPresentation:{photo:false,entryLogoRole:'icon',logoCompanyGap:16}});
   document.body.dataset.cvPublic='true';document.body.innerHTML='<div class="control-center-app"><main class="control-center-cv-public"><div id="target-profile"></div></main></div>';
   mountCvPublicProfile({host:document.getElementById('target-profile'),cv,e:escape,chrome:false,icon:()=>'<svg></svg>'});window.targetCv=cv;window.targetSection=config.sections.find(row=>row.id===section);return {title,organization};
  };
  window.mountEntryMenu=(section,role='icon')=>{
   const entry=document.createElement('article');entry.innerHTML='<button class="global-close-button">Remove</button><div class="control-center-cv-logo"></div>';document.body.replaceChildren(entry);
   const app=document.createElement('div');app.className='control-center-app';app.append(entry);document.body.replaceChildren(app);
   bindCvEntryOptions({entry,value:{name_as_logo:true,name_logo_role:role,name_logo_target:'title'},section:config.sections.find(row=>row.id===section),changed:()=>{window.savedEntryTarget=entryOptions(entry);},icon:()=>'<svg></svg>'});
  };
  window.inspectTargetPdf=async()=>{
   if(!workerUrl){workerUrl=URL.createObjectURL(new Blob([worker],{type:'text/javascript'}));GlobalWorkerOptions.workerSrc=workerUrl;}
   const bytes=await cvPdf(window.targetCv,[window.targetSection],{ring:percentageRingTokens(document.getElementById('target-profile'))}),task=getDocument({data:bytes,isEvalSupported:false});
   try{
    const pdf=await task.promise,result={texts:[],images:[],links:[]};
    const multiply=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
    for(let pageNumber=1;pageNumber<=pdf.numPages;pageNumber++){
     const page=await pdf.getPage(pageNumber),content=await page.getTextContent(),ops=await page.getOperatorList();
     result.links.push(...(await page.getAnnotations()).filter(item=>item.subtype==='Link').map(item=>({url:item.url,page:pageNumber})));
     result.texts.push(...content.items.map(item=>{const style=content.styles[item.fontName]||{};return {text:item.str,x:item.transform[4],y:item.transform[5],height:item.height,centerY:item.transform[5]+item.height*((style.ascent??1)+(style.descent??0))/2,page:pageNumber};}));
     let matrix=[1,0,0,1,0,0];const stack=[];
     for(let i=0;i<ops.fnArray.length;i++){
      const op=ops.fnArray[i],args=ops.argsArray[i];
      if(op===OPS.save)stack.push(matrix.slice());else if(op===OPS.restore)matrix=stack.pop()||[1,0,0,1,0,0];else if(op===OPS.transform)matrix=multiply(matrix,args);
      else if(op===OPS.paintImageXObject||op===OPS.paintInlineImageXObject){const x=[matrix[4],matrix[0]+matrix[4],matrix[2]+matrix[4],matrix[0]+matrix[2]+matrix[4]],y=[matrix[5],matrix[1]+matrix[5],matrix[3]+matrix[5],matrix[1]+matrix[3]+matrix[5]];result.images.push({left:Math.min(...x),right:Math.max(...x),bottom:Math.min(...y),top:Math.max(...y),page:pageNumber});}
     }
    }
    return result;
   }finally{await task.destroy();}
  };
 `},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.ttf':'binary','.css':'text'},logLevel:'silent',plugins:[{name:'pdf-worker-text',setup(build){build.onLoad({filter:/pdf\.worker\.mjs$/},async args=>({contents:await readFile(args.path,'utf8'),loader:'text'}));}}]});source=result.outputFiles[0].text;
});
test.beforeEach(async({page})=>{
 await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');await page.addStyleTag({content:tokens});await page.addStyleTag({url:'/assets/css/layers/control-center/operations.css'});await page.addScriptTag({content:source});
});

test('Company logo and text share a grid edge with title and left-default location; no-logo entries reserve no track',async({page})=>{
 const defaults=await page.evaluate(async()=>{const p=await window.mountEntryTypography();document.getElementById('type-controls').hidden=true;return p;});expect(defaults.metadataPosition).toBe('left');await page.getByRole('tab',{name:'Experience',exact:true}).click();
 const entries=page.locator('.control-center-cv-public-entry');await expect(entries.nth(0)).toHaveAttribute('data-has-logo-column','true');await expect(entries.nth(1)).toHaveAttribute('data-has-logo-column','false');
 const boxes=await entries.evaluateAll(nodes=>nodes.map(node=>{const box=selector=>node.querySelector(selector).getBoundingClientRect(),organization=box('[data-entry-organization]'),title=box('[data-entry-title]'),location=box('.control-center-cv-public-location'),content=box(':scope > div'),logo=node.querySelector('.control-center-cv-public-entry-logo');return {company:organization.x,title:title.x,location:location.x,content:content.x,logoRight:logo?.getBoundingClientRect().right,companyCenter:organization.y+organization.height/2,logoCenter:logo?logo.getBoundingClientRect().y+logo.getBoundingClientRect().height/2:null};}));
 for(const box of boxes){expect(Math.abs(box.company-box.title)).toBeLessThan(1);expect(Math.abs(box.company-box.location)).toBeLessThan(1);}
 expect(boxes[0].company).toBeGreaterThan(boxes[0].logoRight);expect(Math.abs(boxes[0].companyCenter-boxes[0].logoCenter)).toBeLessThan(1);expect(Math.abs(boxes[1].company-boxes[1].content)).toBeLessThan(1);
 expect(await entries.evaluateAll(nodes=>nodes.every(node=>node.getBoundingClientRect().right<=innerWidth))).toBe(true);
});
test('Explicit title artwork keeps the same company, title and location text edge at every icon size',async({page})=>{
 for(const [role,scale]of [['icon',50],['symbol',150],['favicon',200]]){
  await page.evaluate(async({role,scale})=>{await window.mountEntryTypography({entryLogoRole:role,[role+'LogoScale']:scale},{name_as_logo:true,name_logo_target:'title',name_logo_role:role});document.getElementById('type-controls').hidden=true;},{role,scale});
  await page.getByRole('tab',{name:'Experience',exact:true}).click();const entry=page.locator('.control-center-cv-public-entry').first();await expect(entry).toHaveAttribute('data-entry-logo-anchor','title');
  const positions=await entry.evaluate(node=>['[data-entry-organization]','[data-entry-title]','.control-center-cv-public-location'].map(selector=>node.querySelector(selector).getBoundingClientRect().x));expect(Math.max(...positions)-Math.min(...positions)).toBeLessThan(1);
 }
});
test('Company spacing preserves icon alignment and the common left text edge',async({page})=>{
 const measure=()=>page.locator('.control-center-cv-public-entry').first().evaluate(node=>{const company=node.querySelector('[data-entry-organization]').getBoundingClientRect(),title=node.querySelector('[data-entry-title]').getBoundingClientRect(),icon=node.querySelector('.control-center-cv-public-entry-logo').getBoundingClientRect();return {gap:title.top-company.bottom,companyX:company.left,titleX:title.left,companyCenter:(company.top+company.bottom)/2,iconCenter:(icon.top+icon.bottom)/2};});
 await page.evaluate(()=>window.mountEntryTypography({entryOrganizationGap:0}));await page.getByRole('tab',{name:'Experience',exact:true}).click();const original=await measure();await page.evaluate(()=>window.mountEntryTypography({entryOrganizationGap:16}));await page.getByRole('tab',{name:'Experience',exact:true}).click();const custom=await measure();expect(custom.gap-original.gap).toBeCloseTo(16,0);expect(Math.abs(custom.companyX-custom.titleX)).toBeLessThan(1);expect(Math.abs(custom.companyCenter-custom.iconCenter)).toBeLessThan(1);await expect(page.locator('[name=entryOrganizationGap]')).toBeVisible();
});
test('Entry role typography binds fonts, bounded scales and independent opacity through shared Edit layout controls',async({page})=>{
 await page.evaluate(()=>window.mountEntryTypography({bodyFont:'noto',entryTitleFont:'noto-serif',entryOrganizationFont:'noto-mono',entryMetadataFont:'liberation',entryDescriptionFont:'noto-display',entryTitleScale:125,entryOrganizationScale:110,entryMetadataScale:90,entryDescriptionScale:120,entryTitleOpacity:85,entryOrganizationOpacity:70,entryMetadataOpacity:65,entryDescriptionOpacity:90,metadataPosition:'right'}));
 await page.getByRole('tab',{name:'Experience',exact:true}).click();const entry=page.locator('.control-center-cv-public-entry').first();
 await expect(entry.locator('[data-entry-title]')).toHaveCSS('font-family','CvNotoSerif');await expect(entry.locator('[data-entry-organization]')).toHaveCSS('font-family','CvNotoMono');await expect(entry.locator('.control-center-cv-public-location')).toHaveCSS('font-family','CvLiberationSans');await expect(entry.locator('[data-entry-description]')).toHaveCSS('font-family','CvNotoDisplay');
 for(const [selector,opacity]of [['[data-entry-title]','0.85'],['[data-entry-organization]','0.7'],['.control-center-cv-public-location','0.65'],['[data-entry-description]','0.9']])await expect(entry.locator(selector)).toHaveCSS('opacity',opacity);
 await expect(entry.locator('.control-center-cv-public-location')).toHaveCSS('text-align','end');
 for(const role of ['Title','Organization','Metadata','Description']){await expect(page.locator('[name=entry'+role+'Font]')).toHaveCount(1);await expect(page.locator('[name=entry'+role+'Scale]')).toHaveAttribute('min','75');await expect(page.locator('[name=entry'+role+'Scale]')).toHaveAttribute('max','150');}
 await page.locator('[name=entryTitleFont]').selectOption('inherit');expect(await page.evaluate(()=>window.typographySaved.entryTitleFont)).toBe('inherit');
});
test('Compact skill and language names and descriptions share role typography without compounded opacity',async({page})=>{
 await page.evaluate(()=>window.mountEntryTypography({entryTitleFont:'noto-serif',entryTitleScale:125,entryTitleOpacity:80,entryDescriptionFont:'noto-mono',entryDescriptionScale:110,entryDescriptionOpacity:75}));
 for(const name of ['Skills','Languages']){
  await page.getByRole('tab',{name,exact:true}).click();const panel=page.locator('[data-workspace-panel='+name.toLowerCase()+']');
  await expect(panel.locator('[data-entry-title]')).toHaveCSS('font-family','CvNotoSerif');await expect(panel.locator('[data-entry-title]')).toHaveCSS('opacity','0.8');await expect(panel.locator('[data-entry-description]')).toHaveCSS('font-family','CvNotoMono');await expect(panel.locator('[data-entry-description]')).toHaveCSS('opacity','0.75');await expect(panel.locator('[data-entry-title]').locator('..')).toHaveCSS('opacity','1');
 }
});

test('Entry fields precede all toggles and captions use shared field typography',async({page})=>{
 for(const section of sections){
  await page.evaluate(section=>window.mountEntryMenu(section),section);await page.getByRole('button',{name:'More',exact:true}).click();
  const fields=page.locator('[data-entry-option-field]');
  for(const field of await fields.all()){
   await expect(field).toHaveAttribute('data-entry-option-group','fields');await expect(field.locator(':scope > .control-center-field-label')).toHaveCount(1);await expect(field.locator(':scope > .control-center-select-field > select')).toHaveCount(1);
   expect(await field.evaluate(node=>{const firstToggle=node.parentElement.querySelector('[data-entry-option-group=toggles]');return Boolean(firstToggle&&(node.compareDocumentPosition(firstToggle)&Node.DOCUMENT_POSITION_FOLLOWING));})).toBe(true);
  }
  const groups=await page.locator('[data-entry-option-group]').evaluateAll(nodes=>nodes.map(node=>node.dataset.entryOptionGroup));
  const first=groups.indexOf('toggles');expect(first).toBeGreaterThan(0);expect(groups.slice(first).every(group=>group==='toggles')).toBe(true);
 }
});

test('More dropdowns reuse canonical select dimensions and the shared chevron',async({page})=>{
 for(const section of sections){
  await page.evaluate(section=>window.mountEntryMenu(section),section);await page.getByRole('button',{name:'More',exact:true}).click();
  const normal=await page.evaluate(()=>{
   const wrapper=document.createElement('span'),select=document.createElement('select'),option=document.createElement('option');wrapper.className='control-center-select-field';option.textContent='Reference';select.append(option);wrapper.append(select);document.querySelector('.control-center-app').append(wrapper);
   const style=getComputedStyle(select),properties=['fontFamily','fontSize','lineHeight','minHeight','paddingTop','paddingBottom','paddingLeft','paddingRight','borderTopWidth','borderRadius'];return Object.fromEntries(properties.map(key=>[key,style[key]]));
  });
  for(const field of await page.locator('[data-entry-option-field]').all()){
   const wrapper=field.locator(':scope > .control-center-select-field'),select=wrapper.locator(':scope > select');
   expect(await select.evaluate((node,properties)=>{const style=getComputedStyle(node);return Object.fromEntries(properties.map(key=>[key,style[key]]));},Object.keys(normal))).toEqual(normal);
   const chevron=await wrapper.evaluate(node=>{const style=getComputedStyle(node,'::after');return {content:style.content,width:parseFloat(style.width),height:parseFloat(style.height),events:style.pointerEvents};});
   expect(chevron.content).not.toBe('none');expect(chevron.width).toBeGreaterThan(0);expect(chevron.height).toBeGreaterThan(0);expect(chevron.events).toBe('none');
  }
 }
});

test('Entry fields use short aria labels and non-activating captions without wrapping labels',async({page})=>{
 for(const section of sections){
  await page.evaluate(section=>window.mountEntryMenu(section),section);await page.getByRole('button',{name:'More',exact:true}).click();
  const role=page.getByRole('combobox',{name:'Logo type',exact:true});await expect(role).toHaveValue('icon');await expect(page.getByRole('combobox',{name:'Replace text',exact:true})).toHaveCount(0);
  const fields=page.locator('[data-entry-option-field]');expect(await fields.count()).toBe(section==='skills'?2:4);
  for(const field of await fields.all()){
   const select=field.locator(':scope > .control-center-select-field > select'),caption=field.locator(':scope > .control-center-field-label');await expect(caption).toHaveCount(1);
   expect(await select.evaluate(node=>node.closest('label')===null&&node.labels.length===0)).toBe(true);
   if(!await field.isVisible())continue;
   await page.getByRole('switch',{name:'Show in profile',exact:true}).focus();await caption.click();await expect(select).not.toBeFocused();
  }
  if(section==='skills')await expect(page.getByRole('combobox',{name:'Display',exact:true})).toHaveCount(0);else {await expect(page.getByRole('combobox',{name:'Date display',exact:true})).toHaveValue('full-date');await expect(page.getByRole('combobox',{name:'Display',exact:true})).toHaveValue('both');}
  await role.selectOption('wordmark');if(section==='skills')await expect(page.getByRole('combobox',{name:'Replace text',exact:true})).toHaveCount(0);else {
   await expect(page.getByRole('combobox',{name:'Replace text',exact:true})).toHaveValue('title');await page.getByRole('combobox',{name:'Display',exact:true}).selectOption('organization');await expect(page.getByRole('combobox',{name:'Replace text',exact:true})).toHaveCount(0);await page.getByRole('combobox',{name:'Display',exact:true}).selectOption('both');
  }
  await role.selectOption('symbol');await expect(page.getByRole('combobox',{name:'Replace text',exact:true})).toHaveCount(0);
  expect(await page.evaluate(()=>window.savedEntryTarget)).toMatchObject({entry_display:'both',name_as_logo:true,name_logo_role:'symbol',name_logo_target:'title'});
 }
});

for(const section of sections){
 test('Public and PDF '+section+' honor all display modes with icon/symbol/favicon',async({page})=>{
  test.setTimeout(60000);
  for(const role of ['icon','symbol','favicon'])for(const display of section==='skills'?['both']:['organization','title','both']){
   const target=display==='title'||section==='skills'?'title':'organization';
   const labels=await page.evaluate(({section,role,display})=>window.mountEntryTarget(section,role,'organization',display),{section,role,display});
   await page.locator('[data-workspace-tab="'+section+'"]').click();const panel=page.locator('[data-workspace-panel="'+section+'"]');
   const visible=section==='skills'?[labels.title]:display==='both'?[labels.title,labels.organization]:[display==='title'?labels.title:labels.organization],hidden=section==='skills'||display==='both'?[]:[display==='title'?labels.organization:labels.title];
   for(const text of visible)await expect(panel.getByText(text,{exact:true})).toBeVisible();for(const text of hidden)await expect(panel.getByText(text,{exact:true})).toHaveCount(0);
   const images=panel.locator('img');await expect(images).toHaveCount(1);expect(await images.evaluate(node=>{const meter=node.closest('.ui-proficiency-row');if(meter)return meter.textContent;const entry=node.closest('.control-center-cv-public-entry');return entry.querySelector(entry.dataset.entryLogoAnchor==='organization'?'[data-entry-organization]':'[data-entry-title]')?.textContent;})).toContain(target==='title'?labels.title:labels.organization);
   const drawing=await page.evaluate(()=>window.inspectTargetPdf()),text=drawing.texts.map(item=>item.text);
   for(const value of visible)expect(text).toContain(value);for(const value of hidden)expect(text).not.toContain(value);
   const selected=drawing.texts.find(item=>item.text===(target==='title'?labels.title:labels.organization));expect(selected).toBeTruthy();expect(drawing.images).toHaveLength(1);
   const image=drawing.images[0];expect(image.page).toBe(selected.page);expect(selected.x-image.right).toBeGreaterThanOrEqual(-1);expect(selected.x-image.right).toBeLessThanOrEqual(24);expect(image.top).toBeGreaterThan(selected.y-2);expect(image.bottom).toBeLessThan(selected.y+selected.height+2);
  }
 });
 test('Public and PDF '+section+' wordmark replaces only the selected text',async({page})=>{
  for(const target of section==='skills'?['title']:['organization','title']){
   const labels=await page.evaluate(({section,target})=>window.mountEntryTarget(section,'wordmark',target),{section,target});await page.locator('[data-workspace-tab="'+section+'"]').click();
   const panel=page.locator('[data-workspace-panel="'+section+'"]'),selected=target==='title'?labels.title:labels.organization,retained=target==='title'?labels.organization:labels.title;
   await expect(panel.getByText(selected,{exact:true})).toHaveCount(0);if(section!=='skills')await expect(panel.getByText(retained,{exact:true})).toBeVisible();
   const drawing=await page.evaluate(()=>window.inspectTargetPdf()),text=drawing.texts.map(item=>item.text);expect(text).not.toContain(selected);if(section!=='skills')expect(text).toContain(retained);expect(drawing.images).toHaveLength(1);
  }
 });
}

test('Compact PDF skill and language text centers follow image centers at 100/200/300 percent',async({page})=>{
 test.setTimeout(60000);
 for(const section of ['skills','languages'])for(const scale of [100,200,300]){
  const labels=await page.evaluate(({section,scale})=>{const labels=window.mountEntryTarget(section,'icon','title');window.targetCv.presentation.iconLogoScale=scale;return labels;},{section,scale});
  const drawing=await page.evaluate(()=>window.inspectTargetPdf()),label=drawing.texts.find(item=>item.text===labels.title);expect(label).toBeTruthy();expect(drawing.images).toHaveLength(1);
  const image=drawing.images[0],imageCenter=(image.bottom+image.top)/2;expect(image.page).toBe(label.page);expect(image.right-image.left).toBeCloseTo(18*scale/100,1);expect(Math.abs(imageCenter-label.centerY)).toBeLessThan(2);
 }
});

test('PDF section heading keeps its first employer and title together near a page boundary',async({page})=>{
 test.setTimeout(60000);let moved=false;
 for(const lines of [35,37,39,41]){
  const labels=await page.evaluate(lines=>{const labels=window.mountEntryTarget('experience','icon','title','both');window.targetCv.presentation.iconLogoScale=300;window.targetCv.summary=Array.from({length:lines},(_,index)=>'Biography boundary filler '+index).join('\n');return labels;},lines);
  const drawing=await page.evaluate(()=>window.inspectTargetPdf()),heading=drawing.texts.find(item=>item.text==='Experience'),title=drawing.texts.find(item=>item.text===labels.title),employer=drawing.texts.find(item=>item.text===labels.organization);
  expect(heading).toBeTruthy();expect(title).toBeTruthy();expect(employer).toBeTruthy();moved||=heading.page>1;
  expect(title.page,'First title must stay with Experience at '+lines+' biography lines').toBe(heading.page);expect(employer.page,'First employer must stay with Experience at '+lines+' biography lines').toBe(heading.page);
 }
 expect(moved,'Boundary fixture must force the section onto a later page').toBe(true);
});
test('PDF external links stay with the last description line at page boundaries',async({page})=>{
 test.setTimeout(60000);
 for(const lines of [30,32,34,36,38,40]){
  await page.evaluate(lines=>{window.mountEntryTarget('experience','icon','title','both');window.targetCv.summary=Array.from({length:lines},(_,index)=>'Biography boundary filler '+index).join('\n');Object.assign(window.targetCv.experience[0],{location:'Zagreb',description:'First description line\nFinal description line',url:'https://example.test/project'});},lines);
  const drawing=await page.evaluate(()=>window.inspectTargetPdf()),last=drawing.texts.find(item=>item.text==='Final description line'),link=drawing.links.find(item=>item.url==='https://example.test/project');
  expect(last).toBeTruthy();expect(link).toBeTruthy();expect(link.page,'External link must stay with its description at '+lines+' biography lines').toBe(last.page);
 }
});
