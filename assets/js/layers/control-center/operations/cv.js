import {'color-primary1' as brandPrimary} from '../../../../../registry/tokens/manifests/core-tokens.generated.json';
import config from '../../../../data/control-center/cv.json';
import {normalizeCv,cvBlocks} from './cv-model.js';
import {bindCvEntryOptions,entryOptions} from './cv-entry-options.js';
import {bindCertificationSkills} from './cv-certification-skills.js';
import {bindExperienceSkills} from './cv-experience-skills.js';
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
import {bindCvLogo,entryLogos} from './cv-logo.js';
import {bindLanguageField} from './profile-languages.js';
import {applyCvPresentation,renderCvLayoutControls,bindCvLayoutEditor,bindCvLinksPresentation} from './cv-layout.js';
import motionConfig from '../../../../data/control-center/cv-motion.json';
import {normalizeCvPresentation} from './cv-presentation.js';
import {cvDocument} from './cv-document.js';
import {mountCvPublicProfile} from './cv-public-profile.js';
import {applyCvProfileTheme} from './cv-theme.js';
import {registerAssetLibrary,assetLibraryContext,synchronizeProfileAssets,retainPhotoAsset} from './cv-asset-library.js';
import {bindCvLinks} from './cv-links.js';
import {showSaveConfirmation} from './shared/toast.js';
import {profileAddAction} from './cv-actions.js';
import {bindProfileDocuments,publicDocumentUrl} from './cv-document-links.js';
import {bindCvEntryDates,readEntryDate} from './cv-entry-dates.js';
import {bindCvContactOverrides} from './cv-contact.js';
import {bindWebsiteIcon} from './cv-website.js';
import {publicProfileLink} from './profile-link.js';
import {mergePortfolioRows} from './portfolio-model.js';
import {openPortfolioProject} from './portfolio-view.js';
import {createPortfolioMediaReader} from './portfolio-media.js';
import portfolioConfig from '../../../../data/control-center/portfolio.json' with {type:'json'};
import {prepareProfileQr} from './profile-qr.js';
import {publicPersonalDetails,personalDetailItems} from './profile-personal.js';
import {profilePdfBlob} from './cv-pdf-output.js';
export {cvDocument} from './cv-document.js';

