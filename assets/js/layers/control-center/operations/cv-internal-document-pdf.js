import {PDFDocument} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import config from '../../../../data/control-center/internal-documents.json' with {type:'json'};
import {cvFonts} from './cv-fonts.js';
import {embedVectorLogo} from './cv-pdf-vector.js';
import {normalizeInternalDocument} from './cv-internal-document-model.js';

const text=value=>typeof value==='string'?value.replace(/\r\n?/g,'\n').replaceAll('\t','    '):'';

// This exports document artwork, not a certificate-based or legal signature.
export async function internalDocumentPdf(value={}){
 const source=value&&typeof value==='object'?value:{};
 value=normalizeInternalDocument(source);
 // Export must not silently discard supplied content or requested artwork.
 for(const field of ['title','subject','sender','recipient','body','footer','signerName']){
  if(typeof source[field]==='string'&&source[field].trim()!==value[field])throw Error(`The document ${field} exceeds its supported length.`);
 }
 if(!value.body)throw Error('Document body is required for export.');
 if(source.logo&&!value.logo)throw Error('The document logo must be a valid PNG or SVG data URL.');
 if(value.showDate&&!value.date)throw Error('The document date must be a valid YYYY-MM-DD date.');
 if(value.includeSignature&&!value.signature)throw Error('An included signature requires raw PNG base64.');
 const {layout}=value;
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 const font=await pdf.embedFont(cvFonts[layout.font].bytes,{subset:true}),supported=new Set(font.getCharacterSet());
 const {width,height}=config.page,{spacing}=config,usable=width-layout.marginLeft-layout.marginRight;
 const lineHeight=layout.fontSize*spacing.lineHeight,footerLineHeight=spacing.footerSize*spacing.lineHeight;
 const ascent=size=>font.heightAtSize(size,{descender:false});
 const descent=size=>font.heightAtSize(size)-ascent(size);
 const measure=(line,size)=>font.widthOfTextAtSize(line,size);
 function wrap(value,size){
  const source=text(value);
  for(const char of source)if(char!=='\n'&&!supported.has(char.codePointAt(0)))throw Error('The selected document font cannot display a supplied character.');
  const lines=[];
  for(const paragraph of source.split('\n')){
   let line='';
   for(const token of paragraph.match(/\S+|\s+/g)||[]){
    if(measure(line+token,size)<=usable){line+=token;continue;}
    if(line.trim()){lines.push(line.trimEnd());line='';}
    if(!token.trim())continue;
    for(const char of token){
     if(measure(line+char,size)>usable&&line){lines.push(line);line='';}
     line+=char;
    }
   }
   lines.push(line.trimEnd());
  }
  return lines;
 }
 const footer=text(value.footer),footerLines=footer?wrap(footer,spacing.footerSize):[];
 const footerRows=footerLines.length+(layout.pageNumbers?1:0);
 const footerTop=layout.marginBottom+(footerRows?ascent(spacing.footerSize)+descent(spacing.footerSize)+(footerRows-1)*footerLineHeight:0);
 const footerBoundary=layout.footerDivider?footerTop+spacing.dividerGap+spacing.dividerWidth:footerTop;
 const floor=footerRows||layout.footerDivider?footerBoundary+spacing.section:layout.marginBottom;
 const top=height-layout.marginTop;
 if(top-floor<lineHeight)throw Error('The footer leaves no room for document content.');
 let page,y;
 function next(){page=pdf.addPage([width,height]);y=top;}
 function ensure(space){if(space>top-floor)throw Error('The document element exceeds the available page height.');if(y-space<floor)next();}
 function draw(line,size,alignment='left',sheet=page,baseline=y-ascent(size)){
  const length=measure(line,size),x=layout.marginLeft+(alignment==='right'?usable-length:alignment==='center'?(usable-length)/2:0);
  sheet.drawText(line,{x,y:baseline,font,size});
 }
 function block(value,{alignment='left',gap=spacing.paragraph}={}){
  if(!text(value))return;
  for(const line of wrap(value,layout.fontSize)){ensure(lineHeight);draw(line,layout.fontSize,alignment);y-=lineHeight;}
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
  block(value.date,{alignment:layout.headerAlignment});
 }
 for(const key of ['sender','recipient','title','subject'])block(value[key],{alignment:layout.headerAlignment});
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
 });
 return pdf.save();
}
