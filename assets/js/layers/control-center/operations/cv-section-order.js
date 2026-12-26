import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {bindReorderList} from './shared/reorder-list.js';
import {createSwitchControl} from './shared/switch-control.js';
import {bindCvLinksPlacement} from './cv-links-placement.js';

export function profileSectionOrder(value,channel='public'){
 const allowed=[...config.sections.map(section=>section.id),...(channel==='public'?['links']:[])],chosen=Array.isArray(value)?value.filter(id=>allowed.includes(id)):[];return [...new Set([...chosen,...allowed])];
}
export function orderedProfileSections(p,sections=config.sections){const order=profileSectionOrder(p.sectionOrder,'pdf');return sections.filter(section=>!p.hiddenSections?.includes(section.id)).sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));}
export function bindSectionOrder(host,{read,update,channel,e,icon,profile}){
 const document=host.ownerDocument,button=document.createElement('button'),dialog=document.createElement('dialog'),header=document.createElement('header'),title=document.createElement('h2'),close=document.createElement('button'),list=document.createElement('div');button.type='button';button.className='control-center-inline-action';button.innerHTML=icon(config.sectionOrder.icon)+'<span>'+e(config.sectionOrder.label)+'</span>';dialog.className='control-center-contract-options';dialog.setAttribute('aria-label',config.sectionOrder.label);header.className='control-center-dialog-header';title.textContent=config.sectionOrder.label;close.type='button';close.className='global-close-button';close.setAttribute('aria-label','Close section order');close.onclick=()=>dialog.close();header.append(title,close);dialog.append(header,list);host.append(button,dialog);let target;
 function render(){
  list.replaceChildren();list.className='control-center-cv-output';const order=document.createElement('div');order.dataset.sectionOrderRows='';list.append(order);const preferences=read(target),ids=profileSectionOrder(preferences.sectionOrder,target);if(!ids.includes('links'))ids.push('links');
  for(const id of ids){
   const row=document.createElement('div'),label=document.createElement('span'),handle=document.createElement('button'),name=config.sections.find(section=>section.id===id)?.label||config.linksLabel,draggable=id!=='links'||target==='public'&&preferences.publicLinksPlacement!=='footer';
   row.className='control-center-section-order-row control-center-contract-actions';if(draggable){row.dataset.reorderId=id;row.draggable=true;}label.textContent=name;
   const toggle=createSwitchControl({document,label:config.sectionOrder.visibilityLabel.replace('{section}',name),checked:!preferences.hiddenSections?.includes(id),onChange:checked=>{const current=read(target),hidden=new Set(current.hiddenSections);if(checked)hidden.delete(id);else hidden.add(id);update({...current,hiddenSections:[...hidden]},target);}});toggle.row.querySelector('span').classList.add('sr-only');row.append(label,toggle.row);
   if(draggable){handle.type='button';handle.dataset.reorderHandle='';handle.setAttribute('aria-label','Reorder '+name);handle.innerHTML=icon(config.sectionOrder.icon);row.append(handle);}order.append(row);
  }
  const placement=document.createElement('div');placement.dataset.cvLinksPlacement='';list.append(placement);bindCvLinksPlacement(placement,{read,update,channel:()=>target,profile,onChange:render});
  const notice=document.createElement('p');notice.className='control-center-field-note';notice.textContent=config.sectionOrder.layoutNotice;list.append(notice);
  bindReorderList(order,{rowSelector:'[data-reorder-id]',handleSelector:'[data-reorder-handle]',onChange:rows=>update({...read(target),sectionOrder:rows.map(row=>row.dataset.reorderId)},target)});
 }
 button.onclick=()=>{target=channel();render();dialog.showModal();};window.NeuroartanCloseButtons?.initCloseButtonPrimitive(dialog);
}
