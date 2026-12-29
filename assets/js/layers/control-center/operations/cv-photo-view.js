import {showLoading} from './shared/loading-state.js';

export function bindProfilePhotoView({root,readMotion=()=>undefined,labels,image=root.querySelector('.control-center-cv-public-portrait'),triggerClass='control-center-cv-public-portrait-action',readSource=()=>image.currentSrc||image.src}){
 if(!image)return ()=>{};
 const doc=root.ownerDocument,trigger=doc.createElement('button');trigger.type='button';trigger.className=triggerClass;trigger.setAttribute('aria-label',labels.open);trigger.setAttribute('aria-haspopup','dialog');image.before(trigger);trigger.append(image);let panel;
 async function open(){
  if(panel?.open)return;
  const dialog=doc.createElement('dialog'),header=doc.createElement('header'),title=doc.createElement('h2'),close=doc.createElement('button'),body=doc.createElement('div');panel=dialog;
  dialog.className='control-center-profile-photo-view';dialog.dataset.dialogLayout='fullscreen';dialog.setAttribute('aria-label',labels.title);title.textContent=labels.title;close.type='button';close.className='global-close-button';close.setAttribute('aria-label',labels.close);body.className='control-center-profile-photo-stage';header.append(title,close);dialog.append(header,body);root.append(dialog);window.NeuroartanCloseButtons?.initCloseButtonPrimitive(dialog);
  const finish=()=>{if(dialog.open)dialog.close();},requestClose=()=>{const motion=readMotion();return motion?.closePortrait?motion.closePortrait(dialog,finish):finish();};
  close.onclick=requestClose;dialog.addEventListener('cancel',event=>{event.preventDefault();requestClose();});
  const beforePrint=()=>finish();doc.defaultView.addEventListener('beforeprint',beforePrint);
  dialog.addEventListener('close',()=>{doc.defaultView.removeEventListener('beforeprint',beforePrint);dialog.remove();if(panel===dialog)panel=null;if(trigger.isConnected)trigger.focus({preventScroll:true});},{once:true});
  const loading=showLoading(body,labels.loading);dialog.showModal();readMotion()?.enterPortrait?.(dialog);close.focus();
  try{
   // Reuse the authorized displayed source; never look up an alternate private original.
   const expanded=doc.createElement('img');expanded.src=await readSource();expanded.alt=image.alt;await expanded.decode();if(dialog.isConnected)loading.finish(expanded);
  }catch{if(dialog.isConnected){loading.finish();body.textContent=labels.error;}}
 }
 trigger.onclick=open;
 return ()=>{if(panel?.open)panel.close();panel?.remove();if(trigger.isConnected)trigger.replaceWith(image);};
}
