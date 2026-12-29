import config from '../../../../data/control-center/portfolio.json' with {type:'json'};
import {normalizePortfolio,portfolioUrl,portfolioVideoSource,sortPortfolioProjects} from './portfolio-model.js';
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
function figure(document,item,title,fileUrl,readMotion){
 const node=document.createElement('figure'),media=document.createElement('div');node.className='control-center-portfolio-figure';media.className='control-center-portfolio-media';node.append(media);
 image(media,item.file_id,item.alt||item.caption||title,fileUrl,{expand:true,readMotion});
 if(item.caption)node.append(text(document,'figcaption',item.caption,'control-center-portfolio-meta'));return node;
}
function video(target,block,{fileUrl,icon,presentation}){
 const document=target.ownerDocument,labels=config.showcase,stage=document.createElement('div'),actions=document.createElement('div'),feedback=document.createElement('div'),play=document.createElement('button');
 stage.className='control-center-portfolio-video-stage';actions.className='control-center-action-row';feedback.setAttribute('role','status');target.dataset.videoState='idle';
 if(block.file_id){const poster=document.createElement('div');poster.className='control-center-portfolio-video-poster';stage.append(poster);image(poster,block.file_id,block.title||block.caption||'',fileUrl);}
 const source=portfolioVideoSource(block.url),fallback=link(document,block.url,labels.videoOpen,icon,presentation);
 play.type='button';play.className='control-center-inline-action';play.innerHTML=icon(config.icons.play)+'<span>'+escape(labels.videoPlay)+'</span>';if(source)actions.append(play);if(fallback)actions.append(fallback);target.append(stage,actions,feedback);
 let player=null,disposed=false;
 function clear(){
  if(!player)return;const node=player;player=null;node.onload=node.onerror=node.onwaiting=node.onplaying=node.onloadeddata=null;
  if(node.tagName==='VIDEO'){node.pause();node.removeAttribute('src');node.load();}else node.removeAttribute('src');node.remove();
 }
 function fail(){if(disposed)return;clear();feedback.removeAttribute('aria-busy');feedback.textContent=labels.videoError;target.dataset.videoState='error';play.hidden=false;play.disabled=false;}
 feedback.textContent=source?labels.videoConsent:labels.videoError;if(!source)target.dataset.videoState='error';
 play.onclick=()=>{
  if(disposed||player||!source)return;
  play.disabled=true;const loading=showLoading(feedback,labels.videoLoading);target.dataset.videoState='loading';
  const node=document.createElement(source.kind==='file'?'video':'iframe');player=node;
  const ready=()=>{if(disposed||player!==node)return;loading.finish(document.createTextNode(''));feedback.removeAttribute('aria-busy');feedback.replaceChildren();target.dataset.videoState='ready';play.hidden=true;};
  node.onerror=fail;
  if(source.kind==='file'){
   node.setAttribute('aria-label',block.title||labels.videoPlay);node.controls=true;node.preload='none';node.playsInline=true;node.autoplay=false;node.onloadeddata=node.onplaying=ready;node.onwaiting=()=>{if(!disposed&&player===node){feedback.textContent=labels.videoLoading;target.dataset.videoState='loading';}};
  }else{
   node.title=block.title||labels.videoPlay;node.allow='fullscreen; picture-in-picture; encrypted-media';node.allowFullscreen=true;node.referrerPolicy='strict-origin-when-cross-origin';node.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');node.onload=ready;
  }
  node.src=source.src;stage.replaceChildren(node);
  // Native controls must be usable without waiting for metadata: preload is deliberately none.
  if(source.kind==='file')ready();
 };
 const modal=target.closest('dialog');
 const stop=observeVisibleLoad(target,{load:()=>{},dispose:()=>{disposed=true;clear();play.onclick=null;modal?.removeEventListener('close',stop);}});
 modal?.addEventListener('close',stop,{once:true});
}
export function mountPortfolioProject(host,project,{fileUrl,icon,presentation={},readMotion}){
 const document=host.ownerDocument,value=normalizePortfolio(project.content||project),article=document.createElement('article');article.className='control-center-portfolio-project';
 article.dataset.portfolioLayout=value.layout||'editorial';article.dataset.featured=String(Boolean(value.featured));article.style.setProperty('--portfolio-cover-position',(value.cover_position??50)+'%');
 const header=document.createElement('header');header.append(text(document,'h1',value.title||config.untitled));const meta=[value.client,value.role,value.category,value.year].filter(Boolean);if(meta.length)header.append(text(document,'p',meta.join(' · '),'control-center-portfolio-meta'));article.append(header);host.replaceChildren(article);
 const pending=[];if(value.cover_file){const cover=document.createElement('div');cover.className='control-center-portfolio-cover';article.append(cover);pending.push(image(cover,value.cover_file,value.title,fileUrl,{expand:true,readMotion}));}
 if(value.summary)article.append(text(document,'p',value.summary,'control-center-portfolio-copy'));
 for(const block of value.blocks){const section=document.createElement('section');section.dataset.portfolioBlock=block.id;section.dataset.blockType=block.type;section.className='control-center-portfolio-content-block';article.append(section);
  if(block.type==='text')section.append(text(document,'p',block.text,'control-center-portfolio-copy'));
  else if(block.type==='heading')section.append(text(document,'h2',block.text));
  else if(block.type==='image'&&block.file_id)section.append(figure(document,block,value.title,fileUrl,readMotion));
  else if(block.type==='gallery'){
   const gallery=document.createElement('div');gallery.className='control-center-portfolio-gallery';gallery.dataset.galleryLayout=block.layout;
   section.append(gallery);for(const item of block.items)if(item.file_id)gallery.append(figure(document,item,value.title,fileUrl,readMotion));
  }
  else if(['video','website','application'].includes(block.type)){
   if(block.title)section.append(text(document,'h2',block.title));if(block.description)section.append(text(document,'p',block.description,'control-center-portfolio-copy'));
   if(block.type==='video')video(section,block,{fileUrl,icon,presentation});
   else{
    if(block.file_id)section.append(figure(document,{file_id:block.file_id,alt:block.title||block.caption||value.title},block.title||value.title,fileUrl,readMotion));
    const anchor=link(document,block.url,config.showcase[block.type==='website'?'websiteOpen':'applicationOpen'],icon,presentation);if(anchor)section.append(anchor);
   }
  }
  else if(block.type==='file'&&block.file_id){const anchor=document.createElement('a');anchor.className='control-center-inline-action';anchor.target='_blank';anchor.rel='noopener noreferrer';anchor.innerHTML=icon(config.icons.file);anchor.append(text(document,'span',block.caption||config.blockTypes.find(type=>type.id==='file').label));section.append(anchor);pending.push(Promise.resolve(fileUrl(block.file_id)).then(url=>{if(url)anchor.href=url;else anchor.remove();}).catch(()=>anchor.remove()));}
  else if(block.type==='link'){const anchor=link(document,block.url,block.caption||config.external,icon,presentation);if(anchor)section.append(anchor);}
  if(block.caption&&['text','heading','gallery','video','website','application'].includes(block.type))section.append(text(document,'p',block.caption,'control-center-portfolio-meta'));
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
 const entries=[],empty=text(document,'p',config.searchEmpty,'control-center-field-note control-center-portfolio-search-empty');empty.hidden=true;empty.setAttribute('role','status');
 if(projects.length>=config.filterThreshold){
  const toolbar=document.createElement('div'),input=document.createElement('input');toolbar.className='control-center-portfolio-filter';input.type='search';input.className='ui-field';input.setAttribute('aria-label',config.filterLabel);input.placeholder=config.filterLabel;toolbar.append(input);host.append(toolbar);
  input.oninput=()=>{const query=input.value.trim().toLowerCase();for(const {card,search}of entries)card.hidden=!search.includes(query);empty.hidden=entries.some(({card})=>!card.hidden);};
 }
 const ordered=sortPortfolioProjects(projects).map(project=>({project,value:normalizePortfolio(project.content)}));
 for(const {project,value}of ordered){const card=document.createElement('article'),button=document.createElement('button'),cover=document.createElement('span'),copy=document.createElement('span');card.className='control-center-portfolio-card';card.dataset.portfolioId=project.id;card.dataset.featured=String(Boolean(value.featured));card.dataset.portfolioLayout=value.layout||'editorial';card.style.setProperty('--portfolio-cover-position',(value.cover_position??50)+'%');button.type='button';button.className='control-center-portfolio-card-action';button.setAttribute('aria-label',config.open+' '+value.title);cover.className='control-center-portfolio-card-cover';copy.className='control-center-portfolio-card-copy';copy.append(text(document,'strong',value.title||config.untitled));const meta=[value.client,value.category,value.year].filter(Boolean);if(meta.length)copy.append(text(document,'span',meta.join(' · '),'control-center-portfolio-meta'));button.append(cover,copy);card.append(button);host.append(card);entries.push({card,search:[value.title,value.client,value.category,...value.tags].join(' ').toLowerCase()});if(value.cover_file)image(cover,value.cover_file,value.title,fileUrl);else cover.innerHTML=icon(config.icon);button.onclick=()=>onOpen?onOpen(project):openPortfolioProject({host,project,fileUrl,icon,presentation,readMotion});}
 if(projects.length>=config.filterThreshold)host.append(empty);
 if(!projects.length)host.append(text(document,'p',config.empty));
}
