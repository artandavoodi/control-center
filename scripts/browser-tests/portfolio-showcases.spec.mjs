import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';

const file='97300000-0000-0000-0000-000000000010';
const block=(type,values={})=>({id:crypto.randomUUID(),type,...values});
let source,labels,styles;
test.beforeAll(async()=>{
 labels=JSON.parse(await readFile(new URL('../../assets/data/control-center/portfolio.json',import.meta.url),'utf8'));
 styles=(await readFile(new URL('../../index.html',import.meta.url),'utf8')).match(/<link\b[^>]*rel="stylesheet"[^>]*>/g).join('');
 const result=await build({stdin:{resolveDir:new URL('../../',import.meta.url).pathname,contents:`
  import {mountPortfolioProject,mountPortfolioCards,openPortfolioProject} from './assets/js/layers/control-center/operations/portfolio-view.js';
  const icon=path=>'<svg class="control-center-operation-icon" aria-hidden="true" data-icon="'+path+'" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/></svg>';
  const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=800;const context=canvas.getContext('2d'),paint=context.createLinearGradient(0,0,1200,800);paint.addColorStop(0,'#e4dfcf');paint.addColorStop(1,'#36534a');context.fillStyle=paint;context.fillRect(0,0,1200,800);context.fillStyle='#f8f2df';context.fillRect(120,120,400,560);const image=canvas.toDataURL();
  window.fileCalls=[];window.viewerEvents=[];
  window.renderShowcase=(value,mode='project')=>{
   document.body.innerHTML='<main class="control-center-app"><section id="showcase"></section></main>';window.fileCalls=[];
   const host=document.getElementById('showcase'),options={fileUrl:async id=>{window.fileCalls.push(id);return image;},icon,readMotion:()=>({enterPortrait:()=>window.viewerEvents.push('enter'),closePortrait:async(panel,finish)=>{window.viewerEvents.push('close');finish();}})};
   if(mode==='cards')return mountPortfolioCards(host,value,options);
   if(mode==='modal'){window.projectDialog=openPortfolioProject({host,project:{content:value},...options});return;}
   return mountPortfolioProject(host,{content:value},options);
  };
 `},bundle:true,format:'iife',platform:'browser',write:false});source=result.outputFiles[0].text;
});
test.beforeEach(async({page})=>{
 await page.route('**/portfolio-showcases-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html data-theme="light" data-theme-effective="light"><head><meta name="viewport" content="width=device-width,initial-scale=1">'+styles+'</head><body></body></html>'}));
 await page.goto('/portfolio-showcases-fixture');await page.addScriptTag({content:source});
});
const fits=async page=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);

