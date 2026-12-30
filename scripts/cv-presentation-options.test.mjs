import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {calendarAge,formatProfileDate,profileDateMarkup,projectBirthDetails,normalizeDatePrecision,normalizeDobDisplay} from '../assets/js/layers/control-center/operations/cv-presentation-dates.js';
import {publicPersonalDetails,personalDetailItems,personalDetailsMarkup} from '../assets/js/layers/control-center/operations/profile-personal.js';
import {normalizeCvPresentation} from '../assets/js/layers/control-center/operations/cv-presentation.js';
import {profileLinkAttributes,profileLinkTooltipClass,profileLogoScale,profileEntryLogoAnchor} from '../assets/js/layers/control-center/operations/cv-presentation-layout.js';
import {entryOptions} from '../assets/js/layers/control-center/operations/cv-entry-options.js';
import config from '../assets/data/control-center/cv.json' with {type:'json'};
import {normalizeCv,cvBlocks} from '../assets/js/layers/control-center/operations/cv-model.js';
import {cvDocument,cvSkillsMarkup} from '../assets/js/layers/control-center/operations/cv-document.js';
import {applyCvLayoutPreset,detectCvLayoutPreset} from '../assets/js/layers/control-center/operations/cv-layout-presets.js';
const e=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');

test('Skills formats are independent, config-owned, default-compatible and included in preset reset/detection',()=>{
 for(const channel of ['pdf','public']){
  assert.equal(normalizeCvPresentation(null,{channel}).skillsDisplay,'indicator');assert.equal(normalizeCvPresentation({},{channel}).showSkillRatings,true);
  for(const skillsDisplay of ['indicator','list','table'])for(const showSkillRatings of [false,true]){
   const value=normalizeCvPresentation({skillsDisplay,showSkillRatings},{channel});assert.equal(value.skillsDisplay,skillsDisplay);assert.equal(value.showSkillRatings,showSkillRatings);assert.deepEqual(normalizeCvPresentation(value,{channel}),value);
  }
  for(const skillsDisplay of [null,'LIST','bars',{},[]])assert.equal(normalizeCvPresentation({skillsDisplay},{channel}).skillsDisplay,'indicator');
  for(const showSkillRatings of [null,'false',0,{},[]])assert.equal(normalizeCvPresentation({showSkillRatings},{channel}).showSkillRatings,true);
  assert.equal(detectCvLayoutPreset({skillsDisplay:'table'},{channel}),'custom');assert.equal(detectCvLayoutPreset({showSkillRatings:false},{channel}),'custom');
  const reset=applyCvLayoutPreset({skillsDisplay:'table',showSkillRatings:false},'original',{channel});assert.equal(reset.skillsDisplay,'indicator');assert.equal(reset.showSkillRatings,true);
 }
 const cv=normalizeCv({presentation:{skillsDisplay:'list',showSkillRatings:false},publicPresentation:{skillsDisplay:'table',showSkillRatings:true}});assert.equal(cv.presentation.skillsDisplay,'list');assert.equal(cv.publicPresentation.skillsDisplay,'table');
});

