import packageInfo from '../../../../../package.json';
import {readUsage,writeUsage} from './usage.js';
import settings from '../../../../data/control-center/settings.json' with {type:'json'};
import {mountWorkspaceTabs} from './shared/workspace-tabs.js';
import {readView,writeView} from './view-state.js';
export function mountHelp({content,user,config,e,icon}){
 let step=0;
 const minutes=()=>Math.floor(Object.values(readUsage(user.id).days).reduce((total,value)=>total+(Number(value)||0),0)/60000);
 content.innerHTML='<section class="control-center-profile control-center-settings"></section>';
 function render(category,pane){
  writeView('help',category);
  if(category==='guide'){
   pane.innerHTML='<section class="control-center-help-section"><div data-tour-step></div><div class="control-center-tour-actions"><button type="button" data-tour-back>Previous</button><button type="button" data-tour-next>Next</button></div><a href="https://docs.artanrecords.com/" target="_blank" rel="noopener">Artanrecords documentation</a></section>';
   pane.querySelector('[data-tour-back]').onclick=()=>{step--;show();};pane.querySelector('[data-tour-next]').onclick=()=>{step++;show();};show();
  }else if(category==='privacy'){
   pane.innerHTML=`<section class="control-center-help-section"><h2>Activity preferences</h2><p data-usage-total>${minutes()} minutes recorded on this browser</p><label class="control-center-operation-check"><input type="checkbox" data-usage-enabled${readUsage(user.id).enabled?' checked':''}><span>Track my active time on this browser</span></label><p>Off by default. Stored only in this browser for up to 30 days. Counting pauses after five minutes of inactivity.</p><button type="button" data-usage-refresh>Refresh estimate</button><p role="status" data-usage-status></p></section>`;
   pane.querySelector('[data-usage-enabled]').onchange=event=>{const value=readUsage(user.id);value.enabled=event.target.checked;if(!writeUsage(user.id,value))pane.querySelector('[data-usage-status]').textContent='Browser storage is unavailable. This preference could not be saved.';};
   pane.querySelector('[data-usage-refresh]').onclick=()=>{pane.querySelector('[data-usage-total]').textContent=`${minutes()} minutes recorded on this browser`;};
  }else{
   pane.innerHTML=`<section class="control-center-help-section"><h2>About Control Center</h2><p>Version ${e(packageInfo.version)} · Development</p><p>Access follows your assigned permissions. Department and office titles do not grant permissions.</p></section>`;
  }
 }
 function show(){const current=config.tour[step];content.querySelector('[data-tour-step]').innerHTML=`<p>${step+1} / ${config.tour.length}</p><h3>${e(current.title)}</h3><p>${e(current.description)}</p>`;content.querySelector('[data-tour-back]').disabled=step===0;content.querySelector('[data-tour-next]').disabled=step===config.tour.length-1;}
 mountWorkspaceTabs({host:content.firstElementChild,id:'help',label:settings.helpLabel,items:settings.help,selected:readView('help','guide'),e,icon,onSelect:render});
}
