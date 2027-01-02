import noto from './shared/NotoSans-Regular.ttf';
import liberation from 'pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf';
import serif from './shared/NotoSerif-Regular.ttf';
import bold from 'pdfjs-dist/standard_fonts/LiberationSans-Bold.ttf';
import italic from 'pdfjs-dist/standard_fonts/LiberationSans-Italic.ttf';
import mono from './shared/NotoSansMono-Regular.ttf';
import display from './shared/NotoSansDisplay-Regular.ttf';
import serifDisplay from './shared/NotoSerifDisplay-Regular.ttf';
import arabic from './shared/Vazirmatn-Regular.ttf';
export const cvArabicFont={family:'CvVazirmatn',bytes:arabic};
export const cvFonts={noto:{family:'CvNotoSans',bytes:noto},liberation:{family:'CvLiberationSans',bytes:liberation},'noto-serif':{family:'CvNotoSerif',bytes:serif},'liberation-bold':{family:'CvLiberationSansBold',bytes:bold},'liberation-italic':{family:'CvLiberationSansItalic',bytes:italic},'noto-mono':{family:'CvNotoMono',bytes:mono},'noto-display':{family:'CvNotoDisplay',bytes:display},'noto-serif-display':{family:'CvNotoSerifDisplay',bytes:serifDisplay}};
const ready=new Map();
export function loadCvFonts(ids=Object.keys(cvFonts),doc=document){return Promise.all([...new Set(ids)].map(id=>{if(!ready.has(id))ready.set(id,new FontFace(cvFonts[id].family,cvFonts[id].bytes).load());return ready.get(id).then(font=>doc.fonts.add(font));}));}
