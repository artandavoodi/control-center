import {PDFDocument,PDFString,rgb,LineCapStyle,pushGraphicsState,popGraphicsState,drawEllipsePath,clip,endPath} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {cvFonts} from './cv-fonts.js';
import {normalizeCvPresentation} from './cv-presentation.js';
import {cvBlocks,visibleCv} from './cv-model.js';
import {cvLinks} from './cv-links.js';
import {normalizeProfileUrl} from './shared/url-field.js';
import {percentageRingPath} from './shared/percentage-ring.js';
import {selectedLogo,profileNameLogo,entryNameLogo} from './cv-logo.js';
import {recognizeLanguage} from './profile-languages.js';
import {personalDetailItems} from './profile-personal.js';
import {orderedProfileSections} from './cv-section-order.js';

export async function cvPdf(cv,sections,output={}){
 cv=visibleCv(cv);
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 const p=normalizeCvPresentation({...cv.presentation,...output}),layout=config.pdfLayout,fonts=new Map();
 for(const id of new Set([p.nameFont,p.bodyFont,p.biographyFont]))fonts.set(id,await pdf.embedFont(cvFonts[id].bytes,{subset:true}));
 const font=fonts.get(p.bodyFont),nameFont=fonts.get(p.nameFont),biographyFont=fonts.get(p.biographyFont),bodySize=config.presentation.scales.find(field=>field.id==='bodyScale').base*p.bodyScale/100,biographySize=config.presentation.scales.find(field=>field.id==='biographyScale').base*p.biographyScale/100,captionSize=bodySize*layout.captionScale;
 const color=value=>rgb(...value.slice(1).match(/../g).map(part=>parseInt(part,16)/255)),textColor=p.textColor?color(p.textColor):rgb(0,0,0),accent=(p.headingsColor||p.accentColor)&&((p.headingsColor||p.accentColor)!==p.backgroundColor)?color(p.headingsColor||p.accentColor):textColor;
 const left=layout.margin,right=layout.width-layout.margin,width=right-left,gap=layout.gap,small=layout.smallGap,quiet=p.metadataOpacity/100;
 pdf.setTitle(cv.display_name+' · Profile');pdf.setAuthor(cv.display_name);output={...p,...output};let page,y;
 const next=()=>{page=pdf.addPage([layout.width,layout.height]);if(p.backgroundColor)page.drawRectangle({x:0,y:0,width:layout.width,height:layout.height,color:color(p.backgroundColor)});y=layout.height-layout.margin;};
 const ensure=height=>{if(y-height<layout.margin)next();};
 next();
 const embedded=new Map(),image=async data=>{if(!data)return null;if(!embedded.has(data))embedded.set(data,await pdf.embedPng(data));return embedded.get(data);};
 const annotate=(href,x,baseline,w,size)=>{if(!href)return;const annotation=pdf.context.obj({Type:'Annot',Subtype:'Link',Contents:PDFString.of(href),Rect:[x,baseline-size/4,x+w,baseline+size],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of(href)}});page.node.addAnnot(pdf.context.register(annotation));};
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
 async function inline(items,{align=p.namePosition,bottom=false,below=0,direction='horizontal'}={}){
  let row=[],used=0;const rows=[],lineHeight=captionSize*layout.lineHeight+small;
  const flush=()=>{if(row.length)rows.push({items:row,width:used});row=[];used=0;};
  for(const item of items){const asset=item.logo?await image(item.logo):item.icon?await icon(item.icon):null,label=String(item.label||''),reserved=asset?layout.iconSize+(label?small:0):0;
   for(const line of label?wrap(label,width-reserved,captionSize):['']){const measured=font.widthOfTextAtSize(line,captionSize)+reserved;if(row.length&&used+gap+measured>width)flush();row.push({...item,label:line,image:asset,width:measured});used+=(row.length>1?gap:0)+measured;}if(direction==='vertical')flush();
  }flush();
  const height=rows.length*lineHeight;
  if(bottom&&height+below<=layout.height-layout.margin*2){ensure(height+below);y=layout.margin+below+height;}
  for(const row of rows){ensure(lineHeight);let x=align==='right'?right-row.width:align==='center'?(layout.width-row.width)/2:left;for(const item of row.items){if(item.image){page.drawImage(item.image,{x,y:y-captionSize/4,width:layout.iconSize,height:layout.iconSize});annotate(item.href,x,y,layout.iconSize,layout.iconSize);}if(item.label)draw(item.label,x+(item.image?layout.iconSize+small:0),y,{size:captionSize,opacity:quiet,href:item.href});x+=item.width+gap;}y-=lineHeight;}
 }
 const media=[],nameLogo=profileNameLogo(p);
 const drawQr=(x,top,size)=>{const matrix=output.qrModules;if(!matrix)return;const unit=size/(matrix.size+8),paint=color(p.qrColor||'#000000');page.drawRectangle({x,y:top-size,width:size,height:size,color:rgb(1,1,1)});for(let row=0;row<matrix.size;row++)for(let column=0;column<matrix.size;column++)if(matrix.data[row*matrix.size+column])page.drawRectangle({x:x+(column+4)*unit,y:top-(row+5)*unit,width:unit,height:unit,color:paint});};
 const qrTypeSize=config.presentation.scales.find(field=>field.id==='qrCaptionScale').base*p.qrCaptionScale/100,qrLines=output.qrData&&p.qrCaptionVisible&&p.qrCaption?wrap(p.qrCaption,layout.qrCaptionWidth,qrTypeSize):[],qrTextWidth=Math.max(0,...qrLines.map(line=>font.widthOfTextAtSize(line,qrTypeSize))),qrTextHeight=qrLines.length*qrTypeSize*layout.lineHeight,qrBelow=p.qrCaptionPosition==='bottom';
 const qrWidth=qrLines.length?(qrBelow?Math.max(p.qrSize,qrTextWidth):p.qrSize+small+qrTextWidth):p.qrSize,qrHeight=qrLines.length?(qrBelow?p.qrSize+small+qrTextHeight:Math.max(p.qrSize,qrTextHeight)):p.qrSize;
 function drawQrGroup(x,top){const qrX=qrBelow?(qrWidth-p.qrSize)/2:p.qrCaptionPosition==='left'&&qrLines.length?qrTextWidth+small:0,qrY=qrBelow?0:(qrHeight-p.qrSize)/2;drawQr(x+qrX,top-qrY,p.qrSize);const labelX=qrBelow?(qrWidth-qrTextWidth)/2:p.qrCaptionPosition==='right'?p.qrSize+small:0,labelTop=qrBelow?p.qrSize+small:(qrHeight-qrTextHeight)/2;qrLines.forEach((line,index)=>draw(line,x+labelX,top-labelTop-font.heightAtSize(qrTypeSize,{descender:false})-index*qrTypeSize*layout.lineHeight,{size:qrTypeSize,opacity:quiet}));}
 if(output.photoData)media.push({image:await pdf.embedJpg(output.photoData),position:p.photoPosition,size:layout.mediaSize*p.photoScale/100,portrait:true});
 if(output.logoData&&output.logoData!==nameLogo)media.push({image:await image(output.logoData),position:'center'});
 if(output.qrData&&p.qrPlacement!=='footer')media.push({...(output.qrModules?{qr:true}:{image:await image(output.qrData)}),position:p.qrPosition,size:qrHeight,width:qrWidth});
 for(const [index,item]of media.entries()){const size=item.size||layout.mediaSize,w=item.width||size,x=item.position==='right'?right-w:item.position==='center'?(layout.width-w)/2:left;if(index&&item.position===media[0].position)y-=Math.max(...media.map(item=>item.size||layout.mediaSize))+gap;if(item.qr){drawQrGroup(x,y);continue;}const scale=Math.min(size/item.image.width,size/item.image.height);if(item.portrait&&p.photoShape==='circle')page.pushOperators(pushGraphicsState(),...drawEllipsePath({x:x+size/2,y:y-size/2,xScale:size/2,yScale:size/2}).slice(1,-1),clip(),endPath());page.drawImage(item.image,{x,y:y-size,width:item.image.width*scale,height:item.image.height*scale});if(item.portrait&&p.photoShape==='circle')page.pushOperators(popGraphicsState());if(item.portrait&&p.photoBorderWidth){const border={borderColor:p.separatorsColor?color(p.separatorsColor):textColor,borderWidth:p.photoBorderWidth*0.75};if(p.photoShape==='circle')page.drawCircle({x:x+size/2,y:y-size/2,size:size/2,...border});else page.drawRectangle({x,y:y-size,width:size,height:size,...border});}}
 if(media.length)y-=Math.max(...media.map(item=>item.size||layout.mediaSize))+p.identityGap+(nameLogo?0:nameFont.heightAtSize(20*p.nameScale/100,{descender:false}));
 if(nameLogo){const asset=await image(nameLogo),scale=Math.min(width/asset.width,layout.nameLogoHeight*p.nameScale/100/asset.height),w=asset.width*scale,h=asset.height*scale,x=p.namePosition==='right'?right-w:p.namePosition==='center'?(layout.width-w)/2:left;ensure(h+p.headlineGap+bodySize);page.drawImage(asset,{x,y:y-h,width:w,height:h});y-=h+p.headlineGap+font.heightAtSize(bodySize*p.headlineScale/100,{descender:false});}
 else{paragraph(cv.display_name,{size:20*p.nameScale/100,type:nameFont,paint:p.nameColor?color(p.nameColor):textColor,align:p.namePosition});y+=20*p.nameScale/100*(layout.lineHeight-1)-p.headlineGap;}
 if(cv.headline)paragraph(cv.headline,{size:bodySize*p.headlineScale/100,align:p.namePosition});
 y-=small;
 await inline(Object.keys(config.contactIcons).filter(field=>cv[field]).map(field=>({label:cv[field],icon:config.contactIcons[field],href:field==='email'?'mailto:'+encodeURIComponent(cv[field]):field==='phone'?'tel:'+cv[field].replace(/[\s()-]/g,''):''})));
 await inline(personalDetailItems(cv.personal_details).map(field=>({label:field.type==='date'?date(field.value):field.value,icon:field.icon})));
 const links=cvLinks(cv).map(link=>{const external=['external','external-label'].includes(p.linksStyle);return {href:link.url,label:['icon-label','label','external-label'].includes(p.linksStyle)?link.label:'',...(p.linksStyle!=='label'?{icon:external?config.icons.external:(config.socialLinks.find(field=>field.id===link.platform)||config.socialLinks[0]).icon,...(!external&&link.logo?{logo:link.logo}:{})}:{})};});
 if(links.length&&p.linksPlacement!=='footer')await inline(links,{align:p.linksPosition,direction:p.linksDirection});
 if(cv.summary){y-=gap;paragraph(cv.summary,{size:biographySize,type:biographyFont,align:p.biographyPosition,paint:p.biographyColor?color(p.biographyColor):textColor});y-=gap;}
 let bodyStarted=false;for(const section of orderedProfileSections(p,sections)){
  const sectionSpacing=p.sectionSpacing?.[section.id]||{},detailGap=sectionSpacing.details??small,beforeGap=sectionSpacing.before??p.sectionGap,entryGap=sectionSpacing.entry??p.entryGap;
  const rows=(cv[section.id]||[]).filter(row=>row.title||row.organization).map(row=>({...row,logo:section.id==='languages'&&!p.languageIcons?'':selectedLogo(row,p.entryLogoRole)}));if(!rows.length)continue;
  ensure(bodySize*6+beforeGap);y-=beforeGap;
  if(p.separator&&output.separatorStyle&&!bodyStarted){y-=p.separatorGap;page.drawLine({start:{x:left,y},end:{x:right,y},thickness:output.separatorStyle.width,color:p.separatorsColor?color(p.separatorsColor):accent,opacity:output.separatorStyle.opacity});y-=p.separatorGap+font.heightAtSize(bodySize*layout.sectionScale,{descender:false});}bodyStarted=true;
  paragraph(section.label,{size:bodySize*layout.sectionScale,paint:accent});y-=detailGap;
  if(['skills','languages'].includes(section.id)){
   const blocks=cvBlocks({...cv,publicPresentation:p},[section]).slice(1+(cv.summary?1:0));
   for(const block of blocks){const label=block.label||rows[blocks.indexOf(block)]?.title||'',rowLogo=Boolean(block.logo||block.languageCode&&p.languageIcons),lines=wrap(label,width-layout.iconSize*2-(rowLogo?layout.iconSize*2+gap:0)-gap),height=Math.max(layout.iconSize*2,lines.length*bodySize*layout.lineHeight);ensure(height+small);if(block.logo)page.drawImage(await image(block.logo),{x:left,y:y-layout.iconSize*2,width:layout.iconSize*2,height:layout.iconSize*2});const x=left+(rowLogo?layout.iconSize*2+gap:0);if(block.nameLogo){const asset=await image(block.nameLogo),scale=Math.min((right-x-layout.iconSize*2-gap)/asset.width,height/asset.height);page.drawImage(asset,{x,y:y-asset.height*scale,width:asset.width*scale,height:asset.height*scale});}else lines.forEach((line,index)=>draw(line,x,y-bodySize-index*bodySize*layout.lineHeight));
    if(!block.logo&&block.languageCode&&p.languageIcons)draw(block.languageCode.toUpperCase(),left,y-bodySize,{size:captionSize,opacity:quiet});
    if(block.proficiency!==undefined){const ring=output.ring;if(!ring)throw Error('Progress indicator tokens are unavailable.');const options={x:right-24,y,borderColor:accent,borderWidth:ring.width,borderLineCap:LineCapStyle.Round};page.drawSvgPath(percentageRingPath(100),{...options,borderOpacity:ring.opacity});if(block.proficiency)page.drawSvgPath(percentageRingPath(block.proficiency),{...options,borderOpacity:1});}
    else if(rows[blocks.indexOf(block)]?.organization)draw(rows[blocks.indexOf(block)].organization,right-font.widthOfTextAtSize(rows[blocks.indexOf(block)].organization,captionSize),y-bodySize,{size:captionSize,opacity:quiet});
    y-=height;if(block.sources?.length){y-=detailGap;paragraph(block.sources.join(' · '),{size:captionSize,opacity:quiet});}y-=entryGap;
   }y-=sectionSpacing.after??0;continue;
  }
  for(const [rowIndex,row] of rows.entries()){
   if(rowIndex&&p.entrySeparators&&['experience','education','certifications'].includes(section.id)&&output.separatorStyle){ensure(bodySize*6);page.drawLine({start:{x:left,y},end:{x:right,y},thickness:output.separatorStyle.width,color:p.separatorsColor?color(p.separatorsColor):textColor,opacity:output.separatorStyle.opacity});y-=entryGap;}
   const employer=Boolean(row.title&&row.organization),nameLogo=entryNameLogo(row),rowLogo=row.logo&&row.logo!==nameLogo?row.logo:'',hasLogo=Boolean(rowLogo),nameAsset=nameLogo?await image(nameLogo):null,organizationLogo=nameAsset&&employer&&row.name_logo_target!=='title'?nameAsset:null,titleLogo=nameAsset&&(!employer||row.name_logo_target==='title')?nameAsset:null;
   if(employer){const size=layout.iconSize*2,x=left+(hasLogo?size+gap:0),lines=wrap(row.organization,right-x,captionSize),textHeight=lines.length*captionSize*layout.lineHeight,scale=organizationLogo?Math.min((right-x)/organizationLogo.width,size/organizationLogo.height):0,nameHeight=organizationLogo?organizationLogo.height*scale:textHeight,height=Math.max(hasLogo?size:0,nameHeight);ensure(height+detailGap+bodySize*5);if(rowLogo)page.drawImage(await image(rowLogo),{x:left,y:y-height/2-size/2,width:size,height:size});if(organizationLogo)page.drawImage(organizationLogo,{x,y:y-(height+nameHeight)/2,width:organizationLogo.width*scale,height:nameHeight});else lines.forEach((line,index)=>draw(line,x,y-(height-textHeight)/2-font.heightAtSize(captionSize,{descender:false})-index*captionSize*layout.lineHeight,{size:captionSize,opacity:quiet}));y-=height+detailGap+font.heightAtSize(bodySize,{descender:false});}
   const x=left+(hasLogo&&!employer?layout.iconSize*2+gap:0),dates=section.id==='certifications'?[row.start?'Issued '+date(row.start):'',row.end?'Expires '+date(row.end):''].filter(Boolean).join(' · '):[row.start,row.end].filter(Boolean).map(date).join(' · '),dateRight=p.datePosition==='right',dateWidth=dates?Math.min(width*0.4,font.widthOfTextAtSize(dates,captionSize)):0,titleLines=wrap(row.title||row.organization,right-x-(dates&&dateRight?dateWidth+gap:0)),dateLines=wrap(dates,dateRight?dateWidth||width:right-x,captionSize),titleLogoScale=titleLogo?Math.min((right-x-(dates&&dateRight?dateWidth+gap:0))/titleLogo.width,layout.iconSize*2/titleLogo.height):0,titleHeight=titleLogo?titleLogo.height*titleLogoScale:titleLines.length*bodySize*layout.lineHeight,headingHeight=Math.max(titleHeight+(dateRight?0:dateLines.length*captionSize*layout.lineHeight),dateRight?dateLines.length*captionSize*layout.lineHeight:0,hasLogo&&!employer?layout.iconSize*2:0);
   ensure(headingHeight+bodySize*3);if(rowLogo&&!employer)page.drawImage(await image(rowLogo),{x:left,y:y-layout.iconSize*2,width:layout.iconSize*2,height:layout.iconSize*2});if(titleLogo)page.drawImage(titleLogo,{x,y:y-titleHeight,width:titleLogo.width*titleLogoScale,height:titleHeight});else titleLines.forEach((line,index)=>draw(line,x,y-index*bodySize*layout.lineHeight));dateLines.forEach((line,index)=>draw(line,dateRight?right-font.widthOfTextAtSize(line,captionSize):x,y-(dateRight?0:titleHeight)-index*captionSize*layout.lineHeight,{size:captionSize,opacity:quiet}));y-=headingHeight;
   const location=String(row.location||''),locationRight=p.metadataPosition==='right',locationWidth=location?Math.min((right-x)*0.4,font.widthOfTextAtSize(location,captionSize)):0,organization=!employer&&row.title?row.organization:'',orgLines=wrap(organization,right-x-(location&&locationRight?locationWidth+gap:0),captionSize),locationLines=wrap(location,locationRight?locationWidth||width:right-x,captionSize);
   const metaHeight=(locationRight?Math.max(orgLines.length,locationLines.length):orgLines.length+locationLines.length)*captionSize*layout.lineHeight;ensure(metaHeight+detailGap);orgLines.forEach((line,index)=>draw(line,x,y-index*captionSize*layout.lineHeight,{size:captionSize,opacity:quiet}));locationLines.forEach((line,index)=>draw(line,locationRight?right-font.widthOfTextAtSize(line,captionSize):x,y-(index+(locationRight?0:orgLines.length))*captionSize*layout.lineHeight,{size:captionSize,opacity:quiet}));y-=metaHeight;
   if(row.description){y-=detailGap;paragraph(row.description,{x,maximum:right-x});}
   const href=safeUrl(row.url);if(href){y-=small;ensure(layout.iconSize+small);const asset=await icon(config.icons.external),x=right-layout.iconSize;if(asset)page.drawImage(asset,{x,y:y-layout.iconSize/4,width:layout.iconSize,height:layout.iconSize});annotate(href,x,y,layout.iconSize,layout.iconSize);y-=layout.iconSize+small;}
   y-=entryGap;
  }
  y-=sectionSpacing.after??0;
 }
 if(links.length&&p.linksPlacement==='footer')await inline(links,{align:p.linksPosition,direction:p.linksDirection,bottom:true,below:output.qrData&&p.qrPlacement==='footer'?qrHeight+gap:0});
 if(output.qrData&&p.qrPlacement==='footer'){ensure(qrHeight+gap);const x=p.qrPosition==='right'?right-qrWidth:p.qrPosition==='center'?(layout.width-qrWidth)/2:left;if(output.qrModules)drawQrGroup(x,layout.margin+qrHeight);else page.drawImage(await image(output.qrData),{x,y:layout.margin,width:p.qrSize,height:p.qrSize});}
 return pdf.save();
}
