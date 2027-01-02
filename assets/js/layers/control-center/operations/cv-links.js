import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {normalizeProfileUrl} from './shared/url-field.js';
import {bindCvLogo,logoAssets,entryLogos,selectedLogo} from './cv-logo.js';
import {profileAddAction} from './cv-actions.js';
import {bindCvEntryOptions,entryOptions} from './cv-entry-options.js';

export function cvLinks(cv,{visibleOnly=false}={}){
 const dynamic=Array.isArray(cv.links)?cv.links:[],values=[...dynamic,...config.socialLinks.filter(field=>cv[field.id]&&!dynamic.some(row=>row?.platform===field.id)).map(field=>({platform:field.id,label:field.label,url:cv[field.id]}))],seen=new Set();
 return values.filter(row=>row&&typeof row==='object'&&(!visibleOnly||row.visible!==false)).flatMap(row=>{const platform=config.socialLinks.find(field=>field.id===row.platform);let url;try{url=normalizeProfileUrl(row.url,platform);}catch{return [];}if(!url||seen.has(url))return [];seen.add(url);return [{platform:platform?.id||'website',label:String(row.label||platform?.label||'Website').slice(0,100),url,visible:row.visible!==false,...(Object.keys(logoAssets(row.logos)).length?{logos:logoAssets(row.logos)}:{}),...(selectedLogo(row)?{logo:selectedLogo(row)}:{})}];});
}
export function bindCvLinks({host,cv,e,icon,changed,status}){
 host.innerHTML=`<div class="control-center-cv-links" data-cv-link-rows></div>${profileAddAction('Add link','data-cv-add-link',e)}`;const rows=host.querySelector('[data-cv-link-rows]');
 function add(value={}){
  if(rows.children.length>=50)return;
  const row=document.createElement('section');row.className='control-center-cv-link-row';row.dataset.cvLink='';row.innerHTML=`<div class="control-center-field-pair"><label><span>Platform</span><select data-link-platform>${config.socialLinks.map(field=>`<option value="${field.id}">${e(field.label)}</option>`).join('')}</select></label><label><span>Label</span><input data-link-label maxlength="100" aria-label="Link label"></label></div><label><span data-link-name>Website</span><span class="ui-url-field"><span data-link-prefix aria-hidden="true">https://</span><input type="text" inputmode="url" autocomplete="url" data-link-value maxlength="500" aria-label="Link address"></span></label><button type="button" class="global-close-button" aria-label="Remove link"></button>`;
  const platform=row.querySelector('select'),label=row.querySelector('[data-link-label]'),input=row.querySelector('[data-link-value]'),prefix=row.querySelector('[data-link-prefix]');platform.value=value.platform||'website';label.value=value.label||'';
  const definition=()=>config.socialLinks.find(field=>field.id===platform.value)||config.socialLinks[0];
  function display(url=''){
   const field=definition(),base=field.base?new URL(field.handlePrefix||'',field.base):null;
   prefix.textContent=base?base.hostname.replace(/^www\./,'')+base.pathname:'https://';input.value=url;
   if(base&&url){try{const parsed=new URL(url),suffix=parsed.pathname.slice(base.pathname.length);if(parsed.origin===base.origin&&parsed.pathname.startsWith(base.pathname)&&!suffix.replace(/\/$/,'').includes('/'))input.value=suffix+parsed.search+parsed.hash;}catch{}}
   else {prefix.textContent=/^http:\/\//i.test(url)?'http://':'https://';input.value=url.replace(/^https?:\/\//i,'');}
   row.querySelector('[data-link-name]').className='control-center-field-label';row.querySelector('[data-link-name]').innerHTML=icon(field.icon)+e(field.label);input.setAttribute('aria-label',field.label);if(!label.value)label.value=field.label;validate();
  }
  function read(){const field=definition(),raw=input.value.trim();if(!raw)return '';const url=normalizeProfileUrl(raw,field,prefix.textContent==='http://'?'http':'https');if(field.base&&new URL(url).hostname.replace(/^www\./,'')!==new URL(field.base).hostname.replace(/^www\./,''))throw Error('Use the selected platform link or username.');return url;}
  function validate(){try{read();input.setCustomValidity('');}catch(error){input.setCustomValidity(error.message);}}
  platform.onchange=()=>{const previous=input.value;label.value=definition().label;display(previous);changed();};input.oninput=validate;input.onblur=()=>{try{display(read());}catch{validate();}};
  row.querySelector('[aria-label="Remove link"]').onclick=()=>{row.remove();host.querySelector('[data-cv-add-link]').disabled=false;changed();};rows.append(row);host.querySelector('[data-cv-add-link]').disabled=rows.children.length>=50;window.NeuroartanCloseButtons?.initCloseButtonPrimitive(row);bindCvLogo({entry:row,value:value.logo,logos:value.logos,icon,changed,status});bindCvEntryOptions({entry:row,value,section:{id:'links',titleLabel:'Link',organizationLabel:'Platform'},changed,icon});row.read=()=>({visible:entryOptions(row).visible,platform:platform.value,label:label.value.trim()||definition().label,url:read(),logos:entryLogos(row),...(row.dataset.cvLogo?{logo:row.dataset.cvLogo}:{})});display(value.url||'');
 }
 const fill=value=>{rows.replaceChildren();host.querySelector('[data-cv-add-link]').disabled=false;for(const link of cvLinks(value))add(link);};fill(cv);host.querySelector('[data-cv-add-link]').onclick=()=>{add();changed();};
 return {fill,read:()=>[...rows.children].map(row=>row.read()).filter(row=>row.url)};
}
