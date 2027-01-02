import {PDFDocument,PDFString} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import config from '../../../../data/control-center/internal-documents.json' with {type:'json'};
import {cvFonts} from './cv-fonts.js';
import {embedVectorLogo} from './cv-pdf-vector.js';
import {normalizeInternalDocument,internalDocumentLayout,internalDocumentProfileUrl} from './cv-internal-document-model.js';
import {createBidiTextLayout,needsBidiText} from './shared/pdf-bidi-text.js';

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
 const profileUrl=internalDocumentProfileUrl(value.profileUrl);
 if(value.profileUrl&&!profileUrl)throw Error('Use an HTTPS professional profile URL without embedded credentials.');
 const layout=internalDocumentLayout(value);
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 const fonts=new Map(),fontSources=new Map();
 for(const id of new Set([layout.font,...config.customization.fonts.map(field=>layout[field])])){const embedded=await pdf.embedFont(cvFonts[id].bytes,{subset:true});fonts.set(id,embedded);fontSources.set(embedded,cvFonts[id].bytes);}
 const bidiText=Object.keys({...config.limits,...config.customization.textLimits}).some(field=>needsBidiText(text(value[field])))?createBidiTextLayout(fontSources):null,textOperations=[];
 const font=fonts.get(layout.font),characterSets=new Map([...fonts.values()].map(font=>[font,new Set(font.getCharacterSet())]));
 const {width,height}=config.page,{spacing}=config,usable=width-layout.marginLeft-layout.marginRight;
 const lineHeight=layout.fontSize*spacing.lineHeight,footerLineHeight=spacing.footerSize*spacing.lineHeight;
 const ascent=(size,type=font)=>type.heightAtSize(size,{descender:false});
 const descent=(size,type=font)=>type.heightAtSize(size)-ascent(size,type);
 const lineText=line=>typeof line==='object'?line.value:line;
 const measure=(line,size,type=font)=>bidiText?bidiText.shape(lineText(line),type,size,line?.direction).width:type.widthOfTextAtSize(line,size);
 function wrap(value,size,type=font){
  const source=text(value);
  if(!bidiText)for(const char of source)if(char!=='\n'&&!characterSets.get(type).has(char.codePointAt(0)))throw Error('The selected document font cannot display a supplied character.');
  const lines=[];
  for(const paragraph of source.split('\n')){
   const direction=bidiText?.direction(paragraph),record=line=>bidiText?{value:line,direction}:line;
   if(bidiText)bidiText.shape(paragraph,type,size,direction);
   let line='';
   for(const token of paragraph.match(/\S+|\s+/g)||[]){
    if(measure(record(line+token),size,type)<=usable){line+=token;continue;}
    if(line.trim()){lines.push(record(line.trimEnd()));line='';}
    if(!token.trim())continue;
    for(const char of token){
     if(measure(record(line+char),size,type)>usable&&line){lines.push(record(line));line='';}
     line+=char;
    }
   }
   lines.push(record(line.trimEnd()));
  }
  return lines;
 }
 const footer=text(value.footer),footerLines=footer?wrap(footer,spacing.footerSize):[];
 const contactFont=fonts.get(layout.contactFont),contacts=[value.contactEmail,value.contactPhone].filter(Boolean).join('\n');
 const contactLines=['footer','both'].includes(layout.contactPlacement)&&contacts?wrap(contacts,layout.contactFontSize,contactFont):[];
 const profileLinkText=profileUrl?(value.profileLinkClickable===false?`${value.profileLinkLabel||config.profileLink.label}: ${profileUrl}`:value.profileLinkLabel||config.profileLink.label):'';
 const profileFooterLines=layout.profileLinkPlacement==='footer'&&profileLinkText?wrap(profileLinkText,layout.contactFontSize,contactFont):[];
 const footerContactLines=[...contactLines,...profileFooterLines];
 const contactLineHeight=layout.contactFontSize*spacing.lineHeight;
 const footerRows=footerLines.length+(layout.pageNumbers?1:0);
 const footerTextHeight=footerRows?ascent(spacing.footerSize)+descent(spacing.footerSize)+(footerRows-1)*footerLineHeight:0;
 const contactHeight=footerContactLines.length?ascent(layout.contactFontSize,contactFont)+descent(layout.contactFontSize,contactFont)+(footerContactLines.length-1)*contactLineHeight:0;
 const contactGap=footerContactLines.length&&footerRows?spacing.small:0;
 const footerTop=layout.marginBottom+footerTextHeight+contactHeight+contactGap;
 const footerBoundary=layout.footerDivider?footerTop+spacing.dividerGap+spacing.dividerWidth:footerTop;
 const floor=footerRows||footerContactLines.length||layout.footerDivider?footerBoundary+spacing.section:layout.marginBottom;
 const top=height-layout.marginTop;
 if(top-floor<lineHeight)throw Error('The footer leaves no room for document content.');
 let page,y;
 function next(){page=pdf.addPage([width,height]);y=top;}
 function ensure(space){if(space>top-floor)throw Error('The document element exceeds the available page height.');if(y-space<floor)next();}
 function draw(line,size,alignment='left',sheet=page,baseline, type=font,opacity=100,href){
  const length=measure(line,size,type),x=layout.marginLeft+(alignment==='right'?usable-length:alignment==='center'?(usable-length)/2:0);
  const at=baseline??y-ascent(size,type),content=lineText(line);
  if(bidiText){if(content)textOperations.push({page:pdf.getPages().indexOf(sheet),text:content,direction:line?.direction,font:type,size,x,baseline:at,opacity:opacity/100});}else sheet.drawText(content,{x,y:at,font:type,size,opacity:opacity/100});
  if(href&&content){const annotation=pdf.context.obj({Type:'Annot',Subtype:'Link',Contents:PDFString.of(href),Rect:[x,at-descent(size,type),x+length,at+ascent(size,type)],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of(href)}});sheet.node.addAnnot(pdf.context.register(annotation));}
 }
 function block(value,{alignment,gap=spacing.paragraph,size=layout.fontSize,type=font,opacity=100,href}={}){
  if(!text(value))return;
  const leading=size*spacing.lineHeight;
  for(const line of wrap(value,size,type)){const align=alignment||(line?.direction==='rtl'?'right':'left');ensure(leading);draw(line,size,align,page,undefined,type,opacity,href);y-=leading;}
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
 const profileLinkOptions={alignment:layout.contactAlignment,size:layout.contactFontSize,type:contactFont,opacity:layout.contactOpacity,...(value.profileLinkClickable!==false?{href:profileUrl}:{})};
 if(layout.profileLinkPlacement==='header')block(profileLinkText,profileLinkOptions);
 function labelled(key,content){const option=config.fieldOptions[key];return value[option?.flag]===true&&content?config.fieldOptionLabels.format.replace('{label}',()=>option.label).replace('{value}',()=>content):content;}
 for(const key of ['sender','recipient','title','subject']){
  const role=['title','subject'].includes(key)?key:null;
  block(labelled(key,value[key]),{alignment:layout.headerAlignment,...(role?{size:layout[role+'FontSize'],type:fonts.get(layout[role+'Font'])}:{})});
 }
 if(typeof value.showCategoryLabel==='boolean')block(labelled('category',config.categories.find(category=>category.id===value.category).label),{alignment:layout.headerAlignment});
 if(layout.headerDivider){ensure(spacing.dividerWidth+spacing.dividerGap+lineHeight);divider(page,y-spacing.dividerWidth/2);y-=spacing.dividerWidth+spacing.dividerGap;}
 block(value.body,{gap:spacing.section});
 if(layout.profileLinkPlacement==='body')block(profileLinkText,profileLinkOptions);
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
  footerContactLines.forEach((line,row)=>draw(line,layout.contactFontSize,layout.contactAlignment,sheet,layout.marginBottom+footerTextHeight+contactGap+descent(layout.contactFontSize,contactFont)+(footerContactLines.length-1-row)*contactLineHeight,contactFont,layout.contactOpacity,row>=contactLines.length&&value.profileLinkClickable!==false?profileUrl:undefined));
 });
 if(bidiText)await bidiText.paint(pdf,textOperations,{width,height,pageCount:pages.length});
 return pdf.save();
}
