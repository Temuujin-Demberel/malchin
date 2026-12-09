import {fail} from '../../../shared/server/validation.js';
export const MAX_PHOTO_BYTES=5*1024*1024;
// Browser normalizes JPEG/PNG/WebP to JPEG. Direct API clients must also provide
// a bounded JPEG container. Strip APP/COM metadata, including EXIF/GPS, on the server.
export function sanitizeJPEG(bytes){
 const bad=()=>fail(415,'invalid_photo');
 if(bytes.length<16||bytes[0]!==255||bytes[1]!==216)bad();
 let offset=2,frame=false,scan=false,entropy=0;const parts=[bytes.subarray(0,2)];
 while(offset<bytes.length){
  const start=offset;if(bytes[offset++]!==255)bad();while(bytes[offset]===255)offset++;
  const marker=bytes[offset++];
  if(marker===217){if(!frame||!scan||!entropy||offset!==bytes.length)bad();parts.push(bytes.subarray(start,offset));const output=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const part of parts){output.set(part,at);at+=part.length}return output}
  if(!marker||marker===216||marker===1||(marker>=208&&marker<=215)||offset+2>bytes.length)bad();
  const length=bytes[offset]*256+bytes[offset+1],end=offset+length;if(length<2||end>bytes.length)bad();
  if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){
   if(![192,194].includes(marker)||frame||length<11||bytes[offset+2]!==8)bad();
   const height=bytes[offset+3]*256+bytes[offset+4],width=bytes[offset+5]*256+bytes[offset+6],components=bytes[offset+7];
   if(!width||!height||width>4096||height>4096||width*height>16777216||![1,3].includes(components)||length!==8+3*components)bad();frame=true;
  }
  if(!(marker>=224&&marker<=239)&&marker!==254)parts.push(bytes.subarray(start,end));
  offset=end;
  if(marker===218){
   if(!frame||length<6)bad();scan=true;const scanStart=offset;
   while(offset<bytes.length){if(bytes[offset]!==255){offset++;entropy++;continue}let next=offset+1;while(bytes[next]===255)next++;if(bytes[next]===0||(bytes[next]>=208&&bytes[next]<=215)){offset=next+1;continue}break}
   parts.push(bytes.subarray(scanStart,offset));
  }
 }
 bad();
}
export async function readPhoto(request){
 if(request.headers.get('Content-Type')?.split(';')[0]!=='image/jpeg')fail(415,'invalid_photo');
 if(Number(request.headers.get('Content-Length'))>MAX_PHOTO_BYTES)fail(413,'photo_too_large');
 const reader=request.body?.getReader();if(!reader)fail(400,'invalid_photo');const chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX_PHOTO_BYTES){await reader.cancel();fail(413,'photo_too_large')}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}return sanitizeJPEG(bytes);
}
