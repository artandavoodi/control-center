import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {createSwitchControl} from './shared/switch-control.js';

export function bindCvLinksPlacement(host,{read,update,channel,profile,onChange}){
 const document=host.ownerDocument;
 host.classList.add('control-center-cv-output');
 // This surface owns these inputs; the enclosing layout must not apply them again.
 host.addEventListener('input',event=>event.stopPropagation());
 function refresh(){
  host.replaceChildren();const target=channel(),preferences=read(target),field=(target==='public'?config.publicLayout.selects:config.entryLayout.selects).find(field=>field.id===(target==='public'?'publicLinksPlacement':'linksPlacement'));
  const label=document.createElement('label'),caption=document.createElement('span'),select=document.createElement('select');caption.className='control-center-field-label';caption.textContent=field.label;select.name=field.id;select.setAttribute('aria-label',field.label);
  for(const option of field.options){const node=document.createElement('option');node.value=option.id;node.textContent=option.label;select.append(node);}select.value=preferences[field.id];
  select.onchange=()=>{update({...read(target),[field.id]:select.value},target);refresh();onChange?.();};label.append(caption,select);host.append(label);
  if(target!=='public'||preferences.publicLinksPlacement!=='footer')return;
  const scopes=document.createElement('fieldset'),legend=document.createElement('legend'),record=profile?.();scopes.dataset.publicLinksSections='';scopes.className='control-center-layout-group';legend.textContent=config.publicLinks.sectionsLabel;scopes.append(legend);
  const available=[{id:'personal',label:config.publicLinks.personalLabel},...config.sections.filter(section=>!record||record[section.id]?.some(row=>row.visible!==false&&(row.title||row.organization)))];
  for(const section of available){const toggle=createSwitchControl({document,label:section.label,checked:preferences.publicLinksSections.includes(section.id),onChange:checked=>{const current=read(target),selected=new Set(current.publicLinksSections);if(checked)selected.add(section.id);else selected.delete(section.id);update({...current,publicLinksSections:[...selected]},target);}});scopes.append(toggle.row);}host.append(scopes);
 }
 refresh();return refresh;
}
