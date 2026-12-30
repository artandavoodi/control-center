import config from '../../../../data/control-center/cv.json';
import {cvBlocks,visibleCv} from './cv-model.js';
import {cvBlockMarkup,cvSkillsMarkup} from './cv-document.js';
import {mountWorkspaceTabs} from './shared/workspace-tabs.js';
import {bindRecordOptions} from './shared/record-options.js';
import {normalizeProfileUrl} from './shared/url-field.js';
import {mountCvThemeControls} from './cv-theme.js';
import {cvLinks} from './cv-links.js';
import {documentLinksMarkup} from './cv-document-links.js';
import {personalDetailsMarkup} from './profile-personal.js';
import {selectedLogo,selectedLogoRole,profileNameLogo,entryNameLogo,entryLogoRole} from './cv-logo.js';
import {initHoverTooltips} from './shared/tooltip.js';
import {profileSectionOrder} from './cv-section-order.js';
import {profileDateMarkup} from './cv-presentation-dates.js';
import {displayedEntry} from './cv-entry-display.js';
import {applyProfileLayoutVariables,profileLinkAttributes,profileLinkTooltipClass,profileEntryLogoAnchor} from './cv-presentation-layout.js';
import {bindCvMotion} from './cv-motion-runtime.js';
import {bindProfilePhotoView} from './cv-photo-view.js';
import {mountPortfolioCards} from './portfolio-view.js';
import {appliedSkillNames,appliedSkillsMarkup} from './cv-experience-skills.js';
const mountedChrome=new WeakMap();
const mountedMotion=new WeakMap();
const mountedPortrait=new WeakMap();

function entryMarkup(row,e,{logoColumn=false,documents='',icon,certification=false,presentation={},appliedSkills=[]}={}){
 row=displayedEntry(row);
 const dateMarkup=(value,escape)=>profileDateMarkup(value,row.date_precision,escape);
 const nameLogo=entryNameLogo(row);logoColumn=Boolean(row.logo&&row.logo!==nameLogo);
 const employer=Boolean(row.organization&&row.title),titleIcon=profileEntryLogoAnchor(row,nameLogo)==='title',logo=`<span class="control-center-cv-public-entry-logo${row.logo?' ui-hover-tooltip':''}"${row.logo?` tabindex="0" data-label="${e(titleIcon?row.title:row.organization)}" data-tooltip-position="top" data-tooltip-align="start"`:''}>${row.logo?`<img data-logo-role="${e(row.publicLogoRole)}" src="${e(row.logo)}" alt="">`:''}</span>`;
 const inline=employer&&row.identity_inline,title=`<h2 class="control-center-profile-employer"><span data-entry-title>${nameLogo&&(!employer||row.name_logo_target==='title')?`<img class="control-center-profile-name-logo" data-logo-role="${e(row.name_logo_role||'wordmark')}" src="${e(nameLogo)}" alt="${e(row.title||row.organization)}">`:e(row.title||row.organization)}</span></h2>`;
 const issuer=nameLogo&&row.name_logo_target!=='title'?`<img class="control-center-profile-name-logo" data-entry-organization data-logo-role="${e(row.name_logo_role||'wordmark')}" src="${e(nameLogo)}" alt="${e(row.organization)}">`:`<span class="control-center-cv-public-organization" data-entry-organization>${e(row.organization)}</span>`,identity=inline?`<div class="control-center-profile-inline-identity">${logoColumn?logo:''}${title}${issuer}</div>`:title;
 let link='';if(row.url)try{const url=normalizeProfileUrl(row.url),label='Open '+new URL(url).hostname.replace(/^www\./,'');link=`<a class="control-center-profile-website ui-icon-button ${profileLinkTooltipClass(presentation)}" href="${e(url)}" target="_blank" rel="noopener noreferrer" aria-label="${e(label)}"${profileLinkAttributes(presentation,url,e,row.title||row.organization||label)} data-tooltip-align="end">${icon(config.icons.external)}</a>`;}catch{}
 return `<article class="control-center-cv-public-entry" data-logo-role="${e(row.publicLogoRole)}" data-has-logo-column="${Boolean(logoColumn&&!inline)}" data-entry-logo-anchor="${titleIcon?'title':'organization'}" data-has-employer="${Boolean(employer&&!inline)}"><div>${logoColumn&&!inline?logo:''}${employer&&!inline?`<div class="control-center-profile-employer" data-entry-organization-row>${nameLogo&&row.name_logo_target!=='title'?`<img class="control-center-profile-name-logo" data-entry-organization data-logo-role="${e(row.name_logo_role||'wordmark')}" src="${e(nameLogo)}" alt="${e(row.organization)}">`:`<p class="control-center-cv-public-organization" data-entry-organization>${e(row.organization)}</p>`}</div>`:''}<header>${identity}${row.start||row.end?`<div class="control-center-cv-public-dates">${[row.start,row.end].map((value,index)=>value?(certification?(index?'Expires ':'Issued '):'')+dateMarkup(value,e):'').filter(Boolean).join('<span aria-hidden="true">&middot;</span>')}</div>`:''}</header>${row.location?`<p class="control-center-cv-public-location">${e(row.location)}</p>`:''}${row.description?`<p data-entry-description>${e(row.description)}</p>`:''}${appliedSkillsMarkup(appliedSkills,e)}${link||documents?`<div class="control-center-profile-entry-actions">${link}${documents}</div>`:''}</div></article>`;
}

