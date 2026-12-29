import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const liveUrl=process.env.CONTROL_PUBLIC_PROFILE_URL;
let source,tokens;
test.beforeAll(async()=>{
 tokens=await readFile(new URL('../../registry/tokens/manifests/tokens.css',import.meta.url),'utf8');
 const result=await build({stdin:{resolveDir:fileURLToPath(new URL('../../',import.meta.url)),contents:`
  import {normalizeCv} from './assets/js/layers/control-center/operations/cv-model.js';
  import {mountCvPublicProfile} from './assets/js/layers/control-center/operations/cv-public-profile.js';
  import {monochromeIcon} from './assets/js/layers/control-center/operations/assets.js';
  const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
  window.mountAlignmentProfile=(scale,record)=>{
   // A wide source detects accidental intrinsic-width use instead of a square icon box.
   const canvas=document.createElement('canvas');canvas.width=240;canvas.height=24;canvas.getContext('2d').fillRect(0,0,240,24);const logo=canvas.toDataURL('image/png');
   const fixture={first_name:'Alignment',last_name:'Fixture',email:'long-public-address-for-layout@example.test',phone:'+385912345678',location:'Zagreb',
    personal_details:{birth_age:34,nationality:'HR',place_of_birth:'Zagreb'},pdf_personal_details:{birth_age:34},
    skills:[{title:'Research',organization:'75%',logos:{icon:logo}},{title:'Named skill',organization:'50%',logos:{icon:logo},name_as_logo:true,name_logo_role:'icon',name_logo_target:'title'}],
    certifications:[{title:'Independent Certificate',start:'2025-01-15',logos:{icon:logo}},
     {title:'Institution Certificate',organization:'Institute',start:'2025-01-15',logos:{icon:logo}},
     {title:'Named Certificate',start:'2025-01-15',logos:{icon:logo},name_as_logo:true,name_logo_role:'icon',name_logo_target:'title'}],
    publicPresentation:{photo:false,dobDisplay:'age',entryLogoRole:'icon',iconLogoScale:scale,publicSideMargin:32,logoCompanyGap:16}};
   document.body.dataset.cvPublic='true';document.body.innerHTML='<div class="control-center-app"><main class="control-center-cv-public"><div id="alignment-profile"></div></main></div>';
   const cv=normalizeCv(record||fixture);
   mountCvPublicProfile({host:document.getElementById('alignment-profile'),cv,e:escape,chrome:false,icon:monochromeIcon});
  };
 `},bundle:true,write:false,platform:'browser',format:'iife',logLevel:'silent'});source=result.outputFiles[0].text;
});

async function setup(page){
 await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');
 await page.addStyleTag({content:tokens});await page.addStyleTag({url:'/assets/css/layers/control-center/operations.css'});await page.addScriptTag({content:source});
}
async function square(image,size){
 await expect(image).toBeVisible();await expect(image).toHaveCSS('width',size+'px');await expect(image).toHaveCSS('height',size+'px');await expect(image).toHaveCSS('object-fit','contain');
}
async function centersMatch(first,second){
 const a=await first.boundingBox(),b=await second.boundingBox();expect(a).not.toBeNull();expect(b).not.toBeNull();expect(Math.abs(a.y+a.height/2-b.y-b.height/2)).toBeLessThan(2);
}
async function ageOneLine(page,expected='34'){
 const age=page.getByLabel('Age',{exact:true}),value=age.locator(':scope > span').last();await expect(age).toBeVisible();await expect(value).toHaveText(expected);
 const geometry=await value.evaluate(node=>{const range=node.ownerDocument.createRange();range.selectNodeContents(node);return {lines:[...range.getClientRects()].filter(box=>box.width>0).map(box=>({top:box.top,height:box.height})),width:node.getBoundingClientRect().width,textWidth:range.getBoundingClientRect().width};});
 expect(new Set(geometry.lines.map(line=>Math.round(line.top)))).toHaveProperty('size',1);expect(geometry.width+1).toBeGreaterThanOrEqual(geometry.textWidth);
 await expect(value).toHaveCSS('white-space','nowrap');await expect(age).toHaveAttribute('data-personal-field','date_of_birth');await expect(age).toHaveCSS('flex-shrink','0');
 const artwork=age.locator(':scope > .control-center-operation-icon');await expect(artwork).toHaveAttribute('data-ui-icon-mask','');await expect(artwork).toHaveCSS('flex-shrink','0');
 await expect(artwork).toHaveAttribute('style',/core\/identity\/profile\/age\.svg/);await expect(age.locator(':scope > svg')).toHaveCount(0);
 const box=await artwork.boundingBox();expect(box).not.toBeNull();expect(box.width).toBeGreaterThan(0);expect(box.height).toBeGreaterThan(0);
}

