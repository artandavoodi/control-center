import {test,expect} from '@playwright/test';
import {build} from 'esbuild';

const bundle=await build({entryPoints:['assets/js/layers/control-center/operations/shared/agreement-signature.js'],bundle:true,format:'esm',write:false});

test('Edit previews the accepted library signature without saving or changing it on close',async({page})=>{
 await page.route('**/__signature-edit.js',route=>route.fulfill({contentType:'application/javascript',body:bundle.outputFiles[0].text}));await page.goto('/');
 await page.evaluate(async()=>{
  const {signatureInput}=await import('/__signature-edit.js');
  document.body.innerHTML='<main class="control-center-app control-center-operations"><form class="studio-account"><label>Signature<input name="signature" type="file"></label></form></main>';
  const png=text=>{const canvas=document.createElement('canvas');canvas.width=220;canvas.height=70;const context=canvas.getContext('2d');context.font='24px serif';context.fillText(text,20,40);return canvas.toDataURL('image/png').split(',')[1];};
  const rows=[{id:'founder',title:'Founder',image_base64:png('Founder'),is_default:true},{id:'other',title:'Other',image_base64:png('Other'),is_default:false}],writes=[];
  const client={rpc:async name=>{if(name==='signature_library_list')return {data:rows.map(row=>({...row}))};writes.push(name);throw Error('Unexpected write: '+name);}};
  const labels={title:'My signatures',notice:'Private',choose:'Saved signature',preview:'Saved signature image',name:'Signature name',save:'Save',use:'Use',default:'Make default',archive:'Remove from library',defaultTag:'Default',unavailable:'Unavailable',failed:'Failed',saved:'Saved'};
  const read=signatureInput(document.querySelector('form'),{client,selectionOnly:true,libraryLabels:labels});await read.ready;window.signatureEdit={read,rows,writes};
 });
 const picker=page.getByRole('combobox',{name:'Saved signature',exact:true}),dialog=page.getByRole('dialog',{name:'Signature',exact:true}),inside=dialog.getByAltText('Signature preview',{exact:true}),outside=page.getByAltText('Prepared signature',{exact:true});
 const first=await outside.getAttribute('src');await page.getByRole('button',{name:'Edit signature',exact:true}).click();await expect(inside).toBeVisible();await expect(inside).toHaveAttribute('src',first);expect(await inside.evaluate(image=>image.complete&&image.naturalWidth>0)).toBe(true);
 const geometry=await dialog.evaluate(el=>({height:el.getBoundingClientRect().height,preview:el.querySelector('.agreement-signature-preview').getBoundingClientRect().height}));
 await dialog.getByRole('button',{name:'Close signature',exact:true}).click();expect(await page.evaluate(()=>window.signatureEdit.read())).toBe(first.split(',')[1]);expect(await page.evaluate(()=>window.signatureEdit.writes)).toEqual([]);
 await picker.selectOption('other');const second=await outside.getAttribute('src');expect(second).not.toBe(first);await page.getByRole('button',{name:'Edit signature',exact:true}).click();await expect(inside).toHaveAttribute('src',second);
 await dialog.getByRole('button',{name:'Use signature',exact:true}).click();await expect(dialog).toBeHidden();await expect(picker).toHaveValue('other');expect(await page.evaluate(()=>window.signatureEdit.read())).toBe(second.split(',')[1]);expect(await page.evaluate(()=>window.signatureEdit.writes)).toEqual([]);
 await page.getByRole('button',{name:'Edit signature',exact:true}).click();await dialog.getByRole('checkbox',{name:'Remove light background',exact:true}).check();await expect(dialog.getByRole('status')).toHaveText('Preview ready.');await expect(inside).toBeVisible();await dialog.getByRole('button',{name:'Close signature',exact:true}).click();expect(await page.evaluate(()=>window.signatureEdit.read())).toBe(second.split(',')[1]);
 await picker.selectOption('');await page.getByRole('button',{name:'Add signature',exact:true}).click();await expect(inside).toBeHidden();expect(await inside.getAttribute('src')).toBeNull();
 const blank=await dialog.evaluate(el=>({height:el.getBoundingClientRect().height,preview:el.querySelector('.agreement-signature-preview').getBoundingClientRect().height}));expect(blank.height).toBeCloseTo(geometry.height,1);expect(blank.preview).toBeCloseTo(geometry.preview,1);expect(await page.evaluate(()=>window.signatureEdit.writes)).toEqual([]);
});
