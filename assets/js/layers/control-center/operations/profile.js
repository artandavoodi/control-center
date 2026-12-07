import {showSaveConfirmation} from './shared/toast.js';
import {updatePersonalIdentity} from './personal-identity.js';
import {profilePhotoMarkup,bindProfilePhoto} from './profile-photo.js';
import {profileEmailMarkup,emailChangeMarkup,bindProfileEmail} from './profile-email.js';
import {monochromeIcon} from './assets.js';
import {countries,phoneCountries,phoneCountryLabel,bindPhoneFields,normalizedPhone} from './shared/identity-fields.js';
export async function mountProfile({content,client,user,staff,e,icon,onReset,isCurrent}){
 const response=await client.from('control_center_profiles').select('first_name,last_name,display_name,phone,location,country_code,date_of_birth').eq('account_id',user.id).maybeSingle();
 if(response.error)throw Error('Your profile could not be loaded. Please try again.');
 if(!isCurrent())return;
 const profile=response.data||{};
 content.innerHTML=`<section class="control-center-profile">${profilePhotoMarkup(icon)}
 <form data-personal-profile><div class="control-center-field-pair"><label>First name<input name="first_name" autocomplete="given-name" maxlength="100" required value="${e(profile.first_name||user.user_metadata?.given_name||'')}"></label><label>Last name<input name="last_name" autocomplete="family-name" maxlength="100" required value="${e(profile.last_name||user.user_metadata?.family_name||'')}"></label></div>
 <label>Display name<input name="display_name" autocomplete="nickname" maxlength="201" value="${e(profile.display_name||staff.display_name||'')}"></label>${profileEmailMarkup(user,e)}<div class="control-center-field-pair"><label>Country code<select name="phone_country" autocomplete="tel-country-code"><option value="">Code</option>${phoneCountries.map(country=>`<option value="${country.code}">${e(phoneCountryLabel(country))}</option>`).join('')}</select></label><label>Phone number<input name="phone" type="tel" autocomplete="tel-national" value="${e(profile.phone||'')}"></label></div><p class="control-center-field-note">Saved contact number. This does not verify your phone.</p><div class="control-center-field-pair"><label>Country or region<select name="country_code" autocomplete="country"><option value="">Select country or region</option>${countries.map(country=>`<option value="${country.code}"${country.code===profile.country_code?' selected':''}>${e(country.flag+' '+country.name)}</option>`).join('')}</select></label><label>Location<input name="location" autocomplete="address-level2" maxlength="200" value="${e(profile.location||'')}"></label></div>
 <details><summary>Additional personal information</summary><label>Date of birth<input name="date_of_birth" type="date" autocomplete="bday" max="${new Date().toISOString().slice(0,10)}" value="${e(profile.date_of_birth||'')}"></label><p>Optional. Visible only to your account, not in the staff directory.</p></details><button type="submit" class="ui-button ui-button--primary">${monochromeIcon('core/actions/save/save.svg')}<span>Save profile</span></button><p role="status" data-profile-status></p></form>
 <section class="control-center-review"><h3>Assigned responsibilities</h3><dl><dt>Level</dt><dd>${e(staff.is_owner?'CEO / Owner':staff.authority_level?.replaceAll('_',' ')||'Staff')}</dd><dt>Department</dt><dd>${e(staff.department||'Not assigned')}</dd><dt>Office</dt><dd>${e(staff.office||'Not assigned')}</dd></dl><p>Assignments and access are managed by your authorized manager.</p></section>
 </section>`;
 const status=content.querySelector('[data-profile-status]');
 bindPhoneFields(content.querySelector('[data-personal-profile]')).sync();
 bindProfilePhoto({content,client,user,isCurrent,status});
 content.querySelector('[data-personal-profile]').addEventListener('submit',async event=>{
  event.preventDefault();const form=event.currentTarget,button=form.querySelector('button[type=submit]');
  const values=Object.fromEntries(new FormData(form));
  try{values.phone=normalizedPhone(values.phone,values.phone_country||undefined);}catch(error){status.textContent=error.message;return;}delete values.phone_country;
  button.disabled=true;status.textContent='Saving…';
  try{const saved=await client.from('control_center_profiles').upsert({...values,date_of_birth:values.date_of_birth||null,account_id:user.id,updated_at:new Date().toISOString()});if(saved.error)throw Error();updatePersonalIdentity({content,staff},values);status.textContent='Profile saved.';showSaveConfirmation('Profile saved.');}catch{status.textContent='Your profile was not saved. Please try again.';}finally{button.disabled=false;}
 });
}
export async function mountAccountSecurity({content,client,user,e,icon,onReset}){
 content.innerHTML=`<section class="control-center-profile">${profileEmailMarkup(user,e,'security-email-status')}<div class="control-center-action-row"><button type="button" class="ui-button" data-profile-reset>${icon('core/identity/password/password.svg')}<span>Send password reset link</span></button></div>${emailChangeMarkup(e)}</section>`;
 bindProfileEmail({content,client,user});
 content.querySelector('[data-profile-reset]').addEventListener('click',onReset);
}
