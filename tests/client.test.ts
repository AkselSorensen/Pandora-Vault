import {test,expect} from 'vitest'
import {generateKeyPairSync,sign} from 'node:crypto'
import {challenge,checkTicket,ticket,validate} from '../client.mjs'
const key='k'.repeat(32)
const {publicKey,privateKey}=generateKeyPairSync('ed25519')
const pem=publicKey.export({type:'spki',format:'pem'}).toString()
function reply(overrides:Record<string,unknown>={},request=challenge(key,42,'1.0.0'),signer=privateKey){
 const payload=JSON.stringify({protocol:2,digest:request.digest,script:request.script,version:request.version,nonce:request.nonce,ip:'127.0.0.1',exp:Date.now()+30000,...overrides})
 return {reply:{payload,signature:sign(null,Buffer.from(payload),signer).toString('base64url')},request}
}
test('challenge produit une preuve HMAC stable pour la requête',()=>{
 const a=challenge(key,42,'1.0.0'),b=challenge(key,42,'1.0.0')
 expect(a.nonce).toHaveLength(48)
 expect(a.proof).toHaveLength(64)
 expect(a.nonce).not.toBe(b.nonce)
 expect(a.digest).toHaveLength(64)
})
test('un ticket valide est accepté',()=>{
 const {reply:r,request}=reply()
 expect(checkTicket(r,request,pem)).toBe(true)
})
test('un ticket modifié, expiré, trop long ou pour un autre nonce est refusé',()=>{
 const {reply:r,request}=reply()
 expect(checkTicket({...r,payload:r.payload.replace('"ip":"127.0.0.1"','"ip":"10.0.0.1"')},request,pem)).toBe(false)
 expect(checkTicket(r,{...request,nonce:'0'.repeat(48)},pem)).toBe(false)
 const expired=reply({exp:Date.now()-1000})
 expect(checkTicket(expired.reply,expired.request,pem)).toBe(false)
 const long=reply({exp:Date.now()+120000})
 expect(checkTicket(long.reply,long.request,pem)).toBe(false)
})
test('un ticket d’un autre protocole ou signé par une autre clé est refusé',()=>{
 const wrongProto=reply({protocol:1})
 expect(checkTicket(wrongProto.reply,wrongProto.request,pem)).toBe(false)
 const other=generateKeyPairSync('ed25519')
 const forged=reply({},undefined,other.privateKey)
 expect(checkTicket(forged.reply,forged.request,pem)).toBe(false)
})
test('une clé publique non Ed25519 ou une réponse vide est refusée',()=>{
 const rsa=generateKeyPairSync('rsa',{modulusLength:2048})
 const rsaPem=rsa.publicKey.export({type:'spki',format:'pem'}).toString()
 const {reply:r,request}=reply()
 expect(checkTicket(r,request,rsaPem)).toBe(false)
 expect(checkTicket({} as any,request,pem)).toBe(false)
})
test('une origine non HTTPS hors localhost ne déclenche aucune requête',async()=>{
 let called=false
 const realFetch=globalThis.fetch
 globalThis.fetch=(async()=>{called=true;return new Response('{}')}) as any
 try{
  expect(await ticket('http://exemple.org',key,42,'1.0.0',pem)).toBeNull()
  expect(await ticket('https://exemple.org/chemin',key,42,'1.0.0',pem)).toBeNull()
  expect(await validate('http://exemple.org',key,42,'1.0.0',pem)).toBe(false)
  expect(called).toBe(false)
 }finally{globalThis.fetch=realFetch}
})
test('une réponse HTTP en erreur donne un refus',async()=>{
 const realFetch=globalThis.fetch
 globalThis.fetch=(async()=>new Response('{}',{status:403})) as any
 try{
  expect(await ticket('http://127.0.0.1:3000',key,42,'1.0.0',pem)).toBeNull()
 }finally{globalThis.fetch=realFetch}
})
