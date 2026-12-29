import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
const id='96280300-0000-0000-0000-000000000001',file='96280300-0000-0000-0000-000000000010';
const project={id,content:{title:'Published case study',summary:'A complete project overview.',category:'Website design',client:'Example studio',cover_file:file,blocks:[{id,type:'text',text:'Research and delivery.'},{id:'96280300-0000-0000-0000-000000000002',type:'link',url:'https://example.test/project',caption:'Visit website'}]}};
async function open(page,{hidden=false,deep=false}={}){
 const image=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=16;canvas.getContext('2d').fillRect(0,0,16,16);return canvas.toDataURL();});
 await page.route('https://hahtbepdrjkjluhespbs.supabase.co/**',route=>{
  if(route.request().url().includes('/profile-file'))return route.fulfill({contentType:'image/png',body:Buffer.from(image.split(',')[1],'base64')});
  return route.fulfill({json:{display_name:'Public Person',public_reference:'98000000-0000-0000-0000-000000000099',portfolio:[project],experience:[{title:'Designer'}],publicPresentation:{hiddenSections:hidden?['projects']:[],sectionOrder:['projects','experience']}}});
 });
 await page.goto('/profile/?name=public-person&ref=9800000000000000'+(deep?'&project='+id:''));await expect(page.getByRole('heading',{name:'Public Person',exact:true})).toBeVisible();
}
test('Published Portfolio is reorderable public content with a responsive case study and website link',async({page})=>{
 await open(page);await expect(page.getByRole('tablist',{name:'Public profile sections',exact:true}).getByRole('tab')).toHaveText(['Profile','Portfolio','Experience']);await page.getByRole('tab',{name:'Portfolio',exact:true}).click();await page.getByRole('button',{name:'Open project Published case study',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Preview project',exact:true});await expect(dialog.getByRole('heading',{name:'Published case study',exact:true})).toBeVisible();await expect(dialog.getByText('Research and delivery.',{exact:true})).toBeVisible();await expect(dialog.getByRole('link',{name:'Visit website',exact:true})).toHaveAttribute('href','https://example.test/project');await expect(dialog.getByRole('img')).toBeVisible();expect(await page.locator('body').evaluate(node=>node.scrollWidth<=innerWidth)).toBe(true);await dialog.getByRole('button',{name:'Close project',exact:true}).click();await expect(dialog).toHaveCount(0);
});
test('Public project deep links open only a visible published project',async({page})=>{
 await open(page,{deep:true});await expect(page.getByRole('dialog',{name:'Preview project',exact:true})).toBeVisible();await open(page,{deep:true,hidden:true});await expect(page.getByRole('dialog',{name:'Preview project',exact:true})).toHaveCount(0);await expect(page.getByRole('tab',{name:'Portfolio',exact:true})).toHaveCount(0);
});
test('Project images reuse the full-quality responsive viewer and return focus without closing the project',async({page})=>{
 await open(page,{deep:true});const project=page.getByRole('dialog',{name:'Preview project',exact:true});await project.getByRole('button',{name:'Open project image',exact:true}).click();const viewer=page.getByRole('dialog',{name:'Project image',exact:true});await expect(viewer).toBeVisible();await expect(viewer.getByRole('img')).toBeVisible();await expect(viewer.getByRole('button',{name:'Close image',exact:true})).toHaveClass('global-close-button');await expect(viewer).toHaveCSS('background-color','rgba(0, 0, 0, 0)');const image=await viewer.getByRole('img').evaluate(node=>({naturalWidth:node.naturalWidth,width:node.getBoundingClientRect().width}));expect(image.width).toBeLessThanOrEqual(image.naturalWidth);await viewer.getByRole('button',{name:'Close image',exact:true}).click();await expect(viewer).toHaveCount(0);await expect(project).toBeVisible();await expect(project.getByRole('button',{name:'Open project image',exact:true})).toBeFocused();
});
test('Public PDF includes the published case-study summary and its public project link',async({page})=>{
 await open(page);await page.getByRole('button',{name:'More',exact:true}).click();const incoming=page.waitForEvent('download');await page.getByRole('button',{name:'Download PDF',exact:true}).click();const download=await incoming,task=getDocument({data:new Uint8Array(await readFile(await download.path())),isEvalSupported:false});
 try{const pdf=await task.promise;let text='',links=[];for(let index=1;index<=pdf.numPages;index++){const sheet=await pdf.getPage(index);text+=(await sheet.getTextContent()).items.map(item=>item.str).join(' ');links.push(...(await sheet.getAnnotations()).map(item=>item.url).filter(Boolean));}expect(text).toContain('Published case study');expect(text).toContain('A complete project overview.');expect(links.some(link=>new URL(link).searchParams.get('project')===id)).toBe(true);}finally{await task.destroy();}
});
