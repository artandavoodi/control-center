import {PDFDocument,rgb} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import fontBytes from './shared/NotoSans-Regular.ttf';
import {cvBlocks} from './cv-model.js';
export async function cvPdf(cv,sections){
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);const font=await pdf.embedFont(fontBytes,{subset:true});pdf.setTitle(cv.display_name+' · CV');pdf.setAuthor(cv.display_name);
 let page,y;
 const next=()=>{page=pdf.addPage([595.28,841.89]);y=793.89;};next();
 const line=(value,size)=>{
  if(y<48)next();page.drawText(value,{x:48,y,size,font,color:rgb(0,0,0)});y-=size*1.6;
 };
 for(const block of cvBlocks(cv,sections)){
  if(block.title){if(y<100)next();line(block.title,block.title===cv.display_name?20:12);}
  for(const paragraph of block.text.split('\n')){
   let current='';
   for(const word of paragraph.split(/\s+/)){
    // Break long URLs too, so no text is clipped outside the PDF page.
    for(const chunk of word.match(/.{1,55}/gu)||['']){
     const candidate=current?current+' '+chunk:chunk;
     if(font.widthOfTextAtSize(candidate,10)>499&&current){line(current,10);current=chunk;}else current=candidate;
    }
   }
   if(current)line(current,10);
  }
  y-=14;
 }
 return pdf.save();
}
