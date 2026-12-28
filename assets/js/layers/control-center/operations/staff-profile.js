import {normalizeCv} from './cv-model.js';
import {mountCvPublicProfile} from './cv-public-profile.js';
import {applyCvPresentation} from './cv-layout.js';
import {profileToolbar,bindProfileExports} from './cv.js';
import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {publicDocumentUrl} from './cv-document-links.js';
import {mergePortfolioRows} from './portfolio-model.js';

export async function openStaffProfile({host,client,target,workspace,e,icon,isCurrent}){
 const title=config.tabs.find(item=>item.id==='cv').label,dialog=document.createElement('dialog');dialog.className='agreement-focus control-center-profile-viewer';dialog.setAttribute('aria-label',title);dialog.innerHTML='<header class="control-center-dialog-header"><h2>Professional profile</h2><button type="button" class="global-close-button" aria-label="Close professional profile"></button></header><div class="control-center-artist-loading" role="status" aria-label="Loading profile"><span class="ui-loader-circle" aria-hidden="true"></span></div>';host.append(dialog);window.NeuroartanCloseButtons?.initCloseButtonPrimitive(dialog);dialog.querySelector('button').onclick=()=>dialog.close();let dispose;dialog.addEventListener('close',()=>{dispose?.();dialog.remove();});dialog.showModal();
 try{
  const result=await client.rpc('control_center_staff_profile',{target,workspace});if(!dialog.isConnected||!isCurrent())return;
  const loading=dialog.querySelector('.control-center-artist-loading');if(result.error)throw Error('This profile could not be opened. Try again.');if(!result.data?.content){loading.className='control-center-review';loading.textContent='No shared profile is available.';return;}
  const cv=normalizeCv(result.data.content),portfolio=Array.isArray(result.data.portfolio)?result.data.portfolio:[],content=document.createElement('section');content.className='control-center-cv-public';content.innerHTML=profileToolbar(icon)+'<div data-cv-content></div><p role="status" data-cv-status></p>';loading.replaceWith(content);const profile=mountCvPublicProfile({host:content.querySelector('[data-cv-content]'),cv,portfolio,e,icon,toolbar:content.querySelector('.agreement-document-toolbar'),themeControls:false,documentUrl:file=>publicDocumentUrl(result.data.public_ref,file)});
  let disposeExports;dispose=()=>{disposeExports?.();profile.motion.destroy();};
  profile.root.parentElement.removeAttribute('data-cv-content');await applyCvPresentation(profile.root,{...(cv.publicPresentation||cv.presentation),textColor:undefined,backgroundColor:undefined});if(!dialog.isConnected||!isCurrent()){dispose();return;}
  const pdf=content.querySelector('[data-cv-preview]');profile.root.querySelector('[data-public-hero]').after(pdf);disposeExports=bindProfileExports(content,()=>({...cv,projects:mergePortfolioRows(cv.projects,portfolio)}),async()=>({...cv.presentation,qr:false}));const toggle=content.querySelector('[data-cv-pdf]'),change=toggle.onchange;toggle.onchange=async()=>{await profile.options.close();const surfaces=[profile.root.querySelector('[data-public-hero]'),profile.root.querySelector('.control-center-cv-public-cover')].filter(Boolean);for(const node of surfaces)node.hidden=toggle.checked;await change();for(const node of surfaces)node.hidden=toggle.checked;};for(const button of content.querySelector('.control-center-document-menu').querySelectorAll('button'))button.addEventListener('click',()=>{void profile.options.close();},{capture:true});
 }catch(error){if(dialog.isConnected){const loading=dialog.querySelector('.control-center-artist-loading');if(loading){loading.className='control-center-review';loading.textContent=error.message;}}}
}
