export function createTagField({document,label,placeholder,maxLength,initial,normalize,onChange,onAdd=()=>{},suggestions=()=>[],choices,emptyPlaceholder,completePlaceholder}){
 if(choices)return createExistingTagField({document,label,placeholder,initial,normalize,onChange,choices,emptyPlaceholder,completePlaceholder});
 const field=document.createElement('label'),caption=document.createElement('span'),tags=document.createElement('div'),input=document.createElement('input'),options=document.createElement('datalist');caption.dataset.cvLabel='';caption.textContent=label;tags.className='control-center-action-row';input.type='text';input.maxLength=maxLength;input.setAttribute('aria-label',label);input.placeholder=placeholder||'';options.id='tag-suggestions-'+crypto.randomUUID();input.setAttribute('list',options.id);field.append(caption,tags,input,options);let values=normalize(initial||[]);
 const render=()=>{tags.replaceChildren();for(const name of values){const tag=document.createElement('span'),copy=document.createElement('span'),remove=document.createElement('button');tag.className='control-center-skill-tag';copy.textContent=name;remove.type='button';remove.className='global-close-button';remove.setAttribute('aria-label','Remove '+name);remove.onclick=()=>{values=values.filter(value=>value!==name);render();onChange(values.slice());};tag.append(copy,remove);tags.append(tag);}window.NeuroartanCloseButtons?.initCloseButtonPrimitive(tags);};
 const commit=()=>{const name=input.value.trim();if(!name)return;values=normalize([...values,name]);input.value='';onAdd(name);render();onChange(values.slice());};
 input.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===','){event.preventDefault();commit();}});input.addEventListener('blur',commit);input.addEventListener('focus',()=>{options.replaceChildren();for(const value of suggestions()){const option=document.createElement('option');option.value=value;if(value)options.append(option);}});render();
 return {field,input,read:()=>values.slice(),set(next){values=normalize(next);render();}};
}

function createExistingTagField({document,label,placeholder,initial,normalize,onChange,choices,emptyPlaceholder=placeholder,completePlaceholder=placeholder}){
 const field=document.createElement('label'),caption=document.createElement('span'),tags=document.createElement('div'),input=document.createElement('select');
 caption.dataset.cvLabel='';caption.textContent=label;tags.className='control-center-action-row';input.setAttribute('aria-label',label);field.append(caption,tags,input);
 // Experience rows mount before Skills; retain initial IDs until the inventory is ready.
 let values=normalize(initial||[]);
 const read=()=>{const ids=new Set(choices().map(choice=>choice.id));return values.filter(id=>ids.has(id));};
 const refresh=()=>{
  const inventory=choices(),available=inventory.filter(choice=>!values.includes(choice.id));tags.replaceChildren();input.disabled=!available.length;input.replaceChildren(new Option(!inventory.length?emptyPlaceholder:!available.length?completePlaceholder:placeholder,'',true,true));
  for(const id of read()){const name=inventory.find(choice=>choice.id===id).label,tag=document.createElement('span'),copy=document.createElement('span'),remove=document.createElement('button');tag.className='control-center-skill-tag';copy.textContent=name;remove.type='button';remove.className='global-close-button';remove.setAttribute('aria-label','Remove '+name);remove.onclick=()=>{values=values.filter(value=>value!==id);refresh();onChange(read());};tag.append(copy,remove);tags.append(tag);}
  for(const choice of available)input.append(new Option(choice.label,choice.id));
  window.NeuroartanCloseButtons?.initCloseButtonPrimitive(tags);
 };
 input.addEventListener('focus',refresh);input.addEventListener('change',()=>{if(input.value&&choices().some(choice=>choice.id===input.value)){values=normalize([...values,input.value]);refresh();onChange(read());}});
 refresh();return {field,input,read,refresh,set(next){values=normalize(next);refresh();}};
}
