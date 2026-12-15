import fs from 'node:fs'
// Scénario d'attestation sur une instance de test (schéma qa uniquement).
// Usage : node --env-file=.env tests/attestation.mjs   (APP_ORIGIN doit pointer sur l'instance qa)
import assert from 'node:assert/strict'
import {createHash,createHmac,randomBytes} from 'node:crypto'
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
const sha=s=>createHash('sha256').update(s).digest('hex')
const c=account(),admin=account(),other=account()
const suffix=randomBytes(8).toString('hex')
const creds={email:suffix+'@example.org',password:randomBytes(16).toString('hex'),name:'Client Attestation'}
await c('register',creds)
await other('register',{...creds,email:'o'+creds.email})
const buf=Buffer.alloc(8)
buf.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)))
const h=createHmac('sha1',Buffer.from(process.env.ADMIN_TOTP,'hex')).update(buf).digest()
const otp=String((h.readUInt32BE(h[19]&15)&0x7fffffff)%1000000).padStart(6,'0')
await admin('login',{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD,otp})

const version='1.0.0',name='Attest '+suffix,host='Serveur',ip='127.0.0.1'
const {id}=await c('request',{kind:'Protection',name,description:'Test certificat',language:'JS',platform:'Node',owned:true,version,ip,host},'source')
await admin('deliver',{id},'livrable-attest')
const zip=sha('livrable-attest')
const manifestSha256=sha('manifest-'+suffix)
const review={id,status:'Terminée',version,maxServers:2}
await admin('check',{id})
await admin('review',review)

const ids=['signed-manifest','file-hashes','no-secrets-in-zip','start-authorized','refuse-unauthorized-ip','refuse-revoked-license','refuse-wrong-version','refuse-tampered-file','refuse-expired-ticket','functions-stopped-on-disable','kimetsu-screen']
const check=(id,fileSha256=zip,result='Réussi')=>({id,result,testedAt:'2026-12-15T10:00:00Z',environment:'isolé-qa',engineVersion:'nanos-1.0',verifier:'V1',evidenceRef:'preuve-'+id,fileSha256})
const all=()=>ids.map(i=>check(i))

// Non-admin et contrôles incomplets refusés
await c('attest',{id,engine:'nanos',manifestSha256,checks:all()},'',403)
await admin('attest',{id,engine:'nanos',manifestSha256,checks:all().slice(1)},'',409)
await admin('attest',{id,engine:'nanos',manifestSha256,checks:all().map((x,i)=>i===2?{...x,result:'Non testé'}:x)},'',409)
await admin('attest',{id,engine:'nanos',manifestSha256,checks:all().map((x,i)=>i===3?{...x,fileSha256:sha('autre')}:x)},'',409)
await admin('attest',{id,engine:'gmod',manifestSha256:'zz',checks:all()},'',400)
await admin('attest',{id,engine:'nanos',manifestSha256,checks:[{id:'signed-manifest',result:'Peut-être'}]},'',400)

// Émission valide, puis doublon refusé
const {publicId}=await admin('attest',{id,engine:'nanos',manifestSha256,checks:all()})
assert.match(publicId,/^[A-Za-z0-9_-]{24,40}$/)
await admin('attest',{id,engine:'nanos',manifestSha256,checks:all()},'',409)

// Vérification publique (sans session)
const verify=(body,expected=200)=>account()('verify',body,'',expected)
const v=await verify({publicId,zipSha256:zip})
assert.equal(v.verdict,'valide')
assert.equal(v.fileMatch,true)
assert.equal(v.engine,'nanos')
assert.equal(v.checks.length,11)
const text=JSON.stringify(v)
assert(!text.includes(creds.email)&&!text.includes(name)&&!text.includes('preuve-'),'fuite de données dans la vérification')
assert.equal((await verify({publicId,zipSha256:sha('modifie')})).verdict,'fichier différent')
assert.equal((await verify({publicId,zipSha256:sha('modifie')})).fileMatch,false)
assert.equal((await verify({publicId:'A'.repeat(30)})).verdict,'inconnu')
await verify({publicId:'pas valide'},400)

// Remplacement même version : nouveau livrable, nouvelle attestation, ancienne marquée « remplacé »
const zip2=sha('livrable-v2')
await admin('replace',{id},'livrable-v2')
const {publicId:publicId2}=await admin('attest',{id,engine:'nanos',manifestSha256,checks:ids.map(i=>check(i,zip2))})
assert.notEqual(publicId2,publicId)
assert.equal((await verify({publicId,zipSha256:zip})).verdict,'remplacé')
assert.equal((await verify({publicId:publicId2,zipSha256:zip2})).verdict,'valide')
// Révocation journalisée : le statut passe à « révoqué »
await admin('attestation-revoke',{id:publicId,status:'Licence révoquée pour test'})
assert.equal((await verify({publicId,zipSha256:zip})).verdict,'révoqué')

// Le statut « remplacé » (second certificat sur même version avec un autre ZIP) n'est pas couvert ici.
// Certificats : PDF et JSON signé, réservés au propriétaire et à l’administration
async function login(email,password,code){
 const res=await fetch(origin+'/api/login',{method:'POST',headers:{origin,'X-Shield':'1','Content-Type':'application/json'},body:JSON.stringify({email,password,otp:code})})
 assert.equal(res.status,200,'login '+email)
 return res.headers.get('set-cookie').split(';')[0]
}
const clientCookie=await login(creds.email,creds.password)
const otherCookie=await login('o'+creds.email,creds.password)
const adminCookie=await login(process.env.ADMIN_EMAIL,process.env.ADMIN_PASSWORD,otp)
const pdfRes=await fetch(origin+'/api/certificate?id='+publicId2+'&format=pdf',{headers:{cookie:clientCookie}})
assert.equal(pdfRes.status,200)
assert.match(pdfRes.headers.get('content-type'),/application\/pdf/)
assert.equal((await pdfRes.arrayBuffer()).byteLength>1000,true)
const jsonRes=await fetch(origin+'/api/certificate?id='+publicId2+'&format=json',{headers:{cookie:adminCookie}})
assert.equal(jsonRes.status,200)
const cert=await jsonRes.json()
assert.equal(cert.body.publicId,publicId2)
assert.match(cert.publicKey,/BEGIN PUBLIC KEY/)
assert.equal((await fetch(origin+'/api/certificate?id='+publicId2+'&format=pdf',{headers:{cookie:otherCookie}})).status,403)
const detail=await c('detail',{id})
assert(detail.attestations.some(x=>x.publicId===publicId2),'attestation absente du détail')
const state=await c('state')
assert(state.attestations.some(x=>x.publicId===publicId2),'attestation absente de l’état client')
if(process.env.QA_CREDS_FILE){fs.writeFileSync(process.env.QA_CREDS_FILE,JSON.stringify({email:creds.email,password:creds.password,publicId:publicId2}))}
console.log('OK · émission, contrôles obligatoires, doublons, vérification publique, révocation')
