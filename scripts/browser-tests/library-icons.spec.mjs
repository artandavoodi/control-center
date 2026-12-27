import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import config from '../../assets/data/control-center/cv.json' with {type:'json'};
let source;
test.beforeAll(async()=>{
 const result=await build({stdin:{resolveDir:fileURLToPath(new URL('../../',import.meta.url)),contents:`
  import {createCvAssetFixture} from './scripts/cv-asset-fixture.mjs';
  import {bindCvLibrary} from './assets/js/layers/control-center/operations/cv-library.js';
  import {bindCvLogo} from './assets/js/layers/control-center/operations/cv-logo.js';
  import {sourceLogoData} from './assets/js/layers/control-center/operations/cv-asset-codec.js';
  import {monochromeIcon} from './assets/js/layers/control-center/operations/assets.js';
  window.mountIconsFixture=async()=>{
   document.body.innerHTML='<div class="control-center-app"><main class="control-center-operations"><section class="control-center-cv"><div id="icons-library"></div><section id="logo-entry"></section><p id="logo-status"></p></section></main></div>';
   const root=document.querySelector('.control-center-cv'),fixture=createCvAssetFixture(root),{client,user,rows,objects}=fixture,baseFrom=client.from.bind(client),baseRpc=client.rpc.bind(client);
   const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><path fill="#123456" d="M4 4H110V32H4Z"/></svg>',canvas=document.createElement('canvas');canvas.width=canvas.height=32;canvas.getContext('2d').fillRect(4,4,20,20);const png=await(await fetch(canvas.toDataURL())).blob();window.iconsFixture={...fixture,queries:[],categoryWrites:[],png};
   const add=(id,name,kind,file)=>{rows.push({id,account_id:user.id,filename:name,asset_kind:kind,category:'document',mime_type:file.type,byte_size:file.size,revision:1,public_visible:false});objects.set('control-center-cv-files/'+user.id+'/'+id,file);};
   add('96000000-0000-0000-0000-000000000092','Icon.png','icons',png);add('96000000-0000-0000-0000-000000000093','Wordmark.svg','logos',new Blob([svg],{type:'image/svg+xml'}));
   client.from=table=>{const query=baseFrom(table),baseIn=query.in.bind(query),baseRange=query.range.bind(query);query.in=(field,values)=>{if(table==='control_center_cv_library_inventory')window.iconsFixture.queries.push({field,values});return baseIn(field,values);};query.range=async(...args)=>{if(table==='control_center_cv_files'&&window.pauseIconList)await new Promise(resolve=>window.releaseIconList=resolve);return baseRange(...args);};return query;};
   client.rpc=async(name,args)=>{if(name==='control_center_set_cv_file_category'){window.iconsFixture.categoryWrites.push(args);const row=rows.find(row=>row.id===args.target);row.category=args.new_category;row.revision++;return {data:row.revision};}return baseRpc(name,args);};
   const e=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),load=bindCvLibrary({host:document.getElementById('icons-library'),client,user,e,icon:monochromeIcon,isCurrent:()=>true});await load();
   bindCvLogo({entry:document.getElementById('logo-entry'),logos:{icon:await sourceLogoData(new File([svg],'Wordmark.svg',{type:'image/svg+xml'}),{existing:true})},icon:monochromeIcon,changed:()=>{},status:document.getElementById('logo-status')});
  };
 `},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.ttf':'binary','.css':'text'},plugins:[{name:'icons-test-worker',setup(build){build.onLoad({filter:/pdf\.worker\.mjs$/},async args=>({contents:await readFile(args.path,'utf8'),loader:'text'}));}}],logLevel:'silent'});source=result.outputFiles[0].text;
});
test.beforeEach(async({page})=>{
 await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');for(const style of ['00-orchestrator/00-control-center-all.css','shared/themes.css','operations.css','shared/close-button.css'])await page.addStyleTag({url:'/assets/css/layers/control-center/'+style});await page.addScriptTag({content:source});await page.evaluate(()=>window.mountIconsFixture());
});
const picker=page=>page.getByRole('dialog',{name:config.library.chooser.title,exact:true});
async function openPicker(page){await page.locator('#logo-entry').getByRole('button',{name:'Logo',exact:true}).click();await page.getByRole('button',{name:config.library.chooser.add,exact:true}).click();await expect(picker(page).getByRole('radio').first()).toBeVisible();}

test('Four Library tabs combine existing Icons and Logos without reclassifying or deleting originals',async({page})=>{
 expect(await page.getByRole('tab').allTextContents()).toEqual(['Documents','Photos','Icons','Internal documents']);await expect(page.locator('[data-library-category]')).toHaveCount(0);
 await page.getByRole('tab',{name:'Icons',exact:true}).click();await expect(page.locator('[data-library-list] [data-library-file][data-asset-kind=icons]')).toContainText('Icon.png');await expect(page.locator('[data-library-list] [data-library-file][data-asset-kind=logos]')).toContainText('Wordmark.svg');
 const logo=page.getByRole('button',{name:'Preview Wordmark.svg',exact:true});await expect(logo).toHaveAttribute('data-asset-kind','logos');await expect(logo).toHaveAttribute('data-thumbnail-state','ready');
 const state=await page.evaluate(()=>({kinds:window.iconsFixture.rows.map(row=>row.asset_kind),queries:window.iconsFixture.queries,uploads:window.iconsFixture.counts.uploads,reclassified:window.iconsFixture.counts.reclassified,objects:window.iconsFixture.objects.size}));expect(state.kinds).toEqual(['icons','logos']);expect(state.queries).toContainEqual({field:'asset_kind',values:['icons','logos']});expect(state.uploads).toBe(0);expect(state.reclassified).toBe(0);expect(state.objects).toBe(2);
});

test('Focused library chooser hides other tools, uses horizontal radios and remembers current artwork',async({page},testInfo)=>{
 await page.locator('#logo-entry').getByRole('button',{name:'Logo',exact:true}).click();const add=page.getByRole('button',{name:config.library.chooser.add,exact:true}),registered=page.getByRole('button',{name:config.library.chooser.registered,exact:true});await expect(add.locator('[data-ui-icon-mask]')).toHaveCount(1);await expect(registered.locator('[data-ui-icon-mask]')).toHaveCount(1);await add.click();
 const dialog=picker(page),wordmark=dialog.getByRole('radio',{name:'Wordmark.svg · Vector SVG',exact:true});await expect(wordmark).toHaveAttribute('aria-checked','true');await expect(dialog.getByRole('searchbox')).toBeHidden();await expect(dialog.getByRole('button',{name:'Search images',exact:true})).toBeHidden();await expect(dialog.getByRole('combobox')).toBeHidden();await expect(dialog.getByRole('button',{name:config.library.chooser.registered,exact:true})).toBeHidden();
 const row=await wordmark.evaluate(node=>{const thumbnail=node.querySelector('.control-center-cv-asset-thumbnail').getBoundingClientRect(),label=node.querySelector('.ui-radio-list__label').getBoundingClientRect(),indicator=node.querySelector('.ui-radio-list__indicator').getBoundingClientRect();return {thumbnailRight:thumbnail.right,labelLeft:label.left,labelRight:label.right,indicatorLeft:indicator.left,width:node.scrollWidth,client:node.clientWidth};});expect(row.labelLeft).toBeGreaterThan(row.thumbnailRight);expect(row.indicatorLeft).toBeGreaterThan(row.labelRight);expect(row.width).toBeLessThanOrEqual(row.client+1);
 const icon=dialog.getByRole('radio',{name:'Icon.png · Raster PNG',exact:true});await icon.click();await expect(icon).toHaveAttribute('aria-checked','true');await expect(wordmark).toHaveAttribute('aria-checked','false');await expect(page.locator('#logo-entry')).toHaveAttribute('data-cv-logo',/^data:image\/png/);await page.screenshot({path:testInfo.outputPath('focused-icon-library.png')});
 await dialog.getByRole('button',{name:config.library.chooser.back,exact:true}).click();await expect(page.getByRole('dialog',{name:'Logo',exact:true}).getByRole('searchbox')).toBeVisible();await page.getByRole('button',{name:config.library.chooser.add,exact:true}).click();await expect(picker(page).getByRole('radio',{name:'Icon.png · Raster PNG',exact:true})).toHaveAttribute('aria-checked','true');
 await picker(page).press('Escape');await expect(page.getByRole('dialog',{name:'Logo',exact:true})).toBeVisible();await page.getByRole('button',{name:'Close logo chooser',exact:true}).click();expect(await page.evaluate(()=>({files:window.iconsFixture.rows.length,uploads:window.iconsFixture.counts.uploads,reclassified:window.iconsFixture.counts.reclassified}))).toEqual({files:2,uploads:0,reclassified:0});
});

test('Picker pagination keeps the last row visible and ignores a listing returned after Back',async({page},testInfo)=>{
 await page.evaluate(()=>{const f=window.iconsFixture;for(let i=0;i<49;i++){const id=crypto.randomUUID();f.rows.push({id,account_id:f.user.id,filename:'Extra-'+i+'.png',asset_kind:'icons',mime_type:'image/png',byte_size:f.png.size,revision:1});f.objects.set('control-center-cv-files/'+f.user.id+'/'+id,f.png);}});await openPicker(page);await expect(picker(page).getByRole('radio')).toHaveCount(50);await picker(page).getByRole('button',{name:'Load more',exact:true}).click();await expect(picker(page).getByRole('radio')).toHaveCount(51);const last=picker(page).getByRole('radio',{name:'Extra-48.png · Raster PNG',exact:true});await last.scrollIntoViewIfNeeded();
 const bounds=await last.evaluate(node=>{const row=node.getBoundingClientRect(),dialog=node.closest('dialog'),box=dialog.getBoundingClientRect(),style=getComputedStyle(dialog);return {bottom:row.bottom,limit:box.bottom-parseFloat(style.paddingBottom),overflow:dialog.scrollWidth-dialog.clientWidth};});expect(bounds.bottom).toBeLessThanOrEqual(bounds.limit+1);expect(bounds.overflow).toBeLessThanOrEqual(1);await page.screenshot({path:testInfo.outputPath('icon-library-bottom-spacing.png')});
 await picker(page).getByRole('button',{name:config.library.chooser.back,exact:true}).click();await page.evaluate(()=>window.pauseIconList=true);await page.getByRole('button',{name:config.library.chooser.add,exact:true}).click();await page.waitForFunction(()=>typeof window.releaseIconList==='function');await picker(page).getByRole('button',{name:config.library.chooser.back,exact:true}).click();await page.evaluate(()=>window.releaseIconList());await expect(page.getByRole('dialog',{name:'Logo',exact:true}).getByRole('radio')).toHaveCount(0);await expect(page.getByRole('dialog',{name:'Logo',exact:true}).getByRole('searchbox')).toBeVisible();
});

test('Document uploads use the default category and retain per-record Change type',async({page})=>{
 await page.locator('[data-library-file]').setInputFiles({name:'Upload.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7\nSynthetic document fixture.')});const row=page.locator('[data-library-list] article').filter({hasText:'Upload.pdf'});await expect(row).toBeVisible();expect(await page.evaluate(()=>window.iconsFixture.rows.find(row=>row.filename==='Upload.pdf').category)).toBe(config.library.defaultCategory);
 await row.getByRole('button',{name:'More',exact:true}).click();await page.getByRole('button',{name:'Change type',exact:true}).click();const details=page.getByRole('dialog',{name:'Change document type',exact:true});await details.getByRole('combobox',{name:'Document type',exact:true}).selectOption('reference');await details.getByRole('button',{name:'Save',exact:true}).click();await expect(row).toContainText('Reference letter');expect(await page.evaluate(()=>window.iconsFixture.categoryWrites.length)).toBe(1);
});
