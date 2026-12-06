import packageInfo from '../../../../../package.json';
import {readUsage,writeUsage} from './usage.js';
import settings from '../../../../data/control-center/settings.json' with {type:'json'};
import {mountWorkspaceTabs} from './shared/workspace-tabs.js';
import {readView,writeView} from './view-state.js';
import help from '../../../../data/control-center/help.json' with {type:'json'};
import searchSettings from '../../../../data/control-center/help-search.json' with {type:'json'};
import {helpCenterMarkup,bindHelpCenter} from './shared/help-center.js';
import {searchMarkup} from './shared/help-search-markup.js';
import {searchStore} from './shared/help-search.js';
import {bindSearchField} from './search-field.js';
export function mountHelp({content,user,config,e,icon}){
 const minutes=()=>Math.floor(Object.values(readUsage(user.id).days).reduce((total,value)=>total+(Number(value)||0),0)/60000);
 content.innerHTML='<section class="control-center-settings"></section>';
 function render(category,pane){
  writeView('help',category);
  if(category==='guide'){
   const icons={search:config.chrome.search,close:config.chrome.close,back:'core/navigation/direction/back.svg'};
   pane.innerHTML=helpCenterMarkup(help,e,name=>icon(icons[name]),searchMarkup);
   const root=pane.querySelector('[data-help-center]');
   bindSearchField(root.querySelector('.store-search-field'),{clearLabel:'Clear help search'});
   bindHelpCenter(root,searchStore,searchSettings);
  }else if(category==='privacy'){
   pane.innerHTML=`<section class="control-center-help-section"><h2>Activity preferences</h2><p data-usage-total>${minutes()} minutes recorded on this browser</p><label class="control-center-operation-check"><input type="checkbox" data-usage-enabled${readUsage(user.id).enabled?' checked':''}><span>Track my active time on this browser</span></label><p>Off by default. Stored only in this browser for up to 30 days. Counting pauses after five minutes of inactivity.</p><button type="button" data-usage-refresh>Refresh estimate</button><p role="status" data-usage-status></p></section>`;
   pane.querySelector('[data-usage-enabled]').onchange=event=>{const value=readUsage(user.id);value.enabled=event.target.checked;if(!writeUsage(user.id,value))pane.querySelector('[data-usage-status]').textContent='Browser storage is unavailable. This preference could not be saved.';};
   pane.querySelector('[data-usage-refresh]').onclick=()=>{pane.querySelector('[data-usage-total]').textContent=`${minutes()} minutes recorded on this browser`;};
  }else{
   const about=help.about,build=typeof __CONTROL_BUILD_REVISION__==='undefined'?'local':__CONTROL_BUILD_REVISION__,local=['127.0.0.1','localhost','[::1]'].includes(location.hostname);
   pane.innerHTML=`<section class="control-center-help-section"><h2>${e(about.title)}</h2><p>${e(about.description)}</p><dl class="control-center-help-about"><div><dt>${e(about.versionLabel)}</dt><dd>${e(packageInfo.version)}</dd></div><div><dt>${e(about.buildLabel)}</dt><dd>${e(build)}</dd></div><div><dt>${e(about.environmentLabel)}</dt><dd>${e(local?about.local:about.deployed)}</dd></div></dl><p>${e(about.access)}</p></section>`;
  }
 }
 mountWorkspaceTabs({host:content.firstElementChild,id:'help',label:settings.helpLabel,items:settings.help,selected:readView('help','guide'),e,icon,onSelect:render});
}
