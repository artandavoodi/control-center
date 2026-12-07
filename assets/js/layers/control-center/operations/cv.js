import config from '../../../../data/control-center/cv.json';
import {normalizeCv,cvBlocks} from './cv-model.js';
import {cvPdf} from './cv-pdf.js';
import {printAgreementPdf,renderAgreementPdf} from './shared/agreement-pdf-view.js';
import {bindCvImport} from './cv-import-view.js';
import QRCode from 'qrcode';
import {mountWorkspaceTabs} from './shared/workspace-tabs.js';
import {readView,writeView} from './view-state.js';
import {profilePhotoMarkup,bindProfilePhoto} from './profile-photo.js';
import {monochromeIcon} from './assets.js';
import {bindCvOutput} from './cv-output.js';
import {percentageRing,percentageValue,percentageRingTokens} from './shared/percentage-ring.js';
import {bindUrlField} from './shared/url-field.js';
import {bindCvLogo} from './cv-logo.js';

const loading='<div class="control-center-artist-loading" role="status" aria-label="Loading CV"><span class="ui-loader-circle" aria-hidden="true"></span></div>';
const entryUrls=new WeakMap();
export function cvDocument(cv,e){return `<article class="control-center-cv-document">${cvBlocks(cv,config.sections).map(block=>`<section>${block.title?`<h2>${e(block.title)}</h2>`:''}${block.proficiency!==undefined?`<div class="ui-proficiency-row">${block.logo?`<img class="control-center-cv-entry-logo" src="${e(block.logo)}" alt="">`:'' }<span>${e(block.label)}</span>${percentageRing(block.proficiency,block.label,e)}</div>`:`${block.logo?`<img class="control-center-cv-entry-logo" src="${e(block.logo)}" alt="">`:''}<p>${e(block.text)}</p>`}</section>`).join('')}</article>`;}
function toolbar(icon,editable=false){
 return `<div class="agreement-document-toolbar"><label><input type="checkbox" role="switch" data-cv-pdf>View as PDF</label><button type="button" class="ui-icon-button ui-hover-tooltip" aria-label="Download PDF" data-label="Download PDF" data-tooltip-position="top" data-cv-download>${icon(config.icons.download)}</button><button type="button" class="ui-icon-button ui-hover-tooltip" aria-label="Print" data-label="Print" data-tooltip-position="top" data-cv-print>${icon(config.icons.print)}</button>${editable?`<button type="button" class="ui-icon-button ui-hover-tooltip" aria-label="Import profile" data-label="Import profile" data-tooltip-position="top" data-cv-import>${icon(config.icons.import)}</button>`:''}</div><section class="agreement-pdf-preview" aria-label="CV PDF" data-cv-preview hidden></section>`;
}
function bindExports(host,cv,output=async()=>({})){
 const preview=host.querySelector('[data-cv-preview]'),content=host.querySelector('[data-cv-content]'),toggle=host.querySelector('[data-cv-pdf]'),status=host.querySelector('[data-cv-status]');let url;
 const pdfUrl=async()=>{if(url)URL.revokeObjectURL(url);const value=cv(),options=await output();if(value.skills.some(row=>percentageValue(row.organization)!==null))options.ring=percentageRingTokens(host);url=URL.createObjectURL(new Blob([await cvPdf(value,config.sections,options)],{type:'application/pdf'}));return url;};
 toggle.onchange=async()=>{
  if(!toggle.checked){preview.hidden=true;content.hidden=false;return;}
  toggle.disabled=true;content.hidden=true;preview.hidden=false;preview.innerHTML=loading;
  try{await renderAgreementPdf(preview,await pdfUrl());}catch(error){toggle.checked=false;content.hidden=false;preview.hidden=true;status.textContent=error.message||'The PDF could not be opened. Please try again.';}finally{toggle.disabled=false;}
 };
 host.querySelector('[data-cv-download]').onclick=async event=>{const button=event.currentTarget;button.disabled=true;try{const a=document.createElement('a');a.href=await pdfUrl();a.download=(cv().display_name||'My')+' CV.pdf';a.click();}catch(error){status.textContent=error.message||'The PDF could not be created.';}finally{button.disabled=false;}};
 host.querySelector('[data-cv-print]').onclick=()=>printAgreementPdf(pdfUrl,'CV').catch(error=>{status.textContent=error.message;});
 host.querySelector('[data-cv-form]')?.addEventListener('control-center:before-leave',()=>{if(url){URL.revokeObjectURL(url);url=null;}});
}
export async function mountCv({content,client,user,staff,e,icon,isCurrent}){
 const [saved,identity]=await Promise.all([client.from('control_center_cvs').select('content,revision,share_token,published_at').eq('account_id',user.id).maybeSingle(),client.from('control_center_profiles').select('first_name,last_name,phone,location').eq('account_id',user.id).maybeSingle()]);
 if(!isCurrent())return;
 if(saved.error||identity.error){content.innerHTML='<p role="status">Your CV could not be loaded. Please try again.</p>';return;}
 const profile=identity.data||{},cv=normalizeCv({...saved.data?.content,...Object.fromEntries(['first_name','last_name','phone','location'].filter(field=>typeof profile[field]==='string').map(field=>[field,profile[field]]))});
 let revision=saved.data?.revision||0,dirty=false,busy=null;
 const legacyName=saved.data?.content?.display_name,reviewName=legacyName&&!saved.data?.content?.first_name&&legacyName!==cv.display_name;
 content.innerHTML=`<section class="control-center-cv control-center-profile">${toolbar(icon,true)}<div data-cv-content>
 ${reviewName?`<p data-cv-identity-note>Identity is supplied by My account.</p>`:''}
 <dialog class="control-center-contract-options" aria-label="Import profile" data-cv-import-panel></dialog>
 <form data-cv-form data-draft-save><div data-cv-section-nav></div><section data-cv-part="personal">${profilePhotoMarkup(icon)}<div class="control-center-field-pair">${config.fields.filter(field=>!config.socialLinks.some(link=>link.id===field.id)).map(field=>config.accountFields.includes(field.id)?`<div class="control-center-cv-identity"><span>${e(field.label)}</span><p data-cv-identity="${e(field.id)}"></p></div>`:`<label>${e(field.label)}<input name="${e(field.id)}" type="${field.type||'text'}" maxlength="${field.maxlength||200}"${field.autocomplete?` autocomplete="${e(field.autocomplete)}"`:''}${field.required?' required':''}></label>`).join('')}</div>
 <label>Profile<textarea name="summary" rows="4" maxlength="5000"></textarea></label></section>
 ${config.sections.map(section=>`<section data-cv-part="${section.id}" class="control-center-cv-section"><header class="control-center-cv-heading"><button type="button" class="ui-button" data-cv-add="${section.id}">${icon(config.icons.add)}<span>${e(section.addLabel)}</span></button></header><div class="control-center-cv-list-head" data-cv-head="${section.id}" hidden><span>${e(section.titleLabel)}</span><span>${e(section.organizationLabel)}</span></div><div data-cv-rows="${section.id}"></div></section>`).join('')}
 <section data-cv-part="links" class="control-center-cv-section"><div class="control-center-cv-links">${config.socialLinks.map(field=>`<label><span class="control-center-field-label">${icon(field.icon)}${e(field.label)}</span><span class="ui-url-field"><span aria-hidden="true">https://</span><input type="text" inputmode="url" name="${field.id}" aria-label="${e(field.label)}" maxlength="200" autocomplete="url"></span></label>`).join('')}</div></section>
 <section data-cv-part="sharing" class="control-center-cv-section"><p>Only your published CV is shared.</p><div class="control-center-action-row"><button type="button" class="ui-button ui-button--primary" data-cv-share>${monochromeIcon(config.icons.share)}<span>Publish CV link</span></button><button type="button" class="ui-button" data-cv-revoke hidden>Unpublish</button></div><div data-cv-sharing></div></section>
 <div class="control-center-action-row control-center-cv-save"><button class="ui-button ui-button--primary" type="submit">${monochromeIcon(config.icons.save)}<span>Save CV</span></button></div><p role="status" data-cv-status></p></form></div></section>`;
 const host=content.firstElementChild,form=host.querySelector('form'),status=host.querySelector('[data-cv-status]');
 form.noValidate=true;
 const parts=[...form.querySelectorAll('[data-cv-part]')],items=[{id:'personal',label:config.personalLabel},...config.sections.map(({id,label})=>({id,label})),{id:'links',label:config.linksLabel},{id:'sharing',label:config.sharingLabel}].map(item=>({...item,icon:config.sectionIcons[item.id]}));
 const sections=mountWorkspaceTabs({host:form.querySelector('[data-cv-section-nav]'),id:'cv-section',label:config.sectionsLabel,items,selected:readView('cv-section','personal'),e,icon,onSelect:id=>writeView('cv-section',id)});
 for(const part of parts)form.querySelector(`[data-workspace-panel="${part.dataset.cvPart}"]`).append(part);
 const linkFields=new Map(config.socialLinks.map(field=>[field.id,bindUrlField(form.elements[field.id],field)]));
 const photoReady=bindProfilePhoto({content:host,client,user,isCurrent,status,readOnly:true});
 function snapshot(){const value=Object.fromEntries(new FormData(form));for(const [id,binding] of linkFields)value[id]=binding.read();for(const field of config.accountFields)value[field]=field==='email'?user.email:profile[field]||'';for(const section of config.sections)value[section.id]=[...form.querySelectorAll(`[data-cv-rows="${section.id}"] [data-cv-row]`)].map(row=>({...Object.fromEntries([...row.querySelectorAll('[data-cv-field]')].map(field=>[field.dataset.cvField,entryUrls.has(field)?entryUrls.get(field).read():field.type==='range'?(Object.hasOwn(field.dataset,'originalProficiency')?field.dataset.originalProficiency:field.value+'%'):field.value||field.dataset.originalDate||''])),...(row.dataset.cvLogo?{logo:row.dataset.cvLogo}:{})}));return normalizeCv(value);}
 function changed(){dirty=true;status.textContent='Unsaved changes.';}
 function add(section,row={}){
  const item=document.createElement('section');item.className='control-center-cv-entry';item.dataset.cvRow='';
  const fields=[['title',section.titleLabel],...(section.compact?[]:[['organization',section.organizationLabel],['location','Location'],['url','Link'],['start','From'],['end','Until']])];
  item.innerHTML=`<div class="control-center-field-pair">${fields.map(([id,label])=>`<label><span data-cv-label>${e(label)}</span><input data-cv-field="${id}" aria-label="${e(label)}" type="${id==='url'?'url':['start','end'].includes(id)?'date':'text'}" value="${e(row[id]||'')}" maxlength="200"></label>`).join('')}</div>${section.compact?'':`<label><span data-cv-label>Details</span><textarea data-cv-field="description" aria-label="Details" rows="3" maxlength="5000">${e(row.description||'')}</textarea></label>`}<button type="button" class="global-close-button" aria-label="Remove ${e(section.titleLabel.toLowerCase())}"></button>`;
  const url=item.querySelector('[data-cv-field="url"]');
  if(url){const wrapper=document.createElement('span'),prefix=document.createElement('span');wrapper.className='ui-url-field';prefix.setAttribute('aria-hidden','true');url.before(wrapper);wrapper.append(prefix,url);url.type='text';url.inputMode='url';const binding=bindUrlField(url);binding.set(row.url||'');entryUrls.set(url,binding);}
  if(section.id==='skills'){
   const label=document.createElement('label'),percentage=/^(100|\d{1,2})%$/.exec(row.organization||'');label.innerHTML=`<span data-cv-label>${e(section.organizationLabel)}</span><div class="control-center-proficiency"><input class="ui-slider" type="range" min="0" max="100" step="5" data-cv-field="organization" aria-label="${e(section.organizationLabel)}" value="${percentage?percentage[1]:0}" data-original-proficiency="${e(row.organization||'')}"><output>${e(row.organization||'Not set')}</output></div>`;const range=label.querySelector('input');range.oninput=()=>{delete range.dataset.originalProficiency;label.querySelector('output').textContent=range.value+'%';};item.querySelector('.control-center-field-pair').append(label);
  }else if(section.id==='languages'){
   const label=document.createElement('label'),numeric=percentageValue(row.organization),level=config.languageScale.find(level=>level.label===row.organization),value=numeric??level?.value??0;
   label.innerHTML=`<span data-cv-label>${e(section.organizationLabel)}</span><div class="control-center-proficiency"><input class="ui-slider" type="range" min="0" max="100" step="25" data-cv-field="organization" aria-label="${e(section.organizationLabel)}" value="${value}" data-original-proficiency="${e(row.organization||'')}"><output>${e(row.organization||'Not set')}</output></div>`;
   const range=label.querySelector('input');range.oninput=()=>{const level=config.languageScale.find(level=>level.value===Number(range.value));range.dataset.originalProficiency=level.value?level.label:'';label.querySelector('output').textContent=level.label;range.setAttribute('aria-valuetext',level.label);};range.setAttribute('aria-valuetext',row.organization||'Not set');item.querySelector('.control-center-field-pair').append(label);
  }
  for(const field of item.querySelectorAll('input[type=date]')){
   const original=row[field.dataset.cvField];if(original&&!field.value){field.dataset.originalDate=original;const note=document.createElement('span');note.className='control-center-field-note';note.textContent='Saved date: '+original;field.after(note);field.addEventListener('input',()=>{delete field.dataset.originalDate;note.remove();},{once:true});}
  }
  const rows=form.querySelector(`[data-cv-rows="${section.id}"]`),syncLabels=()=>{form.querySelector(`[data-cv-head="${section.id}"]`).hidden=!rows.children.length;for(const [index,entry]of [...rows.children].entries())for(const label of entry.querySelectorAll('[data-cv-label]'))label.classList.toggle('sr-only',section.compact||index>0||['title','organization'].includes(label.nextElementSibling?.dataset.cvField));};
  item.querySelector('button').onclick=()=>{item.remove();syncLabels();changed();};rows.append(item);window.NeuroartanCloseButtons?.initCloseButtonPrimitive(item);bindCvLogo({entry:item,value:row.logo,icon,changed,status});syncLabels();
 }
 function fill(value){
  for(const field of [...config.fields,...config.socialLinks,{id:'summary'}]){if(config.accountFields.includes(field.id)){form.querySelector(`[data-cv-identity="${field.id}"]`).textContent=(field.id==='email'?user.email:profile[field.id])||'Not added';continue;}if(linkFields.has(field.id))linkFields.get(field.id).set(value[field.id]||'');else form.elements[field.id].value=value[field.id]||'';}
  for(const section of config.sections){form.querySelector(`[data-cv-rows="${section.id}"]`).replaceChildren();form.querySelector(`[data-cv-head="${section.id}"]`).hidden=true;for(const row of value[section.id])add(section,row);}
 }
 fill(cv);form.oninput=changed;
 form.querySelectorAll('[data-cv-add]').forEach(button=>button.onclick=()=>{add(config.sections.find(section=>section.id===button.dataset.cvAdd));changed();});
 async function checkOwner(){const identity=await client.auth.getUser();if(!isCurrent()||identity.error||identity.data?.user?.id!==user.id)throw Error('Your account changed.');}
 async function save(){
  if(!isCurrent())return false;
  if(busy)return busy;if(!dirty&&revision)return true;if(!form.checkValidity()){const invalid=form.querySelector(':invalid'),pane=invalid?.closest('[data-workspace-panel]');if(pane)sections.select(pane.dataset.workspacePanel);form.reportValidity();return false;}
  let value;try{value=snapshot();}catch(error){status.textContent=error.message;return false;}value.phone=value.phone.replace(/[\s()-]/g,'');
  if(new TextEncoder().encode(JSON.stringify(value)).length>100000){status.textContent='This CV is too large to save. Remove unused entries or logos and try again.';return false;}
  if(!value.first_name||!value.last_name){sections.select('personal');status.textContent='Add your first and last name in My account before saving.';return false;}
  for(const section of config.sections)if(value[section.id].some(row=>/^\d{4}-\d{2}-\d{2}$/.test(row.start)&&/^\d{4}-\d{2}-\d{2}$/.test(row.end)&&row.end<row.start)){sections.select(section.id);status.textContent='Choose an end date on or after the start date.';return false;}
  if(value.phone&&!/^\+[1-9]\d{6,14}$/.test(value.phone)){sections.select('personal');status.textContent='Enter a phone number with its country code.';return false;}
  form.inert=true;status.textContent='Saving CV…';
  busy=(async()=>{try{await checkOwner();const result=await client.rpc('control_center_save_cv',{value,expected_revision:revision});if(result.error)throw result.error;if(!isCurrent())return false;revision=result.data;Object.assign(cv,value);host.querySelector('[data-cv-identity-note]')?.remove();dirty=false;status.textContent='CV saved.';return true;}catch(error){status.textContent=error.code==='40001'?'Your details changed on another page. Reload before saving this CV.':'Your CV was not saved. Keep this page open and try again.';return false;}finally{form.inert=false;busy=null;}})();return busy;
 }
 form.onsubmit=event=>{event.preventDefault();save();};
 form.addEventListener('control-center:before-leave',event=>event.detail.waitUntil(dirty?save():Promise.resolve(true)));
 addEventListener('beforeunload',event=>{if(isCurrent()&&dirty){event.preventDefault();event.returnValue='';}});
 bindCvImport({host,current:snapshot,apply:value=>{fill(normalizeCv(value));changed();status.textContent='Imported. Review your details before saving.';},e,icon});
 let publicLink=saved.data?.share_token?new URL('/cv/?ref='+saved.data.share_token,config.publicOrigin).href:null;
 bindExports(host,snapshot,bindCvOutput({host,icon,e,accountId:user.id,photoReady,publicUrl:()=>publicLink,restore:()=>{if(confirm('Discard unsaved CV changes?')){fill(cv);dirty=false;status.textContent='Saved CV restored.';}}}));
 async function sharing(token){
  publicLink=token?new URL('/cv/?ref='+token,config.publicOrigin).href:null;
  const target=host.querySelector('[data-cv-sharing]');target.replaceChildren();host.querySelector('[data-cv-revoke]').hidden=!token;
  host.querySelector('[data-cv-share] > span:last-child').textContent=token?'Update published CV':'Publish CV link';
  if(!token)return;
  const url=new URL('/cv/',config.publicOrigin);url.searchParams.set('ref',token);
  const link=document.createElement('a');link.href=url.href;link.textContent='Open public CV';link.target='_blank';link.rel='noopener';const image=document.createElement('img');image.alt='QR code for public CV';image.width=image.height=160;image.src=await QRCode.toDataURL(url.href,{margin:2});target.append(link,image);
 }
 host.querySelector('[data-cv-share]').onclick=async event=>{const button=event.currentTarget;if(!confirm('Publish this CV, including its contact information, to anyone with the link?'))return;button.disabled=true;try{if(!await save())return;await checkOwner();const result=await client.rpc('control_center_publish_cv',{expected_revision:revision,publish:true});if(result.error)throw Error();await sharing(result.data);status.textContent='CV published.';}catch{status.textContent='Your CV link could not be published.';}finally{button.disabled=false;}};
 host.querySelector('[data-cv-revoke]').onclick=async()=>{try{await checkOwner();const result=await client.rpc('control_center_publish_cv',{expected_revision:revision,publish:false});if(result.error)throw result.error;await sharing(null);status.textContent='Public link removed.';}catch{status.textContent='The link could not be unpublished.';}};
 await sharing(saved.data?.share_token);
}
export async function mountPublicCv({root,client,token,e,icon}){
 root.className='control-center-app';root.innerHTML=loading;
 const result=await client.rpc('control_center_public_cv',{token});
 if(result.error||!result.data){root.textContent='This CV is not available.';return;}
 const cv=normalizeCv(result.data);document.title=cv.display_name+' · CV';
 root.innerHTML=`<main class="control-center-cv-public">${toolbar(icon)}<div data-cv-content>${cvDocument(cv,e)}</div><p role="status" data-cv-status></p></main>`;bindExports(root,()=>cv);
}
