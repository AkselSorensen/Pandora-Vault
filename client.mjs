import {randomBytes,verify,createHmac,createHash,createPublicKey} from 'node:crypto'
export const label='Sécurisé par Pandora Shield'
export function challenge(key,script,version){
 const nonce=randomBytes(24).toString('hex'),timestamp=Date.now()
 const digest=createHash('sha256').update(key).digest('hex')
 const proof=createHmac('sha256',key).update(JSON.stringify(['pandora-v2',digest,script,version,nonce,timestamp])).digest('hex')
 return {digest,script,version,nonce,timestamp,proof}
}
export function checkTicket(reply,request,pem){
 try{
 const pk=createPublicKey(pem)
 const {payload,signature}=reply
 if(pk.asymmetricKeyType!=='ed25519'||typeof payload!=='string'||!verify(null,Buffer.from(payload),pk,Buffer.from(signature,'base64url')))return false
 const d=JSON.parse(payload)
 return d.protocol===2&&['nonce','digest','script','version'].every(k=>d[k]===request[k])&&Number.isSafeInteger(d.exp)&&d.exp>Date.now()&&d.exp<=Date.now()+65000
 }catch{return false}
}
export async function ticket(origin,key,script,version,pem){
 try{
 const url=new URL(origin)
 if(url.origin!==origin||!(url.protocol==='https:'||['127.0.0.1','localhost','[::1]'].includes(url.hostname)))return null
 const request=challenge(key,script,version)
 const r=await fetch(origin+'/api/validate',{method:'POST',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify(request),signal:AbortSignal.timeout(6000)})
 if(!r.ok)return null
 const reply=await r.json()
 return checkTicket(reply,request,pem)?reply:null
 }catch{return null}
}
export async function validate(...args){return Boolean(await ticket(...args))}
