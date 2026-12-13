import config from '../../../../data/control-center/cv.json' with {type:'json'};
const names=new Intl.DisplayNames(['en'],{type:'language',fallback:'none'});
export const profileLanguages=config.languageCodes.map(code=>({code,name:names.of(code),native:new Intl.DisplayNames([code],{type:'language',fallback:'none'}).of(code)})).filter(item=>item.name);
export function recognizeLanguage(value){const term=String(value||'').trim().normalize('NFKC').toLocaleLowerCase('en');return profileLanguages.find(item=>[item.code,item.name,item.native].some(label=>label?.normalize('NFKC').toLocaleLowerCase('en')===term))?.code||'';}
let sequence=0;
export function bindLanguageField(input,entry){const list=entry.ownerDocument.createElement('datalist');list.id='profile-languages-'+(++sequence);for(const language of profileLanguages){const option=entry.ownerDocument.createElement('option');option.value=language.name;list.append(option);}input.setAttribute('list',list.id);entry.append(list);const sync=()=>{entry.dataset.cvLanguage=recognizeLanguage(input.value);};input.addEventListener('input',sync);sync();}
