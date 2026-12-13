import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {cvBlocks} from './cv-model.js';
import {percentageRing} from './shared/percentage-ring.js';

export function cvBlockMarkup(block,e,{heading=true,hover=false,after=''}={}){
 const logo=block.logo?`<span class="ui-hover-tooltip" tabindex="0" data-label="${e(block.logoLabel||block.label||block.title)}" data-tooltip-position="top" data-tooltip-align="start"><img class="control-center-cv-entry-logo" src="${e(block.logo)}" alt=""></span>`:block.languageCode?`<span class="control-center-language-badge ui-hover-tooltip" tabindex="0" data-label="${e(block.logoLabel||block.label)}" data-tooltip-position="top" data-tooltip-align="start">${e(block.languageCode.toUpperCase())}</span>`:'';
 const ring=block.proficiency===undefined?'':percentageRing(block.proficiency,block.label,e);
 const hoverLabel=block.levelLabel||`${block.proficiency}%`;
 return `<section${block.title===config.sections.find(section=>section.id==='experience').label?' data-cv-experience':''}>${heading&&block.title?`<h2>${e(block.title)}</h2>`:''}${block.proficiency!==undefined?`<div class="ui-proficiency-row">${logo}<span>${e(block.label)}</span>${hover?`<span class="ui-hover-tooltip" tabindex="0" data-label="${e(hoverLabel)}" data-tooltip-position="top" data-tooltip-align="end">${ring}</span>`:ring}</div>`:`${logo}<p>${e(block.text)}</p>`}${after}</section>`;
}
export function cvDocument(cv,e){const p=cv.presentation||{},qr=p.qr&&p.qrData?`<div class="control-center-cv-qr"><img src="${e(p.qrData)}" alt="QR code for public profile"></div>`:'';return `<article class="control-center-cv-document">${p.qrPlacement!=='footer'?qr:''}${p.logoData?`<img class="control-center-cv-document-logo" alt="Profile logo" src="${e(p.logoData)}">`:String()}${p.photo&&p.photoData?`<div class="control-center-cv-portrait"><img src="${e(p.photoData)}" alt="Profile photo"></div>`:''}${cvBlocks({...cv,publicPresentation:p},config.sections).map(block=>cvBlockMarkup(block,e)).join('')}${p.qrPlacement==='footer'?qr:''}</article>`;}
