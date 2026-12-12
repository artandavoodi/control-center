import {PDFDocument,rgb,LineCapStyle} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {cvFonts} from './cv-fonts.js';
import {normalizeCvPresentation} from './cv-presentation.js';
import {cvBlocks} from './cv-model.js';
import {percentageRingPath} from './shared/percentage-ring.js';
export async function cvPdf(cv,sections,output={}){
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);const p=normalizeCvPresentation({...cv.presentation,...output}),fonts=new Map();for(const id of new Set([p.nameFont,p.bodyFont]))fonts.set(id,await pdf.embedFont(cvFonts[id].bytes,{subset:true}));let font=fonts.get(p.bodyFont);const bodySize=10*p.bodyScale/100;
 const color=value=>rgb(...value.slice(1).match(/../g).map(part=>parseInt(part,16)/255)),textColor=p.textColor?color(p.textColor):rgb(0,0,0),accent=(p.headingsColor||p.accentColor)&&((p.headingsColor||p.accentColor)!==p.backgroundColor)?color(p.headingsColor||p.accentColor):textColor;pdf.setTitle(cv.display_name+' · Profile');pdf.setAuthor(cv.display_name);
 let page,y;
 output={...p,...output};
 const next=()=>{page=pdf.addPage([595.28,841.89]);if(p.backgroundColor)page.drawRectangle({x:0,y:0,width:595.28,height:841.89,color:color(p.backgroundColor)});y=793.89;};next();
 const media=[];
 if(output.photoData)media.push({image:await pdf.embedJpg(output.photoData),position:output.photoPosition,size:72*p.photoScale/100});
 if(output.logoData)media.push({image:await pdf.embedPng(output.logoData),position:'center'});
 if(output.qrData)media.push({image:await pdf.embedPng(output.qrData),position:output.qrPosition});
 for(const [index,item] of media.entries()){
  const size=item.size||72,x=item.position==='right'?547.28-size:item.position==='center'?(595.28-size)/2:48;
  if(index&&item.position===media[0].position)y-=Math.max(72,...media.map(item=>item.size||72))+16;
  const factor=Math.min(size/item.image.width,size/item.image.height);page.drawImage(item.image,{x,y:y-size,width:item.image.width*factor,height:item.image.height*factor});
 }
 if(media.length)y-=Math.max(...media.map(item=>item.size||72))+24;
 const line=(value,size,position='left',paint=textColor)=>{
  if(y<48)next();const width=font.widthOfTextAtSize(value,size),x=position==='center'?(595.28-width)/2:position==='right'?547.28-width:48;page.drawText(value,{x,y,size,font,color:paint});y-=size*1.6;
 };
 const wrap=(value,width)=>{
  const lines=[];let current='';
  for(const word of value.split(/\s+/)){
   const pieces=[];let piece='';for(const character of word){if(piece&&font.widthOfTextAtSize(piece+character,bodySize)>width){pieces.push(piece);piece='';}piece+=character;}pieces.push(piece);
   for(const chunk of pieces){const candidate=current?current+' '+chunk:chunk;if(current&&font.widthOfTextAtSize(candidate,bodySize)>width){lines.push(current);current=chunk;}else current=candidate;}
  }
  if(current)lines.push(current);return lines;
 };
 for(const block of cvBlocks(cv,sections)){
  if(output.separator&&output.separatorStyle&&block.title===sections.find(section=>section.id==='experience')?.label){if(y<100)next();page.drawLine({start:{x:48,y},end:{x:547.28,y},thickness:output.separatorStyle.width,color:p.separatorsColor?color(p.separatorsColor):accent,opacity:output.separatorStyle.opacity});y-=24;}
  const skillLines=block.proficiency!==undefined?wrap(block.label,355):null,rowHeight=skillLines?Math.max(38,skillLines.length*bodySize*1.6+12):0;
  if(block.title){if(y<(skillLines?rowHeight+70:100))next();const name=block.title===cv.display_name;font=fonts.get(name?p.nameFont:p.bodyFont);const size=name?Math.min(30,Math.max(15,20*(output.nameScale||100)/100)):12*p.bodyScale/100;line(block.title,Math.min(size,499/font.widthOfTextAtSize(block.title,1)),name?p.namePosition:'left',name?(p.nameColor?color(p.nameColor):textColor):accent);font=fonts.get(p.bodyFont);}
  if(block.logo){if(y<86)next();const logo=await pdf.embedPng(block.logo);page.drawImage(logo,{x:48,y:y-24,width:24,height:24});if(block.proficiency===undefined)y-=32;}
  if(block.proficiency!==undefined){
   if(y<rowHeight+48)next();const ring=output.ring;if(!ring)throw Error('Progress indicator tokens are unavailable.');
   const options={x:523.28,y,borderColor:accent,borderWidth:ring.width,borderLineCap:LineCapStyle.Round};
   page.drawSvgPath(percentageRingPath(100),{...options,borderOpacity:ring.opacity});
   if(block.proficiency)page.drawSvgPath(percentageRingPath(block.proficiency),{...options,borderOpacity:1});
   skillLines.forEach((text,index)=>page.drawText(text,{x:block.logo?82:48,y:y-15-index*bodySize*1.6,size:bodySize,font,color:textColor}));y-=rowHeight;continue;
  }
  for(const paragraph of block.text.split('\n')){
   for(const text of wrap(paragraph,499))line(text,bodySize);
  }
  y-=14;
 }
 return pdf.save();
}
