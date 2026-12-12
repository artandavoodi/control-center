import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {monochromeIcon} from './assets.js';

export function profileAddAction(label,attribute,e){
 return `<button type="button" class="ui-button control-center-profile-add" ${attribute}>${monochromeIcon(config.icons.add)}<span>${e(label)}</span></button>`;
}
