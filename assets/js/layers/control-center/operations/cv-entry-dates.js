import {createSwitchControl} from './shared/switch-control.js';

export function readEntryDate(field){
 if(field.dataset.cvField==='end'){
  const mode=field.closest('[data-cv-row]')?.dataset.cvEndMode;
  if(mode==='ongoing')return 'Present';
  if(mode==='no-expiry')return '';
 }
 return field.value||field.dataset.originalDate||'';
}

export function bindCvEntryDates({entry,value={},section,changed}){
 const document=entry.ownerDocument;
 for(const field of entry.querySelectorAll('input[type=date]')){
  const original=value[field.dataset.cvField];
  if(original&&original!=='Present'&&!field.value){
   field.dataset.originalDate=original;
   const note=document.createElement('span');note.className='control-center-field-note';note.dataset.cvDateNote=field.dataset.cvField;note.textContent=field.getAttribute('aria-label')+': '+original;entry.append(note);
   field.addEventListener('input',()=>{delete field.dataset.originalDate;note.remove();},{once:true});
  }
 }
 const end=entry.querySelector('[data-cv-field=end]');
 if(!end)return;
 const certificate=section==='certifications',ongoing=['experience','education','projects'].includes(section);
 if(!certificate&&!ongoing)return;
 const mode=certificate?'no-expiry':'ongoing',checked=certificate?!value.end:value.end==='Present';
 const setMode=checked=>{
  entry.dataset.cvEndMode=checked?mode:'dated';end.disabled=checked;
  for(const note of entry.querySelectorAll('[data-cv-date-note=end]'))note.hidden=checked;
 };
 const toggle=createSwitchControl({document,label:certificate?'No expiry':'Ongoing',checked,onChange:checked=>{setMode(checked);changed();}});
 toggle.button.dataset[certificate?'noExpiry':'currentRole']='';
 setMode(checked);entry.append(toggle.row);
 return toggle;
}
