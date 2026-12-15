<script setup lang="ts">
const theme=useTheme()
onMounted(()=>theme.init())
import {gsap} from "gsap"
import Landing from './Landing.vue'
import {createPinia,defineStore} from 'pinia'
import icons from './icons.json'
import {serverHealth} from '../server/health'
const I=defineComponent({props:{n:String},setup(p){return ()=>h('svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.75,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true,innerHTML:((icons.icons as any)[p.n!]||icons.icons['file-text']).body})}})
const useSession=defineStore('session',()=>({data:ref<any>(null)}))
const store=useSession(createPinia())
const d=computed(()=>store.data),admin=computed(()=>d.value?.me.admin)
const view=ref('Tableau de bord'),panel=ref(''),side=ref(false),loading=ref(true),busy=ref(false),register=ref(false),notice=ref(''),bad=ref(false)
const f=ref<any>({}),detail=ref<any>(),step=ref(1),files=ref<File[]>([]),progress=ref(0),search=ref(''),filter=ref(''),page=ref(0),selected=ref<any>(),secret=ref(''),msg=ref(''),internal=ref(false)
let timer:any
function toast(s:string,error=false){notice.value=s;bad.value=error;clearTimeout(timer);timer=setTimeout(()=>notice.value='',5000)}
async function api(action:string,body:any={},uploads:File[]=[]){
 let content:any=JSON.stringify(body)
 if(uploads.length){
  content=new FormData();content.set('payload',JSON.stringify(body));uploads.forEach(file=>content.append('file',file))
 }
 return new Promise<any>((resolve,reject)=>{
  const xhr=new XMLHttpRequest()
  xhr.open('POST','/api/'+action)
  xhr.setRequestHeader('X-Shield','1')
  if(!uploads.length)xhr.setRequestHeader('Content-Type','application/json')
  xhr.upload.onprogress=e=>{if(uploads.length&&e.total)progress.value=Math.round(e.loaded*100/e.total)}
  xhr.onload=()=>{
   let data:any
   try{data=JSON.parse(xhr.responseText)}catch{}
   if(xhr.status===401)store.data=null
   if(xhr.status>=400||!data)reject(new Error(data?.error||'Service momentanément indisponible'))
   else resolve(data)
  }
  xhr.onerror=()=>reject(new Error('Connexion interrompue'))
  xhr.send(content)
 })
}
async function run(task:()=>Promise<any>){
 if(busy.value)return
 busy.value=true
 try{await task()}catch(e:any){toast(e.message,true)}finally{busy.value=false;loading.value=false;progress.value=0}
}
async function refresh(){store.data=await api('state')}
const authMode=ref(false)
function locationHome(){location.hash='accueil'}
function syncAccess(){
 authMode.value=['#connexion','#inscription'].includes(location.hash)
 register.value=location.hash==='#inscription'
 if(!store.data)f.value={}
 window.scrollTo(0,0)
}
function access(signup:boolean){location.hash=signup?'inscription':'connexion'}
onBeforeUnmount(()=>window.removeEventListener('hashchange',syncAccess))
onMounted(async()=>{syncAccess();window.addEventListener('hashchange',syncAccess);try{await refresh()}catch(e:any){if(e.message!=='Connexion requise')toast(e.message,true)}finally{loading.value=false}})
const dialog=ref<HTMLDialogElement>(),draft=ref<any>({}),attachments=ref<File[]>([]),failure=ref('')
function animateIn(el:Element){
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
 gsap.fromTo(el,{opacity:0,y:9},{opacity:1,y:0,duration:.24,ease:'power2.out',overwrite:true,clearProps:'opacity,transform'})
}
watch(view,async()=>{await nextTick();const el=document.querySelector('.workspace');if(el)animateIn(el)})
const ipRequest=computed(()=>draft.value.kind?.endsWith(' IP'))
const eligible=computed(()=>d.value?.licenses.filter((l:any)=>status(l)==='Active'||l.id===draft.value.licenseId&&draft.value.entryId)||[])
function decideIP(accept:boolean){
 if(confirm(accept?'Confirmer la modification de la liste des IP autorisées ?':'Refuser cette demande ?'))
 submit('review',{id:r.value.id,status:accept?'Terminée':'Refusée',body:f.value.body})
}
function ask(kind='Protection',data:any={}){
 side.value=false;panel.value='';failure.value='';attachments.value=[]
 dialog.value?.querySelector('form')?.reset()
 draft.value={kind,name:'',description:'',reference:'',owned:false,...data}
 if(kind==='Ajout IP'&&eligible.value.length===1)draft.value.licenseId=eligible.value[0].id
 nextTick(()=>{dialog.value?.showModal();if(dialog.value)animateIn(dialog.value);dialog.value?.querySelector<HTMLElement>('select:enabled,input:enabled:not([readonly]),textarea')?.focus()})
}
function dismiss(){if(!busy.value)dialog.value?.close()}
const refusals=computed(()=>{const logs=(d.value?.logs||[]).filter((x:any)=>x.reason!=='OK');const byReason:Record<string,number>={};const byLicence:Record<string,number>={};for(const x of logs){byReason[x.reason]=(byReason[x.reason]||0)+1;const k=x.licenseId?'#'+x.licenseId:'Inconnue';byLicence[k]=(byLicence[k]||0)+1}return {total:logs.length,byReason:Object.entries(byReason).sort((a,b)=>b[1]-a[1]),byLicence:Object.entries(byLicence).sort((a,b)=>b[1]-a[1]).slice(0,5)}})
const issues=computed(()=>(d.value?.logs||[]).filter((x:any)=>x.reason!=='OK').slice(0,8))
const usage=computed(()=>{
 const m=new Map<string,any>()
 for(const x of (d.value?.logs||[])){
  if(!x.ip)continue
  const k=x.ip+'|'+x.script
  const cur=m.get(k)||{ip:x.ip,script:x.script,ok:0,last:null,lastReason:''}
  if(x.reason==='OK')cur.ok++
  if(!cur.last||new Date(x.createdAt)>new Date(cur.last)){cur.last=x.createdAt;cur.lastReason=x.reason}
  m.set(k,cur)
 }
 return [...m.values()].map(u=>({...u,server:(d.value.servers.find((sv:any)=>sv.ip===u.ip)?.name)||'Serveur non nommé',scriptName:script(Number(u.script))?.name||'Script '+u.script})).sort((a,b)=>new Date(b.last).getTime()-new Date(a.last).getTime()).slice(0,10)
})
async function sendRequest(){
 if(busy.value)return
 failure.value=''
 const data={...draft.value}
 if(data.kind==='Ajout IP'){const list=String(data.ip||'').split(/[\s,;]+/).filter(Boolean);if(list.length>1)data.ips=list;else data.ip=list[0]||''}
 if(ipRequest.value&&(!data.licenseId||!data.ip||!data.description)){failure.value='Sélectionnez un script et renseignez l’adresse IP et le message.';return}
 if(!ipRequest.value&&(!data.name||!data.description)){failure.value='Indiquez le nom du script et votre message.';return}
 busy.value=true
 try{
 const out=await api('request',{...data,reference:data.kind==='Activation'?data.reference:''},data.kind==='Protection'?attachments.value:[])
 dialog.value?.close()
 attachments.value=[]
 toast('Demande DR-'+out.id+' transmise à l’administration')
 await refresh()
 }catch(err:any){if(dialog.value?.open)failure.value=err.message;else toast(err.message,true)}
 finally{busy.value=false}
}
function go(v='Tableau de bord',data:any={}){
 if(v.endsWith(' IP')||['Protection','Activation'].includes(v))return ask(v,data)
 side.value=false;panel.value='';secret.value='';msg.value='';internal.value=false;search.value='';filter.value='';page.value=0
 view.value=v;selected.value=data;files.value=[];step.value=1
 f.value={maxServers:3,version:'1.0.0',language:'Lua',platform:'nanos world',status:'Active',...data}
 window.scrollTo(0,0)
}
async function openRequest(id:number){
 const item=await api('detail',{id})
 go('Suivi',{id,version:item.r.version||'1.0.0',status:'Analyse'})
 detail.value=item
}
async function submit(action:string,body:any=f.value,uploads:File[]=[]){
 await run(async()=>{
  const out=await api(action,body,uploads)
  if(action==='logout'){store.data=null;go();f.value={};register.value=false;authMode.value=false;history.replaceState(null,'','/');return}
  await refresh()
  if(['login','register'].includes(action))history.replaceState(null,'','/')
  if(action==='request')await openRequest(out.id)
  else if(['message','review','check','deliver'].includes(action))await openRequest(detail.value.r.id)
  else if(action==='seen')panel.value='notifications'
  else if(action==='product')go('Produits')
  else if(action==='server')go('Serveurs')
  else if(['license','issue','rotate'].includes(action))go('Licences')
  else go()
  if(!['login','register','seen'].includes(action))toast('Enregistré')
 })
}
const menu=computed(()=>[['house','Tableau de bord'],['folders','Scripts'],['shield-check','Licences'],['server','Serveurs'],['files','Demandes'],...admin.value?[['users','Clients'],['package','Produits'],['activity','Journaux']]:[['code-xml','Protéger un code'],['key-round','Activer un script']]])
const actions=computed(()=>admin.value?[['files','Traiter les demandes','Examiner les dossiers clients','Demandes'],['server','Gérer les autorisations','IP et serveurs autorisés','Serveurs'],['package','Créer un produit','Ajouter au catalogue Pandora','Produit']]:[['code-xml','Protéger mon code','Confiez votre script à l’administration','Protection'],['key-round','Activer un script acheté','Envoyez votre référence à l’administration','Activation'],['server','Demander une autorisation','Ajout ou changement d’adresse IP','Ajout IP']])
const closed=(s:string)=>['Terminée','Refusée'].includes(s)
const pending=computed(()=>d.value.requests.filter((r:any)=>!closed(r.status)).length)
const status=(l:any)=>l.status==='Active'&&l.expiresAt&&Date.parse(l.expiresAt)<Date.now()?'Expirée':l.status
const stats=computed(()=>{
 const x=d.value
 return [['code-xml','Scripts protégés',x.scripts.length,'Versions publiées','Scripts'],['key-round','Licences actives',x.licenses.filter((l:any)=>status(l)==='Active').length,'En vigueur','Licences'],['server','Serveurs autorisés',x.servers.filter((s:any)=>s.status==='Active'&&status(lic(s.licenseId))==='Active').length,'Whitelist','Serveurs'],['clock-3','Demandes en cours',pending.value,'À suivre','Demandes'],...admin.value?[['users','Clients',x.users.filter((u:any)=>u.role==='client').length,'Comptes','Clients'],['activity','Validations refusées',x.logs.filter((r:any)=>r.reason!=='OK').length,'Sur les 500 dernières','Journaux']]:[]]
})
const dt=(s:string,time=false)=>s?new Date(s).toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:'numeric',...time?{hour:'2-digit',minute:'2-digit'}:{}}):'—'
const user=(id:number)=>d.value.users.find((u:any)=>u.id===id)?.name||'—'
const script=(id:number)=>d.value.scripts.find((s:any)=>s.id===id)
const lic=(id:number)=>d.value.licenses.find((x:any)=>x.id===id)
const version=(id:number)=>d.value.versions.find((x:any)=>x.scriptId===id)
const count=(id:number)=>d.value.servers.filter((s:any)=>s.licenseId===id&&s.status==='Active').length
const kind=(s:string)=>({Protection:'Protection de code',Activation:'Activation de script','Ajout IP':'Ajout de serveur (IP)'} as any)[s]||s
const color=(s:string)=>['Active','Approuvée','OK','Protégé'].includes(s)?'green':['Révoquée','Refusée','Expirée'].includes(s)?'red':s==='Terminée'?'':'amber'
const home=computed(()=>view.value==='Tableau de bord')
const sessions=ref<any[]>([])
const metrics=ref<any>(null)
async function loadSessions(){try{sessions.value=(await api('sessions')).sessions}catch{sessions.value=[]}}
async function revokeSession(sid:number){await run(async()=>{await api('session-revoke',{id:sid});await loadSessions()})}
watch(panel,v=>{if(v==='profile')loadSessions()})
watch([view,admin],async()=>{if(admin.value&&view.value==='Tableau de bord'){try{metrics.value=await api('metrics')}catch{metrics.value=null}}})
async function downloadFile(action:string,body:any,name:string){
 await run(async()=>{
  const res=await fetch('/api/'+action,{method:'POST',headers:{'X-Shield':'1','Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!res.ok){const t=await res.json().catch(()=>({}));throw new Error(t.error||'Export indisponible')}
  const blob=await res.blob()
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)
 })
}
function exportCsv(type:string){downloadFile('csv',{type},'pandora-'+type+'.csv')}
function exportData(){downloadFile('export',{},'pandora-mes-donnees.json')}
function badgeMarkdown(pid:string){return '[![Pandora Shield](/badge/'+pid+'.svg)](/verifier/'+pid+')'}
const lists=computed<any>(()=>{const x=d.value;return {Demandes:x.requests,Scripts:x.scripts,Licences:x.licenses,Serveurs:x.servers,Clients:x.users.filter((u:any)=>u.role==='client'),Produits:x.products,Journaux:x.logs,Historique:x.audit}})
function match(r:any){
 const l=lic(r.licenseId),s=script(r.scriptId||l?.scriptId)
 return JSON.stringify([r,user(r.userId||s?.userId),s?.name,l?.key]).toLowerCase().includes(search.value.toLowerCase())&&(!filter.value||[r.kind,r.reason,r.status].includes(filter.value))
}
const filtered=computed(()=>lists.value[view.value]?.filter(match)||[])
const rows=computed(()=>filtered.value.slice(page.value*12,page.value*12+12))
watch([search,filter],()=>page.value=0)
const sections=computed(()=>home.value?['Demandes','Actions','Scripts','Licences']:lists.value[view.value]?[view.value]:[])
const requestKinds=['Assistance','Mise à jour']
const wizard=computed(()=>view.value==='Mise à jour')
const uploadFiles=(items:FileList|null)=>{if(items)files.value.push(...Array.from(items))}
function newRequest(){
 if(wizard.value&&step.value<4){
  if(step.value===2&&(!files.value.length||!f.value.owned))return toast('Ajoutez vos sources et confirmez vos droits.',true)
  step.value++;return
 }
 submit('request',{...f.value,kind:view.value,options:wizard.value?'SHA-256 · signature Ed25519 · DRM avec contrôle IP':''},files.value)
}
function download(id:number){run(async()=>{location.href=(await api('ticket',{id})).url})}
function editLicense(l:any){go('Licence',{id:l.id,status:l.status,maxServers:l.maxServers,expiresAt:l.expiresAt?.slice(0,10)||''})}
function editServer(r:any,v:string){go(v,{entryId:r.id,licenseId:r.licenseId,ip:r.ip,host:r.name,status:r.status})}
function review(){if(!['Terminée','Refusée','Approuvée'].includes(f.value.status)||confirm('Confirmer cette décision ?'))submit('review')}
const r=computed(()=>detail.value?.r)
const label=(v:string)=>!admin.value&&['Scripts','Licences','Serveurs','Demandes'].includes(v)?'Mes '+v.toLowerCase()+(v==='Serveurs'?' (Whitelist)':''):v
function confirmRotation(){if(confirm('Invalider la clé actuelle ?'))submit('rotate',{id:f.value.id})}
function confirmSave(){if(confirm('Appliquer les changements ?'))submit(view.value==='Licence'?'license':view.value==='Autorisation'?'server':'issue')}
const ATTEST_CHECKS=['signed-manifest','file-hashes','no-secrets-in-zip','start-authorized','refuse-unauthorized-ip','refuse-revoked-license','refuse-wrong-version','refuse-tampered-file','refuse-expired-ticket','functions-stopped-on-disable','kimetsu-screen']
const attestForm=ref({engine:'nanos',manifestSha256:'',environment:'',engineVersion:'',verifier:'',testedAt:'',results:Object.fromEntries(ATTEST_CHECKS.map(id=>[id,{result:'Non testé',evidenceRef:''}]))})
const attestable=computed(()=>!!r.value&&r.value.status==='Terminée'&&!r.value.kind.endsWith(' IP')&&r.value.kind!=='Assistance')
function attestChecks(){
 const f=attestForm.value
 const file=[...(detail.value?.files||[])].filter((x:any)=>x.kind==='Livrable').at(-1)
 const testedAt=f.testedAt?f.testedAt+'T00:00:00Z':''
 return ATTEST_CHECKS.map(id=>({id,result:f.results[id].result,testedAt,environment:f.environment,engineVersion:f.engineVersion,verifier:f.verifier,evidenceRef:f.results[id].evidenceRef,fileSha256:file?.hash||''}))
}
async function issueAttestation(){
 const f=attestForm.value
 await run(async()=>{
  const out=await api('attest',{id:r.value.id,engine:f.engine,manifestSha256:f.manifestSha256,checks:attestChecks()})
  toast('Attestation émise · '+out.publicId)
  await openRequest(r.value.id)
 })
}
const globalQuery=ref('')
const globalResults=computed(()=>{
 const q=globalQuery.value.trim().toLowerCase()
 if(q.length<2||!d.value)return []
 const out:any[]=[]
 for(const x of d.value.requests)if(JSON.stringify([x.id,x.name,x.kind,x.ip]).toLowerCase().includes(q))out.push({label:'DR-'+x.id+' · '+x.name,sub:x.kind+' · '+x.status,go:()=>run(()=>openRequest(x.id))})
 for(const l of d.value.licenses)if(JSON.stringify([l.id,l.key,script(l.scriptId)?.name]).toLowerCase().includes(q))out.push({label:'Licence #'+l.id+' · '+(script(l.scriptId)?.name||''),sub:status(l),go:()=>go('Licences')})
 for(const sv of d.value.servers)if(JSON.stringify([sv.name,sv.ip]).toLowerCase().includes(q))out.push({label:sv.name+' · '+sv.ip,sub:sv.status,go:()=>go('Serveurs')})
 for(const sc of d.value.scripts)if(JSON.stringify([sc.id,sc.name]).toLowerCase().includes(q))out.push({label:'Script #'+sc.id+' · '+sc.name,sub:sc.language,go:()=>go('Script',sc)})
 return out.slice(0,12)
})
const onboarding=computed(()=>{
 const x=d.value
 if(!x)return []
 return [
  {label:'Déposer un script',done:x.scripts.length>0},
  {label:'Recevoir la version signée',done:x.versions.length>0},
  {label:'Obtenir la licence',done:x.licenses.length>0},
  {label:'Autoriser une première IP',done:x.servers.some((s:any)=>s.status==='Active')}
 ]
})
async function revokeAttestation(pid:string){
 const reason=prompt('Motif de la révocation (conservé dans le journal) :')
 if(!reason||!reason.trim())return
 await run(async()=>{
  await api('attestation-revoke',{id:pid,status:reason.trim().slice(0,180)})
  toast('Attestation révoquée')
  await openRequest(detail.value.r.id)
 })
}
</script>
<template>
<div v-if="notice" role="status" class="toast" :class="{bad}" @click="notice=''">{{notice}}</div>
<div v-if="loading" class="splash animate-pulse">Pandora Shield</div>
<Landing v-else-if="!d&&!authMode" @access="access"/>
<main v-else-if="!d" class="auth">
<form class="box" @submit.prevent="submit(register?'register':'login')">
<div class="brand"><I n="shield-check"/><div>Pandora Shield<small>Protection de code & Licences DRM</small></div></div>
<h2>{{register?'Créer mon compte':'Connexion'}}</h2>
<label v-if="register">Nom complet<input v-model="f.name" required autocomplete="name"></label>
<label>Adresse e-mail<input v-model="f.email" required type="email" autocomplete="email"></label>
<label>Mot de passe<input v-model="f.password" required type="password" minlength="12" placeholder="12 caractères minimum" :autocomplete="register?'new-password':'current-password'"></label>
<label v-if="!register">Code 2FA <small>Administrateurs uniquement</small><input v-model="f.otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label>
<button class="primary" :disabled="busy">{{register?'Créer mon compte':'Se connecter'}} <I n="arrow-right"/></button>
<button type="button" class="plain" @click="access(!register)">{{register?'Retour à la connexion':'Créer un compte client'}}</button>
<button type="button" class="plain" @click="locationHome">← Accueil</button></form></main>
<template v-else>
<header>
<button class="mobile" aria-label="Navigation" @click="side=!side"><I n="menu"/></button>
<button class="brand" @click="go()"><I n="shield-check"/><div>Pandora Shield<small>Protection de code & Licences DRM</small></div></button>
<div class="flex-1"></div>
<button class="theme-toggle" type="button" :aria-label="theme.dark.value?'Passer au thème clair':'Passer au thème sombre'" @click="theme.toggle()"><svg v-if="!theme.dark.value" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg><svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path stroke-linecap="round" d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>
 <button class="bell" aria-label="Notifications" @click="panel==='notifications'?panel='':submit('seen',{})"><I n="bell"/><i v-if="d.notifications.some((n:any)=>!n.seen)"/></button>
<button class="profile" @click="panel=panel==='profile'?'':'profile'"><b>{{d.me.name[0]}}</b><div>{{d.me.name}}<small>{{admin?'Administration':'Compte client'}}</small></div><I n="chevron-down"/></button>
<div v-if="panel" class="popup box">
<template v-if="panel==='profile'"><p>{{d.me.email}}</p><h2>Sessions connectées</h2><div v-for="x in sessions" :key="x.id" class="session-row"><span>{{dt(x.createdAt,true)}}<small>{{x.current?'Cet appareil':'Autre appareil'}}</small></span><button v-if="!x.current" @click="revokeSession(x.id)">Fermer</button></div><button @click="submit('logout',{})"><I n="log-out"/>Déconnexion</button></template>
<template v-else><h2>Notifications</h2><p v-if="!d.notifications.length">Aucune notification.</p><button v-for="n in d.notifications" :key="n.id" @click="n.requestId?run(()=>openRequest(n.requestId)):go('Licences')">{{n.body}} <small>{{dt(n.createdAt)}}</small></button></template>
</div></header>
<aside :class="{show:side}"><template v-for="([icon,v],i) in menu" :key="v">
<hr v-if="i===5"><button :class="{on:view===v||(i===5&&view==='Protection')||(i===6&&view==='Activation')}" @click="go(v==='Protéger un code'?'Protection':v==='Activer un script'?'Activation':v)"><I :n="icon"/>{{label(v)}}<b v-if="v==='Demandes'&&pending">{{pending}}</b></button></template>
<div class="flex-1"></div><hr>
<button @click="go('Documentation')"><I n="file-text"/>Documentation</button>
<button v-if="!admin" @click="go('Assistance')"><I n="circle-question-mark"/>Support</button></aside>
<main class="workspace" @click="panel='';side=false">
<h1>{{home?(admin?'Administration':'Bonjour '+d.me.name.split(' ')[0]+','):view==='Suivi'?'DR-'+r.id+' · '+r.name:label(view)}}</h1>
<div v-if="home&&admin" class="tools"><button @click="go('Autorisation')"><I n="server"/>Autoriser une IP</button><button class="primary" @click="go('Produit')"><I n="plus"/>Créer un produit</button></div>
<p v-if="home">{{admin?'Suivez les demandes, les licences et les contrôles DRM.':'Gérez vos scripts, licences et autorisations de serveurs.'}}</p>
<div v-if="home&&admin&&metrics" class="box metrics"><div class="heading"><h2>Indicateurs de la semaine</h2><span class="tag">7 derniers jours</span></div><div class="metric-row"><span>Demandes reçues</span><strong>{{metrics.requestsLastWeek}}</strong></div><div class="metric-row"><span>Refus de validation</span><strong>{{metrics.refusalsLastWeek}}</strong></div><div class="metric-row"><span>Licences expirant sous 30 jours</span><strong>{{metrics.licencesExpiringIn30Days}}</strong></div><div class="metric-row"><span>Demandes par statut</span><span>{{metrics.requestsByStatus.map((x:any)=>x.status+' '+x.count).join(' · ')||'—'}}</span></div></div>
<div v-if="home&&!admin&&onboarding.some(x=>!x.done)" class="box onboarding"><div class="heading"><h2>Première protection</h2></div><div v-for="x in onboarding" :key="x.label" class="metric-row"><span>{{x.label}}</span><strong :class="x.done?'ok-text':''">{{x.done?'Fait':'À faire'}}</strong></div></div>
<div v-if="home&&admin" class="box search-box"><input v-model="globalQuery" type="search" placeholder="Rechercher une demande, une licence, une IP, un script…" aria-label="Recherche globale"><div v-for="(x,i) in globalResults" :key="i" class="search-row" @click="x.go()"><span>{{x.label}}</span><small>{{x.sub}}</small></div></div>
<div v-if="home&&admin" class="dash-two">
 <div class="box"><div class="heading"><h2>Derniers soucis</h2></div>
  <p v-if="!issues.length">Aucun refus récent.</p>
  <div v-for="(x,i) in issues" :key="i" class="metric-row"><span>{{dt(x.createdAt,true)}} · {{x.ip}}<small>Script {{x.script}} · licence {{x.licenseId ? '#'+x.licenseId : 'inconnue'}}</small></span><strong class="bad">{{x.reason}}</strong></div>
 </div>
 <div class="box"><div class="heading"><h2>Serveurs qui utilisent les addons</h2></div>
  <p v-if="!usage.length">Aucune validation enregistrée.</p>
  <div v-for="u in usage" :key="u.ip+'|'+u.script" class="metric-row"><span>{{u.server}} · {{u.ip}}<small>{{u.scriptName}} · {{u.ok}} démarrage(s) autorisé(s)</small></span><strong :class="u.lastReason==='OK'?'ok-text':'bad'">{{u.lastReason==='OK'?'OK':u.lastReason}}</strong></div>
 </div>
</div>
<div v-if="home" class="stats">
<button v-for="([icon,title,value,sub,v],idx) in stats" :key="title" @click="go(v)"><em><I :n="icon"/></em><div>{{title}}<strong>{{value}}</strong><span class="tag" :class="idx===3||idx===5?'amber':'green'">{{sub}}</span></div></button>
</div>
<div v-if="!home&&sections.length" class="tools">
<input v-model="search" type="search" placeholder="Rechercher…" aria-label="Rechercher">
<select v-if="['Demandes','Journaux','Serveurs','Licences'].includes(view)" v-model="filter"><option value="">Tous les statuts</option><option v-for="s in new Set(lists[view].map((x:any)=>x.status||x.reason))">{{s}}</option></select>
<button v-if="!admin&&['Licences','Serveurs'].includes(view)" @click="exportCsv(view==='Licences'?'licences':'serveurs')"><I n="download"/>Exporter en CSV</button><button v-if="!admin&&view==='Licences'" @click="exportData()"><I n="download"/>Exporter mes données (JSON)</button><button v-if="admin&&view==='Journaux'" @click="exportCsv('journaux')"><I n="download"/>Exporter le journal (CSV)</button>
<button v-if="view==='Serveurs'" @click="go(admin?'Autorisation':'Ajout IP')"><I n="plus"/>{{admin?'Ajouter une IP':'Demander une autorisation'}}</button>
<button v-if="view==='Produits'" @click="go('Produit')">Créer un produit</button>
<button v-if="view==='Demandes'&&!admin" @click="go('Protection')">Protéger un code</button>
<button v-if="view==='Journaux'" @click="go('Historique')">Historique administratif</button>
<button aria-label="Actualiser" @click="run(refresh)"><I n="refresh-cw"/></button>
</div>
<div v-if="view==='Journaux'&&admin" class="box" style="margin-top:1rem"><strong>{{refusals.total}} refus sur les 500 dernières validations</strong><p>Par motif : <span v-for="[k,n] in refusals.byReason" :key="k" class="tag">{{k}} · {{n}}</span></p><p>Licences les plus refusées : <span v-for="[k,n] in refusals.byLicence" :key="k" class="tag">{{k}} · {{n}}</span></p></div>
<div :class="{dashboard:home}">
<section v-for="v in sections" :key="v" class="box" :class="v">
<div class="heading"><h2><I :n="menu.find(a=>a[1]===v)?.[0]||'code-xml'"/>{{v==='Actions'?'Actions rapides':home&&v==='Licences'?'Aperçu des licences':label(v)+(home&&v==='Demandes'?' récentes':'')}}</h2>
<button v-if="home&&v!=='Actions'" @click="go(v)">{{v==='Demandes'?'Voir toutes':v==='Scripts'?'Voir tous':'Voir les licences'}}<I n="arrow-right"/></button></div>
<template v-if="v==='Actions'"><button class="quick" v-for="[icon,title,sub,target] in actions" @click="go(target)"><em><I :n="icon"/></em><div>{{title}}<small>{{sub}}</small></div><I n="arrow-right"/></button></template>
<template v-else>
<div class="table"><table>
<thead v-if="!home||v==='Demandes'"><tr><th v-for="title in ({Demandes:['#','Type','Script / Produit','Date','Statut',...admin?['Client','Assigné à']:[]],Scripts:['Script','Version','État','Serveurs','Langage','Mise à jour'],Licences:['Licence','Script','Statut','Activation','Expiration','Serveurs','Contrôle DRM'],Serveurs:['Serveur','IP','Script','Licence','Ajout','Contrôle','Statut','Client'],Clients:['Nom','E-mail','Inscription'],Produits:['Produit','Langage','Description'],Journaux:['Date','IP','Licence','Script','Version','Résultat'],Historique:['Date','Auteur','Action','Objet','Détail']} as any)[v]">{{title}}</th></tr></thead>
<tbody><template v-for="x in home?lists[v].slice(0,3):rows" :key="x.id">
<tr v-if="v==='Demandes'" @click="run(()=>openRequest(x.id))"><td><button class="plain">DR-{{x.id}}</button></td><td>{{kind(x.kind)}}</td><td>{{x.name}}</td><td>{{dt(x.createdAt)}}</td><td><span class="tag" :class="color(x.status)">{{x.status}}</span></td><template v-if="admin"><td>{{user(x.userId)}}</td><td>{{user(x.assignee)}}</td></template></tr>
<tr v-if="v==='Scripts'" @click="go('Script',x)"><td><button class="plain"><I n="layers"/>{{x.name}}</button></td><td><span class="tag">v{{version(x.id)?.version}}</span></td><td><span class="tag green">Signé</span></td><td>{{d.licenses.filter((a:any)=>a.scriptId===x.id).reduce((n:number,l:any)=>n+count(l.id),0)}} serveur(s)</td><template v-if="!home"><td>{{x.language}}</td><td>{{dt(version(x.id)?.createdAt)}}</td></template></tr>
<tr v-if="v==='Licences'" @click="editLicense(x)"><td><button class="plain">#{{x.id}} · {{x.key}}</button></td><td>{{script(x.scriptId)?.name}}</td><td><span class="tag" :class="color(status(x))">{{status(x)}}</span></td><template v-if="!home"><td>{{dt(x.createdAt)}}</td><td>{{dt(x.expiresAt)}}</td><td>{{count(x.id)}} / {{x.maxServers}}</td><td>{{dt(x.checkedAt,true)}}</td></template></tr>
<tr v-if="v==='Serveurs'"><td>{{x.name}}</td><td>{{x.ip}}</td><td>{{script(lic(x.licenseId).scriptId)?.name}}</td><td>#{{x.licenseId}}</td><td>{{dt(x.createdAt)}}</td><td>{{dt(x.checkedAt,true)}} <span class="tag" :class="serverHealth(x.checkedAt).tone">{{serverHealth(x.checkedAt).label}}</span></td><td>{{x.status}}</td><td>{{admin?user(x.userId):d.me.name}}</td><td v-if="x.status!=='Révoquée'"><button @click="editServer(x,admin?'Autorisation':'Modification IP')">{{admin?'Modifier':'Demander une modification'}}</button><button v-if="!admin" @click="editServer(x,'Suppression IP')">Demander le retrait</button></td></tr>
<tr v-if="v==='Clients'"><td><button @click="go('Client',x)">{{x.name}}</button></td><td>{{x.email}}</td><td>{{dt(x.createdAt)}}</td></tr>
<tr v-if="v==='Produits'"><td><button @click="go('Produit',x)">{{x.name}}</button></td><td>{{x.language}}</td><td>{{x.description}}</td></tr>
<tr v-if="v==='Journaux'"><td>{{dt(x.createdAt,true)}}</td><td>{{x.ip}}</td><td>{{x.licenseId}}</td><td>{{x.script}}</td><td>{{x.version}}</td><td>{{x.reason}}</td></tr>
<tr v-if="v==='Historique'"><td>{{dt(x.createdAt,true)}}</td><td>{{user(x.userId)}}</td><td>{{x.action}}</td><td>{{x.target}}</td><td>{{x.detail}}</td></tr>
</template></tbody></table>
<div v-if="!(home?lists[v]:rows).length" class="empty">{{v==='Demandes'?'Aucune demande à afficher.':v==='Scripts'?'Les scripts publiés apparaîtront ici.':v==='Licences'?'Aucune licence pour le moment.':'Aucun résultat.'}}<button v-if="!admin&&!lists[v].length&&['Demandes','Scripts'].includes(v)" class="primary" @click="ask()"><I n="plus"/>Faire une demande</button></div></div>
</template></section></div>
<div v-if="!home&&filtered.length>12" class="tools"><button :disabled="page===0" @click="page--">Précédent</button>{{page+1}} / {{Math.ceil(filtered.length/12)}}<button :disabled="(page+1)*12>=filtered.length" @click="page++">Suivant</button></div>
<form v-if="requestKinds.includes(view)" class="box form" @submit.prevent="newRequest">
<h2 v-if="wizard">{{step}} / 4 · {{['Projet','Dépôt des sources','Protection','Confirmation'][step-1]}}</h2>
<label v-if="step===1&&view==='Mise à jour'">Licence<select v-model="f.licenseId" required><option v-for="l in d.licenses" :value="l.id">#{{l.id}} · {{script(l.scriptId).name}}</option></select><small v-if="!d.licenses.length">Une licence est nécessaire. Activez un script ou déposez un projet.</small></label>
<template v-if="step===1">
<label v-if="view==='Assistance'">{{wizard?'Nom du projet':'Objet'}}<input v-model="f.name" required></label>
<template v-if="wizard"><label>Langage<input required v-model="f.language"></label><label>Plateforme<input required v-model="f.platform"></label><label>Version<input v-model="f.version" required></label></template>

<label>Description ou commentaire<textarea v-model="f.description" :required="view==='Assistance'"/></label>
</template>
<template v-if="step===2">
<label class="drop" @dragover.prevent @drop.prevent="uploadFiles($event.dataTransfer?.files||null)"><I n="cloud-upload"/>Déposez vos fichiers source ou votre ZIP ici · 10 Mo au total<input type="file" multiple @change="uploadFiles(($event.target as HTMLInputElement).files)"></label>
<button v-for="(file,i) in files" type="button" @click="files.splice(i,1)">{{file.name}} · {{file.size}} octets <I n="x"/></button>
<label class="line"><input type="checkbox" v-model="f.owned" required>Je confirme disposer des droits sur ce code.</label>
</template>
<p v-if="step===3">Contrôle SHA-256, signature Ed25519 du livrable et licence DRM limitée aux IP approuvées. L’intégration du contrôle dans le script est manuelle. Aucune obfuscation automatique.</p>


<template v-if="step===4"><h2>{{f.name||'Mise à jour'}} · v{{f.version}}</h2><p>{{f.language}} / {{f.platform}} · {{f.host}} {{f.ip}}</p><p>{{files.map(x=>x.name).join(', ')}}</p><p>Intégrité, signature et licence DRM avec contrôle IP</p></template>
<progress v-if="progress" :value="progress" max="100"/>
<div class="tools"><button v-if="step>1" type="button" @click="step--">Retour</button><button class="primary" :disabled="busy">{{wizard&&step<4?'Continuer':'Envoyer la demande'}}<I n="arrow-right"/></button></div>
</form>
<div v-if="view==='Suivi'" class="split">
<section class="box form">
<h2>{{kind(r.kind)}} <span class="tag" :class="color(r.status)">{{r.status}}</span></h2>
<p>{{admin?user(r.userId)+' · ':''}}{{dt(r.createdAt,true)}} · {{r.language}} {{r.platform}} {{r.version}}</p>
<button v-if="admin&&r.licenseId&&r.status==='Terminée'" @click="go('Autorisation',{licenseId:r.licenseId})"><I n="server"/>Ajouter une IP à cette licence</button><p v-if="!detail.messages.some((m:any)=>m.body===r.description)">{{r.description}}</p><p>{{r.host}} {{r.ip}} {{r.reference}}</p><p>{{r.options}}</p>
<div v-for="a in detail.files"><button @click="download(a.id)"><I n="download"/>{{a.kind}} · {{a.name}}</button><details><summary>Contenu et empreinte</summary><pre>{{a.manifest}}
SHA-256 · {{a.hash}}</pre></details></div>
<template v-if="detail.attestations?.length">
<h2>Certificats</h2>
<div v-for="c in detail.attestations" :key="c.publicId" class="cert">
<small>Attestation {{c.publicId}} · {{dt(c.createdAt,true)}}</small><small>Badge Markdown : <code>{{badgeMarkdown(c.publicId)}}</code></small>
<div class="tools"><span v-if="c.revoked" class="tag red">Révoqué</span><button v-if="admin&&!c.revoked" @click="revokeAttestation(c.publicId)">Révoquer</button><a class="tag" :href="'/api/certificate?id='+c.publicId+'&format=pdf'">Télécharger le certificat PDF</a><a class="tag" :href="'/api/certificate?id='+c.publicId+'&format=json'">JSON signé</a></div>
</div>
</template>
<div class="tools"><button @click="downloadFile('dossier',{id:r.id},'dossier-DR-'+r.id+'.pdf')"><I n="download"/>Exporter le dossier (PDF)</button></div>
<h2>Historique et messages</h2>
<article v-for="m in detail.messages"><small>{{m.name}} · {{dt(m.createdAt,true)}} {{m.internal?' · Interne':''}}</small>{{m.body}}</article>
<form @submit.prevent="submit('message',{id:r.id,body:msg,internal})">
<textarea v-model="msg" placeholder="Votre message" required/><label v-if="admin" class="line"><input type="checkbox" v-model="internal">Note interne</label>
<button :disabled="busy">Envoyer</button></form>
</section>
<section v-if="admin&&attestable" class="box form" data-testid="attest">
<h2>Attestation par version</h2>
<p>Ne sélectionnez « Réussi » que pour un essai réel du livrable. Les contrôles restent « Non testé » par défaut.</p>
<label>Moteur<select v-model="attestForm.engine"><option value="nanos">nanos world</option><option value="gmod">Garry’s Mod</option></select></label>
<label>SHA-256 du manifeste signé<input v-model.trim="attestForm.manifestSha256" maxlength="64" placeholder="64 caractères hexadécimaux"></label>
<label>Environnement d’essai<input v-model.trim="attestForm.environment" maxlength="120"></label>
<label>Version du moteur<input v-model.trim="attestForm.engineVersion" maxlength="80"></label>
<label>Vérificateur<input v-model.trim="attestForm.verifier" maxlength="120"></label>
<label>Date des essais<input type="date" v-model="attestForm.testedAt"></label>
<div v-for="id in ATTEST_CHECKS" :key="id" class="attest-row">
<span>{{id}}</span>
<select v-model="attestForm.results[id].result"><option>Non testé</option><option>Réussi</option><option>Échoué</option></select>
<input v-model.trim="attestForm.results[id].evidenceRef" maxlength="200" placeholder="Référence de preuve privée">
</div>
<div class="tools"><button class="primary" :disabled="busy" @click="issueAttestation">Émettre l’attestation</button></div>
</section>
<section v-if="admin&&!closed(r.status)" class="box form">
<template v-if="r.kind.endsWith(' IP')">
<h2>Autorisation IP</h2>
<p>{{r.name}} · Licence #{{r.licenseId}}</p>
<strong>{{r.kind}} · {{r.ip}}</strong>
<label>Réponse au client (facultatif)<textarea v-model="f.body" maxlength="8000"/></label>
<div class="tools"><button :disabled="busy" @click="decideIP(false)">Refuser</button><button class="primary" :disabled="busy" @click="decideIP(true)">Accepter</button></div>
</template>
<template v-else><h2>Traitement de la demande</h2>
<template v-if="['Protection','Activation','Mise à jour'].includes(r.kind)">
<label>Version protégée<input type="file" @change="files=Array.from(($event.target as HTMLInputElement).files||[])"></label>
<button :disabled="!files.length||busy" @click="submit('deliver',{id:r.id},files)">Déposer le livrable</button>
<button :disabled="busy" @click="submit('check',{id:r.id})">Vérifier les empreintes</button>
<pre v-for="j in detail.jobs">{{j.report}}</pre>
<label>Version à publier<input v-model="f.version"></label>
<label>Limite de serveurs<input type="number" min="1" v-model.number="f.maxServers"></label>
<label>Expiration facultative<input type="date" v-model="f.expiresAt"></label>
</template>
<label>Décision<select v-model="f.status"><option v-for="s in ['Analyse','Informations nécessaires','Protection en cours','Vérifications','Approuvée','Refusée','Terminée']">{{s}}</option></select></label>
<p>« Terminée » publie les livrables et crée la licence initiale. La licence ne contient aucune IP par défaut. Clôturer une demande IP applique le changement.</p>
<textarea v-model="f.body" placeholder="Motif ou réponse au client"/>
<button class="primary" :disabled="busy" @click="review">M’assigner et valider</button></template>
</section></div>
<section v-if="view==='Script'" class="box form"><h2>#{{selected.id}} · {{selected.name}}</h2><p>{{selected.description}}</p><p>{{selected.language}} · {{selected.platform}}</p>
<template v-if="d.versions.some((v:any)=>v.scriptId===selected.id)"><h2>Versions publiées</h2><div v-for="v in d.versions.filter((x:any)=>x.scriptId===selected.id)" :key="v.id" class="cert"><small>v{{v.version}} · {{dt(v.createdAt,true)}}</small></div></template>
<template v-if="d.attestations.some((a:any)=>a.scriptId===selected.id)">
<h2>Certificats</h2>
<div v-for="c in d.attestations.filter((a:any)=>a.scriptId===selected.id)" :key="c.publicId" class="cert">
<small>Attestation {{c.publicId}} · {{dt(c.createdAt,true)}}</small><small>Badge Markdown : <code>{{badgeMarkdown(c.publicId)}}</code></small>
<div class="tools"><a class="tag" :href="'/api/certificate?id='+c.publicId+'&format=pdf'">Certificat PDF</a><a class="tag" :href="'/api/certificate?id='+c.publicId+'&format=json'">JSON signé</a></div>
</div>
</template>
<button v-for="l in d.licenses.filter((a:any)=>a.scriptId===selected.id)" @click="editLicense(l)">Licence #{{l.id}} · {{status(l)}}</button>
<button v-for="item in d.requests.filter((a:any)=>a.scriptId===selected.id)" @click="run(()=>openRequest(item.id))">v{{item.version}} · Fichiers et suivi <I n="arrow-right"/></button>
<button v-if="admin" @click="go('Nouvelle licence',{id:selected.id})">Générer une licence</button></section>
<section v-if="view==='Client'" class="box form"><h2>{{selected.name}}</h2>{{selected.email}}
<button v-for="s in d.scripts.filter((a:any)=>a.userId===selected.id)" @click="go('Script',s)">{{s.name}}</button>
<p v-for="w in d.servers.filter((a:any)=>a.userId===selected.id)">{{w.ip}} · {{w.status}}</p>
<button v-for="a in d.requests.filter((a:any)=>a.userId===selected.id)" @click="run(()=>openRequest(a.id))">DR-{{a.id}} · {{a.name}} · {{a.status}}</button></section>
<section v-if="['Licence','Nouvelle licence','Autorisation'].includes(view)" class="box form">
<template v-if="view==='Licence'">
<h2>{{script(lic(f.id).scriptId).name}} · #{{f.id}}</h2><p>Script #{{lic(f.id).scriptId}} · {{status(lic(f.id))}} · {{count(f.id)}} / {{f.maxServers}} serveurs</p>
<button @click="run(async()=>{secret=secret?'':(await api('reveal',{id:f.id})).key})">{{secret?'Masquer':'Afficher la clé'}}</button><pre v-if="secret">{{secret}}</pre>
<button v-if="!admin" @click="go('Mise à jour',{licenseId:f.id})">Demander une mise à jour</button>
<button v-if="admin" @click="confirmRotation">Renouveler la clé</button>
</template>
<template v-if="admin">
<template v-if="view==='Autorisation'"><label>Client · script · licence<select v-model="f.licenseId" :disabled="!!f.entryId"><option v-for="l in d.licenses" :value="l.id">{{user(script(l.scriptId).userId)}} · {{script(l.scriptId).name}} · #{{l.id}}</option></select></label><label>Serveur<input v-model="f.host"></label><label>IP<input v-model="f.ip"></label></template>
<template v-else><label>Serveurs maximum<input type="number" min="1" v-model.number="f.maxServers"></label><label>Expiration<input type="date" v-model="f.expiresAt"></label></template>
<label v-if="view!=='Nouvelle licence'">Statut<select v-model="f.status"><option>Active</option><option>Suspendue</option><option>Révoquée</option></select></label>
<button class="primary" :disabled="busy" @click="confirmSave">Enregistrer</button>
</template></section>
<form v-if="view==='Produit'" class="box form" @submit.prevent="submit('product')"><label>Nom<input v-model="f.name" required></label><label>Langage<input v-model="f.language" required></label><label>Description<textarea v-model="f.description"/></label><button class="primary">Enregistrer</button></form>
<section v-if="view==='Documentation'" class="box form"><h2>Protéger et distribuer un script</h2><p>Déposez votre code depuis « Protéger un code ». L’équipe vérifie les sources et publie le livrable dans le suivi de la demande.</p><p>Pour un achat, envoyez une demande d’activation. Seule l’administration peut ajouter une IP. L’équipe contrôle la commande avant de délivrer la licence.</p><h2>Contrôle DRM</h2><p>Sécurisé par Pandora Shield · L’addon vérifie sa licence, sa version et l’IP de sortie du serveur avant de démarrer. Une IP doit être acceptée par l’administration. Une révocation ou une perte de connexion bloque les fonctions protégées au prochain contrôle, au plus tard à l’expiration du jeton de 60 secondes. Consultez CLAUDE.md pour intégrer le contrôle côté serveur.</p></section>
</main><dialog ref="dialog" class="request-modal" aria-labelledby="request-title" @cancel.prevent="dismiss" @click.self="dismiss">
<form @submit.prevent="sendRequest">
<div class="request-head"><em><I :n="ipRequest?'server':draft.kind==='Protection'?'code-xml':'key-round'"/></em>
<div><h2 id="request-title">{{ipRequest?(draft.kind==='Ajout IP'?'Autorisation IP':draft.kind):'Faire une demande'}}</h2><small>Votre message sera transmis à l’administration.</small></div>
<button type="button" aria-label="Fermer" :disabled="busy" @click="dismiss"><I n="x"/></button></div>
<template v-if="ipRequest">
<label>Script concerné<select required v-model="draft.licenseId" :disabled="!!draft.entryId||!eligible.length">
<option disabled :value="undefined">Choisir un script</option>
<option v-for="l in eligible" :key="l.id" :value="l.id">{{script(l.scriptId)?.name}} · Licence #{{l.id}}</option>
</select></label>
<p v-if="!eligible.length">Une licence active est nécessaire pour demander une autorisation IP.</p>
<template v-else>
<label v-if="draft.kind==='Ajout IP'">Adresse IP (une ou plusieurs)<textarea v-model.trim="draft.ip" required maxlength="2000" rows="3" placeholder="Une ou plusieurs adresses, séparées par des retours à la ligne ou des virgules (20 maximum)"/></label><label v-else>Adresse IP<input v-model.trim="draft.ip" :readonly="draft.kind==='Suppression IP'" required maxlength="45" placeholder="IPv4 ou IPv6" autocomplete="off"></label>
<label>Message à l’administrateur<textarea v-model.trim="draft.description" required maxlength="8000" rows="3" placeholder="Précisez le serveur concerné et le motif de votre demande…"/></label>
</template></template>
<template v-else><div class="request-types"><button type="button" v-for="k in ['Protection','Activation']" :aria-pressed="draft.kind===k" @click="draft.kind=k" :disabled="busy"><I :n="k==='Protection'?'shield-check':'key-round'"/>{{k}}</button></div>
<label>Nom du script<input v-model.trim="draft.name" maxlength="180" required placeholder="Ex. Pandora Core"></label>
<label v-if="draft.kind==='Activation'">Référence d’achat (facultatif)<input v-model="draft.reference" maxlength="180" placeholder="Numéro de commande"></label>
<label>Message à l’administrateur<textarea v-model.trim="draft.description" maxlength="8000" required rows="3" :placeholder="draft.kind==='Protection'?'Précisez le langage et ce que vous souhaitez protéger…':'Indiquez le script acheté et les détails utiles à son activation…'"/></label>
<template v-if="draft.kind==='Protection'">
<label class="attach"><I n="cloud-upload"/><span>{{attachments.length?attachments.length+' fichier(s) sélectionné(s)':'Joindre le code ou un ZIP'}}<small>Facultatif · 10 Mo maximum</small></span><input type="file" multiple @change="attachments=Array.from(($event.target as HTMLInputElement).files||[])"></label>
<label v-if="attachments.length" class="line"><input type="checkbox" required v-model="draft.owned">Je dispose des droits sur ce code.</label>
</template>
</template><p v-if="failure" role="alert">{{failure}}</p>
<footer><button type="button" @click="dismiss" :disabled="busy">Annuler</button><button v-if="ipRequest&&!eligible.length" class="primary" type="button" @click="ask('Activation')">Demander une activation</button><button v-else class="primary" :disabled="busy">{{busy?'Envoi…':'Envoyer la demande'}}<I n="arrow-right"/></button></footer>
</form>
</dialog></template></template>