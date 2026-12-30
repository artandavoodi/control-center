import config from '../../../../data/control-center/internal-documents.json' with {type:'json'};
import profileConfig from '../../../../data/control-center/cv.json' with {type:'json'};
import signingConfig from '../../../../data/control-center/agreement-rehearsal.json' with {type:'json'};
import {normalizeInternalDocument,internalDocumentLayout,applyInternalDocumentTemplate,detectInternalDocumentTemplate,internalDocumentProfileUrl} from './cv-internal-document-model.js';
import {internalDocumentPdf} from './cv-internal-document-pdf.js';
import {bindCvLogoSource,encodeCvLogo} from './cv-logo.js';
import {verifyAssetOwner} from './cv-asset-library.js';
import {profileAddAction} from './cv-actions.js';
import {bindRecordOptions} from './shared/record-options.js';
import {mountWorkspaceTabs} from './shared/workspace-tabs.js';
import {createSwitchControl} from './shared/switch-control.js';
import {signatureInput} from './shared/agreement-signature.js';
import {renderAgreementPdf,printAgreementPdf} from './shared/agreement-pdf-view.js';
import {showLoading} from './shared/loading-state.js';
import {showSaveConfirmation} from './shared/toast.js';

const bucket='control-center-cv-files';
export function bindInternalDocuments({host,client,user,e,icon,isCurrent,isActive=isCurrent,defaults=()=>({})}){
 const context={host,client,user,isCurrent};let loading=false,offset=0,archived=false;
 const owner=()=>verifyAssetOwner(context);
 const notify=(message,target=host)=>showSaveConfirmation(message,target.closest('dialog[open]')||target.ownerDocument.body);
 async function read(id){await owner();const result=await client.rpc('control_center_internal_document_read',{target:id});if(result.error||!result.data)throw Error('The internal document could not be opened.');await owner();return result.data;}
 function exportSharing(row,entry){
  let generation=0;
  return (menu,feedback)=>{
   const request=++generation,panel=menu.closest('dialog');
   const active=()=>request===generation&&entry.isConnected&&panel?.open&&isActive();
   menu.className='control-center-document-menu';feedback.textContent='';
   for(const button of menu.querySelectorAll('[role=menuitem]'))button.removeAttribute('role');
   // The shared renderer is synchronous and runs before showModal, including at mount.
   queueMicrotask(async()=>{
    if(!active())return;
    try{
     const source=await read(row.id);if(!active())return;
     if(!source.export_file_id||source.export_revision!==source.revision)return;
     const result=await client.from('control_center_cv_files').select('id,account_id,revision,public_visible,asset_kind,mime_type')
      .eq('id',source.export_file_id).eq('account_id',user.id).eq('asset_kind','documents').eq('mime_type','application/pdf').maybeSingle();
     await owner();if(!active())return;
     const file=result.data?{...result.data}:null;
     if(result.error||!file||file.id!==source.export_file_id||file.account_id!==user.id||!Number.isSafeInteger(file.revision)||file.revision<1||typeof file.public_visible!=='boolean')throw Error('The saved PDF could not be loaded. Refresh and try again.');
     const toggle=createSwitchControl({document:entry.ownerDocument,label:'Show on public profile',checked:file.public_visible,onChange:async checked=>{
      if(!active())return false;
      if(checked&&!confirm('Allow this file to be opened publicly when it is linked in a published profile?'))return false;
      const current=await read(row.id);if(!active())return false;
      if(current.export_file_id!==source.export_file_id||current.export_revision!==source.export_revision||current.revision!==source.revision){toggle.row.remove();throw Error('The document changed. Refresh before updating PDF sharing.');}
      const saved=await client.rpc('control_center_set_cv_file_visibility',{target:file.id,visible:checked,expected_revision:file.revision});
      await owner();if(!active())return false;
      if(saved.error)throw Error('Document sharing was not updated. Refresh and try again.');
      file.public_visible=checked;file.revision=saved.data;
      host.closest('.control-center-cv')?.dispatchEvent(new CustomEvent('control-center:library-changed'));
      notify(checked?'Public access allowed for published links.':'Document is private.',panel);
     },onError:error=>{if(active())feedback.textContent=error.message;}});
     menu.append(toggle.row);
    }catch(error){if(active())feedback.textContent=error.message;}
   });
  };
 }
 async function load(append=false){
  if(loading||!isActive())return;loading=true;if(!append)offset=0;const progress=append?null:showLoading(host,'Loading internal documents');
  try{
   await owner();const result=await client.rpc(archived?'control_center_internal_document_archived':'control_center_internal_document_list',{page_offset:offset});if(result.error)throw Error('Internal documents could not be loaded. Try Refresh.');if(!isActive())return;
   progress?.finish();if(!append){host.replaceChildren();archiveControl();}else host.querySelector('[data-internal-more]')?.remove();const rows=result.data||[];offset+=rows.length;
   if(!rows.length&&!offset){const empty=host.ownerDocument.createElement('p');empty.textContent=archived?config.archiveView.empty:config.empty;host.append(empty);}
   host.querySelector('[data-internal-add]')?.remove();
   for(const row of rows){
    const entry=host.ownerDocument.createElement('article');entry.className='control-center-cv-library-entry';entry.dataset.internalDocument=row.id;entry.dataset.exportReady=String(Boolean(row.export_file_id&&row.export_revision===row.revision));entry.innerHTML=`<div>${archived?`<span>${e(row.title)}</span>`:`<button type="button" class="control-center-inline-action" data-internal-edit>${e(row.title)}</button>`}<p class="control-center-field-note"><span class="control-center-internal-document-state" role="img" aria-label="${archived?config.archiveView.status:row.export_file_id&&row.export_revision===row.revision?'Saved PDF':'Draft'}"></span>${e(config.categories.find(item=>item.id===row.category)?.label||'Document')}</p></div><span data-internal-options></span>`;host.append(entry);const edit=entry.querySelector('[data-internal-edit]');if(edit)edit.onclick=()=>openSaved(row).catch(error=>notify(error.message));
    bindRecordOptions({host:entry,before:entry.querySelector('[data-internal-options]'),icon,title:config.title,triggerLabel:'More',actions:archived?[{label:config.archiveView.restore,icon:config.icons.restore,run:async()=>{
     await owner();const result=await client.rpc('control_center_internal_document_restore',{target:row.id,expected_revision:row.revision});await owner();
     if(result.error||result.data!==true){const confirmed=await read(row.id).catch(()=>null);if(confirmed?.revision!==row.revision+1)throw Error(config.archiveView.failed);}
     await load();notify(config.archiveView.restored);
    }}]:[
     {label:config.labels.edit,icon:config.icons.edit,run:()=>openSaved(row)},
     {label:config.labels.preview,icon:config.icons.document,run:()=>openSaved(row,{pdf:true})},
     {label:config.labels.download,icon:config.icons.download,run:async()=>download((await read(row.id)).content)},
     {label:config.labels.print,icon:config.icons.print,run:async()=>{let url;try{await printAgreementPdf(async()=>url=URL.createObjectURL(new Blob([await internalDocumentPdf((await read(row.id)).content)],{type:'application/pdf'})),row.title);}finally{if(url)URL.revokeObjectURL(url);}}},
     {label:config.labels.duplicate,icon:profileConfig.icons.add,run:async()=>{const source=await read(row.id);if(isActive())open({content:{...source.content,title:source.content.title+' copy'},revision:0});}},
     {label:config.labels.archive,icon:config.icons.archive,run:async()=>{if(!confirm(config.labels.archiveConfirm))return;await owner();const result=await client.rpc('control_center_internal_document_archive',{target:row.id,expected_revision:row.revision});if(result.error)throw Error('The document changed. Refresh before archiving it.');await load();}}
    ],renderContent:archived?undefined:exportSharing(row,entry)});entry.querySelector('[data-internal-options]').remove();
   }
   if(rows.length===50){const more=host.ownerDocument.createElement('button');more.type='button';more.className='control-center-inline-action';more.dataset.internalMore='';more.textContent='Load more';more.onclick=()=>load(true);host.append(more);}
   if(!archived){host.insertAdjacentHTML('beforeend',profileAddAction(config.add,'data-internal-add',e));host.querySelector('[data-internal-add]').onclick=()=>{
    // A published link is an available identity choice, not implicit document content.
    const {profileUrl,...content}=defaults()||{};open({content,revision:0});
   };}
  }catch(error){if(isActive()){progress?.finish();host.replaceChildren();archiveControl();const message=host.ownerDocument.createElement('p');message.setAttribute('role','status');message.textContent=error.message;host.append(message);}}
  finally{loading=false;}
 }
 function archiveControl(){const toggle=createSwitchControl({document:host.ownerDocument,label:config.archiveView.label,checked:archived,onChange:async checked=>{if(loading)return false;archived=checked;await load();}});host.prepend(toggle.row);}
 async function openSaved(row,options){const source=await read(row.id);if(isActive())open(source,options);}
 async function download(value){const url=URL.createObjectURL(new Blob([await internalDocumentPdf(normalizeInternalDocument(value))],{type:'application/pdf'})),link=host.ownerDocument.createElement('a');link.href=url;link.download=(value.title||'Document').replace(/[\\/\u0000-\u001f]/g,'').slice(0,180)+'.pdf';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function open(initial={},options={}){
  const document=host.ownerDocument,view=document.defaultView,root=host.closest('.control-center-cv')||host,value=normalizeInternalDocument(initial.content),dialog=document.createElement('dialog');let record={...initial,id:initial.id||crypto.randomUUID()},busy=false,ready=false,signatureReader,previewController,previewGeneration=0,previewFrame,pendingExport,activePanel='content';
  const urls=new Set();dialog.className='agreement-focus control-center-internal-document';dialog.setAttribute('aria-label',config.labels.editor);
  dialog.innerHTML=`<header class="control-center-dialog-header"><h2>${e(value.title||config.labels.editor)}</h2><button type="button" class="global-close-button" aria-label="${e(config.labels.close)}"></button></header><div class="control-center-internal-document-body"><div class="agreement-document-toolbar"><label><input type="checkbox" role="switch" data-internal-pdf>${e(config.labels.pdf)}</label>${['download','print'].map(action=>`<button type="button" class="ui-icon-button ui-hover-tooltip" aria-label="${e(config.labels[action])}" data-label="${e(config.labels[action])}" data-tooltip-position="top" data-internal-${action}>${icon(config.icons[action])}</button>`).join('')}<button type="button" class="ui-button" data-internal-save data-save-state="unchanged">${icon(config.icons.save)}<span>${e(config.labels.save)}</span></button></div><form class="control-center-cv-output" data-internal-form><div data-internal-tabs></div></form><section class="agreement-pdf-preview" data-internal-preview hidden></section></div>`;root.append(dialog);window.NeuroartanCloseButtons?.initCloseButtonPrimitive(dialog);
  const form=dialog.querySelector('form'),saveButton=dialog.querySelector('[data-internal-save]'),pdfToggle=dialog.querySelector('[data-internal-pdf]'),preview=dialog.querySelector('[data-internal-preview]'),panels=new Map(),editor=document.createElement('div');
  editor.className='control-center-internal-document-editor';form.before(editor);editor.append(form,preview);form.dataset.layoutControls='';preview.dataset.layoutPreview='';
  const tabs=mountWorkspaceTabs({host:form.querySelector('[data-internal-tabs]'),id:'internal-'+crypto.randomUUID(),label:config.labels.editor,items:config.tabs,selected:'content',e,icon,onSelect:(id,panel)=>{panels.set(id,panel);activePanel=id;if(ready)syncView();}});
  for(const item of config.tabs)panels.set(item.id,form.querySelector(`[data-workspace-panel="${item.id}"]`));
  for(const field of config.fields){
   const label=document.createElement('div'),heading=document.createElement('div'),caption=document.createElement('label'),input=document.createElement(field.type==='textarea'?'textarea':field.type==='category'?'select':'input');label.dataset.internalField=field.id;heading.className='control-center-internal-field-heading';caption.className='control-center-field-label';caption.textContent=field.label;input.name=field.id;input.id='internal-field-'+crypto.randomUUID();caption.htmlFor=input.id;if(field.type==='category')for(const category of config.categories){const option=document.createElement('option');option.value=category.id;option.textContent=category.label;input.append(option);}else{if(field.type==='textarea')input.rows=field.rows;else input.type=field.type||'text';input.maxLength=config.limits[field.id]||200;}input.required=Boolean(field.required);input.value=value[field.id];heading.append(caption);label.append(heading,input);panels.get(field.tab).append(label);
   const option=config.fieldOptions[field.id];
   if(option){const anchor=document.createElement('span');heading.append(anchor);bindRecordOptions({host:label,before:anchor,icon,title:field.label,triggerLabel:config.fieldOptionLabels.more,renderContent:menu=>{const toggle=createSwitchControl({document,label:config.fieldOptionLabels.showLabel,checked:value[option.flag]===true,onChange:checked=>{value[option.flag]=checked;markChanged();}});menu.append(toggle.row);}});anchor.remove();}
  }
  const contacts=document.createElement('section');contacts.className='control-center-internal-contact-fields';
  for(const field of config.customization.contactFields){const label=document.createElement('label'),caption=document.createElement('span'),input=document.createElement('input');caption.className='control-center-field-label';caption.textContent=field.label;input.name=field.id;input.type=field.type;input.maxLength=config.customization.textLimits[field.id];input.value=value[field.id]||'';label.append(caption,input);contacts.append(label);}
  const contactNote=document.createElement('p');contactNote.className='control-center-field-note';contactNote.textContent=config.customization.contactNote;contacts.append(contactNote);panels.get('header').append(contacts);
  const identityActions=document.createElement('div');identityActions.className='control-center-action-row';
  for(const [kind,label]of [['account',config.profileLink.account],['profile',config.profileLink.use]]){const button=document.createElement('button');button.type='button';button.className='control-center-inline-action';button.textContent=label;if(kind==='profile'){button.innerHTML=icon(profileConfig.icons.share)+`<span>${e(label)}</span>`;button.disabled=!defaults()?.profileUrl;}button.onclick=()=>{const source=defaults()||{},fields=kind==='profile'?['profileUrl']:['sender','signerName','contactEmail','contactPhone'];for(const field of fields)if(typeof source[field]==='string')form.elements[field].value=source[field];syncConditional();markChanged();};identityActions.append(button);}contacts.append(identityActions);
  const profileLinkToggle=createSwitchControl({document,label:config.profileLink.clickable,checked:value.profileLinkClickable!==false,onChange:checked=>{value.profileLinkClickable=checked;markChanged();}});contacts.append(profileLinkToggle.row);
  const logo=document.createElement('section');logo.className='control-center-cv-branding';logo.dataset.branding='logoData';logo.innerHTML=`<h3>${e(config.labels.logo)}</h3><button type="button" class="control-center-inline-action" data-internal-logo>${icon(profileConfig.icons.logo)}${e(config.labels.logo)}</button><img alt="${e(config.labels.logo)}" hidden><button type="button" class="control-center-inline-action" data-internal-logo-remove>${icon(profileConfig.icons.remove)}${e(config.labels.removeLogo)}</button><input type="file" hidden>`;panels.get('header').append(logo);
  bindCvLogoSource({field:logo,choose:logo.querySelector('[data-internal-logo]'),input:logo.querySelector('input'),entry:form,icon,defaultRole:'wordmark',onSelectFile:async(file,selection)=>{value.logo=await encodeCvLogo(file,{role:'wordmark',existing:selection.existing,document});syncConditional();markChanged();}});logo.querySelector('[data-internal-logo-remove]').onclick=()=>{value.logo='';syncConditional();markChanged();};
  const signatureControls=document.createElement('section');signatureControls.innerHTML='<label>Signature<input type="file" name="signature"></label>';panels.get('signature').append(signatureControls);
  signatureReader=signatureInput(form,{client,libraryLabels:signingConfig.signatureLibrary,selectionOnly:true,initialSignature:value.signature,icons:{clear:icon('core/actions/reset/reset.svg'),add:icon(profileConfig.icons.add),edit:icon(profileConfig.optionIcons.layout),save:icon(profileConfig.icons.save),use:icon('core/legal/contracts/signature.svg'),default:icon('core/actions/favorite/favorite.svg'),archive:icon('core/actions/delete/delete.svg')}});
  for(const [field,panel]of [['showDate','header'],['includeSignature','signature']]){const toggle=createSwitchControl({document,label:config.labels[field],checked:value[field],onChange:checked=>{value[field]=checked;syncConditional();markChanged();}});panels.get(panel).prepend(toggle.row);}
  for(const [field,[minimum,maximum]]of Object.entries(config.ranges)){const label=document.createElement('label');label.innerHTML=`<span class="control-center-field-label">${e(config.layoutLabels[field])}</span><div class="control-center-proficiency"><input type="range" class="ui-slider" name="layout:${field}" aria-label="${e(config.layoutLabels[field])}" min="${minimum}" max="${maximum}" step="1" value="${value.layout[field]}"><output>${value.layout[field]} pt</output></div>`;label.dataset.internalLayout=field;panels.get('layout').append(label);}
  for(const field of ['font','headerAlignment','footerAlignment','logoPosition']){const label=document.createElement('label'),select=document.createElement('select'),caption=document.createElement('span');caption.className='control-center-field-label';caption.textContent=config.headerLayout[field]||config.labels[field];select.name='layout:'+field;for(const choice of field==='font'?profileConfig.presentation.fonts:config.alignments){const option=document.createElement('option');option.value=choice.id;option.textContent=choice.label;select.append(option);}select.value=value.layout[field];label.dataset.internalLayout=field;label.append(caption,select);panels.get(field==='logoPosition'?'header':'layout').append(label);}
  for(const [field,panel] of [['headerDivider','header'],['footerDivider','footer']]){const toggle=createSwitchControl({document,label:config.headerLayout[field],checked:value.layout[field],onChange:checked=>{value.layout[field]=checked;markChanged();}});panels.get(panel).append(toggle.row);}
  const numbers=createSwitchControl({document,label:config.labels.pageNumbers,checked:value.layout.pageNumbers,onChange:checked=>{value.layout.pageNumbers=checked;markChanged();}});panels.get('layout').append(numbers.row);
  const derived=internalDocumentLayout(value),customControls=new Map();
  for(const [field,[minimum,maximum]] of Object.entries(config.customization.ranges)){
   const label=document.createElement('label'),unit=config.customization.opacityFields.includes(field)?'%':'pt';label.dataset.internalLayout=field;label.innerHTML=`<span class="control-center-field-label">${e(config.customization.labels[field])}</span><div class="control-center-proficiency"><input type="range" class="ui-slider" name="layout:${field}" aria-label="${e(config.customization.labels[field])}" min="${minimum}" max="${maximum}" step="1" value="${derived[field]}"><output>${derived[field]} ${unit}</output></div>`;panels.get('layout').append(label);customControls.set(field,label.querySelector('input'));
  }
  for(const field of [...config.customization.fonts,...config.customization.alignments,'contactPlacement','profileLinkPlacement']){
   const label=document.createElement('label'),caption=document.createElement('span'),wrapper=document.createElement('span'),select=document.createElement('select');caption.className='control-center-field-label';caption.textContent=config.customization.labels[field];wrapper.className='control-center-select-field';select.name='layout:'+field;const choices=config.customization.fonts.includes(field)?profileConfig.presentation.fonts:field==='contactPlacement'?config.customization.placements:field==='profileLinkPlacement'?config.profileLink.placements:config.alignments;for(const choice of choices){const option=document.createElement('option');option.value=choice.id;option.textContent=choice.label;select.append(option);}select.value=derived[field];label.dataset.internalLayout=field;wrapper.append(select);label.append(caption,wrapper);panels.get('layout').append(label);customControls.set(field,select);
  }
  const layoutGroups=new Map();
  for(const group of config.customization.groups){const fieldset=document.createElement('fieldset'),legend=document.createElement('legend');fieldset.dataset.internalGroup=group.id;legend.textContent=group.label;fieldset.append(legend);for(const field of group.fields){const control=field==='pageNumbers'?numbers.row:form.querySelector(`[data-internal-layout="${field}"]`);if(control)fieldset.append(control);}panels.get('layout').append(fieldset);layoutGroups.set(group.id,fieldset);}
  const templateLabel=document.createElement('label'),templateCaption=document.createElement('span'),templateSelect=document.createElement('select');templateCaption.className='control-center-field-label';templateCaption.textContent=config.templates.label;templateSelect.setAttribute('aria-label',config.templates.label);
  for(const item of [...config.templates.items,{id:'custom',label:config.templates.custom}]){const option=document.createElement('option');option.value=item.id;option.textContent=item.label;option.disabled=item.id==='custom';templateSelect.append(option);}templateLabel.append(templateCaption,templateSelect);panels.get('layout').prepend(templateLabel);
  const refreshTemplate=()=>{templateSelect.value=detectInternalDocumentTemplate(snapshot());};
  templateSelect.oninput=event=>event.stopPropagation();
  templateSelect.onchange=event=>{
   event.stopPropagation();const source=snapshot(),id=templateSelect.value;
   if(detectInternalDocumentTemplate(source)==='custom'&&!view.confirm(config.templates.replace)){refreshTemplate();return;}
   value.layout=normalizeInternalDocument(applyInternalDocumentTemplate(source,id)).layout;
   const effective=internalDocumentLayout(value);
   for(const input of form.querySelectorAll('[name^="layout:"]')){const field=input.name.slice(7);input.value=effective[field];if(input.type==='range')input.nextElementSibling.textContent=input.value+' '+(config.customization.opacityFields.includes(field)?'%':'pt');}
   numbers.set(value.layout.pageNumbers);syncConditional();markChanged();
  };
  function snapshot(){const source={...value,layout:{...value.layout}};for(const field of config.fields)source[field.id]=form.elements[field.id].value;for(const field of Object.keys(config.customization.textLimits))if(Object.hasOwn(value,field)||form.elements[field].value)source[field]=form.elements[field].value;for(const field of [...Object.keys(config.ranges),'font','headerAlignment','footerAlignment','logoPosition'])source.layout[field]=config.ranges[field]?Number(form.elements['layout:'+field].value):form.elements['layout:'+field].value;if(source.includeSignature)source.signature=signatureReader?.prepared()||value.signature;return normalizeInternalDocument(source);}
  let baseline=JSON.stringify(value);
  const dirty=()=>Boolean(pendingExport)||JSON.stringify(snapshot())!==baseline;
  function markChanged(){if(!ready)return;saveButton.dataset.saveState=dirty()?'unsaved':'unchanged';refreshTemplate();dialog.querySelector('h2').textContent=form.elements.title.value.trim()||config.labels.editor;if(previewVisible())schedulePreview();}
  function syncConditional(){const image=logo.querySelector(':scope > img');image.hidden=!value.logo;if(value.logo)image.src=value.logo;else image.removeAttribute('src');logo.querySelector('[data-internal-logo-remove]').hidden=!value.logo;form.querySelector('[data-internal-field=date]').hidden=!value.showDate;form.elements.date.required=value.showDate;signatureControls.hidden=!value.includeSignature;form.querySelector('[data-internal-field=signerName]').hidden=!value.includeSignature;form.querySelector('[data-internal-layout=signatureHeight]').hidden=!value.includeSignature;for(const field of ['logoHeight','logoPosition'])form.querySelector(`[data-internal-layout=${field}]`).hidden=!value.logo;
   layoutGroups.get('date').hidden=!value.showDate;layoutGroups.get('artwork').hidden=!value.logo&&!value.includeSignature;
   const suppliedUrl=form.elements.profileUrl.value.trim();form.elements.profileUrl.setCustomValidity(suppliedUrl&&!internalDocumentProfileUrl(suppliedUrl)?'Use an HTTPS URL without embedded credentials.':'');
   const effective=internalDocumentLayout(snapshot());profileLinkToggle.row.hidden=!suppliedUrl;for(const [field,input] of customControls){if(!Object.hasOwn(value.layout,field)){input.value=effective[field];if(input.type==='range')input.nextElementSibling.textContent=input.value+' '+(config.customization.opacityFields.includes(field)?'%':'pt');}if(field.startsWith('contact')&&field!=='contactPlacement')input.closest('[data-internal-layout]').hidden=effective.contactPlacement==='none'&&effective.profileLinkPlacement==='none';}
  }
  async function current(){await signatureReader.ready;if(!isCurrent()||!dialog.isConnected)throw Error('The document editor was closed.');const source=snapshot();if(source.showDate&&!source.date)throw Error(config.labels.missingDate);if(source.includeSignature){source.signature=await signatureReader();if(!source.signature)throw Error(config.labels.missingSignature);}return source;}
  async function pdfUrl(){const source=await current(),url=URL.createObjectURL(new Blob([await internalDocumentPdf(source)],{type:'application/pdf'}));urls.add(url);return url;}
  const previewVisible=()=>activePanel==='layout'||pdfToggle.checked;
  function cancelPreview(){previewGeneration++;if(previewFrame!==undefined)view.cancelAnimationFrame(previewFrame);previewFrame=undefined;previewController?.abort();preview.removeAttribute('aria-busy');}
  function feedback(message,state){const status=document.createElement('p');status.dataset.internalPreviewFeedback='';status.setAttribute('role','status');status.textContent=message;preview.replaceChildren(status);preview.dataset.renderState=state;preview.removeAttribute('aria-busy');}
  function syncView(){const layout=activePanel==='layout';dialog.dataset.layoutOpen=String(layout);dialog.dataset.activePanel=activePanel;editor.classList.toggle('control-center-cv-layout-editor',layout);form.hidden=pdfToggle.checked&&!layout;preview.hidden=!previewVisible();if(previewVisible())schedulePreview();else{cancelPreview();preview.dataset.renderState='idle';}}
  function schedulePreview(){
   cancelPreview();if(!ready||!dialog.open||!previewVisible())return;
   const generation=previewGeneration;previewFrame=view.requestAnimationFrame(()=>{previewFrame=undefined;void refreshPreview(generation);});
  }
  async function refreshPreview(generation){
   const controller=new AbortController();previewController=controller;const {signal}=controller;
   const currentPreview=()=>generation===previewGeneration&&!signal.aborted&&dialog.open&&previewVisible();
   let url;const position={top:preview.scrollTop,left:preview.scrollLeft};
   try{
    if(!snapshot().body){const required=form.elements.body.cloneNode();required.value='';feedback(config.fields.find(field=>field.id==='body').label+': '+required.validationMessage,'empty');return;}
    preview.dataset.renderState='loading';showLoading(preview,'Loading document');
    const source=await current();if(!currentPreview())return;
    const bytes=await internalDocumentPdf(source);if(!currentPreview())return;
    url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));urls.add(url);
    await renderAgreementPdf(preview,url,{signal});if(!currentPreview())return;
    preview.dataset.renderState='ready';preview.scrollTop=position.top;preview.scrollLeft=position.left;
   }catch(error){if(currentPreview())feedback(error.message,'error');}
   finally{if(url){URL.revokeObjectURL(url);urls.delete(url);}}
  }
  pdfToggle.onchange=syncView;
  function controlChanged(event){const field=event.target.name?.replace(/^layout:/,'');if(customControls.get(field)===event.target)value.layout[field]=event.target.type==='range'?Number(event.target.value):event.target.value;if(event.target.type==='range')event.target.nextElementSibling.textContent=event.target.value+' '+(config.customization.opacityFields.includes(field)?'%':'pt');syncConditional();markChanged();}
  form.addEventListener('input',controlChanged);form.addEventListener('change',controlChanged);form.addEventListener('signaturechange',markChanged);form.onsubmit=event=>{event.preventDefault();save();};
  async function saveSource(source){
   const expected=record.revision||0,result=await client.rpc('control_center_internal_document_save',{target:record.id,value:source,expected_revision:expected});
   if(!result.error&&result.data)return result.data;
   const confirmed=await read(record.id).catch(()=>null);
   if(confirmed?.revision===expected+1&&JSON.stringify(normalizeInternalDocument(confirmed.content))===JSON.stringify(source))return confirmed;
   throw Error(result.error?.code==='40001'?'This document changed elsewhere. Your edit remains open; reopen the saved version before replacing it.':result.error?.code==='22023'?config.errors.sourceRejected:'Your document was not saved. Keep this editor open and try again.');
  }
  async function finishExport(){
   const pending=pendingExport,result=await client.rpc('control_center_internal_document_export',{target:record.id,file_id:pending.id,expected_revision:pending.revision});
   const confirmed=!result.error&&result.data?result.data:await read(record.id).catch(()=>null);
   if(confirmed?.export_file_id!==pending.id||confirmed.export_revision!==pending.revision)throw Error('The PDF could not be linked to this document version. Try Save again.');
   pendingExport=null;
   if(confirmed.revision!==record.revision)throw Object.assign(Error('The PDF was saved, but this document has since changed. Reopen its latest version.'),{exportSaved:true});
   record=confirmed;
  }
  async function save(){
   if(busy)return false;if(!form.checkValidity()){pdfToggle.checked=false;const invalid=form.querySelector(':invalid');tabs.select(invalid?.closest('[data-workspace-panel]')?.dataset.workspacePanel||'content');syncView();form.reportValidity();return false;}busy=true;saveButton.disabled=true;form.inert=true;saveButton.setAttribute('aria-busy','true');let sourceSaved=false,newFile;
   try{
    await owner();if(pendingExport)await finishExport();const source=await current();if(!record.revision||JSON.stringify(source)!==baseline){record=await saveSource(source);baseline=JSON.stringify(source);Object.assign(value,source,{layout:{...source.layout}});}sourceSaved=true;
    if(!record.export_file_id||record.export_revision!==record.revision){
     const blob=new Blob([await internalDocumentPdf(source)],{type:'application/pdf'});if(blob.size>10485760)throw Error('This PDF exceeds the Library size limit.');await owner();const filename=source.title.replace(/[\\/\u0000-\u001f]/g,'').slice(0,170)+' - v'+record.revision+'.pdf';
     const added=await client.from('control_center_cv_files').insert({account_id:user.id,filename,description:source.subject,asset_kind:'documents',category:source.category,mime_type:'application/pdf',byte_size:blob.size}).select('id').single();if(added.error)throw Error('The Library record could not be created.');newFile=added.data.id;await owner();const uploaded=await client.storage.from(bucket).upload(user.id+'/'+newFile,blob,{contentType:'application/pdf',upsert:false});if(uploaded.error)throw Error('The PDF could not be uploaded.');await owner();
     // Keep an uncertain export intact; retries reconcile the same private file.
     pendingExport={id:newFile,revision:record.revision};newFile=null;await finishExport();
    }
    saveButton.dataset.saveState='saved';notify(config.labels.sourceSaved,dialog);host.closest('.control-center-cv')?.dispatchEvent(new CustomEvent('control-center:library-changed'));await load();return true;
   }catch(error){
    if(newFile){try{await owner();await client.storage.from(bucket).remove([user.id+'/'+newFile]);await client.from('control_center_cv_files').delete().eq('id',newFile).eq('account_id',user.id);}catch{}}
    saveButton.dataset.saveState='unsaved';notify(sourceSaved&&!error.exportSaved?config.labels.sourceOnly+' '+error.message:error.message,dialog);return false;
   }finally{busy=false;saveButton.disabled=false;form.inert=false;saveButton.removeAttribute('aria-busy');}
  }
  saveButton.onclick=save;dialog.querySelector('[data-internal-download]').onclick=async()=>{try{await download(await current());}catch(error){notify(error.message,dialog);}};dialog.querySelector('[data-internal-print]').onclick=()=>printAgreementPdf(pdfUrl,form.elements.title.value||'Document').catch(error=>notify(error.message,dialog));
  const requestClose=()=>{if(busy)return;if(dirty()&&!confirm(config.labels.discard))return;cancelPreview();dialog.close();};dialog.querySelector('[aria-label="'+config.labels.close+'"]').onclick=requestClose;dialog.addEventListener('cancel',event=>{event.preventDefault();requestClose();});
  const leaving=event=>{if(dirty()||busy){event.preventDefault();event.returnValue='';}};window.addEventListener('beforeunload',leaving);dialog.addEventListener('close',()=>{cancelPreview();for(const url of urls)URL.revokeObjectURL(url);window.removeEventListener('beforeunload',leaving);dialog.remove();},{once:true});
  syncConditional();refreshTemplate();dialog.showModal();syncView();Promise.resolve(signatureReader.ready).then(()=>{if(!dialog.open)return;ready=true;if(options.pdf)pdfToggle.checked=true;syncView();});
  return {get source(){return snapshot();},get activePanel(){return activePanel;}};
 }
 return {load,open};
}
