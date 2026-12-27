import config from '../../../../data/control-center/cv-contact.json' with {type:'json'};
import {bindRecordOptions} from './shared/record-options.js';
import {createSwitchControl} from './shared/switch-control.js';

export function normalizeContactOverrides(value){
 if(value===undefined)return {};
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!config.fields.some(field=>field.id===key)))throw Error('Invalid profile contact options.');
 const result={};
 for(const field of config.fields){
  if(!Object.hasOwn(value,field.id))continue;
  const raw=value[field.id];if(typeof raw!=='string'||/[\r\n\x00-\x1f\x7f]/.test(raw))throw Error(field.error);
  const text=raw.trim();
  if(!text||text.length>field.maxLength)throw Error(field.error);
  if(field.id==='phone'&&!/^\+[1-9]\d{6,14}$/.test(text))throw Error(field.error);
  if(field.id==='email'){
   const parts=text.split('@'),domain=parts[1];
   if(parts.length!==2||parts[0].length>64||! /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(parts[0])||!domain||domain.length>253||domain.split('.').some(label=>! /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label)))throw Error(field.error);
  }
  result[field.id]=text;
 }
 return result;
}

export function profileContacts(account,overrides){return {...account,...normalizeContactOverrides(overrides)};}

export function bindCvContactOverrides({host,initial,icon,changed}){
 let current=normalizeContactOverrides(initial);
 const drafts={};
 const resetDrafts=()=>{for(const field of config.fields)drafts[field.id]={enabled:Object.hasOwn(current,field.id),value:current[field.id]||''};};resetDrafts();
 for(const field of config.fields){
  const value=host.querySelector('[data-cv-identity="'+field.id+'"]');if(!value)continue;
  bindRecordOptions({host:value.parentElement,before:value,icon,title:field.title,triggerLabel:config.moreLabel,renderContent:menu=>{
   const document=host.ownerDocument,draft=drafts[field.id],label=document.createElement('label'),input=document.createElement('input'),notice=document.createElement('p'),apply=document.createElement('button'),status=document.createElement('p');
   // Draft inputs must not invalidate the surrounding profile form before Apply.
   label.textContent=field.label;input.type='text';input.inputMode=field.type==='email'?'email':'tel';input.maxLength=field.maxLength;input.autocomplete='off';input.value=draft.value;input.disabled=!draft.enabled;label.append(input);notice.className='control-center-field-note';notice.textContent=config.notice;
   apply.type='button';apply.className='ui-button ui-button--secondary';apply.textContent=config.applyLabel;apply.disabled=!draft.enabled;status.setAttribute('role','status');
   const toggle=createSwitchControl({document,label:field.toggle,checked:draft.enabled,onChange:checked=>{draft.enabled=checked;input.disabled=!checked;apply.disabled=!checked;status.textContent=checked?config.pendingLabel:'';if(checked)input.focus();else if(Object.hasOwn(current,field.id)){delete current[field.id];changed();}}});
   input.oninput=()=>{draft.value=input.value;status.textContent=config.pendingLabel;};
   apply.onclick=()=>{try{const next=normalizeContactOverrides({[field.id]:draft.value});const previous=current[field.id];current[field.id]=next[field.id];draft.value=next[field.id];input.value=draft.value;status.textContent='';if(previous!==current[field.id])changed();}catch(error){status.textContent=error.message;input.focus();}};
   menu.append(toggle.row,label,notice,apply,status);
  }});
 }
 return {read:()=>normalizeContactOverrides(current),fill:value=>{current=normalizeContactOverrides(value);resetDrafts();}};
}
