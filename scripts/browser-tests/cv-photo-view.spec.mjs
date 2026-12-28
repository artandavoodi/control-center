import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
let source;
test.beforeAll(async()=>{
 const result=await build({stdin:{resolveDir:new URL('../../',import.meta.url).pathname,contents:`
 import {mountCvPublicProfile} from './assets/js/layers/control-center/operations/cv-public-profile.js';
 import {normalizeCv} from './assets/js/layers/control-center/operations/cv-model.js';
 import {prepareCvPortrait} from './assets/js/layers/control-center/operations/cv-output.js';
 window.preparePortrait=prepareCvPortrait;
 window.mountPhoto=()=>{document.body.innerHTML='<main class="control-center-app"><div id="profile"></div></main>';document.body.dataset.cvPublic='true';const canvas=document.createElement('canvas');canvas.width=80;canvas.height=120;canvas.getContext('2d').fillRect(0,0,80,120);const photo=canvas.toDataURL('image/jpeg');window.publishedPhoto=photo;window.mounted=mountCvPublicProfile({host:document.getElementById('profile'),cv:normalizeCv({first_name:'Photo',last_name:'Profile',publicPresentation:{photo:true,photoData:photo}}),e:String,icon:()=>'<span class="control-center-operation-icon"></span>',chrome:false});};`},bundle:true,format:'iife',write:false});source=result.outputFiles[0].text;
});
test.beforeEach(async({page})=>{await page.goto('/');await page.setContent('<!doctype html><html><body></body></html>');await page.addStyleTag({url:'/registry/tokens/manifests/tokens.css'});await page.addStyleTag({url:'/assets/css/layers/control-center/operations.css'});await page.addScriptTag({content:source});await page.evaluate(()=>window.mountPhoto());});
test('Published portrait opens a viewport-contained full-size viewer with the shared Close action',async({page})=>{
 const trigger=page.getByRole('button',{name:'Open profile photo',exact:true});await trigger.click();const viewer=page.getByRole('dialog',{name:'Profile photo',exact:true});await expect(viewer).toBeVisible();const image=viewer.getByRole('img',{name:'Profile photo',exact:true});await expect(image).toBeVisible();expect(await image.getAttribute('src')).toBe(await page.evaluate(()=>window.publishedPhoto));await expect(image).toHaveCSS('object-fit','contain');
 await viewer.evaluate(node=>Promise.all(node.getAnimations().map(animation=>animation.finished.catch(()=>{}))));
 const photo=await image.boundingBox();expect(photo.width).toBeLessThanOrEqual(80);expect(photo.height).toBeLessThanOrEqual(120);expect(photo.width/photo.height).toBeCloseTo(80/120,2);await expect(viewer).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 await expect(viewer.getByRole('heading')).toHaveCSS('color',await viewer.evaluate(node=>getComputedStyle(node).color));
 const bounds=await viewer.boundingBox(),viewport=page.viewportSize();expect(Math.abs(bounds.width-viewport.width)).toBeLessThan(2);expect(Math.abs(bounds.height-viewport.height)).toBeLessThan(2);await expect(viewer.getByRole('button',{name:'Close photo',exact:true})).toHaveClass('global-close-button');await viewer.getByRole('button',{name:'Close photo',exact:true}).click();await expect(viewer).toHaveCount(0);await expect(trigger).toBeFocused();
});
test('Portrait viewer closes on Escape, respects reduced motion and is removed on remount',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.getByRole('button',{name:'Open profile photo',exact:true}).press('Enter');const viewer=page.getByRole('dialog',{name:'Profile photo',exact:true});await expect(viewer).toBeVisible();expect(await viewer.evaluate(node=>node.getAnimations().length)).toBe(0);await viewer.getByRole('button',{name:'Close photo',exact:true}).press('Escape');await expect(viewer).toHaveCount(0);
 await page.getByRole('button',{name:'Open profile photo',exact:true}).click();await expect(viewer).toBeVisible();await page.evaluate(()=>window.mountPhoto());await expect(page.getByRole('dialog',{name:'Profile photo',exact:true})).toHaveCount(0);
});
test('Public portrait export preserves source ratio and resolution without baked circular corners',async({page})=>{
 const result=await page.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1024;canvas.getContext('2d').fillStyle='#123456';canvas.getContext('2d').fillRect(0,0,1536,1024);const original=new Image();original.src=canvas.toDataURL();await original.decode();const result={};
  for(const channel of ['public','pdf']){const image=new Image();image.src=window.preparePortrait(original,document,{channel});await image.decode();canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;canvas.getContext('2d').drawImage(image,0,0);result[channel]={width:image.naturalWidth,height:image.naturalHeight,corner:[...canvas.getContext('2d').getImageData(0,0,1,1).data]};}return result;
 });
 expect(result.public.width).toBe(1024);expect(result.public.height).toBe(683);expect(result.pdf.width).toBe(512);expect(result.pdf.height).toBe(512);expect(result.public.corner[0]).toBeLessThan(30);expect(result.public.corner[1]).toBeLessThan(70);expect(result.public.corner[2]).toBeLessThan(100);
});
