import {PDFDocument,rgb,LineCapStyle} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import fontBytes from './shared/NotoSans-Regular.ttf';
import {cvBlocks} from './cv-model.js';
import {percentageRingPath} from './shared/percentage-ring.js';
export async function cvPdf(cv,sections,output={}){
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);const font=await pdf.embedFont(fontBytes,{subset:true});pdf.setTitle(cv.display_name+' · CV');pdf.setAuthor(cv.display_name);
 let page,y;
 const next=()=>{page=pdf.addPage([595.28,841.89]);y=793.89;};next();
 const media=[];
 if(output.photoData)media.push({image:await pdf.embedJpg(output.photoData),position:output.photoPosition});
 if(output.qrData)media.push({image:await pdf.embedPng(output.qrData),position:output.qrPosition});
 for(const [index,item] of media.entries()){
  const size=72,x=item.position==='right'?475.28:item.position==='center'?261.64:48;
  if(index&&item.position===media[0].position)y-=88;
  page.drawImage(item.image,{x,y:y-size,width:size,height:size});
 }
 if(media.length)y-=96;
 const line=(value,size,position='left')=>{
  if(y<48)next();const width=font.widthOfTextAtSize(value,size),x=position==='center'?(595.28-width)/2:position==='right'?547.28-width:48;page.drawText(value,{x,y,size,font,color:rgb(0,0,0)});y-=size*1.6;
 };
 const wrap=(value,width)=>{
  const lines=[];let current='';
  for(const word of value.split(/\s+/)){
   const pieces=[];let piece='';for(const character of word){if(piece&&font.widthOfTextAtSize(piece+character,10)>width){pieces.push(piece);piece='';}piece+=character;}pieces.push(piece);
   for(const chunk of pieces){const candidate=current?current+' '+chunk:chunk;if(current&&font.widthOfTextAtSize(candidate,10)>width){lines.push(current);current=chunk;}else current=candidate;}
  }
  if(current)lines.push(current);return lines;
 };
 for(const block of cvBlocks(cv,sections)){
  if(output.separator&&output.separatorStyle&&block.title===sections.find(section=>section.id==='experience')?.label){if(y<100)next();page.drawLine({start:{x:48,y},end:{x:547.28,y},thickness:output.separatorStyle.width,color:rgb(0,0,0),opacity:output.separatorStyle.opacity});y-=24;}
  const skillLines=block.proficiency!==undefined?wrap(block.label,355):null,rowHeight=skillLines?Math.max(38,skillLines.length*16+12):0;
  if(block.title){if(y<(skillLines?rowHeight+70:100))next();const name=block.title===cv.display_name,size=name?Math.min(30,Math.max(15,20*(output.nameScale||100)/100)):12;line(block.title,Math.min(size,499/font.widthOfTextAtSize(block.title,1)),name?output.namePosition:'left');}
  if(block.logo){if(y<86)next();const logo=await pdf.embedPng(block.logo);page.drawImage(logo,{x:48,y:y-24,width:24,height:24});if(block.proficiency===undefined)y-=32;}
  if(block.proficiency!==undefined){
   if(y<rowHeight+48)next();const ring=output.ring;if(!ring)throw Error('Progress indicator tokens are unavailable.');
   const options={x:523.28,y,borderColor:rgb(0,0,0),borderWidth:ring.width,borderLineCap:LineCapStyle.Round};
   page.drawSvgPath(percentageRingPath(100),{...options,borderOpacity:ring.opacity});
   if(block.proficiency)page.drawSvgPath(percentageRingPath(block.proficiency),{...options,borderOpacity:1});
   skillLines.forEach((text,index)=>page.drawText(text,{x:block.logo?82:48,y:y-15-index*16,size:10,font,color:rgb(0,0,0)}));y-=rowHeight;continue;
  }
  for(const paragraph of block.text.split('\n')){
   for(const text of wrap(paragraph,499))line(text,10);
  }
  y-=14;
 }
 return pdf.save();
}
