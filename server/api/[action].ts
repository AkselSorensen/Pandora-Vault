import {PrismaClient} from '@prisma/client'
import {randomBytes, scryptSync, timingSafeEqual, createHmac} from 'node:crypto'
import {hash,ipOf,otp,decision,seal,unseal,signature,publicKey} from '../security'
const db=new PrismaClient()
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
 requireThat(e.method==='POST'&&(a==='validate'||(getHeader(e,'origin')===process.env.APP_ORIGIN&&getHeader(e,'x-shield')==='1')),'Accès refusé',403)
 if(!['validate','register','login'].includes(a))requireThat(me,'Connexion requise',401)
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
 if(a==='state'){
 const query={where:scope,orderBy:newest}
 const [users,requests,scripts,licenses,servers,versions,products,notifications,logs,audit]=await Promise.all([
 admin?db.user.findMany({select:profile}):[me],db.request.findMany(query),db.script.findMany(query),db.license.findMany({...query,omit:visibleLicense}),db.server.findMany(query),db.version.findMany(query),db.product.findMany(),db.notice.findMany({where:{userId},orderBy:newest,take:50}),admin?db.log.findMany({orderBy:newest,take:500}):[],admin?db.audit.findMany({orderBy:newest,take:500}):[]])
 return {me,users:users.map(x=>({...x,role:x.admin?'admin':'client'})),requests,scripts,licenses,servers,versions,products,notifications,logs,audit}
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
 return {r,files:await tx.file.findMany({where:{...where,...(!admin&&r.status!=='Terminée'?{kind:'Source'}:{})},select:metadata}),messages:await tx.message.findMany({where:admin?where:{...where,internal:false},orderBy:{id:'asc'}}),jobs:[]}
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
