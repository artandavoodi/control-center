import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {PDFDocument,PDFName,PDFRawStream} from 'pdf-lib';
let source,tokens;
test.beforeAll(async()=>{
 tokens=await readFile(new URL('../../registry/tokens/manifests/tokens.css',import.meta.url),'utf8');const result=await build({stdin:{resolveDir:fileURLToPath(new URL('../../',import.meta.url)),contents:"import {mountInternalDocumentFixture} from './scripts/internal-document-fixture.mjs';window.mountInternalDocumentFixture=mountInternalDocumentFixture;"},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.ttf':'binary','.css':'text'},plugins:[{name:'document-test-worker',setup(build){build.onLoad({filter:/pdf\.worker\.mjs$/},async args=>({contents:await readFile(args.path,'utf8'),loader:'text'}));}}],logLevel:'silent'});source=result.outputFiles[0].text;
});
test.beforeEach(async({page})=>{await page.context().addInitScript(()=>{window.print=()=>{window.__internalPrintCalls=(window.__internalPrintCalls||0)+1;};});await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');for(const style of ['00-orchestrator/00-control-center-all.css','shared/themes.css','shared/loaders.css','operations.css','shared/close-button.css','shared/toggle.css'])await page.addStyleTag({url:'/assets/css/layers/control-center/'+style});await page.addScriptTag({content:source});await page.evaluate(()=>window.mountInternalDocumentFixture());await page.getByRole('tab',{name:'Internal documents',exact:true}).click();await expect(page.getByRole('button',{name:'Add document',exact:true})).toBeVisible();});
async function create(page){await page.getByRole('button',{name:'Add document',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Internal document',exact:true});await dialog.getByRole('textbox',{name:'Document title',exact:true}).fill('Motivation letter');await dialog.getByRole('textbox',{name:'Body',exact:true}).fill('Synthetic motivation text for a document workflow test.');return dialog;}
async function save(dialog){const button=dialog.locator('[data-internal-save]');await button.click();await expect(button).toBeEnabled({timeout:20000});await expect(button).not.toHaveAttribute('aria-busy','true');}

test('Proposal saves and reopens against the legacy service without implicitly adding the published profile link',async({page})=>{
 await page.evaluate(()=>{window.internalFixture.legacyProfileLinks=true;window.internalFixture.documentDefaults={sender:'Synthetic Staff',signerName:'Synthetic Staff',contactEmail:'staff@example.test',profileUrl:'https://example.test/profile/'};});
 const editor=await create(page);await editor.getByRole('combobox',{name:'Type',exact:true}).selectOption('proposal');await editor.getByRole('textbox',{name:'Subject',exact:true}).fill('Synthetic proposal subject');await editor.getByRole('textbox',{name:'Recipient',exact:true}).fill('Synthetic organization');
 await save(editor);await expect(editor.locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');
 const stored=await page.evaluate(()=>structuredClone([...window.internalFixture.sources.values()][0]));expect(stored.content.category).toBe('proposal');expect(stored.content).not.toHaveProperty('profileUrl');expect(stored.export_file_id).toBeTruthy();
 await editor.getByRole('button',{name:'Close document',exact:true}).click();await page.locator('[data-internal-edit]').click();await expect(editor.getByRole('textbox',{name:'Subject',exact:true})).toHaveValue('Synthetic proposal subject');await expect(editor.getByRole('textbox',{name:'Recipient',exact:true})).toHaveValue('Synthetic organization');await expect(editor.getByRole('textbox',{name:'Body',exact:true})).toHaveValue(stored.content.body);
 await editor.getByRole('tab',{name:'Header',exact:true}).click();await expect(editor.getByRole('textbox',{name:'Professional profile URL',exact:true})).toHaveValue('');
 await editor.getByRole('button',{name:'Use published profile link',exact:true}).click();await save(editor);await expect(editor).toBeVisible();await expect(editor.locator('[data-internal-save]')).toHaveAttribute('data-save-state','unsaved');await expect(editor.getByRole('textbox',{name:'Professional profile URL',exact:true})).toHaveValue('https://example.test/profile/');await expect(page.locator('.system-save-confirmation')).toContainText('The connected service did not accept these document settings.');
 expect(await page.evaluate(()=>[...window.internalFixture.sources.values()][0].revision)).toBe(stored.revision);
});

for(const uncertain of [false,true])test('Archive restores private sources and retains every exported file'+(uncertain?' after an uncertain restore response':''),async({page})=>{
 const editor=await create(page);await save(editor);await expect(editor.locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');
 const original=await page.evaluate(async()=>{const f=window.internalFixture,row=[...f.sources.values()][0],blob=f.objects.get('control-center-cv-files/'+f.user.id+'/'+row.export_file_id);return {id:row.id,content:structuredClone(row.content),revision:row.revision,file:row.export_file_id,bytes:Array.from(new Uint8Array(await blob.arrayBuffer()))};});
 await editor.getByRole('button',{name:'Close document',exact:true}).click();await page.locator('[data-internal-document]').getByRole('button',{name:'More',exact:true}).click();page.once('dialog',prompt=>prompt.accept());await page.getByRole('button',{name:'Archive document',exact:true}).click();await expect(page.locator('[data-internal-document]')).toHaveCount(0);
 const toggle=page.getByRole('switch',{name:'Show archived documents',exact:true});await toggle.click();await expect(page.locator('[data-internal-document]')).toHaveCount(1);await expect(page.getByRole('button',{name:'Add document',exact:true})).toHaveCount(0);await page.locator('[data-internal-document]').getByRole('button',{name:'More',exact:true}).click();const menu=page.getByRole('dialog',{name:'Internal documents',exact:true});await expect(menu.getByRole('button',{name:'Show on public profile',exact:true})).toHaveCount(0);await expect(menu.getByRole('menuitem')).toHaveCount(1);
 if(uncertain)await page.evaluate(()=>window.internalFixture.failRestoreAfterCommit=true);await menu.getByRole('menuitem',{name:'Restore document',exact:true}).click();await expect(page.locator('[data-internal-document]')).toHaveCount(0);await expect(page.locator('.system-save-confirmation')).toContainText('Document restored.');
 await toggle.click();await page.locator('[data-internal-edit]').click();await expect(editor.getByRole('textbox',{name:'Body',exact:true})).toHaveValue(original.content.body);await save(editor);await expect(editor.locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');
 const restored=await page.evaluate(async id=>{const f=window.internalFixture,row=f.sources.get(id),old=f.rows[0],blob=f.objects.get('control-center-cv-files/'+f.user.id+'/'+old.id);return {row:structuredClone(row),files:structuredClone(f.rows),exports:f.exports.size,bytes:Array.from(new Uint8Array(await blob.arrayBuffer()))};},original.id);
 expect(restored.row.content).toEqual(original.content);expect(restored.row.revision).toBe(original.revision+2);expect(restored.row.archived).toBe(false);expect(restored.bytes).toEqual(original.bytes);expect(restored.files).toHaveLength(2);expect(restored.files.every(file=>!file.public_visible)).toBe(true);expect(restored.exports).toBe(2);
});
test('Internal source saves a private PDF and links through the existing document picker',async({page},testInfo)=>{
 const dialog=await create(page);await dialog.getByRole('tab',{name:'Header',exact:true}).click();await dialog.getByRole('switch',{name:'Show date',exact:true}).click();await dialog.locator('[name=date]').fill('2026-12-22');await dialog.getByRole('tab',{name:'Footer',exact:true}).click();await dialog.getByRole('textbox',{name:'Footer text',exact:true}).fill('Synthetic footer');await dialog.getByRole('tab',{name:'Signature',exact:true}).click();await expect(dialog.getByRole('button',{name:'Add signature',exact:true})).toBeHidden();await dialog.getByRole('switch',{name:'Include signature',exact:true}).click();await expect(dialog.getByRole('combobox',{name:'Saved signature',exact:true})).toBeVisible();await dialog.getByRole('tab',{name:'Layout',exact:true}).click();await dialog.getByRole('slider',{name:'Left margin',exact:true}).fill('60');await save(dialog);await expect(dialog.locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');await expect(dialog).toBeVisible();
 const result=await page.evaluate(async()=>{const f=window.internalFixture,row=[...f.sources.values()][0],file=f.rows.find(file=>file.id===row.export_file_id),blob=f.objects.get('control-center-cv-files/'+f.user.id+'/'+file.id);return {row,file,bytes:Array.from(new Uint8Array(await blob.arrayBuffer())),signatureSaves:f.signatureSaves};});expect(result.file.public_visible).toBe(false);expect(result.row.content.layout.marginLeft).toBe(60);expect(result.row.content.includeSignature).toBe(true);expect(result.signatureSaves).toBe(0);const pdf=await PDFDocument.load(Uint8Array.from(result.bytes));expect([...pdf.context.enumerateIndirectObjects()].some(([,o])=>o instanceof PDFRawStream&&o.dict.get(PDFName.of('Subtype'))===PDFName.of('Image'))).toBe(true);
 await page.screenshot({path:testInfo.outputPath('document-layout.png')});await dialog.getByRole('switch',{name:'View as PDF',exact:true}).check();await expect(dialog.locator('[data-internal-preview] canvas').first()).toContainText('Synthetic motivation text',{timeout:20000});await expect(dialog.locator('[data-internal-preview] canvas').first()).toContainText('Synthetic footer');await page.screenshot({path:testInfo.outputPath('document-pdf.png')});await dialog.getByRole('button',{name:'Close document',exact:true}).click();await page.getByRole('button',{name:'Link document',exact:true}).click();const picker=page.getByRole('dialog',{name:'Choose documents',exact:true});await picker.getByRole('checkbox',{name:/Motivation letter - v1.pdf/}).check();await picker.getByRole('button',{name:'Link selected',exact:true}).click();expect(await page.evaluate(()=>window.internalFixture.links.read(document.getElementById('document-link-target')))).toEqual([result.file.id]);
});
test('Saved edits create another PDF without replacing the previous export',async({page})=>{
 const dialog=await create(page);await save(dialog);await expect(dialog.locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');const first=await page.evaluate(()=>[...window.internalFixture.sources.values()][0].export_file_id);await dialog.getByRole('textbox',{name:'Body',exact:true}).fill('Revised synthetic motivation text.');await save(dialog);await expect.poll(()=>page.evaluate(()=>window.internalFixture.rows.length)).toBe(2);const result=await page.evaluate(first=>{const f=window.internalFixture,row=[...f.sources.values()][0];return {revision:row.revision,exported:row.export_file_id,previousExists:f.objects.has('control-center-cv-files/'+f.user.id+'/'+first),private:f.rows.every(row=>!row.public_visible)};},first);expect(result.revision).toBe(2);expect(result.exported).not.toBe(first);expect(result.previousExists).toBe(true);expect(result.private).toBe(true);
});
test('Uncertain save and export responses recover without duplicate documents or files',async({page})=>{
 const dialog=await create(page);await page.evaluate(()=>{window.internalFixture.failSaveAfterCommit=true;window.internalFixture.failExportAfterCommit=true;});await save(dialog);await expect(dialog.locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');expect(await page.evaluate(()=>({sources:window.internalFixture.sources.size,files:window.internalFixture.rows.length,uploads:window.internalFixture.counts.uploads}))).toEqual({sources:1,files:1,uploads:1});
});
test('A failed PDF link keeps the editable source and retries the same private file',async({page})=>{
 const dialog=await create(page);await page.evaluate(()=>window.internalFixture.failExportBeforeCommit=true);await save(dialog);await expect(dialog.locator('.system-save-confirmation')).toContainText('draft was saved');await expect(dialog.locator('[data-internal-save]')).toHaveAttribute('data-save-state','unsaved');expect(await page.evaluate(()=>({sources:window.internalFixture.sources.size,files:window.internalFixture.rows.length}))).toEqual({sources:1,files:1});await save(dialog);await expect(dialog.locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');expect(await page.evaluate(()=>window.internalFixture.rows.length)).toBe(1);
});
test('A committed export survives an interrupted verification read and retries without another upload',async({page})=>{
 const dialog=await create(page);await page.evaluate(()=>{window.internalFixture.failExportAfterCommit=true;window.internalFixture.failExportRecoveryRead=true;});await save(dialog);await expect(dialog.locator('[data-internal-save]')).toHaveAttribute('data-save-state','unsaved');expect(await page.evaluate(()=>{const f=window.internalFixture,row=[...f.sources.values()][0];return f.objects.has('control-center-cv-files/'+f.user.id+'/'+row.export_file_id);})).toBe(true);await save(dialog);await expect(dialog.locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');expect(await page.evaluate(()=>({files:window.internalFixture.rows.length,uploads:window.internalFixture.counts.uploads}))).toEqual({files:1,uploads:1});
});
test('Validation selects the tab containing the empty required field',async({page})=>{
 await page.getByRole('button',{name:'Add document',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Internal document',exact:true});await dialog.getByRole('tab',{name:'Footer',exact:true}).click();await save(dialog);await expect(dialog.getByRole('tab',{name:'Content',exact:true})).toHaveAttribute('aria-selected','true');await expect(dialog.getByRole('textbox',{name:'Document title',exact:true})).toBeFocused();
});
test('Print uses the populated PDF rather than source fields or an empty page',async({page})=>{
 const dialog=await create(page),opening=page.waitForEvent('popup');await dialog.getByRole('button',{name:'Print',exact:true}).click();const printed=await opening;await expect(printed.locator('body')).toHaveAttribute('data-print-ready','true',{timeout:20000});await expect(printed.locator('canvas').first()).toContainText('Synthetic motivation text');await expect.poll(()=>printed.evaluate(()=>window.__internalPrintCalls)).toBe(1);await printed.close();
});
test('Every Library tab has an icon and media previews preserve photo and artwork frames',async({page})=>{
 for(const name of ['Documents','Photos','Icons','Internal documents'])await expect(page.getByRole('tab',{name,exact:true}).locator('svg')).toHaveCount(1);await expect(page.getByRole('tab',{name:'Logos',exact:true})).toHaveCount(0);
 await page.evaluate(async()=>{
  const f=window.internalFixture,canvas=document.createElement('canvas');canvas.width=80;canvas.height=40;const c=canvas.getContext('2d');c.fillStyle='#ff0000';c.fillRect(0,0,40,40);c.fillStyle='#008000';c.fillRect(40,0,40,40);const blob=await new Promise(resolve=>canvas.toBlob(resolve));
  for(const [index,kind]of ['photos','icons','logos'].entries()){const id='96000000-0000-0000-0000-00000000008'+index;f.rows.push({id,account_id:f.user.id,filename:kind+'.png',mime_type:'image/png',asset_kind:kind,byte_size:blob.size,revision:1,public_visible:false});f.objects.set('control-center-cv-files/'+f.user.id+'/'+id,blob);}
 });
 for(const name of ['Photos','Icons','Logos']){
  await page.getByRole('tab',{name:name==='Logos'?'Icons':name,exact:true}).click();const thumbnail=page.getByRole('button',{name:'Preview '+name.toLowerCase()+'.png',exact:true});await expect(thumbnail).toHaveAttribute('data-thumbnail-state','ready');const image=thumbnail.locator('img');await expect(image).toBeVisible();const info=await thumbnail.evaluate(button=>{const image=button.querySelector('img'),rect=button.getBoundingClientRect();return {width:rect.width,height:rect.height,radius:getComputedStyle(button).borderRadius,filter:getComputedStyle(image).filter,natural:image.naturalWidth};});
  if(name==='Photos'){expect(info.width).toBe(info.height);expect(info.radius).toBe('50%');}else{expect(info.height).toBe(24);expect(info.width).toBeLessThanOrEqual(72);expect(info.width/info.height).toBe(2);expect(info.radius).toBe('0px');}
  expect(info.filter).toBe('none');expect(info.natural).toBe(80);await thumbnail.click();const preview=page.getByRole('dialog',{name:/preview/i});await expect(preview.locator('img')).toBeVisible();await preview.getByRole('button',{name:'Close file',exact:true}).click();
 }
});
test('Signature editor uses the shared rounded dialog token',async({page})=>{
 const dialog=await create(page);await dialog.getByRole('tab',{name:'Signature',exact:true}).click();await dialog.getByRole('switch',{name:'Include signature',exact:true}).click();await dialog.getByRole('button',{name:'Edit signature',exact:true}).click();const signature=page.getByRole('dialog',{name:'Signature',exact:true});await expect(signature).toBeVisible();const radius=await signature.evaluate(node=>{const probe=document.createElement('span');probe.style.borderRadius='var(--shape-dialog-radius)';node.append(probe);const value={actual:getComputedStyle(node).borderTopLeftRadius,token:getComputedStyle(probe).borderTopLeftRadius};probe.remove();return value;});expect(parseFloat(radius.actual)).toBeGreaterThan(0);expect(radius.actual).toBe(radius.token);await signature.getByRole('button',{name:'Close signature',exact:true}).click();
});
test('Showing a date requires it and validation opens its Header tab',async({page})=>{
 const dialog=await create(page);await dialog.getByRole('tab',{name:'Header',exact:true}).click();await dialog.getByRole('switch',{name:'Show date',exact:true}).check();await dialog.getByRole('tab',{name:'Footer',exact:true}).click();await save(dialog);await expect(dialog.getByRole('tab',{name:'Header',exact:true})).toHaveAttribute('aria-selected','true');await expect(dialog.locator('[name=date]')).toBeFocused();expect(await page.evaluate(()=>window.internalFixture.sources.size)).toBe(0);
});
async function savedSharingMenu(page){
 const editor=await create(page);await save(editor);await expect(editor.locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');
 await editor.getByRole('button',{name:'Close document',exact:true}).click();
 await page.evaluate(()=>{
  const f=window.internalFixture,base=f.client.rpc.bind(f.client);f.visibilityCalls=[];
  f.client.rpc=(name,args)=>{if(name==='control_center_set_cv_file_visibility')f.visibilityCalls.push(structuredClone(args));return base(name,args);};
 });
 await page.locator('[data-internal-document]').getByRole('button',{name:'More',exact:true}).click();
 const menu=page.getByRole('dialog',{name:'Internal documents',exact:true});await expect(menu).toBeVisible();return menu;
}
test('Current internal PDF sharing confirms opt-in and uses the file revision without publishing the source',async({page})=>{
 const menu=await savedSharingMenu(page),toggle=menu.getByRole('switch',{name:'Show on public profile',exact:true});
 await expect(toggle).not.toBeChecked();
 const before=await page.evaluate(()=>{const f=window.internalFixture;return {sources:[...f.sources.values()],files:f.rows.map(row=>({...row})),objects:f.objects.size};});
 page.once('dialog',dialog=>dialog.dismiss());await toggle.click();await expect(toggle).not.toBeChecked();expect(await page.evaluate(()=>window.internalFixture.visibilityCalls.length)).toBe(0);
 page.once('dialog',dialog=>{expect(dialog.message()).toContain('when it is linked in a published profile');dialog.accept();});await toggle.click();await expect(toggle).toBeChecked();
 await toggle.click();await expect(toggle).not.toBeChecked();
 const after=await page.evaluate(()=>{const f=window.internalFixture;return {sources:[...f.sources.values()],files:f.rows,objects:f.objects.size,calls:f.visibilityCalls};});
 expect(after.sources).toEqual(before.sources);expect(after.objects).toBe(before.objects);expect(after.files).toHaveLength(1);expect(after.files[0].public_visible).toBe(false);expect(after.files[0].revision).toBe(3);
 expect(after.calls).toEqual([{target:before.files[0].id,visible:true,expected_revision:1},{target:before.files[0].id,visible:false,expected_revision:2}]);
});
test('A source without a current saved export has no PDF sharing switch',async({page})=>{
 await page.evaluate(async()=>{
  const f=window.internalFixture,value={title:'Draft only',body:'Private draft body',category:'document',layout:{}};
  await f.client.rpc('control_center_internal_document_save',{target:'96260500-0000-0000-0000-000000000031',value,expected_revision:0});
 });
 await page.getByRole('tab',{name:'Documents',exact:true}).click();await page.getByRole('tab',{name:'Internal documents',exact:true}).click();
 await page.locator('[data-internal-document]').getByRole('button',{name:'More',exact:true}).click();
 const menu=page.getByRole('dialog',{name:'Internal documents',exact:true});await expect(menu.getByRole('button',{name:'Edit',exact:true})).toBeVisible();await expect(menu.getByRole('switch',{name:'Show on public profile',exact:true})).toHaveCount(0);
});
test('Sharing a newer PDF never changes an older export or historical picker links',async({page})=>{
 const editor=await create(page);await save(editor);await expect(editor.locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');
 const first=await page.evaluate(()=>[...window.internalFixture.sources.values()][0].export_file_id);
 await editor.getByRole('textbox',{name:'Body',exact:true}).fill('Second private revision.');await save(editor);await expect(editor.locator('[data-internal-save]')).toHaveAttribute('data-save-state','saved');await editor.getByRole('button',{name:'Close document',exact:true}).click();
 await page.locator('[data-internal-document]').getByRole('button',{name:'More',exact:true}).click();const menu=page.getByRole('dialog',{name:'Internal documents',exact:true});const toggle=menu.getByRole('switch',{name:'Show on public profile',exact:true});await expect(toggle).toBeVisible();page.once('dialog',dialog=>dialog.accept());await toggle.click();await expect(toggle).toBeChecked();
 const result=await page.evaluate(first=>{const f=window.internalFixture;return {old:f.rows.find(row=>row.id===first),latest:f.rows.find(row=>row.id===[...f.sources.values()][0].export_file_id),history:f.exports.size,objects:f.objects.size};},first);
 expect(result.old.public_visible).toBe(false);expect(result.latest.public_visible).toBe(true);expect(result.history).toBe(2);expect(result.objects).toBe(2);
 await menu.getByRole('button',{name:'Close internal documents',exact:true}).click();await page.getByRole('button',{name:'Link document',exact:true}).click();const picker=page.getByRole('dialog',{name:'Choose documents',exact:true});await expect(picker.getByRole('checkbox',{name:/Motivation letter - v1.pdf/})).toBeVisible();await expect(picker.getByRole('checkbox',{name:/Motivation letter - v2.pdf/})).toBeVisible();
});
test('A changed source export is not silently shared through a stale menu',async({page})=>{
 const menu=await savedSharingMenu(page),toggle=menu.getByRole('switch',{name:'Show on public profile',exact:true});await expect(toggle).toBeVisible();
 await page.evaluate(()=>{const source=[...window.internalFixture.sources.values()][0];source.revision++;source.export_file_id='96260500-0000-0000-0000-000000000099';source.export_revision=source.revision;});
 page.once('dialog',dialog=>dialog.accept());await toggle.click();await expect(menu.getByRole('status')).toContainText('document changed');await expect(toggle).toHaveCount(0);expect(await page.evaluate(()=>window.internalFixture.visibilityCalls.length)).toBe(0);
});
test('A stale file revision leaves PDF sharing unchanged and reports the conflict',async({page})=>{
 const menu=await savedSharingMenu(page),toggle=menu.getByRole('switch',{name:'Show on public profile',exact:true});await expect(toggle).toBeVisible();await page.evaluate(()=>window.internalFixture.rows[0].revision++);
 page.once('dialog',dialog=>dialog.accept());await toggle.click();await expect(toggle).not.toBeChecked();await expect(menu.getByRole('status')).toContainText('Refresh and try again');expect(await page.evaluate(()=>window.internalFixture.rows[0].public_visible)).toBe(false);
});
test('Closing and reopening More discards old asynchronous metadata results',async({page})=>{
 const menu=await savedSharingMenu(page);await expect(menu.getByRole('switch',{name:'Show on public profile',exact:true})).toBeVisible();await menu.getByRole('button',{name:'Close internal documents',exact:true}).click();
 await page.evaluate(()=>{
  const f=window.internalFixture,base=f.client.from.bind(f.client);window.pendingSharingReads=[];
  f.client.from=table=>{const query=base(table);if(table==='control_center_cv_files'){const read=query.maybeSingle;query.maybeSingle=async()=>{const result=structuredClone(await read());return new Promise(resolve=>window.pendingSharingReads.push(()=>resolve(result)));};}return query;};
 });
 await page.locator('[data-internal-document]').getByRole('button',{name:'More',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.pendingSharingReads.length)).toBe(1);await menu.getByRole('button',{name:'Close internal documents',exact:true}).click();
 await page.locator('[data-internal-document]').getByRole('button',{name:'More',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.pendingSharingReads.length)).toBe(2);
 await page.evaluate(()=>window.pendingSharingReads[0]());await expect(menu.getByRole('switch',{name:'Show on public profile',exact:true})).toHaveCount(0);
 await page.evaluate(()=>window.pendingSharingReads[1]());await expect(menu.getByRole('switch',{name:'Show on public profile',exact:true})).toHaveCount(1);expect(await page.evaluate(()=>window.internalFixture.visibilityCalls.length)).toBe(0);
});
test('An account change after metadata loading blocks PDF sharing writes',async({page})=>{
 const menu=await savedSharingMenu(page),toggle=menu.getByRole('switch',{name:'Show on public profile',exact:true});await expect(toggle).toBeVisible();
 await page.evaluate(()=>window.internalFixture.session.user={id:'96260500-0000-0000-0000-000000000098'});
 page.once('dialog',dialog=>dialog.accept());await toggle.click();await expect(toggle).not.toBeChecked();await expect(menu.getByRole('status')).not.toBeEmpty();expect(await page.evaluate(()=>window.internalFixture.visibilityCalls.length)).toBe(0);
});
