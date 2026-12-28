import config from '../../../../data/control-center/portfolio.json' with {type:'json'};
import {'color-primary1' as brandPrimary} from '../../../../../registry/tokens/manifests/core-tokens.generated.json';
import {createPortfolioMediaReader} from './portfolio-media.js';
import {portfolioProjectLink} from './portfolio-model.js';
import {mountPortfolioCards,openPortfolioProject} from './portfolio-view.js';
import {openPortfolioEditor} from './portfolio-editor.js';
import {verifyAssetOwner} from './cv-asset-library.js';
import {bindRecordOptions} from './shared/record-options.js';
import {profileAddAction} from './cv-actions.js';
import {showLoading} from './shared/loading-state.js';
import {showSaveConfirmation} from './shared/toast.js';
import {publicProfileLink} from './profile-link.js';

export async function mountPortfolio({content,client,user,e,icon,isCurrent}){
 const document=content.ownerDocument,root=document.createElement('section'),list=document.createElement('div'),footer=document.createElement('div');root.className='control-center-portfolio control-center-profile control-center-cv';root.style.setProperty('--studio-brand-primary1',brandPrimary);list.dataset.portfolioList='';footer.innerHTML=profileAddAction(config.add,'data-project-add',e);root.append(list,footer);content.replaceChildren(root);const context={host:root,client,user,isCurrent},fileUrl=createPortfolioMediaReader(context);let generation=0,publicLink='';
 const edit=project=>openPortfolioEditor({host:root,context,project,e,icon,fileUrl,onSaved:()=>void load()});root.querySelector('[data-project-add]').onclick=()=>edit();
 async function load(){
  const turn=++generation,loading=showLoading(list,config.loading);try{
   await verifyAssetOwner(context);const result=await client.from('control_center_portfolio_projects').select('id,content,published_content,revision,published_at').eq('account_id',user.id).order('updated_at',{ascending:false}).order('id').limit(config.limits.projects);if(result.error)throw Error(config.loadError);if(turn!==generation||!isCurrent())return;loading.finish();
   mountPortfolioCards(list,result.data||[],{fileUrl,icon,onOpen:edit});for(const project of result.data||[]){const card=list.querySelector(`[data-portfolio-id="${project.id}"]`),state=document.createElement('span'),anchor=document.createElement('span');state.className='control-center-portfolio-state';state.textContent=project.published_at?(JSON.stringify(project.content)===JSON.stringify(project.published_content)?config.published:config.unpublishedChanges):config.draft;card.append(state,anchor);bindRecordOptions({host:card,before:anchor,icon,title:config.options,triggerLabel:config.options,actions:[
    {label:config.edit,icon:config.icons.edit,run:()=>{edit(project);}},
    {label:config.preview,icon:config.icons.open,run:()=>{openPortfolioProject({host:root,project,fileUrl,icon});}},
    ...(project.published_at&&publicLink?[{label:config.openPublic,icon:config.icons.open,run:()=>{window.open(portfolioProjectLink(publicLink,project.id),'_blank','noopener');}},{label:config.copyPublic,icon:config.icons.copy,run:async()=>{await navigator.clipboard.writeText(portfolioProjectLink(publicLink,project.id));if(isCurrent())showSaveConfirmation('Copied!');}}]:[]),
    ...(project.published_at?[{label:config.unpublish,icon:config.icons.publish,run:async()=>{if(!confirm(config.unpublishConsent))return;await verifyAssetOwner(context);const result=await client.rpc('control_center_publish_portfolio_project',{target:project.id,expected_revision:project.revision,enabled:false});if(result.error)throw Error(config.staleError);showSaveConfirmation(config.unpublishedMessage);await load();}}]:[]),
    {label:config.delete,icon:config.icons.delete,run:async()=>{if(!confirm(config.deleteConsent))return;await verifyAssetOwner(context);const result=await client.rpc('control_center_delete_portfolio_project',{target:project.id,expected_revision:project.revision});if(result.error)throw Error(config.staleError);showSaveConfirmation(config.deletedMessage);await load();}}
   ]});anchor.remove();}
  }catch(error){if(turn===generation&&isCurrent()){loading.finish();list.textContent=error.message;}}
 }
 const profile=await client.from('control_center_cvs').select('share_token,content').eq('account_id',user.id).maybeSingle();if(!profile.error&&profile.data?.share_token)publicLink=publicProfileLink(profile.data.share_token,profile.data.content?.display_name||'');if(isCurrent())await load();
}
