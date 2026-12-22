import {test,expect} from '@playwright/test';
import {build} from 'esbuild';

const bundle=await build({entryPoints:['assets/js/layers/control-center/operations/shared/agreement-signature.js'],bundle:true,format:'esm',write:false});

for(const scenario of ['matching','missing','absent','failure','rejected','standalone'])test('signature snapshot initialization: '+scenario,async({page})=>{
 await page.route('**/__signature-snapshot.js',route=>route.fulfill({contentType:'application/javascript',body:bundle.outputFiles[0].text}));
 await page.goto('/');
 const result=await page.evaluate(async scenario=>{
  const {signatureInput}=await import('/__signature-snapshot.js');
  document.body.innerHTML='<form><label>Signature<input name="signature" type="file"></label></form>';
  const image=text=>{const canvas=document.createElement('canvas');canvas.width=160;canvas.height=40;canvas.getContext('2d').fillText(text,10,20);return canvas.toDataURL('image/png').split(',')[1];};
  const snapshot=image('Captured'),defaultImage=image('Default'),calls=[],errors=[];
  window.addEventListener('unhandledrejection',event=>errors.push(String(event.reason)));
  const labels={title:'Signatures',notice:'Private',choose:'Saved signature',preview:'Preview',name:'Name',save:'Save',use:'Use',default:'Make default',archive:'Archive',defaultTag:'Default',unavailable:'Library unavailable.',failed:'Failed'};
  const rows=[{id:'default',title:'Default',image_base64:defaultImage,is_default:true}];
  if(scenario==='matching')rows.push({id:'captured',title:'Captured',image_base64:snapshot,is_default:false});
  const client={rpc:async name=>{calls.push(name);if(scenario==='rejected')throw Error('Network failed.');return scenario==='failure'?{error:{message:'Offline'}}:{data:rows};}};
  const options={selectionOnly:true,...(scenario==='standalone'?{}:{client,libraryLabels:labels}),...(scenario==='absent'?{}:{initialSignature:snapshot})};
  const read=signatureInput(document.querySelector('form'),options);
  const readyIsPromise=read.ready instanceof Promise;
  await read.ready;
  const accepted=await read();
  await new Promise(resolve=>setTimeout(resolve,0));
  const picker=document.querySelector('select'),buttons=[...document.querySelectorAll('button')];
  return {accepted,prepared:read.prepared(),expected:scenario==='absent'?defaultImage:snapshot,picker:picker?.value??null,readyIsPromise,calls,errors,preview:document.querySelector('img[alt="Prepared signature"]').getAttribute('src'),defaultDisabled:buttons.find(button=>button.textContent==='Make default')?.disabled,archiveDisabled:buttons.find(button=>button.textContent==='Archive')?.disabled,status:document.querySelector('.agreement-signature-library [role="status"]')?.textContent};
 },scenario);
 expect(result.readyIsPromise).toBe(true);
 expect(result.accepted).toBe(result.expected);
 expect(result.prepared).toBe(result.expected);
 expect(result.preview).toBe('data:image/png;base64,'+result.expected);
 expect(result.picker).toBe(scenario==='matching'?'captured':scenario==='absent'?'default':scenario==='standalone'?null:'');
 expect(result.calls).toEqual(scenario==='standalone'?[]:['signature_library_list']);
 expect(result.errors).toEqual([]);
 if(['missing','failure','rejected'].includes(scenario)){expect(result.defaultDisabled).toBe(true);expect(result.archiveDisabled).toBe(true);}
 if(scenario==='failure')expect(result.status).toBe('Library unavailable.');
 if(scenario==='rejected')expect(result.status).toBe('Network failed.');
});
