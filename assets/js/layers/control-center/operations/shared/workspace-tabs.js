import {settingsFrame} from './settings-frame.js';
export function mountWorkspaceTabs({host,id,label,items,selected,e,icon,onSelect,layout='tabs',beforeSelect,contentClass='studio-settings-content control-center-settings-content',panelTarget,navigationTarget}){
 const panelMarkup=panelTarget?'':items.map(item=>`<section class="studio-settings-group" role="tabpanel" id="${id}-${e(item.id)}" aria-labelledby="${id}-tab-${e(item.id)}" data-workspace-panel="${e(item.id)}" hidden></section>`).join('');
 host.innerHTML=layout==='settings'?settingsFrame({id,label,items,panels:panelMarkup,icon:item=>item.icon?icon(item.icon):'',e,tabAttribute:'data-workspace-tab'}):`<nav class="studio-profile-tabs" role="tablist" aria-label="${e(label)}">${items.map(item=>`<button type="button" role="tab" id="${id}-tab-${e(item.id)}" aria-controls="${id}-${e(item.id)}" aria-selected="false" tabindex="-1" data-workspace-tab="${e(item.id)}">${item.icon?icon(item.icon):''}<span>${e(item.label)}</span></button>`).join('')}</nav>${panelTarget?'':`<div class="${e(contentClass)}">${panelMarkup}</div>`}`;
 const navigation=host.querySelector('nav');if(navigationTarget&&navigation)navigationTarget.replaceChildren(navigation);
 const tabs=[...(navigationTarget||host).querySelectorAll('[data-workspace-tab]')],panels=[...host.querySelectorAll('[data-workspace-panel]')];
 if(panelTarget){panelTarget.id||=(id+'-panel');panelTarget.setAttribute('role','tabpanel');for(const tab of tabs)tab.setAttribute('aria-controls',panelTarget.id);}
 const select=key=>{
  const active=items.find(item=>item.id===key)||items[0];
  for(const tab of tabs){const current=tab.dataset.workspaceTab===active.id;tab.setAttribute('aria-selected',String(current));tab.tabIndex=current?0:-1;}
  for(const panel of panels)panel.hidden=panel.dataset.workspacePanel!==active.id;
  if(panelTarget)panelTarget.setAttribute('aria-labelledby',id+'-tab-'+active.id);
  onSelect(active.id,panelTarget||panels.find(panel=>panel.dataset.workspacePanel===active.id));
 };
 tabs.forEach((tab,index)=>{
  tab.onclick=()=>{if(beforeSelect)Promise.resolve(beforeSelect()).then(ready=>{if(ready)select(tab.dataset.workspaceTab);});else select(tab.dataset.workspaceTab);};
  tab.onkeydown=event=>{const direction={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[event.key];const next=direction?tabs[(index+direction+tabs.length)%tabs.length]:event.key==='Home'?tabs[0]:event.key==='End'?tabs.at(-1):null;if(next){event.preventDefault();next.click();next.focus();}};
 });
 select(selected);
 return {select};
}
