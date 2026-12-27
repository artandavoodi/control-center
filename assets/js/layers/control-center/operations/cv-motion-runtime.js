import config from '../../../../data/control-center/cv-motion.json' with {type:'json'};
import {normalizeCvMotion} from './cv-motion-model.js';

const mounted=new WeakMap();
export function bindCvMotion({root,value,channel='public',morePanel=null}){
 mounted.get(root)?.destroy();
 const window=root.ownerDocument.defaultView,reduced=window.matchMedia('(prefers-reduced-motion: reduce)'),print=window.matchMedia('print'),animations=new Map();let preferences=normalizeCvMotion(value,{channel}),seen=new WeakSet(),disposed=false,frame=0,closing=null,closeNow=null,closeTimer;
 const publicRoot=()=>channel==='public'&&root.matches('.control-center-cv-public-profile');
 const immediate=()=>!publicRoot()||reduced.matches||print.matches||Number(window.getComputedStyle(root).getPropertyValue('--accessibility-motion-reduced'))>0;
 const visible=node=>node.isConnected&&!node.closest('[hidden]')&&node.getClientRects().length>0&&window.getComputedStyle(node).visibility!=='hidden';
 function cancel(node){for(const [animation,element]of animations)if(!node||element===node||node.contains(element)){animation.cancel();animations.delete(animation);}}
 function timing(){
  // Keep the measuring probe outside the observed profile subtree.
  const source=window.getComputedStyle(root),probe=root.ownerDocument.createElement('span');probe.hidden=true;probe.style.animationDuration=source.getPropertyValue(config.tokens.duration);probe.style.marginLeft=source.getPropertyValue(config.tokens.distance);root.ownerDocument.body.append(probe);
  const style=window.getComputedStyle(probe),duration=style.animationDuration,distance=parseFloat(style.marginLeft)||0;probe.remove();
  return {duration:duration.endsWith('ms')?parseFloat(duration):parseFloat(duration)*1000||0,distance,easing:window.getComputedStyle(root).getPropertyValue(config.tokens.easing).trim()||'linear'};
 }
 function run(node,settings,{exit=false,meter=false}={}){
  if(disposed||immediate()||settings.effect==='none'||!visible(node)||typeof node.animate!=='function')return [];
  const shared=timing(),duration=settings.duration??shared.duration;if(!duration)return [];
  const computed=window.getComputedStyle(node),normal={},start={};
  if(settings.fade){normal.opacity=computed.opacity;start.opacity=0;}
  if(settings.direction!=='none'&&computed.translate==='none'){const offset={up:[0,shared.distance],down:[0,-shared.distance],left:[shared.distance,0],right:[-shared.distance,0]}[settings.direction];start.translate=offset.map(value=>(exit?-value:value)+'px').join(' ');normal.translate='0px 0px';}
  if(settings.scale!==100&&computed.scale==='none'){start.scale=String(settings.scale/100);normal.scale='1';}
  const results=[];
  function animate(element,keyframes){try{const animation=element.animate(keyframes,{duration,easing:shared.easing,fill:'none'});animations.set(animation,element);animation.finished.then(()=>animations.delete(animation),()=>animations.delete(animation));results.push(animation);}catch{}}
  if(Object.keys(start).length)animate(node,exit?[normal,start]:[start,normal]);
  if(meter){const path=node.querySelector('path:last-child:not(.ui-percentage-ring__track)');if(path&&typeof path.getTotalLength==='function'){const length=path.getTotalLength();if(length>0){const hidden={strokeDasharray:length+' '+length,strokeDashoffset:length},shown={strokeDasharray:length+' '+length,strokeDashoffset:0};animate(path,exit?[shown,hidden]:[hidden,shown]);}}}
  return results;
 }
 const activePanel=()=>root.querySelector('[data-workspace-panel]:not([hidden])');
 const nodes=target=>target.id==='more'?(morePanel?[morePanel]:[]):[...root.querySelectorAll(target.selector)];
 const sectionOf=node=>node.closest('[data-workspace-panel]')?.dataset.workspacePanel||(node.closest('[data-public-links-footer]')?activePanel()?.dataset.workspacePanel:undefined);
 function rule(target,node){return preferences.sections[sectionOf(node)]?.[target]||preferences.targets[target];}
 function play(target,node){
  if(!visible(node)||seen.has(node))return;
  const panel=node.closest('[data-workspace-panel]');
  // Whole-tab motion is exclusive inside its panel, but never suppresses footer links.
  if(target.id!=='panel'&&panel&&rule('panel',panel).effect!=='none')return;
  if(target.id==='entries'&&node.matches(config.targets.find(item=>item.id==='links').selector))return;
  seen.add(node);run(node,rule(target.id,node),{meter:target.id==='meters'});
 }
 function invalidate(container){
  cancel(container);
  for(const target of config.targets)for(const node of nodes(target))if(node===container||container.contains(node))seen.delete(node);
 }
 function refresh(){
  if(disposed||immediate()){cancel();return;}
  for(const [animation,node]of animations)if(!visible(node)){animation.cancel();animations.delete(animation);}
  for(const target of config.targets)for(const node of nodes(target))play(target,node);
 }
 function schedule(){if(disposed||frame)return;frame=window.requestAnimationFrame(()=>{frame=0;refresh();});}
 const observer=new window.MutationObserver(records=>{
  if(morePanel&&!morePanel.open)seen.delete(morePanel);
  let switched=false;
  for(const record of records){
   if(record.attributeName==='hidden'){invalidate(record.target);if(record.target.matches('[data-workspace-panel]'))switched=true;}
   for(const node of record.removedNodes||[])if(node.nodeType===1)cancel(node);
  }
  if(switched){const footer=root.querySelector('[data-public-links-footer]');if(footer)invalidate(footer);}
  if(records.some(record=>record.type==='attributes'||[...record.addedNodes].some(node=>node.nodeType===1)))schedule();
 });
 function observe(){observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});if(morePanel)observer.observe(morePanel,{attributes:true,attributeFilter:['open']});}
 function motionPreference(){if(immediate()){cancel();closeNow?.();}else{seen=new WeakSet();schedule();}}
 const beforePrint=()=>{cancel();closeNow?.();};reduced.addEventListener('change',motionPreference);print.addEventListener('change',motionPreference);window.addEventListener('beforeprint',beforePrint);
 function enterMore(){if(morePanel){seen.add(morePanel);cancel(morePanel);run(morePanel,preferences.targets.more);}}
 function closeMore(close=()=>morePanel?.close()){
  if(closing)return closing;
  if(!morePanel||immediate()||!preferences.targets.more.exit||preferences.targets.more.exitEffect==='none'){close();return Promise.resolve();}
  const settings=preferences.targets.more,exit=Object.fromEntries(Object.keys(config.defaults).map(field=>[field,settings['exit'+field[0].toUpperCase()+field.slice(1)]]));cancel(morePanel);const pending=run(morePanel,exit,{exit:true});
  if(!pending.length){close();return Promise.resolve();}
  // A paused or detached animation must never leave the modal trapping focus.
  closing=new Promise(resolve=>{let done=false;closeNow=()=>{if(done)return;done=true;window.clearTimeout(closeTimer);cancel(morePanel);close();resolve();};closeTimer=window.setTimeout(closeNow,(exit.duration??timing().duration)+config.limits.duration[0]);Promise.all(pending.map(animation=>animation.finished.catch(()=>{}))).then(()=>closeNow?.());}).finally(()=>{closing=null;closeNow=null;});return closing;
 }
 function moreToggle(event){if(event.newState==='open')enterMore();else if(morePanel)cancel(morePanel);}
 morePanel?.addEventListener('toggle',moreToggle);
 const api={
  refresh,
  replay(section=null){
   if(disposed)return;
   if(!section){cancel();seen=new WeakSet();refresh();return;}
   for(const id of config.sectionTargets){const target=config.targets.find(target=>target.id===id);for(const node of nodes(target))if(sectionOf(node)===section){cancel(node);seen.delete(node);play(target,node);}}
  },
  update(value){preferences=normalizeCvMotion(value,{channel});api.replay();},
  enterMore,closeMore,
  destroy(){if(disposed)return;disposed=true;observer.disconnect();window.cancelAnimationFrame(frame);cancel();closeNow?.();reduced.removeEventListener('change',motionPreference);print.removeEventListener('change',motionPreference);window.removeEventListener('beforeprint',beforePrint);morePanel?.removeEventListener('toggle',moreToggle);if(mounted.get(root)===api)mounted.delete(root);}
 };
 observe();mounted.set(root,api);refresh();return api;
}
