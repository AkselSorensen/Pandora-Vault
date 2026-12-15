import {createHmac,randomBytes,createCipheriv,createDecipheriv,createHash,createPrivateKey,createPublicKey,sign} from 'node:crypto'
import {isIP} from 'node:net'
export function ipOf(s:string){
 s=String(s).trim().replace(/^::ffff:(?=\d+\.)/i,'')
 if(!isIP(s)||s.includes('%'))throw Error('IP invalide')
 return isIP(s)===6?new URL('http://['+s+']/').hostname.slice(1,-1):s
}
export function decision(l:any,id:number,v:string,allowed:boolean){
 if(!l||l.scriptId!==id||l.version!==v)return 'Script ou version incorrecte'
 if(l.status!=='Active')return l.status
 if(l.expiresAt&&+new Date(l.expiresAt)<=Date.now())return 'Expirée'
 return allowed?'OK':'IP refusée'
}
export function otp(hex:string,t=Date.now()){
 const b=Buffer.alloc(8)
 b.writeBigUInt64BE(BigInt(Math.floor(t/30000)))
 const h=createHmac('sha1',Buffer.from(hex,'hex')).update(b).digest()
 return String((h.readUInt32BE(h[19]&15)&0x7fffffff)%1000000).padStart(6,'0')
}
const master=()=>Buffer.from(process.env.MASTER_KEY!,'hex')
export const hash=(b:string|Uint8Array)=>createHash('sha256').update(b).digest('hex')
export function seal(b:Buffer){
 const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',master(),iv)
 return Buffer.concat([iv,c.update(b),c.final(),c.getAuthTag()])
}
export function unseal(b:Uint8Array){
 const d=createDecipheriv('aes-256-gcm',master(),b.slice(0,12))
 d.setAuthTag(b.slice(-16))
 return Buffer.concat([d.update(b.slice(12,-16)),d.final()])
}
const pem=()=>createPrivateKey({format:'der',type:'pkcs8',key:Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),createHmac('sha256',master()).update('sign').digest()])})
export const signature=(s:string)=>sign(null,Buffer.from(s),pem()).toString('base64url')
export const publicKey=()=>createPublicKey(pem()).export({type:'spki',format:'pem'})
