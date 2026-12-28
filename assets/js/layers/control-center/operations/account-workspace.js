import {mountProfile,mountAccountSecurity} from './profile.js';
import {mountCv} from './cv.js';
import {mountAccountSignature} from './account-signature.js';
import {mountAccountLibrary} from './account-library.js';
import {mountPortfolio} from './portfolio.js';
import {mountWorkspaceTabs} from './shared/workspace-tabs.js';
import {readView,writeView} from './view-state.js';
import config from '../../../../data/control-center/cv.json';
import {flushDraftSaves} from './draft-save.js';
export function mountAccountWorkspace(context){
 const {content,e,icon}=context;let revision=0;
 content.innerHTML='<div class="control-center-settings" data-account-workspace></div>';
 mountWorkspaceTabs({host:content.firstElementChild,id:'account',label:'My account',items:config.tabs,selected:readView('account','account'),e,icon,beforeSelect:()=>flushDraftSaves(content),onSelect:(id,pane)=>{
  writeView('account',id);const turn=++revision,current=()=>context.isCurrent()&&turn===revision;
  pane.innerHTML='<div class="control-center-artist-loading" role="status" aria-label="Loading account"><span class="ui-loader-circle" aria-hidden="true"></span></div>';
  (id==='cv'?mountCv:id==='security'?mountAccountSecurity:id==='signature'?mountAccountSignature:id==='library'?mountAccountLibrary:id==='portfolio'?mountPortfolio:mountProfile)({...context,content:pane,isCurrent:current}).catch(()=>{if(current())pane.textContent='This section could not be loaded. Please try again.';});
 }});
}
