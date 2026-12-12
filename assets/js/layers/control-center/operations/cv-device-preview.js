import {measurePreviewViewport} from './shared/preview-viewport.js';
import config from '../../../../data/control-center/cv-preview.json' with {type:'json'};

export function bindCvDevicePreview({controls,host,icon,e}){
 controls.innerHTML=config.views.map(view=>`<button type="button" class="ui-icon-button ui-hover-tooltip" aria-label="${e(view.label)}" data-label="${e(view.label)}" data-tooltip-position="top" aria-pressed="false" data-preview-device="${view.id}">${icon(view.icon)}</button>`).join('');
 let frame,viewport,ready,selected='desktop';host.classList.add('studio-editor-canvas');const measure=()=>{if(viewport)measurePreviewViewport(host,viewport,config.views.find(view=>view.id===selected).width);};const observer=new ResizeObserver(measure);observer.observe(host);
 const select=id=>{selected=id;for(const button of controls.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.previewDevice===id));measure();};
 for(const button of controls.querySelectorAll('button'))button.onclick=()=>select(button.dataset.previewDevice);
 select(selected);
 return async()=>{
  if(!frame?.isConnected){frame=document.createElement('iframe');frame.title='Public profile preview';frame.setAttribute('sandbox','allow-same-origin');frame.className='control-center-cv-device-frame';viewport=document.createElement('div');viewport.className='studio-editor-viewport';host.replaceChildren(viewport);viewport.append(frame);ready=new Promise(resolve=>frame.onload=()=>resolve(frame.contentDocument));const styles=[...document.querySelectorAll('link[rel=stylesheet]')].map(link=>`<link rel="stylesheet" href="${e(link.href)}">`).join('');frame.srcdoc=`<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1">${styles}</head><body data-cv-public="true"><div class="control-center-app"><main class="control-center-cv-public"><div data-device-profile></div></main></div></body></html>`;select(selected);}
  const doc=await ready;for(const [key,value]of Object.entries(document.documentElement.dataset))if(key.startsWith('theme'))doc.documentElement.dataset[key]=value;doc.documentElement.style.cssText=document.documentElement.style.cssText;
  return doc.querySelector('[data-device-profile]');
 };
}