function profileLinksMarkup(cv,p,e,icon){
 return cvLinks(cv).map(link=>{const field=config.socialLinks.find(field=>field.id===link.platform)||config.socialLinks[0],label=['icon-label','label','external-label'].includes(p.linksStyle),external=['external','external-label'].includes(p.linksStyle),logo=selectedLogo(link,p.entryLogoRole),art=p.linksStyle==='label'?'':!external&&logo?`<img class="control-center-cv-entry-logo" data-logo-role="${e(selectedLogoRole(link,p.entryLogoRole))}" src="${e(logo)}" alt="">`:icon(external?config.icons.external:field.icon);return `<a class="${label?'control-center-inline-action':'ui-icon-button'} ${profileLinkTooltipClass(p)}" href="${e(link.url)}" target="_blank" rel="noopener noreferrer" aria-label="${e(link.label)}"${profileLinkAttributes(p,link.url,e,link.label)} data-tooltip-align="${p.linksDirection==='horizontal'?'end':p.linksPosition==='left'?'start':'end'}">${art}${label?`<span>${e(link.label)}</span>`:''}</a>`;}).join('');
}

export function mountCvPublicProfile({host,cv,e,icon,toolbar,documents=true,previewActions=[],chrome=true,themeControls=true,documentUrl,portfolio=[],portfolioFileUrl}){
 mountedPortrait.get(host)?.();mountedPortrait.delete(host);
 mountedMotion.get(host)?.destroy();
 cv=visibleCv(cv);
 initHoverTooltips(host.ownerDocument);
 const p=cv.publicPresentation||cv.presentation||{},nameLogo=profileNameLogo(p);
 cv={...cv,...Object.fromEntries(config.sections.map(section=>[section.id,(cv[section.id]||[]).map(row=>({...row,publicLogoRole:selectedLogoRole(row,entryLogoRole(row,p.entryLogoRole)),logo:selectedLogo(row,entryLogoRole(row,p.entryLogoRole))}))]))};
 const selected=host.querySelector('[data-workspace-tab][aria-selected=true]')?.dataset.workspaceTab||'personal';
 const markup=`<article class="control-center-cv-document control-center-cv-public-profile" data-public-photo="${Boolean(p.photo!==false&&p.photoData)}"><header class="control-center-cv-public-masthead"><span data-public-theme></span>${p.logoData&&p.logoData!==nameLogo?(p.logoColor?`<span class="control-center-cv-public-logo" role="img" aria-label="Profile logo" data-logo-tint style="--cv-logo-source:url(\'${e(p.logoData)}\')"></span>`:`<img class="control-center-cv-public-logo" alt="Profile logo" src="${e(p.logoData)}">`):''}<div class="control-center-contract-actions" data-public-actions><span data-public-more-anchor></span></div></header>${p.headerData||p.headerColor?`<div class="control-center-cv-public-cover">${p.headerData?`<img class="control-center-cv-public-cover-image" alt="Profile header" src="${e(p.headerData)}">`:''}</div>`:''}<section class="control-center-cv-public-header" data-public-hero>${p.photo!==false&&p.photoData?`<img class="control-center-cv-public-portrait" src="${e(p.photoData)}" alt="Profile photo">`:''}<div class="control-center-cv-public-name"><h1>${nameLogo?`<img src="${e(nameLogo)}" alt="${e(cv.display_name)}">`:e(cv.display_name)}</h1>${cv.headline?`<p>${e(cv.headline)}</p>`:''}</div></section><div data-public-sections data-cv-content></div></article>`;
 const template=host.ownerDocument.createElement('template');template.innerHTML=markup;let root=template.content.firstElementChild;const previous=host.querySelector(':scope > .control-center-cv-public-profile'),masthead=previous?.querySelector(':scope > .control-center-cv-public-masthead');
 if(previous&&masthead){const replacement=root.querySelector('.control-center-cv-public-masthead'),logo=replacement.querySelector('.control-center-cv-public-logo');masthead.querySelector('.control-center-cv-public-logo')?.remove();if(logo)masthead.append(logo);for(const child of [...previous.children])if(child!==masthead)child.remove();for(const child of [...root.children])if(child!==replacement)previous.append(child);previous.dataset.publicPhoto=root.dataset.publicPhoto;root=previous;}else{host.replaceChildren(root);mountedChrome.delete(host);}
 applyProfileLayoutVariables(root,p);
 mountedPortrait.set(host,bindProfilePhotoView({root,readMotion:()=>mountedMotion.get(host),labels:config.photoViewer}));
 let linksFooter;
 if(p.publicLinksPlacement==='footer'&&!p.hiddenSections?.includes('links')&&cvLinks(cv).length){linksFooter=host.ownerDocument.createElement('footer');linksFooter.dataset.publicLinksFooter='';linksFooter.hidden=true;linksFooter.setAttribute('aria-label',config.linksLabel);linksFooter.innerHTML=profileLinksMarkup(cv,p,e,icon);root.append(linksFooter);}
 const brand=root.querySelector('.control-center-cv-public-logo'),name=root.querySelector('.control-center-cv-public-name h1 > img');if(brand)brand.dataset.logoRole=p.brandLogoRole||'wordmark';if(name)name.dataset.logoRole=p.nameLogoRole||'wordmark';
 const items=[{id:'personal',label:'Profile',icon:config.sectionIcons.personal},...config.sections.filter(section=>!p.hiddenSections?.includes(section.id)&&(cv[section.id]?.some(row=>row.title||row.organization)||section.id==='projects'&&portfolio.length)).map(({id,label})=>({id,label,icon:config.sectionIcons[id]}))];
 if(cvLinks(cv).length&&!p.hiddenSections?.includes('links')&&p.publicLinksPlacement!=='footer')items.push({id:'links',label:config.linksLabel,icon:config.sectionIcons.links});
 const order=['personal',...profileSectionOrder(p.sectionOrder)];items.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
 if(p.logoPosition?.startsWith('header')){const cover=root.querySelector('.control-center-cv-public-cover'),logo=root.querySelector('.control-center-cv-public-logo');if(cover&&logo)cover.append(logo);}
 mountWorkspaceTabs({host:root.querySelector('[data-public-sections]'),id:'public-cv',contentClass:'control-center-cv-public-content',label:'Public profile sections',items,selected,e,icon,onSelect:(id,panel)=>{
  if(linksFooter)linksFooter.hidden=!p.publicLinksSections?.includes(id);
  if(panel.childElementCount)return;
  if(id==='personal'){panel.innerHTML=`${cv.summary?`<p data-public-bio>${e(cv.summary)}</p>`:''}<div class="control-center-cv-public-contacts">${config.fields.filter(field=>config.contactIcons[field.id]&&cv[field.id]).map(field=>{const href=field.id==='email'?'mailto:'+encodeURIComponent(cv[field.id]):field.id==='phone'&&/^\+[1-9][0-9\s()-]{6,20}$/.test(cv[field.id])?'tel:'+cv[field.id].replace(/[\s()-]/g,''):'';return `<${href?'a':'div'} class="control-center-inline-action" aria-label="${e(field.label)}"${href?` href="${e(href)}"`:''}>${icon(config.contactIcons[field.id])}<span>${e(cv[field.id])}</span></${href?'a':'div'}>`;}).join('')}${personalDetailsMarkup(cv.personal_details,e,icon,p)}</div>${documentLinksMarkup(cv.documents,e,icon,documentUrl,p)}`;return;}
  if(id==='links'){panel.innerHTML=profileLinksMarkup(cv,p,e,icon);return;}
  if(id==='projects'&&portfolio.length){const cards=host.ownerDocument.createElement('div');panel.append(cards);mountPortfolioCards(cards,portfolio,{fileUrl:portfolioFileUrl||(id=>documentUrl?.({id})),icon,presentation:p,readMotion:()=>mountedMotion.get(host)});if(!cv.projects.length)return;}
  if(['skills','languages'].includes(id)){
   const rows=cv[id].filter(row=>row.title||row.organization),blocks=cvBlocks(cv,config.sections.filter(section=>section.id===id)).slice(1+(cv.summary?1:0)),after=index=>documentLinksMarkup(rows[index]?.documents,e,icon,documentUrl,p);
   if(id==='skills'&&blocks[0]?.skillsLayout.display!=='indicator'){panel.innerHTML=cvSkillsMarkup(blocks,e,{after});return;}
   panel.dataset.meterList='';
   panel.innerHTML=blocks.map((block,index)=>cvBlockMarkup(block,e,{heading:false,hover:true,after:after(index)})).join('');
   for(const [index,entry]of [...panel.children].entries()){const logo=entry.querySelector('.control-center-cv-entry-logo'),name=entry.querySelector('.control-center-profile-name-logo');if(logo)logo.dataset.logoRole=rows[index].publicLogoRole;if(name)name.dataset.logoRole=rows[index].name_logo_role||'wordmark';}
  }else {const rows=cv[id].filter(row=>row.title||row.organization),logoColumn=rows.some(row=>row.logo);panel.insertAdjacentHTML('beforeend',rows.map(row=>entryMarkup(row,e,{logoColumn,icon,presentation:p,certification:id==='certifications',appliedSkills:id==='experience'?appliedSkillNames(cv,row):[],documents:documentLinksMarkup(row.documents,e,icon,documentUrl,p)})).join(''));}
 }});
 const bindMotion=options=>{const motion=bindCvMotion({root,value:p.motion,morePanel:options?.panel});mountedMotion.set(host,motion);return motion;};
 const cached=mountedChrome.get(host);if(cached?.root===root){cached.motion=bindMotion(cached.options);return cached;}
 if(!chrome){root.querySelector('[data-public-theme]').remove();root.querySelector('[data-public-actions]').remove();if(!root.querySelector('.control-center-cv-public-masthead > .control-center-cv-public-logo'))root.querySelector('.control-center-cv-public-masthead').remove();return {root,motion:bindMotion()};}
 const beforeClose=close=>mountedMotion.get(host)?.closeMore(close)??close();
 if(documents&&toolbar){const anchor=root.querySelector('[data-public-more-anchor]'),options=bindRecordOptions({host,before:anchor,icon,title:'Profile',triggerLabel:'More',beforeClose,renderContent:menu=>{toolbar.className='control-center-document-menu';for(const button of toolbar.querySelectorAll('button')){button.className='control-center-inline-action';button.removeAttribute('data-label');if(!button.querySelector('[data-action-label]')){const label=document.createElement('span');label.dataset.actionLabel='';label.textContent=button.getAttribute('aria-label');button.append(label);}}menu.append(toolbar);}});anchor.remove();if(themeControls)mountCvThemeControls(root.querySelector('[data-public-theme]'));else root.querySelector('[data-public-theme]').remove();const mounted={root,options,motion:bindMotion(options)};mountedChrome.set(host,mounted);return mounted;}
 const anchor=root.querySelector('[data-public-more-anchor]');const options=bindRecordOptions({host,before:anchor,icon,title:'Profile',triggerLabel:'More',actions:previewActions,beforeClose});anchor.remove();mountCvThemeControls(root.querySelector('[data-public-theme]'),{preview:true});const mounted={root,options,motion:bindMotion(options)};mountedChrome.set(host,mounted);return mounted;
}
