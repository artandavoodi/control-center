import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
let source,tokens;
test.beforeAll(async()=>{
 tokens=await readFile(new URL('../../registry/tokens/manifests/tokens.css',import.meta.url),'utf8');
 const result=await build({stdin:{resolveDir:fileURLToPath(new URL('../../',import.meta.url)),contents:`
  import {renderCvLayoutControls,applyCvPresentation} from './assets/js/layers/control-center/operations/cv-layout.js';
  import {normalizeCvPresentation} from './assets/js/layers/control-center/operations/cv-presentation.js';
  import {mountCvPublicProfile} from './assets/js/layers/control-center/operations/cv-public-profile.js';
  import {cvPdf} from './assets/js/layers/control-center/operations/cv-pdf.js';
  import {getDocument,GlobalWorkerOptions,OPS} from 'pdfjs-dist/legacy/build/pdf.mjs';
  import worker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
  const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
  let state,current,fill,workerUrl;
  window.mountConditionalLayout=(mode='normal')=>{
   const canvas=document.createElement('canvas');canvas.width=canvas.height=32;canvas.getContext('2d').fillRect(0,0,32,32);const logo=canvas.toDataURL();canvas.getContext('2d').fillStyle='blue';canvas.getContext('2d').fillRect(0,0,32,32);const other=canvas.toDataURL();window.layoutLogo=logo;window.otherLayoutLogo=other;
   current='public';state={};for(const channel of ['public','pdf']){
    const assets=mode==='empty'?{}:mode==='cross-channel'?(channel==='public'?{wordmark:logo}:{symbol:other}):{icon:logo,symbol:logo,wordmark:logo,favicon:logo};
    state[channel]=normalizeCvPresentation({photo:true,qr:false,separator:true,useNameLogo:false,nameScale:channel==='public'?90:110,nameLogoScale:100,nameLogoRole:'wordmark',brandLogoRole:'wordmark',brandLogos:assets},{channel});
   }
   document.body.innerHTML='<div class="control-center-app"><div id="conditional-controls"></div><div id="conditional-public"></div></div>';
   const read=(channel=current)=>state[channel];fill=renderCvLayoutControls(document.getElementById('conditional-controls'),{read,update:(value,channel=current)=>{state[channel]=normalizeCvPresentation(value,{channel});},channel:()=>current,e:escape,icon:()=>'<svg></svg>',nameLogoAssets:()=>({...state.pdf.brandLogos,...state.public.brandLogos}),profile:()=>({})});
  };
  window.layoutState=()=>JSON.parse(JSON.stringify(state));
  window.selectConditionalChannel=channel=>{current=channel;fill();};
  window.setConditionalPreferences=(value,channel=current)=>{state[channel]=normalizeCvPresentation({...state[channel],...value},{channel});fill();};
  window.publicNameBounds=async()=>{
   const host=document.getElementById('conditional-public'),p=state.public;
   mountCvPublicProfile({host,cv:{display_name:'Conditional name',publicPresentation:p},e:escape,icon:()=>'<svg></svg>',chrome:false});await applyCvPresentation(host.firstElementChild,p);
   const image=host.querySelector('h1 img');await image.decode();const box=image.getBoundingClientRect();return {width:box.width,height:box.height,source:image.getAttribute('src')};
  };
  window.pdfNameBounds=async()=>{
   if(!workerUrl){workerUrl=URL.createObjectURL(new Blob([worker],{type:'text/javascript'}));GlobalWorkerOptions.workerSrc=workerUrl;}
   const bytes=await cvPdf({display_name:'Conditional name',presentation:state.pdf},[]),task=getDocument({data:bytes,isEvalSupported:false});
   try{
    const pdf=await task.promise,page=await pdf.getPage(1),ops=await page.getOperatorList(),boxes=[];let matrix=[1,0,0,1,0,0];const stack=[];
    const multiply=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
    for(let i=0;i<ops.fnArray.length;i++){
     const op=ops.fnArray[i],args=ops.argsArray[i];if(op===OPS.save)stack.push(matrix.slice());else if(op===OPS.restore)matrix=stack.pop()||[1,0,0,1,0,0];else if(op===OPS.transform)matrix=multiply(matrix,args);else if(op===OPS.paintImageXObject||op===OPS.paintInlineImageXObject)boxes.push({width:Math.hypot(matrix[0],matrix[1]),height:Math.hypot(matrix[2],matrix[3])});
    }
    return boxes;
   }finally{await task.destroy();}
  };
 `},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.ttf':'binary','.css':'text'},logLevel:'silent',plugins:[{name:'conditional-pdf-worker',setup(build){build.onLoad({filter:/pdf\.worker\.mjs$/},async args=>({contents:await readFile(args.path,'utf8'),loader:'text'}));}}]});source=result.outputFiles[0].text;
});
test.beforeEach(async({page})=>{
 await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');await page.addStyleTag({content:tokens});await page.addStyleTag({url:'/assets/css/layers/control-center/operations.css'});await page.addScriptTag({content:source});await page.evaluate(()=>window.mountConditionalLayout());
});
const control=(page,name)=>page.locator('#conditional-controls [name="'+name+'"]');
async function setRange(page,name,value){await control(page,name).evaluate((input,value)=>{input.value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}));},value);}

