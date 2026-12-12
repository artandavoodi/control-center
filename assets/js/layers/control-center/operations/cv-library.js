import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {bindRecordOptions} from './shared/record-options.js';

const bucket='control-center-cv-files';
export async function validateCvFile(file){
 if(!file?.size||file.size>10485760)throw Error('Choose a file up to 10 MB.');
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer()),text=new TextDecoder('ascii').decode(bytes);
 const valid=file.type==='application/pdf'?text.startsWith('%PDF-'):file.type==='image/png'?bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10':file.type==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:file.type==='image/webp'?text.startsWith('RIFF')&&text.slice(8)==='WEBP':false;
 if(!valid)throw Error('Choose a PDF, PNG, JPEG or WebP file.');
}
export function bindCvLibrary({host,client,user,e,icon,isCurrent}){
 let initialized=false,busy=false,offset=0;
 host.innerHTML=`<div class="control-center-cv-library-controls"><label><span data-cv-label>Document type</span><select data-library-category>${config.library.categories.map(item=>`<option value="${item.id}">${e(item.label)}</option>`).join('')}</select></label><div class="control-center-contract-actions"><button type="button" class="ui-button" data-library-upload>${icon(config.icons.import)}<span>Add file</span></button><button type="button" class="ui-icon-button" aria-label="Refresh library" data-library-refresh>${icon(config.library.refreshIcon)}</button></div></div><input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" data-library-file hidden><div data-library-list></div><button type="button" class="ui-button" data-library-next hidden>Load more</button><p role="status" data-library-status></p>`;
 const status=host.querySelector('[data-library-status]'),list=host.querySelector('[data-library-list]'),picker=host.querySelector('[data-library-file]'),upload=host.querySelector('[data-library-upload]'),next=host.querySelector('[data-library-next]');
 const path=row=>user.id+'/'+row.id;
 async function verifyOwner(){const result=await client.auth.getUser();if(!isCurrent()||result.error||result.data?.user?.id!==user.id)throw Error('Your account changed.');}
 function rowMarkup(row){
  const entry=document.createElement('article');entry.className='control-center-cv-library-entry';const category=config.library.categories.find(item=>item.id===row.category)?.label||'Document';entry.innerHTML=`<div><p>${e(row.filename)}</p><span class="control-center-field-note">${e(category)}</span></div><span data-library-options></span>`;list.append(entry);
  bindRecordOptions({host:entry,before:entry.querySelector('[data-library-options]'),icon,title:'Document options',triggerLabel:'More',actions:[{label:'Download',icon:config.icons.download,run:async()=>{await verifyOwner();const result=await client.storage.from(bucket).download(path(row));if(result.error)throw Error('The file could not be downloaded.');const url=URL.createObjectURL(result.data),link=document.createElement('a');link.href=url;link.download=row.filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}},{label:'Delete file',icon:config.icons.remove,run:async()=>{if(!confirm('Permanently delete this private file?'))return;await verifyOwner();const result=await client.storage.from(bucket).remove([path(row)]);if(result.error)throw Error('The file was not deleted.');const removed=await client.from('control_center_cv_files').delete().eq('id',row.id).eq('account_id',user.id);if(removed.error)throw Error('The file record could not be removed. Refresh and try again.');await load();}}]});entry.querySelector('[data-library-options]').remove();
 }
 async function load(append=false){
  if(busy||!isCurrent())return;busy=true;status.textContent='';next.hidden=true;
  if(!append){offset=0;list.innerHTML='<div class="control-center-artist-loading" role="status" aria-label="Loading library"><span class="ui-loader-circle" aria-hidden="true"></span></div>';}
  try{const result=await client.from('control_center_cv_files').select('id,filename,category,mime_type,byte_size,created_at').eq('account_id',user.id).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+49);if(result.error)throw Error('Your library could not be loaded. Try Refresh.');if(!isCurrent())return;if(!append)list.replaceChildren();for(const row of result.data||[])rowMarkup(row);offset+=(result.data||[]).length;next.hidden=result.data?.length!==50;initialized=true;if(!offset)list.textContent='No files yet.';}catch(error){if(!append)list.replaceChildren();status.textContent=error.message;}finally{busy=false;}
 }
 upload.onclick=()=>picker.click();picker.onchange=async()=>{const file=picker.files?.[0];if(!file)return;upload.disabled=true;status.textContent='';let record;
  try{await validateCvFile(file);await verifyOwner();const added=await client.from('control_center_cv_files').insert({filename:file.name.replace(/[\\/\u0000-\u001f]/g,'').slice(0,200)||'Document',category:host.querySelector('[data-library-category]').value,mime_type:file.type,byte_size:file.size}).select('id').single();if(added.error)throw Error('The file could not be added.');record=added.data;const result=await client.storage.from(bucket).upload(path(record),file,{contentType:file.type,upsert:false});if(result.error)throw Error('The file could not be uploaded. Try again.');record=null;await load();}catch(error){if(record)await client.from('control_center_cv_files').delete().eq('id',record.id).eq('account_id',user.id);status.textContent=error.message;}finally{upload.disabled=false;picker.value='';}};
 host.querySelector('[data-library-refresh]').onclick=()=>load();next.onclick=()=>load(true);
 return ()=>{if(!initialized)load();};
}
