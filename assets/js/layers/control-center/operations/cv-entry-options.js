import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {bindRecordOptions} from './shared/record-options.js';
import {createSwitchControl} from './shared/switch-control.js';
import {entryDatePrecision,normalizeDatePrecision} from './cv-presentation-dates.js';
import {normalizeEntryDisplay} from './cv-entry-display.js';

export function entryOptions(entry){return {entry_display:normalizeEntryDisplay(entry.dataset.cvEntryDisplay),visible:entry.dataset.cvVisible!=='false',name_as_logo:entry.dataset.cvNameLogo==='true',name_logo_role:entry.dataset.cvNameLogoRole||'wordmark',name_logo_target:entry.dataset.cvNameLogoTarget||'organization',...(entry.dataset.cvDatePrecision?{date_precision:normalizeDatePrecision(entry.dataset.cvDatePrecision)}:{})};}
export function bindCvEntryOptions({entry,value,section,changed,icon,skillSources=()=>[]}){
 const document=entry.ownerDocument,remove=entry.querySelector(':scope > .global-close-button'),footer=entry.querySelector('.control-center-cv-logo');
 entry.dataset.cvVisible=String(value.visible!==false);entry.dataset.cvNameLogo=String(value.name_as_logo===true);entry.dataset.cvNameLogoRole=value.name_logo_role||'wordmark';
 entry.dataset.cvNameLogoTarget=value.name_logo_target||(section.compact?'title':'organization');
 entry.dataset.cvEntryDisplay=normalizeEntryDisplay(value.entry_display);
 if(entryDatePrecision.sections.includes(section.id))entry.dataset.cvDatePrecision=normalizeDatePrecision(value.date_precision);
 const move=direction=>{const sibling=direction<0?entry.previousElementSibling:entry.nextElementSibling;if(!sibling)return;if(direction<0)entry.parentElement.insertBefore(entry,sibling);else entry.parentElement.insertBefore(sibling,entry);changed();};
 const options=bindRecordOptions({host:entry,before:remove,icon,title:section.titleLabel+' options',triggerLabel:'More',actions:()=>[
  {label:config.entryActions.up.label,icon:config.entryActions.up.icon,disabled:!entry.previousElementSibling,run:()=>move(-1)},
  {label:config.entryActions.down.label,icon:config.entryActions.down.icon,disabled:!entry.nextElementSibling,run:()=>move(1)}
 ],renderContent:menu=>{
  menu.className='control-center-document-menu';
  function optionField(id,title,items,value,onChange){
   const row=document.createElement('div'),caption=document.createElement('span'),wrapper=document.createElement('span'),select=document.createElement('select');
   row.className='control-center-entry-option-field';row.dataset.entryOptionField=id;row.dataset.entryOptionGroup='fields';caption.className='control-center-field-label';caption.textContent=title;select.setAttribute('aria-label',title);
   wrapper.className='control-center-select-field';for(const item of items){const option=document.createElement('option');option.value=item.id;option.textContent=item.label;select.append(option);}select.value=value;select.onchange=()=>onChange(select.value);wrapper.append(select);row.append(caption,wrapper);return {row,caption,select};
  }
  if(section.displayOptions?.length){const display=optionField('entry_display',config.entryDisplay.label,section.displayOptions,entryOptions(entry).entry_display,value=>{entry.dataset.cvEntryDisplay=value;syncLogoFields();changed();});menu.append(display.row);}
  if(entryDatePrecision.sections.includes(section.id)){const dates=optionField('date_precision',entryDatePrecision.label,entryDatePrecision.options,entryOptions(entry).date_precision,value=>{entry.dataset.cvDatePrecision=value;changed();});menu.append(dates.row);}
  const visibility=createSwitchControl({document,label:config.entryActions.visibility,checked:entryOptions(entry).visible,onChange:checked=>{entry.dataset.cvVisible=String(checked);changed();}});
  const role=optionField('name_logo_role',config.entryActions.nameRole,config.logoRoles,entryOptions(entry).name_logo_role,value=>{entry.dataset.cvNameLogoRole=value;syncLogoFields();changed();});
  const targets=[{id:'organization',label:section.organizationLabel},{id:'title',label:section.titleLabel}].filter(item=>!section.compact||item.id==='title');
  const target=optionField('name_logo_target',config.entryActions.replaceText,targets,entryOptions(entry).name_logo_target,value=>{entry.dataset.cvNameLogoTarget=value;changed();});
  function syncLogoFields(){
   const enabled=entryOptions(entry).name_as_logo,replace=role.select.value==='wordmark';
   role.row.hidden=!enabled;role.select.disabled=!enabled;target.row.hidden=!enabled||!replace||section.compact===true||!['both','inline'].includes(entryOptions(entry).entry_display);target.select.disabled=target.row.hidden;target.caption.textContent=config.entryActions.replaceText;target.select.setAttribute('aria-label',config.entryActions.replaceText);
  }
  const name=createSwitchControl({document,label:config.entryActions.nameLogo,checked:entryOptions(entry).name_as_logo,onChange:checked=>{entry.dataset.cvNameLogo=String(checked);syncLogoFields();changed();}});
  syncLogoFields();if(section.id!=='links')menu.append(role.row,target.row);
  const toggles=[visibility,...(section.id==='links'?[]:[name])];
  if(section.id==='skills'){const sources=createSwitchControl({document,label:config.certificationSkills.showSources,checked:entry.dataset.showSources!=='false',onChange:checked=>{entry.dataset.showSources=String(checked);changed();}}),list=document.createElement('p');list.className='control-center-field-note';list.textContent=skillSources().join(' · ');if(list.textContent)menu.append(list);toggles.push(sources);}
  for(const toggle of toggles){toggle.row.dataset.entryOptionGroup='toggles';menu.append(toggle.row);}
 }});
 options.trigger.dataset.entryMore='';remove.dataset.cvEntryRemove='';footer.append(remove);
}
