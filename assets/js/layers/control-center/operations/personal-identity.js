export function updatePersonalIdentity({content,staff},values){
 const name=String(values.display_name||'').trim()||[values.first_name,values.last_name].map(value=>String(value||'').trim()).filter(Boolean).join(' ');
 if(!name)return;
 staff.display_name=name;
 const label=content.closest('[data-control-center-root]')?.querySelector('#control-account-menu header strong');
 if(label)label.textContent=name;
 const rail=content.closest('[data-control-center-root]')?.querySelector('[data-account-name]');if(rail)rail.textContent=name;
}
