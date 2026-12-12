import {PDFDocument,PDFString,rgb,LineCapStyle,pushGraphicsState,popGraphicsState,drawEllipsePath,clip,endPath} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {'state-opacity-muted' as mutedOpacity} from '../../../../../registry/tokens/manifests/core-tokens.generated.json';
import {cvFonts} from './cv-fonts.js';
import {normalizeCvPresentation} from './cv-presentation.js';
import {cvBlocks} from './cv-model.js';
import {cvLinks} from './cv-links.js';
import {normalizeProfileUrl} from './shared/url-field.js';
import {percentageRingPath} from './shared/percentage-ring.js';

export async function cvPdf(cv,sections,output={}){
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 const p=normalizeCvPresentation({...cv.presentation,...output}),layout=config.pdfLayout,fonts=new Map();
 for(const id of new Set([p.nameFont,p.bodyFont]))fonts.set(id,await pdf.embedFont(cvFonts[id].bytes,{subset:true}));
 const font=fonts.get(p.bodyFont),nameFont=fonts.get(p.nameFont),bodySize=10*p.bodyScale/100,captionSize=bodySize*layout.captionScale;
 const color=value=>rgb(...value.slice(1).match(/../g).map(part=>parseInt(part,16)/255)),textColor=p.textColor?color(p.textColor):rgb(0,0,0),accent=(p.headingsColor||p.accentColor)&&((p.headingsColor||p.accentColor)!==p.backgroundColor)?color(p.headingsColor||p.accentColor):textColor;
 const left=layout.margin,right=layout.width-layout.margin,width=right-left,gap=layout.gap,small=layout.smallGap,quiet=Number(mutedOpacity);
 pdf.setTitle(cv.display_name+' · Profile');pdf.setAuthor(cv.display_name);output={...p,...output};let page,y;
 const next=()=>{page=pdf.addPage([layout.width,layout.height]);if(p.backgroundColor)page.drawRectangle({x:0,y:0,width:layout.width,height:layout.height,color:color(p.backgroundColor)});y=layout.height-layout.margin;};
 const ensure=height=>{if(y-height<layout.margin)next();};
 next();
 const embedded=new Map(),image=async data=>{if(!data)return null;if(!embedded.has(data))embedded.set(data,await pdf.embedPng(data));return embedded.get(data);};
 const annotate=(href,x,baseline,w,size)=>{if(!href)return;const annotation=pdf.context.obj({Type:'Annot',Subtype:'Link',Rect:[x,baseline-size/4,x+w,baseline+size],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of(href)}});page.node.addAnnot(pdf.context.register(annotation));};
 const draw=(value,x,baseline,{size=bodySize,opacity=1,paint=textColor,type=font,href}={})=>{page.drawText(value,{x,y:baseline,size,font:type,color:paint,opacity});annotate(href,x,baseline,type.widthOfTextAtSize(value,size),size);};
 function wrap(value,maximum,size=bodySize,type=font){
  const lines=[];let current='';
  for(const word of String(value||'').split(/\s+/)){
   const pieces=[];let piece='';for(const character of word){if(piece&&type.widthOfTextAtSize(piece+character,size)>maximum){pieces.push(piece);piece='';}piece+=character;}pieces.push(piece);
   for(const chunk of pieces){const candidate=current?current+' '+chunk:chunk;if(current&&type.widthOfTextAtSize(candidate,size)>maximum){lines.push(current);current=chunk;}else current=candidate;}
  }
  if(current)lines.push(current);return lines;
 }
 function paragraph(value,{x=left,maximum=width,size=bodySize,opacity=1,paint=textColor,type=font,align='left',href}={}){
  for(const segment of String(value||'').split('\n'))for(const line of wrap(segment,maximum,size,type)){ensure(size*layout.lineHeight);const measured=type.widthOfTextAtSize(line,size),start=align==='center'?(layout.width-measured)/2:align==='right'?right-measured:x;draw(line,start,y,{size,opacity,paint,type,href});y-=size*layout.lineHeight;}
 }
 const icon=path=>image(output.iconImages?.[path]);
 const safeUrl=value=>{try{return normalizeProfileUrl(value);}catch{return '';}};
 const websiteLabel=href=>{try{return new URL(href).hostname.replace(/^www\./,'');}catch{return '';}};
 const date=value=>{if(!value)return '';if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return value;const instant=new Date(value+'T00:00:00Z');return Number.isNaN(instant.valueOf())?value:new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(instant);};
 async function inline(items){
  let row=[],used=0;
  const flush=()=>{if(!row.length)return;ensure(captionSize*layout.lineHeight+small);let x=p.namePosition==='right'?right-used:p.namePosition==='center'?(layout.width-used)/2:left;for(const item of row){if(item.image)page.drawImage(item.image,{x,y:y-captionSize/4,width:layout.iconSize,height:layout.iconSize});draw(item.label,x+(item.image?layout.iconSize+small:0),y,{size:captionSize,opacity:quiet,href:item.href});x+=item.width+gap;}y-=captionSize*layout.lineHeight+small;row=[];used=0;};
  for(const item of items){const asset=item.logo?await image(item.logo):await icon(item.icon),label=String(item.label||''),reserved=asset?layout.iconSize+small:0;
   for(const line of wrap(label,width-reserved,captionSize)){const measured=font.widthOfTextAtSize(line,captionSize)+reserved;if(row.length&&used+gap+measured>width)flush();row.push({...item,label:line,image:asset,width:measured});used+=(row.length>1?gap:0)+measured;}
  }flush();
 }
 const media=[];
 if(output.photoData)media.push({image:await pdf.embedJpg(output.photoData),position:p.photoPosition,size:layout.mediaSize*p.photoScale/100,portrait:true});
 if(output.logoData)media.push({image:await image(output.logoData),position:'center'});
 if(output.qrData)media.push({image:await image(output.qrData),position:p.qrPosition});
 for(const [index,item]of media.entries()){const size=item.size||layout.mediaSize,x=item.position==='right'?right-size:item.position==='center'?(layout.width-size)/2:left;if(index&&item.position===media[0].position)y-=Math.max(...media.map(item=>item.size||layout.mediaSize))+gap;const scale=Math.min(size/item.image.width,size/item.image.height);if(item.portrait&&p.photoShape==='circle')page.pushOperators(pushGraphicsState(),...drawEllipsePath({x:x+size/2,y:y-size/2,xScale:size/2,yScale:size/2}).slice(1,-1),clip(),endPath());page.drawImage(item.image,{x,y:y-size,width:item.image.width*scale,height:item.image.height*scale});if(item.portrait&&p.photoShape==='circle')page.pushOperators(popGraphicsState());if(item.portrait&&p.photoBorderWidth){const border={borderColor:p.separatorsColor?color(p.separatorsColor):textColor,borderWidth:p.photoBorderWidth*0.75};if(p.photoShape==='circle')page.drawCircle({x:x+size/2,y:y-size/2,size:size/2,...border});else page.drawRectangle({x,y:y-size,width:size,height:size,...border});}}
 if(media.length)y-=Math.max(...media.map(item=>item.size||layout.mediaSize))+gap*2;
 paragraph(cv.display_name,{size:20*p.nameScale/100,type:nameFont,paint:p.nameColor?color(p.nameColor):textColor,align:p.namePosition});
 if(cv.headline)paragraph(cv.headline,{size:bodySize*p.headlineScale/100,align:p.namePosition});
 y-=small;
 await inline(Object.keys(config.contactIcons).filter(field=>cv[field]).map(field=>({label:cv[field],icon:config.contactIcons[field],href:field==='email'?'mailto:'+encodeURIComponent(cv[field]):field==='phone'?'tel:'+cv[field].replace(/[\s()-]/g,''):''})));
 const links=cvLinks(cv).map(link=>{const definition=config.socialLinks.find(field=>field.id===link.platform)||config.socialLinks[0],url=new URL(link.url);let label=url.hostname.replace(/^www\./,'');if(definition.base){const prefix=definition.handlePrefix||'';label=decodeURIComponent(url.pathname.replace(/^\//,'').replace(new RegExp('^'+prefix),'').replace(/\/$/,''))||label;}return {label,href:link.url,icon:definition.icon,logo:link.logo};});
 await inline(links);
 if(cv.summary){y-=small;paragraph(cv.summary);y-=gap;}
 for(const section of sections){
  const rows=(cv[section.id]||[]).filter(row=>row.title||row.organization);if(!rows.length)continue;
  ensure(bodySize*6);y-=gap;
  if(p.separator&&output.separatorStyle&&section.id==='experience'){page.drawLine({start:{x:left,y},end:{x:right,y},thickness:output.separatorStyle.width,color:p.separatorsColor?color(p.separatorsColor):accent,opacity:output.separatorStyle.opacity});y-=gap;}
  paragraph(section.label,{size:bodySize*layout.sectionScale,paint:accent});y-=small;
  const hasLogos=rows.some(row=>row.logo);
  if(['skills','languages'].includes(section.id)){
   const blocks=cvBlocks(cv,[section]).slice(1+(cv.summary?1:0));
   for(const block of blocks){const label=block.label||rows[blocks.indexOf(block)]?.title||'',lines=wrap(label,width-layout.iconSize*2-(hasLogos?layout.iconSize*2+gap:0)-gap),height=Math.max(layout.iconSize*2,lines.length*bodySize*layout.lineHeight);ensure(height+small);if(block.logo)page.drawImage(await image(block.logo),{x:left,y:y-layout.iconSize*2,width:layout.iconSize*2,height:layout.iconSize*2});const x=left+(hasLogos?layout.iconSize*2+gap:0);lines.forEach((line,index)=>draw(line,x,y-bodySize-index*bodySize*layout.lineHeight));
    if(block.proficiency!==undefined){const ring=output.ring;if(!ring)throw Error('Progress indicator tokens are unavailable.');const options={x:right-24,y,borderColor:accent,borderWidth:ring.width,borderLineCap:LineCapStyle.Round};page.drawSvgPath(percentageRingPath(100),{...options,borderOpacity:ring.opacity});if(block.proficiency)page.drawSvgPath(percentageRingPath(block.proficiency),{...options,borderOpacity:1});}
    else if(rows[blocks.indexOf(block)]?.organization)draw(rows[blocks.indexOf(block)].organization,right-font.widthOfTextAtSize(rows[blocks.indexOf(block)].organization,captionSize),y-bodySize,{size:captionSize,opacity:quiet});
    y-=height+gap;
   }continue;
  }
  for(const row of rows){
   const x=left+(hasLogos?layout.iconSize*2+gap:0),dates=[row.start,row.end].filter(Boolean).map(date).join(' · '),dateWidth=dates?Math.min(width*0.4,font.widthOfTextAtSize(dates,captionSize)):0,titleLines=wrap(row.title||row.organization,right-x-(dates?dateWidth+gap:0)),dateLines=wrap(dates,dateWidth||width,captionSize),headingHeight=Math.max(titleLines.length*bodySize*layout.lineHeight,dateLines.length*captionSize*layout.lineHeight,hasLogos?layout.iconSize*2:0);
   ensure(headingHeight+bodySize*3);if(row.logo)page.drawImage(await image(row.logo),{x:left,y:y-layout.iconSize*2,width:layout.iconSize*2,height:layout.iconSize*2});titleLines.forEach((line,index)=>draw(line,x,y-index*bodySize*layout.lineHeight));dateLines.forEach((line,index)=>draw(line,right-font.widthOfTextAtSize(line,captionSize),y-index*captionSize*layout.lineHeight,{size:captionSize,opacity:quiet}));y-=headingHeight;
   const location=String(row.location||''),locationWidth=location?Math.min((right-x)*0.4,font.widthOfTextAtSize(location,captionSize)):0,organization=row.title?row.organization:'',orgLines=wrap(organization,right-x-(location?locationWidth+gap:0),captionSize),locationLines=wrap(location,locationWidth||width,captionSize);
   const metaHeight=Math.max(orgLines.length,locationLines.length)*captionSize*layout.lineHeight;ensure(metaHeight+small);orgLines.forEach((line,index)=>draw(line,x,y-index*captionSize*layout.lineHeight,{size:captionSize,opacity:quiet}));locationLines.forEach((line,index)=>draw(line,right-font.widthOfTextAtSize(line,captionSize),y-index*captionSize*layout.lineHeight,{size:captionSize,opacity:quiet}));y-=metaHeight;
   if(row.description){y-=small;paragraph(row.description,{x,maximum:right-x});}
   const href=safeUrl(row.url);if(href){y-=small;ensure(captionSize*layout.lineHeight);const asset=await icon(config.socialLinks[0].icon),label=websiteLabel(href),size=Math.min(captionSize,(width-layout.iconSize-small)/font.widthOfTextAtSize(label,1)),measured=font.widthOfTextAtSize(label,size),start=right-measured-layout.iconSize-small;if(asset)page.drawImage(asset,{x:start,y:y-size/4,width:layout.iconSize,height:layout.iconSize});draw(label,start+layout.iconSize+small,y,{size,opacity:quiet,href});y-=captionSize*layout.lineHeight;}
   y-=layout.rowGap;
  }
 }
 return pdf.save();
}
