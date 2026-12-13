import QRCode from 'qrcode';
export async function prepareProfileQr(url,color='#000000'){
 if(!/^#[a-f0-9]{6}$/i.test(color))throw Error('Choose a valid QR code colour.');
 const channels=color.slice(1).match(/../g).map(value=>parseInt(value,16)/255).map(value=>value<=0.04045?value/12.92:((value+0.055)/1.055)**2.4),luminance=channels[0]*0.2126+channels[1]*0.7152+channels[2]*0.0722;
 if(1.05/(luminance+0.05)<4.5)throw Error('Choose a darker QR code colour so it remains readable on white.');
 const matrix=QRCode.create(url,{errorCorrectionLevel:'M'}).modules;
 return {qrData:await QRCode.toDataURL(url,{margin:4,width:512,color:{dark:color,light:'#ffffff'}}),qrModules:{size:matrix.size,data:Array.from(matrix.data)}};
}
