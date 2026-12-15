// Intégration du lot 2 : exports, sessions, métriques, chiffres publics, badge. Instance qa uniquement.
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
 if(a==='csv'||a==='export'){assert.equal(res.status,expected,a+' '+res.status);return res.status===200?await res.text():null}
 const data=await res.json()
 assert.equal(res.status,expected,a+' '+res.status+' '+(data.error||''))
 return data
 }
 f.cookie=()=>cookie
 return f
}
const c=account(),admin=account()
const suffix=randomBytes(8).toString('hex')
const creds={email:suffix+'@example.org',password:randomBytes(16).toString('hex'),name:'Client Lot 2'}
await c('register',creds)
const buf=Buffer.alloc(8)
buf.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)))
const h=createHmac('sha1',Buffer.from(process.env.ADMIN_TOTP,'hex')).update(buf).digest()
const otp=String((h.readUInt32BE(h[19]&15)&0x7fffffff)%1000000).padStart(6,'0')
await admin('login',{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD,otp})
const version='1.0.0'
const {id}=await c('request',{kind:'Protection',name:'Lot2 '+suffix,description:'Lot 2',language:'JS',platform:'Node',owned:true,version,ip:'127.0.0.1',host:'Serveur'},'source')
const payload='livrable-lot2-'+suffix
await admin('deliver',{id},payload)
await admin('review',{id,status:'Terminée',version,maxServers:5})
const {licenseId}=(await c('detail',{id})).r

// 1. Export JSON : données du client, sans secret ni empreinte de clé
const exported=JSON.parse(await c('export',{},'',200))
assert.ok(exported.requests.some(r=>r.id===id),'demande absente de l’export')
assert.ok(exported.licenses.length>=1)
const raw=JSON.stringify(exported)
assert.ok(!raw.includes('"secret"')&&!raw.includes('"digest"'),'secret ou empreinte exposé dans l’export')
assert.ok(exported.licenses.every(l=>!l.key||l.key.includes('••••')),'clé non masquée dans l’export')

// 2. Export CSV : client et administration
const csvLic=await c('csv',{type:'licences'},'',200)
assert.ok(csvLic.startsWith('"id"'),'en-tête CSV attendu')
assert.ok(csvLic.includes('"statut"'))
await c('csv',{type:'journaux'},'',403)
const csvJournal=await admin('csv',{type:'journaux'},'',200)
assert.ok(csvJournal.includes('"resultat"'))

// 3. Sessions : la session courante est marquée, une autre session peut être fermée
const second=account()
await second('login',{email:creds.email,password:creds.password})
const before=(await c('sessions')).sessions
assert.equal(before.filter(s=>s.current).length,1,'une seule session courante attendue')
const other=before.find(s=>!s.current)
assert.ok(other,'autre session attendue')
await c('session-revoke',{id:other.id})
const after=(await c('sessions')).sessions
assert.equal(after.length,before.length-1,'session non fermée')

// 4. Métriques administrateur : refusées au client, complètes pour l’administration
await c('metrics',{},'',403)
const m=await admin('metrics')
assert.ok(Array.isArray(m.requestsByStatus))
assert.equal(typeof m.requestsLastWeek,'number')
assert.equal(typeof m.licencesExpiringIn30Days,'number')
assert.equal(typeof m.refusalsLastWeek,'number')

// 5. Chiffres publics : agrégés, sans IP ni nom
const stats=await (await fetch(origin+'/public-stats')).json()
assert.equal(typeof stats.licencesActives,'number')
assert.equal(typeof stats.serveursAutorises,'number')
assert.ok(!JSON.stringify(stats).includes('ip'),'IP exposée')

// 6. Badge : vert seulement pour une attestation valide
const bad=await (await fetch(origin+'/badge/abcdefghijklmnopqrstuvwx.svg')).text()
assert.ok(bad.includes('non vérifié'))
const badId=await (await fetch(origin+'/badge/nope.svg')).text()
assert.ok(badId.includes('identifiant invalide'))
const zip=createHash('sha256').update(payload).digest('hex')
const checks=['signed-manifest','file-hashes','no-secrets-in-zip','start-authorized','refuse-unauthorized-ip','refuse-revoked-license','refuse-wrong-version','refuse-tampered-file','refuse-expired-ticket','functions-stopped-on-disable','kimetsu-screen'].map(i=>({id:i,result:'Réussi',testedAt:'2026-12-15T00:00:00Z',environment:'isolé-qa',engineVersion:'nanos-1.0',verifier:'V1',evidenceRef:'preuve-'+i,fileSha256:zip}))
const {publicId}=await admin('attest',{id,engine:'nanos',manifestSha256:createHash('sha256').update('m').digest('hex'),checks})
const good=await (await fetch(origin+'/badge/'+publicId+'.svg')).text()
assert.ok(good.includes('attestation valide'),'badge valide attendu')
await admin('attestation-revoke',{id:publicId,status:'Test de révocation du badge'})
const revoked=await (await fetch(origin+'/badge/'+publicId+'.svg')).text()
assert.ok(revoked.includes('non vérifié'),'badge révoqué attendu gris')
console.log('OK · exports JSON et CSV, sessions, métriques, chiffres publics, badge')
