import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {cvBlocks} from './cv-model.js';
import {percentageRing} from './shared/percentage-ring.js';

export function cvBlockMarkup(block,e,{heading=true,hover=false,after=''}={}){
 const logo=block.logo?`<img class="control-center-cv-entry-logo" src="${e(block.logo)}" alt="">`:'';
 const ring=block.proficiency===undefined?'':percentageRing(block.proficiency,block.label,e);
 const hoverLabel=block.levelLabel||`${block.proficiency}%`;
 return `<section${block.title===config.sections.find(section=>section.id==='experience').label?' data-cv-experience':''}>${heading&&block.title?`<h2>${e(block.title)}</h2>`:''}${block.proficiency!==undefined?`<div class="ui-proficiency-row">${logo}<span>${e(block.label)}</span>${hover?`<span class="ui-hover-tooltip" tabindex="0" data-label="${e(hoverLabel)}" data-tooltip-position="top">${ring}</span>`:ring}</div>`:`${logo}<p>${e(block.text)}</p>`}${after}</section>`;
}
export function cvDocument(cv,e){return `<article class="control-center-cv-document">${cv.presentation?.logoData?`<img class="control-center-cv-document-logo" alt="Profile logo" src="${e(cv.presentation.logoData)}">`:String()}${cv.presentation?.photo&&cv.presentation.photoData?`<div class="control-center-cv-portrait"><img src="${e(cv.presentation.photoData)}" alt="Profile photo"></div>`:''}${cvBlocks(cv,config.sections).map(block=>cvBlockMarkup(block,e)).join('')}</article>`;}
