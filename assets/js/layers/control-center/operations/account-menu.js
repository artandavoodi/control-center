import {monochromeIcon} from './assets.js';

export function updateAccountPhoto(root,url){
 const image=root.querySelector('[data-account-photo]');if(!image)return;
 image.onload=()=>{if(image.isConnected){image.hidden=false;root.querySelector('[data-account-fallback]').hidden=true;}};
 image.src=url;
}
export function mountAccountMenu({root,client,user,staff,config,e,icon,onNavigate,onSignout}){
 const footer=document.createElement('div');footer.className='control-center-account-dock';
 footer.innerHTML=`<button class="control-center-account-trigger" type="button" aria-label="Account menu" aria-haspopup="menu" aria-expanded="false" popovertarget="control-account-menu"><span class="control-center-account-avatar"><span data-account-fallback>${icon('core/identity/profile/profile.svg')}</span><img data-account-photo alt="" hidden></span><span class="control-center-rail-label" data-account-name>${e(staff.display_name||user.email)}</span></button><div id="control-account-menu" class="control-center-account-popover" popover="auto"><header><strong>${e(staff.display_name||user.email)}</strong><span>${e(user.email)}</span></header><div role="menu" aria-label="Account">${config.accountMenu.map(item=>`<button type="button" role="menuitem" tabindex="-1" data-account-action="${e(item.id)}">${icon(item.icon)}${e(item.label)}</button>`).join('')}</div></div>`;
 root.querySelector('#workspace-navigation').append(footer);
 const trigger=footer.querySelector('[popovertarget]'),items=[...footer.querySelectorAll('[role=menuitem]')],mobile=matchMedia('(max-width:860px)');let popover=footer.querySelector('[popover]');
 let returnFocus=false;
 const close=()=>{if(popover instanceof HTMLDialogElement)popover.close();else popover.hidePopover();};
 function configure(){
  if(!footer.isConnected){mobile.removeEventListener('change',configure);return;}
  const wasOpen=popover.matches(':popover-open')||popover.hasAttribute('open');if(wasOpen)close();
  const surface=document.createElement(mobile.matches?'dialog':'div');surface.id=popover.id;surface.className=popover.className;surface.append(...popover.childNodes);popover.replaceWith(surface);popover=surface;
  if(mobile.matches){popover.dataset.accountModal='';popover.setAttribute('aria-label','Account menu');trigger.removeAttribute('popovertarget');trigger.setAttribute('aria-haspopup','dialog');popover.addEventListener('close',()=>{trigger.setAttribute('aria-expanded','false');trigger.focus({preventScroll:true});});popover.addEventListener('click',event=>{if(event.target!==popover)return;const box=popover.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)close();});}
  else{popover.setAttribute('popover','auto');trigger.setAttribute('popovertarget',popover.id);trigger.setAttribute('aria-haspopup','menu');}
  for(const item of items)if(item.dataset.accountAction==='signout')item.innerHTML=(mobile.matches?monochromeIcon:icon)(config.accountMenu.find(entry=>entry.id==='signout').icon)+e(config.accountMenu.find(entry=>entry.id==='signout').label);
  trigger.setAttribute('aria-expanded','false');
  popover.addEventListener('toggle',event=>{const open=event.newState==='open';trigger.setAttribute('aria-expanded',String(open));if(open)items[0]?.focus();else if(returnFocus){returnFocus=false;trigger.focus();}});
 }
 configure();mobile.addEventListener('change',configure);
 trigger.addEventListener('click',()=>{if(mobile.matches){popover.showModal();trigger.setAttribute('aria-expanded','true');items[0]?.focus();}});
 footer.addEventListener('keydown',event=>{
  if(!popover.contains(event.target))return;
  const index=items.indexOf(document.activeElement);let next;
  if(event.key==='ArrowDown')next=(index+1)%items.length;
  if(event.key==='ArrowUp')next=(index-1+items.length)%items.length;
  if(event.key==='Home')next=0;if(event.key==='End')next=items.length-1;
  if(next!==undefined){event.preventDefault();items[next].focus();}
  if(event.key==='Escape'){event.preventDefault();returnFocus=true;close();}
 });
 items.forEach(item=>item.addEventListener('click',()=>{close();if(item.dataset.accountAction==='signout')onSignout();else onNavigate(item.dataset.accountAction);}));
 client.storage.from('control-center-photos').createSignedUrl(user.id+'/photo',300).then(photo=>{
  if(!footer.isConnected)return;
  if(photo.data?.signedUrl)updateAccountPhoto(root,photo.data.signedUrl);
  else {const avatar=user.user_metadata?.avatar_url;if(typeof avatar==='string'&&/^https:\/\/[^/]+\.googleusercontent\.com\//.test(avatar))updateAccountPhoto(root,avatar);}
 }).catch(()=>{});
}
