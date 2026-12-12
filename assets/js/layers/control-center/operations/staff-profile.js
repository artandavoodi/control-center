import {normalizeCv} from './cv-model.js';
import {mountCvPublicProfile} from './cv-public-profile.js';
import {applyCvPresentation} from './cv-layout.js';
import {profileToolbar,bindProfileExports} from './cv.js';
import config from '../../../../data/control-center/cv.json' with {type:'json'};

export async function openStaffProfile({host,client,target,workspace,e,icon,isCurrent}){
 const title=config.tabs.find(item=>item.id==='cv').label,dialog=document.createElement('dialog');dialog.className='agreement-focus';dialog.setAttribute('aria-label',title);dialog.innerHTML='<header class="control-center-dialog-header"><h2>Professional profile</h2><button type="button" class="global-close-button" aria-label="Close professional profile"></button></header><div class="control-center-artist-loading" role="status" aria-label="Loading profile"><span class="ui-loader-circle" aria-hidden="true"></span></div>';host.append(dialog);window.NeuroartanCloseButtons?.initCloseButtonPrimitive(dialog);dialog.querySelector('button').onclick=()=>dialog.close();let dispose;dialog.addEventListener('close',()=>{dispose?.();dialog.remove();});dialog.showModal();
 try{
  const result=await client.rpc('control_center_staff_profile',{target,workspace});if(!dialog.isConnected||!isCurrent())return;
  const loading=dialog.querySelector('.control-center-artist-loading');if(result.error)throw Error('This profile could not be opened. Try again.');if(!result.data?.content){loading.className='control-center-review';loading.textContent='No shared profile is available.';return;}
  const cv=normalizeCv(result.data.content),content=document.createElement('section');content.className='control-center-review';content.innerHTML=profileToolbar(icon)+'<div data-cv-content></div><p role="status" data-cv-status></p>';loading.replaceWith(content);dialog.querySelector('h2').textContent=cv.display_name||config.tabs.find(item=>item.id==='cv').label;const profile=mountCvPublicProfile({host:content.querySelector('[data-cv-content]'),cv,e,icon,chrome:false});await applyCvPresentation(profile.root,{...(cv.publicPresentation||cv.presentation),textColor:undefined,backgroundColor:undefined});dispose=bindProfileExports(content,()=>cv,async()=>({...cv.presentation,qr:false}));
 }catch(error){if(dialog.isConnected){const loading=dialog.querySelector('.control-center-artist-loading');if(loading){loading.className='control-center-review';loading.textContent=error.message;}}}
}
