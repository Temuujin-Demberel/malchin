import {scryptAsync} from '@noble/hashes/scrypt.js';
import {bytesToHex,hexToBytes,utf8ToBytes} from '@noble/hashes/utils.js';
const params={N:16384,r:8,p:5,dkLen:32,maxmem:32*1024*1024};
export const randomToken=()=>bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
export const tokenHash=async token=>bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256',utf8ToBytes(token))));
export async function hashPassword(password){const salt=crypto.getRandomValues(new Uint8Array(16));return ['scrypt',16384,8,5,bytesToHex(salt),bytesToHex(await scryptAsync(utf8ToBytes(password),salt,params))].join('$')}
export async function verifyPassword(password,encoded){
 const [algorithm,n,r,p,salt,expected]=(encoded||'scrypt$16384$8$5$00000000000000000000000000000000$'+'0'.repeat(64)).split('$');
 if(algorithm!=='scrypt'||n!=='16384'||r!=='8'||p!=='5')return false;
 const actual=await scryptAsync(utf8ToBytes(password),hexToBytes(salt),params),other=hexToBytes(expected);
 let mismatch=actual.length^other.length;for(let i=0;i<actual.length;i++)mismatch|=actual[i]^other[i];return mismatch===0;
}
