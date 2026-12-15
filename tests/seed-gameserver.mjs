// Prépare sur l’instance qa un script, une licence et un serveur 127.0.0.1 pour les essais sur serveurs réels.
// Écrit la clé de licence dans releases/qa-licence.env (dossier ignoré par git). Ne lancer que sur qa.
import assert from 'node:assert/strict'
import {createHmac,randomBytes} from 'node:crypto'
import {mkdirSync,writeFileSync} from 'node:fs'
const origin=process.env.APP_ORIGIN||''
assert(origin.includes(':3101'),'Instance qa requise (port 3101)')
function account(){
 let cookie=''
 return async (a,b={},file='',expected=200)=>{
 const headers={origin,'X-Shield':'1',cookie}
 let body=JSON.stringify(b)
 if(file){body=new FormData();body.set('payload',JSON.stringify(b));body.set('file',new Blob([file]),'example.lua')}
 else headers['Content-Type']='application/json'
 const res=await fetch(origin+'/api/'+a,{method:'POST',headers,body})
 if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
 const data=await res.json()
 assert.equal(res.status,expected,a+' '+res.status+' '+(data.error||''))
 return data
 }
}
const c=account(),admin=account()
const suffix=randomBytes(6).toString('hex')
await c('register',{email:suffix+'@example.org',password:randomBytes(16).toString('hex'),name:'Essai serveur'})
const buf=Buffer.alloc(8)
buf.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)))
const h=createHmac('sha1',Buffer.from(process.env.ADMIN_TOTP,'hex')).update(buf).digest()
const otp=String((h.readUInt32BE(h[19]&15)&0x7fffffff)%1000000).padStart(6,'0')
await admin('login',{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD,otp})
const {id}=await c('request',{kind:'Protection',name:'Essai serveur '+suffix,description:'Essai sur serveur réel',language:'Lua',platform:'nanos world',owned:true,version:'1.0.0',ip:'127.0.0.1',host:'Local'},'-- livrable de test\n')
await admin('deliver',{id},'-- livrable de test\n')
await admin('review',{id,status:'Terminée',version:'1.0.0',maxServers:2})
const {licenseId,scriptId}=(await c('detail',{id})).r
await admin('server',{licenseId,host:'Local',ip:'127.0.0.1',status:'Active'})
const {key}=await c('reveal',{id:licenseId})
mkdirSync('releases',{recursive:true})
writeFileSync('releases/qa-licence.env','PANDORA_LICENSE='+key+'\n')
writeFileSync('releases/qa-script.json',JSON.stringify({scriptId,licenseId,version:'1.0.0'},null,2)+'\n')
console.log('OK · script '+scriptId+' · licence '+licenseId+' · clé dans releases/qa-licence.env')
