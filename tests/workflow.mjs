import assert from 'node:assert/strict'
import {createHmac,randomBytes} from 'node:crypto'
import {validate} from '../client.mjs'
const origin=process.env.APP_ORIGIN||'http://localhost:3000'
function account(){
 let cookie=''
 return async (a,b={},file='',expected=200)=>{
 const headers={origin,'X-Shield':'1',cookie}
 let body=JSON.stringify(b)
 if(file){
 body=new FormData()
 body.set('payload',JSON.stringify(b))
 body.set('file',new Blob([file]),'example.js')
 }else headers['Content-Type']='application/json'
 const res=await fetch(origin+'/api/'+a,{method:'POST',headers,body})
 if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
 const data=await res.json()
 assert.equal(res.status,expected,a+' '+res.status+' '+(data.error||''))
 return data
 }
}
const c=account(),other=account(),admin=account()
const suffix=randomBytes(8).toString('hex')
const creds={email:suffix+'@example.org',password:randomBytes(16).toString('hex'),name:'Aksel Test'}
await c('register',creds)
await other('register',{...creds,email:'b'+creds.email})
const buf=Buffer.alloc(8)
buf.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)))
const h=createHmac('sha1',Buffer.from(process.env.ADMIN_TOTP,'hex')).update(buf).digest()
const otp=String((h.readUInt32BE(h[19]&15)&0x7fffffff)%1000000).padStart(6,'0')
await admin('login',{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD,otp})
const ip='127.0.0.1',host='Serveur',version='1.0',name='Inventory'
const {id}=await c('request',{kind:'Protection',name,description:'Message confidentiel',language:'JS',platform:'Node',owned:true,version,ip,host},'source')
await other('detail',{id},'',404)
await c('review',{id,status:'Terminée'},'',403)
await admin('message',{id,internal:true,body:'privé'})
assert.equal((await c('detail',{id})).messages.length,2)
assert((await admin('detail',{id})).messages.some(m=>m.body==='Message confidentiel'))
assert((await admin('state')).notifications.some(n=>n.requestId===id))
const review={id,status:'Terminée',version,maxServers:2}
await admin('review',review,'',400)
await admin('deliver',{id},'livrable')
await admin('check',{id})
assert.equal((await c('detail',{id})).files.length,1)
await admin('review',review)
const detail=await c('detail',{id})
assert.equal(detail.files.length,2)
const {licenseId,scriptId}=detail.r
const {key}=await c('reveal',{id:licenseId})
await other('reveal',{id:licenseId},'',404)
const {publicKey}=await (await fetch(origin+'/api/public-key')).json()
const valid=(k,v=version)=>validate(origin,k,scriptId,v,publicKey)
assert(!await valid(key))
assert.equal((await c('state')).servers.length,0)
await c('server',{licenseId,host,ip,status:'Active'},'',403)
await admin('server',{licenseId,host,ip,status:'Active'})
assert(await valid(key))
assert(!await valid(key,'invalid'))
await admin('rotate',{id:licenseId})
assert(!await valid(key))
const next=(await c('reveal',{id:licenseId})).key
assert(await valid(next))
const entryId=(await c('state')).servers[0].id
const change=await c('request',{kind:'Modification IP',description:'Changement de serveur',entryId,licenseId,host,ip:'192.0.2.1'})
assert(await valid(next))
await admin('review',{...review,id:change.id})
assert(!await valid(next))
const add=await c('request',{kind:'Ajout IP',description:'Changement de serveur',licenseId,host,ip})
await admin('review',{...review,id:add.id})
assert(await valid(next))
await (await import('./bridge.mjs')).testBridge({origin,key:next,scriptId,version,publicKey,revoke:()=>admin('license',{id:licenseId,maxServers:2,status:'Révoquée'})})
assert(!await valid(next))
await c('logout')
await c('state',{},'',401)
await c('login',creds)
assert.equal((await c('state')).scripts[0].name,name)
console.log('OK · comptes, accès, messages, dépôt, publication, validation, version, rotation, IP, révocation, reconnexion')

await admin('product',{name:'Core '+suffix,language:'Lua',description:'Produit de test'})
const productId=(await c('state')).products.find(p=>p.name==='Core '+suffix).id
const activation=await c('request',{kind:'Activation',productId,reference:suffix,host,ip})
await admin('deliver',{id:activation.id},'activation')
await admin('review',{...review,id:activation.id})
const activated=(await c('detail',{id:activation.id})).r
assert(!(await c('state')).servers.some(s=>s.licenseId===activated.licenseId))
await admin('server',{licenseId:activated.licenseId,host,ip,status:'Active'})
const update=await c('request',{kind:'Mise à jour',version:'2.0',licenseId:activated.licenseId,owned:true,language:'Lua',platform:'Test'},'v2')
await admin('deliver',{id:update.id},'version 2')
await admin('review',{...review,id:update.id,version:'2.0'})
const k=(await c('reveal',{id:activated.licenseId})).key
assert(await validate(origin,k,activated.scriptId,'2.0',publicKey))
assert(!await validate(origin,k,activated.scriptId,version,publicKey))
console.log('OK · catalogue, activation, remplacement de version')