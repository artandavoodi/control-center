import config from '../../../../data/control-center/account-signature.json' with {type:'json'};
import signingConfig from '../../../../data/control-center/agreement-rehearsal.json' with {type:'json'};
import {signatureInput} from './shared/agreement-signature.js';

export async function mountAccountSignature({content,client,icon,isCurrent}){
 if(!isCurrent())return;
 const document=content.ownerDocument,section=document.createElement('section'),heading=document.createElement('h2'),notice=document.createElement('p'),form=document.createElement('form'),label=document.createElement('label'),file=document.createElement('input');
 section.className='control-center-profile';section.dataset.accountSignature='';heading.textContent=config.title;notice.className='control-center-field-note';notice.textContent=config.notice;form.className='studio-account';label.textContent=config.field;file.type='file';file.name='signature';label.append(file);form.append(label);section.append(heading,notice,form);content.replaceChildren(section);
 form.addEventListener('submit',event=>event.preventDefault());
 const read=signatureInput(form,{client,selectionOnly:true,libraryLabels:{...signingConfig.signatureLibrary,...config.libraryLabels},icons:Object.fromEntries(Object.entries(config.icons).map(([key,path])=>[key,icon(path)]))});
 await read.ready;
 return read;
}
