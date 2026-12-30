import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {percentageValue} from './shared/percentage-ring.js';
import {cvLogo,logoAssets,selectedLogo,selectedLogoRole,entryNameLogo,entryLogoRole} from './cv-logo.js';
import {recognizeLanguage} from './profile-languages.js';
import {normalizeCvPresentation} from './cv-presentation.js';
import {cvLinks} from './cv-links.js';
import {synchronizeCertificationSkills,certificationSkillNames,certificationSources} from './cv-certification-skills.js';
import {profileDocuments} from './cv-document-links.js';
import {projectBirthDetails,normalizeDatePrecision} from './cv-presentation-dates.js';
import {normalizeContactOverrides,profileContacts} from './cv-contact.js';
import {experienceSkillIds,appliedSkillNames} from './cv-experience-skills.js';
import {profileSkillsLayout} from './cv-presentation-layout.js';
export const cvSections=config.sections.map(section=>section.id);
const text=(value,max=200)=>String(value??'').trim().slice(0,max);
export function normalizeCv(value={}){
 value=synchronizeCertificationSkills(value);
 const cv=Object.fromEntries([...config.fields,...config.socialLinks.filter(field=>!field.dynamicOnly)].map(field=>[field.id,text(value[field.id],field.maxlength||200)]));
 cv.display_name=[cv.first_name,cv.last_name].filter(Boolean).join(' ')||text(value.display_name);
 cv.summary=text(value.summary,5000);
 cv.documents=profileDocuments(value.documents);
 if(value.contact_overrides!==undefined)cv.contact_overrides=normalizeContactOverrides(value.contact_overrides);
 if(value.personal_details&&typeof value.personal_details==='object')cv.personal_details=projectBirthDetails(value.personal_details);
 if(value.pdf_personal_details&&typeof value.pdf_personal_details==='object')cv.pdf_personal_details=projectBirthDetails(value.pdf_personal_details);
 if(value.presentation)cv.presentation=normalizeCvPresentation(value.presentation);
 if(value.publicPresentation)cv.publicPresentation=normalizeCvPresentation(value.publicPresentation,{channel:'public'});
 cv.links=cvLinks(value).slice(0,50);
 for(const section of cvSections){const rows=section==='skills'&&typeof value.skills==='string'?value.skills.split(/[\n,]+/).filter(item=>item.trim()).map(title=>({title})):value[section];cv[section]=(Array.isArray(rows)?rows:[]).slice(0,100).map(row=>({...Object.fromEntries(['title','organization','location','start','end','description','url'].map(key=>[key,text(row?.[key],key==='description'?5000:200)])),...(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(row?.id||'')?{id:row.id}:{}),...(section==='certifications'?{learned_skills:certificationSkillNames(row?.learned_skills)}:{}),...(section==='skills'?{certification_sources:Array.isArray(row?.certification_sources)?row.certification_sources:[],show_sources:row?.show_sources!==false}:{}),...(['experience','education','certifications'].includes(section)?{date_precision:normalizeDatePrecision(row?.date_precision)}:{}),...(config.entryDisplay.values.includes(row?.entry_display)?{entry_display:row.entry_display}:{}),visible:row?.visible!==false,name_as_logo:row?.name_as_logo===true,name_logo_target:['organization','title'].includes(row?.name_logo_target)?row.name_logo_target:config.sections.find(item=>item.id===section)?.compact?'title':'organization',name_logo_role:config.logoRoles.some(role=>role.id===row?.name_logo_role)?row.name_logo_role:'wordmark',documents:profileDocuments(row?.documents),...(Object.keys(logoAssets(row?.logos)).length?{logos:logoAssets(row.logos)}:{}),...(section==='languages'&&recognizeLanguage(row?.title)?{language_code:recognizeLanguage(row.title)}:{}),...(cvLogo(row?.link_logo)?{link_logo:cvLogo(row.link_logo)}:{}),...(cvLogo(row?.logo)?{logo:cvLogo(row.logo)}:{})}));}
 const skillIds=new Set(cv.skills.filter(row=>row.id).map(row=>row.id.toLowerCase()));
 cv.experience=cv.experience.map((row,index)=>value.experience[index]?.skill_ids!==undefined?{...row,skill_ids:experienceSkillIds(value.experience[index].skill_ids).filter(id=>skillIds.has(id))}:row);
 return cv;
}
export function visibleCv(cv){const links=cvLinks(cv,{visibleOnly:true});return {...profileContacts(cv,cv.contact_overrides),links,...Object.fromEntries(config.socialLinks.filter(field=>!field.dynamicOnly).map(field=>[field.id,links.find(row=>row.platform===field.id)?.url||''])),...Object.fromEntries(cvSections.map(section=>[section,(cv[section]||[]).filter(row=>row.visible!==false)]))};}
export function cvBlocks(cv,labels){
 const presentation=cv.publicPresentation||cv.presentation||{},skillsLayout=profileSkillsLayout(presentation);
 const entries=labels.flatMap(section=>(cv[section.id]||[]).filter(row=>row.visible!==false&&(row.title||row.organization)).map((row,index)=>{
  const nameLogo=entryNameLogo(row),language=section.id==='languages',role=entryLogoRole(row,presentation.entryLogoRole),logo=language&&presentation.languageIcons===false?'':selectedLogo(row,role),level=language?config.languageScale.find(level=>level.value&&level.label===row.organization):null,proficiency=section.id==='skills'?percentageValue(row.organization):level?.value;
  return {description:row.description,...(section.id==='skills'?{isSkill:true,label:row.title,skillsLayout}:{}),appliedSkills:section.id==='experience'?appliedSkillNames(cv,row):[],sources:section.id==='skills'?certificationSources(cv,row):[],...(logo&&logo!==nameLogo?{logo,logoRole:selectedLogoRole(row,role)}:{}),...(nameLogo?{nameLogo,nameLogoRole:row.name_logo_role||'wordmark'}:{}),logoLabel:row.title||row.organization,isLanguage:language,...(language&&!nameLogo?{languageCode:recognizeLanguage(row.title)}:{}),title:index===0?section.label:'',text:[row.title,row.organization,[row.start,row.end].filter(Boolean).join(' – '),row.location,row.description,row.url].filter(Boolean).join('\n'),...(proficiency!==undefined&&proficiency!==null?{proficiency,label:row.title,...(level?{levelLabel:row.organization}:{})}:{})};
 }));
 return [{title:cv.display_name,text:[cv.headline,cv.location,[cv.email,cv.phone].filter(Boolean).join(' · '),...cvLinks(cv).map(link=>link.url)].filter(Boolean).join('\n')},...(cv.summary?[{title:'Profile',text:cv.summary}]:[]),...entries];
}
