import config from '../../../../data/control-center/cv.json' with {type:'json'};
export const cvPresentationDefaults={photo:true,photoPosition:'left',photoShape:'square',qr:false,qrPosition:'right',namePosition:'left',nameScale:100,bodyScale:100,photoScale:100,separator:true,nameFont:'noto',bodyFont:'noto',logoPosition:'center',tabsPosition:'top',headerFade:false,headerBlur:false};
export function normalizeCvPresentation(value={}){
 const result={...cvPresentationDefaults};if(!value||typeof value!=='object')return result;
 for(const field of ['photo','qr','separator','headerFade','headerBlur'])if(typeof value[field]==='boolean')result[field]=value[field];
 if(['left','center','right','header-left','header-center','header-right'].includes(value.logoPosition))result.logoPosition=value.logoPosition;
 if(['top','bottom'].includes(value.tabsPosition))result.tabsPosition=value.tabsPosition;
 for(const field of ['photoPosition','qrPosition','namePosition'])if(['left','center','right'].includes(value[field]))result[field]=value[field];
 if(['square','circle'].includes(value.photoShape))result.photoShape=value.photoShape;
 for(const field of ['nameScale','bodyScale','photoScale'])if(Number.isFinite(value[field]))result[field]=Math.min(150,Math.max(75,value[field]));
 for(const field of ['nameFont','bodyFont'])if(config.presentation.fonts.some(font=>font.id===value[field]))result[field]=value[field];
 for(const {id:field} of config.presentation.colors)if(/^#[0-9a-f]{6}$/i.test(value[field]||''))result[field]=value[field].toLowerCase();
 if(Array.isArray(value.palette)&&value.palette.length<=config.palette.maxColors&&value.palette.every(row=>row&&/^#[0-9a-f]{6}$/i.test(row.color)&&['',...config.presentation.colors.map(field=>field.id)].includes(row.assignment))&&new Set(value.palette.filter(row=>row.assignment).map(row=>row.assignment)).size===value.palette.filter(row=>row.assignment).length){result.palette=value.palette.map(row=>({color:row.color.toLowerCase(),assignment:row.assignment}));for(const field of config.presentation.colors)delete result[field.id];for(const row of result.palette)if(row.assignment)result[row.assignment]=row.color;}
 if(typeof value.photoData==='string'&&value.photoData.length<=50000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value.photoData))result.photoData=value.photoData;
 for(const [field,type]of [['logoData','png'],['headerData','jpeg']])if(typeof value[field]==='string'&&value[field].length<=50000&&new RegExp('^data:image/'+type+';base64,[A-Za-z0-9+/]+={0,2}$').test(value[field]))result[field]=value[field];
 return result;
}
