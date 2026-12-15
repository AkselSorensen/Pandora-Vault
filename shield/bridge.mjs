import {createServer} from 'node:http'
import {createHash,verify,timingSafeEqual} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {resolve,dirname,sep} from 'node:path'
import {ticket,label} from '../client.mjs'
const config=resolve(process.argv[2]||'shield.json')
const {origin,script,version,port,token,root,publicKey}=JSON.parse(readFileSync(config,'utf8'))
const key=process.env.PANDORA_LICENSE
if(!/^PDS-[0-9a-f]{64}$/.test(key||'')||!/^\w{64}$/.test(token)||!Number.isInteger(port)||port<1024||port>65535)throw Error(label+' · Configuration invalide')
const base=resolve(dirname(config),root)
function intact(){
 try{
 const {manifest,signature}=JSON.parse(readFileSync(resolve(base,'pandora.json'),'utf8'))
 if(!verify(null,Buffer.from(manifest),publicKey,Buffer.from(signature,'base64url')))return false
 const m=JSON.parse(manifest)
 return m.script===script&&m.version===version&&m.files.length>0&&m.files.every(([file,digest])=>{
 const path=resolve(base,file)
 return path.startsWith(base+sep)&&createHash('sha256').update(readFileSync(path)).digest('hex')===digest
 })
 }catch{return false}
}
let current=null,pending=false,last=''
async function renew(){
 if(pending)return
 pending=true
 try{
 current=intact()?await ticket(origin,key,script,version,publicKey):null
 const state=current?'Autorisé':'Accès refusé'
 if(last!==state)console.log(label+' · '+state)
 last=state
 }finally{pending=false}
}
await renew()
setInterval(renew,20000)
createServer({requestTimeout:5000},(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 const deny=()=>{res.writeHead(403);res.end(label+' · Accès refusé')}
 if(req.method!=='POST'||req.url!=='/lease'||req.headers['content-length']!=='64'||req.headers.origin)return deny()
 let body=''
 req.on('data',chunk=>{body+=chunk})
 req.on('end',()=>{
 const exp=current?JSON.parse(current.payload).exp:0
 if(!/^[a-f0-9]{64}$/.test(body)||!timingSafeEqual(Buffer.from(body),Buffer.from(token))||exp<=Date.now())return deny()
 res.setHeader('Content-Type','text/plain')
 res.end(String(Math.floor(exp/1000)))
 })
}).listen(port,'127.0.0.1',()=>console.log(label+' · Relais local '+port))
