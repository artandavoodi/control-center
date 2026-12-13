import QRCode from 'qrcode';
import config from '../../../../data/control-center/cv.json' with {type:'json'};
export function profileQrColourError(color){
 if(!/^#[a-f0-9]{6}$/i.test(color))return 'Choose a valid QR code colour.';
 const channels=color.slice(1).match(/../g).map(value=>parseInt(value,16)/255).map(value=>value<=0.04045?value/12.92:((value+0.055)/1.055)**2.4),luminance=channels[0]*0.2126+channels[1]*0.7152+channels[2]*0.0722;
 return 1.05/(luminance+0.05)<4.5?'Choose a darker QR code colour so it remains readable on white.':'';
}
export async function prepareProfileQr(url,color='#000000',size=config.presentation.scales.find(field=>field.id==='qrSize').default){
 const error=profileQrColourError(color);if(error)throw Error(error);
 const matrix=QRCode.create(url,{errorCorrectionLevel:'M'}).modules;
 const minimum=Math.max(config.pdfLayout.qrMinimumSize,Math.ceil((matrix.size+8)*config.pdfLayout.qrModuleDots*72/config.pdfLayout.qrPrintDpi/4)*4);
 if(size<minimum)throw Error('This link needs a QR code of at least '+minimum+' pt for printing.');
 return {qrData:await QRCode.toDataURL(url,{margin:4,width:512,color:{dark:color,light:'#ffffff'}}),qrModules:{size:matrix.size,data:Array.from(matrix.data)}};
}
