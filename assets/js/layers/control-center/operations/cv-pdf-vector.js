import PDFKit from 'pdfkit/js/pdfkit.standalone.js';
import SVGtoPDF from 'svg-to-pdfkit';
import {logoSvg} from './shared/logo-asset.js';
import {svgText} from './cv-asset-codec.js';

export async function embedVectorLogo(pdf,data){
 const source=await logoSvg(svgText(data)).text();
 const svg=new DOMParser().parseFromString(source,'image/svg+xml').documentElement;
 const viewBox=svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
 const width=viewBox?.[2]||parseFloat(svg.getAttribute('width')),height=viewBox?.[3]||parseFloat(svg.getAttribute('height'));
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||Math.max(width,height)>100000)throw Error('The SVG needs valid dimensions or a viewBox.');
 const document=new PDFKit({size:[width,height],margin:0,compress:true,font:null});
 const bytes=await new Promise((resolve,reject)=>{
  const chunks=[];document.on('data',chunk=>chunks.push(new Uint8Array(chunk)));document.on('error',reject);document.on('end',()=>{const result=new Uint8Array(chunks.reduce((n,chunk)=>n+chunk.length,0));let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length;}resolve(result);});
  try{SVGtoPDF(document,source,0,0,{width,height,assumePt:true,warningCallback:warning=>{throw Error('SVG export: '+warning);},imageCallback:()=>{throw Error('Raster images are not permitted in vector logos.');},documentCallback:()=>{throw Error('External SVG documents are not permitted.');}});document.end();}catch(error){reject(error);}
 });
 const [page]=await pdf.embedPdf(bytes,[0]);return page;
}
