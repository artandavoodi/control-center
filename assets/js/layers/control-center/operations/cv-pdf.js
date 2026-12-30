import {PDFDocument,PDFEmbeddedPage,PDFString,rgb,LineCapStyle,pushGraphicsState,popGraphicsState,drawEllipsePath,clip,endPath} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import config from '../../../../data/control-center/cv.json' with {type:'json'};
import {cvFonts} from './cv-fonts.js';
import {normalizeCvPresentation} from './cv-presentation.js';
import {cvBlocks,visibleCv} from './cv-model.js';
import {cvLinks} from './cv-links.js';
import {normalizeProfileUrl} from './shared/url-field.js';
import {percentageRingPath} from './shared/percentage-ring.js';
import {selectedLogo,selectedLogoRole,profileNameLogo,entryNameLogo,entryLogoRole} from './cv-logo.js';
import {formatProfileDate} from './cv-presentation-dates.js';
import {displayedEntry} from './cv-entry-display.js';
import {profileLogoScale,profileEntryLogoAnchor,profileSkillsLayout} from './cv-presentation-layout.js';
import {personalDetailItems} from './profile-personal.js';
import {orderedProfileSections} from './cv-section-order.js';
import {appliedSkillNames} from './cv-experience-skills.js';

import {embedVectorLogo} from './cv-pdf-vector.js';
import {tintPngLogo} from './cv-asset-codec.js';

