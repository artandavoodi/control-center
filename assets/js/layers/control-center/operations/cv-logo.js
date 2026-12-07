export function cvLogo(value){return typeof value==='string'&&value.length<=12000&&/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)?value:'';}

export function bindCvLogo({entry,value,icon,changed,status}){
 const field=document.createElement('div'),image=document.createElement('img'),choose=document.createElement('button'),remove=document.createElement('button'),input=document.createElement('input');
 field.className='control-center-cv-logo';image.alt='Entry logo';choose.type=remove.type='button';choose.className='control-center-inline-action';choose.innerHTML=icon('core/actions/transfer/upload.svg');choose.append(document.createTextNode('Add logo'));remove.className='global-close-button';remove.setAttribute('aria-label','Remove logo');input.type='file';input.accept='image/png,image/jpeg,image/webp';input.hidden=true;input.setAttribute('aria-label','Logo file');
 field.append(image,choose,remove,input);entry.append(field);window.NeuroartanCloseButtons?.initCloseButtonPrimitive(field);
 const set=value=>{entry.dataset.cvLogo=cvLogo(value);image.hidden=remove.hidden=!entry.dataset.cvLogo;if(entry.dataset.cvLogo)image.src=entry.dataset.cvLogo;else image.removeAttribute('src');choose.lastChild.textContent=entry.dataset.cvLogo?'Change logo':'Add logo';};set(value);
 choose.onclick=()=>input.click();remove.onclick=()=>{set('');changed();};
 input.onchange=async()=>{
  const file=input.files[0];if(!file)return;choose.disabled=true;entry.dataset.cvLogoPending='true';const source=URL.createObjectURL(file);
  try{
   if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2*1024*1024)throw Error('Choose a PNG, JPEG or WebP under 2 MB.');
   const bitmap=new Image();bitmap.src=source;await bitmap.decode();if(bitmap.naturalWidth*bitmap.naturalHeight>16000000)throw Error('Choose an image smaller than 16 megapixels.');
   let data='';for(const size of [64,48,32]){const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const context=canvas.getContext('2d'),scale=size/Math.max(bitmap.naturalWidth,bitmap.naturalHeight),width=bitmap.naturalWidth*scale,height=bitmap.naturalHeight*scale;context.drawImage(bitmap,(size-width)/2,(size-height)/2,width,height);data=canvas.toDataURL('image/png');if(cvLogo(data))break;}
   if(!cvLogo(data))throw Error('This logo is too detailed. Choose a simpler image.');set(data);changed();
  }catch(error){status.textContent=error.message||'The logo could not be read.';}finally{URL.revokeObjectURL(source);input.value='';choose.disabled=false;delete entry.dataset.cvLogoPending;}
 };
}
