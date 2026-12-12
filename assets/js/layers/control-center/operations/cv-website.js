import {cvLogo,encodeCvLogo} from './cv-logo.js';
const cache=new Map();
export function bindWebsiteIcon({entry,input,read,initial,client,changed,isCurrent}){
 const image=entry.ownerDocument.createElement('img'),label=input.closest('label').querySelector('[data-cv-label]');image.alt='';image.className='control-center-cv-entry-logo';label.classList.add('control-center-field-label');label.prepend(image);let generation=0,previous='';
 const set=value=>{entry.dataset.cvWebsiteLogo=cvLogo(value);image.hidden=!entry.dataset.cvWebsiteLogo;if(!image.hidden)image.src=entry.dataset.cvWebsiteLogo;else image.removeAttribute('src');};set(initial);if(initial)try{previous=new URL(read()).hostname;}catch{}
 input.addEventListener('blur',async()=>{let url;try{url=new URL(read());}catch{set('');return;}if(url.protocol!=='https:')return;if(url.hostname===previous&&entry.dataset.cvWebsiteLogo)return;previous=url.hostname;const id=++generation;set('');changed();
  try{if(!cache.has(url.hostname)){cache.set(url.hostname,(async()=>{const result=await client.functions.invoke('profile-icon',{body:{url:url.origin}});if(result.error||!(result.data instanceof Blob)||!result.data.size)return '';return encodeCvLogo(new File([result.data],'favicon',{type:result.response?.headers.get('X-Icon-Type')||'image/x-icon'}),{allowIcon:true,document:entry.ownerDocument});})());if(cache.size>64)cache.delete(cache.keys().next().value);}const logo=await cache.get(url.hostname);if(logo&&id===generation&&entry.isConnected&&isCurrent()){set(logo);changed();}}catch{cache.delete(url.hostname);}
 });
}
