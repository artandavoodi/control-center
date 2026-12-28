import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';

const account='96000000-0000-0000-0000-000000000091',identifier='96000000-0000-0000-0000-000000000093';
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><defs><linearGradient id="paint"><stop stop-color="#123456"/><stop offset="1" stop-color="#abcdef"/></linearGradient></defs><path fill="url(#paint)" d="M4 4H110V32H4Z"/></svg>';
let bundle;
test.beforeAll(async()=>{
 const canonicalSvg={name:'canonical-svg-owner',setup(b){if(process.env.CV_SVG_OWNER_MODULE)b.onResolve({filter:/(?:^|\/)logo-asset\.js$/},()=>({path:resolve(process.env.CV_SVG_OWNER_MODULE)}));}};
 const result=await build({stdin:{resolveDir:new URL('../../',import.meta.url).pathname,contents:`import {createClient} from '@supabase/supabase-js';import {bindCvLibrary} from './assets/js/layers/control-center/operations/cv-library.js';import {bindCvLogo} from './assets/js/layers/control-center/operations/cv-logo.js';const client=createClient('https://asset-fixture.invalid','test-public-key',{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:'Bearer synthetic-token'}}}),readUser=client.auth.getUser.bind(client.auth);client.auth.getUser=()=>readUser('synthetic-token');const user={id:'${account}'};bindCvLibrary({host:document.querySelector('#library'),client,user,isCurrent:()=>true,e:String,icon:()=>'',synchronize:async()=>{if(window.svgSyncError)throw Error(window.svgSyncError);}})();bindCvLogo({entry:document.querySelector('#entry'),icon:()=>'',changed:()=>{},status:document.querySelector('#entry-status')});window.libraryReady=true;`},bundle:true,format:'esm',write:false,loader:{'.css':'text','.ttf':'binary'},plugins:[canonicalSvg,{name:'worker-text',setup(b){b.onLoad({filter:/pdf\.worker\.mjs$/},()=>({contents:'',loader:'text'}));}}]});bundle=result.outputFiles[0].text;
});
async function fixture(page,{storageError=false,source=svg}={}){
 const records=[],uploads=[];let release;const uploadStarted=new Promise(resolve=>release=resolve);
 await page.addInitScript(()=>{
  const send=window.fetch.bind(window);window.svgOriginals=[];
  window.fetch=async(input,options)=>{
   if(String(input).includes('/storage/v1/object/control-center-cv-files/')&&options?.method==='POST'){
    const body=options.body,original=body instanceof FormData?[...body.values()].find(value=>value instanceof Blob):body;
    if(original instanceof Blob)window.svgOriginals.push({type:original.type,size:original.size,hash:[...new Uint8Array(await crypto.subtle.digest('SHA-256',await original.arrayBuffer()))].map(byte=>byte.toString(16).padStart(2,'0')).join('')});
   }
   return send(input,options);
  };
 });
 await page.route('**/asset-retention-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><main class="control-center-app"><section class="control-center-cv"><div id="library"></div><section id="entry"></section><p id="entry-status"></p></section></main><script type="module" src="/asset-retention-fixture.js"></script>'}));
 await page.route('**/asset-retention-fixture.js',route=>route.fulfill({contentType:'text/javascript',body:bundle}));
 await page.route('https://asset-fixture.invalid/**',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.pathname==='/auth/v1/user')return route.fulfill({json:{id:account,aud:'authenticated',role:'authenticated'}});
  if(url.pathname==='/rest/v1/control_center_cv_files'||url.pathname==='/rest/v1/control_center_cv_library_inventory'){
   if(url.pathname==='/rest/v1/control_center_cv_library_inventory')expect(request.method()).toBe('GET');
   if(request.method()==='POST'){const row={...request.postDataJSON(),id:identifier,revision:1,public_visible:false};expect(row.account_id).toBe(account);records.push(row);return route.fulfill({json:row});}
   if(request.method()==='DELETE'){records.splice(0);return route.fulfill({json:[]});}
   expect(url.searchParams.get('account_id')).toBe('eq.'+account);const hash=url.searchParams.get('content_sha256'),kind=url.searchParams.get('asset_kind');return route.fulfill({json:records.filter(row=>(!hash||hash==='is.null'&&!row.content_sha256||hash==='eq.'+row.content_sha256)&&(!kind||kind.startsWith('in.(')&&kind.slice(4,-1).split(',').includes(row.asset_kind)||kind==='eq.'+row.asset_kind))});
  }
  if(url.pathname==='/storage/v1/object/control-center-cv-files'&&request.method()==='DELETE')return route.fulfill({json:[]});
  if(url.pathname.startsWith('/storage/v1/object/control-center-cv-files/')){
   expect(url.pathname.endsWith('/'+account+'/'+identifier)).toBe(true);
   if(request.method()==='POST'){uploads.push(request);release();await new Promise(resolve=>setTimeout(resolve,150));return storageError?route.fulfill({status:403,json:{statusCode:'403',error:'Unauthorized',message:'Storage policy rejected upload'}}):route.fulfill({json:{Key:'control-center-cv-files/'+account+'/'+identifier}});}
   return route.fulfill({contentType:'image/svg+xml',body:source});
  }
  throw Error('Unexpected asset fixture endpoint '+url.pathname);
 });
 await page.goto('/asset-retention-fixture');await page.waitForFunction(()=>window.libraryReady);await expect(page.locator('[data-library-list]')).toHaveText('No files yet.');await page.getByRole('tab',{name:'Icons',exact:true}).click();await expect(page.locator('[data-library-upload]')).toBeEnabled();await expect(page.locator('[data-library-list]')).toHaveText('No files yet.');await expect(page.locator('[data-library-list] button')).toHaveCount(0);
 return {records,uploads,uploadStarted};
}
const cleanExports=[
 {name:'Clean-Inkscape.svg',source:'<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" width="28mm" height="12mm" viewBox="0 0 28 12" inkscape:version="1.4"><sodipodi:namedview/><metadata/><defs/><g inkscape:label="Layer 1" style="fill:#123456;stroke:none"><path d="M2 2H24V9H2Z"/></g></svg>'},
 {name:'Clean-Adobe.svg',source:'<?xml version="1.0" encoding="utf-8"?><!-- Generator: Adobe Illustrator --><svg version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" x="0px" y="0px" viewBox="0 0 120 40" xml:space="preserve"><g><path style="fill:#123456;" d="M4 4H110V32H4Z"/></g></svg>'},
 {name:'Adobe-class-style.svg',source:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><style type="text/css">.st0{fill:#123456;}</style><path class="st0" d="M4 4H110V32H4Z"/></svg>'}
];
if(process.env.CV_SVG_AUDIT_DIR)for(const name of (await readdir(process.env.CV_SVG_AUDIT_DIR)).filter(name=>/\.svg$/i.test(name)).sort()){
 const path=process.env.CV_SVG_AUDIT_DIR+'/'+name;cleanExports.push({name,path,source:await readFile(path,'utf8'),expectedError:name==='typo-all.svg'?'This SVG has no visible artwork inside its page. Resize the page to your artwork and export it again.':null});
}
for(const sample of cleanExports)test('Fresh SVG through Add file chooser: '+sample.name,async({page})=>{
 const {records,uploads}=await fixture(page,{source:sample.source});
 const chooserEvent=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Add file',exact:true}).click();
 const chooser=await chooserEvent;await chooser.setFiles(sample.path||{name:sample.name,mimeType:'image/svg+xml',buffer:Buffer.from(sample.source)});
 if(sample.expectedError){
  await expect(page.locator('[data-library-status]')).toContainText(sample.expectedError);await expect(page.locator('[data-library-status]')).toContainText(sample.name);expect(records).toHaveLength(0);expect(uploads).toHaveLength(0);
  const visible=await page.evaluate(async source=>{
   const url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml'}));
   try{const image=new Image();image.src=url;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;const context=canvas.getContext('2d');context.drawImage(image,0,0);return context.getImageData(0,0,canvas.width,canvas.height).data.some((value,index)=>index%4===3&&value>0);}finally{URL.revokeObjectURL(url);}
  },sample.source);expect(visible).toBe(false);return;
 }
 await expect(page.locator('.system-save-confirmation')).toHaveText(sample.name+' is in your library.');
 expect(records).toHaveLength(1);expect(uploads).toHaveLength(1);
 expect(records[0]).toMatchObject({account_id:account,filename:sample.name,category:'document',asset_kind:'icons',mime_type:'image/svg+xml',byte_size:Buffer.byteLength(sample.source),content_sha256:createHash('sha256').update(sample.source).digest('hex')});
 // Browser routing can omit file-backed multipart bytes; inspect the original at fetch instead.
 const request=uploads[0],headers=request.headers();expect(headers.authorization).toBe('Bearer synthetic-token');expect(headers['x-upsert']).toBe('false');
 expect(await page.evaluate(()=>window.svgOriginals)).toEqual([{type:'image/svg+xml',size:Buffer.byteLength(sample.source),hash:createHash('sha256').update(sample.source).digest('hex')}]);
 await expect(page.locator('[data-library-list]')).toContainText(sample.name);await expect(page.locator('[data-library-status]')).toBeEmpty();
});
test('Successful new SVG upload does not display an unrelated historical synchronization error',async({page})=>{
 const {records,uploads}=await fixture(page);
 await page.evaluate(()=>{window.svgSyncError='Use a self-contained SVG with vector shapes only.';});
 const pending=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Add file',exact:true}).click();
 await (await pending).setFiles({name:'New-valid.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});
 await expect(page.locator('.system-save-confirmation')).toHaveText('New-valid.svg is in your library.');
 await expect(page.locator('[data-library-list]')).toContainText('New-valid.svg');
 await expect(page.locator('[data-library-status]')).toBeEmpty();
 expect(records).toHaveLength(1);expect(uploads).toHaveLength(1);
});
test('Library reloads on tab entry without a separate refresh control',async({page})=>{
 await fixture(page);await expect(page.getByRole('button',{name:'Refresh library',exact:true})).toHaveCount(0);
 await page.evaluate(()=>{window.svgSyncError='Artwork could not be synchronized.';});
 await page.getByRole('tab',{name:'Documents',exact:true}).click();
 await expect(page.locator('[data-library-status]')).toContainText('Artwork could not be synchronized.');
 await page.evaluate(()=>{window.svgSyncError='';});
 await page.getByRole('tab',{name:'Icons',exact:true}).click();
 await expect(page.locator('[data-library-status]')).toBeEmpty();await expect(page.getByRole('button',{name:'Refresh library',exact:true})).toHaveCount(0);
});
test('Library Add file sends an authenticated private SVG upload and reuses it without another original',async({page})=>{
 const {records,uploads,uploadStarted}=await fixture(page);await page.locator('[data-library-file]').setInputFiles({name:'Original.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});await uploadStarted;await expect(page.locator('[data-library-upload]')).toHaveAttribute('aria-busy','true');await expect(page.locator('.system-save-confirmation')).toContainText('Adding Original.svg');await expect(page.locator('[data-library-list]')).toContainText('Original.svg');await expect(page.locator('.system-save-confirmation')).toHaveText('Original.svg is in your library.');
 expect(records).toHaveLength(1);expect(records[0]).toMatchObject({asset_kind:'icons',mime_type:'image/svg+xml',public_visible:false,byte_size:Buffer.byteLength(svg)});expect(uploads).toHaveLength(1);expect(uploads[0].headers().authorization).toBe('Bearer synthetic-token');
 await page.locator('[data-library-list]').getByRole('button',{name:'More',exact:true}).click();await expect(page.getByRole('dialog',{name:'Icon options',exact:true})).toBeVisible();await page.getByRole('button',{name:'Close icon options',exact:true}).click();
 await page.getByRole('button',{name:'Logo',exact:true}).click();await page.getByRole('button',{name:'Add from library',exact:true}).click();await page.getByRole('radio',{name:'Original.svg · Vector SVG',exact:true}).click();await expect(page.locator('#entry')).toHaveAttribute('data-cv-logo',/^data:image\/svg\+xml;base64,/);expect(records).toHaveLength(1);expect(uploads).toHaveLength(1);
});
test('Library upload rejection has a visible toast and cleans up its unfinished record',async({page})=>{
 const {records}=await fixture(page,{storageError:true});await page.locator('[data-library-file]').setInputFiles({name:'Rejected.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});await expect(page.locator('.system-save-confirmation')).toContainText('Private storage could not save');await expect(page.locator('[data-library-upload]')).toBeEnabled();await expect(page.locator('[data-library-upload]')).not.toHaveAttribute('aria-busy');expect(records).toHaveLength(0);
});
test('Library icon chooser keeps scrollable inner spacing without an outer bottom gap',async({page})=>{
 await fixture(page);
 await page.addStyleTag({url:'/registry/tokens/manifests/tokens.css'});
 await page.addStyleTag({url:'/assets/css/layers/control-center/operations.css'});
 await page.locator('[data-library-file]').setInputFiles({name:'Original.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});
 await expect(page.locator('[data-library-list]')).toContainText('Original.svg');
 await page.getByRole('button',{name:'Logo',exact:true}).click();
 await page.getByRole('button',{name:'Add from library',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Choose an icon',exact:true});
 await expect(dialog.getByRole('radio')).toHaveCount(1);
 await expect(dialog.getByRole('heading',{name:'Choose an icon',exact:true})).toHaveCSS('font-weight','400');
 const innerPadding=await dialog.locator('header').evaluate(node=>getComputedStyle(node).paddingTop);await expect(dialog.getByRole('radiogroup')).toHaveCSS('padding-bottom',innerPadding);expect(parseFloat(innerPadding)).toBeGreaterThan(0);
 await expect(dialog).toHaveCSS('padding-bottom','0px');
 const bottomGap=await dialog.evaluate(node=>node.getBoundingClientRect().bottom-node.querySelector('[role=radiogroup]').getBoundingClientRect().bottom-parseFloat(getComputedStyle(node).borderBottomWidth));expect(Math.abs(bottomGap)).toBeLessThan(1);
 const bounds=await dialog.locator('header').evaluate(node=>[...node.children].map(child=>{const box=child.getBoundingClientRect();return {left:box.left,right:box.right,center:box.top+box.height/2};}));
 expect(bounds[0].right).toBeLessThanOrEqual(bounds[1].left);expect(bounds[1].right).toBeLessThanOrEqual(bounds[2].left);
 expect(Math.abs(bounds[0].center-bounds[2].center)).toBeLessThan(1);
});
test('Library malicious SVG rejection is visible before a metadata or object write',async({page})=>{
 const {records,uploads}=await fixture(page);await page.locator('[data-library-file]').setInputFiles({name:'Unsafe.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg.replace('<path','<script>alert(1)</script><path'))});await expect(page.locator('.system-save-confirmation')).toContainText('vector shapes only');expect(records).toHaveLength(0);expect(uploads).toHaveLength(0);
});
test('Icon previews share one height and natural width in Library and chooser while photos remain circular',async({page})=>{
 await fixture(page);await page.addStyleTag({url:'/registry/tokens/manifests/tokens.css'});await page.addStyleTag({url:'/assets/css/layers/control-center/operations.css'});
 await page.locator('[data-library-file]').setInputFiles({name:'Preview.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});
 const thumbnail=page.locator('[data-library-list] .control-center-cv-asset-thumbnail');await expect(thumbnail).toHaveAttribute('data-thumbnail-state','ready');
 const check=async node=>{await expect(node).toHaveCSS('height','24px');await expect(node).toHaveCSS('border-radius','0px');const image=node.locator('img');await expect(image).toHaveCSS('object-fit','contain');const size=await image.evaluate(image=>({width:image.getBoundingClientRect().width,height:image.getBoundingClientRect().height,ratio:image.naturalWidth/image.naturalHeight}));expect(size.height).toBeCloseTo(24,2);expect(Math.abs(size.width-size.height*size.ratio)).toBeLessThan(1);};
 await check(thumbnail);
 await page.getByRole('button',{name:'Logo',exact:true}).click();await page.getByRole('button',{name:'Add from library',exact:true}).click();
 const chooser=page.getByRole('dialog',{name:'Choose an icon',exact:true}).locator('.control-center-cv-asset-thumbnail');await expect(chooser).toHaveAttribute('data-thumbnail-state','ready');await check(chooser);
 await page.getByRole('button',{name:'Close logo chooser',exact:true}).click();
 await page.locator('#entry').evaluate(node=>node.insertAdjacentHTML('beforeend','<span class="control-center-cv-asset-thumbnail" data-asset-kind="photos"><img src="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2224%22 height=%2224%22/%3E" alt="Photo test"></span>'));
 const photo=page.locator('[data-asset-kind=photos]');const bounds=await photo.boundingBox();expect(Math.abs(bounds.width-bounds.height)).toBeLessThan(1);await expect(photo).not.toHaveCSS('border-radius','0px');await expect(photo.locator('img')).toHaveCSS('object-fit','cover');
});
test('ICC-profile wordmark enters through Add file with its untouched private original',async({page})=>{
 const fallback='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 80 4"><defs><color-profile name="Adobe-RGB-1998" xlink:href="file:///System/Library/ColorSync/Profiles/AdobeRGB1998.icc" id="color-profile1"/><color-profile name="Generic-Lab-Profile" xlink:href="file:///System/Library/ColorSync/Profiles/Generic%20Lab%20Profile.icc" id="color-profile2"/><color-profile name="SMPTE-RP-431-2-2007-DCI-P3" xlink:href="file:///System/Library/ColorSync/Profiles/DCI(P3)%20RGB.icc" id="color-profile3"/></defs>'+Array.from({length:12},(_,i)=>'<path style="fill:#ffffff;stroke:none" d="M'+(i*6+1)+' 1h4v2h-4Z"/>').join('')+'</svg>';
 const source=process.env.CV_SVG_ICC_FIXTURE?await readFile(process.env.CV_SVG_ICC_FIXTURE,'utf8'):fallback,{records,uploads}=await fixture(page,{source});
 const chooserEvent=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Add file',exact:true}).click();
 await (await chooserEvent).setFiles(process.env.CV_SVG_ICC_FIXTURE||{name:'Artanrecords-workmark.svg',mimeType:'image/svg+xml',buffer:Buffer.from(source)});
 await expect(page.locator('.system-save-confirmation')).toHaveText('Artanrecords-workmark.svg is in your library.');await expect(page.locator('[data-library-status]')).toBeEmpty();
 expect(records).toHaveLength(1);expect(uploads).toHaveLength(1);
 const hash=createHash('sha256').update(source).digest('hex');
 expect(records[0]).toMatchObject({filename:'Artanrecords-workmark.svg',mime_type:'image/svg+xml',byte_size:Buffer.byteLength(source),content_sha256:hash});
 expect(await page.evaluate(()=>window.svgOriginals)).toEqual([{type:'image/svg+xml',size:Buffer.byteLength(source),hash}]);
 await expect(page.locator('[data-library-list] img')).toHaveCount(1);
 const clean=await page.locator('[data-library-list] img').evaluate(async image=>await(await fetch(image.src)).text());
 expect(clean).not.toMatch(/color-profile|file:|\/System\/Library|\.icc|xlink:href/i);expect((clean.match(/<path\b/g)||[]).length).toBe(12);
});
test('Wide vector previews fit narrow screens without cropping or horizontal overflow',async({page})=>{
 const source=svg.replace('0 0 120 40','0 0 800 40');await fixture(page,{source});await page.addStyleTag({url:'/registry/tokens/manifests/tokens.css'});await page.addStyleTag({url:'/assets/css/layers/control-center/operations.css'});
 await page.locator('[data-library-file]').setInputFiles({name:'Wide.svg',mimeType:'image/svg+xml',buffer:Buffer.from(source)});
 const thumbnail=page.locator('[data-library-list] .control-center-cv-asset-thumbnail');await expect(thumbnail).toHaveAttribute('data-thumbnail-state','ready');await expect(thumbnail).toHaveCSS('height','24px');await expect(thumbnail.locator('img')).toHaveCSS('object-fit','contain');
 const bounds=await thumbnail.boundingBox();expect(bounds.width).toBeLessThanOrEqual(73);const imageBounds=await thumbnail.locator('img').boundingBox();expect(imageBounds.width).toBeLessThanOrEqual(73);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
