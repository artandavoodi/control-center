import {readCvExport,mergeCvImport} from './cv-import.js';
import config from '../../../../data/control-center/cv.json';

export function bindCvImport({host,current,apply,e}){
 const panel=host.querySelector('[data-cv-import-panel]');let incoming=null;
 panel.innerHTML=`<header class="control-center-cv-heading"><h3>Import profile</h3><button type="button" class="global-close-button" aria-label="Close import"><span class="global-close-button__line global-close-button__line--first" aria-hidden="true"></span><span class="global-close-button__line global-close-button__line--second" aria-hidden="true"></span></button></header><label>Profile export<input type="file" accept=".zip,.csv,.json,.xml" data-cv-export></label><p class="control-center-field-note">LinkedIn CSV or ZIP, CV JSON, or Europass XML. Files stay in this browser.</p><div data-cv-import-preview></div><button type="button" class="ui-button ui-button--primary" data-cv-import-apply hidden>Use selected information</button><p role="status" data-cv-import-status></p>`;
 host.querySelector('[data-cv-import]').onclick=()=>{panel.hidden=false;panel.scrollIntoView({block:'start'});};
 panel.querySelector('[aria-label="Close import"]').onclick=()=>panel.hidden=true;
 const status=panel.querySelector('[data-cv-import-status]'),preview=panel.querySelector('[data-cv-import-preview]'),use=panel.querySelector('[data-cv-import-apply]');
 const labels=Object.fromEntries([...config.fields,...config.socialLinks,...config.sections,{id:'summary',label:'Profile'}].map(field=>[field.id,field.label]));
 panel.querySelector('[data-cv-export]').onchange=async event=>{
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
  apply(mergeCvImport(current(),incoming,fields));panel.hidden=true;
 };
}