test('Skills text rendering preserves ratings and relationships, hides meters/numbers, and never invents zero',()=>{
 const id='96280800-0000-0000-0000-000000000010',certificate='96280800-0000-0000-0000-000000000020';
 const original={first_name:'Fixture',skills:[{id,title:'Research <safe>',organization:'73%',certification_sources:[certificate]},{title:'Unrated'},{title:'Secret',organization:'99%',visible:false}],experience:[{title:'Role',skill_ids:[id]}],certifications:[{id:certificate,title:'Evidence',url:'https://example.test/credential',learned_skills:['Research <safe>']}],languages:[{title:'English',organization:'Advanced'}]};
 for(const skillsDisplay of ['indicator','list','table'])for(const showSkillRatings of [true,false]){
  const cv=normalizeCv({...original,presentation:{skillsDisplay,showSkillRatings}}),before=JSON.stringify(cv),blocks=cvBlocks(cv,config.sections.filter(section=>section.id==='skills')).slice(1),html=cvSkillsMarkup(blocks,e);
  assert.match(html,/Research &lt;safe>/);assert.match(html,/Unrated/);assert.match(html,/Evidence/);assert.doesNotMatch(html,/Secret|99%|>0%/);
  assert.equal(blocks[0].proficiency,73);assert.equal(blocks[1].proficiency,undefined);
  if(!showSkillRatings)assert.doesNotMatch(html,/73%|role="meter"|aria-valuenow/);
  if(skillsDisplay!=='indicator'){assert.doesNotMatch(html,/role="meter"/);if(showSkillRatings)assert.match(html,/73%/);}
  if(skillsDisplay==='table')assert.match(html,/<table.*<th scope="row">/);
  if(skillsDisplay==='list')assert.match(html,/<ul.*<li>/);
  const language=cvBlocks(cv,config.sections.filter(section=>section.id==='languages')).slice(1)[0];assert.equal(language.proficiency,config.languageScale.find(level=>level.label==='Advanced').value);assert.equal(language.skillsLayout,undefined);
  assert.equal(JSON.stringify(cv),before);assert.equal(cv.skills[0].organization,'73%');assert.deepEqual(cv.experience[0].skill_ids,[id]);assert.deepEqual(cv.skills[0].certification_sources,[certificate]);
  assert.doesNotMatch(cvDocument({...cv,presentation:{...cv.presentation,hiddenSections:['skills']}},e),/Research &lt;safe>|Unrated/);
 }
 const legacy=normalizeCv(original),explicit=normalizeCv({...original,presentation:{skillsDisplay:'indicator',showSkillRatings:true}});assert.equal(cvDocument(legacy,e),cvDocument(explicit,e));
});

test('Entry logo anchor preserves semantic title choices without a generated both-mode override',()=>{
 const row={title:'Role',organization:'Company',logo_beside_title:true};assert.equal(profileEntryLogoAnchor(row),'organization');
 assert.equal(profileEntryLogoAnchor({...row,name_as_logo:true,name_logo_target:'title'}),'title');assert.equal(profileEntryLogoAnchor({...row,identity_inline:true}),'title');assert.equal(profileEntryLogoAnchor({...row,organization:''}),'title');assert.equal(profileEntryLogoAnchor({...row,name_as_logo:true,name_logo_target:'organization'}),'organization');
});

test('Entry typography defaults, legacy opacity inheritance and location alignment match both channels',()=>{
 assert.ok(config.presentation.scales.some(field=>field.id==='metadataOpacity'));assert.ok(!config.layoutGroups.some(group=>group.fields.includes('metadataOpacity')));
 for(const channel of ['pdf','public']){
  const defaults=normalizeCvPresentation({}, {channel});assert.equal(defaults.metadataPosition,'left');
  for(const role of config.entryTypography.roles){assert.equal(defaults[role.font],'inherit');const prefix=role.font.slice(0,-4);assert.equal(defaults[prefix+'Scale'],100);assert.equal(defaults[prefix+'Opacity'],['organization','metadata'].includes(role.id)?60:100);}
  const legacy=normalizeCvPresentation({metadataPosition:'right',metadataOpacity:72},{channel});assert.equal(legacy.metadataPosition,'right');assert.equal(legacy.entryOrganizationOpacity,72);assert.equal(legacy.entryMetadataOpacity,72);
  const custom=normalizeCvPresentation({entryTitleFont:'noto-serif',entryOrganizationFont:'invalid',entryTitleScale:999,entryOrganizationScale:-1,entryDescriptionScale:'120',entryMetadataOpacity:200,entryDescriptionOpacity:-1,entryOrganizationOpacity:0,metadataOpacity:72},{channel});
  assert.equal(custom.entryTitleFont,'noto-serif');assert.equal(custom.entryOrganizationFont,'inherit');assert.equal(custom.entryTitleScale,150);assert.equal(custom.entryOrganizationScale,75);assert.equal(custom.entryDescriptionScale,100);assert.equal(custom.entryMetadataOpacity,100);assert.equal(custom.entryDescriptionOpacity,0);assert.equal(custom.entryOrganizationOpacity,0);assert.deepEqual(normalizeCvPresentation(custom,{channel}),custom);
 }
});

