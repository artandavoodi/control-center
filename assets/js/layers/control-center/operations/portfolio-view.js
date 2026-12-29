import config from '../../../../data/control-center/portfolio.json' with {type:'json'};
import {normalizePortfolio,portfolioUrl} from './portfolio-model.js';
import {showLoading,observeVisibleLoad} from './shared/loading-state.js';
import {profileLinkAttributes,profileLinkTooltipClass} from './cv-presentation-layout.js';
import {bindProfilePhotoView} from './cv-photo-view.js';
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const text=(document,tag,value,className)=>{const node=document.createElement(tag);node.textContent=value;if(className)node.className=className;return node;};
function link(document,url,label,icon,presentation={}){
 const href=portfolioUrl(url);if(!href)return null;const template=document.createElement('template');template.innerHTML=`<a class="control-center-inline-action ${profileLinkTooltipClass(presentation)}" href="${escape(href)}" target="_blank" rel="noopener noreferrer" ${profileLinkAttributes(presentation,href,escape,label)}>${icon(config.icons.open)}<span>${escape(label)}</span></a>`;return template.content.firstElementChild;
}
function image(target,id,label,fileUrl,{expand=false,readMotion}={}){
 const loading=showLoading(target,config.loading);let cancelled=false,photo,unbind;
 observeVisibleLoad(target,{load:async()=>{try{const source=await fileUrl(id);if(cancelled||!target.isConnected)return;if(!source)throw Error();photo=target.ownerDocument.createElement('img');photo.alt=label;photo.decoding='async';photo.src=source;await photo.decode();if(!cancelled&&target.isConnected){loading.finish(photo);if(expand)unbind=bindProfilePhotoView({root:target,image:photo,readMotion,readSource:()=>fileUrl(id),labels:config.imageViewer,triggerClass:'control-center-portfolio-image-action'});}}catch{if(!cancelled&&target.isConnected){loading.finish();target.textContent=config.loadError;}}},dispose:()=>{cancelled=true;unbind?.();photo?.removeAttribute('src');}});
}
export function mountPortfolioProject(host,project,{fileUrl,icon,presentation={},readMotion}){
 const document=host.ownerDocument,value=normalizePortfolio(project.content||project),article=document.createElement('article');article.className='control-center-portfolio-project';
 const header=document.createElement('header');header.append(text(document,'h1',value.title||config.untitled));const meta=[value.client,value.role,value.category].filter(Boolean);if(meta.length)header.append(text(document,'p',meta.join(' · '),'control-center-portfolio-meta'));article.append(header);host.replaceChildren(article);
 const pending=[];if(value.cover_file){const cover=document.createElement('div');cover.className='control-center-portfolio-cover';article.append(cover);pending.push(image(cover,value.cover_file,value.title,fileUrl,{expand:true,readMotion}));}
 if(value.summary)article.append(text(document,'p',value.summary,'control-center-portfolio-copy'));
 for(const block of value.blocks){const section=document.createElement('section');section.dataset.portfolioBlock=block.id;section.className='control-center-portfolio-content-block';
  if(block.type==='text')section.append(text(document,'p',block.text,'control-center-portfolio-copy'));
  else if(block.type==='image'&&block.file_id){const media=document.createElement('div');media.className='control-center-portfolio-media';section.append(media);image(media,block.file_id,block.caption||value.title,fileUrl,{expand:true,readMotion});}
  else if(block.type==='file'&&block.file_id){const anchor=document.createElement('a');anchor.className='control-center-inline-action';anchor.target='_blank';anchor.rel='noopener noreferrer';anchor.innerHTML=icon(config.icons.file);anchor.append(text(document,'span',block.caption||config.blockTypes.find(type=>type.id==='file').label));section.append(anchor);pending.push(Promise.resolve(fileUrl(block.file_id)).then(url=>{if(url)anchor.href=url;else anchor.remove();}).catch(()=>anchor.remove()));}
  else if(block.type==='link'){const anchor=link(document,block.url,block.caption||config.external,icon,presentation);if(anchor)section.append(anchor);}
  if(block.caption&&['image','text'].includes(block.type))section.append(text(document,'p',block.caption,'control-center-portfolio-meta'));article.append(section);
 }
 if(value.tags.length){const tags=document.createElement('ul');tags.className='control-center-portfolio-tags';for(const tag of value.tags)tags.append(text(document,'li',tag));article.append(tags);}
 if(value.url){const anchor=link(document,value.url,config.external,icon,presentation);if(anchor)article.append(anchor);}
 return Promise.all(pending);
}
export function openPortfolioProject({host,project,fileUrl,icon,presentation,readMotion}){
 const document=host.ownerDocument,dialog=document.createElement('dialog'),header=document.createElement('header'),title=text(document,'h2',config.preview),close=document.createElement('button'),body=document.createElement('div');dialog.className='agreement-focus control-center-portfolio-view';dialog.setAttribute('aria-label',config.preview);header.className='control-center-dialog-header';close.type='button';close.className='global-close-button';close.setAttribute('aria-label',config.close);close.onclick=()=>dialog.close();header.append(title,close);body.className='control-center-portfolio-view-body';dialog.append(header,body);host.append(dialog);window.NeuroartanCloseButtons?.initCloseButtonPrimitive(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();mountPortfolioProject(body,project,{fileUrl,icon,presentation,readMotion});return dialog;
}
export function mountPortfolioCards(host,projects,{fileUrl,icon,onOpen,presentation={},readMotion}){
 host.replaceChildren();host.classList.add('control-center-portfolio-grid');const document=host.ownerDocument;
 for(const project of [...projects].sort((a,b)=>(a.content?.position||0)-(b.content?.position||0)||String(a.id).localeCompare(String(b.id)))){const value=normalizePortfolio(project.content),card=document.createElement('article'),button=document.createElement('button'),cover=document.createElement('span'),copy=document.createElement('span');card.className='control-center-portfolio-card';card.dataset.portfolioId=project.id;button.type='button';button.className='control-center-portfolio-card-action';button.setAttribute('aria-label',config.open+' '+value.title);cover.className='control-center-portfolio-card-cover';copy.className='control-center-portfolio-card-copy';copy.append(text(document,'strong',value.title||config.untitled));if(value.client||value.category)copy.append(text(document,'span',[value.client,value.category].filter(Boolean).join(' · '),'control-center-portfolio-meta'));button.append(cover,copy);card.append(button);host.append(card);if(value.cover_file)image(cover,value.cover_file,value.title,fileUrl);else cover.innerHTML=icon(config.icon);button.onclick=()=>onOpen?onOpen(project):openPortfolioProject({host,project,fileUrl,icon,presentation,readMotion});}
 if(!projects.length)host.append(text(document,'p',config.empty));
}
