import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {percentageValue} from './shared/percentage-ring.js';
import {cvLogo,logoAssets,selectedLogo} from './cv-logo.js';
import {recognizeLanguage} from './profile-languages.js';
import {normalizeCvPresentation} from './cv-presentation.js';
import {cvLinks} from './cv-links.js';
import {profileDocuments} from './cv-document-links.js';
export const cvSections=config.sections.map(section=>section.id);
const text=(value,max=200)=>String(value??'').trim().slice(0,max);
export function normalizeCv(value={}){
 const cv=Object.fromEntries([...config.fields,...config.socialLinks].map(field=>[field.id,text(value[field.id],field.maxlength||200)]));
 cv.display_name=[cv.first_name,cv.last_name].filter(Boolean).join(' ')||text(value.display_name);
 cv.summary=text(value.summary,5000);
 cv.documents=profileDocuments(value.documents);
 if(value.personal_details&&typeof value.personal_details==='object')cv.personal_details=Object.fromEntries(['date_of_birth','nationality','place_of_birth'].filter(key=>typeof value.personal_details[key]==='string').map(key=>[key,text(value.personal_details[key])]));
 if(value.presentation)cv.presentation=normalizeCvPresentation(value.presentation);
 if(value.publicPresentation)cv.publicPresentation=normalizeCvPresentation(value.publicPresentation);
 cv.links=cvLinks(value).slice(0,50);
 for(const section of cvSections){const rows=section==='skills'&&typeof value.skills==='string'?value.skills.split(/[\n,]+/).filter(item=>item.trim()).map(title=>({title})):value[section];cv[section]=(Array.isArray(rows)?rows:[]).slice(0,100).map(row=>({...Object.fromEntries(['title','organization','location','start','end','description','url'].map(key=>[key,text(row?.[key],key==='description'?5000:200)])),documents:profileDocuments(row?.documents),...(Object.keys(logoAssets(row?.logos)).length?{logos:logoAssets(row.logos)}:{}),...(section==='languages'&&recognizeLanguage(row?.title)?{language_code:recognizeLanguage(row.title)}:{}),...(cvLogo(row?.link_logo)?{link_logo:cvLogo(row.link_logo)}:{}),...(cvLogo(row?.logo)?{logo:cvLogo(row.logo)}:{})}));}
 return cv;
}
export function cvBlocks(cv,labels){
 const presentation=cv.publicPresentation||cv.presentation||{};
 const entries=labels.flatMap(section=>(cv[section.id]||[]).filter(row=>row.title||row.organization).map((row,index)=>{
  const language=section.id==='languages',logo=language&&presentation.languageIcons===false?'':selectedLogo(row,presentation.entryLogoRole),level=language?config.languageScale.find(level=>level.value&&level.label===row.organization):null,proficiency=section.id==='skills'?percentageValue(row.organization):level?.value;
  return {...(logo?{logo}:{}),logoLabel:row.title||row.organization,isLanguage:language,...(language?{languageCode:recognizeLanguage(row.title)}:{}),title:index===0?section.label:'',text:[row.title,row.organization,[row.start,row.end].filter(Boolean).join(' – '),row.location,row.description,row.url].filter(Boolean).join('\n'),...(proficiency!==undefined&&proficiency!==null?{proficiency,label:row.title,...(level?{levelLabel:row.organization}:{})}:{})};
 }));
 return [{title:cv.display_name,text:[cv.headline,cv.location,[cv.email,cv.phone].filter(Boolean).join(' · '),...cvLinks(cv).map(link=>link.url)].filter(Boolean).join('\n')},...(cv.summary?[{title:'Profile',text:cv.summary}]:[]),...entries];
}
