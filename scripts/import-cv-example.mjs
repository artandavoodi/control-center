// Explicit import of the owner's public CV; never run during ordinary builds.
import {writeFile} from 'node:fs/promises';
const origin='https://artan.live/assets/data/cv/';
const names=['profile','contact','focus','experience','certifications','languages'];
const sources={};
for(const name of names){const response=await fetch(origin+name+'.json');if(!response.ok)throw Error('Public CV source unavailable: '+name);sources[name]=await response.json();}
const profile=sources.profile,experience=sources.experience.items||[],certificates=sources.certifications.items||[];
const content={display_name:profile.identity.displayName,headline:profile.headline,summary:profile.summary,location:profile.location,email:'',phone:'',website:'https://artan.live/',skills:(sources.focus.items||[]).map(item=>item.label).filter(Boolean).join('\n'),experience:experience.map(row=>({title:row.role,organization:row.organization,location:row.location,start:row.startDate,end:row.endDate,description:[row.summary,...(row.responsibilities||[])].filter(Boolean).join('\n')})),education:[],certifications:certificates.map(row=>({title:row.title,organization:row.provider,end:row.completed})),languages:(sources.languages.items||[]).map(row=>({title:row.language,organization:row.level}))};
content.email=sources.contact.primaryEmail?.value||'';
content.location=sources.contact.location?.display||profile.location||'';
await writeFile(new URL('../assets/data/control-center/cv-artan.json',import.meta.url),JSON.stringify({sources:names.map(name=>origin+name+'.json'),content},null,2)+'\n');
console.log('Public CV imported for private review; nothing published.');
