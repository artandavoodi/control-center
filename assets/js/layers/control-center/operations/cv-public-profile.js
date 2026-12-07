import config from '../../../../data/control-center/cv.json';
import {cvBlocks} from './cv-model.js';
import {cvBlockMarkup} from './cv-document.js';
import {mountWorkspaceTabs} from './shared/workspace-tabs.js';
import {bindRecordOptions} from './shared/record-options.js';
import {normalizeProfileUrl} from './shared/url-field.js';
import {mountCvThemeControls} from './cv-theme.js';
import {cvLinks} from './cv-links.js';

function dateMarkup(value,e){if(!value)return '';const date=/^\d{4}-\d{2}-\d{2}$/.test(value)?new Date(value+'T00:00:00Z'):null;return date&&!Number.isNaN(date.valueOf())?`<time datetime="${e(value)}">${e(new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(date))}</time>`:`<span>${e(value)}</span>`;}
function entryMarkup(row,e,{logoColumn=false}={}){
 let link='';if(row.url)try{const url=normalizeProfileUrl(row.url);link=`<a href="${e(url)}" target="_blank" rel="noopener">${e(new URL(url).hostname)}</a>`;}catch{}
 return `<article class="control-center-cv-public-entry" data-has-logo-column="${logoColumn}">${logoColumn?`<span class="control-center-cv-public-entry-logo">${row.logo?`<img src="${e(row.logo)}" alt="">`:''}</span>`:''}<div><header><h2>${e(row.title||row.organization)}</h2>${row.start||row.end?`<div class="control-center-cv-public-dates">${[row.start,row.end].filter(Boolean).map(value=>dateMarkup(value,e)).join('<span aria-hidden="true">&middot;</span>')}</div>`:''}</header>${row.organization&&row.title?`<p class="control-center-cv-public-organization">${e(row.organization)}</p>`:''}${row.location?`<p class="control-center-cv-public-location">${e(row.location)}</p>`:''}${row.description?`<p>${e(row.description)}</p>`:''}${link}</div></article>`;
}

export function mountCvPublicProfile({host,cv,e,icon,toolbar,documents=true}){
 const p=cv.publicPresentation||cv.presentation||{};
 host.innerHTML=`<article class="control-center-cv-document control-center-cv-public-profile" data-public-photo="${Boolean(p.photo!==false&&p.photoData)}"><header class="control-center-cv-public-header">${p.photo!==false&&p.photoData?`<img class="control-center-cv-public-portrait" src="${e(p.photoData)}" alt="Profile photo">`:''}<div class="control-center-cv-public-name"><h1>${e(cv.display_name)}</h1>${cv.headline?`<p>${e(cv.headline)}</p>`:''}</div><div class="control-center-contract-actions" data-public-actions><span data-public-more-anchor></span></div></header><div data-public-sections data-cv-content></div></article>`;
 const root=host.firstElementChild,items=[{id:'personal',label:'Profile',icon:config.sectionIcons.personal},...config.sections.filter(section=>cv[section.id]?.some(row=>row.title||row.organization)).map(({id,label})=>({id,label,icon:config.sectionIcons[id]}))];
 if(cvLinks(cv).length)items.push({id:'links',label:config.linksLabel,icon:config.sectionIcons.links});
 mountWorkspaceTabs({host:root.querySelector('[data-public-sections]'),id:'public-cv',label:'Public profile sections',items,selected:'personal',e,icon,onSelect:(id,panel)=>{
  if(panel.childElementCount)return;
  if(id==='personal'){panel.innerHTML=`${cv.summary?`<p>${e(cv.summary)}</p>`:''}<div class="control-center-field-pair">${config.fields.filter(field=>['location','email','phone'].includes(field.id)&&cv[field.id]).map(field=>`<div class="control-center-cv-identity"><span>${e(field.label)}</span><p>${e(cv[field.id])}</p></div>`).join('')}</div>`;return;}
  if(id==='links'){panel.innerHTML=cvLinks(cv).map(link=>{const field=config.socialLinks.find(field=>field.id===link.platform)||config.socialLinks[0];return `<a class="control-center-inline-action" href="${e(link.url)}" target="_blank" rel="noopener">${link.logo?`<img class="control-center-cv-entry-logo" src="${e(link.logo)}" alt="">`:icon(field.icon)}${e(link.label)}</a>`;}).join('');return;}
  if(['skills','languages'].includes(id))panel.innerHTML=cvBlocks(cv,config.sections.filter(section=>section.id===id)).slice(1+(cv.summary?1:0)).map(block=>cvBlockMarkup(block,e,{heading:false,hover:true})).join('');
  else {const rows=cv[id].filter(row=>row.title||row.organization),logoColumn=rows.some(row=>row.logo);panel.innerHTML=rows.map(row=>entryMarkup(row,e,{logoColumn})).join('');}
 }});
 if(documents&&toolbar){const actions=root.querySelector('[data-public-actions]'),anchor=root.querySelector('[data-public-more-anchor]'),options=bindRecordOptions({host:root,before:anchor,icon,title:'Profile options',triggerLabel:'More',renderContent:menu=>{menu.append(toolbar);}});anchor.remove();mountCvThemeControls(actions);return {root,options};}
 root.querySelector('[data-public-actions]').remove();return {root};
}
