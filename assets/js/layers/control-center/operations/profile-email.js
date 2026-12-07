import labels from '../../../../data/control-center/email-change.json' with {type:'json'};
import {bindEmailChange} from './shared/email-change.js';

export function profileEmailMarkup(user,e,id='profile-email-status',icon){
 const verified=Boolean(user.email_confirmed_at);
 return `<div class="control-center-contact-row"><label><span class="control-center-email-label">Email <span class="control-center-email-verification" data-verified="${verified}" id="${e(id)}">(<i aria-hidden="true"></i><span data-security-email-status>${verified?'Verified':'Unverified'}</span>)</span></span><input type="email" data-security-email aria-label="Email" aria-describedby="${e(id)}" value="${e(user.email)}" readonly autocomplete="email"></label>${icon?`<button type="button" class="ui-icon-button" data-email-change-open aria-label="${e(labels.open)}">${icon('core/actions/edit/edit.svg')}</button>`:''}</div>`;
}
export function emailChangeMarkup(e){
 return `<form data-email-change hidden><label>${e(labels.newEmail)}<input name="email" type="email" required maxlength="254" autocomplete="email"></label><label>${e(labels.inbox)}<select name="inbox"><option value="current"></option><option value="new"></option></select></label><label>${e(labels.code)}<input name="code" inputmode="numeric" autocomplete="one-time-code"></label><div class="control-center-action-row"><button type="submit" class="ui-button ui-button--primary" data-email-change-request>${e(labels.request)}</button><button type="submit" class="ui-button ui-button--primary" data-email-change-verify>${e(labels.verify)}</button><button type="button" class="ui-button" data-email-change-resend>${e(labels.resend)}</button><button type="button" class="ui-button" data-email-change-cancel>${e(labels.cancel)}</button></div></form><p role="status" data-email-change-status></p>`;
}
export function bindProfileEmail({content,client,user}){
 content.dataset.emailRedirect='/';
 bindEmailChange({root:content,client,owner:user,labels,resolveUser:async client=>{const result=await client.auth.getUser();if(result.error)throw result.error;return result.data?.user;},onSaved:current=>{
  Object.assign(user,current);content.querySelector('[data-security-email-status]').textContent='Verified';content.querySelector('[data-verified]').dataset.verified='true';
  const address=content.closest('[data-control-center-root]')?.querySelector('#control-account-menu header > span');if(address)address.textContent=current.email;
 }});
}