test('Name toggle switches text/logo controls without losing either channel settings',async({page})=>{
 await expect(control(page,'nameFont')).toBeVisible();await expect(control(page,'nameScale')).toBeVisible();await expect(control(page,'nameLogoRole')).toBeHidden();await expect(control(page,'nameLogoScale')).toBeHidden();
 await control(page,'useNameLogo').check();await expect(control(page,'nameFont')).toBeHidden();await expect(control(page,'nameScale')).toBeHidden();await expect(control(page,'nameLogoRole')).toBeVisible();await expect(control(page,'nameLogoScale')).toBeVisible();await expect(control(page,'namePosition')).toBeVisible();
 await setRange(page,'nameLogoScale',175);await control(page,'useNameLogo').uncheck();await expect(control(page,'nameScale')).toHaveValue('90');
 await page.evaluate(()=>window.selectConditionalChannel('pdf'));await expect(control(page,'useNameLogo')).not.toBeChecked();await control(page,'useNameLogo').check();await setRange(page,'nameLogoScale',25);
 await page.evaluate(()=>window.selectConditionalChannel('public'));await expect(control(page,'useNameLogo')).not.toBeChecked();await control(page,'useNameLogo').check();await expect(control(page,'nameLogoScale')).toHaveValue('175');
 const state=await page.evaluate(()=>window.layoutState());expect(state.public.nameScale).toBe(90);expect(state.pdf.nameScale).toBe(110);expect(state.pdf.nameLogoScale).toBe(25);
});
test('Public footer controls retain section choices independently of PDF link placement',async({page})=>{
 const sections=page.locator('#conditional-controls [data-layout-group=links] [data-public-links-sections]');await expect(sections).toHaveCount(0);await control(page,'publicLinksPlacement').selectOption('footer');await expect(sections).toBeVisible();const profile=sections.getByRole('switch',{name:'Profile',exact:true});await expect(profile).toHaveAttribute('aria-checked','true');await profile.click();await expect(profile).toHaveAttribute('aria-checked','false');
 let state=await page.evaluate(()=>window.layoutState());expect(state.public.publicLinksSections).not.toContain('personal');expect(state.pdf.publicLinksSections).toContain('personal');expect(state.pdf.linksPlacement).toBe('header');
 await control(page,'publicLinksPlacement').selectOption('tab');await expect(sections).toHaveCount(0);await control(page,'publicLinksPlacement').selectOption('footer');await expect(sections.getByRole('switch',{name:'Profile',exact:true})).toHaveAttribute('aria-checked','false');await page.getByRole('button',{name:'Section order',exact:true}).click();const order=page.getByRole('dialog',{name:'Section order',exact:true});await expect(order.getByRole('combobox')).toHaveCount(0);await expect(order.locator('[data-public-links-sections]')).toHaveCount(0);await expect(order.getByRole('button',{name:'Reorder Links',exact:true})).toHaveCount(0);await order.getByRole('switch',{name:'Show Portfolio',exact:true}).click();state=await page.evaluate(()=>window.layoutState());expect(state.public.hiddenSections).toEqual(['projects']);expect(state.pdf.hiddenSections).toEqual([]);await order.getByRole('button',{name:'Close section order',exact:true}).click();await page.evaluate(()=>window.selectConditionalChannel('pdf'));await expect(control(page,'publicLinksPlacement')).toBeHidden();await expect(control(page,'linksPlacement')).toBeVisible();
});
test('Tooltip labels and PDF section markers reveal only their relevant controls',async({page})=>{
 await expect(control(page,'tooltipContent')).toBeVisible();await control(page,'linkInteraction').selectOption('opacity');await expect(control(page,'tooltipContent')).toBeHidden();await control(page,'linkInteraction').selectOption('tooltip');await control(page,'tooltipContent').selectOption('label');await expect(control(page,'sectionHeadingScale')).toBeHidden();await page.evaluate(()=>window.selectConditionalChannel('pdf'));await expect(control(page,'tooltipContent')).toBeHidden();await expect(control(page,'sectionHeadingScale')).toBeVisible();await expect(control(page,'sectionMarkerSize')).toBeHidden();await control(page,'sectionMarker').selectOption('dot');await expect(control(page,'sectionMarkerSize')).toBeVisible();await expect(control(page,'sectionGuideWidth')).toBeHidden();await control(page,'sectionMarker').selectOption('guide');await expect(control(page,'sectionGuideWidth')).toBeVisible();
});
test('Photo, QR, caption and divider subcontrols follow true feature toggles',async({page})=>{
 await control(page,'photo').uncheck();for(const name of ['photoPosition','photoShape','photoScale','photoBorderWidth'])await expect(control(page,name)).toBeHidden();
 await page.evaluate(()=>window.selectConditionalChannel('pdf'));await expect(control(page,'photo')).toBeChecked();await control(page,'photo').uncheck();await expect(control(page,'identityGap')).toBeHidden();await control(page,'photo').check();await expect(control(page,'identityGap')).toBeVisible();
 for(const name of ['qrPlacement','qrPosition','qrSize','qrCaptionVisible','qrCaption','qrCaptionPosition','qrCaptionScale'])await expect(control(page,name)).toBeHidden();
 await control(page,'qr').check();for(const name of ['qrPlacement','qrPosition','qrSize','qrCaptionVisible'])await expect(control(page,name)).toBeVisible();
 await control(page,'qrCaptionVisible').uncheck();for(const name of ['qrCaption','qrCaptionPosition','qrCaptionScale'])await expect(control(page,name)).toBeHidden();await control(page,'qrCaptionVisible').check();await expect(control(page,'qrCaption')).toBeVisible();
 await control(page,'separator').uncheck();await expect(control(page,'separatorGap')).toBeHidden();await control(page,'separator').check();await expect(control(page,'separatorGap')).toBeVisible();
 await page.evaluate(()=>window.selectConditionalChannel('public'));await expect(control(page,'qr')).toBeHidden();await expect(control(page,'qrSize')).toBeHidden();await expect(control(page,'photo')).not.toBeChecked();
});
test('Header effects require header image or color and remain public-only',async({page})=>{
 for(const name of ['headerInset','headerFade','headerBlur'])await expect(control(page,name)).toBeHidden();
 await page.evaluate(()=>window.setConditionalPreferences({headerColor:'#123456'}));for(const name of ['headerInset','headerFade','headerBlur'])await expect(control(page,name)).toBeVisible();
 await page.evaluate(()=>window.setConditionalPreferences({headerColor:undefined}));await expect(control(page,'headerFade')).toBeHidden();
 await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=16;window.setConditionalPreferences({headerData:canvas.toDataURL('image/jpeg')});});await expect(control(page,'headerFade')).toBeVisible();
 await page.evaluate(()=>window.selectConditionalChannel('pdf'));await expect(page.locator('[data-branding=headerData]')).toBeHidden();await expect(control(page,'headerFade')).toBeHidden();
});
test('Standalone logo controls disappear when the same artwork is used for the name',async({page})=>{
 await expect(control(page,'logoPosition')).toBeVisible();await control(page,'useNameLogo').check();await expect(control(page,'logoPosition')).toBeHidden();await expect(control(page,'logoNameGap')).toBeHidden();
 await page.evaluate(()=>window.setConditionalPreferences({brandLogoRole:'symbol',brandLogos:{...window.layoutState().public.brandLogos,symbol:window.otherLayoutLogo}}));await expect(control(page,'logoPosition')).toBeVisible();await expect(control(page,'logoNameGap')).toBeVisible();expect(await page.evaluate(()=>Object.hasOwn(window.layoutState().public,'hasStandaloneLogo'))).toBe(false);
});
test('Missing roles are disabled and existing cross-channel assets are copied before selection',async({page})=>{
 await page.evaluate(()=>window.mountConditionalLayout('cross-channel'));await control(page,'useNameLogo').check();const role=control(page,'nameLogoRole');await expect(role.locator('option[value=icon]')).toHaveJSProperty('disabled',true);await expect(role.locator('option[value=favicon]')).toHaveJSProperty('disabled',true);await expect(role.locator('option[value=symbol]')).toHaveJSProperty('disabled',false);await role.selectOption('symbol');
 const state=await page.evaluate(()=>window.layoutState());expect(state.public.brandLogos.symbol).toBe(state.pdf.brandLogos.symbol);expect(state.public.nameLogoRole).toBe('symbol');expect((await page.evaluate(()=>window.publicNameBounds())).source).toBe(state.pdf.brandLogos.symbol);
 await page.evaluate(()=>window.mountConditionalLayout('empty'));await control(page,'useNameLogo').click();await expect(control(page,'useNameLogo')).not.toBeChecked();await expect(control(page,'nameLogoRole')).toBeHidden();
});
test('Legacy icon name ignores old text scale while retaining actual role-scaled public/PDF bounds',async({page})=>{
 for(const nameScale of [75,150]){
  await page.evaluate(nameScale=>{for(const channel of ['public','pdf'])window.setConditionalPreferences({useNameLogo:true,nameLogoRole:'icon',nameScale,nameLogoScale:undefined,iconLogoScale:200},channel);},nameScale);
  const state=await page.evaluate(()=>window.layoutState());expect(state.public.nameLogoScale).toBe(100);expect(state.pdf.nameLogoScale).toBe(100);expect(state.public.iconLogoScale).toBe(200);
  const publicBox=await page.evaluate(()=>window.publicNameBounds()),pdf=await page.evaluate(()=>window.pdfNameBounds());expect(publicBox.width).toBeCloseTo(48,1);expect(publicBox.height).toBeCloseTo(48,1);expect(pdf).toHaveLength(1);expect(pdf[0].width).toBeCloseTo(36,1);expect(pdf[0].height).toBeCloseTo(36,1);
 }
 await page.evaluate(()=>{for(const channel of ['public','pdf'])window.setConditionalPreferences({nameLogoScale:25},channel);});
 expect((await page.evaluate(()=>window.publicNameBounds())).width).toBeCloseTo(12,1);expect((await page.evaluate(()=>window.pdfNameBounds()))[0].width).toBeCloseTo(9,1);
});
for(const role of ['icon','symbol','wordmark','favicon'])test('Dedicated nameLogoScale changes actual public/PDF '+role+' bounds independently',async({page})=>{
 test.setTimeout(60000);const boxes={};
 for(const scale of [25,200]){
  await page.evaluate(({role,scale})=>{window.setConditionalPreferences({useNameLogo:true,nameLogoRole:role,nameLogoScale:scale},'public');window.setConditionalPreferences({useNameLogo:true,nameLogoRole:role,nameLogoScale:scale},'pdf');},{role,scale});
  boxes[scale]={public:await page.evaluate(()=>window.publicNameBounds()),pdf:await page.evaluate(()=>window.pdfNameBounds())};expect(boxes[scale].pdf).toHaveLength(1);
 }
 expect(boxes[200].public.width/boxes[25].public.width).toBeCloseTo(8,1);expect(boxes[200].public.height/boxes[25].public.height).toBeCloseTo(8,1);expect(boxes[200].pdf[0].width/boxes[25].pdf[0].width).toBeCloseTo(8,1);expect(boxes[200].pdf[0].height/boxes[25].pdf[0].height).toBeCloseTo(8,1);
 const state=await page.evaluate(()=>window.layoutState());expect(state.public.nameScale).toBe(90);expect(state.pdf.nameScale).toBe(110);
});
