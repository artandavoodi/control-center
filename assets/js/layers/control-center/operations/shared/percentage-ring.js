export function percentageValue(value){
 const match=/^(100|\d{1,2})%$/.exec(String(value||'').trim());return match?Number(match[1]):null;
}
export function percentageRingPath(value){
 const percent=Math.max(0,Math.min(100,Number(value)||0));
 if(!percent)return '';
 if(percent===100)return 'M12 2 A10 10 0 1 1 12 22 A10 10 0 1 1 12 2';
 const angle=percent/100*Math.PI*2,x=12+10*Math.sin(angle),y=12-10*Math.cos(angle);
 return `M12 2 A10 10 0 ${percent>50?1:0} 1 ${x.toFixed(5)} ${y.toFixed(5)}`;
}
export function percentageRing(value,label,e){
 const percent=Math.max(0,Math.min(100,Number(value)||0));
 return `<svg class="ui-percentage-ring" viewBox="0 0 24 24" role="meter" aria-label="${e(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><path class="ui-percentage-ring__track" d="${percentageRingPath(100)}"/>${percent?`<path d="${percentageRingPath(percent)}"/>`:''}</svg>`;
}
export function percentageRingTokens(element){
 const style=getComputedStyle(element),width=parseFloat(style.getPropertyValue('--percentage-ring-stroke-width')),opacity=Number(style.getPropertyValue('--percentage-ring-track-opacity'));
 if(!(width>0&&opacity>0&&opacity<1))throw Error('Progress indicator tokens are unavailable.');
 return {width,opacity};
}
