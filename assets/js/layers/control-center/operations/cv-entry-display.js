import config from '../../../../data/control-center/cv.json' with {type:'json'};

export function normalizeEntryDisplay(value){return config.entryDisplay.values.includes(value)?value:config.entryDisplay.default;}

export function displayedEntry(row){
 if(!config.entryDisplay.values.includes(row.entry_display))return row;
 const mode=normalizeEntryDisplay(row.entry_display);
 if(mode==='organization'&&row.organization)return {...row,title:row.organization,organization:'',name_logo_target:'title'};
 if(mode==='title')return {...row,organization:'',name_logo_target:'title'};
 if(mode==='inline')return {...row,identity_inline:true,logo_beside_title:true};
 return {...row,logo_beside_title:true};
}
