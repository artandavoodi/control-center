export function createSwitchControl({document,label,checked=false,onChange,onError}){
 const row=document.createElement('div'),text=document.createElement('span'),button=document.createElement('button');row.className='control-center-switch-field';text.className='control-center-field-label';text.textContent=label;button.type='button';button.className='ui-toggle';button.setAttribute('role','switch');button.setAttribute('aria-label',label);button.innerHTML='<span class="ui-toggle__track" aria-hidden="true"><span class="ui-toggle__thumb"></span></span>';row.append(text,button);
 const set=value=>button.setAttribute('aria-checked',String(Boolean(value)));set(checked);button.onclick=async()=>{const previous=button.getAttribute('aria-checked')==='true',next=!previous;button.disabled=true;try{if(await onChange(next)!==false)set(next);}catch(error){set(previous);onError?.(error);}finally{button.disabled=false;}};
 return {row,button,set};
}
