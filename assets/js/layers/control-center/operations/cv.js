import config from '../../../../data/control-center/cv.json';
import {normalizeCv,cvBlocks} from './cv-model.js';
import {cvPdf} from './cv-pdf.js';
import {printAgreementPdf,renderAgreementPdf} from './shared/agreement-pdf-view.js';
import QRCode from 'qrcode';

const closeMarkup='<button type="button" class="global-close-button" aria-label="Close CV" data-cv-close><span class="global-close-button__line global-close-button__line--first" aria-hidden="true"></span><span class="global-close-button__line global-close-button__line--second" aria-hidden="true"></span></button>';
const loading='<div class="control-center-artist-loading" role="status" aria-label="Loading CV"><span class="ui-loader-circle" aria-hidden="true"></span></div>';
export function cvDocument(cv,e){return `<article class="control-center-cv-document">${cvBlocks(cv,config.sections).map(block=>`<section>${block.title?`<h2>${e(block.title)}</h2>`:''}<p>${e(block.text)}</p></section>`).join('')}</article>`;}
function bindExports(host,cv,e){
 const dialog=host.querySelector('[data-cv-reader]'),body=dialog.querySelector('[data-cv-document]');let url;
 const pdfUrl=async()=>{if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(new Blob([await cvPdf(cv(),config.sections)],{type:'application/pdf'}));return url;};
 host.querySelector('[data-cv-view]').onclick=()=>{body.innerHTML=cvDocument(cv(),e);dialog.showModal();};
 host.querySelector('[data-cv-pdf]').onclick=async()=>{dialog.showModal();body.innerHTML=loading;try{await renderAgreementPdf(body,await pdfUrl());}catch{body.textContent='The PDF could not be opened. Please try again.';}};
 host.querySelector('[data-cv-download]').onclick=async event=>{const button=event.currentTarget;button.disabled=true;try{const a=document.createElement('a');a.href=await pdfUrl();a.download=(cv().display_name||'My')+' CV.pdf';a.click();}catch{host.querySelector('[data-cv-status]').textContent='The PDF could not be created.';}finally{button.disabled=false;}};
 host.querySelector('[data-cv-print]').onclick=()=>printAgreementPdf(pdfUrl,'CV').catch(error=>{host.querySelector('[data-cv-status]').textContent=error.message;});
 dialog.querySelector('[data-cv-close]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{body.replaceChildren();if(url){URL.revokeObjectURL(url);url=null;}});
}
function toolbar(icon){return `<div class="control-center-action-row"><button type="button" class="ui-button" data-cv-view>${icon(config.icons.document)}<span>View document</span></button><button type="button" class="ui-button" data-cv-pdf>View as PDF</button><button type="button" class="ui-icon-button ui-hover-tooltip" aria-label="Download PDF" data-label="Download PDF" data-tooltip-position="top" data-cv-download>${icon(config.icons.download)}</button><button type="button" class="ui-icon-button ui-hover-tooltip" aria-label="Print" data-label="Print" data-tooltip-position="top" data-cv-print>${icon(config.icons.print)}</button></div>`;}
function reader(){return `<dialog data-cv-reader aria-label="CV"><header class="control-center-cv-heading"><h2>CV</h2>${closeMarkup}</header><div data-cv-document></div></dialog>`;}
export async function mountCv({content,client,user,staff,e,icon,isCurrent}){
 const [saved,identity]=await Promise.all([client.from('control_center_cvs').select('content,revision,share_token,published_at').eq('account_id',user.id).maybeSingle(),client.from('control_center_profiles').select('first_name,last_name,location').eq('account_id',user.id).maybeSingle()]);
 if(!isCurrent())return;
 if(saved.error){content.innerHTML='<p role="status">CV account storage is not available yet. Your account details have not changed.</p>';return;}
 let cv=normalizeCv(saved.data?.content||{display_name:[identity.data?.first_name,identity.data?.last_name].filter(Boolean).join(' ')||staff.display_name,location:identity.data?.location}),revision=saved.data?.revision||0,dirty=false,busy=null;
 content.innerHTML=`<section class="control-center-cv">${toolbar(icon)}<form data-cv-form data-draft-save><div class="control-center-field-pair">${config.fields.map(field=>`<label>${e(field.label)}<input name="${e(field.id)}" type="${field.type||'text'}" maxlength="200"${field.required?' required':''}></label>`).join('')}</div><label>Profile<textarea name="summary" rows="4" maxlength="5000"></textarea></label><label>Skills<textarea name="skills" rows="3" maxlength="3000"></textarea></label>${config.sections.map(section=>`<section class="control-center-cv-section"><header class="control-center-cv-heading"><h3>${e(section.label)}</h3><button type="button" class="ui-button" data-cv-add="${section.id}">${icon(config.icons.add)}<span>Add ${e(section.label.toLowerCase())}</span></button></header><div data-cv-rows="${section.id}"></div></section>`).join('')}<div class="control-center-action-row"><button class="ui-button control-center-primary-action" type="submit">${icon(config.icons.save)}<span>Save CV</span></button>${staff.is_owner?'<button type="button" class="ui-button" data-cv-import>Import Artan.live profile</button>':''}</div><p role="status" data-cv-status></p></form><section class="control-center-cv-section"><header><h3>Public profile</h3><p>Only this CV is shared. Account details and staff permissions stay private.</p></header><div class="control-center-action-row"><button type="button" class="ui-button" data-cv-share>${icon(config.icons.share)}<span>Publish CV link</span></button><button type="button" class="ui-button" data-cv-revoke hidden>Unpublish</button></div><div data-cv-sharing></div></section>${reader()}</section>`;
 const host=content.firstElementChild,form=host.querySelector('form'),status=host.querySelector('[data-cv-status]');
 function snapshot(){const value=Object.fromEntries(new FormData(form));for(const section of config.sections)value[section.id]=[...form.querySelectorAll(`[data-cv-rows="${section.id}"] [data-cv-row]`)].map(row=>Object.fromEntries([...row.querySelectorAll('[data-cv-field]')].map(field=>[field.dataset.cvField,field.value])));return normalizeCv(value);}
 function changed(){dirty=true;status.textContent='Unsaved changes.';}
 function fill(value){
  for(const field of [...config.fields,{id:'summary'},{id:'skills'}])form.elements[field.id].value=value[field.id]||'';
  for(const section of config.sections){form.querySelector(`[data-cv-rows="${section.id}"]`).replaceChildren();for(const row of value[section.id])add(section,row);}
 }
 function add(section,row={}){
  const item=document.createElement('section');item.className='control-center-cv-entry';item.dataset.cvRow='';
  const fields=[['title',section.titleLabel],['organization',section.organizationLabel],...(section.id==='languages'?[]:[['location','Location'],['start','From'],['end','Until']])];
  item.innerHTML=`<div class="control-center-field-pair">${fields.map(([id,label])=>`<label>${e(label)}<input data-cv-field="${id}" value="${e(row[id]||'')}" maxlength="200"></label>`).join('')}</div>${section.id!=='languages'?`<label>Details<textarea data-cv-field="description" rows="3" maxlength="5000">${e(row.description||'')}</textarea></label>`:''}<button type="button" class="ui-button" aria-label="Remove ${e(section.label.toLowerCase())} entry">${icon(config.icons.remove)}<span>Remove</span></button>`;
  item.querySelector('button').onclick=()=>{item.remove();changed();};form.querySelector(`[data-cv-rows="${section.id}"]`).append(item);
 }
 fill(cv);form.oninput=changed;
 form.querySelectorAll('[data-cv-add]').forEach(button=>button.onclick=()=>{add(config.sections.find(section=>section.id===button.dataset.cvAdd));changed();});
 async function save(){
  if(busy)return busy;if(!dirty&&revision)return true;if(!form.reportValidity())return false;
  const value=snapshot();form.inert=true;status.textContent='Saving CV…';
  busy=(async()=>{try{const result=await client.rpc('control_center_save_cv',{value,expected_revision:revision});if(result.error)throw Error();if(!isCurrent())return false;revision=result.data;cv=value;dirty=false;status.textContent='CV saved.';return true;}catch{status.textContent='Your CV was not saved. Keep this page open and try again.';return false;}finally{form.inert=false;busy=null;}})();return busy;
 }
 form.onsubmit=event=>{event.preventDefault();save();};
 form.addEventListener('control-center:before-leave',event=>event.detail.waitUntil(dirty?save():Promise.resolve(true)));
 const warn=event=>{if(isCurrent()&&dirty){event.preventDefault();event.returnValue='';}};addEventListener('beforeunload',warn);
 form.querySelector('[data-cv-import]')?.addEventListener('click',async()=>{
  if(dirty&&!confirm('Replace the unsaved CV with the imported profile?'))return;
  const {default:example}=await import('../../../../data/control-center/cv-artan.json');if(!isCurrent())return;fill(normalizeCv(example.content));changed();status.textContent='Imported from Artan.live. Review before saving or publishing.';
 });
 bindExports(host,snapshot,e);
 async function sharing(token){
  const target=host.querySelector('[data-cv-sharing]');target.replaceChildren();host.querySelector('[data-cv-revoke]').hidden=!token;
  host.querySelector('[data-cv-share] span').textContent=token?'Update published CV':'Publish CV link';
  if(!token)return;
  const url=new URL(config.publicOrigin);url.searchParams.set('cv',token);
  const link=document.createElement('a');link.href=url.href;link.textContent='Open public CV';link.target='_blank';link.rel='noopener';const image=document.createElement('img');image.alt='QR code for public CV';image.width=image.height=160;image.src=await QRCode.toDataURL(url.href,{margin:2});target.append(link,image);
 }
 host.querySelector('[data-cv-share]').onclick=async event=>{const button=event.currentTarget;if(!confirm('Publish the CV shown here, including its contact information, to anyone with the link?'))return;button.disabled=true;try{if(!await save())return;const result=await client.rpc('control_center_publish_cv',{expected_revision:revision,publish:true});if(result.error)throw Error();await sharing(result.data);status.textContent='CV published.';}catch{status.textContent='Your CV link could not be published.';}finally{button.disabled=false;}};
 host.querySelector('[data-cv-revoke]').onclick=async()=>{const result=await client.rpc('control_center_publish_cv',{expected_revision:revision,publish:false});if(result.error){status.textContent='The link could not be unpublished.';return;}await sharing(null);status.textContent='Public link removed.';};
 await sharing(saved.data?.share_token);
}
export async function mountPublicCv({root,client,token,e,icon}){
 root.className='control-center-app';root.innerHTML=loading;
 const result=await client.rpc('control_center_public_cv',{token});
 if(result.error||!result.data){root.textContent='This CV is not available.';return;}
 const cv=normalizeCv(result.data);document.title=cv.display_name+' · CV';
 root.innerHTML=`<main class="control-center-cv-public">${toolbar(icon)}${cvDocument(cv,e)}<p role="status" data-cv-status></p>${reader()}</main>`;bindExports(root,()=>cv,e);
}
