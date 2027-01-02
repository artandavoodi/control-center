import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';

const bundle=await build({stdin:{resolveDir:process.cwd(),contents:"export {mountAccountMenu} from './assets/js/layers/control-center/operations/account-menu.js';export {mountNotifications} from './assets/js/layers/control-center/operations/notifications.js';"},bundle:true,format:'esm',write:false});
const tokens=await readFile(new URL('../../registry/tokens/manifests/tokens.css',import.meta.url),'utf8');

test('Account menu preserves its responsive surface and semantic red sign-out across themes',async({page})=>{
 await page.route('**/__account-menu-mobile.js',route=>route.fulfill({contentType:'application/javascript',body:bundle.outputFiles[0].text}));await page.goto('/');
 await page.setContent('<html data-theme-effective="light"><body><div class="control-center-app"><header class="control-center-app-header"></header><aside id="workspace-navigation"></aside><main><button type="button" data-background>Background</button></main></div></body></html>');
 await page.addStyleTag({content:tokens});await page.addStyleTag({url:'/assets/css/layers/control-center/operations.css'});
 await page.evaluate(async()=>{
  const {mountAccountMenu,mountNotifications}=await import('/__account-menu-mobile.js');
  window.NeuroartanCloseButtons||={initCloseButtonPrimitive(){}};window.accountMenuActions=[];
  const root=document.querySelector('.control-center-app'),client={storage:{from:()=>({createSignedUrl:async()=>({data:null})})}},icon=path=>'<img class="control-center-operation-icon" alt="" src="/registry/icons/public/assets/'+path+'">',e=value=>value;
  mountAccountMenu({root,client,user:{id:'fixture',email:'founder@example.test'},staff:{display_name:'Founder'},config:{accountMenu:[{id:'account',label:'My account',icon:'core/identity/profile/profile.svg'},{id:'signout',label:'Sign out',icon:'core/identity/signout/signout.svg'}]},e,icon,onNavigate:id=>window.accountMenuActions.push(id),onSignout:()=>window.accountMenuActions.push('signout')});
  mountNotifications({root,client,config:{reviewQueues:[]},nav:[],workspaces:[],e,icon,onNavigate(){}});
 });
 const trigger=page.getByRole('button',{name:'Account menu',exact:true});
 await page.getByRole('button',{name:'Notifications',exact:true}).click();
 const notification=page.getByRole('dialog',{name:'Notifications',exact:true});
 const styles=element=>{const style=getComputedStyle(element),backdrop=getComputedStyle(element,'::backdrop');return {background:style.backgroundColor,border:style.border,borderRadius:style.borderRadius,padding:style.padding,shadow:style.boxShadow,backdrop:backdrop.backgroundColor,blur:backdrop.backdropFilter,width:element.getBoundingClientRect().width};};
 const expected=await notification.evaluate(styles);await page.getByRole('button',{name:'Close notifications',exact:true}).click();await trigger.click();
 const mobile=await page.evaluate(()=>matchMedia('(max-width:860px)').matches),menu=page.locator('#control-account-menu');
 await expect(trigger).toHaveAttribute('aria-expanded','true');await expect(page.getByRole('menuitem',{name:'My account',exact:true})).toBeFocused();
 if(mobile){
  await expect(menu).toHaveJSProperty('tagName','DIALOG');expect(await menu.evaluate(element=>element.matches(':modal'))).toBe(true);expect(await menu.evaluate(styles)).toEqual(expected);
  const centered=await menu.evaluate(element=>{const rect=element.getBoundingClientRect();return {x:rect.x+rect.width/2-innerWidth/2,y:rect.y+rect.height/2-innerHeight/2};});expect(Math.abs(centered.x)).toBeLessThan(2);expect(Math.abs(centered.y)).toBeLessThan(2);
  const signout=page.getByRole('menuitem',{name:'Sign out',exact:true}),mask=signout.locator('[data-ui-icon-mask]');await expect(mask).toHaveCount(1);const colors=await signout.evaluate(element=>({text:getComputedStyle(element).color,icon:getComputedStyle(element.firstElementChild).backgroundColor,token:getComputedStyle(document.documentElement).getPropertyValue('--color-primary7').trim()}));expect(colors.icon).toBe(colors.text);expect(colors.text).not.toBe(await page.getByRole('menuitem',{name:'My account',exact:true}).evaluate(element=>getComputedStyle(element).color));
 }else{await expect(menu).toHaveJSProperty('tagName','DIV');expect(await menu.evaluate(element=>element.matches(':popover-open'))).toBe(true);expect(await menu.evaluate(element=>getComputedStyle(element).margin)).toBe('0px');}
 for(const theme of ['light','dark']){
  await page.evaluate(value=>document.documentElement.dataset.themeEffective=value,theme);
  const signout=page.getByRole('menuitem',{name:'Sign out',exact:true});await expect(signout.locator('[data-ui-icon-mask]')).toHaveCount(1);
  const colors=await signout.evaluate(element=>{const probe=document.createElement('span');probe.style.color='var(--status-danger-color)';element.append(probe);const value={text:getComputedStyle(element).color,icon:getComputedStyle(element.firstElementChild).backgroundColor,token:getComputedStyle(probe).color};probe.remove();return value;});expect(colors.icon).toBe(colors.text);expect(colors.text).toBe(colors.token);
 }
 await page.keyboard.press('Escape');await expect(menu).toBeHidden();await expect(trigger).toBeFocused();await expect(trigger).toHaveAttribute('aria-expanded','false');
 if(mobile){await trigger.click();await page.mouse.click(2,2);await expect(menu).toBeHidden();await expect(trigger).toBeFocused();}
 await trigger.click();await page.getByRole('menuitem',{name:'My account',exact:true}).click();await expect(menu).toBeHidden();await trigger.click();await page.getByRole('menuitem',{name:'Sign out',exact:true}).click();expect(await page.evaluate(()=>window.accountMenuActions)).toEqual(['account','signout']);
 await page.setViewportSize({width:mobile?1200:390,height:900});await trigger.click();await expect(menu).toHaveJSProperty('tagName',mobile?'DIV':'DIALOG');await page.keyboard.press('Escape');await expect(menu).toBeHidden();
});
