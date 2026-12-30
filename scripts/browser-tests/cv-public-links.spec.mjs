import {test,expect} from '@playwright/test';

const profile={first_name:'Public',last_name:'Person',location:'Zagreb',email:'profile@example.test',phone:'+4917631123428',personal_details:{birth_age:34},experience:[{title:'Designer',organization:'Studio'}],links:[{label:'Portfolio',platform:'website',url:'https://example.test/portfolio'}]};
async function open(page,settings={}){
 await page.route('https://hahtbepdrjkjluhespbs.supabase.co/**',route=>route.fulfill({json:{...profile,publicPresentation:{dobDisplay:'age',photo:false,linksStyle:'icon-label',linksDirection:'horizontal',linksPosition:'center',...settings}}}));
 await page.goto('/profile/?name=public-person&ref=9800000000000000');await expect(page.getByRole('heading',{name:'Public Person',exact:true})).toBeVisible();
}
test('Footer links follow the selected section and never duplicate the Links tab',async({page})=>{
 await open(page,{publicLinksPlacement:'footer',publicLinksSections:['personal']});
 const footer=page.locator('[data-public-links-footer]');await expect(footer).toBeVisible();await expect(page.getByRole('tab',{name:'Links',exact:true})).toHaveCount(0);
 const link=footer.getByRole('link',{name:'Portfolio',exact:true});await expect(link).toHaveAttribute('href','https://example.test/portfolio');await expect(link).toHaveAttribute('data-label','https://example.test/portfolio');await expect(link).toHaveAttribute('data-tooltip-align','end');
 await page.getByRole('tab',{name:'Experience',exact:true}).click();await expect(footer).toBeHidden();await page.getByRole('tab',{name:'Profile',exact:true}).click();await expect(footer).toBeVisible();await expect(footer.getByRole('link')).toHaveCount(1);
 expect(await page.locator('body').evaluate(node=>node.scrollWidth<=innerWidth)).toBe(true);
});
test('Tab links remain separate and opacity interaction creates no tooltip',async({page})=>{
 await open(page,{publicLinksPlacement:'tab',linkInteraction:'opacity'});await expect(page.locator('[data-public-links-footer]')).toHaveCount(0);await page.getByRole('tab',{name:'Links',exact:true}).click();
 const link=page.getByRole('tabpanel',{name:'Links',exact:true}).getByRole('link',{name:'Portfolio',exact:true});await expect(link).toHaveAttribute('data-profile-link-interaction','opacity');expect(await link.getAttribute('data-label')).toBeNull();
 const quiet=await link.evaluate(node=>getComputedStyle(node).opacity);await link.hover();await expect(link).toHaveCSS('opacity','1');expect(Number(quiet)).toBeLessThan(1);
});
test('An intentionally empty footer scope hides links without creating another tab',async({page})=>{
 await open(page,{publicLinksPlacement:'footer',publicLinksSections:[]});await expect(page.locator('[data-public-links-footer]')).toBeHidden();await expect(page.getByRole('tab',{name:'Links',exact:true})).toHaveCount(0);
});
test('Section visibility and tooltip labels preserve the underlying public content',async({page})=>{
 await open(page,{hiddenSections:['experience'],tooltipContent:'label'});await expect(page.getByRole('tab',{name:'Experience',exact:true})).toHaveCount(0);await page.getByRole('tab',{name:'Links',exact:true}).click();await expect(page.getByRole('link',{name:'Portfolio',exact:true})).toHaveAttribute('data-label','Portfolio');
 await page.reload();await expect(page.getByRole('tab',{name:'Experience',exact:true})).toHaveCount(0);
});
test('Hiding Links hides its footer without creating an empty tab',async({page})=>{
 await open(page,{hiddenSections:['links'],publicLinksPlacement:'footer'});await expect(page.locator('[data-public-links-footer]')).toHaveCount(0);await expect(page.getByRole('tab',{name:'Links',exact:true})).toHaveCount(0);await expect(page.getByRole('tab',{name:'Profile',exact:true})).toBeVisible();
});
test('PDF mode hides the web footer and restores only its selected section visibility',async({page})=>{
 await open(page,{publicLinksPlacement:'footer',publicLinksSections:['personal']});
 const footer=page.locator('[data-public-links-footer]');
 async function togglePdf(){await page.getByRole('button',{name:'More',exact:true}).click();await page.getByRole('switch',{name:'View as PDF',exact:true}).click();}
 await expect(footer).toBeVisible();await togglePdf();await expect(page.locator('[data-cv-preview] canvas')).not.toHaveCount(0);await expect(footer).toBeHidden();await expect(page.locator('[data-public-hero]')).toBeHidden();
 await togglePdf();await expect(footer).toBeVisible();await expect(page.getByRole('heading',{name:'Public Person',exact:true})).toBeVisible();
 await page.getByRole('tab',{name:'Experience',exact:true}).click();await expect(footer).toBeHidden();await togglePdf();await expect(footer).toBeHidden();await togglePdf();await expect(footer).toBeHidden();await expect(page.getByRole('tab',{name:'Experience',exact:true})).toHaveAttribute('aria-selected','true');
});
test('Contact details share a desktop row and never leave age isolated from phone',async({page},info)=>{
 await open(page);const geometry=await page.locator('.control-center-cv-public-contacts').evaluate(node=>[...node.children].map(child=>({label:child.getAttribute('aria-label'),y:child.getBoundingClientRect().y})));
 const age=geometry.find(row=>row.label==='Age'),phone=geometry.find(row=>row.label==='Phone number');expect(age).toBeTruthy();expect(phone).toBeTruthy();expect(Math.abs(age.y-phone.y)).toBeLessThan(1);
 if(info.project.name!=='mobile')expect(new Set(geometry.map(row=>Math.round(row.y))).size).toBe(1);
});
