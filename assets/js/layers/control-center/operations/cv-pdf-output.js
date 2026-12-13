import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {cvPdf} from './cv-pdf.js';
import {cvBlocks,visibleCv} from './cv-model.js';
import {cvPdfIcons} from './cv-pdf-assets.js';
import {percentageRingTokens} from './shared/percentage-ring.js';
export async function profilePdfBlob(host,value,options={}){
 value=visibleCv(value);
 options={...value.presentation,...options};const style=host.ownerDocument.defaultView.getComputedStyle(host);
 for(const field of config.presentation.colors.filter(field=>field.default))if(!options[field.id])options[field.id]=style.getPropertyValue(field.token).trim();
 if((options.separator||options.entrySeparators)&&!options.separatorStyle)options.separatorStyle={width:parseFloat(style.getPropertyValue('--border-width-hairline')),opacity:Number(style.getPropertyValue('--overlay-opacity-subtle'))};
 if(cvBlocks(value,config.sections).some(block=>block.proficiency!==undefined))options.ring=percentageRingTokens(host);
 options.iconImages=await cvPdfIcons(value,options,host.ownerDocument);
 return new Blob([await cvPdf(value,config.sections,options)],{type:'application/pdf'});
}
