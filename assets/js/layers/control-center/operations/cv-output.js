import {bindRecordOptions} from './shared/record-options.js';
import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {normalizeCvPresentation} from './cv-presentation.js';
import {prepareProfileQr} from './profile-qr.js';

export function encodeCvPortrait(canvas,{channel='pdf'}={}){
 for(const quality of config.portraitExport[channel].qualities){const data=canvas.toDataURL('image/jpeg',quality);if(normalizeCvPresentation({photoData:data},{channel}).photoData)return data;}
 throw Error('Your profile photo could not be prepared. Choose a simpler photo in My account.');
}
export function prepareCvPortrait(image,document,{channel='pdf'}={}){
 const canvas=document.createElement('canvas'),context=canvas.getContext('2d'),side=Math.min(image.naturalWidth,image.naturalHeight);
 for(const edge of config.portraitExport[channel].edges){
  const scale=Math.min(1,edge/Math.max(image.naturalWidth,image.naturalHeight));
  canvas.width=channel==='public'?Math.round(image.naturalWidth*scale):Math.min(side,edge);canvas.height=channel==='public'?Math.round(image.naturalHeight*scale):canvas.width;
  if(channel==='public')context.drawImage(image,0,0,canvas.width,canvas.height);else context.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,canvas.width,canvas.height);
  try{return encodeCvPortrait(canvas,{channel});}catch{}
 }
 throw Error('Your profile photo could not be prepared. Choose a simpler photo in My account.');
}

export function bindCvOutput({host,icon,e,accountId,publicUrl,photoReady,restore,initial,initialPublic,onChange,onEdit}){
 const key='control-center:cv-output:v2:'+accountId;let stored;
 try{stored=JSON.parse(localStorage.getItem(key));}catch{}
 let channel='public',preferences={pdf:normalizeCvPresentation(initial||stored?.pdf||stored),public:normalizeCvPresentation(initialPublic||stored?.public||{...initial,textColor:undefined,backgroundColor:undefined},{channel:'public'})};
 const anchor=document.createElement('span');host.querySelector('.agreement-document-toolbar').append(anchor);
 const options=bindRecordOptions({host,before:anchor,icon,title:'Profile options',triggerLabel:'More',actions:()=>[
  {label:'Show public profile',icon:config.optionIcons.public,run:()=>{const url=publicUrl();if(!url)throw Error('Publish your profile before opening the public page.');window.open(url,'_blank','noopener');}},
  {label:'Reset layout',icon:config.optionIcons.reset,run:()=>output.update({})},
  {label:'Restore saved profile',icon:config.optionIcons.restore,run:restore}
 ]});options.trigger.dataset.documentOptions='';anchor.remove();
 const output=async({publicView=false,preview=false,channel:target='pdf'}={})=>{
  const result={...preferences[target]};
  delete result.photoData;
  if(target==='pdf')for(const field of config.presentation.colors.filter(field=>field.default))if(!result[field.id])result[field.id]=getComputedStyle(host).getPropertyValue(field.token).trim();
  if(result.separator){const style=getComputedStyle(host);result.separatorStyle={width:parseFloat(style.getPropertyValue('--border-width-hairline')),opacity:Number(style.getPropertyValue('--overlay-opacity-subtle'))};}
  if(result.photo){await photoReady;const image=host.querySelector('[data-profile-photo]');if(image?.src&&!image.complete)await image.decode();if(image&&!image.hidden&&image.complete&&image.naturalWidth)result.photoData=prepareCvPortrait(image,host.ownerDocument,{channel:target});}
  else delete result.photoData;
  if(result.qr&&!publicView){const url=publicUrl();if(!url&&!preview)throw Error('Publish your profile link before including its QR code.');if(url)Object.assign(result,await prepareProfileQr(url,result.qrColor,result.qrSize));}
  return result;
 };
 output.preferences=(target=channel)=>({...preferences[target]});output.channel=()=>channel;output.selectChannel=value=>{if(['public','pdf'].includes(value))channel=value;};output.allPreferences=()=>({pdf:{...preferences.pdf},public:{...preferences.public}});
 output.nameLogoAssets=()=>({...preferences.public.brandLogos,...preferences.pdf.brandLogos,...preferences[channel].brandLogos});
 output.update=(value,target=channel)=>{preferences[target]=normalizeCvPresentation(value,{channel:target});const local=output.allPreferences();for(const item of Object.values(local))delete item.photoData;try{localStorage.setItem(key,JSON.stringify(local));}catch{}onChange?.();};
 return output;
}
