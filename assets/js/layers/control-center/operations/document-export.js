import {agreementPdf} from './shared/agreement-pdf.js';
import {printAgreementPdf} from './shared/agreement-pdf-view.js';

async function draftPdf(record){
 const now=new Date().toISOString();
 return agreementPdf({envelope:{id:record.id,status:'draft',created_at:now,updated_at:now,rehearsal:false},version:{terms:{kind:'agreement_draft_v1',title:record.title,body:record.body}},signatures:[],events:[]});
}
export async function exportDraftPdf(record){
 const bytes=await draftPdf(record);
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),link=document.createElement('a');
 link.href=url;link.download=(record.title.replace(/[^a-z0-9._-]+/gi,'-').slice(0,120)||'agreement')+'-draft.pdf';link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}

export async function printDraft(snapshot){
 let url;
 try{return await printAgreementPdf(async()=>{const record=await snapshot();if(!record)throw Error('Save the draft before printing.');url=URL.createObjectURL(new Blob([await draftPdf(record)],{type:'application/pdf'}));return url;},'Agreement');}
 finally{if(url)URL.revokeObjectURL(url);}
}
