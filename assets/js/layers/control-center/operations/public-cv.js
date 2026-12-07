import {createClient} from '@supabase/supabase-js';
import config from '../../../../data/control-center/operations.json';
import {mountPublicCv} from './cv.js';
import {assetUrl} from './assets.js';
import {initCvTheme} from './cv-theme.js';
import './shared/close-button.js';

initCvTheme();document.body.dataset.cvPublic='true';
const root=document.querySelector('[data-control-center-root]');
const e=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const icon=path=>`<img class="control-center-operation-icon" src="${e(assetUrl('/registry/icons/public/assets/'+path))}" alt="">`;
const token=new URL(location.href).searchParams.get('ref');
if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(token||''))root.textContent='This CV is not available.';
else{
 // Recruiter access never reads or restores a staff sign-in session.
 const client=createClient(config.supabase.url,config.supabase.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 mountPublicCv({root,client,token,e,icon}).catch(()=>{root.textContent='This CV could not be loaded.';});
}
