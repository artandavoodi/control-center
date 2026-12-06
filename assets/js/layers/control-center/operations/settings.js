import {mountThemeControls} from './theme.js';
import {mountProfile} from './profile.js';
import {readView,writeView} from './view-state.js';
import settings from '../../../../data/control-center/settings.json' with {type:'json'};
import {mountWorkspaceTabs} from './shared/workspace-tabs.js';
import {renderAppearance} from './appearance-view.js';
export function mountSettings(context){
 const {content,onTheme,onReset,user,e,icon}=context;
 content.innerHTML='<div class="control-center-settings" data-settings-root></div>';
 let revision=0;
 function show(category,pane){
  writeView('settings',category);
  const turn=++revision;
  if(category==='appearance'){
   renderAppearance(pane,{icon,e});
   mountThemeControls(pane,onTheme);
  }else if(category==='security'){
   pane.innerHTML=`<h2>Password and sign-in</h2><p>${e(user.email)}</p><p>${e(user.email_confirmed_at?'Email verified':'Email verification required')}</p><button class="ui-button" type="button" data-reset-password>${icon('core/identity/password/password.svg')}<span>Send password reset link</span></button>`;
   pane.querySelector('button').addEventListener('click',onReset);
  }else{
   pane.innerHTML='<div class="control-center-artist-loading" role="status" aria-label="Loading personal details"><span class="ui-loader-circle" aria-hidden="true"></span></div>';
   mountProfile({...context,content:pane,isCurrent:()=>context.isCurrent()&&turn===revision}).catch(()=>{if(turn===revision)pane.textContent='Your personal details could not be loaded. Please try again.';});
  }
 }
 mountWorkspaceTabs({host:content.firstElementChild,id:'settings',label:settings.settingsLabel,items:settings.settings,selected:readView('settings','appearance'),e,icon,onSelect:show});
}