test('Profile nationality uses its display name and local historical flag without changing country codes',()=>{
 const items=personalDetailItems({nationality:'IR'});assert.equal(items[0].value,'Iranian');assert.equal(items[0].icon,'core/identity/profile/iran-lion-sun.svg');assert.equal(items[0].preserveColor,true);
 const markup=personalDetailsMarkup({nationality:'IR'},e,()=>'<svg></svg>');assert.match(markup,/ui-nationality-flag/);assert.doesNotMatch(markup,/control-center-nationality-flag|Islamic Republic|🇮🇷/);
 assert.notEqual(personalDetailItems({birth_age:34},{dobDisplay:'age'})[0].icon,personalDetailItems({date_of_birth:'1992-10-07'})[0].icon);
});

test('Nationality picker binds only nationality and reads the shared catalog without migrating stored codes',async()=>{
 const source=await readFile(new URL('../assets/js/layers/control-center/operations/profile-personal.js',import.meta.url),'utf8'),profile=await readFile(new URL('../assets/js/layers/control-center/operations/profile.js',import.meta.url),'utf8'),personal=JSON.parse(await readFile(new URL('../assets/data/control-center/profile-personal.json',import.meta.url),'utf8'));
 assert.match(source,/shared\/nationality-picker\.js/);assert.match(source,/nationalities\.json/);assert.match(source,/select\[name="nationality"\]/);assert.match(source,/value:country\.code/);assert.match(source,/flagSrc:assetUrl/);assert.match(source,/flagText:country\.flag/);assert.doesNotMatch(source,/nationalityDisplay|country_code/);assert.equal(Object.hasOwn(personal,'nationalityDisplay'),false);assert.match(profile,/bindPersonalFields\(content\.querySelector\('\[data-personal-profile\]'\),icon\)/);
});

test('Skills and language layouts retain bounded compact view preferences',()=>{
 for(const meterView of ['default','compact','custom'])assert.equal(normalizeCvPresentation({meterView}).meterView,meterView);
 assert.equal(normalizeCvPresentation({meterView:'invalid'}).meterView,'default');
 assert.equal(normalizeCvPresentation({meterGap:-1}).meterGap,4);
 assert.equal(normalizeCvPresentation({meterGap:1000}).meterGap,96);
 assert.equal(normalizeCvPresentation({meterGap:22}).meterGap,22);
});