for(const [scale,size]of [[100,24],[200,48],[300,72]]){
 test('Age 34 stays on one line with '+size+'px icon layout',async({page})=>{
  await setup(page);await page.evaluate(scale=>window.mountAlignmentProfile(scale),scale);
  await page.screenshot({path:test.info().outputPath('age-'+size+'.png'),fullPage:true});await ageOneLine(page);
 });
 test('Skills and certificate icons align with names at '+size+'px',async({page})=>{
  await setup(page);await page.evaluate(scale=>window.mountAlignmentProfile(scale),scale);
  await page.getByRole('tab',{name:'Skills',exact:true}).click();
  const skills=page.locator('[data-workspace-panel=skills] .ui-proficiency-row'),skill=skills.nth(0),skillIcon=skill.locator('img');
  await square(skillIcon,size);await expect(skillIcon).toHaveAttribute('data-logo-role','icon');await centersMatch(skillIcon,skill.getByText('Research',{exact:true}));
  const named=skills.nth(1);await square(named.locator('img'),size);await centersMatch(named.locator('img'),named.locator(':scope > span').last());
  await page.screenshot({path:test.info().outputPath('skills-'+size+'.png'),fullPage:true});
  await page.getByRole('tab',{name:'Certifications',exact:true}).click();
  const rows=page.locator('[data-workspace-panel=certifications] .control-center-cv-public-entry');
  const independent=rows.nth(0).locator('.control-center-cv-public-entry-logo img');await square(independent,size);
  await expect(rows.nth(0)).toHaveAttribute('data-has-logo-column','true');
  const alignment=await rows.nth(0).evaluate(node=>{const image=node.querySelector('.control-center-cv-public-entry-logo img').getBoundingClientRect(),box=node.querySelector('[data-entry-title]').getBoundingClientRect();return {center:Math.abs(image.top+image.height/2-box.top-box.height/2),gap:box.left-image.right};});
  expect(alignment).not.toBeNull();expect(alignment.center).toBeLessThan(2);expect(alignment.gap).toBeGreaterThanOrEqual(0);expect(alignment.gap).toBeLessThanOrEqual(32);
  const employer=rows.nth(1).locator('div.control-center-profile-employer'),companyIcon=rows.nth(1).locator('.control-center-cv-public-entry-logo img');await square(companyIcon,size);await centersMatch(companyIcon,employer.getByText('Institute',{exact:true}));
  await square(rows.nth(2).locator('.control-center-cv-public-entry-logo img'),size);await centersMatch(rows.nth(2).locator('.control-center-cv-public-entry-logo img'),rows.nth(2).locator('[data-entry-title]'));await page.screenshot({path:test.info().outputPath('certificates-'+size+'.png'),fullPage:true});
 });
}