for(const [url,canonical]of [['https://youtu.be/AbCdEf12345','https://www.youtube-nocookie.com/embed/AbCdEf12345'],['https://vimeo.com/123456789','https://player.vimeo.com/video/123456789']]){
 test('Provider video waits for Play and uses its canonical sandboxed player: '+url,async({page})=>{
  const requests=[];let release;const responseReady=new Promise(resolve=>release=resolve);await page.route(canonical+'**',async route=>{requests.push(route.request().url());await responseReady;return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Fixture player</title><p>Fixture player</p>'});});
  await page.evaluate(content=>window.renderShowcase(content),{title:'Media showcase',layout:'media',blocks:[block('video',{url,title:'Video chapter',description:'A video introduction.',file_id:file,caption:'Video caption'})]});
  await expect(page.getByRole('heading',{name:'Video chapter',exact:true})).toBeVisible();await expect(page.getByRole('img')).toBeVisible();await expect(page.locator('iframe,video')).toHaveCount(0);expect(requests).toEqual([]);
  await expect(page.getByText(labels.showcase.videoConsent,{exact:true})).toBeVisible();await expect(page.getByRole('link',{name:labels.showcase.videoOpen,exact:true})).toHaveAttribute('rel','noopener noreferrer');
  const play=page.getByRole('button',{name:labels.showcase.videoPlay,exact:true});await expect(play.locator('[data-icon]')).toHaveAttribute('data-icon',labels.icons.play);await play.click();
  const pendingState=await page.locator('[data-video-state]').getAttribute('data-video-state');release();expect(pendingState).toBe('loading');
  const player=page.locator('iframe');await expect(player).toHaveAttribute('src',canonical);await expect(player).toHaveAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');await expect(player).not.toHaveAttribute('allow',/autoplay/);await expect(page.locator('[data-video-state=ready]')).toHaveCount(1);expect(requests).toEqual([canonical]);
  await expect(page.getByText('Video caption',{exact:true})).toHaveCount(1);await fits(page);
 });
}
test('Unapproved and unsafe video and showcase URLs never produce a frame or active link',async({page})=>{
 const urls=['javascript:alert(1)','data:text/html,<script>alert(1)</script>','file:///private/movie.mp4','https://youtube.com.evil.test/watch?v=AbCdEf12345','https://example.test/not-a-video'];
 await page.evaluate(content=>window.renderShowcase(content),{title:'Safe boundaries',blocks:[...urls.map(url=>block('video',{url})),block('website',{url:'javascript:alert(1)',title:'Rejected website'}),block('application',{url:'data:text/html,bad',title:'Rejected application'})]});
 await expect(page.locator('iframe,video')).toHaveCount(0);await expect(page.getByRole('button',{name:labels.showcase.videoPlay,exact:true})).toHaveCount(0);
 expect(await page.locator('a').evaluateAll(nodes=>nodes.every(node=>new URL(node.href).protocol==='https:'))).toBe(true);await expect(page.getByRole('link',{name:labels.showcase.websiteOpen,exact:true})).toHaveCount(0);await expect(page.getByRole('link',{name:labels.showcase.applicationOpen,exact:true})).toHaveCount(0);await fits(page);
});
test('Native video uses controls without autoplay or preload, exposes errors and releases media on replacement',async({page})=>{
 const url='https://media.example.test/project.webm';let requests=0;await page.route('https://media.example.test/**',route=>{requests++;return route.fulfill({status:404,body:''});});
 await page.evaluate(content=>window.renderShowcase(content),{title:'Native media',blocks:[block('video',{url,title:'Native video'})]});expect(requests).toBe(0);await expect(page.locator('video')).toHaveCount(0);await page.getByRole('button',{name:labels.showcase.videoPlay,exact:true}).click();
 const player=page.locator('video');await expect(player).toHaveAttribute('src',url);await expect(player).toHaveAttribute('preload','none');await expect(player).toHaveAttribute('controls','');await expect(player).toHaveAttribute('playsinline','');await expect(player).not.toHaveAttribute('autoplay','');
 await player.evaluate(node=>{window.failedVideo=node;node.dispatchEvent(new Event('error'));});await expect(page.getByText(labels.showcase.videoError,{exact:true})).toBeVisible();await expect(page.getByRole('link',{name:labels.showcase.videoOpen,exact:true})).toHaveAttribute('href',url);expect(await page.evaluate(()=>window.failedVideo.getAttribute('src'))).toBeNull();
 await page.getByRole('button',{name:labels.showcase.videoPlay,exact:true}).click();await player.evaluate(node=>{window.previousVideo=node;window.paused=0;window.reset=0;node.pause=()=>window.paused++;node.load=()=>window.reset++;});
 await page.evaluate(()=>window.renderShowcase({title:'Replacement',blocks:[]}));await expect.poll(()=>page.evaluate(()=>window.paused)).toBe(1);expect(await page.evaluate(()=>window.reset)).toBe(1);expect(await page.evaluate(()=>window.previousVideo.isConnected)).toBe(false);expect(await page.evaluate(()=>window.previousVideo.getAttribute('src'))).toBeNull();
});
test('Modal close disposes its player and error callbacks cannot update a detached project',async({page})=>{
 const canonical='https://player.vimeo.com/video/123456789';await page.route(canonical+'**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><p>Fixture player</p>'}));
 await page.evaluate(content=>window.renderShowcase(content,'modal'),{title:'Modal media',blocks:[block('video',{url:'https://vimeo.com/123456789'})]});
 await page.getByRole('button',{name:labels.showcase.videoPlay,exact:true}).click();await page.locator('iframe').evaluate(node=>{window.previousPlayer=node;});await page.getByRole('button',{name:labels.close,exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>window.previousPlayer.getAttribute('src'))).toBeNull();expect(await page.evaluate(()=>window.previousPlayer.onload)).toBeNull();expect(await page.evaluate(()=>window.previousPlayer.isConnected)).toBe(false);
});
test('Website and application screenshots expand through the image viewer; captions and safe links appear once',async({page})=>{
 await page.evaluate(content=>window.renderShowcase(content),{title:'Digital work',blocks:[block('website',{url:'https://example.test/site',title:'Website title',description:'Website description',file_id:file,caption:'Website caption'}),block('application',{url:'https://example.test/app',title:'Application title',description:'Application description',file_id:file,caption:'Application caption'})]});
 await expect(page.locator('iframe')).toHaveCount(0);
 for(const [type,word]of [['website','Website'],['application','Application']]){const section=page.locator('[data-block-type='+type+']');await expect(section.getByRole('heading',{name:word+' title',exact:true})).toBeVisible();await expect(section.getByText(word+' description',{exact:true})).toBeVisible();await expect(section.getByText(word+' caption',{exact:true})).toHaveCount(1);await expect(section.getByRole('link')).toHaveAttribute('target','_blank');await expect(section.getByRole('link')).toHaveAttribute('rel','noopener noreferrer');}
 const trigger=page.locator('[data-block-type=website]').getByRole('button',{name:labels.imageViewer.open,exact:true});await trigger.click();const viewer=page.getByRole('dialog',{name:labels.imageViewer.title,exact:true});await expect(viewer.getByRole('img')).toBeVisible();await viewer.getByRole('button',{name:labels.imageViewer.close,exact:true}).click();await expect(viewer).toHaveCount(0);await expect(trigger).toBeFocused();expect(await page.evaluate(()=>window.viewerEvents)).toEqual(['enter','close']);await fits(page);
});
test('Semantic headings, gallery limits and image alt text preserve safe editorial composition',async({page},testInfo)=>{
 await page.evaluate(content=>window.renderShowcase(content),{title:'Visual story',blocks:[block('text',{text:'An editorial introduction.'}),block('image',{file_id:file,caption:'Legacy image caption'})]});await expect(page.getByAltText('Legacy image caption',{exact:true})).toBeVisible();await page.screenshot({path:testInfo.outputPath('portfolio-showcase-before.png'),fullPage:true});
 const items=Array.from({length:14},(_,index)=>({file_id:file,alt:'Gallery image '+index,caption:'Image caption '+index}));
 await page.evaluate(content=>window.renderShowcase(content),{title:'Visual story',layout:'gallery',year:'2026',blocks:[block('heading',{text:'Concept <strong>without HTML</strong>'}),block('gallery',{items,layout:'grid',caption:'A gallery chapter.'}),block('image',{file_id:file,alt:'Explicit image description',caption:'Single image caption'})]});
 await expect(page.getByRole('heading',{level:2,name:'Concept <strong>without HTML</strong>',exact:true})).toBeVisible();await expect(page.locator('h2 strong')).toHaveCount(0);await expect(page.locator('[data-portfolio-layout=gallery]')).toHaveCount(1);await expect(page.locator('.control-center-portfolio-gallery figure')).toHaveCount(12);await expect(page.getByAltText('Gallery image 0',{exact:true})).toBeVisible();
 const gallery=page.locator('.control-center-portfolio-gallery');await gallery.getByRole('button',{name:labels.imageViewer.open,exact:true}).first().click();const viewer=page.getByRole('dialog',{name:labels.imageViewer.title,exact:true});await expect(viewer.getByAltText('Gallery image 0',{exact:true})).toBeVisible();await viewer.getByRole('button',{name:labels.imageViewer.close,exact:true}).click();await expect(gallery.getByRole('button',{name:labels.imageViewer.open,exact:true}).first()).toBeFocused();await fits(page);
 for(const figure of await gallery.locator('figure').all()){await figure.scrollIntoViewIfNeeded();await expect(figure.getByRole('img')).toBeVisible();}await page.locator('[data-block-type=image]').scrollIntoViewIfNeeded();await expect(page.getByAltText('Explicit image description',{exact:true})).toBeVisible();await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:testInfo.outputPath('portfolio-showcase-after.png'),fullPage:true});
 await page.evaluate(content=>window.renderShowcase(content),{title:'Stacked gallery',layout:'media',blocks:[block('gallery',{items:items.slice(0,2),layout:'stack'})]});await expect(page.locator('.control-center-portfolio-gallery')).toHaveAttribute('data-gallery-layout','stack');expect(await page.locator('.control-center-portfolio-gallery').evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(1);await fits(page);
});
test('Featured cards sort before position, crop from saved focal points and never nest buttons',async({page})=>{
 const projects=[{id:'97300000-0000-0000-0000-000000000001',content:{title:'Ordinary project',position:0,cover_file:file}},{id:'97300000-0000-0000-0000-000000000002',content:{title:'Featured project',featured:true,position:30,cover_file:file,cover_position:80,year:'2026'}}];
 await page.evaluate(projects=>window.renderShowcase(projects,'cards'),projects);const cards=page.locator('.control-center-portfolio-card');await expect(cards.locator('strong')).toHaveText(['Featured project','Ordinary project']);await expect(cards.first()).toHaveAttribute('data-featured','true');await expect(cards.first().getByRole('img')).toHaveCSS('object-position','50% 80%');await expect(cards.first()).toContainText('2026');await expect(page.locator('button button')).toHaveCount(0);await expect(page.getByRole('searchbox')).toHaveCount(0);await fits(page);
});
test('Large collections filter existing cards by title, client, creative field and tag without rerender or remote calls',async({page})=>{
 const projects=Array.from({length:9},(_,index)=>({id:'97300000-0000-0000-0000-'+String(index+1).padStart(12,'0'),content:{title:'Project '+index,client:index===1?'Client Match':'Studio',category:index===2?'Film':'Design',tags:index===3?['Editorial']:[],position:index}}));
 await page.evaluate(projects=>window.renderShowcase(projects,'cards'),projects);const search=page.getByRole('searchbox',{name:labels.filterLabel,exact:true});await expect(search).toHaveClass('ui-field');
 await page.evaluate(()=>{window.originalCard=document.querySelector('[data-portfolio-id]');const action=document.createElement('button');action.textContent='Existing action';window.originalCard.append(action);});
 for(const [query,title]of [['PROJECT 0','Project 0'],['client MATCH','Project 1'],['film','Project 2'],['editorial','Project 3']]){await search.fill(query);await expect(page.locator('.control-center-portfolio-card:visible strong')).toHaveText([title]);}
 await search.fill('not present');await expect(page.getByText(labels.searchEmpty,{exact:true})).toBeVisible();await search.fill('');await expect(page.locator('.control-center-portfolio-card:visible')).toHaveCount(9);expect(await page.evaluate(()=>window.originalCard===document.querySelector('[data-portfolio-id]'))).toBe(true);await expect(page.getByRole('button',{name:'Existing action',exact:true})).toHaveCount(1);expect(await page.evaluate(()=>window.fileCalls)).toEqual([]);await fits(page);
});
