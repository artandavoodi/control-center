import {mountThemeControls} from './theme.js';
import {readView,writeView} from './view-state.js';
import settings from '../../../../data/control-center/settings.json' with {type:'json'};
import {mountWorkspaceTabs} from './shared/workspace-tabs.js';
import {renderAppearance} from './appearance-view.js';
export function mountSettings(context){
 const {content,onTheme,e,icon}=context;
 content.innerHTML='<div class="control-center-settings" data-settings-root></div>';
 let revision=0;
 function show(category,pane){
  writeView('settings',category);
  const turn=++revision;
  if(category==='appearance'){
   renderAppearance(pane,{icon,e});
   mountThemeControls(pane,onTheme);
  }
 }
 mountWorkspaceTabs({host:content.firstElementChild,id:'settings',label:settings.settingsLabel,items:settings.settings,selected:readView('settings','appearance'),e,icon,onSelect:show});
}
