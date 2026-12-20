import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {bindRecordOptions} from './shared/record-options.js';
import {createSwitchControl} from './shared/switch-control.js';
import {entryDatePrecision,normalizeDatePrecision} from './cv-presentation-dates.js';

export function entryOptions(entry){return {visible:entry.dataset.cvVisible!=='false',name_as_logo:entry.dataset.cvNameLogo==='true',name_logo_role:entry.dataset.cvNameLogoRole||'wordmark',name_logo_target:entry.dataset.cvNameLogoTarget||'organization',...(entry.dataset.cvDatePrecision?{date_precision:normalizeDatePrecision(entry.dataset.cvDatePrecision)}:{})};}
export function bindCvEntryOptions({entry,value,section,changed,icon,skillSources=()=>[]}){
 const document=entry.ownerDocument,remove=entry.querySelector(':scope > .global-close-button'),footer=entry.querySelector('.control-center-cv-logo');
 entry.dataset.cvVisible=String(value.visible!==false);entry.dataset.cvNameLogo=String(value.name_as_logo===true);entry.dataset.cvNameLogoRole=value.name_logo_role||'wordmark';
 entry.dataset.cvNameLogoTarget=value.name_logo_target||(section.compact?'title':'organization');
 if(entryDatePrecision.sections.includes(section.id))entry.dataset.cvDatePrecision=normalizeDatePrecision(value.date_precision);
 const move=direction=>{const sibling=direction<0?entry.previousElementSibling:entry.nextElementSibling;if(!sibling)return;if(direction<0)entry.parentElement.insertBefore(entry,sibling);else entry.parentElement.insertBefore(sibling,entry);changed();};
 const options=bindRecordOptions({host:entry,before:remove,icon,title:section.titleLabel+' options',triggerLabel:'More',actions:()=>[
  {label:config.entryActions.up.label,icon:config.entryActions.up.icon,disabled:!entry.previousElementSibling,run:()=>move(-1)},
  {label:config.entryActions.down.label,icon:config.entryActions.down.icon,disabled:!entry.nextElementSibling,run:()=>move(1)}
 ],renderContent:menu=>{
  menu.className='control-center-document-menu';
  if(entryDatePrecision.sections.includes(section.id)){const label=document.createElement('label'),select=document.createElement('select');label.textContent=entryDatePrecision.label;select.setAttribute('aria-label',entryDatePrecision.label);for(const item of entryDatePrecision.options){const option=document.createElement('option');option.value=item.id;option.textContent=item.label;select.append(option);}select.value=entryOptions(entry).date_precision;select.onchange=()=>{entry.dataset.cvDatePrecision=select.value;changed();};label.append(select);menu.append(label);}
  const visibility=createSwitchControl({document,label:config.entryActions.visibility,checked:entryOptions(entry).visible,onChange:checked=>{entry.dataset.cvVisible=String(checked);changed();}}),name=createSwitchControl({document,label:config.entryActions.nameLogo,checked:entryOptions(entry).name_as_logo,onChange:checked=>{entry.dataset.cvNameLogo=String(checked);role.disabled=target.disabled=!checked;label.hidden=targetLabel.hidden=!checked;changed();}}),label=document.createElement('label'),role=document.createElement('select'),targetLabel=document.createElement('label'),target=document.createElement('select');
  label.textContent=config.entryActions.nameRole;role.setAttribute('aria-label',config.entryActions.nameRole);for(const item of config.logoRoles){const option=document.createElement('option');option.value=item.id;option.textContent=item.label;role.append(option);}role.value=entryOptions(entry).name_logo_role;role.disabled=!entryOptions(entry).name_as_logo;role.onchange=()=>{entry.dataset.cvNameLogoRole=role.value;changed();};label.append(role);
  targetLabel.textContent=config.entryActions.nameTarget;target.setAttribute('aria-label',config.entryActions.nameTarget);for(const [id,title]of [['organization',section.organizationLabel],['title',section.titleLabel]]){if(section.compact&&id==='organization')continue;const option=document.createElement('option');option.value=id;option.textContent=title;target.append(option);}target.value=entryOptions(entry).name_logo_target;target.disabled=!entryOptions(entry).name_as_logo;target.onchange=()=>{entry.dataset.cvNameLogoTarget=target.value;changed();};targetLabel.append(target);label.hidden=targetLabel.hidden=!entryOptions(entry).name_as_logo;menu.append(visibility.row);if(section.id!=='links')menu.append(name.row,label,targetLabel);
  if(section.id==='skills'){const sources=createSwitchControl({document,label:config.certificationSkills.showSources,checked:entry.dataset.showSources!=='false',onChange:checked=>{entry.dataset.showSources=String(checked);changed();}}),list=document.createElement('p');list.className='control-center-field-note';list.textContent=skillSources().join(' · ');menu.append(sources.row);if(list.textContent)menu.append(list);}
 }});
 options.trigger.dataset.entryMore='';remove.dataset.cvEntryRemove='';footer.append(remove);
}
