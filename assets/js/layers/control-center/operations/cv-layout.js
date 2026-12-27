import config from '../../../../data/control-center/cv.json';
import {mountWorkspaceTabs} from './shared/workspace-tabs.js';
import {bindCvDevicePreview} from './cv-device-preview.js';
import {bindCvBranding} from './cv-branding.js';
import {bindCvColours} from './cv-colours.js';
import {loadCvFonts,cvFonts} from './cv-fonts.js';
import {normalizeCvPresentation,layoutFieldVisible} from './cv-presentation.js';
import {monochromeIcon} from './assets.js';
import {applyCvPreviewTheme} from './cv-theme.js';
import {profilePdfBlob} from './cv-pdf-output.js';
import {renderAgreementPdf} from './shared/agreement-pdf-view.js';
import {showLoading} from './shared/loading-state.js';
import {showSaveConfirmation} from './shared/toast.js';
import {profileNameLogo,usedProfileLogoRoles} from './cv-logo.js';
import {bindSectionOrder} from './cv-section-order.js';
import {bindCvLinksPlacement} from './cv-links-placement.js';
import {dobDisplayField} from './cv-presentation-dates.js';
import {applyProfileLayoutVariables} from './cv-presentation-layout.js';
import {tintLogoData} from './cv-asset-codec.js';
import {renderCvMotionControls} from './cv-motion-controls.js';
const logoPaints=new WeakMap();

