import config from '../../../../data/control-center/cv.json' with {type:'json'};
export function publicProfileLink(reference,name='profile'){
 if(!/^(?:[a-f0-9]{16}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.test(reference||''))return null;
 const url=new URL('/profile/',config.publicOrigin);url.searchParams.set('name',name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100)||'profile');url.searchParams.set('ref',reference.replaceAll('-','').slice(0,16));return url.href;
}
