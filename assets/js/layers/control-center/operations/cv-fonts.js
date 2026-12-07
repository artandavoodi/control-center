import noto from './shared/NotoSans-Regular.ttf';
import liberation from 'pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf';
export const cvFonts={noto:{family:'CvNotoSans',bytes:noto},liberation:{family:'CvLiberationSans',bytes:liberation}};
let ready;
export function loadCvFonts(){return ready||=(Promise.all(Object.values(cvFonts).map(async item=>{const font=await new FontFace(item.family,item.bytes).load();document.fonts.add(font);})));}