export function applyCvPresentation(node,value){
 applyProfileLayoutVariables(node,normalizeCvPresentation(value,{channel:'public'}));
 const sectionSettings=normalizeCvPresentation(value,{channel:'public'});node.dataset.linksDirection=sectionSettings.linksDirection;node.style.setProperty('--cv-links-justify',{left:'flex-start',center:'center',right:'flex-end'}[sectionSettings.linksPosition]);for(const section of config.sections){const panel=node.querySelector(`[data-workspace-panel="${section.id}"]`);if(!panel)continue;const settings={...Object.fromEntries(config.sectionSpacingFields.map(field=>[field.id,field.default])),...sectionSettings.sectionSpacing?.[section.id]};panel.style.paddingBlockStart=settings.before+'px';panel.style.paddingBlockEnd=settings.after+'px';panel.style.setProperty('--cv-entry-gap',settings.entry+'px');panel.style.setProperty('--cv-detail-gap',settings.details+'px');}
 node.dataset.linksPosition=normalizeCvPresentation(value).linksPosition;
 const preferences=normalizeCvPresentation(value);node.dataset.datePosition=preferences.datePosition;node.dataset.metadataPosition=preferences.metadataPosition;node.dataset.languageIcons=String(preferences.languageIcons);node.dataset.entrySeparators=String(preferences.entrySeparators);node.style.setProperty('--cv-entry-gap',preferences.entryGap+'px');node.style.setProperty('--cv-qr-size',preferences.qrSize+'pt');node.style.setProperty('--cv-biography-alignment',preferences.biographyPosition);node.style.setProperty('--cv-biography-scale',preferences.biographyScale/100);node.style.setProperty('--cv-biography-font',cvFonts[preferences.biographyFont].family);node.dataset.qrPosition=preferences.qrPosition;
 const p=normalizeCvPresentation(value);node.style.setProperty('--cv-photo-scale',p.photoScale/100);node.style.setProperty('--cv-headline-scale',p.headlineScale/100);node.style.setProperty('--cv-photo-border-width',p.photoBorderWidth+'px');node.dataset.tabsAlignment=p.tabsAlignment;node.dataset.logoPosition=p.logoPosition||'center';node.dataset.tabsPosition=p.tabsPosition||'top';for(const field of config.publicLayout.effects)node.dataset[field.id]=String(p[field.id]);node.dataset.photoShape=p.photoShape;node.dataset.photoPosition=p.photoPosition;node.style.setProperty('--cv-name-alignment',p.namePosition);node.style.setProperty('--cv-name-scale',p.nameScale/100);node.style.setProperty('--cv-body-scale',p.bodyScale/100);node.style.setProperty('--cv-name-font',cvFonts[p.nameFont].family);node.style.setProperty('--cv-body-font',cvFonts[p.bodyFont].family);
 for(const {id:field,css:token}of config.presentation.colors)if(p[field])node.style.setProperty(token,p[field]);else node.style.removeProperty(token);
 const nameLogo=node.querySelector('.control-center-cv-public-name h1 > img'),source=profileNameLogo(p),paint={};
 const painting=nameLogo&&source?(async()=>{logoPaints.set(nameLogo,paint);const data=await tintLogoData(source,p.logoColor,node.ownerDocument);if(nameLogo.isConnected&&logoPaints.get(nameLogo)===paint)nameLogo.src=data;})():Promise.resolve();
 node.dataset.cvSeparator=String(p.separator);return Promise.all([loadCvFonts([p.nameFont,p.bodyFont,p.biographyFont],node.ownerDocument),painting]);
}
export function renderCvLayoutControls(host,{read,update,e,icon,channel=()=> 'pdf',nameLogoAssets=()=>({}),profile,editPortrait,groups,replayMotion}){
 const selects=[...config.presentation.alignments.map(field=>({...field,options:['left','center','right'].map(id=>({id,label:id[0].toUpperCase()+id.slice(1)})),...(field.id==='qrPosition'?{channels:['pdf']}:{})})),...config.publicLayout.selects.map(field=>({...field,channels:['public']})),...config.entryLayout.selects,
  ...[['nameFont','Name font'],['bodyFont','Body font'],['biographyFont','Biography font']].map(([id,label])=>({id,label,options:config.presentation.fonts})),dobDisplayField,...(config.presentation.selects||[]),{id:'nameLogoRole',label:'Name logo role',options:config.logoRoles},{id:'photoShape',label:'Photo shape',options:[{id:'square',label:'Square'},{id:'circle',label:'Circle'}]},{id:'qrPlacement',label:'QR code placement',channels:['pdf'],options:[{id:'header',label:'Header'},{id:'footer',label:'Footer'}]}];
 const checks=[{id:'photo',label:'Profile photo'},{id:'useNameLogo',label:'Use logo for name'},{id:'qr',label:'QR code in PDF',channels:['pdf']},{id:'separator',label:'Profile divider',channels:['pdf']},{id:'entrySeparators',label:'Entry dividers'},...config.publicLayout.effects.map(field=>({...field,channels:['public']})),...config.entryLayout.effects];
 function field(id){
  const text=config.presentation.textFields.find(field=>field.id===id);if(text)return `<label>${e(text.label)}<input name="${id}" type="text" maxlength="${text.maxLength}"></label>`;
  const select=selects.find(field=>field.id===id);if(select)return `<label>${e(select.label)}<select name="${id}">${select.options.map(option=>`<option value="${option.id}">${e(option.label)}</option>`).join('')}</select>${select.privacyNote?`<span class="control-center-field-note">${e(select.privacyNote)}</span>`:''}</label>`;
  const scale=config.presentation.scales.find(field=>field.id===id);if(scale)return `<label><span data-layout-scale-label="${id}">${e(scale.label)}</span><div class="control-center-proficiency"><input class="ui-slider" name="${id}" aria-label="${e(scale.label)}" type="range" min="${scale.min??75}" max="${scale.max??150}" step="${scale.step??5}"><output></output></div></label>`;
  const check=checks.find(field=>field.id===id);return check?`<label class="control-center-operation-check"><input name="${id}" type="checkbox">${e(check.label)}</label>`:'';
 }
 const restricted=Array.isArray(groups),layoutGroups=[...config.layoutGroups,config.meterLayout],selectedGroups=restricted?layoutGroups.filter(group=>groups.includes(group.id)):layoutGroups;
 const groupMarkup=selectedGroups.map(group=>`<fieldset class="control-center-layout-group" data-layout-group="${group.id}"><legend>${e(group.label)}</legend>${group.fields.includes('publicLinksPlacement')?'<div data-cv-links-placement></div>':''}${group.fields.filter(id=>!['publicLinksPlacement','linksPlacement'].includes(id)).map(field).join('')}</fieldset>`).join('');
 host.innerHTML=restricted?groupMarkup:`<div data-cv-branding></div><div data-section-order></div>${groupMarkup}${config.sections.map(section=>`<fieldset class="control-center-layout-group" data-layout-section="${section.id}"><legend>${e(section.label)}</legend>${config.sectionSpacingFields.filter(field=>!section.compact||field.id!=='details').map(field=>`<label>${e(field.label)}<div class="control-center-proficiency"><input class="ui-slider" name="sectionSpacing:${section.id}:${field.id}" type="range" min="0" max="${config.sectionSpacingLimit}" step="2" aria-label="${e(section.label+': '+field.label)}"><output></output></div></label>`).join('')}</fieldset>`).join('')}<fieldset class="control-center-layout-group"><legend>Colours</legend><div data-cv-colors></div></fieldset>`;
 let fillPalette=()=>{},fillBranding=()=>{},fillPlacement=()=>{};
 let motionControls;
 if(!restricted){const motion=host.ownerDocument.createElement('div');host.append(motion);motionControls=renderCvMotionControls(motion,{read:()=>read().motion,update:motion=>update({...read(),motion}),channel,replay:replayMotion});}
 if(!restricted){bindSectionOrder(host.querySelector('[data-section-order]'),{read,update,channel,e,icon,profile});fillPalette=bindCvColours(host.querySelector('[data-cv-colors]'),{read,update,e,icon,channel});fillBranding=bindCvBranding(host.querySelector('[data-cv-branding]'),{read,update,e,icon,channel});}
 const placement=host.querySelector('[data-cv-links-placement]');if(placement)fillPlacement=bindCvLinksPlacement(placement,{read,update:(value,target)=>{update(value,target);fill();},channel,profile});
 let portraitButton;
 if(editPortrait&&host.querySelector('[data-layout-group=photo]')){portraitButton=host.ownerDocument.createElement('button');portraitButton.type='button';portraitButton.className='control-center-inline-action';portraitButton.dataset.layoutEditPortrait='';portraitButton.innerHTML=icon(config.presentation.photoAction.icon)+`<span>${e(config.presentation.photoAction.label)}</span>`;portraitButton.onclick=()=>Promise.resolve(editPortrait()).catch(error=>showSaveConfirmation(error.message,host.closest('dialog')||host));host.querySelector('[data-layout-group=photo]').append(portraitButton);}
 if(!restricted){host.querySelector('[data-branding=headerData]').insertAdjacentHTML('beforeend',config.publicLayout.effects.map(item=>field(item.id)).join(''));host.querySelector('[data-branding=logoData]').insertAdjacentHTML('beforeend',field('logoPosition'));}
 function fill(){
  const p=read(),visibility={...p,hasStandaloneLogo:Boolean(p.logoData&&p.logoData!==profileNameLogo(p)),usedLogoRoles:profile?usedProfileLogoRoles(profile(),p):[p.entryLogoRole,...(p.logoData?[p.brandLogoRole]:[])]};for(const input of host.querySelectorAll('input,select')){
   if(input.name?.startsWith('sectionSpacing:')){const [,section,id]=input.name.split(':'),field=config.sectionSpacingFields.find(item=>item.id===id);input.value=p.sectionSpacing?.[section]?.[id]??(id==='before'&&channel()==='pdf'?p.sectionGap:id==='entry'?p.entryGap:field.default);input.nextElementSibling.textContent=input.value+(channel()==='pdf'?' pt':' px');continue;}
   if(!input.name||input.closest('[data-cv-links-placement],[data-cv-motion-controls]'))continue;if(input.type==='checkbox')input.checked=p[input.name];else input.value=p[input.name]??config.presentation.scales.find(field=>field.id===input.name)?.default??input.options?.[0]?.value??'';
   const definition=[...selects,...checks,...config.presentation.scales,...config.presentation.textFields].find(field=>field.id===input.name),visible=layoutFieldVisible(definition,visibility,channel());input.closest('label').hidden=!visible;input.disabled=!visible;
   if(input.name==='nameLogoRole'){const assets={...nameLogoAssets(),...p.brandLogos};for(const option of input.options)option.disabled=!assets[option.value]&&!(option.value===p.brandLogoRole&&p.logoData);}
   if(definition?.logoLabel){const label=p.useNameLogo?definition.logoLabel:definition.label;host.querySelector(`[data-layout-scale-label="${input.name}"]`).textContent=label;input.setAttribute('aria-label',label);}
   if(input.type==='range')input.nextElementSibling.textContent=definition?.defaultToken&&!Number.isFinite(p[input.name])?'Shared spacing':formatScale(input);
  }
  for(const group of host.querySelectorAll('[data-layout-group]'))group.hidden=![...group.querySelectorAll('label')].some(label=>!label.hidden);
  if(portraitButton)portraitButton.hidden=!p.photo;
  fillPalette();fillBranding();fillPlacement();if(!host.querySelector('[data-cv-motion-controls]')?.contains(host.ownerDocument.activeElement))motionControls?.refresh();
 }
 function formatScale(input){const field=config.presentation.scales.find(item=>item.id===input.name);return field?.measurement==='distance'||['qrSize','entryGap','sectionGap','separatorGap','photoBorderWidth','identityGap','headlineGap'].includes(field?.id)?input.value+' '+(channel()==='public'?'px':field.unit):field?.unit?(Number(input.value)/100*(channel()==='public'?16:field.base)).toFixed(1)+' '+(channel()==='public'?'px':field.unit):input.value+'%';}
 fill();host.oninput=event=>{
  const input=event.target;if(!input.name||input.closest('[data-cv-links-placement],[data-cv-motion-controls]'))return;
  if(input.name.startsWith('sectionSpacing:')){const [,section,id]=input.name.split(':'),current=read();input.nextElementSibling.textContent=input.value+(channel()==='pdf'?' pt':' px');update({...current,sectionSpacing:{...current.sectionSpacing,[section]:{...current.sectionSpacing?.[section],[id]:Number(input.value)}}});return;}
  const value={...read(),[input.name]:input.type==='checkbox'?input.checked:input.type==='range'?Number(input.value):input.value};
  if(['useNameLogo','nameLogoRole'].includes(input.name)&&value.useNameLogo){
   value.brandLogos={...nameLogoAssets(),...value.brandLogos};
   const available=profileNameLogo(value)?value.nameLogoRole:input.name==='useNameLogo'?config.logoRoles.find(role=>value.brandLogos?.[role.id]||(role.id===value.brandLogoRole&&value.logoData))?.id:null;
   if(!available){input.checked=false;fill();showSaveConfirmation('Add a logo before using it for your name.',host.closest('dialog')||host);return;}
   value.nameLogoRole=available;if(!value.logoData)value.brandLogoRole=available;
  }
  if(input.type==='range')input.nextElementSibling.textContent=formatScale(input);update(value);
 };
 host.addEventListener('input',event=>{if(event.target.name&&event.target.type!=='range'&&!event.target.closest('[data-cv-links-placement],[data-cv-motion-controls]'))fill();});
 return fill;
}
export function bindCvLinksPresentation({host,output,profile,e,icon}){
 const document=host.ownerDocument,section=document.createElement('section'),channels=document.createElement('div'),controls=document.createElement('div');section.dataset.cvLinksPresentation='';section.className='control-center-cv-output';controls.className='control-center-cv-output';controls.dataset.cvLinksControls='';section.append(channels,controls);host.prepend(section);
 const fill=renderCvLayoutControls(controls,{read:output.preferences,update:output.update,channel:output.channel,profile:typeof profile==='function'?profile:profile?()=>profile:undefined,e,icon,groups:['links','interaction']});
 const tabs=mountWorkspaceTabs({host:channels,id:'cv-links-'+crypto.randomUUID(),label:config.linksLabel,items:config.layoutTabs,selected:output.channel(),panelTarget:controls,e,icon,onSelect:id=>{output.selectChannel(id);fill();}});
 return ()=>tabs.select(output.channel());
}
export function bindCvMotionTab({host,output,renderPublic,e,icon}){
 const document=host.ownerDocument;
 host.innerHTML='<div class="control-center-cv-layout-editor control-center-motion-editor"><section class="control-center-cv-output" data-layout-controls data-motion-controls></section><section class="control-center-cv-output control-center-motion-preview-pane"><div class="control-center-contract-actions" data-motion-devices></div><div data-motion-preview></div><p role="status" data-motion-status></p></section></div>';
 const controls=host.querySelector('[data-motion-controls]'),preview=host.querySelector('[data-motion-preview]'),status=host.querySelector('[data-motion-status]'),devicePreview=bindCvDevicePreview({controls:host.querySelector('[data-motion-devices]'),host:preview,e,icon});
 let generation=0,profile;
 const motion=renderCvMotionControls(controls,{read:()=>output.preferences('public').motion,update:motion=>{output.update({...output.preferences('public'),motion},'public');},replay:section=>profile?.motion?.replay(section)});
 const refresh=async()=>{
  if(!controls.contains(document.activeElement))motion.refresh();
  if(host.closest('[hidden]')||!host.isConnected)return;
  const id=++generation;preview.dataset.renderState='loading';
  try{
   const p=await output({publicView:true,preview:true,channel:'public'});if(id!==generation||!host.isConnected)return;
   const target=await devicePreview();if(id!==generation||!host.isConnected)return;
   applyCvPreviewTheme(target.ownerDocument,p);profile=renderPublic(target,p);await applyCvPresentation(profile.root,{...p,textColor:undefined,backgroundColor:undefined});
   if(id===generation){preview.dataset.renderState='ready';status.textContent='';}
  }catch(error){if(id===generation){preview.dataset.renderState='error';status.textContent=error.message||'The motion preview could not be opened.';}}
 };
 void refresh();return refresh;
}
export function bindCvLayoutEditor({host,output,render,renderPublic,pdfDocument,icon,e,onSave,onPublish,isPublished=()=>false,editPortrait}){
 const panel=document.createElement('dialog');panel.className='agreement-focus control-center-cv-layout-dialog';panel.setAttribute('aria-label','Edit profile layout');panel.innerHTML='<header class="control-center-dialog-header"><div data-layout-channels></div><div class="control-center-contract-actions"><div class="control-center-contract-actions" data-layout-devices></div><button type="button" class="ui-button" data-cv-save data-layout-save>Save</button><button type="button" class="global-close-button" aria-label="Close layout editor"></button></div></header><div class="control-center-cv-layout-editor"><section class="control-center-cv-output" data-layout-controls></section><div data-layout-preview></div></div><p role="status" data-layout-status></p>';host.append(panel);window.NeuroartanCloseButtons?.initCloseButtonPrimitive(panel);panel.querySelector('[aria-label="Close layout editor"]').onclick=()=>panel.close();
 if(onPublish){const button=document.createElement('button');button.type='button';button.className='ui-button';button.dataset.layoutPublish='';button.innerHTML=monochromeIcon(config.icons.share)+'<span>Publish</span>';button.onclick=async()=>{button.disabled=true;panel.inert=true;button.setAttribute('aria-busy','true');try{if(await onPublish()){button.dataset.publishState='published';syncPublicationActions();status.textContent='';}else{const source=host.querySelector('[data-cv-status]');if(source.textContent)showSaveConfirmation(source.textContent,panel);source.textContent='';status.textContent='';}}finally{button.disabled=false;panel.inert=false;button.removeAttribute('aria-busy');}};panel.querySelector('[data-layout-save]').before(button);}
 const preview=panel.querySelector('[data-layout-preview]'),status=panel.querySelector('[data-layout-status]');let generation=0,renderController,publicProfile;const devices=panel.querySelector('[data-layout-devices]'),devicePreview=bindCvDevicePreview({controls:devices,host:preview,icon,e});
 panel.addEventListener('close',()=>{generation++;renderController?.abort();publicProfile?.motion?.destroy();});
 async function refresh(){
  renderController?.abort();const controller=new AbortController();renderController=controller;const {signal}=controller,targetChannel=output.channel();
  const id=++generation;preview.dataset.renderState='loading';let loading;const publishedButton=panel.querySelector('[data-layout-publish]');if(publishedButton)delete publishedButton.dataset.publishState;
  try{
   devices.hidden=output.channel()!=='public';preview.classList.toggle('studio-editor-canvas',output.channel()==='public');preview.classList.toggle('agreement-pdf-preview',output.channel()==='pdf');
   if(output.channel()==='pdf')loading=showLoading(preview,'Loading document');
   const p=await output({publicView:targetChannel==='public',preview:true,channel:targetChannel});if(id!==generation||!panel.open||signal.aborted)return;
   if(targetChannel==='public'){const target=await devicePreview();if(id!==generation||!panel.open||signal.aborted)return;const position={x:target.ownerDocument.defaultView.scrollX,y:target.ownerDocument.defaultView.scrollY};applyCvPreviewTheme(target.ownerDocument,p);publicProfile=renderPublic(target,p);await applyCvPresentation(target.firstElementChild,{...p,textColor:undefined,backgroundColor:undefined});if(id!==generation||!panel.open||signal.aborted)return;target.ownerDocument.defaultView.scrollTo(position.x,position.y);}
   else if(pdfDocument){const blob=await profilePdfBlob(host,pdfDocument(),p);if(id!==generation||!panel.open||signal.aborted)return;const url=URL.createObjectURL(blob);try{await renderAgreementPdf(preview,url,{signal});}finally{URL.revokeObjectURL(url);}}
   else{preview.innerHTML=render(p);await applyCvPresentation(preview.firstElementChild,p);}if(id===generation&&panel.open&&!signal.aborted){preview.dataset.renderState='ready';status.textContent='';}
  }catch(error){if(id===generation&&panel.open&&!signal.aborted){preview.dataset.renderState='error';loading?.fail(error.message);status.textContent='';}}
 }
 const fill=renderCvLayoutControls(panel.querySelector('[data-layout-controls]'),{read:output.preferences,update:(value,target=output.channel())=>{output.update(value,target);refresh();},e,icon,channel:output.channel,nameLogoAssets:output.nameLogoAssets,profile:pdfDocument,editPortrait,replayMotion:section=>publicProfile?.motion?.replay(section)});
 const formats=mountWorkspaceTabs({host:panel.querySelector('[data-layout-channels]'),id:'cv-layout-format',label:'Layout format',items:config.layoutTabs,selected:output.channel(),panelTarget:preview,e,icon,onSelect:id=>{output.selectChannel(id);fill();if(panel.open)refresh();}});
 panel.querySelector('[data-layout-save]').onclick=async()=>{if(panel.querySelector('[data-cv-logo-pending]')){showSaveConfirmation('Wait for the image to finish loading.',panel);return;}if(![...panel.querySelectorAll('input,select')].every(input=>input.checkValidity()))return;panel.inert=true;try{const saved=await (isPublished()&&onPublish?onPublish():onSave()),source=host.querySelector('[data-cv-status]');if(saved)syncPublicationActions();if(!saved&&source.textContent){showSaveConfirmation(source.textContent,panel);source.textContent='';}status.textContent='';}finally{panel.inert=false;}};
 function syncPublicationActions(){const save=panel.querySelector('[data-layout-save]');save.textContent=isPublished()?'Save and update public profile':'Save';const publish=panel.querySelector('[data-layout-publish]');if(publish)publish.hidden=isPublished();}
 const open=()=>{formats.select(output.channel());fill();syncPublicationActions();panel.querySelector('[data-layout-save]').dataset.saveState=host.querySelector('form [data-cv-save]').dataset.saveState;panel.showModal();refresh();};
 open.refresh=()=>{fill();if(panel.open)refresh();};return open;
}
