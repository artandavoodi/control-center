import PDFKit from 'pdfkit/js/pdfkit.standalone.js';
import SVGtoPDF from 'svg-to-pdfkit';
import {svgText,paintedLogoSvg} from './cv-asset-codec.js';

export async function embedVectorLogo(pdf,data,color){
 const artwork=await paintedLogoSvg(svgText(data),color),svg=new DOMParser().parseFromString(artwork,'image/svg+xml').documentElement;
 const viewBox=svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
 const width=viewBox?.[2]||svg.width?.baseVal?.value,height=viewBox?.[3]||svg.height?.baseVal?.value;
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||Math.max(width,height)>100000)throw Error('The SVG needs valid dimensions or a viewBox.');
 // PDF form dimensions and SVG viewport must share units; physical mm/pt attributes
 // otherwise scale the paths again inside the already-sized vector form.
 svg.setAttribute('width',String(width));svg.setAttribute('height',String(height));
 if(!viewBox)svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
 const normalized=new XMLSerializer().serializeToString(svg);
 const document=new PDFKit({size:[width,height],margin:0,compress:true,font:null});
 const bytes=await new Promise((resolve,reject)=>{
  const chunks=[];document.on('data',chunk=>chunks.push(new Uint8Array(chunk)));document.on('error',reject);document.on('end',()=>{const result=new Uint8Array(chunks.reduce((n,chunk)=>n+chunk.length,0));let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length;}resolve(result);});
  try{SVGtoPDF(document,normalized,0,0,{width,height,assumePt:true,warningCallback:warning=>{throw Error('SVG export: '+warning);},imageCallback:()=>{throw Error('Raster images are not permitted in vector logos.');},documentCallback:()=>{throw Error('External SVG documents are not permitted.');}});document.end();}catch(error){reject(error);}
 });
 const [page]=await pdf.embedPdf(bytes,[0]);return page;
}
