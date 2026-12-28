import config from '../../../../data/control-center/profile-personal.json' with {type:'json'};
import nationalities from '../../../../data/control-center/nationalities.json' with {type:'json'};
import operations from '../../../../data/control-center/operations.json' with {type:'json'};
import {countries} from './shared/identity-fields.js';
import {bindNationalityPicker} from './shared/nationality-picker.js';
import {projectBirthDetails,birthDetailItem} from './cv-presentation-dates.js';
import {assetUrl} from './assets.js';
export function personalFields(profile,e){
 const nationalityOptions=selected=>countries.map(country=>{
  const display=nationalities.overrides?.[country.code],label=display?.label||country.flag+' '+country.name;
  return `<option value="${country.code}"${country.code===selected?' selected':''}>${e(label)}</option>`;
 }).join('');
 return config.fields.map(field=>`<div class="control-center-field-pair"><label><span data-cv-label>${e(field.label)}</span>${field.type==='country'?`<select name="${field.id}"><option value="">Select nationality</option>${nationalityOptions(profile[field.id])}</select>`:`<input name="${field.id}" type="${field.type}"${field.type==='date'?` max="${new Date().toISOString().slice(0,10)}" autocomplete="bday"`:' maxlength="200"'} value="${e(profile[field.id]||'')}">`}</label><label><span data-cv-label>${e(field.label)} visibility</span><select name="visibility_${field.id}">${config.visibility.map(item=>`<option value="${item.id}"${(profile.personal_visibility?.[field.id]||'private')===item.id?' selected':''}>${e(item.label)}</option>`).join('')}</select></label></div>`).join('');
}
export function bindPersonalFields(form,icon){
 const select=form.querySelector('select[name="nationality"]');if(!select)return;
 const options=[{value:'',label:select.options[0].textContent},...countries.map(country=>{const display=nationalities.overrides?.[country.code];return {value:country.code,label:display?.label||country.name,...display?.icon?{flagSrc:assetUrl('/registry/icons/public/assets/'+display.icon)}:{flagText:country.flag}};})];
 return bindNationalityPicker(select,{options,label:nationalities.label,searchLabel:nationalities.searchLabel,closeLabel:nationalities.closeLabel,emptyLabel:nationalities.emptyLabel,chevron:icon(operations.chrome.chevron),initializeClose:panel=>window.NeuroartanCloseButtons?.initCloseButtonPrimitive(panel)});
}
export function personalValues(values){const personal_visibility={};for(const field of config.fields){personal_visibility[field.id]=values['visibility_'+field.id]||'private';delete values['visibility_'+field.id];}return {...values,personal_visibility,date_of_birth:values.date_of_birth||null};}
export function publicPersonalDetails(profile,presentation={},today){return projectBirthDetails(Object.fromEntries(config.fields.filter(field=>profile.personal_visibility?.[field.id]==='public'&&profile[field.id]).map(field=>[field.id,profile[field.id]])),presentation.dobDisplay,today);}
export function personalDetailItems(value={},presentation={},today){return config.fields.flatMap(field=>{if(field.id==='date_of_birth'){const item=birthDetailItem(value,presentation.dobDisplay,today);return item?[item]:[];}const display=field.id==='nationality'?nationalities.overrides?.[value[field.id]]:null;return value?.[field.id]?[{...field,...(display?{icon:display.icon,preserveColor:true}:{}),value:field.id==='nationality'?display?.label||countries.find(row=>row.code===value[field.id])?.name||value[field.id]:value[field.id]}]:[];});}
export function personalDetailsMarkup(value,e,icon,presentation={},today){
 return personalDetailItems(value,presentation,today).map(field=>{
  const country=field.id==='nationality'&&!nationalities.overrides?.[value[field.id]]?countries.find(row=>row.code===value[field.id]):null;
  const artwork=field.preserveColor?`<img class="ui-nationality-flag" src="${e(assetUrl('/registry/icons/public/assets/'+field.icon))}" alt="">`:country?`<span class="ui-nationality-flag" aria-hidden="true">${country.flag}</span>`:icon(field.icon);
  return `<div class="control-center-inline-action" data-personal-field="${e(field.id)}" aria-label="${e(field.label)}">${artwork}<span>${e(field.value)}</span></div>`;
 }).join('');
}
