import labels from '../../../../../data/control-center/review-records.json' with {type:'json'};
import {bindRecordOptions} from './record-options.js';
import {agreementPdf} from './agreement-pdf.js';
import {printAgreementPdf} from './agreement-pdf-view.js';

// One record at a time; owners retain their forms, permissions and data bindings.
export function bindRecordDirectory({container,host=container,entries,icon}){
 const document=container.ownerDocument,records=new Map(),dialogs=new Set(),urls=new Set();
 for(const entry of entries){
  const row=document.createElement('article'),heading=document.createElement('h3'),open=document.createElement('button'),status=document.createElement('span'),name=document.createElement('span'),meta=document.createElement('p'),date=document.createElement('time'),reference=document.createElement('span');
  row.className='control-center-record-row';Object.assign(row.dataset,entry.node.dataset);row.hidden=entry.node.hidden;
  heading.className='control-center-record-name';open.type='button';open.className='control-center-record-open';open.setAttribute('aria-label',entry.title);open.setAttribute('aria-haspopup','dialog');
  status.className='control-center-review-status';status.dataset.tone=entry.tone||'closed';status.setAttribute('aria-hidden','true');name.textContent=entry.title;open.append(status,name);heading.append(open);
  meta.className='control-center-field-note';date.dateTime=entry.date||'';date.textContent=entry.date?new Date(entry.date).toLocaleString():'';reference.textContent=entry.reference||entry.id;meta.append(date,document.createTextNode(' · '),reference);row.append(heading,meta);
  let focus,pdfPromise;
  const pdfUrl=()=>pdfPromise||(pdfPromise=(async()=>{const bytes=await agreementPdf({envelope:{id:entry.reference||entry.id,status:entry.status||'recorded',created_at:entry.date||new Date().toISOString(),rehearsal:false},version:{version_number:1,terms:{kind:'artist_details_record_v1',title:entry.title,notice:labels.notice,body:entry.text()}},signatures:[],events:[]});const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));urls.add(url);return url;})().catch(error=>{pdfPromise=null;throw error;}));
  const show=()=>{
   entry.node.hidden=false;
   if(!focus){
    entry.node.querySelector(':scope > h3,:scope > header h2')?.remove();
    focus=document.createElement('dialog');focus.className='agreement-focus control-center-record-focus';focus.setAttribute('aria-label',entry.title);
    const header=document.createElement('header'),title=document.createElement('h2'),actions=document.createElement('div'),close=document.createElement('button'),body=document.createElement('div');
    title.textContent=entry.title;actions.className='control-center-contract-actions';close.type='button';close.className='global-close-button';close.setAttribute('aria-label',labels.close);actions.append(close);header.append(title,actions);body.dataset.envelopeContent='';body.append(entry.node);focus.append(header,body);host.append(focus);dialogs.add(focus);window.NeuroartanCloseButtons?.initCloseButtonPrimitive(focus);
    bindRecordOptions({host:focus,before:close,icon,title:labels.options,triggerLabel:labels.more,actions:[
     {label:labels.print,icon:'core/actions/print/print.svg',close:false,run:()=>printAgreementPdf(pdfUrl,entry.title)},
     {label:labels.pdf,icon:'core/actions/download/download.svg',close:false,run:async()=>{const link=document.createElement('a');link.href=await pdfUrl();link.download='review-'+entry.id+'.pdf';link.click();}}
    ]});
    close.onclick=()=>focus.close();focus.addEventListener('close',()=>{if(!document.querySelector('dialog[open]'))open.focus({preventScroll:true});});
   }
   focus.showModal();
  };
  open.onclick=show;entry.node.replaceWith(row);records.set(entry.id,{row,show});
 }
 return {open:id=>records.get(id)?.show(),dispose(){for(const dialog of dialogs)dialog.remove();for(const url of urls)URL.revokeObjectURL(url);}};
}
