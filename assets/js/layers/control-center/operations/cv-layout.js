import config from '../../../../data/control-center/cv.json';
import appearanceMarkup from './shared/appearance.html.js';
import {loadCvFonts,cvFonts} from './cv-fonts.js';
import {normalizeCvPresentation} from './cv-presentation.js';

export function applyCvPresentation(node,value){
 const p=normalizeCvPresentation(value);node.dataset.photoShape=p.photoShape;node.dataset.photoPosition=p.photoPosition;node.style.setProperty('--cv-name-alignment',p.namePosition);node.style.setProperty('--cv-name-scale',p.nameScale/100);node.style.setProperty('--cv-body-scale',p.bodyScale/100);node.style.setProperty('--cv-name-font',cvFonts[p.nameFont].family);node.style.setProperty('--cv-body-font',cvFonts[p.bodyFont].family);
 for(const [field,token]of [['textColor','--cv-text'],['backgroundColor','--cv-background'],['accentColor','--cv-accent']])if(p[field])node.style.setProperty(token,p[field]);
 node.dataset.cvSeparator=String(p.separator);return loadCvFonts();
}
export function renderCvLayoutControls(host,{read,update,e}){
 host.innerHTML=`<div class="control-center-field-pair">${config.presentation.alignments.map(field=>`<label>${e(field.label)}<select name="${field.id}">${['left','center','right'].map(id=>`<option value="${id}">${id[0].toUpperCase()+id.slice(1)}</option>`).join('')}</select></label>`).join('')}<label>Photo shape<select name="photoShape"><option value="square">Square</option><option value="circle">Circle</option></select></label>${[['nameFont','Name font'],['bodyFont','Body font']].map(([id,label])=>`<label>${label}<select name="${id}">${config.presentation.fonts.map(font=>`<option value="${font.id}">${e(font.label)}</option>`).join('')}</select></label>`).join('')}</div>${config.presentation.scales.map(field=>`<label>${e(field.label)}<div class="control-center-proficiency"><input class="ui-slider" name="${field.id}" aria-label="${e(field.label)}" type="range" min="75" max="150" step="5"><output></output></div></label>`).join('')}${[['photo','Profile photo'],['qr','QR code in PDF'],['separator','Separate profile and experience']].map(([id,label])=>`<label class="control-center-operation-check"><input name="${id}" type="checkbox">${label}</label>`).join('')}<div data-cv-colors></div>`;
 const template=document.createElement('template');template.innerHTML=appearanceMarkup;const colors=host.querySelector('[data-cv-colors]'),grid=template.content.querySelector('.home-platform-theme__token-grid');
 for(const field of config.presentation.colors){const row=grid.querySelector(`[data-theme-token="${field.source}"]`).closest('.home-platform-theme__token-field').cloneNode(true),input=row.querySelector('input');input.name=field.id;input.removeAttribute('data-theme-token');colors.append(row);}
 colors.className=grid.className;
 function fill(){const p=read();for(const input of host.querySelectorAll('input,select')){if(input.type==='checkbox')input.checked=p[input.name];else if(input.type==='color')input.value=p[input.name]||getComputedStyle(host).getPropertyValue(config.presentation.colors.find(field=>field.id===input.name).token).trim();else input.value=p[input.name];if(input.type==='range')input.nextElementSibling.textContent=input.value+'%';}}
 fill();host.oninput=event=>{const input=event.target;if(!input.name)return;const value={...read(),[input.name]:input.type==='checkbox'?input.checked:input.type==='range'?Number(input.value):input.value};if(input.type==='range')input.nextElementSibling.textContent=input.value+'%';update(value);};
 return fill;
}
export function bindCvLayoutEditor({host,output,render,e,onSave}){
 const panel=document.createElement('dialog');panel.className='agreement-focus';panel.setAttribute('aria-label','Edit CV layout');panel.innerHTML='<header class="control-center-dialog-header"><h2>Edit layout</h2><div class="control-center-action-row"><button type="button" class="ui-button ui-button--primary" data-cv-save data-layout-save>Save</button><button type="button" class="global-close-button" aria-label="Close layout editor"></button></div></header><div class="control-center-cv-layout-editor"><section class="control-center-cv-output" data-layout-controls></section><div data-layout-preview></div></div><p role="status" data-layout-status></p>';host.append(panel);window.NeuroartanCloseButtons?.initCloseButtonPrimitive(panel);panel.querySelector('[aria-label="Close layout editor"]').onclick=()=>panel.close();
 const preview=panel.querySelector('[data-layout-preview]'),status=panel.querySelector('[data-layout-status]');let generation=0;
 async function refresh(){const id=++generation;try{const p=await output({publicView:true});if(id!==generation||!panel.open)return;preview.innerHTML=render(p);await applyCvPresentation(preview.firstElementChild,p);status.textContent='';}catch(error){status.textContent=error.message;}}
 const fill=renderCvLayoutControls(panel.querySelector('[data-layout-controls]'),{read:output.preferences,update:value=>{output.update(value);refresh();},e});
 panel.querySelector('[data-layout-save]').onclick=async()=>{panel.inert=true;try{if(await onSave())panel.close();else status.textContent=host.querySelector('[data-cv-status]').textContent||'Changes were not saved.';}finally{panel.inert=false;}};
 return ()=>{fill();panel.querySelector('[data-layout-save]').dataset.saveState=host.querySelector('form [data-cv-save]').dataset.saveState;panel.showModal();refresh();};
}
