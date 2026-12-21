import config from '../../../../data/control-center/profile-personal.json' with {type:'json'};
import {countries} from './shared/identity-fields.js';
import {projectBirthDetails,birthDetailItem} from './cv-presentation-dates.js';
export function personalFields(profile,e){
 return config.fields.map(field=>`<div class="control-center-field-pair"><label><span data-cv-label>${e(field.label)}</span>${field.type==='country'?`<select name="${field.id}"><option value="">Select nationality</option>${countries.map(country=>`<option value="${country.code}"${country.code===profile[field.id]?' selected':''}>${e(country.flag+' '+country.name)}</option>`).join('')}</select>`:`<input name="${field.id}" type="${field.type}"${field.type==='date'?` max="${new Date().toISOString().slice(0,10)}" autocomplete="bday"`:' maxlength="200"'} value="${e(profile[field.id]||'')}">`}</label><label><span data-cv-label>${e(field.label)} visibility</span><select name="visibility_${field.id}">${config.visibility.map(item=>`<option value="${item.id}"${(profile.personal_visibility?.[field.id]||'private')===item.id?' selected':''}>${e(item.label)}</option>`).join('')}</select></label></div>`).join('');
}
export function personalValues(values){const personal_visibility={};for(const field of config.fields){personal_visibility[field.id]=values['visibility_'+field.id]||'private';delete values['visibility_'+field.id];}return {...values,personal_visibility,date_of_birth:values.date_of_birth||null};}
export function publicPersonalDetails(profile,presentation={},today){return projectBirthDetails(Object.fromEntries(config.fields.filter(field=>profile.personal_visibility?.[field.id]==='public'&&profile[field.id]).map(field=>[field.id,profile[field.id]])),presentation.dobDisplay,today);}
export function personalDetailItems(value={},presentation={},today){return config.fields.flatMap(field=>{if(field.id==='date_of_birth'){const item=birthDetailItem(value,presentation.dobDisplay,today);return item?[item]:[];}return value?.[field.id]?[{...field,value:field.id==='nationality'?countries.find(row=>row.code===value[field.id])?.name||value[field.id]:value[field.id]}]:[];});}
export function personalDetailsMarkup(value,e,icon,presentation={},today){
 return personalDetailItems(value,presentation,today).map(field=>{
  const country=field.id==='nationality'?countries.find(row=>row.code===value[field.id]):null;
  const artwork=country?`<span aria-hidden="true">${country.flag}</span>`:field.artworkStatus==='pending'?'<svg class="control-center-operation-icon" aria-hidden="true" data-artwork-status="pending" viewBox="0 0 24 24"><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>':icon(field.icon);
  return `<div class="control-center-inline-action" data-personal-field="${e(field.id)}" aria-label="${e(field.label)}">${artwork}<span>${e(field.value)}</span></div>`;
 }).join('');
}