test('Company rows and heading rows remain independently selectable after shared alignment',async({page})=>{
 await setup(page);await page.evaluate(()=>window.mountAlignmentProfile(300));await page.getByRole('tab',{name:'Certifications',exact:true}).click();
 const institution=page.locator('[data-workspace-panel=certifications] .control-center-cv-public-entry').nth(1);
 await expect(institution.locator('.control-center-profile-employer')).toHaveCount(2);
 const company=institution.locator('div.control-center-profile-employer'),heading=institution.locator('h2.control-center-profile-employer');await expect(company).toHaveCount(1);await expect(heading).toHaveCount(1);
 await expect(company).toHaveText('Institute');await expect(heading.locator('[data-entry-title]')).toHaveText('Institution Certificate');await square(institution.locator('.control-center-cv-public-entry-logo img'),72);
});
test('Inline career identities align icon title and issuer while keeping details below',async({page})=>{
 await setup(page);await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=32;canvas.getContext('2d').fillRect(8,8,16,16);const logo=canvas.toDataURL(),row={title:'Qualification',organization:'Institute',entry_display:'inline',description:'Readable supporting details.',logos:{icon:logo}};
  window.mountAlignmentProfile(null,{first_name:'Inline',last_name:'Profile',experience:[row],education:[row],certifications:[row],skills:[{title:'Design',organization:'75%',description:'Practical design experience.'}],publicPresentation:{photo:false,iconLogoScale:100,metadataOpacity:40}});
 });
 for(const section of ['Experience','Education','Certifications']){
  await page.getByRole('tab',{name:section,exact:true}).click();const panel=page.getByRole('tabpanel',{name:section,exact:true}),identity=panel.locator('.control-center-profile-inline-identity'),logo=identity.locator('img'),title=identity.locator('[data-entry-title]'),issuer=identity.locator('.control-center-cv-public-organization');await square(logo,24);await centersMatch(logo,title);await centersMatch(title,issuer);const a=await logo.boundingBox(),b=await title.boundingBox(),c=await issuer.boundingBox();expect(a.x+a.width).toBeLessThanOrEqual(b.x);expect(b.x+b.width).toBeLessThanOrEqual(c.x);await expect(issuer).toHaveCSS('opacity','0.4');await expect(panel.getByText('Readable supporting details.',{exact:true})).toBeVisible();
 }
 await page.getByRole('tab',{name:'Skills',exact:true}).click();await expect(page.getByText('Practical design experience.',{exact:true})).toBeVisible();expect(await page.locator('body').evaluate(node=>node.scrollWidth<=innerWidth)).toBe(true);
});

test('Current public record reproduction is read-only and uses current source rendering',async({page})=>{
 test.skip(!liveUrl,'Set CONTROL_PUBLIC_PROFILE_URL to the user-provided current public record URL.');
 const url=new URL(liveUrl);expect(url.protocol).toBe('https:');expect(url.pathname).toBe('/profile/');
 let record;await page.route('https://*.supabase.co/**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(request.method()==='POST'&&/^\/rest\/v1\/rpc\/control_center_public_(cv|profile)$/.test(path)){
   const response=await route.fetch();expect(response.ok()).toBe(true);record=await response.json();await route.fulfill({response});return;
  }
  if(!['GET','HEAD','OPTIONS'].includes(request.method()))throw Error('Read-only reproduction blocked unexpected request: '+request.method()+' '+path);
  await route.continue();
 });
 await page.goto(url.href);await expect.poll(()=>Boolean(record)).toBe(true);
 await page.screenshot({path:test.info().outputPath('current-public-before.png'),fullPage:true});
 await page.unrouteAll({behavior:'wait'});await setup(page);await page.evaluate(record=>window.mountAlignmentProfile(null,record),record);
 const age=record.personal_details?.birth_age;expect(Number.isInteger(age),'Current public record must contain the age-only DTO being reproduced').toBe(true);await ageOneLine(page,String(age));
 await page.screenshot({path:test.info().outputPath('current-public-age.png'),fullPage:true});
 let examined=0;
 for(const section of ['skills','certifications']){
  if(!(record[section]||[]).some(row=>row.visible!==false&&(row.title||row.organization)))continue;
  await page.locator('[data-workspace-tab="'+section+'"]').click();
  const images=page.locator('[data-workspace-panel="'+section+'"] img[data-logo-role=icon]');
  for(const image of await images.all()){
   examined++;
   const box=await image.boundingBox();expect(box).not.toBeNull();expect(Math.abs(box.width-box.height)).toBeLessThan(1);expect(box.width).toBeGreaterThanOrEqual(12);expect(box.width).toBeLessThanOrEqual(72);
  }
  await page.screenshot({path:test.info().outputPath('current-public-'+section+'.png'),fullPage:true});
 }
 expect(examined,'Current public record must exercise skill/certificate icon artwork').toBeGreaterThan(0);
});
