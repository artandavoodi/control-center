import noto from './shared/NotoSans-Regular.ttf';
import liberation from 'pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf';
import serif from './shared/NotoSerif-Regular.ttf';
import bold from 'pdfjs-dist/standard_fonts/LiberationSans-Bold.ttf';
import italic from 'pdfjs-dist/standard_fonts/LiberationSans-Italic.ttf';
export const cvFonts={noto:{family:'CvNotoSans',bytes:noto},liberation:{family:'CvLiberationSans',bytes:liberation},'noto-serif':{family:'CvNotoSerif',bytes:serif},'liberation-bold':{family:'CvLiberationSansBold',bytes:bold},'liberation-italic':{family:'CvLiberationSansItalic',bytes:italic}};
const ready=new Map();
export function loadCvFonts(ids=Object.keys(cvFonts)){return Promise.all([...new Set(ids)].map(id=>{if(!ready.has(id))ready.set(id,new FontFace(cvFonts[id].family,cvFonts[id].bytes).load().then(font=>document.fonts.add(font)));return ready.get(id);}));}
