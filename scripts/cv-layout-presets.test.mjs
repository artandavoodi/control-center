import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../assets/data/control-center/cv.json' with {type:'json'};
import {normalizeCvPresentation} from '../assets/js/layers/control-center/operations/cv-presentation.js';
import {cvLayoutPresetFields,cvLayoutPresetValues,applyCvLayoutPreset,detectCvLayoutPreset} from '../assets/js/layers/control-center/operations/cv-layout-presets.js';

test('Layout presets use canonical channel defaults and existing supported fields only',()=>{
 assert.deepEqual(config.layoutPresets.items.map(item=>item.id),['original','editorial','compact','spacious']);
 const allowed=new Set([...config.presentation.scales.map(field=>field.id),'nameFont','bodyFont','biographyFont',...config.entryTypography.roles.map(role=>role.font),'sectionSpacing',...config.skillsLayout.fields]);
 for(const channel of ['public','pdf']){
  const defaults=normalizeCvPresentation({},{channel}),fields=cvLayoutPresetFields(channel);
  assert.ok(fields.every(field=>allowed.has(field)));assert.equal(new Set(fields).size,fields.length);
  assert.deepEqual(cvLayoutPresetValues('original',{channel}),Object.fromEntries(fields.filter(field=>Object.hasOwn(defaults,field)).map(field=>[field,defaults[field]])));
  for(const {id}of config.layoutPresets.items){const values=cvLayoutPresetValues(id,{channel}),normalized=normalizeCvPresentation(values,{channel});assert.ok(Object.keys(values).every(field=>fields.includes(field)));for(const [field,value]of Object.entries(values))assert.deepEqual(normalized[field],value);assert.equal(detectCvLayoutPreset(values,{channel}),id);}
 }
 assert.throws(()=>cvLayoutPresetValues('none'),RangeError);assert.throws(()=>cvLayoutPresetValues('custom'),RangeError);assert.throws(()=>cvLayoutPresetFields('private'),RangeError);
});

test('Applying any layout changes only the controlled subset and leaves the other channel untouched',()=>{
 for(const channel of ['public','pdf']){
  const input={...normalizeCvPresentation({nameScale:130,bodyScale:110,dobDisplay:'age',photo:false,useNameLogo:true,nameLogoRole:'symbol',brandLogoRole:'symbol',publicLinksSections:['personal'],hiddenSections:['skills'],textColor:'#123456',qrCaption:'Private caption',motion:{targets:{name:{effect:'reveal',duration:450}}}},{channel}),
   photoData:'user-photo-source',headerData:'user-header-source',logoData:'user-logo-source',brandLogos:{symbol:'user-symbol-source'},contact_overrides:{email:'other@example.test'},unknownSource:{keep:true},sectionSpacing:{experience:{before:40}}};
  const other=normalizeCvPresentation({bodyScale:125},{channel:channel==='pdf'?'public':'pdf'}),snapshot=structuredClone(input),otherSnapshot=structuredClone(other),fields=cvLayoutPresetFields(channel);
  for(const {id}of config.layoutPresets.items){const result=applyCvLayoutPreset(input,id,{channel});assert.equal(detectCvLayoutPreset(result,{channel}),id);for(const field of Object.keys(input).filter(field=>!fields.includes(field)))assert.deepEqual(result[field],input[field],field);assert.equal(result.layoutPreset,undefined);}
  assert.deepEqual(input,snapshot);assert.deepEqual(other,otherSnapshot);
 }
});

test('Original restores shared-token inheritance, custom section spacing and channel geometry only',()=>{
 for(const channel of ['public','pdf']){
  const input=applyCvLayoutPreset({photo:false,photoScale:135,nameLogoScale:145,qr:true,linksDirection:'horizontal',identityGap:42,publicSideMargin:30,footerGap:55,bottomSpacing:90,sectionSpacing:{experience:{before:60}}},'spacious',{channel});
  const result=applyCvLayoutPreset(input,'original',{channel});assert.equal(detectCvLayoutPreset(result,{channel}),'original');assert.equal(result.sectionSpacing,undefined);assert.equal(result.footerGap,undefined);assert.equal(result.bottomSpacing,undefined);assert.equal(result.photo,false);assert.equal(result.photoScale,135);assert.equal(result.nameLogoScale,145);assert.equal(result.qr,true);assert.equal(result.linksDirection,'horizontal');
  if(channel==='public'){assert.equal(result.publicSideMargin,undefined);assert.equal(result.identityGap,42);}else{assert.equal(result.publicSideMargin,30);assert.equal(result.identityGap,normalizeCvPresentation({}).identityGap);}
 }
});

test('Custom detection ignores branding, colors, privacy and Motion but observes manual typography and spacing',()=>{
 for(const channel of ['public','pdf']){
  assert.equal(detectCvLayoutPreset({},{channel}),'original');
  const value=applyCvLayoutPreset({photo:false,dobDisplay:'age',nameLogoRole:'icon',textColor:'#aabbcc',motion:{targets:{panel:{effect:'reveal'}}}},'editorial',{channel}),before=structuredClone(value);
  assert.equal(detectCvLayoutPreset(value,{channel}),'editorial');assert.deepEqual(value,before);
  assert.equal(detectCvLayoutPreset({...value,bodyScale:101},{channel}),'custom');
  assert.equal(detectCvLayoutPreset({...value,entryOrganizationOpacity:37},{channel}),'custom');assert.equal(detectCvLayoutPreset({...value,entryDescriptionOpacity:97},{channel}),'custom');
  const spacing=structuredClone(value);spacing.sectionSpacing.experience.before++;assert.equal(detectCvLayoutPreset(spacing,{channel}),'custom');
  const original=normalizeCvPresentation({},{channel});original.sectionSpacing=Object.fromEntries(config.sections.map(section=>[section.id,{before:channel==='pdf'?original.sectionGap:24,after:0,entry:original.entryGap,details:6}]));assert.equal(detectCvLayoutPreset(original,{channel}),'original');
 }
});

test('Editorial, Compact and Spacious have distinct typography and section density',()=>{
 for(const channel of ['public','pdf']){const editorial=cvLayoutPresetValues('editorial',{channel}),compact=cvLayoutPresetValues('compact',{channel}),spacious=cvLayoutPresetValues('spacious',{channel});assert.equal(editorial.nameFont,'noto-serif');assert.equal(compact.nameFont,'noto');assert.ok(compact.entryGap<editorial.entryGap&&editorial.entryGap<spacious.entryGap);assert.ok(compact.bodyScale<spacious.bodyScale);assert.ok(compact.sectionSpacing.experience.before<editorial.sectionSpacing.experience.before&&editorial.sectionSpacing.experience.before<spacious.sectionSpacing.experience.before);}
});

test('Company spacing is a governed integer-step distance field in its existing layout group',()=>{
 const field=config.presentation.scales.find(field=>field.id==='entryOrganizationGap');assert.deepEqual(field,{id:'entryOrganizationGap',label:'Company spacing',min:0,max:24,step:1,default:0,unit:'px',measurement:'distance',css:'--cv-entry-organization-gap'});assert.ok(config.layoutGroups.find(group=>group.id==='entryOrganization').fields.includes(field.id));assert.equal(normalizeCvPresentation({}).entryOrganizationGap,0);
});
