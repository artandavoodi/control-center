import {test,expect} from '@playwright/test';
import {build} from 'esbuild';

const account='96000000-0000-0000-0000-000000000091',identifier='96000000-0000-0000-0000-000000000093';
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><defs><linearGradient id="paint"><stop stop-color="#123456"/><stop offset="1" stop-color="#abcdef"/></linearGradient></defs><path fill="url(#paint)" d="M4 4H110V32H4Z"/></svg>';
let bundle;
test.beforeAll(async()=>{
 const result=await build({stdin:{resolveDir:new URL('../../',import.meta.url).pathname,contents:`import {createClient} from '@supabase/supabase-js';import {bindCvLibrary} from './assets/js/layers/control-center/operations/cv-library.js';import {bindCvLogo} from './assets/js/layers/control-center/operations/cv-logo.js';const client=createClient('https://asset-fixture.invalid','test-public-key',{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:'Bearer synthetic-token'}}}),readUser=client.auth.getUser.bind(client.auth);client.auth.getUser=()=>readUser('synthetic-token');const user={id:'${account}'};bindCvLibrary({host:document.querySelector('#library'),client,user,isCurrent:()=>true,e:String,icon:()=>''})();bindCvLogo({entry:document.querySelector('#entry'),icon:()=>'',changed:()=>{},status:document.querySelector('#entry-status')});window.libraryReady=true;`},bundle:true,format:'esm',write:false,loader:{'.css':'text','.ttf':'binary'},plugins:[{name:'worker-text',setup(b){b.onLoad({filter:/pdf\.worker\.mjs$/},()=>({contents:'',loader:'text'}));}}]});bundle=result.outputFiles[0].text;
});
async function fixture(page,{storageError=false}={}){
 const records=[],uploads=[];let release;const uploadStarted=new Promise(resolve=>release=resolve);
 await page.route('**/asset-retention-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><section class="control-center-cv"><div id="library"></div><section id="entry"></section><p id="entry-status"></p></section><script type="module" src="/asset-retention-fixture.js"></script>'}));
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
   return route.fulfill({contentType:'image/svg+xml',body:svg});
  }
  throw Error('Unexpected asset fixture endpoint '+url.pathname);
 });
 await page.goto('/asset-retention-fixture');await page.waitForFunction(()=>window.libraryReady);await expect(page.locator('[data-library-list]')).toHaveText('No files yet.');await page.getByRole('tab',{name:'Icons',exact:true}).click();await expect(page.locator('[data-library-upload]')).toBeEnabled();await expect(page.locator('[data-library-list]')).toHaveText('No files yet.');await expect(page.locator('[data-library-list] button')).toHaveCount(0);
 return {records,uploads,uploadStarted};
}
test('Library Add file sends an authenticated private SVG upload and reuses it without another original',async({page})=>{
 const {records,uploads,uploadStarted}=await fixture(page);await page.locator('[data-library-file]').setInputFiles({name:'Original.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});await uploadStarted;await expect(page.locator('[data-library-upload]')).toHaveAttribute('aria-busy','true');await expect(page.locator('.system-save-confirmation')).toContainText('Adding Original.svg');await expect(page.locator('[data-library-list]')).toContainText('Original.svg');await expect(page.locator('.system-save-confirmation')).toHaveText('Original.svg is in your library.');
 expect(records).toHaveLength(1);expect(records[0]).toMatchObject({asset_kind:'icons',mime_type:'image/svg+xml',public_visible:false,byte_size:Buffer.byteLength(svg)});expect(uploads).toHaveLength(1);expect(uploads[0].headers().authorization).toBe('Bearer synthetic-token');
 await page.locator('[data-library-list]').getByRole('button',{name:'More',exact:true}).click();await expect(page.getByRole('dialog',{name:'Icon options',exact:true})).toBeVisible();await page.getByRole('button',{name:'Close icon options',exact:true}).click();
 await page.getByRole('button',{name:'Logo',exact:true}).click();await page.getByRole('button',{name:'Add from library',exact:true}).click();await page.getByRole('radio',{name:'Original.svg · Vector SVG',exact:true}).click();await expect(page.locator('#entry')).toHaveAttribute('data-cv-logo',/^data:image\/svg\+xml;base64,/);expect(records).toHaveLength(1);expect(uploads).toHaveLength(1);
});
test('Library upload rejection has a visible toast and cleans up its unfinished record',async({page})=>{
 const {records}=await fixture(page,{storageError:true});await page.locator('[data-library-file]').setInputFiles({name:'Rejected.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)});await expect(page.locator('.system-save-confirmation')).toContainText('Private storage could not save');await expect(page.locator('[data-library-upload]')).toBeEnabled();await expect(page.locator('[data-library-upload]')).not.toHaveAttribute('aria-busy');expect(records).toHaveLength(0);
});
test('Library malicious SVG rejection is visible before a metadata or object write',async({page})=>{
 const {records,uploads}=await fixture(page);await page.locator('[data-library-file]').setInputFiles({name:'Unsafe.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg.replace('<path','<script>alert(1)</script><path'))});await expect(page.locator('.system-save-confirmation')).toContainText('vector shapes only');expect(records).toHaveLength(0);expect(uploads).toHaveLength(0);
});
