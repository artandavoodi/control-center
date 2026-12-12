import {readCvExport,mergeCvImport} from './cv-import.js';
import config from '../../../../data/control-center/cv.json';

export function bindCvImport({host,current,apply,e,icon}){
 const panel=host.querySelector('[data-cv-import-panel]');let incoming=null;
 panel.innerHTML=`<header class="control-center-dialog-header"><h2>Import profile</h2><button type="button" class="global-close-button" aria-label="Close import"></button></header><div class="control-center-action-row"><button type="button" class="control-center-inline-action" data-cv-choose-export>${icon('core/actions/transfer/upload.svg')}Choose export</button><input type="file" accept=".zip,.csv,.json,.xml" aria-label="Profile export" data-cv-export hidden><span class="control-center-field-note" aria-live="polite" data-cv-filename></span></div><p class="control-center-field-note">LinkedIn CSV or ZIP, profile JSON, or Europass XML. Files stay in this browser.</p><div data-cv-import-preview></div><button type="button" class="ui-button ui-button--primary" data-cv-import-apply hidden>Use selected information</button><p role="status" data-cv-import-status></p>`;
 const file=panel.querySelector('[data-cv-export]'),select=panel.querySelector('[data-cv-choose-export]'),filename=panel.querySelector('[data-cv-filename]');select.onclick=()=>file.click();
 window.NeuroartanCloseButtons?.initCloseButtonPrimitive(panel);
 const trigger=host.querySelector('[data-cv-import]');trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');
 trigger.onclick=()=>{panel.showModal();trigger.setAttribute('aria-expanded','true');};
 panel.querySelector('[aria-label="Close import"]').onclick=()=>panel.close();
 panel.addEventListener('close',()=>{trigger.setAttribute('aria-expanded','false');trigger.focus();});
 const status=panel.querySelector('[data-cv-import-status]'),preview=panel.querySelector('[data-cv-import-preview]'),use=panel.querySelector('[data-cv-import-apply]');
 const labels=Object.fromEntries([...config.fields,...config.socialLinks,...config.sections,{id:'summary',label:'Profile'}].map(field=>[field.id,field.label]));
 panel.querySelector('[data-cv-export]').onchange=async event=>{
  filename.textContent=event.target.files[0]?.name||'';
  use.hidden=true;preview.replaceChildren();incoming=null;
  try{
   const raw=await readCvExport(event.target.files[0]);
   incoming=Object.fromEntries(Object.entries(raw).filter(([field,value])=>!config.accountFields.includes(field)&&Object.hasOwn(labels,field)&&(Array.isArray(value)?value.length:typeof value==='string'&&value.trim())));
   if(!Object.keys(incoming).length)throw Error('No supported profile fields were found.');
   preview.innerHTML=Object.entries(incoming).map(([field,value])=>`<label class="control-center-cv-import-choice"><input type="checkbox" data-import-field="${e(field)}" checked><span>${e(labels[field])}${Array.isArray(value)?` · ${value.length} entries`:` · ${e(value.slice(0,200))}${value.length>200?'...':''}`}</span></label>`).join('');
   use.hidden=false;status.textContent='Review the selected fields. Existing entries are kept; duplicate entries are skipped.';
  }catch(error){status.textContent=error.message||'This export could not be read.';}
 };
 use.onclick=()=>{
  if(!incoming)return;const fields=[...preview.querySelectorAll('input:checked')].map(input=>input.dataset.importField);
  if(!fields.length){status.textContent='Select the fields to import.';return;}
  try{apply(mergeCvImport(current(),incoming,fields));panel.close();}catch(error){status.textContent=error.message||'The information could not be imported.';}
 };
}
