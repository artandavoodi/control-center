import {test,expect} from '@playwright/test';
import {build} from 'esbuild';

const bundle=await build({stdin:{resolveDir:process.cwd(),contents:"export {mountAccountSignature} from './assets/js/layers/control-center/operations/account-signature.js';export {signatureInput} from './assets/js/layers/control-center/operations/shared/agreement-signature.js';export {mountWorkspaceTabs} from './assets/js/layers/control-center/operations/shared/workspace-tabs.js';"},bundle:true,format:'esm',write:false});

test('Account Signature tab saves explicitly and reuses the shared library across documents and agreements',async({page})=>{
 await page.route('**/__account-signature.js',route=>route.fulfill({contentType:'application/javascript',body:bundle.outputFiles[0].text}));
 await page.goto('/');
 await page.evaluate(async()=>{
  const {mountAccountSignature,signatureInput,mountWorkspaceTabs}=await import('/__account-signature.js');
  document.body.innerHTML='<main class="control-center-app control-center-operations"><section data-account-workspace></section><section data-consumers></section></main>';
  const rows=[],writes=[],icon=()=>'',e=text=>text;
  const client={rpc:async(name,args)=>{
   if(name==='signature_library_list')return {data:rows.map(row=>({...row}))};
   writes.push(name);
   if(name==='signature_library_save'){const id='asset-'+(rows.length+1);rows.push({id,title:args.asset_title,image_base64:args.png_base64,is_default:rows.length===0});return {data:id};}
   if(name==='signature_library_default'){for(const row of rows)row.is_default=row.id===args.asset;return {data:null};}
   if(name==='signature_library_archive'){const index=rows.findIndex(row=>row.id===args.asset);rows.splice(index,1);if(rows.length&&!rows.some(row=>row.is_default))rows[0].is_default=true;return {data:null};}
   throw Error('Unexpected RPC: '+name);
  }};
  window.accountSignatureFixture={rows,writes};
  mountWorkspaceTabs({host:document.querySelector('[data-account-workspace]'),id:'account',label:'My account',items:[{id:'account',label:'My account'},{id:'security',label:'Security'},{id:'cv',label:'Professional profile'},{id:'signature',label:'Signature'}],selected:'account',e,icon,onSelect:(id,content)=>{if(id==='signature')window.accountSignatureReady=mountAccountSignature({content,client,icon,isCurrent:()=>true});}});
  window.mountSignatureConsumers=async()=>{
   const host=document.querySelector('[data-consumers]');host.replaceChildren();window.signatureConsumers={};
   for(const name of ['Document','Agreement']){const form=document.createElement('form');form.setAttribute('aria-label',name);form.innerHTML='<label>Signature<input name="signature" type="file"></label>';host.append(form);const read=signatureInput(form,{client,selectionOnly:true,libraryLabels:{title:'Signatures',choose:'Saved signature',default:'Make default',archive:'Remove from library',defaultTag:'Default'}});await read.ready;window.signatureConsumers[name]=read;}
  };
 });
 await page.getByRole('tab',{name:'Signature',exact:true}).click();await page.evaluate(()=>window.accountSignatureReady);
 const account=page.locator('[data-account-signature]'),picker=account.getByRole('combobox',{name:'Saved signature',exact:true});
 await expect(account.getByRole('heading',{name:'Signature',exact:true})).toBeVisible();expect(await page.evaluate(()=>window.accountSignatureFixture.writes)).toEqual([]);
 const add=async text=>{await account.getByRole('button',{name:/^(Add|Edit) signature$/}).click();const dialog=page.getByRole('dialog',{name:'Signature',exact:true});await dialog.getByRole('radio',{name:'Type',exact:true}).check();await dialog.getByLabel('Type your signature',{exact:true}).fill(text);expect(await page.evaluate(()=>window.accountSignatureFixture.writes.filter(name=>name==='signature_library_save').length)).toBe(text==='FIRST SAMPLE'?0:1);await dialog.getByRole('button',{name:'Use signature',exact:true}).click();await expect(dialog).toBeHidden();};
 await add('FIRST SAMPLE');await expect(picker).toHaveValue('asset-1');await add('SECOND SAMPLE');await expect(picker).toHaveValue('asset-2');
 const second=await account.getByAltText('Prepared signature',{exact:true}).getAttribute('src');
 await account.getByRole('button',{name:'Make default',exact:true}).click();await expect(account.getByRole('status')).toHaveText('Default signature updated.');
 await page.getByRole('tab',{name:'Security',exact:true}).click();await page.getByRole('tab',{name:'Signature',exact:true}).click();await page.evaluate(()=>window.accountSignatureReady);await expect(picker).toHaveValue('asset-2');
 await page.evaluate(()=>window.mountSignatureConsumers());
 expect(await page.evaluate(async()=>({document:await window.signatureConsumers.Document(),agreement:await window.signatureConsumers.Agreement()}))).toEqual({document:second.split(',')[1],agreement:second.split(',')[1]});
 await picker.selectOption('asset-1');await expect(account.getByAltText('Prepared signature',{exact:true})).not.toHaveAttribute('src',second);
 await account.getByRole('button',{name:'Remove from library',exact:true}).click();await expect(account.getByRole('status')).toHaveText('Removed from your signature library. Saved document signatures are unchanged.');await expect(picker).toHaveValue('asset-2');
 expect(await page.evaluate(()=>window.accountSignatureFixture.rows.map(row=>row.id))).toEqual(['asset-2']);
 expect(await page.evaluate(()=>window.accountSignatureFixture.writes)).toEqual(['signature_library_save','signature_library_save','signature_library_default','signature_library_archive']);
 expect(await account.evaluate(element=>element.scrollWidth>element.clientWidth)).toBe(false);
});
