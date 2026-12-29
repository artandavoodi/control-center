import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCv,cvBlocks,visibleCv} from '../assets/js/layers/control-center/operations/cv-model.js';
import {csvRows,readCvExport,mergeCvImport} from '../assets/js/layers/control-center/operations/cv-import.js';
import {zipSync,strToU8} from 'fflate';
import {percentageRingPath,percentageValue} from '../assets/js/layers/control-center/operations/shared/percentage-ring.js';
import {normalizeProfileUrl} from '../assets/js/layers/control-center/operations/shared/url-field.js';
import {cvLogo} from '../assets/js/layers/control-center/operations/cv-logo.js';
import {logoSearchResults,fetchLogoImage,searchLogoImages} from '../assets/js/layers/control-center/operations/cv-logo-search.js';
import {logoAssets,selectedLogo,profileNameLogo} from '../assets/js/layers/control-center/operations/cv-logo.js';
import {recognizeLanguage} from '../assets/js/layers/control-center/operations/profile-languages.js';
import {publicProfileLink} from '../assets/js/layers/control-center/operations/profile-link.js';
import {publicPersonalDetails,personalValues} from '../assets/js/layers/control-center/operations/profile-personal.js';
import {prepareProfileQr} from '../assets/js/layers/control-center/operations/profile-qr.js';
import config from '../assets/data/control-center/cv.json' with {type:'json'};
import {experienceSkillIds,appliedSkillNames,appliedSkillsMarkup} from '../assets/js/layers/control-center/operations/cv-experience-skills.js';
test('Experience skills use stable inventory IDs without changing assessments, sources or legacy entries',()=>{
 const a='96280700-0000-0000-0000-000000000010',b='96280700-0000-0000-0000-000000000011',certificate='96280700-0000-0000-0000-000000000020';
 const value={skills:[{id:a,title:'Research',organization:'73%'},{id:b,title:'Private skill',visible:false}],experience:[{title:'Designer',skill_ids:[a,a,b,'Research','96280700-0000-0000-0000-000000000099']},{title:'Legacy role'}],certifications:[{id:certificate,title:'Qualification',learned_skills:['Research']}],education:[{title:'Degree',url:'https://example.test/degree'}]};
 const cv=normalizeCv(value);assert.deepEqual(cv.experience[0].skill_ids,[a,b]);assert(!Object.hasOwn(cv.experience[1],'skill_ids'));assert.equal(cv.skills.length,2);assert.equal(cv.skills[0].organization,'73%');assert.deepEqual(cv.skills[0].certification_sources,[certificate]);assert.deepEqual(normalizeCv(cv),cv);assert.equal(cv.education[0].url,value.education[0].url);
 assert.deepEqual(experienceSkillIds([a,a.toUpperCase(),'invalid',null]),[a]);assert.deepEqual(appliedSkillNames(cv,cv.experience[0]),['Research']);assert.deepEqual(appliedSkillNames({...cv,skills:cv.skills.map(row=>({...row,title:'Renamed'}))},cv.experience[0]),['Renamed']);
 assert.deepEqual(appliedSkillNames(cv,{...cv.experience[0],visible:false}),[]);assert.deepEqual(appliedSkillNames(cv,cv.experience[0],{presentation:{hiddenSections:['skills']}}),[]);assert.deepEqual(appliedSkillNames(cv,cv.experience[0],{presentation:{hiddenSections:['experience']}}),[]);
 assert.deepEqual(cvBlocks(cv,[{id:'experience',label:'Experience'}])[1].appliedSkills,['Research']);assert.equal(appliedSkillsMarkup([],String),'');assert.match(appliedSkillsMarkup(['<Skill>'],value=>value.replaceAll('<','&lt;').replaceAll('>','&gt;')),/&lt;Skill&gt;/);
});
test('Expanded platform handles remain in dynamic links without adding unsupported identity fields',()=>{
 for(const field of config.socialLinks.filter(field=>field.dynamicOnly)){
  const url=field.allowHandle===false?(field.base||'https://artist.bandcamp.com/')+'artist/123':new URL((field.handlePrefix||'')+'artist',field.base).href;
  const cv=normalizeCv({links:[{platform:field.id,label:field.label,url}]});assert.equal(cv.links[0].platform,field.id);assert.equal(cv.links[0].url,url);assert(!Object.hasOwn(cv,field.id));assert(!Object.hasOwn(visibleCv(cv),field.id));
 }
});
test('Personal details default to private and public links expose no account identifier',()=>{
 assert.deepEqual(publicPersonalDetails({nationality:'HR',place_of_birth:'Zagreb'}),{});
 assert.deepEqual(publicPersonalDetails({nationality:'HR',place_of_birth:'Zagreb',personal_visibility:{nationality:'public',place_of_birth:'recruiters'}}),{nationality:'HR'});
 assert.equal(personalValues({nationality:'HR',visibility_nationality:'public'}).personal_visibility.nationality,'public');
 const link=new URL(publicProfileLink('98000000-0000-0000-0000-000000000099','Alex Example'));assert.equal(link.pathname,'/profile/');assert.equal(link.searchParams.get('name'),'alex-example');assert.equal(link.searchParams.get('ref'),'9800000000000000');assert.equal(publicProfileLink('invalid'),null);
});
test('Language recognition accepts names and codes without assigning a national flag',()=>{
 assert.equal(recognizeLanguage('English'),'en');assert.equal(recognizeLanguage('فارسی'),'fa');assert.equal(recognizeLanguage('hr'),'hr');assert.equal(recognizeLanguage('Custom language'),'');
});
test('Logo roles remain separate, bounded and selectable',()=>{
 const icon='data:image/png;base64,AAAA',wordmark='data:image/png;base64,BBBB';assert.deepEqual(logoAssets({icon,wordmark,unknown:icon}),{icon,wordmark});assert.equal(selectedLogo({logos:{icon,wordmark}},'wordmark'),wordmark);assert.equal(selectedLogo({logo:icon}),icon);
});
test('PDF QR settings retain minimum print size and refuse unreadable colours',async()=>{
 const result=await prepareProfileQr('https://example.test/profile/?ref=1234567890abcdef','#123456');assert.ok(result.qrModules.size>0);assert.equal(result.qrModules.data.length,result.qrModules.size**2);await assert.rejects(prepareProfileQr('https://example.test','#ffffff'),/darker/);const p=normalizeCvPresentation({qrSize:1,qrPlacement:'footer',metadataOpacity:0,entryGap:100});assert.equal(p.qrSize,56);assert.equal(p.qrPlacement,'footer');assert.equal(p.metadataOpacity,35);assert.equal(p.entryGap,48);
});
test('Logo search accepts only eligible Commons raster assets',()=>{
 const row=(url,license='pd')=>({title:'File:Example.png',imageinfo:[{thumburl:url,extmetadata:{License:{value:license}}}]});
 const url='https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Example.png?tracking=removed';
 const rows=logoSearchResults({query:{pages:[row(url),row(url,'cc-by'),row('https://example.com/image.png'),row('https://upload.wikimedia.org/wikipedia/commons/a/ab/image.svg')]}});
 assert.equal(rows.length,1);assert.equal(rows[0].url,url.split('?')[0]);assert.equal(rows[0].license,'Public domain');assert.match(rows[0].source,/commons.wikimedia.org/);
});
test('Profile layout controls clamp portrait borders and title sizing',()=>{
 const p=normalizeCvPresentation({headlineScale:200,photoBorderWidth:99,tabsAlignment:'center'});assert.equal(p.headlineScale,150);assert.equal(p.photoBorderWidth,8);assert.equal(p.tabsAlignment,'center');assert.equal(normalizeCvPresentation({photoBorderWidth:-1}).photoBorderWidth,0);
 const cv=normalizeCv({experience:[{title:'Director',end:'Present'}]});assert.equal(cv.experience[0].end,'Present');assert.match(cvBlocks(cv,[{id:'experience',label:'Experience'}])[1].text,/Present/);
});
test('Logo downloads omit credentials and reject unsupported image responses',async()=>{
 const url='https://upload.wikimedia.org/wikipedia/commons/a/ab/Example.png';let options;
 const file=await fetchLogoImage({url},{fetcher:async(_url,init)=>{options=init;return new Response(new Uint8Array([1,2]),{headers:{'Content-Type':'image/png'}});}});
 assert.equal(file.type,'image/png');assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
 await assert.rejects(fetchLogoImage({url},{fetcher:async()=>new Response('<svg/>',{headers:{'Content-Type':'image/svg+xml'}})}),/PNG/);
 await assert.rejects(fetchLogoImage({url},{fetcher:async()=>new Response('large',{headers:{'Content-Length':'9999999'}})}),/could not complete/);
});
test('Logo search stays in the Commons API without changing the user query',async()=>{
 let requested;await searchLogoImages('Unique test logo',{fetcher:async url=>{requested=new URL(url);return new Response(JSON.stringify({query:{pages:[]}}));}});
 assert.equal(requested.origin,'https://commons.wikimedia.org');assert.equal(requested.searchParams.get('gsrsearch'),'Unique test logo');
});
import {normalizeCvPresentation} from '../assets/js/layers/control-center/operations/cv-presentation.js';
import {encodeCvPortrait} from '../assets/js/layers/control-center/operations/cv-output.js';
import {cvLinks} from '../assets/js/layers/control-center/operations/cv-links.js';
import {validateCvFile} from '../assets/js/layers/control-center/operations/cv-library.js';
import {cvBlockMarkup} from '../assets/js/layers/control-center/operations/cv-document.js';
test('Portrait sizes and public layout choices remain bounded and separate',()=>{
 const cv=normalizeCv({presentation:{photoScale:75},publicPresentation:{photoScale:150,logoPosition:'header-left',tabsPosition:'bottom',headerFade:true,headerBlur:false}});
 assert.equal(cv.presentation.photoScale,75);assert.equal(cv.publicPresentation.photoScale,150);assert.equal(cv.publicPresentation.logoPosition,'header-left');assert.equal(cv.publicPresentation.tabsPosition,'bottom');assert.equal(normalizeCvPresentation({photoScale:999}).photoScale,150);assert.equal(normalizeCvPresentation({logoPosition:'url(evil)'}).logoPosition,'center');
});
test('Language ring hints describe the level while skill hints retain percentages',()=>{
 const cv=normalizeCv({languages:[{title:'English',organization:'Advanced'}],skills:[{title:'Design',organization:'80%'}]});
 const sections=[{id:'languages',label:'Languages'},{id:'skills',label:'Skills'}],blocks=cvBlocks(cv,sections),escape=value=>String(value);
 assert.match(cvBlockMarkup(blocks.find(block=>block.label==='English'),escape,{hover:true}),/data-label="Advanced"/);
 assert.match(cvBlockMarkup(blocks.find(block=>block.label==='Design'),escape,{hover:true}),/data-label="80%"/);
});
test('CV palettes project assigned roles and keep branding images bounded and embedded',()=>{
 const p=normalizeCvPresentation({palette:[{color:'#ABCDEF',assignment:'nameColor'},{color:'#112233',assignment:'logoColor'}],logoData:'data:image/png;base64,AAAA',headerData:'https://example.com/tracking.jpg',bodyFont:'noto-mono'});
 assert.equal(p.nameColor,'#abcdef');assert.equal(p.logoColor,'#112233');assert.equal(p.bodyFont,'noto-mono');assert.equal(p.logoData,'data:image/png;base64,AAAA');assert(!('headerData'in p));assert(!('textColor'in p));
});
test('Private library rejects oversized or disguised documents',async()=>{
 await validateCvFile(new File(['%PDF-1.7\n'], 'certificate.pdf',{type:'application/pdf'}));
 await assert.rejects(validateCvFile(new File(['<script>bad</script>'],'fake.pdf',{type:'application/pdf'})),/Choose a PDF/);
 await assert.rejects(validateCvFile({size:10485761}),/10 MB/);
});
test('Custom links retain labels and safe logos while replacing legacy platform links',()=>{
 const logo='data:image/png;base64,iVBORw0KGgo=';
 const cv=normalizeCv({website:'https://old.example/',links:[{platform:'website',label:'Portfolio',url:'https://new.example/',logo},{platform:'website',label:'Research',url:'https://research.example/'},{platform:'website',label:'Unsafe',url:'javascript:alert(1)'}]});
 assert.deepEqual(cv.links.map(row=>row.label),['Portfolio','Research']);assert.equal(cv.links[0].logo,logo);assert(!JSON.stringify(cv.links).includes('old.example'));assert.equal(cvLinks({instagram_url:'@artist'})[0].url,'https://www.instagram.com/artist');
});
test('PDF and public layout normalization preserves distinct saved choices',()=>{
 const cv=normalizeCv({presentation:{nameFont:'liberation',namePosition:'right'},publicPresentation:{nameFont:'noto-serif',namePosition:'center'}});
 assert.equal(cv.presentation.nameFont,'liberation');assert.equal(cv.publicPresentation.nameFont,'noto-serif');assert.equal(cv.publicPresentation.namePosition,'center');
});
test('PDF section rhythm and link presentation remain bounded per channel',()=>{
 const cv=normalizeCv({presentation:{sectionGap:32,separatorGap:18,linksPosition:'center',linksStyle:'icon-label'},publicPresentation:{linksPosition:'right',linksStyle:'external'}});
 assert.equal(cv.presentation.sectionGap,32);assert.equal(cv.presentation.separatorGap,18);assert.equal(cv.presentation.linksPosition,'center');assert.equal(cv.publicPresentation.linksPosition,'right');assert.equal(cv.publicPresentation.linksStyle,'external');
 assert.equal(normalizeCvPresentation({sectionGap:1000,separatorGap:-1}).sectionGap,60);assert.equal(normalizeCvPresentation({separatorGap:-1}).separatorGap,6);
});
test('Name logos are selected independently without replacing the stored identity',()=>{
 const image='data:image/png;base64,AAAA',cv=normalizeCv({first_name:'Profile',last_name:'Person',presentation:{useNameLogo:true,nameLogoRole:'wordmark',brandLogos:{wordmark:image}},publicPresentation:{useNameLogo:false}});
 assert.equal(profileNameLogo(cv.presentation),image);assert.equal(profileNameLogo(cv.publicPresentation),'');assert.equal(cv.display_name,'Profile Person');assert.equal(profileNameLogo(normalizeCvPresentation({useNameLogo:true,nameLogoRole:'favicon'})),'');
});
test('Entry visibility preserves private rows and visible order in output',()=>{
 const cv=normalizeCv({experience:[{title:'First'},{title:'Private',visible:false},{title:'Last',name_as_logo:true,name_logo_target:'title',name_logo_role:'symbol'}]});
 assert.equal(cv.experience.length,3);assert.deepEqual(visibleCv(cv).experience.map(row=>row.title),['First','Last']);assert.equal(visibleCv(cv).experience[1].name_logo_target,'title');assert(!JSON.stringify(cvBlocks(cv,[{id:'experience',label:'Experience'}])).includes('Private'));
 const p=normalizeCvPresentation({linksStyle:'external-label',linksDirection:'vertical',sectionSpacing:{experience:{before:40,entry:999,details:8}}});assert.equal(p.linksStyle,'external-label');assert.equal(p.linksDirection,'vertical');assert.deepEqual(p.sectionSpacing.experience,{before:40,entry:64,details:8});
});
test('Certification tags reuse skills and retain sources without duplicating assessments',()=>{
 const id='96000000-0000-0000-0000-000000000096',cv=normalizeCv({skills:[{title:'Project management',organization:'80%'}],certifications:[{id,title:'Qualification',learned_skills:['Project management','Design','design']}]});assert.equal(cv.skills.length,2);assert.equal(cv.skills[0].organization,'80%');assert.deepEqual(cv.skills[0].certification_sources,[id]);assert.deepEqual(cv.certifications[0].learned_skills,['Project management','design']);
 const hidden=visibleCv({...cv,certifications:cv.certifications.map(row=>({...row,visible:false}))});assert(!JSON.stringify(cvBlocks(hidden,[{id:'skills',label:'Skills'}])).includes('Qualification'));
 const p=normalizeCvPresentation({sectionOrder:['skills','skills','unknown','experience']});assert.deepEqual(p.sectionOrder.slice(0,2),['skills','experience']);assert(!p.sectionOrder.includes('links'));assert(normalizeCvPresentation({}, {channel:'public'}).sectionOrder.includes('links'));
 const links=normalizeCv({website:'https://example.test/',links:[{platform:'website',label:'Hidden',url:'https://example.test/',visible:false}]});assert.equal(cvLinks(visibleCv(links)).length,0);
});
test('Portrait encoding stays within the saved-image limit instead of silently omitting the photo',()=>{
 const large='data:image/jpeg;base64,'+'A'.repeat(50000),small='data:image/jpeg;base64,AAAA',qualities=[];assert.equal(encodeCvPortrait({toDataURL:(_,quality)=>{qualities.push(quality);return quality>0.5?large:small;}}),small);assert.deepEqual(qualities,[0.85,0.7,0.5]);assert.throws(()=>encodeCvPortrait({toDataURL:()=>large}),/profile photo could not be prepared/);
});
test('CV presentation permits only bounded document choices and embedded portraits',()=>{
 const p=normalizeCvPresentation({nameFont:'url(https://example.com/font)',nameScale:999,bodyScale:0,backgroundColor:'red;display:none',photoData:'https://example.com/private-photo',permissions:['staff.manage']});assert.equal(p.nameFont,'noto');assert.equal(p.nameScale,150);assert.equal(p.bodyScale,75);assert(!('backgroundColor'in p));assert(!('photoData'in p));assert(!('permissions'in p));
 assert.equal(normalizeCv({presentation:{nameFont:'liberation',accentColor:'#008080'}}).presentation.accentColor,'#008080');
});
test('CV logos reject external tracking, malformed SVG and data beyond the source codec limit',()=>{
 assert.equal(cvLogo('https://example.com/tracking.png'),'');assert.equal(cvLogo('data:image/svg+xml;base64,PHN2Zz4='),'');assert.equal(cvLogo('data:image/png;base64,'+'A'.repeat(131072)),'');
 const image='data:image/png;base64,iVBORw0KGgo=';assert.equal(normalizeCv({skills:[{title:'Design',logo:image}]}).skills[0].logo,image);assert.equal(cvBlocks(normalizeCv({skills:[{title:'Design',organization:'50%',logo:image}]}),[{id:'skills',label:'Skills'}])[1].logo,image);
});
test('Percentage rings retain exact assessed values without inventing legacy grades',()=>{
 assert.equal(percentageValue('75%'),75);assert.equal(percentageValue('Expert'),null);assert.equal(percentageRingPath(0),'');assert.equal((percentageRingPath(100).match(/A10 10/g)||[]).length,2);assert.match(percentageRingPath(75),/^M12 2 A10 10 0 1 1 /);
 const blocks=cvBlocks(normalizeCv({display_name:'Name',skills:[{title:'Design',organization:'75%'}]}),[{id:'skills',label:'Skills'}]);assert.equal(blocks[1].proficiency,75);assert.equal(blocks[1].label,'Design');
});
test('Language scales share the same document ring projection without changing saved labels',()=>{
 const cv=normalizeCv({languages:[{title:'English',organization:'Fluent'},{title:'Croatian',organization:'Native'},{title:'French',organization:'Conversational'}]});const blocks=cvBlocks(cv,[{id:'languages',label:'Languages'}]);assert.equal(blocks[1].proficiency,50);assert.equal(blocks[2].proficiency,100);assert.equal(blocks[3].proficiency,undefined);assert.equal(cv.languages[0].organization,'Fluent');
});
test('Profile URL normalization accepts handles and rejects credential-bearing or executable links',()=>{
 assert.equal(normalizeProfileUrl('@artist.name',{base:'https://www.instagram.com/'}),'https://www.instagram.com/artist.name');assert.equal(normalizeProfileUrl('linkedin.com/in/example',{base:'https://www.linkedin.com/',handlePrefix:'in/'}),'https://linkedin.com/in/example');assert.equal(normalizeProfileUrl('open.spotify.com/artist/example',{base:'https://open.spotify.com/',allowHandle:false}),'https://open.spotify.com/artist/example');assert.equal(normalizeProfileUrl('example.com'),'https://example.com/');assert.throws(()=>normalizeProfileUrl('javascript:alert(1)'));assert.throws(()=>normalizeProfileUrl('https://user:password@example.com'));
});
test('CV content never inherits staff permissions or private identity fields',()=>{
 const cv=normalizeCv({display_name:'  Public Name  ',date_of_birth:'1990-01-01',account_id:'private-id',permissions:['staff.manage'],experience:[{title:'Designer',salary:'private',description:'Original text'}]});
 assert.equal(cv.display_name,'Public Name');assert(!('date_of_birth' in cv));assert(!('account_id' in cv));assert(!('permissions' in cv));assert(!('salary' in cv.experience[0]));assert.equal(cv.experience[0].description,'Original text');
});
test('CV normalization bounds content without inventing employment or education',()=>{
 const cv=normalizeCv({display_name:'Name',summary:'x'.repeat(6000),experience:Array.from({length:110},()=>({title:'Original role'})),education:null});
 assert.equal(cv.summary.length,5000);assert.equal(cv.experience.length,100);assert.deepEqual(cv.education,[]);assert.deepEqual(cv.certifications,[]);assert.equal(cv.email,'');
});
test('One content projection supplies document and PDF views',()=>{
 const blocks=cvBlocks(normalizeCv({display_name:'Name',experience:[{title:'Designer',organization:'Example',start:'2024',end:'Present'}]}),[{id:'experience',label:'Experience'}]);
 assert.equal(blocks[1].title,'Experience');assert.match(blocks[1].text,/2024 – Present/);assert(!JSON.stringify(blocks).includes('undefined'));
});
test('CV names derive from first and last name, and legacy skills become editable rows',()=>{
 const cv=normalizeCv({first_name:' Test ',last_name:' Person ',display_name:'Outdated',skills:'Design\nResearch, Communication'});
 assert.equal(cv.display_name,'Test Person');assert.deepEqual(cv.skills.map(row=>row.title),['Design','Research','Communication']);
});
test('CSV preserves quoted punctuation, newlines and original descriptions',async()=>{
 assert.deepEqual(csvRows('Name,Description\n"A, B","Line 1\nLine ""2"""\n'),[['Name','Description'],['A, B','Line 1\nLine "2"']]);
 const result=await readCvExport(new File(['Company Name,Title,Description\nExample,Designer,"My original description."\n'],'Positions.csv'));
 assert.equal(result.experience[0].description,'My original description.');
});
test('LinkedIn archives ignore contacts and import only supported career files',async()=>{
 const archive=zipSync({'Profile.csv':strToU8('First Name,Last Name\nTest,Person\n'),'Skills.csv':strToU8('Name\nDesign\n'),'Contacts.csv':strToU8('PRIVATE CONTACTS MUST NOT BE IMPORTED')});
 const result=await readCvExport(new File([archive],'profile.zip'));assert.equal(result.first_name,'Test');assert.equal(result.skills[0].title,'Design');assert(!JSON.stringify(result).includes('PRIVATE CONTACTS'));
});
test('Profile imports retain existing entries and do not manufacture missing experience',()=>{
 const current={first_name:'Existing',experience:[{title:'Designer',organization:'Example'}]};
 const result=mergeCvImport(current,{first_name:'Imported',experience:[{title:'Designer',organization:'Example'},{title:'Researcher',organization:'Other'}]},['experience']);
 assert.equal(result.first_name,'Existing');assert.equal(result.experience.length,2);assert(!('education'in result));
});
test('Oversized and unrelated profile files fail closed',async()=>{
 await assert.rejects(readCvExport(new File(['{}'],'file.txt')),/Choose LinkedIn/);
 await assert.rejects(readCvExport(new File([new Uint8Array(5242881)],'profile.zip')),/5 MB/);
 const archive=zipSync({'Skills.csv':new Uint8Array(2097153)});await assert.rejects(readCvExport(new File([archive],'profile.zip')),/too large/);
});
