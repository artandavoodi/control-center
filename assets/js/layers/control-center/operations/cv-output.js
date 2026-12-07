import {bindRecordOptions} from './shared/record-options.js';
import QRCode from 'qrcode';
import config from '../../../../data/control-center/cv.json';

export function bindCvOutput({host,icon,e,accountId,publicUrl,photoReady,restore}){
 const key='control-center:cv-output:v2:'+accountId;
 const defaults={photo:true,photoPosition:'left',photoShape:'square',qr:false,qrPosition:'right',namePosition:'left',nameScale:100,separator:true};
 let preferences={...defaults};
 try{const saved=JSON.parse(localStorage.getItem(key));if(saved&&typeof saved==='object')for(const field of Object.keys(preferences)){if(typeof preferences[field]==='boolean'&&typeof saved[field]==='boolean')preferences[field]=saved[field];else if(field==='nameScale'&&Number.isFinite(saved[field]))preferences[field]=Math.min(150,Math.max(75,saved[field]));else if(field==='photoShape'&&['square','circle'].includes(saved[field]))preferences[field]=saved[field];else if(field.endsWith('Position')&&['left','center','right'].includes(saved[field]))preferences[field]=saved[field];}}catch{}
 const anchor=document.createElement('span');host.querySelector('.agreement-document-toolbar').append(anchor);
 const options=bindRecordOptions({host,before:anchor,icon,title:'CV options',triggerLabel:'More',renderContent:menu=>{
  menu.innerHTML=`<section class="control-center-cv-output"><h3>Document layout</h3>${[['photo','Profile photo'],['qr','Public CV QR code']].map(([field,label])=>`<fieldset><label class="control-center-operation-check"><input type="checkbox" name="${field}"${preferences[field]?' checked':''}>${e(label)}</label><label>${e(label)} position<select name="${field}Position">${['left','center','right'].map(position=>`<option value="${position}"${preferences[field+'Position']===position?' selected':''}>${position[0].toUpperCase()+position.slice(1)}</option>`).join('')}</select></label></fieldset>`).join('')}</section><section class="control-center-cv-output"><button type="button" class="control-center-inline-action" data-reset-layout>${icon(config.optionIcons.reset)}Reset layout</button><button type="button" class="control-center-inline-action" data-restore-cv>${icon(config.optionIcons.restore)}Restore saved CV</button></section>`;
  const layout=menu.querySelector('.control-center-cv-output');
  layout.insertAdjacentHTML('beforeend',`<label>Photo shape<select name="photoShape"><option value="square">Square</option><option value="circle">Circle</option></select></label><label>Name alignment<select name="namePosition">${['left','center','right'].map(position=>`<option value="${position}">${position[0].toUpperCase()+position.slice(1)}</option>`).join('')}</select></label><label>Name size<div class="control-center-proficiency"><input class="ui-slider" name="nameScale" type="range" min="75" max="150" step="5" value="${preferences.nameScale}"><output>${preferences.nameScale}%</output></div></label><label class="control-center-operation-check"><input type="checkbox" name="separator"${preferences.separator?' checked':''}>Separate profile and experience</label>`);
  menu.querySelector('[name=photoShape]').value=preferences.photoShape;menu.querySelector('[name=namePosition]').value=preferences.namePosition;
  const scale=menu.querySelector('[name=nameScale]');scale.oninput=()=>{scale.nextElementSibling.textContent=scale.value+'%';};
  const publicView=document.createElement('button');publicView.type='button';publicView.className='control-center-inline-action';publicView.innerHTML=icon(config.optionIcons.public);publicView.append(document.createTextNode('Show public CV'));publicView.disabled=!publicUrl();publicView.onclick=()=>window.open(publicUrl(),'_blank','noopener');menu.lastElementChild.prepend(publicView);
  menu.onchange=()=>{for(const field of ['photo','qr']){preferences[field]=menu.querySelector(`[name="${field}"]`).checked;preferences[field+'Position']=menu.querySelector(`[name="${field}Position"]`).value;}preferences.photoShape=menu.querySelector('[name=photoShape]').value;preferences.namePosition=menu.querySelector('[name=namePosition]').value;preferences.nameScale=Number(scale.value);preferences.separator=menu.querySelector('[name=separator]').checked;try{localStorage.setItem(key,JSON.stringify(preferences));}catch{}};
  menu.querySelector('[data-reset-layout]').onclick=()=>{preferences={...defaults};try{localStorage.removeItem(key);}catch{}options.panel.close();};
  menu.querySelector('[data-restore-cv]').onclick=()=>{restore();options.panel.close();};
 }});
 options.trigger.dataset.documentOptions='';anchor.remove();
 return async()=>{
  const output={...preferences};
  if(output.separator){const style=getComputedStyle(host);output.separatorStyle={width:parseFloat(style.getPropertyValue('--border-width-hairline')),opacity:Number(style.getPropertyValue('--overlay-opacity-subtle'))};}
  await photoReady;
  if(output.photo){const image=host.querySelector('[data-profile-photo]');if(image?.src&&!image.complete)await image.decode();if(image&&!image.hidden&&image.complete&&image.naturalWidth){const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const context=canvas.getContext('2d');const side=Math.min(image.naturalWidth,image.naturalHeight);context.fillStyle='#fff';context.fillRect(0,0,256,256);if(output.photoShape==='circle'){context.beginPath();context.arc(128,128,128,0,Math.PI*2);context.clip();}context.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,256,256);output.photoData=canvas.toDataURL('image/jpeg',0.9);}}
  if(output.qr){const url=publicUrl();if(!url)throw Error('Publish your CV link before including its QR code.');output.qrData=await QRCode.toDataURL(url,{margin:2});}
  return output;
 };
}
