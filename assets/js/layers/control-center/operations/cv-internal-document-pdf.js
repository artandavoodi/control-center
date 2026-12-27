import {PDFDocument} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import config from '../../../../data/control-center/internal-documents.json' with {type:'json'};
import {cvFonts} from './cv-fonts.js';
import {embedVectorLogo} from './cv-pdf-vector.js';
import {normalizeInternalDocument,internalDocumentLayout} from './cv-internal-document-model.js';

const text=value=>typeof value==='string'?value.replace(/\r\n?/g,'\n').replaceAll('\t','    '):'';

// This exports document artwork, not a certificate-based or legal signature.
export async function internalDocumentPdf(value={}){
 const source=value&&typeof value==='object'?value:{};
 value=normalizeInternalDocument(source);
 // Export must not silently discard supplied content or requested artwork.
 for(const field of [...Object.keys(config.limits),...Object.keys(config.customization.textLimits)]){
  if(typeof source[field]==='string'&&source[field].trim()!==value[field])throw Error(`The document ${field} exceeds its supported length.`);
 }
 if(!value.body)throw Error('Document body is required for export.');
 if(source.logo&&!value.logo)throw Error('The document logo must be a valid PNG or SVG data URL.');
 if(value.showDate&&!value.date)throw Error('The document date must be a valid YYYY-MM-DD date.');
 if(value.includeSignature&&!value.signature)throw Error('An included signature requires raw PNG base64.');
 const layout=internalDocumentLayout(value);
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 const fonts=new Map();
 for(const id of new Set([layout.font,...config.customization.fonts.map(field=>layout[field])]))fonts.set(id,await pdf.embedFont(cvFonts[id].bytes,{subset:true}));
 const font=fonts.get(layout.font),characterSets=new Map([...fonts.values()].map(font=>[font,new Set(font.getCharacterSet())]));
 const {width,height}=config.page,{spacing}=config,usable=width-layout.marginLeft-layout.marginRight;
 const lineHeight=layout.fontSize*spacing.lineHeight,footerLineHeight=spacing.footerSize*spacing.lineHeight;
 const ascent=(size,type=font)=>type.heightAtSize(size,{descender:false});
 const descent=(size,type=font)=>type.heightAtSize(size)-ascent(size,type);
 const measure=(line,size,type=font)=>type.widthOfTextAtSize(line,size);
 function wrap(value,size,type=font){
  const source=text(value);
  for(const char of source)if(char!=='\n'&&!characterSets.get(type).has(char.codePointAt(0)))throw Error('The selected document font cannot display a supplied character.');
  const lines=[];
  for(const paragraph of source.split('\n')){
   let line='';
   for(const token of paragraph.match(/\S+|\s+/g)||[]){
    if(measure(line+token,size,type)<=usable){line+=token;continue;}
    if(line.trim()){lines.push(line.trimEnd());line='';}
    if(!token.trim())continue;
    for(const char of token){
     if(measure(line+char,size,type)>usable&&line){lines.push(line);line='';}
     line+=char;
    }
   }
   lines.push(line.trimEnd());
  }
  return lines;
 }
 const footer=text(value.footer),footerLines=footer?wrap(footer,spacing.footerSize):[];
 const contactFont=fonts.get(layout.contactFont),contacts=[value.contactEmail,value.contactPhone].filter(Boolean).join('\n');
 const contactLines=['footer','both'].includes(layout.contactPlacement)&&contacts?wrap(contacts,layout.contactFontSize,contactFont):[];
 const contactLineHeight=layout.contactFontSize*spacing.lineHeight;
 const footerRows=footerLines.length+(layout.pageNumbers?1:0);
 const footerTextHeight=footerRows?ascent(spacing.footerSize)+descent(spacing.footerSize)+(footerRows-1)*footerLineHeight:0;
 const contactHeight=contactLines.length?ascent(layout.contactFontSize,contactFont)+descent(layout.contactFontSize,contactFont)+(contactLines.length-1)*contactLineHeight:0;
 const contactGap=contactLines.length&&footerRows?spacing.small:0;
 const footerTop=layout.marginBottom+footerTextHeight+contactHeight+contactGap;
 const footerBoundary=layout.footerDivider?footerTop+spacing.dividerGap+spacing.dividerWidth:footerTop;
 const floor=footerRows||contactLines.length||layout.footerDivider?footerBoundary+spacing.section:layout.marginBottom;
 const top=height-layout.marginTop;
 if(top-floor<lineHeight)throw Error('The footer leaves no room for document content.');
 let page,y;
 function next(){page=pdf.addPage([width,height]);y=top;}
 function ensure(space){if(space>top-floor)throw Error('The document element exceeds the available page height.');if(y-space<floor)next();}
 function draw(line,size,alignment='left',sheet=page,baseline, type=font,opacity=100){
  const length=measure(line,size,type),x=layout.marginLeft+(alignment==='right'?usable-length:alignment==='center'?(usable-length)/2:0);
  sheet.drawText(line,{x,y:baseline??y-ascent(size,type),font:type,size,opacity:opacity/100});
 }
 function block(value,{alignment='left',gap=spacing.paragraph,size=layout.fontSize,type=font,opacity=100}={}){
  if(!text(value))return;
  const leading=size*spacing.lineHeight;
  for(const line of wrap(value,size,type)){ensure(leading);draw(line,size,alignment,page,undefined,type,opacity);y-=leading;}
  y-=gap;
 }
 function artwork(image,maxHeight,vector=false,followingHeight=0,alignment=layout.headerAlignment){
  const scale=Math.min(maxHeight/image.height,usable/image.width),w=image.width*scale,h=image.height*scale;
  ensure(h+followingHeight);const x=layout.marginLeft+(alignment==='center'?(usable-w)/2:alignment==='right'?usable-w:0);
  page[vector?'drawPage':'drawImage'](image,{x,y:y-h,width:w,height:h});y-=h+spacing.paragraph;
 }
 function divider(sheet,baseline){sheet.drawLine({start:{x:layout.marginLeft,y:baseline},end:{x:width-layout.marginRight,y:baseline},thickness:spacing.dividerWidth,opacity:spacing.dividerOpacity});}
 pdf.setTitle(text(value.title));pdf.setSubject(text(value.subject)||text(value.category));
 next();
 if(value.logo){
  if(/^data:image\/svg\+xml;base64,/.test(value.logo))artwork(await embedVectorLogo(pdf,value.logo),layout.logoHeight,true,0,layout.logoPosition);
  else if(/^data:image\/png;base64,/.test(value.logo))artwork(await pdf.embedPng(value.logo),layout.logoHeight,false,0,layout.logoPosition);
  else throw Error('The document logo must be a PNG or SVG data URL.');
 }
 if(value.showDate===true){
  block(value.date,{alignment:layout.dateAlignment,size:layout.dateFontSize,type:fonts.get(layout.dateFont),opacity:layout.dateOpacity});
 }
 if(['header','both'].includes(layout.contactPlacement))block(contacts,{alignment:layout.contactAlignment,size:layout.contactFontSize,type:contactFont,opacity:layout.contactOpacity});
 function labelled(key,content){const option=config.fieldOptions[key];return value[option?.flag]===true&&content?config.fieldOptionLabels.format.replace('{label}',()=>option.label).replace('{value}',()=>content):content;}
 for(const key of ['sender','recipient','title','subject']){
  const role=['title','subject'].includes(key)?key:null;
  block(labelled(key,value[key]),{alignment:layout.headerAlignment,...(role?{size:layout[role+'FontSize'],type:fonts.get(layout[role+'Font'])}:{})});
 }
 if(typeof value.showCategoryLabel==='boolean')block(labelled('category',config.categories.find(category=>category.id===value.category).label),{alignment:layout.headerAlignment});
 if(layout.headerDivider){ensure(spacing.dividerWidth+spacing.dividerGap+lineHeight);divider(page,y-spacing.dividerWidth/2);y-=spacing.dividerWidth+spacing.dividerGap;}
 block(value.body,{gap:spacing.section});
 if(value.includeSignature===true){
  if(value.signature){
   const bytes=Uint8Array.from(atob(value.signature),char=>char.charCodeAt(0));
   if(![137,80,78,71,13,10,26,10].every((byte,index)=>bytes[index]===byte))throw Error('The signature must be a PNG image.');
   const nameHeight=value.signerName?spacing.paragraph+wrap(value.signerName,layout.fontSize).length*lineHeight:0;
   artwork(await pdf.embedPng(bytes),layout.signatureHeight,false,nameHeight);
  }
  block(value.signerName);
 }
 const pages=pdf.getPages();
 pages.forEach((sheet,index)=>{
  if(layout.footerDivider)divider(sheet,footerTop+spacing.dividerGap+spacing.dividerWidth/2);
  const lines=[...footerLines,...(layout.pageNumbers?[`${index+1} / ${pages.length}`]:[])];
  lines.forEach((line,row)=>draw(line,spacing.footerSize,layout.footerAlignment,sheet,layout.marginBottom+descent(spacing.footerSize)+(lines.length-1-row)*footerLineHeight));
  contactLines.forEach((line,row)=>draw(line,layout.contactFontSize,layout.contactAlignment,sheet,layout.marginBottom+footerTextHeight+contactGap+descent(layout.contactFontSize,contactFont)+(contactLines.length-1-row)*contactLineHeight,contactFont,layout.contactOpacity));
 });
 return pdf.save();
}
