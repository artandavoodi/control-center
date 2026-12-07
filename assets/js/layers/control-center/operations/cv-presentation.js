export const cvPresentationDefaults={photo:true,photoPosition:'left',photoShape:'square',qr:false,qrPosition:'right',namePosition:'left',nameScale:100,bodyScale:100,separator:true,nameFont:'noto',bodyFont:'noto'};
export function normalizeCvPresentation(value={}){
 const result={...cvPresentationDefaults};if(!value||typeof value!=='object')return result;
 for(const field of ['photo','qr','separator'])if(typeof value[field]==='boolean')result[field]=value[field];
 for(const field of ['photoPosition','qrPosition','namePosition'])if(['left','center','right'].includes(value[field]))result[field]=value[field];
 if(['square','circle'].includes(value.photoShape))result.photoShape=value.photoShape;
 for(const field of ['nameScale','bodyScale'])if(Number.isFinite(value[field]))result[field]=Math.min(150,Math.max(75,value[field]));
 for(const field of ['nameFont','bodyFont'])if(['noto','liberation','noto-serif','liberation-bold','liberation-italic'].includes(value[field]))result[field]=value[field];
 for(const field of ['textColor','backgroundColor','accentColor'])if(/^#[0-9a-f]{6}$/i.test(value[field]||''))result[field]=value[field].toLowerCase();
 if(typeof value.photoData==='string'&&value.photoData.length<=50000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value.photoData))result.photoData=value.photoData;
 return result;
}
