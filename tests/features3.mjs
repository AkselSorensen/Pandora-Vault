// Intégration du lot 3 : révocation visible, dossier PDF, versions. Instance qa uniquement.
import assert from 'node:assert/strict'
import {createHash,createHmac,randomBytes} from 'node:crypto'
const origin=process.env.APP_ORIGIN||'http://localhost:3000'
assert(origin.includes(':3101'),'Instance qa requise (port 3101)')
function account(){
 let cookie=''
 const f=async(a,b={},file='',expected=200)=>{
 const headers={origin,'X-Shield':'1',cookie}
 let body=JSON.stringify(b)
 if(file){body=new FormData();body.set('payload',JSON.stringify(b));body.set('file',new Blob([file]),'livrable.zip')}
 else headers['Content-Type']='application/json'
 const res=await fetch(origin+'/api/'+a,{method:'POST',headers,body})
 if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
 const data=await res.json()
 assert.equal(res.status,expected,a+' '+res.status+' '+(data.error||''))
 return data
 }
 f.cookie=()=>cookie
 return f
}
const c=account(),admin=account()
const suffix=randomBytes(8).toString('hex')
const creds={email:suffix+'@example.org',password:randomBytes(16).toString('hex'),name:'Client Lot 3'}
await c('register',creds)
const buf=Buffer.alloc(8)
buf.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)))
const h=createHmac('sha1',Buffer.from(process.env.ADMIN_TOTP,'hex')).update(buf).digest()
const otp=String((h.readUInt32BE(h[19]&15)&0x7fffffff)%1000000).padStart(6,'0')
await admin('login',{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD,otp})
const version='1.0.0'
const payload='livrable-lot3-'+suffix
const {id}=await c('request',{kind:'Protection',name:'Lot3 '+suffix,description:'Lot 3',language:'JS',platform:'Node',owned:true,version,ip:'127.0.0.1',host:'Serveur'},'source')
await admin('deliver',{id},payload)
await admin('review',{id,status:'Terminée',version,maxServers:5})
await admin('message',{id,internal:true,body:'note interne lot 3'})

// 1. Dossier PDF pour le client et pour l’administration
const pdfClient=await fetch(origin+'/api/dossier',{method:'POST',headers:{origin,'X-Shield':'1','Content-Type':'application/json',cookie:c.cookie()},body:JSON.stringify({id})})
assert.equal(pdfClient.status,200)
assert.match(pdfClient.headers.get('content-type'),/application\/pdf/)
assert.equal((await pdfClient.arrayBuffer()).byteLength>1000,true)
const pdfAdmin=await fetch(origin+'/api/dossier',{method:'POST',headers:{origin,'X-Shield':'1','Content-Type':'application/json',cookie:admin.cookie()},body:JSON.stringify({id})})
assert.equal(pdfAdmin.status,200)
const other=account()
await other('register',{...creds,email:'x'+creds.email})
const forbidden=await fetch(origin+'/api/dossier',{method:'POST',headers:{origin,'X-Shield':'1','Content-Type':'application/json',cookie:other.cookie()},body:JSON.stringify({id})})
assert.equal(forbidden.status,404,'dossier d’un autre client doit être introuvable')

// 2. Révocation visible dans le détail de la demande
const checks=['signed-manifest','file-hashes','no-secrets-in-zip','start-authorized','refuse-unauthorized-ip','refuse-revoked-license','refuse-wrong-version','refuse-tampered-file','refuse-expired-ticket','functions-stopped-on-disable','kimetsu-screen'].map(i=>({id:i,result:'Réussi',testedAt:'2026-12-15T00:00:00Z',environment:'isolé-qa',engineVersion:'nanos-1.0',verifier:'V1',evidenceRef:'preuve-'+i,fileSha256:createHash('sha256').update(payload).digest('hex')}))
const {publicId}=await admin('attest',{id,engine:'nanos',manifestSha256:createHash('sha256').update('m').digest('hex'),checks})
let det=await admin('detail',{id})
assert.equal(det.attestations.find(x=>x.publicId===publicId).revoked,false)
await admin('attestation-revoke',{id:publicId,status:'Compromission simulée'})
det=await admin('detail',{id})
assert.equal(det.attestations.find(x=>x.publicId===publicId).revoked,true,'révocation attendue dans le détail')
det=await c('detail',{id})
assert.equal(det.attestations.find(x=>x.publicId===publicId).revoked,true,'révocation attendue côté client')

// 3. Versions publiées visibles côté client
const st=await c('state')
assert.ok(st.versions.some(v=>v.scriptId===st.requests.find(r=>r.id===id).scriptId&&v.version===version),'version publiée attendue')
console.log('OK · dossier PDF (client, administration, refus d’un autre client), révocation visible, versions')
