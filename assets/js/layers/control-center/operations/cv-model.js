export const cvSections=['experience','education','certifications','languages'];
const text=(value,max=200)=>String(value??'').trim().slice(0,max);
export function normalizeCv(value={}){
 const cv=Object.fromEntries(['display_name','headline','email','phone','location','website'].map(key=>[key,text(value[key])]));
 cv.summary=text(value.summary,5000);cv.skills=text(value.skills,3000);
 for(const section of cvSections)cv[section]=(Array.isArray(value[section])?value[section]:[]).slice(0,100).map(row=>Object.fromEntries(['title','organization','location','start','end','description'].map(key=>[key,text(row?.[key],key==='description'?5000:200)])));
 return cv;
}
export function cvBlocks(cv,labels){
 return [{title:cv.display_name,text:[cv.headline,cv.location,[cv.email,cv.phone,cv.website].filter(Boolean).join(' · ')].filter(Boolean).join('\n')},...(cv.summary?[{title:'Profile',text:cv.summary}]:[]),...(cv.skills?[{title:'Skills',text:cv.skills}]:[]),...labels.flatMap(section=>(cv[section.id]||[]).filter(row=>row.title||row.organization).map((row,index)=>({title:index===0?section.label:'',text:[row.title,row.organization,[row.start,row.end].filter(Boolean).join(' – '),row.location,row.description].filter(Boolean).join('\n')})))];
}
