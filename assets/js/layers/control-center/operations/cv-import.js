import {unzipSync,strFromU8} from 'fflate';
import {cvSections} from './cv-model.js';

const clean=value=>String(value??'').trim();
const key=value=>clean(value).toLowerCase().replace(/[^a-z0-9]/g,'');
const allowedCsv=new Set(['profile.csv','positions.csv','education.csv','skills.csv','languages.csv','certifications.csv','projects.csv']);
export function csvRows(source){
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<source.length;i++){
  const c=source[i];
  if(c==='"'){if(quoted&&source[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
  else if(!quoted&&(c===','||c==='\n'||c==='\r')){row.push(cell);cell='';if(c!==','){if(row.some(value=>value.trim()))rows.push(row);row=[];if(c==='\r'&&source[i+1]==='\n')i++;}}
  else cell+=c;
  if(rows.length>500||row.length>40)throw Error('This export is too large. Import one profile at a time.');
 }
 if(quoted)throw Error('The CSV has an unfinished quoted field.');
 row.push(cell);if(row.some(value=>value.trim()))rows.push(row);
 return rows;
}
function readCsv(name,source){
 const table=csvRows(source.replace(/^\uFEFF/,''));
 const index=table.findIndex(row=>row.some(value=>['firstname','companyname','schoolname','school','name','title'].includes(key(value))));
 if(index<0)throw Error('The CSV columns were not recognized. Use a profile data export.');
 const headers=table[index].map(key),rows=table.slice(index+1).map(row=>Object.fromEntries(headers.map((header,i)=>[header,clean(row[i])]))),value={};
 const records=rows.map(row=>({title:row.title||row.name||row.degree||row.language||'',organization:row.companyname||row.schoolname||row.school||row.authority||row.proficiency||'',start:row.startedon||row.startdate||'',end:row.finishedon||row.enddate||'',location:row.location||'',description:row.description||'',url:row.url||''}));
 if(name==='profile.csv'){const row=rows[0]||{};for(const [field,column]of Object.entries({first_name:'firstname',last_name:'lastname',headline:'headline',summary:'summary',location:'geolocation',website:'websites',linkedin_url:'publicprofileurl'}))if(row[column])value[field]=row[column];}
 else {const section={'positions.csv':'experience','education.csv':'education','skills.csv':'skills','languages.csv':'languages','certifications.csv':'certifications','projects.csv':'projects'}[name];if(!section)throw Error('Choose a supported profile CSV file.');value[section]=records;}
 return value;
}
function jsonProfile(data){
 if(data.basics){
  const b=data.basics,cv={headline:b.label,summary:b.summary,email:b.email,phone:b.phone,website:b.url,location:[b.location?.city,b.location?.region,b.location?.countryCode].filter(Boolean).join(', ')};
  if(b.firstName)cv.first_name=b.firstName;if(b.lastName)cv.last_name=b.lastName;
  cv.experience=(data.work||[]).map(row=>({title:row.position,organization:row.name,start:row.startDate,end:row.endDate,description:[row.summary,...(row.highlights||[])].filter(Boolean).join('\n'),url:row.url}));
  cv.education=(data.education||[]).map(row=>({title:[row.studyType,row.area].filter(Boolean).join(' · '),organization:row.institution,start:row.startDate,end:row.endDate,description:(row.courses||[]).join('\n')}));
  cv.skills=(data.skills||[]).flatMap(row=>[row.name,...(row.keywords||[])].filter(Boolean).map(title=>({title,organization:row.level||''})));
  cv.languages=(data.languages||[]).map(row=>({title:row.language,organization:row.fluency}));
  cv.certifications=(data.certificates||[]).map(row=>({title:row.name,organization:row.issuer,end:row.date,url:row.url}));
  cv.projects=(data.projects||[]).map(row=>({title:row.name,description:row.description,url:row.url,start:row.startDate,end:row.endDate}));return cv;
 }
 const value=data.content||data;
 if(!value||typeof value!=='object'||!['first_name','headline','experience','education','skills','projects'].some(field=>field in value))throw Error('This JSON does not contain a recognized professional profile.');
 return value;
}
function xmlProfile(source){
 if(/<!DOCTYPE|<!ENTITY/i.test(source))throw Error('XML document types and external entities are not accepted.');
 const doc=new DOMParser().parseFromString(source,'application/xml');if(doc.querySelector('parsererror'))throw Error('This XML could not be read.');
 const nodes=(root,name)=>[...root.getElementsByTagNameNS('*',name)],first=(root,name)=>nodes(root,name)[0],text=(root,name)=>first(root,name)?.textContent.trim()||'';
 if(!first(doc,'SkillsPassport')&&!first(doc,'LearnerInfo'))throw Error('This XML is not a Europass profile export.');
 const date=node=>node?[text(node,'Year'),text(node,'Month'),text(node,'Day')].filter(Boolean).join('-'):'';
 const label=(root,name)=>{const node=first(root,name);return node?(text(node,'Label')||node.textContent.trim()):'';};
 const cv={first_name:text(doc,'FirstName'),last_name:text(doc,'Surname'),experience:[],education:[],languages:[]};
 for(const row of nodes(doc,'WorkExperience'))cv.experience.push({title:label(row,'Position'),organization:text(first(row,'Employer')||row,'Name'),description:text(row,'Activities'),start:date(first(row,'From')),end:date(first(row,'To'))});
 for(const row of nodes(doc,'Education'))cv.education.push({title:label(row,'Title'),organization:text(first(row,'Organisation')||row,'Name'),description:text(row,'Activities'),start:date(first(row,'From')),end:date(first(row,'To'))});
 for(const row of nodes(doc,'ForeignLanguage'))cv.languages.push({title:label(row,'Description'),organization:text(row,'ProficiencyLevel')});
 return cv;
}
export function mergeCvImport(current,incoming,selected=Object.keys(incoming)){
 const result={...current};
 for(const field of selected){
  if(cvSections.includes(field)){
   const seen=new Set(),rows=[...(current[field]||[]),...(Array.isArray(incoming[field])?incoming[field]:[])];
   result[field]=rows.filter(row=>{const id=[row.title,row.organization,row.start,row.url].map(value=>clean(value).toLowerCase()).join('|');if(!row.title&&!row.organization||seen.has(id))return false;seen.add(id);return true;}).slice(0,100);
  }else if(typeof incoming[field]==='string'&&incoming[field].trim())result[field]=incoming[field].trim();
 }
 return result;
}
export async function readCvExport(file){
 if(!file||file.size>5242880)throw Error('Choose a profile export up to 5 MB.');
 const name=file.name.toLowerCase();
 if(name.endsWith('.zip')){
  let total=0,count=0;const archive=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:entry=>{
   if(!allowedCsv.has(entry.name.split('/').at(-1).toLowerCase()))return false;
   total+=entry.originalSize;if(!Number.isSafeInteger(entry.originalSize)||entry.originalSize>2097152||total>10485760||++count>16)throw Error('The profile archive is too large.');return true;
  }});
  let value={};for(const [path,bytes]of Object.entries(archive))value={...value,...readCsv(path.split('/').at(-1).toLowerCase(),strFromU8(bytes))};
  if(!Object.keys(value).length)throw Error('No supported LinkedIn profile CSV files were found.');return value;
 }
 const source=await file.text();
 if(name.endsWith('.csv'))return readCsv(name,source);
 if(name.endsWith('.json'))return jsonProfile(JSON.parse(source));
 if(name.endsWith('.xml'))return xmlProfile(source);
 throw Error('Choose LinkedIn CSV/ZIP, profile JSON or Europass XML.');
}
