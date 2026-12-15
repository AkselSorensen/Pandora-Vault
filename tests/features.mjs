// Parcours d’intégration des nouvelles fonctions. Instance de test uniquement (schéma qa).
import assert from 'node:assert/strict'
import {createHash,createHmac,randomBytes} from 'node:crypto'
const origin=process.env.APP_ORIGIN||'http://localhost:3000'
assert(origin.includes(':3101'),'Instance qa requise (port 3101)')
function account(){
 let cookie=''
 return async (a,b={},file='',expected=200)=>{
 const headers={origin,'X-Shield':'1',cookie}
 let body=JSON.stringify(b)
 if(file){body=new FormData();body.set('payload',JSON.stringify(b));body.set('file',new Blob([file]),'example.js')}
 else headers['Content-Type']='application/json'
 const res=await fetch(origin+'/api/'+a,{method:'POST',headers,body})
 if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
 const data=await res.json()
 assert.equal(res.status,expected,a+' '+res.status+' '+(data.error||''))
 return data
 }
}
const c=account(),admin=account()
const suffix=randomBytes(8).toString('hex')
const creds={email:suffix+'@example.org',password:randomBytes(16).toString('hex'),name:'Client Fonctions'}
await c('register',creds)
const buf=Buffer.alloc(8)
buf.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)))
const h=createHmac('sha1',Buffer.from(process.env.ADMIN_TOTP,'hex')).update(buf).digest()
const otp=String((h.readUInt32BE(h[19]&15)&0x7fffffff)%1000000).padStart(6,'0')
await admin('login',{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD,otp})
const name='Fonctions '+suffix, version='1.0.0'
const {id}=await c('request',{kind:'Protection',name,description:'Test fonctions',language:'JS',platform:'Node',owned:true,version,ip:'127.0.0.1',host:'Serveur'},'source')
await admin('deliver',{id},'livrable-fonctions')
await admin('review',{id,status:'Terminée',version,maxServers:5})
const detail=await c('detail',{id})
const {licenseId,scriptId}=detail.r

// 1. Import en lot des adresses IP : une demande par adresse
const bulk=await c('request',{kind:'Ajout IP',licenseId,ips:['192.0.2.10','192.0.2.11','192.0.2.12'],description:'Trois serveurs'})
assert.equal(bulk.ids.length,3)
const reqs=(await c('state')).requests.filter(r=>r.kind==='Ajout IP')
assert.ok(bulk.ids.every(x=>reqs.some(r=>r.id===x)),'demandes en lot absentes')
await c('request',{kind:'Ajout IP',licenseId,ips:['192.0.2.10','192.0.2.10'],description:'Doublons'},'',400)
await c('request',{kind:'Ajout IP',licenseId,ips:Array.from({length:21},(_,i)=>'192.0.3.'+i),description:'Trop'},'',400)

// 2. Alerte d’expiration : rappel unique dans les 14 jours
const soon=new Date(Date.now()+5*86400000).toISOString().slice(0,10)
await admin('license',{id:licenseId,maxServers:5,status:'Active',expiresAt:soon})
const notices1=(await c('state')).notifications.filter(n=>n.body==='Licence expire bientôt · #'+licenseId)
assert.equal(notices1.length,1,'rappel d’expiration attendu une fois')
const notices2=(await c('state')).notifications.filter(n=>n.body==='Licence expire bientôt · #'+licenseId)
assert.equal(notices2.length,1,'rappel d’expiration dupliqué')

// 3. Alerte administrateur après refus répétés
const {key}=await c('reveal',{id:licenseId})
const digest=createHash('sha256').update(key).digest('hex')
for(let i=0;i<5;i++){
 await fetch(origin+'/api/validate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({digest,script:scriptId,version,nonce:randomBytes(24).toString('hex'),timestamp:Date.now(),proof:randomBytes(32).toString('hex')})})
}
const alerts=(await admin('state')).notifications.filter(n=>n.body==='Refus répétés · licence #'+licenseId)
assert.equal(alerts.length,1,'alerte de refus répétés attendue')

// 4. Journal : le résumé est exposé à l’administration
const logs=(await admin('state')).logs.filter(l=>l.licenseId===licenseId&&l.reason!=='OK')
assert.ok(logs.length>=5,'refus journalisés')

// 5. Statut public et exemple de certificat
const status=await fetch(origin+'/statut')
assert.equal(status.status,200)
const statusText=await status.text()
assert.ok(statusText.includes('Base de données'))
assert.ok(statusText.includes('Opérationnel'))
const example=await fetch(origin+'/exemple-certificat.pdf')
assert.equal(example.status,200)
assert.equal((await example.arrayBuffer()).byteLength>1000,true)
console.log('OK · import en lot, rappel d’expiration, alerte de refus, journal, statut, exemple')
