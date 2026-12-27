import personal from '../../../../data/control-center/profile-personal.json' with {type:'json'};

export const dobDisplayField=personal.dobDisplay;
export const entryDatePrecision=personal.datePrecision;
export function normalizeDatePrecision(value){return entryDatePrecision.options.some(option=>option.id===value)?value:entryDatePrecision.default;}
export function normalizeDobDisplay(value){return dobDisplayField.options.some(option=>option.id===value)?value:dobDisplayField.default;}

function calendarDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const date=new Date(value+'T00:00:00Z');
 return Number.isFinite(date.valueOf())&&date.toISOString().slice(0,10)===value?date:null;
}
export function calendarAge(value,today=new Date()){
 const birth=calendarDate(value),now=typeof today==='string'?calendarDate(today):today;
 if(!birth||!(now instanceof Date)||!Number.isFinite(now.valueOf())||birth.getUTCFullYear()<1900)return null;
 const current=[now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()],born=[birth.getUTCFullYear(),birth.getUTCMonth(),birth.getUTCDate()];
 if(born[0]>current[0]||born[0]===current[0]&&(born[1]>current[1]||born[1]===current[1]&&born[2]>current[2]))return null;
 // A leap-day birthday advances on March 1 in non-leap years.
 return current[0]-born[0]-(current[1]<born[1]||current[1]===born[1]&&current[2]<born[2]?1:0);
}
export function formatProfileDate(value,precision='full-date',locale='en-GB'){
 if(!value)return '';
 const date=calendarDate(value);
 if(!date){
  if(precision==='month-year'&&/^\d{4}-\d{2}$/.test(value)&&calendarDate(value+'-01'))return new Intl.DateTimeFormat(locale,{month:'short',year:'numeric',timeZone:'UTC'}).format(calendarDate(value+'-01'));
  return String(value);
 }
 return new Intl.DateTimeFormat(locale,{...(normalizeDatePrecision(precision)==='full-date'?{day:'numeric'}:{}),month:'short',year:'numeric',timeZone:'UTC'}).format(date);
}
export function profileDateMarkup(value,precision,e){
 if(!value)return '';
 const normalized=normalizeDatePrecision(precision),datetime=calendarDate(value)?(normalized==='month-year'?value.slice(0,7):value):null;
 return datetime?`<time datetime="${e(datetime)}">${e(formatProfileDate(value,normalized))}</time>`:`<span>${e(formatProfileDate(value,normalized))}</span>`;
}
export function projectBirthDetails(details={},display='full-date',today=new Date()){
 const result=Object.fromEntries(['nationality','place_of_birth'].filter(key=>typeof details[key]==='string'&&details[key]).map(key=>[key,details[key]]));
 const mode=normalizeDobDisplay(display),age=calendarAge(details.date_of_birth,today);
 if(age!==null){
  if(mode==='age')result.birth_age=age;
  else if(mode==='birth-year')result.birth_year=details.date_of_birth.slice(0,4);
  else if(mode==='month-year')result.birth_month=details.date_of_birth.slice(0,7);
  else result.date_of_birth=details.date_of_birth;
 }else if(!details.date_of_birth){
  // A minimized server DTO must never be expanded into more precise birth data.
  if(Number.isInteger(details.birth_age)&&details.birth_age>=0&&details.birth_age<=9999)result.birth_age=details.birth_age;
  else if(mode!=='age'&&/^\d{4}$/.test(details.birth_year||'')&&Number(details.birth_year)>=1900)result.birth_year=details.birth_year;
  else if(mode!=='age'&&/^\d{4}-\d{2}$/.test(details.birth_month||'')&&calendarDate(details.birth_month+'-01')){
   if(mode==='birth-year')result.birth_year=details.birth_month.slice(0,4);else result.birth_month=details.birth_month;
  }
 }
 return result;
}
export function birthDetailItem(details,display,today){
 const value=projectBirthDetails(details,display,today),field=personal.fields.find(field=>field.id==='date_of_birth');
 if(value.date_of_birth)return {...field,value:formatProfileDate(value.date_of_birth)};
 if(value.birth_month)return {...field,value:formatProfileDate(value.birth_month,'month-year')};
 if(value.birth_year)return {...field,label:'Birth year',type:'text',value:value.birth_year};
 if(value.birth_age!==undefined)return {...field,icon:personal.ageIcon,label:'Age',type:'text',value:String(value.birth_age)};
 return null;
}
