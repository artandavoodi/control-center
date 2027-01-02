export function normalizeProfileUrl(value,{base,handlePrefix='',allowHandle=true}={},scheme='https'){
 const raw=String(value||'').trim();if(!raw)return '';
 let candidate=raw;
 if(!/^https?:\/\//i.test(raw)){
  if(/^[a-z][a-z\d+.-]*:/i.test(raw))throw Error('Use an http:// or https:// address.');
  const withoutAt=raw.replace(/^@/,'');
  const serviceHost=base?new URL(base).hostname.replace(/^www\./,''):null,host=withoutAt.split('/')[0].toLowerCase();
  const webHost=/^[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(host)&&(!allowHandle||withoutAt.slice(host.length+1).length>0)&&!raw.startsWith('@');
  if(base&&host!==serviceHost&&!host.endsWith('.'+serviceHost)&&!webHost){
   if(!allowHandle&&!withoutAt.includes('/'))throw Error('Paste the full profile link.');
   const relative=withoutAt.replace(/^\//,''),handlePath=relative.split(/[?#]/,1)[0].replace(/\/$/,'');
   candidate=new URL((withoutAt.startsWith('/')||handlePath.includes('/')?'':handlePrefix)+relative,base).href;
  }else candidate=scheme+'://'+raw;
 }
 let url;try{url=new URL(candidate);}catch{throw Error('Enter a website or profile address.');}
 if(!['http:','https:'].includes(url.protocol)||!url.hostname.includes('.')||url.username||url.password)throw Error('Enter a public website or profile address.');
 return url.href;
}
export function bindUrlField(input,options,{validateUrl}={}){
 const prefix=input.previousElementSibling;
 function display(value){const match=/^(https?):\/\//i.exec(value);input.dataset.urlScheme=match?match[1].toLowerCase():'https';prefix.textContent=input.dataset.urlScheme+'://';input.value=value.replace(/^https?:\/\//i,'');}
 function validate(){try{const href=normalizeProfileUrl(input.value,options,input.dataset.urlScheme);input.setCustomValidity(validateUrl?.(href)||'');}catch(error){input.setCustomValidity(error.message);}}
 input.addEventListener('input',()=>{if(/^https?:\/\//i.test(input.value))display(input.value);validate();});
 input.addEventListener('blur',()=>{try{display(normalizeProfileUrl(input.value,options,input.dataset.urlScheme));}catch{}validate();});
 return {set(value){display(value||'');validate();},read(){return normalizeProfileUrl(input.value,options,input.dataset.urlScheme);}};
}
