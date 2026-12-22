import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCvPresentation,layoutFieldVisible} from '../assets/js/layers/control-center/operations/cv-presentation.js';
import {usedProfileLogoRoles} from '../assets/js/layers/control-center/operations/cv-logo.js';
import {profileLogoScale} from '../assets/js/layers/control-center/operations/cv-presentation-layout.js';
import {orderedProfileSections} from '../assets/js/layers/control-center/operations/cv-section-order.js';

const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==';
const visible=(id,values,channel='public',channels)=>layoutFieldVisible({id,...(channels?{channels}:{})},values,channel);
test('Section visibility, hover labels and PDF marker sizes are bounded per layout',()=>{
 const p=normalizeCvPresentation({hiddenSections:['skills','skills','personal','unknown'],tooltipContent:'label',sectionMarker:'guide',sectionMarkerSize:99,sectionGuideWidth:0,sectionHeadingScale:999,sectionHeadingGap:-1});assert.deepEqual(p.hiddenSections,['skills']);assert.equal(p.tooltipContent,'label');assert.equal(p.sectionMarker,'guide');assert.equal(p.sectionMarkerSize,8);assert.equal(p.sectionGuideWidth,0.5);assert.equal(p.sectionHeadingScale,175);assert.equal(p.sectionHeadingGap,0);assert(!orderedProfileSections(p).some(section=>section.id==='skills'));assert.equal(normalizeCvPresentation({}).sectionMarker,'plain');assert.equal(normalizeCvPresentation({}).tooltipContent,'url');
});
test('Name logo size has independent bounds and retains legacy name scale only as fallback',()=>{
 assert.equal(normalizeCvPresentation({nameScale:120}).nameLogoScale,120);
 assert.equal(normalizeCvPresentation({nameScale:120,nameLogoScale:25}).nameLogoScale,25);
 assert.equal(normalizeCvPresentation({nameScale:120,nameLogoScale:200}).nameScale,120);
 assert.equal(normalizeCvPresentation({nameLogoScale:1}).nameLogoScale,25);
 assert.equal(normalizeCvPresentation({nameLogoScale:201}).nameLogoScale,200);
 assert.equal(normalizeCvPresentation({nameLogoScale:NaN}).nameLogoScale,100);
 assert.equal(normalizeCvPresentation({wordmarkLogoScale:1}).wordmarkLogoScale,25);
});
test('Legacy icon names ignore text name scale and retain their existing role scale',()=>{
 for(const channel of ['public','pdf']){
  const icon=normalizeCvPresentation({useNameLogo:true,nameLogoRole:'icon',nameScale:75,iconLogoScale:200},{channel});
  assert.equal(icon.nameScale,75);assert.equal(icon.nameLogoScale,100);assert.equal(icon.iconLogoScale,200);assert.equal(profileLogoScale(icon,'icon'),2);
  assert.equal(normalizeCvPresentation(icon,{channel}).nameLogoScale,100);
  for(const role of ['wordmark','symbol','favicon'])assert.equal(normalizeCvPresentation({nameLogoRole:role,nameScale:75},{channel}).nameLogoScale,75);
  for(const role of ['icon','wordmark','symbol','favicon'])for(const scale of [25,100,200])assert.equal(normalizeCvPresentation({nameLogoRole:role,nameScale:75,nameLogoScale:scale},{channel}).nameLogoScale,scale);
 }
});
test('Conditional hiding preserves stored child settings rather than clearing them',()=>{
 const input={useNameLogo:false,nameScale:115,nameLogoScale:175,nameLogoRole:'symbol',photo:false,photoScale:130,photoPosition:'right',qr:false,qrCaptionVisible:false,qrCaption:'Retained caption',qrSize:96};
 const p=normalizeCvPresentation(input);for(const [key,value]of Object.entries(input))assert.equal(p[key],value,key);
 const shown=normalizeCvPresentation({...p,useNameLogo:true,photo:true,qr:true,qrCaptionVisible:true});assert.equal(shown.nameLogoScale,175);assert.equal(shown.nameScale,115);assert.equal(shown.qrCaption,'Retained caption');
});
test('Public footer sections stay independent from the compact PDF links placement',()=>{
 const p=normalizeCvPresentation({publicLinksPlacement:'footer',publicLinksSections:['personal','skills','skills','invalid'],linksPlacement:'header'});
 assert.equal(p.publicLinksPlacement,'footer');assert.deepEqual(p.publicLinksSections,['personal','skills']);assert.equal(p.linksPlacement,'header');
 assert.deepEqual(normalizeCvPresentation({publicLinksSections:[]}).publicLinksSections,[]);
 assert.equal(normalizeCvPresentation({publicLinksPlacement:'invalid'}).publicLinksPlacement,'tab');
});
test('Visibility honors channel restrictions, OR alternatives, AND clauses and used-role arrays',()=>{
 assert.equal(visible('nameFont',{useNameLogo:false}),true);assert.equal(visible('nameFont',{useNameLogo:true}),false);
 assert.equal(visible('nameLogoScale',{useNameLogo:true}),true);assert.equal(visible('nameLogoScale',{useNameLogo:false}),false);
 assert.equal(visible('photoScale',{photo:false}),false);assert.equal(visible('photoScale',{photo:true}),true);
 assert.equal(visible('qrCaption',{qr:true,qrCaptionVisible:false},'pdf'),false);assert.equal(visible('qrCaption',{qr:true,qrCaptionVisible:true},'pdf'),true);
 assert.equal(visible('qrSize',{qr:true},'public',['pdf']),false);
 assert.equal(visible('headerFade',{}),false);assert.equal(visible('headerFade',{headerColor:'#123456'}),true);assert.equal(visible('headerFade',{headerData:'saved image'}),true);
 assert.equal(visible('iconLogoScale',{usedLogoRoles:['wordmark']}),false);assert.equal(visible('iconLogoScale',{usedLogoRoles:['wordmark','icon']}),true);
 assert.equal(visible('logoPosition',{hasStandaloneLogo:false}),false);assert.equal(visible('logoPosition',{hasStandaloneLogo:true}),true);
});
test('Used logo roles follow actual fallback, hidden rows, name replacement and link display',()=>{
 const p=normalizeCvPresentation({entryLogoRole:'icon',linksStyle:'icon',languageIcons:false});
 const profile={experience:[{title:'Fallback',logos:{symbol:png}}],education:[{title:'Hidden',visible:false,logos:{favicon:png}}],languages:[{title:'English',logos:{favicon:png}}],skills:[{title:'Replacement',name_as_logo:true,name_logo_role:'wordmark',logos:{wordmark:png}}],links:[{label:'Public',url:'https://example.test',logos:{icon:png}},{visible:false,logos:{favicon:png}}]};
 assert.deepEqual(usedProfileLogoRoles(profile,p),['icon','symbol','wordmark']);
 assert.deepEqual(usedProfileLogoRoles(profile,{...p,linksStyle:'label'}),['symbol','wordmark']);
 assert.deepEqual(usedProfileLogoRoles(profile,{...p,linksStyle:'external'}),['symbol','wordmark']);
 assert.deepEqual(usedProfileLogoRoles({},normalizeCvPresentation({useNameLogo:true,nameLogoRole:'wordmark',brandLogoRole:'wordmark',brandLogos:{wordmark:png}})),['wordmark']);
 assert.deepEqual(usedProfileLogoRoles({},p),[]);
});
