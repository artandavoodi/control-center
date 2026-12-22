import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {bindReorderList} from './shared/reorder-list.js';
import {createSwitchControl} from './shared/switch-control.js';

export function profileSectionOrder(value,channel='public'){
 const allowed=[...config.sections.map(section=>section.id),...(channel==='public'?['links']:[])],chosen=Array.isArray(value)?value.filter(id=>allowed.includes(id)):[];return [...new Set([...chosen,...allowed])];
}
export function orderedProfileSections(p,sections=config.sections){const order=profileSectionOrder(p.sectionOrder,'pdf');return sections.filter(section=>!p.hiddenSections?.includes(section.id)).sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));}
export function bindSectionOrder(host,{read,update,channel,e,icon,profile}){
 const document=host.ownerDocument,button=document.createElement('button'),dialog=document.createElement('dialog'),header=document.createElement('header'),title=document.createElement('h2'),close=document.createElement('button'),list=document.createElement('div');button.type='button';button.className='control-center-inline-action';button.innerHTML=icon(config.sectionOrder.icon)+'<span>'+e(config.sectionOrder.label)+'</span>';dialog.className='control-center-contract-options';dialog.setAttribute('aria-label',config.sectionOrder.label);header.className='control-center-dialog-header';title.textContent=config.sectionOrder.label;close.type='button';close.className='global-close-button';close.setAttribute('aria-label','Close section order');close.onclick=()=>dialog.close();header.append(title,close);dialog.append(header,list);host.append(button,dialog);let target;
 function render(){
  list.replaceChildren();const preferences=read(target),ids=profileSectionOrder(preferences.sectionOrder,target);if(!ids.includes('links'))ids.push('links');
  for(const id of ids){
   const row=document.createElement('div'),label=document.createElement('span'),handle=document.createElement('button'),name=config.sections.find(section=>section.id===id)?.label||config.linksLabel,draggable=id!=='links'||target==='public'&&preferences.publicLinksPlacement!=='footer';
   row.className='control-center-section-order-row';if(draggable){row.dataset.reorderId=id;row.draggable=true;}label.textContent=name;
   const toggle=createSwitchControl({document,label:config.sectionOrder.visibilityLabel.replace('{section}',name),checked:!preferences.hiddenSections?.includes(id),onChange:checked=>{const current=read(target),hidden=new Set(current.hiddenSections);if(checked)hidden.delete(id);else hidden.add(id);update({...current,hiddenSections:[...hidden]},target);}});toggle.row.querySelector('span').classList.add('sr-only');row.append(label,toggle.row);
   if(draggable){handle.type='button';handle.dataset.reorderHandle='';handle.setAttribute('aria-label','Reorder '+name);handle.innerHTML=icon(config.sectionOrder.icon);row.append(handle);}list.append(row);
  }
  if(target==='public'){const label=document.createElement('label'),select=document.createElement('select'),field=config.publicLayout.selects.find(field=>field.id==='publicLinksPlacement');label.className='control-center-field-label';label.append(field.label);select.setAttribute('aria-label',field.label);for(const option of field.options){const node=document.createElement('option');node.value=option.id;node.textContent=option.label;select.append(node);}select.value=preferences.publicLinksPlacement;select.onchange=()=>{update({...read(target),publicLinksPlacement:select.value},target);render();};label.append(select);list.append(label);}
  if(target==='public'&&preferences.publicLinksPlacement==='footer'){
   const scopes=document.createElement('fieldset'),title=document.createElement('legend'),record=profile?.();scopes.dataset.publicLinksSections='';scopes.className='control-center-layout-group';title.textContent=config.publicLinks.sectionsLabel;scopes.append(title);
   for(const section of [{id:'personal',label:config.publicLinks.personalLabel},...config.sections.filter(section=>!record||record[section.id]?.some(row=>row.visible!==false&&(row.title||row.organization)))]){const toggle=createSwitchControl({document,label:section.label,checked:preferences.publicLinksSections.includes(section.id),onChange:checked=>{const current=read(target),selected=new Set(current.publicLinksSections);if(checked)selected.add(section.id);else selected.delete(section.id);update({...current,publicLinksSections:[...selected]},target);}});scopes.append(toggle.row);}list.append(scopes);
  }
  const notice=document.createElement('p');notice.className='control-center-field-note';notice.textContent=config.sectionOrder.layoutNotice;list.append(notice);
  bindReorderList(list,{rowSelector:'[data-reorder-id]',handleSelector:'[data-reorder-handle]',onChange:rows=>update({...read(target),sectionOrder:rows.map(row=>row.dataset.reorderId)},target)});
 }
 button.onclick=()=>{target=channel();render();dialog.showModal();};window.NeuroartanCloseButtons?.initCloseButtonPrimitive(dialog);
}
