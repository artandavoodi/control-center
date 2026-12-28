export function showLoading(container,label){
 const document=container.ownerDocument,previous=[...container.childNodes],loader=document.createElement('div'),circle=document.createElement('span');
 loader.className='control-center-artist-loading agreement-loading-status';loader.setAttribute('role','status');loader.setAttribute('aria-label',label);circle.className='ui-loader-circle';circle.setAttribute('aria-hidden','true');loader.append(circle);container.setAttribute('aria-busy','true');container.replaceChildren(loader);
 return {finish(content){if(loader.parentNode!==container)return;container.removeAttribute('aria-busy');container.replaceChildren(...(content===undefined?previous:[content]));},fail(message){this.finish(document.createTextNode(message));}};
}
const visibleLoads=new WeakMap();
export function observeVisibleLoad(target,{load,dispose=()=>{}}){
 const document=target.ownerDocument,window=document.defaultView;let view=visibleLoads.get(document);
 if(!view){
  const entries=new Map();const cleanup=()=>{for(const [node,state]of entries)if(!node.isConnected){state.dispose();view.visible.unobserve(node);entries.delete(node);}if(!entries.size)view.removed.disconnect();};
  view={entries,removed:new window.MutationObserver(cleanup)};view.visible=new window.IntersectionObserver(changes=>{for(const change of changes)if(change.isIntersecting){view.visible.unobserve(change.target);const state=entries.get(change.target);if(state&&!state.started){state.started=true;void state.load();}}});visibleLoads.set(document,view);
 }
 view.entries.get(target)?.dispose();view.visible.unobserve(target);const state={load,dispose,started:false};view.entries.set(target,state);view.removed.observe(document.body,{childList:true,subtree:true});view.visible.observe(target);
 return ()=>{if(view.entries.get(target)!==state)return;state.dispose();view.visible.unobserve(target);view.entries.delete(target);if(!view.entries.size)view.removed.disconnect();};
}
