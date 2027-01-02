import {PDFHexString,PDFName,PDFOperator,beginText,endText,pushGraphicsState,popGraphicsState,setFontAndSize,setTextMatrix,showText,setFillingRgbColor,setGraphicsState} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import bidiFactory from 'bidi-js';
import {cvArabicFont} from '../cv-fonts.js';

const bidi=bidiFactory();
const format=/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/u;
const hiddenControls=/[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu;
const arabic=/[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/u;
export const needsBidiText=value=>arabic.test(value);

// Resolve visual runs before shaping. The original logical line remains ActualText.
export function createBidiTextLayout(sources){
 const records=new Map(),fallback={id:'fallback-arabic',bytes:cvArabicFont.bytes,raw:fontkit.create(cvArabicFont.bytes)};
 let index=0;
 for(const [font,bytes] of sources)records.set(font,{id:'document-font-'+index++,font,bytes,raw:fontkit.create(bytes)});
 const direction=value=>(bidi.getEmbeddingLevels(value).paragraphs[0]?.level||0)&1?'rtl':'ltr';
 function shape(value,font,size,baseDirection){
  const primary=records.get(font);if(!primary)throw Error('The document font is unavailable.');
  const embedding=bidi.getEmbeddingLevels(value,baseDirection),mirrors=bidi.getMirroredCharactersMap(value,embedding),runs=[],owners=[],indices=Array.from({length:value.length},(_,i)=>i);
  let offset=0,previous=primary;
  for(const char of value){
   const point=char.codePointAt(0),level=embedding.levels[offset],kind=bidi.getBidiCharTypeName(char);
   let record=['WS','ON','BN','NSM'].includes(kind)&&previous.raw.hasGlyphForCodePoint(point)?previous:primary.raw.hasGlyphForCodePoint(point)?primary:fallback.raw.hasGlyphForCodePoint(point)?fallback:null;
   if(format.test(char))record=previous;
   if(!record)throw Error('The document fonts cannot display a supplied character.');
   let run=runs.at(-1);
   if(!run||run.record!==record||run.level!==level){run={record,level,text:''};runs.push(run);}
   run.text+=mirrors.get(offset)||char;
   for(let i=0;i<char.length;i++)owners[offset+i]=runs.length-1;
   previous=record;offset+=char.length;
  }
  for(const [start,end] of bidi.getReorderSegments(value,embedding))for(let left=start,right=end;left<right;left++,right--)[indices[left],indices[right]]=[indices[right],indices[left]];
  const ordered=[],seen=new Set();
  for(const position of indices){const id=owners[position];if(!seen.has(id)){seen.add(id);ordered.push(runs[id]);}}
  let width=0;
  const result=ordered.map(run=>{
   let paint=run.text.replace(hiddenControls,'');
   const expected=run.level&1?'rtl':'ltr',natural=run.record.raw.layout(paint).direction;
   // Numeric Arabic-script runs are LTR under UBA, although the font defaults RTL.
   if(paint&&natural!==expected)paint=[...paint].reverse().join('');
   const layout=run.record.raw.layout(paint),advance=layout.positions.reduce((sum,position)=>sum+position.xAdvance,0)*size/run.record.raw.unitsPerEm;
   width+=advance;return {...run,paint,layout,width:advance};
  });
  return {runs:result,width,direction:baseDirection||direction(value)};
 }
 async function paint(pdf,operations){
  fallback.font=await pdf.embedFont(fallback.bytes,{subset:true});
  for(const operation of operations){
   const page=pdf.getPage(operation.page),line=shape(operation.text,operation.font,operation.size,operation.direction);
   const state=page.node.newExtGState('TextOpacity',pdf.context.obj({Type:'ExtGState',ca:operation.opacity}));
   page.pushOperators(pushGraphicsState(),setGraphicsState(state),setFillingRgbColor(0,0,0),PDFOperator.of('BDC',[PDFName.of('Span'),pdf.context.obj({ActualText:PDFHexString.fromText(operation.text)})]));
   let x=operation.x;
   for(const run of line.runs){
    if(!run.paint)continue;
    const font=run.record.font,key=page.node.newFontDictionary(font.name,font.ref),encoded=font.encodeText(run.paint).asString(),scale=operation.size/run.record.raw.unitsPerEm;
    page.pushOperators(beginText(),setFontAndSize(key,operation.size));
    for(let i=0;i<run.layout.positions.length;i++){
     const position=run.layout.positions[i];
     page.pushOperators(setTextMatrix(1,0,0,1,x+position.xOffset*scale,operation.baseline+position.yOffset*scale),showText(PDFHexString.of(encoded.slice(i*4,i*4+4))));
     x+=position.xAdvance*scale;
    }
    page.pushOperators(endText());
   }
   page.pushOperators(PDFOperator.of('EMC'),popGraphicsState());
  }
 }
 return {direction,shape,paint};
}