test('Calendar age changes before/on/after birthday, including leap day',()=>{
 for(const [today,expected]of [['2026-06-14',25],['2026-06-15',26],['2026-06-16',26]])assert.equal(calendarAge('2000-06-15',today),expected);
 for(const [today,expected]of [['2024-02-28',23],['2024-02-29',24],['2024-03-01',24],['2025-02-28',24],['2025-03-01',25]])assert.equal(calendarAge('2000-02-29',today),expected);
 assert.equal(calendarAge('2000-12-31','2026-01-01'),25);
});
test('Invalid and future birth dates fail closed',()=>{
 for(const birth of ['2025-02-29','2000-02-30','2026-13-01','2026-12-14','1899-12-31','2000-1-01','invalid',null]){
  assert.equal(calendarAge(birth,'2026-12-13'),null);assert.deepEqual(projectBirthDetails({date_of_birth:birth},'age','2026-12-13'),{});
 }
 assert.equal(calendarAge('2000-01-01',new Date('invalid')),null);
});
test('Birth projection removes raw DOB at each reduced precision',()=>{
 const details={date_of_birth:'2000-06-15',nationality:'HR',private:'secret'};
 for(const [mode,key,expected]of [['full-date','date_of_birth','2000-06-15'],['month-year','birth_month','2000-06'],['birth-year','birth_year','2000'],['age','birth_age',26]]){
  const result=projectBirthDetails(details,mode,'2026-12-13');assert.deepEqual(result,{nationality:'HR',[key]:expected});
 }
 assert.deepEqual(projectBirthDetails({birth_age:26},'full-date'),{birth_age:26});
 assert.deepEqual(projectBirthDetails({birth_year:'2000'},'full-date'),{birth_year:'2000'});
 assert.deepEqual(projectBirthDetails({birth_month:'2000-06'},'birth-year'),{birth_year:'2000'});
 assert.deepEqual(projectBirthDetails({birth_month:'2000-06'},'age'),{});
 assert.deepEqual(projectBirthDetails({birth_year:'2000'},'age'),{});
});
test('Both age layouts omit all birth date precision in independently minimized DTOs',()=>{
 const publicPresentation=normalizeCvPresentation({dobDisplay:'age'},{channel:'public'}),presentation=normalizeCvPresentation({dobDisplay:'age'});
 const dto=publicPersonalDetails({date_of_birth:'2000-06-15',personal_visibility:{date_of_birth:'public'}},publicPresentation,'2026-12-13');
 for(const preferences of [publicPresentation,presentation,normalizeCvPresentation({dobDisplay:'full-date'})]){
  const projection=projectBirthDetails(dto,preferences.dobDisplay,'2026-12-13'),items=personalDetailItems(dto,preferences,'2026-12-13');
  assert.deepEqual(projection,{birth_age:26});assert.equal(items[0].label,'Age');assert.equal(items[0].value,'26');assert.equal(items[0].artworkStatus,'available');
  const serialized=JSON.stringify({projection,items});assert.ok(!serialized.includes('2000'));assert.ok(!serialized.includes('2000-06'));assert.ok(!('date_of_birth' in projection));assert.ok(!('birth_month' in projection));assert.ok(!('birth_year' in projection));
 }
});
test('Independent public and PDF DTOs preserve each explicitly consented format',()=>{
 const profile={date_of_birth:'2000-06-15',personal_visibility:{date_of_birth:'public'}};
 for(const [publicMode,pdfMode]of [['age','full-date'],['full-date','age']]){
  const dto={personal_details:publicPersonalDetails(profile,{dobDisplay:publicMode},'2026-12-13'),pdf_personal_details:publicPersonalDetails(profile,{dobDisplay:pdfMode},'2026-12-13')};
  for(const [key,mode]of [['personal_details',publicMode],['pdf_personal_details',pdfMode]])assert.deepEqual(dto[key],mode==='age'?{birth_age:26}:{date_of_birth:'2000-06-15'});
 }
 for(const personal_visibility of [{},{date_of_birth:'private'},{date_of_birth:'recruiters'}])for(const mode of ['age','full-date'])assert.deepEqual(publicPersonalDetails({...profile,personal_visibility},{dobDisplay:mode},'2026-12-13'),{});
});
test('Privacy defaults remain private; display modes do not grant consent',()=>{
 for(const dobDisplay of ['full-date','month-year','birth-year','age']){
  assert.deepEqual(publicPersonalDetails({date_of_birth:'2000-01-01'},{dobDisplay}),{});
  assert.deepEqual(publicPersonalDetails({date_of_birth:'2000-01-01',personal_visibility:{date_of_birth:'recruiters'}},{dobDisplay}),{});
 }
 assert.deepEqual(publicPersonalDetails({date_of_birth:'2000-01-01',personal_visibility:{date_of_birth:'public'}},{dobDisplay:'age'},'2026-12-13'),{birth_age:26});
});
test('Entry dates preserve Present/year strings and month precision omits the day from markup',()=>{
 assert.equal(formatProfileDate('2026-06-15','full-date'),'15 Jun 2026');
 assert.equal(formatProfileDate('2026-06-15','month-year'),'Jun 2026');
 assert.equal(formatProfileDate('2026-06','month-year'),'Jun 2026');
 assert.equal(formatProfileDate('Present','month-year'),'Present');assert.equal(formatProfileDate('2026','month-year'),'2026');
 assert.equal(profileDateMarkup('2026-06-15','month-year',e),'<time datetime="2026-06">Jun 2026</time>');
 assert.equal(normalizeDatePrecision('age'),'full-date');assert.equal(normalizeDobDisplay('unknown'),'full-date');
 assert.equal(entryOptions({dataset:{cvDatePrecision:'month-year'}}).date_precision,'month-year');
});
test('Personal details support minimized DTOs, with registered birthday artwork',()=>{
 assert.equal(personalDetailItems({birth_age:26})[0].value,'26');
 assert.equal(personalDetailItems({birth_year:'2000'})[0].value,'2000');
 assert.equal(personalDetailItems({birth_month:'2000-06'})[0].value,'Jun 2000');
 const html=personalDetailsMarkup({date_of_birth:'2000-06-15'},e,path=>{assert.equal(path,'core/identity/profile/age.svg');return `<span data-icon="${path}"></span>`;},{dobDisplay:'age'},'2026-12-13');
 assert.match(html,/data-icon="core\/identity\/profile\/age.svg"/);assert.doesNotMatch(html,/<circle/);assert.match(html,/aria-label="Age"/);assert.ok(!html.includes('2000-06-15'));
});
test('Link mode helper opts in explicitly without tooltip attributes in opacity mode',()=>{
 assert.equal(profileLinkTooltipClass({}),'ui-hover-tooltip');
 assert.equal(profileLinkTooltipClass({linkInteraction:'opacity'}),'');
 assert.equal(profileLinkAttributes({linkInteraction:'opacity'},'secret tooltip',e),' data-profile-link-interaction="opacity"');
 assert.match(profileLinkAttributes({},'<link>',e),/data-label="&lt;link>"/);
 assert.match(profileLinkAttributes({tooltipContent:'label'},'https://example.test/',e,'Portfolio'),/data-label="Portfolio"/);
 assert.doesNotMatch(profileLinkAttributes({tooltipContent:'label'},'https://example.test/',e,'Portfolio'),/https:/);
 assert.equal(profileLogoScale({},'unregistered'),1);
});
test('Layout date schema normalizes all four modes and rejects invalid values',()=>{
 for(const dobDisplay of ['full-date','month-year','birth-year','age'])assert.equal(normalizeCvPresentation({dobDisplay}).dobDisplay,dobDisplay);
 assert.equal(normalizeCvPresentation({dobDisplay:'invalid'}).dobDisplay,'full-date');
});
test('Production icon scale permits 12px through 72px without widening other role bounds',()=>{
 assert.equal(normalizeCvPresentation({iconLogoScale:0}).iconLogoScale,50);
 assert.equal(normalizeCvPresentation({iconLogoScale:50}).iconLogoScale,50);
 assert.equal(normalizeCvPresentation({iconLogoScale:300}).iconLogoScale,300);
 assert.equal(normalizeCvPresentation({iconLogoScale:301}).iconLogoScale,300);
 assert.equal(profileLogoScale({iconLogoScale:300},'icon'),3);
 for(const role of ['symbol','wordmark','favicon'])assert.equal(normalizeCvPresentation({[role+'LogoScale']:300})[role+'LogoScale'],200);
});
test('Config-owned scale bounds, token defaults and channel values remain independent',()=>{
 const originalScales=config.presentation.scales,originalSelects=config.presentation.selects;
 try{
  config.presentation.scales=[...originalScales,...['icon','symbol','wordmark','favicon'].map(role=>({id:role+'LogoScale',min:50,max:200,default:100})),{id:'logoCompanyGap',min:0,max:64,default:16,defaultToken:'--spacing-md'}];
  config.presentation.selects=[{id:'linkInteraction',default:'tooltip',options:[{id:'tooltip'},{id:'opacity'}]}];
  for(const role of ['icon','symbol','wordmark','favicon']){
   const key=role+'LogoScale';assert.equal(normalizeCvPresentation({[key]:0})[key],50);assert.equal(normalizeCvPresentation({[key]:999})[key],200);assert.equal(normalizeCvPresentation({[key]:NaN})[key],100);
   assert.equal(profileLogoScale({[key]:150},role),1.5);
  }
  assert.ok(!('logoCompanyGap' in normalizeCvPresentation({})));
  assert.equal(normalizeCvPresentation({logoCompanyGap:-1}).logoCompanyGap,0);assert.equal(normalizeCvPresentation({logoCompanyGap:65}).logoCompanyGap,64);
  const pdf=normalizeCvPresentation({iconLogoScale:80,linkInteraction:'opacity'}),publicValue=normalizeCvPresentation({iconLogoScale:150},{channel:'public'});
  assert.equal(pdf.iconLogoScale,80);assert.equal(publicValue.iconLogoScale,150);assert.equal(publicValue.linkInteraction,'tooltip');
 }finally{config.presentation.scales=originalScales;if(originalSelects===undefined)delete config.presentation.selects;else config.presentation.selects=originalSelects;}
});
