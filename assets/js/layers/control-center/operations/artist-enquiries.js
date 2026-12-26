import labels from '../../../../data/control-center/artist-enquiries.json' with {type:'json'};
import {loadMacros,resolveMacros} from './communications.js';
import {bindEnquiryReply} from './enquiry-reply.js';
import {bindRecordDirectory} from './shared/record-directory.js';
import recordLabels from '../../../../data/control-center/review-records.json' with {type:'json'};
import {showSaveConfirmation} from './shared/toast.js';

export function enquiryStatus(status){return labels.statuses[status]||{label:'Unknown status',tone:'closed'};}
export async function mountArtistEnquiries({content,client,staff,workspace,e,icon,action,isCurrent,onSaved,onNavigate}){
 if(workspace.workspace_key!=='artanrecords'){content.textContent='Choose Artanrecords to review submissions.';return;}
 const response=await client.from('artan_artist_enquiries').select('*').order('created_at',{ascending:false}).limit(100);
 if(response.error)throw Error('Public submissions could not be loaded.');if(!isCurrent())return;
 const writable=staff.permissions.includes('tiers.review'),canReadTemplates=staff.permissions.some(permission=>['documents.read','documents.write'].includes(permission));
 let macros=resolveMacros(),macroError='';
 if(canReadTemplates)try{macros=await loadMacros(client,workspace);}catch{macroError='Saved templates could not be loaded. Please try again before preparing a reply.';}
 if(!isCurrent())return;
 const rows=response.data||[],badge=status=>{const state=enquiryStatus(status);return `<span class="control-center-review-status" data-tone="${e(state.tone)}">${e(state.label)}</span>`;};
 const safeLink=value=>{try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;}catch{return null;}};
 let fieldIndex=0,viewRevision=0;
 const field=(key,value)=>{const text=typeof value==='object'?JSON.stringify(value,null,2):String(value??''),title=labels.fields[key]||key.replaceAll('_',' '),id='enquiry-field-'+(++fieldIndex),copy=labels.copyFields.includes(key)&&Boolean(text);return `<div class="control-center-enquiry-field" data-field="${e(key)}">${copy?`<label for="${id}">${e(title)}</label><span class="control-center-enquiry-value"><input id="${id}" readonly value="${e(text)}"><button type="button" class="control-center-enquiry-copy" data-copy-value aria-label="Copy ${e(title)}">${icon('core/actions/copy/copy.svg')}</button></span>`:`<span class="control-center-field-note">${e(title)}</span><p class="control-center-document-body">${e(text||'—')}</p>`}</div>`;};
 const profileFields=row=>{
  const seen=new Map(['artist','listening'].map(key=>[key,new Set(Object.hasOwn(row.payload||{},key)?[row.payload[key]]:[])]));
  const uniqueField=(key,value)=>{const values=seen.get(key);if(values.has(value))return '';values.add(value);return field(key,value);};
  return (row.profiles||[]).map(profile=>{const provider=labels.providers[profile.provider],fields=uniqueField('artist',profile.name)+uniqueField('listening',profile.url),url=safeLink(profile.url);return fields||url?`<section class="control-center-enquiry-profile">${fields}${url?`<a class="control-center-inline-action" href="${e(url)}" target="_blank" rel="noopener noreferrer">${provider?icon(provider.icon):''}Open ${e(provider?.label||'artist')} profile</a>`:''}</section>`:'';}).join('');
 };
 content.innerHTML=`<div class="studio-profile-tabs control-center-enquiry-tabs" role="tablist" aria-label="Submission status">${labels.tabs.map((tab,index)=>`<button type="button" role="tab" id="enquiry-tab-${tab.id}" aria-controls="enquiry-results" aria-selected="${index===0}" tabindex="${index===0?0:-1}" data-enquiry-tab="${tab.id}">${icon(labels.tabIcons[tab.id])}<span>${e(tab.label)}</span>${tab.statuses?` <span>${rows.filter(row=>tab.statuses.includes(row.status)).length}</span>`:''}</button>`).join('')}</div><section id="enquiry-results" role="tabpanel" aria-labelledby="enquiry-tab-under_review" data-enquiry-results></section>`;
 const results=content.querySelector('[data-enquiry-results]');
 results.innerHTML='<p data-enquiry-empty hidden>No submissions in this view.</p><div data-enquiry-list></div><div data-enquiry-history hidden></div>';const list=results.querySelector('[data-enquiry-list]'),historyView=results.querySelector('[data-enquiry-history]');const empty=results.querySelector('[data-enquiry-empty]');let rendered=false,directory,historyDirectory;
 async function draw(tabId){
  const turn=++viewRevision,tab=labels.tabs.find(item=>item.id===tabId);
  content.querySelectorAll('[data-enquiry-tab]').forEach(button=>{const active=button.dataset.enquiryTab===tabId;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;});results.setAttribute('aria-labelledby','enquiry-tab-'+tabId);
  if(tabId==='history'){
   empty.hidden=true;list.hidden=true;historyView.hidden=false;
   if(!staff.permissions.includes('audit.read')){historyView.textContent='Decision history requires the decision-history permission.';return;}
   historyView.textContent='Loading history…';const history=await client.from('control_center_artist_audit').select('id,action,details,created_at').eq('workspace_id',workspace.id).eq('action','enquiry.review').order('created_at',{ascending:false}).limit(200);
   if(!isCurrent()||turn!==viewRevision)return;
   if(history.error){historyView.textContent='Decision history could not be loaded.';return;}
   historyDirectory?.dispose();historyView.innerHTML=(history.data||[]).map(row=>`<article class="control-center-review" data-decision="${e(row.id)}">${badge(row.details?.status)}<p>${e(new Date(row.created_at).toLocaleString())}</p>${field('reference',row.details?.enquiry)}<p class="control-center-document-body">${e(row.details?.note||'')}</p>${row.details?.proposed_tier?`<p>Proposed tier: ${e(row.details.proposed_tier)}</p>`:''}</article>`).join('')||'<p>No recorded decisions yet.</p>';
   historyDirectory=bindRecordDirectory({container:historyView,host:results,icon,entries:(history.data||[]).map(row=>({id:row.id,title:rows.find(item=>item.id===row.details?.enquiry)?.artist_name||recordLabels.decision,reference:row.details?.enquiry||row.id,date:row.created_at,status:row.details?.status,tone:enquiryStatus(row.details?.status).tone,node:historyView.querySelector('[data-decision="'+row.id+'"]'),text:()=>[recordLabels.reference+': '+(row.details?.enquiry||row.id),recordLabels.status+': '+enquiryStatus(row.details?.status).label,recordLabels.note+': '+(row.details?.note||''),recordLabels.tier+': '+(row.details?.proposed_tier||'')].join('\n\n')}))});return;
  }
  empty.hidden=rows.some(row=>tab.statuses.includes(row.status));list.hidden=false;historyView.hidden=true;if(rendered){for(const article of list.querySelectorAll('[data-enquiry]'))article.hidden=!tab.statuses.includes(rows.find(row=>row.id===article.dataset.enquiry).status);return;}
  list.innerHTML=rows.map(row=>`<article class="control-center-review control-center-enquiry" data-enquiry="${e(row.id)}"${tab.statuses.includes(row.status)?'':' hidden'}><header><h2>${e(row.artist_name)}</h2><div class="control-center-action-row">${badge(row.status)}<time>${e(new Date(row.created_at).toLocaleString())}</time></div></header><div class="control-center-enquiry-fields">${field('reference',row.id)}${Object.entries(row.payload||{}).map(([key,value])=>field(key,value)).join('')}</div>${profileFields(row)}${row.decision_note?`<p class="control-center-document-body">${e(row.decision_note)}</p>`:''}${writable&&!['declined','closed'].includes(row.status)?`<form class="control-center-decision-form" data-enquiry-decision="${e(row.id)}"><label>Decision<select name="decision"><option value="under_review">Under review</option><option value="offered">Propose partnership</option><option value="declined">Decline</option><option value="closed">Close</option></select></label><label>Proposed tier<select name="tier"><option value="silver">Silver</option><option value="gold">Gold</option><option value="platinum">Platinum</option></select></label><label class="control-center-decision-note">Review note<textarea name="note" required minlength="10" maxlength="2000"></textarea></label><button type="submit" class="control-center-primary-action">${icon('core/actions/save/save.svg')}Save decision</button><p role="status"></p></form>${row.status==='offered'&&!row.linked_account?`<button type="button" data-link-enquiry="${e(row.id)}">${icon('core/actions/link/link.svg')}Link verified Studio account</button><p role="status" data-link-status></p>`:''}`:''}<div class="control-center-action-row"><button type="button" data-reply-open>${icon('core/communication/communication/communication.svg')}Reply</button>${row.linked_account?'<button type="button" data-open-applications>Review Studio application</button>':''}</div><dialog data-reply-dialog aria-label="Reply to ${e(row.artist_name)}"></dialog></article>`).join('')||'';
  results.querySelectorAll('[data-copy-value]').forEach(button=>{const label=button.getAttribute('aria-label');button.onclick=async()=>{try{await navigator.clipboard.writeText(button.parentElement.querySelector('input').value);if(!isCurrent()||!button.isConnected)return;button.setAttribute('aria-label',label);showSaveConfirmation('Copied!',button.closest('dialog[open]')||content.ownerDocument.body);}catch{if(isCurrent())button.setAttribute('aria-label','Copy unavailable; select the field');}};});
  for(const article of results.querySelectorAll('[data-enquiry]')){
   const row=rows.find(item=>item.id===article.dataset.enquiry),form=article.querySelector('[data-enquiry-decision]');
   if(form){form.elements.decision.value=row.status==='new'?'under_review':row.status;form.elements.tier.value=row.proposed_tier||'silver';}
   bindEnquiryReply({article,row,macros,e,icon,onNavigate,canReadTemplates,error:macroError,client,staff});
   if(row.status==='offered'&&staff.permissions.includes('documents.write')){
    const next=document.createElement('button');next.type='button';next.dataset.inviteApplicant='';
    next.innerHTML=icon('core/actions/send/send.svg')+e(labels.invite);
    next.onclick=()=>onNavigate('agreements','invitations:'+row.id);
    article.querySelector('[data-reply-open]').parentElement.append(next);
   }
  }
  for(const form of results.querySelectorAll('[data-enquiry-decision]'))form.onsubmit=async event=>{event.preventDefault();if(!window.confirm('Save this decision? This does not send an email or approve an agreement.'))return;form.inert=true;try{const saved=await client.rpc('artan_review_enquiry',{enquiry:form.dataset.enquiryDecision,decision:form.elements.decision.value,tier:form.elements.tier.value,note:form.elements.note.value});if(saved.error)throw Error('The decision was not saved. Recheck your permission and the current status.');onNavigate('artist-enquiries',labels.tabs.find(tab=>tab.statuses?.includes(form.elements.decision.value))?.id||'under_review');}catch(error){form.inert=false;form.querySelector('[role=status]').textContent=error.message;}};
  for(const button of results.querySelectorAll('[data-link-enquiry]'))button.onclick=async()=>{if(!window.confirm('Link the Studio account with this verified reply email? Tier approval remains separate.'))return;button.disabled=true;const linked=await client.rpc('artan_link_enquiry',{enquiry:button.dataset.linkEnquiry});if(linked.error){button.disabled=false;button.parentElement.querySelector('[data-link-status]').textContent=linked.error.message;}else onNavigate('artist-enquiries','reviewed');};
  results.querySelectorAll('[data-open-applications]').forEach(button=>button.onclick=()=>onNavigate('applications'));
  directory=bindRecordDirectory({container:list,host:results,icon,entries:rows.map(row=>({id:row.id,title:row.artist_name||recordLabels.submission,reference:row.id,date:row.created_at,status:row.status,tone:enquiryStatus(row.status).tone,node:list.querySelector('[data-enquiry="'+row.id+'"]'),text:()=>[recordLabels.reference+': '+row.id,recordLabels.status+': '+enquiryStatus(row.status).label,...Object.entries(row.payload||{}).map(([key,value])=>(labels.fields[key]||key)+': '+(typeof value==='object'?JSON.stringify(value):String(value??'')))].join('\n\n')}))});
  rendered=true;
 }
 const tabs=[...content.querySelectorAll('[data-enquiry-tab]')];for(const button of tabs){button.onclick=()=>draw(button.dataset.enquiryTab);button.onkeydown=event=>{const index=tabs.indexOf(button),next=event.key==='ArrowRight'?(index+1)%tabs.length:event.key==='ArrowLeft'?(index+tabs.length-1)%tabs.length:event.key==='Home'?0:event.key==='End'?tabs.length-1:null;if(next!==null){event.preventDefault();tabs[next].focus();tabs[next].click();}};}
 const selected=/^submission:([0-9a-f-]{36})$/i.exec(action||'')?.[1],selectedRow=rows.find(row=>row.id===selected);
 await draw(selectedRow?labels.tabs.find(tab=>tab.statuses?.includes(selectedRow.status))?.id||'under_review':labels.tabs.some(tab=>tab.id===action)?action:'under_review');
 if(selectedRow)directory?.open(selectedRow.id);
}
