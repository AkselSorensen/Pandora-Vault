import {PrismaClient} from '@prisma/client'
import {randomBytes, scryptSync, timingSafeEqual, createHmac} from 'node:crypto'
import {hash,ipOf,otp,decision,seal,unseal,signature,publicKey} from '../security'
import {type Check,canonical,checkArtifact,issueAttestation,attestationPublicKey} from '../attestation'
import {certificatePdf} from '../certificate'
import {dossierPdf} from '../dossier'
const db=new PrismaClient()
async function attestationsOf(rid:number){
 const rows=await db.attestation.findMany({where:{requestId:rid},select:{publicId:true,createdAt:true,zipSha256:true},orderBy:{id:'asc'}})
 const revoked=new Set((await db.audit.findMany({where:{action:'attestation-revoke',target:{in:rows.map(x=>x.publicId)}},select:{target:true}})).map(x=>x.target))
 return rows.map(x=>({...x,revoked:revoked.has(x.publicId)}))
}
const CHECK_RESULTS=['Réussi','Échoué','Non testé']
const text=(v:unknown,max:number)=>{requireThat(typeof v==='string'&&v.length<=max&&!v.includes('\0'),'Contrôle invalide');return v as string}
function parseCheck(c:any):Check{
 requireThat(c&&typeof c==='object'&&CHECK_RESULTS.includes(c.result),'Contrôle invalide')
 return {id:text(c.id,80),result:c.result,testedAt:text(c.testedAt,40),environment:text(c.environment,120),engineVersion:text(c.engineVersion,80),verifier:text(c.verifier,120),evidenceRef:text(c.evidenceRef,200),fileSha256:text(c.fileSha256,64)}
}
// Vérification publique : n'expose ni le client, ni le nom du projet, ni les preuves internes.
async function verifyPublic(publicId:string,zip:string|null){
 try{
 const row=await db.attestation.findUnique({where:{publicId}})
 if(!row)return {verdict:'inconnu'}
 const doc={body:JSON.parse(row.body),signature:row.signature}
 const revoked=!!(await db.audit.findFirst({where:{action:'attestation-revoke',target:publicId}}))
 const later=(await db.attestation.findMany({where:{scriptId:row.scriptId,createdAt:{gt:row.createdAt}}})).some(x=>JSON.parse(x.body).scriptVersion===doc.body.scriptVersion)
 const verdict=checkArtifact(doc,attestationPublicKey(process.env.MASTER_KEY!),zip??doc.body.zipSha256,revoked)
 return {
 verdict:verdict==='valide'&&later?'remplacé':verdict,
 fileMatch:zip?zip===doc.body.zipSha256:null,
 publicId,
 scriptVersion:doc.body.scriptVersion,
 engine:doc.body.engine,
 issuedAt:doc.body.issuedAt,
 keyId:doc.body.keyId,
 checks:doc.body.checks.map((c:Check)=>({id:c.id,result:c.result}))
 }
 }catch{
 return {verdict:'indisponible'}
 }
}
const random=()=>randomBytes(32).toString('hex')
const rates=new Map<string,number>()
setInterval(()=>rates.clear(),60000).unref()
class Failure extends Error {constructor(message:string,public code=400){super(message)}}
function requireThat(value:any,msg='Données incorrectes',code=400):asserts value{
 if(!value)throw new Failure(msg,code)
}
function ip(s:string){try{return ipOf(s)}catch{throw new Failure('Adresse IP invalide')}}
function keyData(){
 const token='PDS-'+random()
 return {key:'PDS-••••-'+token.slice(-6),digest:hash(token),secret:seal(Buffer.from(token))}
}
const metadata={id:true,kind:true,name:true,manifest:true,hash:true}
const profile={id:true,name:true,email:true,admin:true,createdAt:true}
const newest={createdAt:'desc'} as const
const visibleLicense={secret:true,digest:true}
export default defineEventHandler(async e=>{
 setResponseHeaders(e,{'cache-control':'no-store','x-content-type-options':'nosniff'})
 try{
 const a=getRouterParam(e,'action')!,addr=ip(e.node.req.socket.remoteAddress!)
 const limiter=addr+':'+a
 rates.set(limiter,(rates.get(limiter)||0)+1)
 requireThat(rates.get(limiter)!<(['login','register'].includes(a)?20:300),'Trop de tentatives',429)
 if(a==='public-key')return {publicKey:publicKey()}
 const cookie=getCookie(e,'shield')
 const token=hash(cookie||'')
 const session=cookie?await db.session.findUnique({where:{token}}):null
 const me=session&&session.expires>new Date()?await db.user.findUnique({where:{id:session.userId},select:profile}):null
 if(a==='download'&&me){
 const id=Number(getQuery(e).id)
 requireThat(Number.isSafeInteger(id))
 const file=await db.file.findUnique({where:{id}})
 requireThat(file,'Fichier inconnu',404)
 const r=await db.request.findUnique({where:{id:file.requestId}})
 requireThat(me.admin||(r?.userId===me.id&&(file.kind==='Source'||r.status==='Terminée')),'Accès refusé',403)
 setResponseHeaders(e,{'content-type':'application/octet-stream','content-disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(file.name)})
 return send(e,unseal(file.data))
 }
 if(a==='certificate'&&me){
 const publicId=String(getQuery(e).id??'')
 requireThat(/^[A-Za-z0-9_-]{24,40}$/.test(publicId),'Identifiant invalide')
 const row=await db.attestation.findUnique({where:{publicId}})
 requireThat(row,'Attestation introuvable',404)
 requireThat(me.admin||row.userId===me.id,'Accès refusé',403)
 const doc={body:JSON.parse(row.body),signature:row.signature}
 if(String(getQuery(e).format)==='pdf'){
 setResponseHeaders(e,{'content-type':'application/pdf','content-disposition':'attachment; filename="pandora-'+publicId+'.pdf"'})
 return send(e,await certificatePdf(doc,process.env.APP_ORIGIN!))
 }
 setResponseHeaders(e,{'content-type':'application/json','content-disposition':'attachment; filename="pandora-'+publicId+'.json"'})
 return {...doc,publicKey:attestationPublicKey(process.env.MASTER_KEY!)}
 }
 requireThat(e.method==='POST'&&(a==='validate'||(getHeader(e,'origin')===process.env.APP_ORIGIN&&getHeader(e,'x-shield')==='1')),'Accès refusé',403)
 if(!['validate','register','login','verify'].includes(a))requireThat(me,'Connexion requise',401)
 const multi=getHeader(e,'content-type')?.startsWith('multipart/form-data')
 const len=Number(getHeader(e,'content-length'))
 requireThat(len>0&&len<=(multi&&me?10600000:64000),'Taille de la requête incorrecte',413)
 const parts=multi?await readMultipartFormData(e):[]
 const uploads=parts?.filter(x=>x.name==='file'&&x.filename&&x.data.length)||[]
 requireThat(uploads.length<=20&&uploads.reduce((n,x)=>n+x.data.length,0)<=10485760,'Maximum 20 fichiers et 10 Mo')
 const b=multi?JSON.parse(parts?.find(x=>x.name==='payload')?.data.toString()||'{}'):await readBody(e)
 requireThat(b&&typeof b==='object')
 function field(k:string,required=false,max=180){
 const v=b[k]??''
 requireThat(typeof v==='string'&&v.length<=max&&(!required||v.trim())&&!v.includes('\0'),'Champ invalide · '+k)
 return v.trim()
 }
 if(a==='validate'){
 const {script,version,nonce,timestamp,proof,digest}=b
 const hex=(v:unknown,n:number)=>typeof v==='string'&&v.length===n&&/^[a-f0-9]+$/.test(v)
 requireThat(Number.isSafeInteger(script)&&script>0&&script<=2147483647&&typeof version==='string'&&version.length>0&&version.length<=180&&hex(digest,64)&&hex(nonce,48)&&hex(proof,64)&&Number.isSafeInteger(timestamp)&&Math.abs(timestamp-Date.now())<60000,'Requête de validation invalide',403)
 const result=await db.$transaction(async tx=>{
 const l=await tx.license.findUnique({where:{digest}})
 const expected=createHmac('sha256',l?unseal(l.secret):Buffer.from(random())).update(JSON.stringify(['pandora-v2',digest,script,version,nonce,timestamp])).digest()
 const authentic=timingSafeEqual(expected,Buffer.from(proof,'hex'))&&!!l
 const server=authentic&&l?await tx.server.findFirst({where:{licenseId:l.id,userId:l.userId,ip:addr,status:'Active'}}):null
 let reason=authentic?decision(l,script,version,!!server):'Preuve invalide'
 if(authentic){
 const inserted=await tx.nonce.createMany({data:[{token:nonce}],skipDuplicates:true})
 if(!inserted.count)reason='Rejeu'
 }
 await tx.log.create({data:{ip:addr,reason,script:String(script),version,licenseId:l?.id}})
 if(l&&reason!=='OK'){
 const recent=await tx.log.count({where:{licenseId:l.id,reason:{not:'OK'},createdAt:{gte:new Date(Date.now()-600000)}}})
 const body='Refus répétés · licence #'+l.id
 const alerted=await tx.notice.findFirst({where:{body,createdAt:{gte:new Date(Date.now()-3600000)}}})
 if(recent>=5&&!alerted)for(const u of await tx.user.findMany({where:{admin:true}}))await tx.notice.create({data:{userId:u.id,body,seen:false}})
 }
 if(!l||!server||reason!=='OK')return null
 const checkedAt=new Date()
 await tx.license.update({where:{id:l.id},data:{checkedAt}})
 await tx.server.update({where:{id:server.id},data:{checkedAt}})
 const payload=JSON.stringify({protocol:2,digest,script,version,nonce,ip:addr,exp:Math.min(+checkedAt+60000,l.expiresAt?.getTime()??Infinity)})
 return {payload,signature:signature(payload)}
 },{isolationLevel:'Serializable'})
 requireThat(result,'Sécurisé par Pandora Shield · Accès refusé',403)
 if(Math.random()<0.03)await db.nonce.deleteMany({where:{createdAt:{lt:new Date(Date.now()-125000)}}})
 return result
 }
 if(a==='verify'){
 const publicId=typeof b.publicId==='string'&&/^[A-Za-z0-9_-]{24,40}$/.test(b.publicId)?b.publicId:''
 requireThat(publicId,'Identifiant invalide')
 const zip=typeof b.zipSha256==='string'&&/^[a-f0-9]{64}$/.test(b.zipSha256)?b.zipSha256:null
 return await verifyPublic(publicId,zip)
 }
 if(['login','register'].includes(a)){
 const email=field('email',true).toLowerCase(),pass=b.password
 requireThat(/^\S+@\S+\.\S+$/.test(email)&&typeof pass==='string'&&pass.length>=12&&pass.length<=256,'E-mail ou mot de passe invalide')
 const admin=email===process.env.ADMIN_EMAIL?.toLowerCase()
 let u=await db.user.findUnique({where:{email}})
 if(admin){
 requireThat(a==='login'&&pass===process.env.ADMIN_PASSWORD&&[-1,0,1].some(i=>otp(process.env.ADMIN_TOTP!,Date.now()+i*30000)===b.otp),'Identifiants ou code 2FA incorrects',401)
 u=await db.user.upsert({where:{email},create:{email,name:'Administration',password:'',admin:true},update:{admin:true}})
 }else if(a==='register'){
 const salt=random()
 u=await db.user.create({data:{email,name:field('name',true),admin:false,password:salt+':'+scryptSync(pass,salt,64).toString('hex')}})
 }else{
 const [salt,digest]=u?.password.split(':')||[]
 const derived=scryptSync(pass,salt||random(),64)
 requireThat(u&&!u.admin&&digest&&timingSafeEqual(derived,Buffer.from(digest,'hex')),'Identifiants incorrects',401)
 }
 const raw=random()
 await db.session.deleteMany({where:{OR:[{token},{expires:{lt:new Date()}}]}})
 await db.session.create({data:{token:hash(raw),userId:u.id,expires:new Date(Date.now()+43200000)}})
 setCookie(e,'shield',raw,{httpOnly:true,sameSite:'strict',secure:process.env.APP_ORIGIN?.startsWith('https:'),path:'/',maxAge:43200})
 return {ok:true}
 }
 requireThat(me,'Connexion requise',401)
 const {id:userId,admin}=me,scope=admin?{}:{userId},id=b.id
 if(a==='logout'){await db.session.deleteMany({where:{token}});deleteCookie(e,'shield',{path:'/'});return {ok:true}}
 if(a==='seen'){await db.notice.updateMany({where:{userId},data:{seen:true}});return {ok:true}}
 if(a==='dossier'){
 const rid=Number(b.id)
 requireThat(Number.isSafeInteger(rid)&&rid>0,'Demande invalide')
 const r=await db.request.findFirst({where:{id:rid,...scope}})
 requireThat(r,'Demande introuvable',404)
 const messages=await db.message.findMany({where:{requestId:rid,...(admin?{}:{internal:false})},orderBy:{id:'asc'}})
 const files=await db.file.findMany({where:{requestId:rid},select:{name:true,kind:true,hash:true},orderBy:{id:'asc'}})
 setResponseHeaders(e,{'content-type':'application/pdf','content-disposition':'attachment; filename="dossier-DR-'+rid+'.pdf"'})
 return send(e,await dossierPdf({id:rid,kind:r.kind,name:r.name,status:r.status,createdAt:r.createdAt,messages,files}))
 }
 if(a==='sessions'){
 const rows=await db.session.findMany({where:{userId,expires:{gt:new Date()}},select:{id:true,createdAt:true,expires:true,token:true},orderBy:{id:'desc'}})
 return {sessions:rows.map(x=>({id:x.id,createdAt:x.createdAt,expires:x.expires,current:x.token===token}))}
 }
 if(a==='session-revoke'){
 const sid=Number(b.id)
 requireThat(Number.isSafeInteger(sid)&&sid>0,'Session invalide')
 await db.session.deleteMany({where:{id:sid,userId}})
 return {ok:true}
 }
 if(a==='export'){
 const [requests,licenses,servers,scripts]=await Promise.all([
 db.request.findMany({where:{userId},select:{id:true,kind:true,name:true,status:true,version:true,createdAt:true},orderBy:{id:'asc'}}),
 db.license.findMany({where:{userId},omit:visibleLicense,orderBy:{id:'asc'}}),
 db.server.findMany({where:{userId},select:{id:true,licenseId:true,name:true,ip:true,status:true,checkedAt:true},orderBy:{id:'asc'}}),
 db.script.findMany({where:{userId},select:{id:true,name:true,language:true,platform:true,createdAt:true},orderBy:{id:'asc'}})
 ])
 setResponseHeaders(e,{'content-type':'application/json','content-disposition':'attachment; filename="pandora-mes-donnees.json"'})
 return {exportedAt:new Date().toISOString(),requests,licenses,servers,scripts}
 }
 if(a==='csv'){
 const type=String(b.type||'')
 const esc=(v:unknown)=>'"'+String(v??'').replace(/"/g,'""')+'"'
 let header:string[],rows:unknown[][]
 if(type==='licences'){
 const list=await db.license.findMany({where:{...scope},omit:visibleLicense,orderBy:{id:'asc'}})
 header=['id','script','statut','serveurs_max','expiration','dernier_controle']
 rows=list.map(l=>[l.id,l.scriptId,l.status,l.maxServers,l.expiresAt?l.expiresAt.toISOString():'',l.checkedAt?l.checkedAt.toISOString():''])
 }else if(type==='serveurs'){
 const list=await db.server.findMany({where:{...scope},orderBy:{id:'asc'}})
 header=['id','licence','nom','ip','statut','dernier_controle']
 rows=list.map(x=>[x.id,x.licenseId,x.name,x.ip,x.status,x.checkedAt?x.checkedAt.toISOString():''])
 }else if(type==='journaux'){
 requireThat(admin,'Accès administrateur requis',403)
 const list=await db.log.findMany({orderBy:{id:'desc'},take:5000})
 header=['date','ip','licence','script','version','resultat']
 rows=list.map(l=>[l.createdAt.toISOString(),l.ip,l.licenseId??'',l.script,l.version,l.reason])
 }else throw new Failure('Export inconnu')
 setResponseHeaders(e,{'content-type':'text/csv; charset=utf-8','content-disposition':'attachment; filename="pandora-'+type+'.csv"'})
 return '\uFEFF'+[header.map(esc).join(','),...rows.map(r=>r.map(esc).join(','))].join('\r\n')
 }
 if(a==='state'){
 const silentBefore=new Date(Date.now()-86400000)
 for(const sv of await db.server.findMany({where:{...(admin?{}:{userId}),status:'Active',checkedAt:{lt:silentBefore}}})){
 const body='Serveur silencieux · '+sv.name+' (#'+sv.id+')'
 if(!await db.notice.findFirst({where:{userId:sv.userId,body,createdAt:{gt:silentBefore}}}))await db.notice.create({data:{userId:sv.userId,body,seen:false}})
 }
 if(Math.random()<0.03){
 await db.session.deleteMany({where:{expires:{lt:new Date()}}})
 await db.log.deleteMany({where:{createdAt:{lt:new Date(Date.now()-400*86400000)}}})
 }
 const soon=new Date(Date.now()+14*86400000)
 for(const l of await db.license.findMany({where:{...(admin?{}:{userId}),status:'Active',expiresAt:{gt:new Date(),lte:soon}}})){
 const body='Licence expire bientôt · #'+l.id
 if(!await db.notice.findFirst({where:{userId:l.userId,body}}))await db.notice.create({data:{userId:l.userId,body,seen:false}})
 }
 const query={where:scope,orderBy:newest}
 const [users,requests,scripts,licenses,servers,versions,products,notifications,logs,audit,attestations]=await Promise.all([
 admin?db.user.findMany({select:profile}):[me],db.request.findMany(query),db.script.findMany(query),db.license.findMany({...query,omit:visibleLicense}),db.server.findMany(query),db.version.findMany(query),db.product.findMany(),db.notice.findMany({where:{userId},orderBy:newest,take:50}),admin?db.log.findMany({orderBy:newest,take:500}):[],admin?db.audit.findMany({orderBy:newest,take:500}):[],db.attestation.findMany({where:scope,select:{publicId:true,createdAt:true,scriptId:true},orderBy:newest})])
 return {me,users:users.map(x=>({...x,role:x.admin?'admin':'client'})),requests,scripts,licenses,servers,versions,products,notifications,logs,audit,attestations}
 }

 return await db.$transaction(async tx=>{
 const ok={ok:true}
 const guarded=(i:any)=>{requireThat(Number.isSafeInteger(i)&&i>0);return i as number}
 const request=async(i:number)=>{
 const r=await tx.request.findFirst({where:{id:guarded(i),...scope}})
 requireThat(r,'Demande introuvable',404)
 return r
 }
 const license=async(i:number)=>{
 const l=await tx.license.findFirst({where:{id:guarded(i),...scope}})
 requireThat(l,'Licence introuvable',404)
 return l
 }
 const notify=async(uid:number,body:string,requestId?:number)=>tx.notice.create({data:{userId:uid,body,requestId,seen:false}})
 const alertAdmins=async(body:string,rid:number)=>{
 for(const u of await tx.user.findMany({where:{admin:true}}))await notify(u.id,body,rid)
 }
 const put=async(requestId:number,kind:string)=>{
 requireThat(uploads.length,'Fichier requis')
 for(const part of uploads){
 const digest=hash(part.data),name=part.filename!.split(/[\\/]/).pop()!
 requireThat(name&&name.length<256&&!/[\x00-\x1f]/.test(name))
 await tx.file.create({data:{requestId,kind,name,hash:digest,data:seal(part.data),manifest:part.data.length+' octets · Ed25519 '+signature(digest)}})
 }
 }
 if(a==='detail'){
 const r=await request(id),where={requestId:id}
 return {r,attestations:await attestationsOf(id),files:await tx.file.findMany({where:{...where,...(!admin&&r.status!=='Terminée'?{kind:'Source'}:{})},select:metadata}),messages:await tx.message.findMany({where:admin?where:{...where,internal:false},orderBy:{id:'asc'}}),jobs:[]}
 }
 if(a==='ticket'){
 const file=await tx.file.findUnique({where:{id:guarded(id)},select:{requestId:true,kind:true}})
 requireThat(file)
 const r=await request(file.requestId)
 requireThat(admin||file.kind==='Source'||r.status==='Terminée')
 return {url:'/api/download?id='+id}
 }
 if(a==='reveal')return {key:unseal((await license(id)).secret).toString()}
 if(a==='request'){
 const kind=field('kind',true)
 requireThat(['Protection','Activation','Assistance','Mise à jour','Ajout IP','Modification IP','Suppression IP'].includes(kind))
 const source=['Protection','Mise à jour'].includes(kind)
 const l=kind.endsWith(' IP')||kind==='Mise à jour'?await license(b.licenseId):null
 const script=l?await tx.script.findUniqueOrThrow({where:{id:l.scriptId}}):null
 const product=kind==='Activation'&&b.productId?await tx.product.findUniqueOrThrow({where:{id:guarded(b.productId)}}):null
 const entry=['Modification IP','Suppression IP'].includes(kind)?await tx.server.findFirstOrThrow({where:{id:guarded(b.entryId),licenseId:l!.id,userId,status:{not:'Révoquée'}}}):null
 if(kind.endsWith(' IP')){
 requireThat(l&&l.userId===userId,'Licence inaccessible',403)
 if(kind!=='Suppression IP')requireThat(l.status==='Active'&&(!l.expiresAt||l.expiresAt>new Date()),'Licence inactive')
 }
 const hostRequired=['Ajout IP','Modification IP'].includes(kind)
 requireThat(!source||(!uploads.length&&kind==='Protection')||b.owned===true,'Confirmez vos droits sur le code')
 if(kind==='Ajout IP'&&Array.isArray(b.ips)){
 requireThat(b.ips.length>=1&&b.ips.length<=20,'Entre 1 et 20 adresses')
 const addresses=b.ips.map((x:unknown)=>ip(String(x)))
 requireThat(new Set(addresses).size===addresses.length,'Adresses en double')
 const description=field('description',true,8000)
 const ids:number[]=[]
 for(const address of addresses){
 const row=await tx.request.create({data:{userId,kind,status:'Reçue',name:script?.name||'',description,language:'',version:'',platform:'',host:entry?.name||script?.name||'',ip:address,reference:'',options:'',licenseId:l?.id,scriptId:l?.scriptId,entryId:null}})
 await tx.message.create({data:{requestId:row.id,name:me.name,body:description,internal:false}})
 await tx.message.create({data:{name:'Pandora Shield',requestId:row.id,body:'Demande reçue',internal:false}})
 ids.push(row.id)
 }
 await alertAdmins(kind+' · '+(script?.name||'')+' · '+addresses.length+' adresse(s)',ids[0])
 return {id:ids[0],ids}
 }
 const r=await tx.request.create({data:{userId,kind,status:'Reçue',name:script?.name||product?.name||field('name',true),description:field('description',kind==='Assistance'||kind.endsWith(' IP'),8000),language:product?.language||field('language'),version:field('version',kind==='Mise à jour'),platform:field('platform'),host:entry?.name||script?.name||'',ip:hostRequired?ip(field('ip',true)):entry?.ip||'',reference:field('reference',!!product),options:field('options'),licenseId:l?.id,scriptId:l?.scriptId,entryId:entry?.id}})
 if(source&&(uploads.length||kind==='Mise à jour'))await put(r.id,'Source')
 if((kind.endsWith(' IP')||['Protection','Activation'].includes(kind))&&r.description)await tx.message.create({data:{requestId:r.id,name:me.name,body:r.description,internal:false}})
 await tx.message.create({data:{name:'Pandora Shield',requestId:r.id,body:'Demande reçue',internal:false}})
 await alertAdmins(kind+' · '+r.name,r.id)
 return {id:r.id}
 }
 if(a==='message'){
 const r=await request(id),internal=admin&&b.internal===true
 await tx.message.create({data:{name:me.name,body:field('body',true,8000),requestId:id,internal}})
 if(!admin)await alertAdmins('Nouveau message · '+r.name,id)
 else if(!internal)await notify(r.userId,'Nouveau message · '+r.name,id)
 return ok
 }
 requireThat(admin,'Accès administrateur requis',403)
 if(a==='metrics'){
 const weekAgo=new Date(Date.now()-7*86400000), soon=new Date(Date.now()+30*86400000)
 const [byStatus,recent,expiring,refusals]=await Promise.all([
 tx.request.groupBy({by:['status'],_count:{_all:true}}),
 tx.request.count({where:{createdAt:{gte:weekAgo}}}),
 tx.license.count({where:{status:'Active',expiresAt:{gt:new Date(),lte:soon}}}),
 tx.log.count({where:{createdAt:{gte:weekAgo},reason:{not:'OK'}}})
 ])
 return {requestsByStatus:byStatus.map(x=>({status:x.status,count:x._count._all})),requestsLastWeek:recent,licencesExpiringIn30Days:expiring,refusalsLastWeek:refusals}
 }
 await tx.audit.create({data:{userId,action:a,target:String(id||b.entryId||b.licenseId||'Création'),detail:field('status')}})
 const status=()=>{requireThat(['Active','Suspendue','Révoquée'].includes(b.status));return b.status as string}
 const limits=()=>{
 const maxServers=b.maxServers,expiresAt=b.expiresAt?new Date(field('expiresAt')+'T23:59:59Z'):null
 requireThat(Number.isInteger(maxServers)&&maxServers>=1&&maxServers<=10000&&(!expiresAt||Number.isFinite(+expiresAt)),'Limite ou expiration incorrecte')
 return {maxServers,expiresAt}
 }
 const issue=async(scriptId:number,uid:number,version:string)=>{
 const l=await tx.license.create({data:{scriptId,userId:uid,version,...limits(),...keyData(),status:'Active'}})
 await notify(uid,'Licence créée · #'+l.id)
 return l
 }
 const authorize=async(licenseId:number,name:string,address:string,state:string,entryId?:number|null)=>{
 requireThat(admin,'Accès administrateur requis',403)
 const l=await license(licenseId)
 const old=entryId?await tx.server.findFirstOrThrow({where:{id:guarded(entryId),licenseId}}):null
 requireThat(old?.status!=='Révoquée','Autorisation déjà retirée')
 const data={licenseId,userId:l.userId,name,ip:ip(address),status:state}
 if(state==='Active'){
 const others=await tx.server.findMany({where:{licenseId,status:'Active',id:{not:old?.id||0}}})
 requireThat(others.length<l.maxServers,'Limite de serveurs atteinte')
 requireThat(!others.some(x=>x.ip===data.ip),'IP déjà autorisée')
 }
 if(old)await tx.server.update({where:{id:old.id},data})
 else await tx.server.create({data})
 }
 if(a==='product'){
 const data={name:field('name',true),language:field('language',true),description:field('description',false,4000)}
 if(id)await tx.product.update({where:{id:guarded(id)},data})
 else await tx.product.create({data})
 return ok
 }
 if(a==='issue'){
 const v=await tx.version.findFirstOrThrow({where:{scriptId:guarded(id)},orderBy:newest})
 await issue(id,v.userId,v.version)
 return ok
 }
 if(a==='license'||a==='rotate'){
 const l=await license(id)
 requireThat(l.status!=='Révoquée','Licence révoquée')
 if(a==='license')requireThat(limits().maxServers>=await tx.server.count({where:{licenseId:id,status:'Active'}}),'Retirez les serveurs excédentaires')
 await tx.license.update({where:{id},data:a==='rotate'?keyData():{...limits(),status:status()}})
 await notify(l.userId,'Licence modifiée · #'+id)
 return ok
 }
 if(a==='server'){
 await authorize(b.licenseId,field('host',true),field('ip',true),status(),b.entryId)
 return ok
 }
 if(a==='attest'){
 const r=await request(id)
 requireThat(r.status==='Terminée'&&r.scriptId&&r.kind!=='Assistance'&&!r.kind.endsWith(' IP'),'Demande non livrée',409)
 const file=await tx.file.findFirst({where:{requestId:id,kind:'Livrable'},orderBy:newest})
 requireThat(file,'Livrable introuvable',409)
 const engine=field('engine',true,20),manifestSha256=field('manifestSha256',true,64)
 requireThat(['gmod','nanos'].includes(engine)&&/^[0-9a-f]{64}$/.test(manifestSha256),'Paramètres d’attestation invalides')
 requireThat(Array.isArray(b.checks)&&b.checks.length<=64,'Contrôles invalides')
 const checks:Check[]=b.checks.map(parseCheck)
 let doc
 try{
 doc=issueAttestation({orderId:id,scriptId:r.scriptId!,scriptVersion:r.version,engine,zipSha256:file!.hash,manifestSha256,deliveryId:file!.id,checks},process.env.MASTER_KEY!)
 }catch(err:any){
 throw new Failure(err.message,409)
 }
 await tx.attestation.create({data:{publicId:doc.body.publicId,requestId:id,scriptId:r.scriptId!,userId:r.userId,zipSha256:file!.hash,body:canonical(doc.body),signature:doc.signature,keyId:doc.body.keyId}})
 return {ok:true,publicId:doc.body.publicId}
 }
 if(a==='replace'){
 const r=await request(id)
 requireThat(r.status==='Terminée'&&r.scriptId&&r.kind!=='Assistance'&&!r.kind.endsWith(' IP'),'Demande non livrée',409)
 requireThat(uploads.length===1,'Un seul fichier de remplacement')
 await put(id,'Livrable')
 await tx.message.create({data:{requestId:id,body:'Livrable remplacé · même version',internal:true,name:me.name}})
 return ok
 }
 if(a==='attestation-revoke'){
 requireThat(await tx.attestation.findUnique({where:{publicId:String(id)}}),'Attestation introuvable',404)
 return ok
 }
 const r=await request(id)
 requireThat(!['Terminée','Refusée'].includes(r.status),'Demande clôturée')
 if(a==='deliver'){requireThat(uploads.length===1);await put(id,'Livrable');return ok}
 const verifyFiles=async()=>{
 const files=await tx.file.findMany({where:{requestId:id}})
 requireThat(files.length&&files.every(x=>hash(unseal(x.data))===x.hash),'Échec de la vérification')
 return files.some(x=>x.kind==='Livrable')
 }
 if(a==='check'){
 await verifyFiles()
 await tx.message.create({data:{requestId:id,body:'Empreintes vérifiées',internal:true,name:me.name}})
 return ok
 }
 requireThat(a==='review'&&['Analyse','Informations nécessaires','Protection en cours','Vérifications','Approuvée','Refusée','Terminée'].includes(b.status))
 let {scriptId,licenseId,version}=r
 if(b.status==='Terminée'){
 if(r.kind.endsWith(' IP')){
 const current=await license(licenseId!)
 requireThat(current.userId===r.userId,'Licence inaccessible',403)
 if(r.kind!=='Suppression IP')requireThat(current.status==='Active'&&(!current.expiresAt||current.expiresAt>new Date()),'Licence inactive')
 await authorize(licenseId!,r.host,r.ip,r.kind==='Suppression IP'?'Révoquée':'Active',r.entryId)
 }else if(r.kind!=='Assistance'){
 requireThat(await verifyFiles(),'Déposez le livrable avant de terminer')
 version=field('version',true)
 if(!scriptId){
 const script=await tx.script.create({data:{name:r.name,userId:r.userId,language:r.language,platform:r.platform,description:r.description}})
 scriptId=script.id
 licenseId=(await issue(scriptId,r.userId,version)).id
 // Seul un ajout explicite ou la validation d’une demande IP autorise un serveur.
 }else{
 requireThat(!await tx.version.findFirst({where:{scriptId,version}}),'Version déjà publiée')
 await tx.license.updateMany({where:{scriptId},data:{version}})
 }
 await tx.version.create({data:{scriptId,userId:r.userId,version}})
 }
 }
 await tx.request.update({where:{id},data:{status:b.status,assignee:userId,scriptId,licenseId,version}})
 await tx.message.create({data:{requestId:id,name:me.name,internal:false,body:[r.kind.endsWith(' IP')&&b.status==='Terminée'?'Demande acceptée':b.status,field('body',false,8000)].filter(Boolean).join(' · ')}})
 await notify(r.userId,r.name+' · '+b.status,id)
 return ok
 },{isolationLevel:'Serializable',timeout:20000})
 }catch(err:any){
 const known=err instanceof Failure
 setResponseStatus(e,known?err.code:err.code==='P2002'?409:400)
 if(!known)console.warn('API',err.code||err.name)
 return {error:known?err.message:err.code==='P2002'?'Opération en double':err.code==='P2034'?'Modification simultanée, réessayez':'Requête invalide ou ressource indisponible'}
 }
})