const loading='<div class="control-center-artist-loading" role="status" aria-label="Loading profile"><span class="ui-loader-circle" aria-hidden="true"></span></div>';
const entryUrls=new WeakMap();
function toolbar(icon,editable=false){
 return `<div class="agreement-document-toolbar"><label><input type="checkbox" role="switch" data-cv-pdf>View as PDF</label><button type="button" class="ui-icon-button ui-hover-tooltip" aria-label="Download PDF" data-label="Download PDF" data-tooltip-position="top" data-cv-download>${icon(config.icons.download)}</button><button type="button" class="ui-icon-button ui-hover-tooltip" aria-label="Print" data-label="Print" data-tooltip-position="top" data-cv-print>${icon(config.icons.print)}</button>${editable?`<button type="button" class="ui-icon-button ui-hover-tooltip" aria-label="Import profile" data-label="Import profile" data-tooltip-position="top" data-cv-import>${icon(config.icons.import)}</button>`:''}</div><section class="agreement-pdf-preview" aria-label="Profile PDF" data-cv-preview hidden></section>`;
}
function bindExports(host,cv,output=async()=>({}),beforeExport=async()=>{}){
 const preview=host.querySelector('[data-cv-preview]'),content=host.querySelector('[data-cv-content]'),toggle=host.querySelector('[data-cv-pdf]'),status=host.querySelector('[data-cv-status]');let url;
 const report=message=>{status.textContent='';showSaveConfirmation(message,host.closest('dialog[open]')||document.body);};
 const pdfUrl=async()=>{await beforeExport();if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(await profilePdfBlob(host,cv(),await output()));return url;};
 toggle.onchange=async()=>{
  if(!toggle.checked){preview.hidden=true;content.hidden=false;return;}
  toggle.disabled=true;content.hidden=true;preview.hidden=false;preview.innerHTML=loading;
  try{await renderAgreementPdf(preview,await pdfUrl());}catch(error){toggle.checked=false;content.hidden=false;preview.hidden=true;report(error.message||'The PDF could not be opened. Please try again.');}finally{toggle.disabled=false;}
 };
 host.querySelector('[data-cv-download]').onclick=async event=>{const button=event.currentTarget;button.disabled=true;try{const a=document.createElement('a');a.href=await pdfUrl();a.download=(cv().display_name||'My')+' Profile.pdf';a.click();}catch(error){report(error.message||'The PDF could not be created.');}finally{button.disabled=false;}};
 host.querySelector('[data-cv-print]').onclick=()=>printAgreementPdf(pdfUrl,'Profile').catch(error=>report(error.message));
 host.querySelector('[data-cv-form]')?.addEventListener('control-center:before-leave',()=>{if(url){URL.revokeObjectURL(url);url=null;}});
 return ()=>{if(url){URL.revokeObjectURL(url);url=null;}};
}
export async function mountCv({content,client,user,staff,e,icon,isCurrent}){
 const editableSections=config.sections.filter(section=>section.id!=='projects');
 const [saved,identity,projects]=await Promise.all([client.from('control_center_cvs').select('content,published_content,revision,share_token,published_at,internal_visible').eq('account_id',user.id).maybeSingle(),client.from('control_center_profiles').select('first_name,last_name,phone,location,date_of_birth,nationality,place_of_birth,personal_visibility').eq('account_id',user.id).maybeSingle(),client.from('control_center_portfolio_projects').select('id,published_content,published_at').eq('account_id',user.id).order('id').limit(portfolioConfig.limits.projects)]);
 if(!isCurrent())return;
 if(saved.error||identity.error||projects.error){content.innerHTML='<p role="status">Your profile could not be loaded. Please try again.</p>';return;}
 const portfolio=(projects.data||[]).filter(row=>row.published_at&&row.published_content).map(row=>({id:row.id,content:row.published_content,published_at:row.published_at}));
 const profile=identity.data||{},cv=normalizeCv({...saved.data?.content,...Object.fromEntries(['first_name','last_name','phone','location'].filter(field=>typeof profile[field]==='string').map(field=>[field,profile[field]]))});
 let publishedAssets=saved.data?.published_content||null;
 let revision=saved.data?.revision||0,dirty=false,busy=null,baseline=null,saveTimer;const draftKey='control-center:profile-draft:'+user.id;
 const legacyName=saved.data?.content?.display_name,reviewName=legacyName&&!saved.data?.content?.first_name&&legacyName!==cv.display_name;
 content.innerHTML=`<section class="control-center-cv control-center-profile">${toolbar(icon,true)}<div data-cv-content>
 ${reviewName?`<p data-cv-identity-note>Identity is supplied by My account.</p>`:''}
 <dialog class="control-center-contract-options" aria-label="Import profile" data-cv-import-panel></dialog>
 <form data-cv-form data-draft-save><div data-cv-section-nav></div><section data-cv-part="personal">${profilePhotoMarkup(icon)}<div class="control-center-field-pair">${config.fields.filter(field=>!config.socialLinks.some(link=>link.id===field.id)).map(field=>config.accountFields.includes(field.id)?`<div class="control-center-cv-identity"><span>${e(field.label)}</span><p data-cv-identity="${e(field.id)}"></p></div>`:`<label>${e(field.label)}<input name="${e(field.id)}" type="${field.type||'text'}" maxlength="${field.maxlength||200}"${field.autocomplete?` autocomplete="${e(field.autocomplete)}"`:''}${field.required?' required':''}></label>`).join('')}</div>
 <label>Profile<textarea name="summary" rows="4" maxlength="5000"></textarea></label></section>
 ${editableSections.map(section=>`<section data-cv-part="${section.id}" class="control-center-cv-section"><div class="control-center-cv-list-head" data-cv-head="${section.id}" hidden><span>${e(section.titleLabel)}</span><span>${e(section.organizationLabel)}</span></div><div data-cv-rows="${section.id}"></div>${profileAddAction(section.addLabel,`data-cv-add="${section.id}"`,e)}</section>`).join('')}
 <section data-cv-part="links" class="control-center-cv-section" data-cv-links></section>
 <section data-cv-part="graphics" class="control-center-cv-output" data-cv-graphics></section>
 <section data-cv-part="sharing" class="control-center-cv-section"><label class="control-center-operation-check"><input type="checkbox" data-profile-internal>Share with internal recruiters</label><p class="control-center-field-note">Only authorized recruiters in your branch can read your saved profile. Public publishing is separate.</p><div class="control-center-action-row"><button type="button" class="ui-button" data-cv-revoke hidden>Unpublish</button></div><div data-cv-sharing></div></section>
 <div class="control-center-action-row control-center-cv-save"><button class="ui-button" type="submit" data-cv-save>${monochromeIcon(config.icons.save)}<span>Save</span></button><button type="button" class="ui-button" data-cv-share>${monochromeIcon(config.icons.share)}<span>Publish profile</span></button></div><p role="status" data-cv-status></p></form></div></section>`;
 const host=content.firstElementChild;host.style.setProperty('--studio-brand-primary1',brandPrimary);const form=host.querySelector('form'),status=host.querySelector('[data-cv-status]');let refreshGraphics=()=>{},refreshLinks=()=>{},refreshMotion=()=>{};
 const portfolioFileUrl=createPortfolioMediaReader({host,client,user,isCurrent});
 const personal=form.querySelector('[data-cv-part=personal] > .control-center-field-pair');for(const field of personalDetailItems(profile)){const row=document.createElement('div'),label=document.createElement('span'),value=document.createElement('p');row.className='control-center-cv-identity';label.textContent=field.label;value.textContent=field.value;row.append(label,value);personal.append(row);}
 form.noValidate=true;
 const parts=[...form.querySelectorAll('[data-cv-part]')],items=[{id:'personal',label:config.personalLabel},...editableSections.map(({id,label})=>({id,label})),{id:'links',label:config.linksLabel},{id:'graphics',label:'Graphics'},{id:'sharing',label:config.sharingLabel}].map(item=>({...item,icon:config.sectionIcons[item.id]}));
 const sections=mountWorkspaceTabs({host:form.querySelector('[data-cv-section-nav]'),id:'cv-section',label:config.sectionsLabel,items,selected:readView('cv-section','personal'),e,icon,onSelect:id=>{writeView('cv-section',id);if(id==='graphics')refreshGraphics();if(id==='links')refreshLinks();}});
 for(const part of parts)form.querySelector(`[data-workspace-panel="${part.dataset.cvPart}"]`).append(part);
 let synchronizeLibrary=async()=>{};
 registerAssetLibrary(host,{host,client,user,isCurrent,synchronize:()=>synchronizeLibrary()});
 const linksEditor=bindCvLinks({host:form.querySelector('[data-cv-links]'),cv,e,icon,changed,status});
 const documents=bindProfileDocuments({host,client,user,initial:cv,changed,e,icon,isCurrent});
 const contacts=bindCvContactOverrides({host:form,initial:cv.contact_overrides,icon,changed:()=>{refreshContactValues();changed();}});
 function refreshContactValues(){const overrides=contacts.read();for(const id of ['email','phone'])form.querySelector(`[data-cv-identity="${id}"]`).textContent=overrides[id]||(id==='email'?user.email:profile[id])||'Not added';}
 const photoReady=bindProfilePhoto({content:host,client,user,isCurrent,status,readOnly:true,allowLayoutEditing:true,onChange:async()=>{changed();await save({notify:false,automatic:true});refreshGraphics();openLayout?.refresh();}});
 function snapshot(){
  const value=Object.fromEntries(new FormData(form));
  value.contact_overrides=contacts.read();
  value.links=linksEditor.read();value.documents=documents.read(form.querySelector('[data-cv-part=personal]'));for(const field of config.socialLinks.filter(field=>!field.dynamicOnly))value[field.id]=value.links.find(link=>link.platform===field.id)?.url||'';for(const field of config.accountFields)value[field]=field==='email'?user.email:profile[field]||'';value.projects=cv.projects;for(const section of editableSections)value[section.id]=[...form.querySelectorAll(`[data-cv-rows="${section.id}"] [data-cv-row]`)].map(row=>({...Object.fromEntries([...row.querySelectorAll('[data-cv-field]')].map(field=>[field.dataset.cvField,entryUrls.has(field)?entryUrls.get(field).read():field.type==='range'?(Object.hasOwn(field.dataset,'originalProficiency')?field.dataset.originalProficiency:field.value+'%'):field.type==='date'?readEntryDate(field):field.value||''])),...entryOptions(row),id:row.dataset.entryId,...(section.id==='experience'&&row.readAppliedSkills?.().length?{skill_ids:row.readAppliedSkills()}:{}),...(section.id==='certifications'?{learned_skills:row.readLearnedSkills?.()||[]}:{}),...(section.id==='skills'?{show_sources:row.dataset.showSources!=='false'}:{}),documents:documents.read(row),logos:entryLogos(row),...(row.dataset.cvWebsiteLogo?{link_logo:row.dataset.cvWebsiteLogo}:{}),...(row.dataset.cvLogo?{logo:row.dataset.cvLogo}:{})}));return normalizeCv(value);
 }
 const saveButton=form.querySelector('button[type=submit]');saveButton.querySelector('span:last-child').textContent='Save';saveButton.setAttribute('aria-label','Save');
 const saveAnnouncement=document.createElement('span');saveAnnouncement.className='sr-only';saveAnnouncement.setAttribute('aria-live','polite');saveButton.after(saveAnnouncement);
 function saveState(state){for(const button of host.querySelectorAll('[data-cv-save]'))button.dataset.saveState=state;saveAnnouncement.textContent={unchanged:'No unsaved changes.',unsaved:'Unsaved changes.',saving:'Saving changes.',saved:'Changes saved.'}[state];}
 saveState('unchanged');
 function fingerprint(){const layouts=output.allPreferences();for(const item of Object.values(layouts))delete item.photoData;return JSON.stringify({...snapshot(),presentation:layouts.pdf,publicPresentation:layouts.public});}
 function rememberDraft(){try{const layouts=output.allPreferences(),value=JSON.stringify({revision,at:Date.now(),content:{...snapshot(),presentation:layouts.pdf,publicPresentation:layouts.public}});if(new TextEncoder().encode(value).length<=config.maxBytes)sessionStorage.setItem(draftKey,value);}catch{}}
 function changed(){clearTimeout(saveTimer);try{dirty=baseline===null||fingerprint()!==baseline;}catch{dirty=true;}saveState(dirty?'unsaved':'unchanged');status.textContent='';host.querySelector('[data-cv-share]')?.removeAttribute('data-publish-state');rememberDraft();saveTimer=setTimeout(()=>{if(isCurrent()&&dirty&&form.checkValidity()&&profile.first_name&&profile.last_name)save({notify:false,automatic:true});},config.autosaveDelay);}
 function add(section,row={}){
  const item=document.createElement('section');item.className='control-center-cv-entry';item.dataset.cvRow='';item.dataset.entryId=row.id||crypto.randomUUID();item.dataset.showSources=String(row.show_sources!==false);
  const fields=[['title',section.titleLabel],...(section.compact?[]:[['organization',section.organizationLabel],['location','Location'],['url','Link'],['start',section.id==='certifications'?'Issued':'From'],['end',section.id==='certifications'?'Expires':'Until']])];
  item.innerHTML=`<div class="control-center-field-pair">${fields.map(([id,label])=>`<label><span data-cv-label>${e(label)}</span><input data-cv-field="${id}" aria-label="${e(label)}" type="${id==='url'?'url':['start','end'].includes(id)?'date':'text'}" value="${e(row[id]||'')}" maxlength="200"></label>`).join('')}</div>${section.compact?'':`<label><span data-cv-label>Details</span><textarea data-cv-field="description" aria-label="Details" rows="3" maxlength="5000">${e(row.description||'')}</textarea></label>`}<button type="button" class="global-close-button" aria-label="Remove ${e(section.titleLabel.toLowerCase())}"></button>`;
  const url=item.querySelector('[data-cv-field="url"]');
  if(url){const wrapper=document.createElement('span'),prefix=document.createElement('span');wrapper.className='ui-url-field';prefix.setAttribute('aria-hidden','true');url.before(wrapper);wrapper.append(prefix,url);url.type='text';url.inputMode='url';const binding=bindUrlField(url);binding.set(row.url||'');entryUrls.set(url,binding);}
  if(section.id==='skills'){
   const title=item.querySelector('[data-cv-field=title]');let previous=title.value.trim();title.addEventListener('input',()=>{const next=title.value.trim();title.setCustomValidity(next?'':'Enter a skill or remove this entry.');if(!next)return;if(previous)for(const certificate of form.querySelectorAll('[data-cv-rows=certifications] > [data-cv-row]'))certificate.replaceLearnedSkill?.(previous,next);previous=next;});
   const label=document.createElement('label'),percentage=/^(100|\d{1,2})%$/.exec(row.organization||'');label.innerHTML=`<span data-cv-label>${e(section.organizationLabel)}</span><div class="control-center-proficiency"><input class="ui-slider" type="range" min="0" max="100" step="5" data-cv-field="organization" aria-label="${e(section.organizationLabel)}" value="${percentage?percentage[1]:0}" data-original-proficiency="${e(row.organization||'')}"><output>${e(row.organization||'Not set')}</output></div>`;const range=label.querySelector('input');range.oninput=()=>{delete range.dataset.originalProficiency;label.querySelector('output').textContent=range.value+'%';};item.querySelector('.control-center-field-pair').append(label);
  }else if(section.id==='languages'){
   const label=document.createElement('label'),numeric=percentageValue(row.organization),level=config.languageScale.find(level=>level.label===row.organization),value=numeric??level?.value??0;
   label.innerHTML=`<span data-cv-label>${e(section.organizationLabel)}</span><div class="control-center-proficiency"><input class="ui-slider" type="range" min="0" max="100" step="25" data-cv-field="organization" aria-label="${e(section.organizationLabel)}" value="${value}" data-original-proficiency="${e(row.organization||'')}"><output>${e(row.organization||'Not set')}</output></div>`;
   const range=label.querySelector('input');range.oninput=()=>{const level=config.languageScale.find(level=>level.value===Number(range.value));range.dataset.originalProficiency=level.value?level.label:'';label.querySelector('output').textContent=level.label;range.setAttribute('aria-valuetext',level.label);};range.setAttribute('aria-valuetext',row.organization||'Not set');item.querySelector('.control-center-field-pair').append(label);
  }
  bindCvEntryDates({entry:item,value:row,section:section.id,changed});
  const rows=form.querySelector(`[data-cv-rows="${section.id}"]`),syncLabels=()=>{form.querySelector(`[data-cv-head="${section.id}"]`).hidden=!section.compact||!rows.children.length;for(const entry of rows.children)for(const label of entry.querySelectorAll('[data-cv-label]'))label.classList.toggle('sr-only',Boolean(section.compact));};
  item.querySelector('button').onclick=()=>{if(section.id==='skills')for(const certificate of form.querySelectorAll('[data-cv-rows=certifications] > [data-cv-row]'))certificate.replaceLearnedSkill?.(item.querySelector('[data-cv-field=title]').value,'');item.remove();syncLabels();if(section.id==='skills')refreshAppliedSkills();changed();};rows.append(item);window.NeuroartanCloseButtons?.initCloseButtonPrimitive(item);bindCvLogo({entry:item,value:row.logo,logos:row.logos,icon,changed,status});if(section.id==='languages')bindLanguageField(item.querySelector('[data-cv-field=title]'),item);if(url)bindWebsiteIcon({entry:item,input:url,read:()=>entryUrls.get(url).read(),initial:row.link_logo,client,changed,isCurrent});documents.bind(item,row.documents);syncLabels();
  const notes=[...item.querySelectorAll('[data-cv-date-note]')];if(notes.length){const dates=document.createElement('span');dates.className='control-center-cv-saved-dates';dates.append(...notes);item.querySelector('.control-center-cv-logo').append(dates);}
  if(section.id==='certifications')bindCertificationSkills({entry:item,value:row,changed,ensureSkill:title=>{if(![...form.querySelectorAll('[data-cv-rows=skills] [data-cv-field=title]')].some(input=>input.value.trim().toLowerCase()===title.toLowerCase()))add(config.sections.find(section=>section.id==='skills'),{title});}});
  if(section.id==='experience')bindExperienceSkills({entry:item,value:row,changed});
  bindCvEntryOptions({entry:item,value:row,section,changed,icon,skillSources:()=>[...form.querySelectorAll('[data-cv-rows=certifications] > [data-cv-row]')].filter(certificate=>certificate.readLearnedSkills?.().some(name=>name.toLowerCase()===item.querySelector('[data-cv-field=title]').value.trim().toLowerCase())).map(certificate=>certificate.querySelector('[data-cv-field=title]').value).filter(Boolean)});
 }
 function fill(value){
  contacts.fill(value.contact_overrides);
  documents.bind(form.querySelector('[data-cv-part=personal]'),value.documents);
  linksEditor.fill(value);
  for(const field of [...config.fields,{id:'summary'}]){if(config.accountFields.includes(field.id)){form.querySelector(`[data-cv-identity="${field.id}"]`).textContent=(field.id==='email'?user.email:profile[field.id])||'Not added';continue;}form.elements[field.id].value=value[field.id]||'';}
  refreshContactValues();
  cv.projects=value.projects||[];for(const section of editableSections){form.querySelector(`[data-cv-rows="${section.id}"]`).replaceChildren();form.querySelector(`[data-cv-head="${section.id}"]`).hidden=true;for(const row of value[section.id])add(section,row);}
  refreshAppliedSkills();
 }
 function refreshAppliedSkills(){for(const entry of form.querySelectorAll('[data-cv-rows=experience] > [data-cv-row]'))entry.refreshAppliedSkills?.();}
 fill(cv);form.oninput=event=>{if(event.target.closest('[data-cv-rows=skills]'))refreshAppliedSkills();changed();};
 form.querySelectorAll('[data-cv-add]').forEach(button=>button.onclick=()=>{add(config.sections.find(section=>section.id===button.dataset.cvAdd));changed();});
 async function checkOwner(){const identity=await client.auth.getUser();if(!isCurrent()||identity.error||identity.data?.user?.id!==user.id)throw Error('Your account changed.');}
 async function save({notify=true,automatic=false}={}){
  await documents.ready;
  if(!isCurrent())return false;
  if(form.querySelector('[data-cv-logo-pending]')){status.textContent='Wait for the logo to finish loading.';return false;}
  if(busy){const result=await busy;return result&&dirty&&!automatic?save({notify,automatic}):result;}if(!form.checkValidity()){const invalid=form.querySelector(':invalid'),pane=invalid?.closest('[data-workspace-panel]');if(pane)sections.select(pane.dataset.workspacePanel);form.reportValidity();return false;}
  let value;try{value=snapshot();}catch(error){status.textContent=error.message;return false;}value.phone=value.phone.replace(/[\s()-]/g,'');
  if(new TextEncoder().encode(JSON.stringify(value)).length>config.maxBytes){status.textContent='This profile is too large to save. Remove unused entries or logos and try again.';return false;}
  if(!value.first_name||!value.last_name){sections.select('personal');status.textContent='Add your first and last name in My account before saving.';return false;}
  for(const section of editableSections)if(value[section.id].some(row=>/^\d{4}-\d{2}-\d{2}$/.test(row.start)&&/^\d{4}-\d{2}-\d{2}$/.test(row.end)&&row.end<row.start)){sections.select(section.id);status.textContent='Choose an end date on or after the start date.';return false;}
  if(value.phone&&!/^\+[1-9]\d{6,14}$/.test(value.phone)){sections.select('personal');status.textContent='Enter a phone number with its country code.';return false;}
  clearTimeout(saveTimer);const requestedFingerprint=fingerprint();if(!automatic)host.inert=true;saveButton.setAttribute('aria-busy','true');saveState('saving');status.textContent='';
  busy=(async()=>{try{await documents.ready;value.presentation=normalizeCvPresentation(await output({publicView:true,channel:'pdf'}));value.publicPresentation=normalizeCvPresentation(await output({publicView:true,channel:'public'}),{channel:'public'});if(new TextEncoder().encode(JSON.stringify(value)).length>config.maxBytes)throw Object.assign(Error('This profile is too large to save. Remove unused entries or logos.'),{code:'CV_TOO_LARGE'});await checkOwner();const result=await client.rpc('control_center_save_cv',{value,expected_revision:revision});if(result.error)throw result.error;if(!isCurrent())return false;revision=result.data;Object.assign(cv,value);host.querySelector('[data-cv-identity-note]')?.remove();baseline=requestedFingerprint;dirty=fingerprint()!==baseline;saveState(dirty?'unsaved':'saved');if(dirty)rememberDraft();else try{sessionStorage.removeItem(draftKey);}catch{}status.textContent='';if(notify)showSaveConfirmation(publicLink?'Changes saved. Update public profile when ready.':'Changes saved.',host.querySelector('dialog[open]')||document.body);return true;}catch(error){dirty=true;rememberDraft();const message=error.code==='CV_TOO_LARGE'?error.message:error.code==='40001'?'Your details changed on another page. Reload before saving this profile.':'Your profile was not saved. Keep this page open and try again.';showSaveConfirmation(message,host.querySelector('dialog[open]')||document.body);status.textContent='';return false;}finally{host.inert=false;saveButton.removeAttribute('aria-busy');if(dirty)saveState('unsaved');busy=null;if(dirty&&!status.textContent&&fingerprint()!==requestedFingerprint)saveTimer=setTimeout(()=>save({notify:false,automatic:true}),config.autosaveDelay);}})();return busy;
 }
 form.onsubmit=event=>{event.preventDefault();save();};
 form.addEventListener('control-center:before-leave',event=>event.detail.waitUntil(dirty?save():Promise.resolve(true)));
 addEventListener('beforeunload',event=>{if(isCurrent()&&dirty){event.preventDefault();event.returnValue='';}});
 bindCvImport({host,current:snapshot,apply:value=>{fill(normalizeCv(value));changed();},e,icon});
 let publicLink=publicProfileLink(saved.data?.share_token,cv.display_name);
 let openLayout;const output=bindCvOutput({host,icon,e,accountId:user.id,photoReady,initial:cv.presentation,initialPublic:cv.publicPresentation,publicUrl:()=>publicLink,onChange:()=>{changed();refreshGraphics();void refreshMotion();if(!form.querySelector('[data-cv-links]').contains(host.ownerDocument.activeElement))refreshLinks();},onEdit:()=>openLayout(),restore:()=>{if(confirm('Discard unsaved profile changes?')){fill(cv);output.update(cv.presentation||{},'pdf');output.update(cv.publicPresentation||cv.presentation||{},'public');baseline=fingerprint();dirty=false;saveState('unchanged');status.textContent='';}}});
 const viewSnapshot=()=>({...snapshot(),...contacts.read(),personal_details:publicPersonalDetails(profile,output.preferences('public')),pdf_personal_details:publicPersonalDetails(profile,output.preferences('pdf'))});
 const pdfSnapshot=()=>{const value=viewSnapshot();return {...value,projects:mergePortfolioRows(value.projects,portfolio,{profileUrl:publicLink}),personal_details:value.pdf_personal_details};};
 refreshLinks=bindCvLinksPresentation({host:form.querySelector('[data-cv-links]'),output,profile:()=>documents.project(viewSnapshot()),e,icon});
 openLayout=bindCvLayoutEditor({host,output,editPortrait:()=>photoReady.edit(),pdfDocument:pdfSnapshot,render:p=>cvDocument({...pdfSnapshot(),presentation:p},e),renderPublic:(target,p)=>mountCvPublicProfile({host:target,cv:{...documents.project(viewSnapshot()),publicPresentation:p},portfolio,portfolioFileUrl,e,icon,documents:false,previewActions:[{label:'View as PDF',icon:config.icons.document,run:()=>host.querySelector('[data-layout-channels] [data-workspace-tab=pdf]').click()},{label:'Download PDF',icon:config.icons.download,run:()=>host.querySelector('[data-cv-download]').click()},{label:'Print',icon:config.icons.print,run:()=>host.querySelector('[data-cv-print]').click()}]}),icon,e,onSave:save,onPublish:publish,isPublished:()=>Boolean(publicLink)});
 const editLayout=document.createElement('button');editLayout.type='button';editLayout.className='ui-icon-button ui-hover-tooltip';editLayout.setAttribute('aria-label','Edit layout');editLayout.dataset.label='Edit layout';editLayout.dataset.tooltipPosition='top';editLayout.innerHTML=icon(config.optionIcons.layout);editLayout.onclick=()=>openLayout();host.querySelector('.agreement-document-toolbar [data-document-options]').before(editLayout);
 const openMotion=bindCvLayoutEditor({host,output,mode:'motion',e,icon,onSave:save,onPublish:publish,isPublished:()=>Boolean(publicLink),renderPublic:(target,p)=>mountCvPublicProfile({host:target,cv:{...documents.project(viewSnapshot()),publicPresentation:p},portfolio,portfolioFileUrl,e,icon,documents:false})});
 refreshMotion=()=>openMotion.refresh();
 const editMotion=document.createElement('button');editMotion.type='button';editMotion.className='ui-icon-button ui-hover-tooltip';editMotion.setAttribute('aria-label',motionConfig.title);editMotion.dataset.label=motionConfig.title;editMotion.dataset.tooltipPosition='top';editMotion.dataset.cvMotion='';editMotion.innerHTML=icon(motionConfig.icon);editMotion.onclick=()=>openMotion();editLayout.before(editMotion);
 const graphics=host.querySelector('[data-cv-graphics]');
 graphics.innerHTML=`<label><span class="sr-only">Graphics format</span><select data-graphics-format aria-label="Graphics format">${config.layoutTabs.map(item=>`<option value="${item.id}">${e(item.label)}</option>`).join('')}</select></label><div data-graphics-controls></div>`;const graphicFormat=graphics.querySelector('[data-graphics-format]');graphicFormat.value=output.channel();const showGraphics=()=>{const id=graphicFormat.value;output.selectChannel(id);refreshGraphics=renderCvLayoutControls(graphics.querySelector('[data-graphics-controls]'),{read:()=>output.preferences(id),update:value=>output.update(value,id),e,icon,channel:()=>id,nameLogoAssets:output.nameLogoAssets,editPortrait:()=>photoReady.edit(),profile:()=>documents.project(viewSnapshot())});};graphicFormat.onchange=showGraphics;showGraphics();
 bindExports(host,pdfSnapshot,()=>output({channel:'pdf'}));try{baseline=fingerprint();}catch{}
 synchronizeLibrary=async()=>{
  const context=assetLibraryContext(host),layouts=output.allPreferences();let retainedPortrait=false;
  await photoReady;if(!isCurrent())return;const image=host.querySelector('[data-profile-photo]');
  if(image&&!image.hidden&&image.naturalWidth&&!/^https:\/\/[^/]+\.googleusercontent\.com\//.test(image.src)){
   const photo=await client.storage.from('control-center-photos').download(user.id+'/photo');if(photo.error)throw Error('Your account photo could not be retained. Try Refresh.');
   await retainPhotoAsset(context,new File([photo.data],'Profile photo.'+(photo.data.type==='image/png'?'png':photo.data.type==='image/webp'?'webp':'jpeg'),{type:photo.data.type}));retainedPortrait=true;
  }
  await synchronizeProfileAssets(context,{...snapshot(),presentation:layouts.pdf,publicPresentation:layouts.public},{portrait:!retainedPortrait});
 };
 const libraryContext=assetLibraryContext(host);libraryContext.readProfile=()=>({...snapshot(),presentation:output.preferences('pdf'),publicPresentation:output.preferences('public')});
 libraryContext.readProfiles=()=>[libraryContext.readProfile(),cv,publishedAssets];
 libraryContext.readAccountPhoto=async()=>{await photoReady;const image=host.querySelector('[data-profile-photo]');if(!image||image.hidden||!image.naturalWidth||/^https:\/\/[^/]+\.googleusercontent\.com\//.test(image.src))return null;const original=await client.storage.from('control-center-photos').download(user.id+'/photo');if(original.error)throw Error('Your current photo could not be checked. Try Refresh.');return original.data;};
 try{const draft=JSON.parse(sessionStorage.getItem(draftKey));if(draft?.revision===revision&&Date.now()-draft.at<86400000&&draft.content){fill(normalizeCv(draft.content));output.update(draft.content.presentation||{},'pdf');output.update(draft.content.publicPresentation||{},'public');changed();showSaveConfirmation('Unsaved changes restored.');}}catch{}
 async function sharing(token){
  publicLink=publicProfileLink(token,snapshot().display_name);
  const target=host.querySelector('[data-cv-sharing]');target.replaceChildren();host.querySelector('[data-cv-revoke]').hidden=!token;
  host.querySelector('[data-cv-share] > span:last-child').textContent=token?'Update public profile':'Publish profile';
  if(!token){publishedAssets=null;return;}
  const url=new URL(publicLink);
  const link=document.createElement('a');link.className='ui-button ui-button--secondary';link.href=url.href;link.textContent='Open public profile';link.target='_blank';link.rel='noopener';const image=document.createElement('img');image.alt='QR code for public profile';image.width=image.height=160;image.src=await QRCode.toDataURL(url.href,{margin:2});target.append(link,image);
 }
 async function publish(){const button=host.querySelector('[data-cv-share]');status.textContent='';if(!confirm('Publish this profile, including its contact information, header and selected photo, to anyone with the link?'))return false;button.disabled=true;try{if(!await save({notify:false}))return false;await checkOwner();const result=await client.rpc('control_center_publish_cv',{expected_revision:revision,publish:true});if(result.error)throw Error();await sharing(result.data);publishedAssets=structuredClone(cv);status.textContent='';button.dataset.publishState='published';showSaveConfirmation('Public profile updated.',host.querySelector('dialog[open]')||document.body);return true;}catch{status.textContent='Your profile link could not be published.';return false;}finally{button.disabled=false;}}
 host.querySelector('[data-cv-share]').onclick=publish;
 const internal=host.querySelector('[data-profile-internal]');let internallyShared=Boolean(saved.data?.internal_visible);internal.checked=internallyShared;internal.onchange=async()=>{const visible=internal.checked;internal.disabled=true;try{if(visible&&!await save())throw Error('Save your profile before sharing it internally.');await checkOwner();const result=await client.rpc('control_center_set_profile_visibility',{visible,expected_revision:revision});if(result.error)throw Error('Sharing was not updated. Try again.');internallyShared=visible;status.textContent='';}catch(error){internal.checked=internallyShared;status.textContent=error.message;}finally{internal.disabled=false;}};
 host.querySelector('[data-cv-revoke]').onclick=async()=>{try{await checkOwner();const result=await client.rpc('control_center_publish_cv',{expected_revision:revision,publish:false});if(result.error)throw result.error;await sharing(null);status.textContent='Public link removed.';}catch{status.textContent='The link could not be unpublished.';}};
 await sharing(saved.data?.share_token);
}
export async function mountPublicCv({root,client,token,e,icon}){
 root.className='control-center-app';root.innerHTML=loading;
 const requestedToken=token,load=()=>client.rpc(requestedToken.length===16?'control_center_public_profile':'control_center_public_cv',requestedToken.length===16?{reference:requestedToken}:{token:requestedToken}),result=await load();
 if(result.error||!result.data){root.textContent='This profile is not available.';return;}
 token=result.data.public_reference||token;let cv=normalizeCv(result.data),portfolio=Array.isArray(result.data.portfolio)?result.data.portfolio:[];document.title=cv.display_name+' · Profile';
 applyCvProfileTheme(cv.publicPresentation);
 if(cv.publicPresentation?.brandLogos?.favicon){const favicon=document.querySelector('link[rel=icon]')||document.createElement('link');favicon.rel='icon';favicon.type='image/png';favicon.href=cv.publicPresentation.brandLogos.favicon;if(!favicon.isConnected)document.head.append(favicon);}
 root.innerHTML=`<main class="control-center-cv-public">${toolbar(icon)}<div data-cv-content>${cvDocument(cv,e)}</div><p role="status" data-cv-status></p></main>`;
 const body=root.querySelector('[data-cv-content]'),tools=root.querySelector('.agreement-document-toolbar'),preview=root.querySelector('[data-cv-preview]');body.removeAttribute('data-cv-content');
 const profile=mountCvPublicProfile({host:body,cv,e,icon,toolbar:tools,portfolio,documentUrl:file=>publicDocumentUrl(token,file)});profile.root.querySelector('[data-public-hero]').after(preview);
 const fontReady=applyCvPresentation(profile.root,{...(cv.publicPresentation||cv.presentation),textColor:undefined,backgroundColor:undefined});
 bindExports(root,()=>({...cv,projects:mergePortfolioRows(cv.projects,portfolio,{profileUrl:publicProfileLink(token,cv.display_name)}),personal_details:cv.pdf_personal_details||{}}),async()=>{const p=normalizeCvPresentation(cv.presentation);return {...p,ring:percentageRingTokens(root),...(p.qr?await prepareProfileQr(publicProfileLink(token,cv.display_name),p.qrColor,p.qrSize):{})};},async()=>{const latest=await load();if(latest.error||!latest.data)throw Error('This profile is no longer available.');cv=normalizeCv(latest.data);portfolio=Array.isArray(latest.data.portfolio)?latest.data.portfolio:[];});
 const toggle=root.querySelector('[data-cv-pdf]'),change=toggle.onchange,webVisibility=new Map();
 toggle.onchange=async event=>{
  profile.options.panel.close();
  if(toggle.checked)for(const surface of profile.root.querySelectorAll('[data-public-hero],.control-center-cv-public-cover,[data-public-links-footer]')){webVisibility.set(surface,surface.hidden);surface.hidden=true;}
  await change(event);
  if(!toggle.checked){for(const [surface,hidden]of webVisibility)surface.hidden=hidden;webVisibility.clear();}
 };
 for(const button of tools.querySelectorAll('button'))button.addEventListener('click',()=>profile.options.panel.close(),{capture:true});await fontReady;
 const requestedProject=new URL(location.href).searchParams.get('project'),project=portfolio.find(row=>row.id===requestedProject);if(project&&!cv.publicPresentation?.hiddenSections?.includes('projects'))openPortfolioProject({host:root,project,fileUrl:id=>publicDocumentUrl(token,{id}),icon,presentation:cv.publicPresentation,readMotion:()=>profile.motion});
}
export {toolbar as profileToolbar,bindExports as bindProfileExports};