export async function cvPdf(cv,sections,output={}){
 cv=visibleCv(cv);
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 const p=normalizeCvPresentation({...cv.presentation,...output}),layout=config.pdfLayout,fonts=new Map();
 for(const id of new Set([p.nameFont,p.bodyFont,p.biographyFont,...['Title','Organization','Metadata','Description'].map(role=>p['entry'+role+'Font']).filter(id=>cvFonts[id])]))fonts.set(id,await pdf.embedFont(cvFonts[id].bytes,{subset:true}));
 const font=fonts.get(p.bodyFont),nameFont=fonts.get(p.nameFont),biographyFont=fonts.get(p.biographyFont),bodySize=config.presentation.scales.find(field=>field.id==='bodyScale').base*p.bodyScale/100,biographySize=config.presentation.scales.find(field=>field.id==='biographyScale').base*p.biographyScale/100,captionSize=bodySize*layout.captionScale;
 const color=value=>rgb(...value.slice(1).match(/../g).map(part=>parseInt(part,16)/255)),textColor=p.textColor?color(p.textColor):rgb(0,0,0),accent=(p.headingsColor||p.accentColor)&&((p.headingsColor||p.accentColor)!==p.backgroundColor)?color(p.headingsColor||p.accentColor):textColor;
 const left=layout.margin,right=layout.width-layout.margin,width=right-left,gap=layout.gap,small=layout.smallGap,quiet=p.metadataOpacity/100,bottom=layout.margin+(p.bottomSpacing??0),footerGap=p.footerGap??gap,companyGap=p.logoCompanyGap??gap;
 const entryStyle=(role,base,opacity=1)=>({type:fonts.get(p['entry'+role+'Font'])||font,size:base*(p['entry'+role+'Scale']??100)/100,opacity:(p['entry'+role+'Opacity']??opacity*100)/100});
 const titleStyle=entryStyle('Title',bodySize),organizationStyle=entryStyle('Organization',captionSize,quiet),metadataStyle=entryStyle('Metadata',captionSize,quiet),descriptionStyle=entryStyle('Description',bodySize);
 pdf.setTitle(cv.display_name+' · Profile');pdf.setAuthor(cv.display_name);output={...p,...output};let page,y,sectionGuide=null;
 const finishSectionGuide=end=>{if(sectionGuide&&p.sectionMarker==='guide'&&end<sectionGuide.top)page.drawLine({start:{x:sectionGuide.x,y:sectionGuide.top},end:{x:sectionGuide.x,y:end},thickness:p.sectionGuideWidth,color:accent,lineCap:LineCapStyle.Round});};
 const next=()=>{if(page)finishSectionGuide(bottom);page=pdf.addPage([layout.width,layout.height]);if(p.backgroundColor)page.drawRectangle({x:0,y:0,width:layout.width,height:layout.height,color:color(p.backgroundColor)});y=layout.height-layout.margin;if(sectionGuide)sectionGuide.top=y;};
 const ensure=height=>{if(y-height<bottom)next();};
 next();
 const embedded=new Map(),image=async(data,tint)=>{if(!data)return null;const key=(tint||'')+data;if(!embedded.has(key))embedded.set(key,data.startsWith('data:image/svg+xml;')?await embedVectorLogo(pdf,data,tint):await pdf.embedPng(tint?await tintPngLogo(data,tint):data));return embedded.get(key);};
 const drawAsset=(asset,options)=>asset instanceof PDFEmbeddedPage?page.drawPage(asset,options):page.drawImage(asset,options);
 const logoHeight=(role,base)=>(role==='icon'?layout.iconLogoSize:base)*profileLogoScale(p,role);
 const logoDimensions=(asset,role,base=layout.iconSize*2,maximum=width/3)=>{const height=logoHeight(role,base),scale=Math.min(maximum/asset.width,height/asset.height,role==='icon'?height/asset.width:Infinity);return {width:asset.width*scale,height:asset.height*scale};};
 const annotate=(href,x,baseline,w,size)=>{if(!href)return;const annotation=pdf.context.obj({Type:'Annot',Subtype:'Link',Contents:PDFString.of(href),Rect:[x,baseline-size/4,x+w,baseline+size],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of(href)}});page.node.addAnnot(pdf.context.register(annotation));};
 const draw=(value,x,baseline,{size=bodySize,opacity=1,paint=textColor,type=font,href}={})=>{page.drawText(value,{x,y:baseline,size,font:type,color:paint,opacity});annotate(href,x,baseline,type.widthOfTextAtSize(value,size),size);};
 function wrap(value,maximum,size=bodySize,type=font){
  const lines=[],tolerance=Number.EPSILON*Math.max(width,Math.abs(maximum))*8;let current='';
  for(const word of String(value||'').split(/\s+/)){
   const pieces=[];let piece='';for(const character of word){if(piece&&type.widthOfTextAtSize(piece+character,size)>maximum+tolerance){pieces.push(piece);piece='';}piece+=character;}pieces.push(piece);
   for(const chunk of pieces){const candidate=current?current+' '+chunk:chunk;if(current&&type.widthOfTextAtSize(candidate,size)>maximum+tolerance){lines.push(current);current=chunk;}else current=candidate;}
  }
  if(current)lines.push(current);return lines;
 }
 function paragraph(value,{x=left,maximum=width,size=bodySize,opacity=1,paint=textColor,type=font,align='left',href,trailing=0,pageHeader}={}){
  const lines=String(value||'').split('\n').flatMap(segment=>wrap(segment,maximum,size,type));
  for(const [index,line]of lines.entries()){const previous=page;ensure(size*layout.lineHeight+(index===lines.length-1?trailing:0)+(pageHeader?.height||0));if(page!==previous)pageHeader?.draw();const measured=type.widthOfTextAtSize(line,size),start=align==='center'?(layout.width-measured)/2:align==='right'?right-measured:x;draw(line,start,y,{size,opacity,paint,type,href});y-=size*layout.lineHeight;}
 }
 const icon=path=>image(output.iconImages?.[path]);
 const safeUrl=value=>{try{return normalizeProfileUrl(value);}catch{return '';}};
 async function inline(items,{align=p.namePosition,bottom:atBottom=false,below=0,direction='horizontal'}={}){
  let row=[],used=0;const rows=[];
  const flush=()=>{if(row.length)rows.push({items:row,width:used});row=[];used=0;};
  for(const item of items){const asset=item.logo?await image(item.logo):item.icon?await icon(item.icon):null,label=String(item.label||''),dimensions=asset?(item.logo?logoDimensions(asset,item.logoRole,layout.iconSize,width/3):item.preserveAspect?{width:layout.iconSize,height:layout.iconSize*asset.height/asset.width}:{width:layout.iconSize,height:layout.iconSize}):{width:0,height:0},reserved=dimensions.width+(asset&&label?small:0);
   for(const line of label?wrap(label,width-reserved,captionSize):['']){const measured=font.widthOfTextAtSize(line,captionSize)+reserved;if(row.length&&used+gap+measured>width)flush();row.push({...item,label:line,image:asset,dimensions,width:measured});used+=(row.length>1?gap:0)+measured;}if(direction==='vertical')flush();
  }flush();
  const rowHeight=row=>Math.max(captionSize*layout.lineHeight,...row.items.map(item=>item.dimensions.height))+small,height=rows.reduce((total,row)=>total+rowHeight(row),0);
  if(atBottom&&height+below+footerGap<=layout.height-layout.margin-bottom){ensure(height+below+footerGap);y=bottom+below+height;}
  for(const row of rows){const lineHeight=rowHeight(row);ensure(lineHeight);let x=align==='right'?right-row.width:align==='center'?(layout.width-row.width)/2:left;for(const item of row.items){if(item.image){drawAsset(item.image,{x,y:y-captionSize/4+(item.preserveAspect?(layout.iconSize-item.dimensions.height)/2:0),width:item.dimensions.width,height:item.dimensions.height});annotate(item.href,x,y,item.dimensions.width,item.dimensions.height);}if(item.label)draw(item.label,x+(item.image?item.dimensions.width+small:0),y,{size:captionSize,opacity:quiet,href:item.href});x+=item.width+gap;}y-=lineHeight;}
 }
 const media=[],nameLogo=profileNameLogo(p);
 const drawQr=(x,top,size)=>{const matrix=output.qrModules;if(!matrix)return;const unit=size/(matrix.size+8),paint=color(p.qrColor||'#000000');page.drawRectangle({x,y:top-size,width:size,height:size,color:rgb(1,1,1)});for(let row=0;row<matrix.size;row++)for(let column=0;column<matrix.size;column++)if(matrix.data[row*matrix.size+column])page.drawRectangle({x:x+(column+4)*unit,y:top-(row+5)*unit,width:unit,height:unit,color:paint});};
 const qrTypeSize=config.presentation.scales.find(field=>field.id==='qrCaptionScale').base*p.qrCaptionScale/100,qrLines=output.qrData&&p.qrCaptionVisible&&p.qrCaption?wrap(p.qrCaption,layout.qrCaptionWidth,qrTypeSize):[],qrTextWidth=Math.max(0,...qrLines.map(line=>font.widthOfTextAtSize(line,qrTypeSize))),qrTextHeight=qrLines.length*qrTypeSize*layout.lineHeight,qrBelow=p.qrCaptionPosition==='bottom';
 const qrWidth=qrLines.length?(qrBelow?Math.max(p.qrSize,qrTextWidth):p.qrSize+small+qrTextWidth):p.qrSize,qrHeight=qrLines.length?(qrBelow?p.qrSize+small+qrTextHeight:Math.max(p.qrSize,qrTextHeight)):p.qrSize;
 function drawQrGroup(x,top){const qrX=qrBelow?(qrWidth-p.qrSize)/2:p.qrCaptionPosition==='left'&&qrLines.length?qrTextWidth+small:0,qrY=qrBelow?0:(qrHeight-p.qrSize)/2;drawQr(x+qrX,top-qrY,p.qrSize);const labelX=qrBelow?(qrWidth-qrTextWidth)/2:p.qrCaptionPosition==='right'?p.qrSize+small:0,labelTop=qrBelow?p.qrSize+small:(qrHeight-qrTextHeight)/2;qrLines.forEach((line,index)=>draw(line,x+labelX,top-labelTop-font.heightAtSize(qrTypeSize,{descender:false})-index*qrTypeSize*layout.lineHeight,{size:qrTypeSize,opacity:quiet}));}
 if(output.photoData)media.push({image:await pdf.embedJpg(output.photoData),position:p.photoPosition,size:layout.mediaSize*p.photoScale/100,portrait:true});
 if(output.logoData&&output.logoData!==nameLogo)media.push({image:await image(output.logoData,p.logoColor),position:'center',size:logoHeight(p.brandLogoRole,layout.mediaSize),brand:true});
 if(output.qrData&&p.qrPlacement!=='footer')media.push({...(output.qrModules?{qr:true}:{image:await image(output.qrData)}),position:p.qrPosition,size:qrHeight,width:qrWidth});
 for(const [index,item]of media.entries()){const size=item.size||layout.mediaSize,w=item.width||size,x=item.position==='right'?right-w:item.position==='center'?(layout.width-w)/2:left;if(index&&item.position===media[0].position)y-=Math.max(...media.map(item=>item.size||layout.mediaSize))+gap;if(item.qr){drawQrGroup(x,y);continue;}const scale=Math.min(size/item.image.width,size/item.image.height);if(item.portrait&&p.photoShape==='circle')page.pushOperators(pushGraphicsState(),...drawEllipsePath({x:x+size/2,y:y-size/2,xScale:size/2,yScale:size/2}).slice(1,-1),clip(),endPath());drawAsset(item.image,{x,y:y-size,width:item.image.width*scale,height:item.image.height*scale});if(item.portrait&&p.photoShape==='circle')page.pushOperators(popGraphicsState());if(item.portrait&&p.photoBorderWidth){const border={borderColor:p.separatorsColor?color(p.separatorsColor):textColor,borderWidth:p.photoBorderWidth*0.75};if(p.photoShape==='circle')page.drawCircle({x:x+size/2,y:y-size/2,size:size/2,...border});else page.drawRectangle({x,y:y-size,width:size,height:size,...border});}}
 if(media.length)y-=Math.max(...media.map(item=>item.size||layout.mediaSize))+ (media.some(item=>item.brand)?p.logoNameGap??p.identityGap:p.identityGap)+(nameLogo?0:nameFont.heightAtSize(20*p.nameScale/100,{descender:false}));
 if(nameLogo){const asset=await image(nameLogo,p.logoColor),height=(p.nameLogoRole==='icon'?layout.iconLogoSize:layout.nameLogoHeight)*p.nameLogoScale/100*profileLogoScale(p,p.nameLogoRole),scale=Math.min(width/asset.width,height/asset.height,p.nameLogoRole==='icon'?height/asset.width:Infinity),w=asset.width*scale,h=asset.height*scale,x=p.namePosition==='right'?right-w:p.namePosition==='center'?(layout.width-w)/2:left;ensure(h+p.headlineGap+bodySize);drawAsset(asset,{x,y:y-h,width:w,height:h});y-=h+p.headlineGap+font.heightAtSize(bodySize*p.headlineScale/100,{descender:false});}
 else{paragraph(cv.display_name,{size:20*p.nameScale/100,type:nameFont,paint:p.nameColor?color(p.nameColor):textColor,align:p.namePosition});y+=20*p.nameScale/100*(layout.lineHeight-1)-p.headlineGap;}
 if(cv.headline)paragraph(cv.headline,{size:bodySize*p.headlineScale/100,align:p.namePosition});
 y-=small;
 await inline([...Object.keys(config.contactIcons).filter(field=>cv[field]).map(field=>({label:cv[field],icon:config.contactIcons[field],href:field==='email'?'mailto:'+encodeURIComponent(cv[field]):field==='phone'?'tel:'+cv[field].replace(/[\s()-]/g,''):''})),...personalDetailItems(cv.pdf_personal_details??cv.personal_details,p).map(field=>({label:field.value,icon:field.icon,preserveAspect:field.preserveColor}))]);
 const links=(p.hiddenSections?.includes('links')?[]:cvLinks(cv)).map(link=>{const linkLogo=selectedLogo(link,p.entryLogoRole),external=['external','external-label'].includes(p.linksStyle);return {href:link.url,label:['icon-label','label','external-label'].includes(p.linksStyle)?link.label:'',...(p.linksStyle!=='label'?{icon:external?config.icons.external:(config.socialLinks.find(field=>field.id===link.platform)||config.socialLinks[0]).icon,...(!external&&linkLogo?{logo:linkLogo,logoRole:selectedLogoRole(link,p.entryLogoRole)}:{})}:{})};});
 if(links.length&&p.linksPlacement!=='footer')await inline(links,{align:p.linksPosition,direction:p.linksDirection});
 if(cv.summary){y-=gap;paragraph(cv.summary,{size:biographySize,type:biographyFont,align:p.biographyPosition,paint:p.biographyColor?color(p.biographyColor):textColor});y-=gap;}
 let bodyStarted=false;for(const section of orderedProfileSections(p,sections)){
  const sectionSpacing=p.sectionSpacing?.[section.id]||{},detailGap=sectionSpacing.details??small,beforeGap=sectionSpacing.before??p.sectionGap,entryGap=sectionSpacing.entry??p.entryGap;
  const rows=(cv[section.id]||[]).filter(row=>row.title||row.organization).map(row=>({...displayedEntry(row),logo:section.id==='languages'&&!p.languageIcons?'':selectedLogo(row,entryLogoRole(row,p.entryLogoRole)),logoRole:selectedLogoRole(row,entryLogoRole(row,p.entryLogoRole))}));if(!rows.length)continue;
  let sectionPending=true;
  const sectionSize=bodySize*layout.sectionScale*p.sectionHeadingScale/100,sectionDivider=p.separator&&output.separatorStyle&&!bodyStarted;
  const sectionLead=beforeGap+wrap(section.label,width,sectionSize).length*sectionSize*layout.lineHeight+p.sectionHeadingGap+(sectionDivider?p.separatorGap*2+font.heightAtSize(sectionSize,{descender:false}):0);
  const ensureEntry=(height,topInset=0)=>{
   ensure(height+(sectionPending?sectionLead+topInset:0));if(!sectionPending)return;
   y-=beforeGap;if(sectionDivider){y-=p.separatorGap;page.drawLine({start:{x:left,y},end:{x:right,y},thickness:output.separatorStyle.width,color:p.separatorsColor?color(p.separatorsColor):accent,opacity:output.separatorStyle.opacity});y-=p.separatorGap+font.heightAtSize(sectionSize,{descender:false});}
   if(p.sectionMarker!=='plain'){const x=left-p.sectionMarkerSize*2,center=y+font.heightAtSize(sectionSize,{descender:false})/2;page.drawCircle({x,y:center,size:p.sectionMarkerSize/2,color:accent});sectionGuide={x,top:center};}
   paragraph(section.label,{size:sectionSize,paint:accent});y-=p.sectionHeadingGap+topInset;sectionPending=false;bodyStarted=true;
  };
  if(['skills','languages'].includes(section.id)){
   const blocks=cvBlocks({...cv,publicPresentation:p},[section]).slice(1+(cv.summary?1:0));
   const skillsLayout=profileSkillsLayout(p);
   if(section.id==='skills'&&(skillsLayout.display!=='indicator'||!skillsLayout.ratings)){
    const table=skillsLayout.display==='table',ratingWidth=skillsLayout.ratings?width*0.3:0,nameWidth=width-(ratingWidth?ratingWidth+gap:0),lineHeight=titleStyle.size*layout.lineHeight;
    const headings=[wrap(config.skillsLayout.columns.name,nameWidth,metadataStyle.size,metadataStyle.type),skillsLayout.ratings?wrap(config.skillsLayout.columns.rating,ratingWidth,metadataStyle.size,metadataStyle.type):[]];
    const headerHeight=table?Math.max(...headings.map(lines=>lines.length))*metadataStyle.size*layout.lineHeight+small:0;
    const tableHeader=()=>{headings.forEach((lines,column)=>lines.forEach((line,index)=>draw(line,column?right-metadataStyle.type.widthOfTextAtSize(line,metadataStyle.size):left,y-index*metadataStyle.size*layout.lineHeight,metadataStyle)));y-=headerHeight;};
    const pageHeader=table?{height:headerHeight,draw:tableHeader}:undefined;
    for(const [index,block] of blocks.entries()){
     const lines=wrap(block.label||rows[index]?.title||'',nameWidth,titleStyle.size,titleStyle.type),height=Math.max(1,lines.length)*lineHeight;
     const lead=height+(block.description?detailGap+descriptionStyle.size*layout.lineHeight:block.sources?.length?detailGap+metadataStyle.size*layout.lineHeight:0)+small;
     const previous=page;ensureEntry(lead+headerHeight);
     // Keep the table header with its first row and repeat it after a page break.
     if(table&&(index===0||page!==previous))tableHeader();
     lines.forEach((line,lineIndex)=>draw(line,left,y-lineIndex*lineHeight,{...titleStyle,href:safeUrl(rows[index]?.url)}));
     if(skillsLayout.ratings&&block.proficiency!==undefined){const rating=block.proficiency+'%';draw(rating,right-metadataStyle.type.widthOfTextAtSize(rating,metadataStyle.size),y,metadataStyle);}
     y-=height;
     if(block.description){y-=detailGap;paragraph(block.description,{...descriptionStyle,pageHeader});}
     if(block.sources?.length){y-=detailGap;paragraph(block.sources.join(' · '),{...metadataStyle,pageHeader});}
     y-=entryGap;
    }
    finishSectionGuide(y+entryGap);sectionGuide=null;y-=sectionSpacing.after??0;continue;
   }
   const compact=p.meterView==='compact'||p.meterView==='custom',meterGap=p.meterView==='custom'?p.meterGap:gap,metrics=[];
   for(const block of blocks){
    const label=block.label||rows[blocks.indexOf(block)]?.title||'',rowLogo=Boolean(block.logo||block.languageCode&&p.languageIcons),rowAsset=block.logo?await image(block.logo):null,logoBox=rowAsset?logoDimensions(rowAsset,block.logoRole):{width:layout.iconSize*2,height:layout.iconSize*2},nameAsset=block.nameLogo?await image(block.nameLogo):null;
    const logoWidth=rowLogo?logoBox.width+companyGap:0,nameBox=nameAsset?logoDimensions(nameAsset,block.nameLogoRole,layout.iconSize*2,width-logoWidth-24-meterGap):null;
    metrics.push({block,label,rowLogo,rowAsset,logoBox,nameAsset,logoWidth,nameBox,naturalWidth:logoWidth+(nameBox?.width||titleStyle.type.widthOfTextAtSize(label,titleStyle.size))+meterGap+24});
   }
   const rowWidth=compact?Math.min(width,Math.max(...metrics.map(row=>row.naturalWidth))):width,rowLeft=left+(width-rowWidth)/2,ringX=rowLeft+rowWidth-24;
   for(const {block,label,rowLogo,rowAsset,logoBox,nameAsset,logoWidth,nameBox} of metrics){
    const x=rowLeft+logoWidth,lines=wrap(label,Math.max(titleStyle.size,ringX-x-meterGap),titleStyle.size,titleStyle.type),height=Math.max(rowLogo?logoBox.height:0,nameBox?.height||lines.length*titleStyle.size*layout.lineHeight,layout.iconSize*2);
    ensureEntry(height+small);if(rowAsset)drawAsset(rowAsset,{x:rowLeft,y:y-(height+logoBox.height)/2,width:logoBox.width,height:logoBox.height});
    if(nameAsset)drawAsset(nameAsset,{x,y:y-(height+nameBox.height)/2,width:nameBox.width,height:nameBox.height});else lines.forEach((line,index)=>draw(line,x,y-(height-lines.length*titleStyle.size*layout.lineHeight)/2-titleStyle.type.heightAtSize(titleStyle.size,{descender:false})-index*titleStyle.size*layout.lineHeight,titleStyle));
    if(!block.logo&&block.languageCode&&p.languageIcons)draw(block.languageCode.toUpperCase(),rowLeft,y-(height-captionSize)/2-captionSize,{size:captionSize,opacity:quiet});
    if(block.proficiency!==undefined){const ring=output.ring;if(!ring)throw Error('Progress indicator tokens are unavailable.');const options={x:ringX,y:y-(height-24)/2,borderColor:accent,borderWidth:ring.width,borderLineCap:LineCapStyle.Round};page.drawSvgPath(percentageRingPath(100),{...options,borderOpacity:ring.opacity});if(block.proficiency)page.drawSvgPath(percentageRingPath(block.proficiency),{...options,borderOpacity:1});}
    else if(rows[blocks.indexOf(block)]?.organization)draw(rows[blocks.indexOf(block)].organization,right-font.widthOfTextAtSize(rows[blocks.indexOf(block)].organization,captionSize),y-bodySize,{size:captionSize,opacity:quiet});
    y-=height;if(block.description){y-=detailGap;paragraph(block.description,descriptionStyle);}if(block.sources?.length){y-=detailGap;paragraph(block.sources.join(' · '),metadataStyle);}y-=entryGap;
   }finishSectionGuide(y+entryGap);sectionGuide=null;y-=sectionSpacing.after??0;continue;
  }
  for(const [rowIndex,row] of rows.entries()){
   const href=safeUrl(row.url),linkHeight=href?layout.iconSize+small*2:0;
   if(rowIndex&&p.entrySeparators&&['experience','education','certifications'].includes(section.id)&&output.separatorStyle){ensure(bodySize*6);page.drawLine({start:{x:left,y},end:{x:right,y},thickness:output.separatorStyle.width,color:p.separatorsColor?color(p.separatorsColor):textColor,opacity:output.separatorStyle.opacity});y-=entryGap;}
   const hasEmployer=Boolean(row.title&&row.organization),inlineIdentity=hasEmployer&&row.identity_inline;let contentX=left;
   if(inlineIdentity){
    const name=entryNameLogo(row),symbol=row.logo&&row.logo!==name?await image(row.logo):null,symbolBox=symbol?logoDimensions(symbol,row.logoRole):{width:0,height:0},titleAsset=name&&row.name_logo_target==='title'?await image(name):null,issuerAsset=name&&row.name_logo_target!=='title'?await image(name):null;
    const dates=section.id==='certifications'?[row.start?'Issued '+formatProfileDate(row.start,row.date_precision):'',row.end?'Expires '+formatProfileDate(row.end,row.date_precision):''].filter(Boolean).join(' · '):[row.start,row.end].filter(Boolean).map(value=>formatProfileDate(value,row.date_precision)).join(' · '),dateRight=p.datePosition==='right',dateWidth=dates&&dateRight?Math.min(width*0.3,metadataStyle.type.widthOfTextAtSize(dates,metadataStyle.size)):0;
    const x=left+(symbol?symbolBox.width+companyGap:0),available=right-x-(dateWidth?dateWidth+gap:0),issuerWidth=Math.min(available*0.35,issuerAsset?available*0.35:organizationStyle.type.widthOfTextAtSize(row.organization,organizationStyle.size)),titleWidth=available-issuerWidth-small,titleBox=titleAsset?logoDimensions(titleAsset,row.name_logo_role,layout.iconSize*2,titleWidth):null,issuerBox=issuerAsset?logoDimensions(issuerAsset,row.name_logo_role,layout.iconSize*2,issuerWidth):null;
    const titleLines=titleAsset?[]:wrap(row.title,titleWidth,titleStyle.size,titleStyle.type),issuerLines=issuerAsset?[]:wrap(row.organization,issuerWidth,organizationStyle.size,organizationStyle.type),dateLines=dates?wrap(dates,dateRight?dateWidth:available,metadataStyle.size,metadataStyle.type):[],titleHeight=titleBox?.height||titleLines.length*titleStyle.size*layout.lineHeight,issuerHeight=issuerBox?.height||issuerLines.length*organizationStyle.size*layout.lineHeight,dateHeight=dateLines.length*metadataStyle.size*layout.lineHeight,height=Math.max(symbolBox.height,titleHeight,issuerHeight,dateRight?dateHeight:0);
    ensureEntry(height+bodySize*3+linkHeight);const center=y-height/2;
    if(symbol)drawAsset(symbol,{x:left,y:center-symbolBox.height/2,...symbolBox});
    if(titleAsset)drawAsset(titleAsset,{x,y:center-titleBox.height/2,...titleBox});else titleLines.forEach((line,index)=>draw(line,x,center+titleHeight/2-titleStyle.type.heightAtSize(titleStyle.size,{descender:false})-index*titleStyle.size*layout.lineHeight,titleStyle));
    const issuerX=x+(titleBox?.width||Math.max(...titleLines.map(line=>titleStyle.type.widthOfTextAtSize(line,titleStyle.size))))+small;
    if(issuerAsset)drawAsset(issuerAsset,{x:issuerX,y:center-issuerBox.height/2,...issuerBox});else issuerLines.forEach((line,index)=>draw(line,issuerX,center+issuerHeight/2-organizationStyle.type.heightAtSize(organizationStyle.size,{descender:false})-index*organizationStyle.size*layout.lineHeight,organizationStyle));
    dateLines.forEach((line,index)=>draw(line,dateRight?right-metadataStyle.type.widthOfTextAtSize(line,metadataStyle.size):x,dateRight?center+dateHeight/2-metadataStyle.type.heightAtSize(metadataStyle.size,{descender:false})-index*metadataStyle.size*layout.lineHeight:y-height-metadataStyle.type.heightAtSize(metadataStyle.size,{descender:false})-index*metadataStyle.size*layout.lineHeight,metadataStyle));y-=height+(dateRight?0:dateHeight);contentX=x;
   }else{
   const employer=Boolean(row.title&&row.organization),nameLogo=entryNameLogo(row),rowLogo=row.logo&&row.logo!==nameLogo?row.logo:'',hasLogo=Boolean(rowLogo),titleIcon=hasLogo&&profileEntryLogoAnchor(row,nameLogo)==='title',employerIcon=hasLogo&&!titleIcon,nameAsset=nameLogo?await image(nameLogo):null,organizationLogo=nameAsset&&employer&&row.name_logo_target!=='title'?nameAsset:null,titleLogo=nameAsset&&(!employer||row.name_logo_target==='title')?nameAsset:null,rowAsset=rowLogo?await image(rowLogo):null,logoBox=rowAsset?logoDimensions(rowAsset,row.logoRole):{width:0,height:0},nameLogoHeight=logoHeight(row.name_logo_role||'wordmark',layout.iconSize*2);
   const employerX=left+(hasLogo?logoBox.width+companyGap:0),employerLines=employer?wrap(row.organization,right-employerX,organizationStyle.size,organizationStyle.type):[],employerTextHeight=employerLines.length*organizationStyle.size*layout.lineHeight,organizationScale=organizationLogo?Math.min((right-employerX)/organizationLogo.width,nameLogoHeight/organizationLogo.height):0,organizationHeight=organizationLogo?organizationLogo.height*organizationScale:employerTextHeight,employerHeight=employer?Math.max(employerIcon?logoBox.height:0,organizationHeight):0,employerAdvance=employer?employerHeight+detailGap+(p.entryOrganizationGap??0)+titleStyle.type.heightAtSize(titleStyle.size,{descender:false}):0;
   const x=left+(hasLogo?logoBox.width+companyGap:0),dates=section.id==='certifications'?[row.start?'Issued '+formatProfileDate(row.start,row.date_precision):'',row.end?'Expires '+formatProfileDate(row.end,row.date_precision):''].filter(Boolean).join(' · '):[row.start,row.end].filter(Boolean).map(value=>formatProfileDate(value,row.date_precision)).join(' · '),dateRight=p.datePosition==='right',dateWidth=dates?Math.min(width*0.4,metadataStyle.type.widthOfTextAtSize(dates,metadataStyle.size)):0,titleLines=wrap(row.title||row.organization,right-x-(dates&&dateRight?dateWidth+gap:0),titleStyle.size,titleStyle.type),dateLines=wrap(dates,dateRight?dateWidth||width:right-x,metadataStyle.size,metadataStyle.type),titleLogoScale=titleLogo?Math.min((right-x-(dates&&dateRight?dateWidth+gap:0))/titleLogo.width,nameLogoHeight/titleLogo.height):0,titleHeight=titleLogo?titleLogo.height*titleLogoScale:titleLines.length*titleStyle.size*layout.lineHeight,headingHeight=Math.max(titleHeight+(dateRight?0:dateLines.length*metadataStyle.size*layout.lineHeight),dateRight?dateLines.length*metadataStyle.size*layout.lineHeight:0,titleIcon?logoBox.height:0),titleOffset=titleIcon?Math.max(0,(logoBox.height-titleStyle.type.heightAtSize(titleStyle.size,{descender:false}))/2):0;
   ensureEntry(employerAdvance+headingHeight+bodySize*3+linkHeight,employer?0:font.heightAtSize(bodySize,{descender:false}));
   if(employer){if(employerIcon)drawAsset(rowAsset,{x:left,y:y-(employerHeight+logoBox.height)/2,width:logoBox.width,height:logoBox.height});if(organizationLogo)drawAsset(organizationLogo,{x:employerX,y:y-(employerHeight+organizationHeight)/2,width:organizationLogo.width*organizationScale,height:organizationHeight});else employerLines.forEach((line,index)=>draw(line,employerX,y-(employerHeight-employerTextHeight)/2-organizationStyle.type.heightAtSize(organizationStyle.size,{descender:false})-index*organizationStyle.size*layout.lineHeight,organizationStyle));y-=employerAdvance;}
   if(titleIcon)drawAsset(rowAsset,{x:left,y:y+titleStyle.type.heightAtSize(titleStyle.size,{descender:false})-logoBox.height,width:logoBox.width,height:logoBox.height});if(titleLogo)drawAsset(titleLogo,{x,y:y-titleHeight,width:titleLogo.width*titleLogoScale,height:titleHeight});else titleLines.forEach((line,index)=>draw(line,x,y-titleOffset-index*titleStyle.size*layout.lineHeight,titleStyle));dateLines.forEach((line,index)=>draw(line,dateRight?right-metadataStyle.type.widthOfTextAtSize(line,metadataStyle.size):x,y-(dateRight?0:titleHeight)-index*metadataStyle.size*layout.lineHeight,metadataStyle));y-=headingHeight;
   contentX=x;
   }
   const x=contentX,location=String(row.location||''),locationRight=p.metadataPosition==='right',locationWidth=location?Math.min((right-x)*0.4,metadataStyle.type.widthOfTextAtSize(location,metadataStyle.size)):0,organization=!hasEmployer&&row.title?row.organization:'',orgLines=wrap(organization,right-x-(location&&locationRight?locationWidth+gap:0),organizationStyle.size,organizationStyle.type),locationLines=wrap(location,locationRight?locationWidth||width:right-x,metadataStyle.size,metadataStyle.type);
   const orgHeight=orgLines.length*organizationStyle.size*layout.lineHeight,locationHeight=locationLines.length*metadataStyle.size*layout.lineHeight,metaHeight=locationRight?Math.max(orgHeight,locationHeight):orgHeight+locationHeight;ensure(metaHeight+detailGap+(row.description?0:linkHeight));orgLines.forEach((line,index)=>draw(line,x,y-index*organizationStyle.size*layout.lineHeight,organizationStyle));locationLines.forEach((line,index)=>draw(line,locationRight?right-metadataStyle.type.widthOfTextAtSize(line,metadataStyle.size):x,y-index*metadataStyle.size*layout.lineHeight-(locationRight?0:orgHeight),metadataStyle));y-=metaHeight;
   if(row.description){y-=detailGap;paragraph(row.description,{x,maximum:right-x,trailing:linkHeight,...descriptionStyle});}
   const appliedSkills=section.id==='experience'?appliedSkillNames(cv,row,{presentation:p}):[];
   if(appliedSkills.length){y-=detailGap;paragraph(config.experienceSkills.label+': '+appliedSkills.join(' · '),{x,maximum:right-x,trailing:linkHeight,...metadataStyle});}
   if(href){y-=small;ensure(layout.iconSize+small);const asset=await icon(config.icons.external),x=right-layout.iconSize;if(asset)drawAsset(asset,{x,y:y-layout.iconSize/4,width:layout.iconSize,height:layout.iconSize});annotate(href,x,y,layout.iconSize,layout.iconSize);y-=layout.iconSize+small;}
   y-=entryGap;
  }
  finishSectionGuide(y+entryGap);sectionGuide=null;y-=sectionSpacing.after??0;
 }
 if(links.length&&p.linksPlacement==='footer')await inline(links,{align:p.linksPosition,direction:p.linksDirection,bottom:true,below:output.qrData&&p.qrPlacement==='footer'?qrHeight+footerGap:0});
 if(output.qrData&&p.qrPlacement==='footer'){ensure(qrHeight+footerGap);const x=p.qrPosition==='right'?right-qrWidth:p.qrPosition==='center'?(layout.width-qrWidth)/2:left;if(output.qrModules)drawQrGroup(x,bottom+qrHeight);else drawAsset(await image(output.qrData),{x,y:bottom,width:p.qrSize,height:p.qrSize});}
 return pdf.save();
}
