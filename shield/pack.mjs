import fs from 'node:fs'
import {join,dirname,resolve} from 'node:path'
import {createHash,randomBytes,sign,createPrivateKey,createHmac,createPublicKey} from 'node:crypto'
import luamin from 'luamin'
const [engine,id,version,source='shield/example.lua',portText='18473',origin=process.env.APP_ORIGIN,nameArg]=process.argv.slice(2)
const name=(nameArg||'Script '+id).trim()
if(!/^[\p{L}\p{N} ._-]{1,60}$/u.test(name))throw Error('Nom d’addon invalide (lettres, chiffres, espaces, . _ - ; 60 caractères maximum)')
const script=Number(id),port=Number(portText)
if(!['gmod','nanos'].includes(engine)||!Number.isSafeInteger(script)||script<1||!version||!/^[a-zA-Z0-9._-]{1,60}$/.test(version)||!Number.isInteger(port)||port<1024||port>65535||!origin||!/^[0-9a-f]{64}$/.test(process.env.MASTER_KEY||''))throw Error('Usage depuis la racine : node --env-file=.env shield/pack.mjs gmod|nanos ID VERSION [source.lua] [port] [origine]')
const key=createPrivateKey({format:'der',type:'pkcs8',key:Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),createHmac('sha256',Buffer.from(process.env.MASTER_KEY,'hex')).update('sign').digest()])})
const publicKey=createPublicKey(key).export({format:'pem',type:'spki'})
const token=randomBytes(32).toString('hex')
const read=file=>fs.readFileSync(file,'utf8')
const code=read('shield/guard.lua').replace('__NAME__',name).replace('__TOKEN__',token).replace('__PORT__',portText).replace('__ADAPTER__',()=>read('shield/'+engine+'.lua').replaceAll('__ID__',id)).replace('__FEATURE__',()=>read(source))
const compact=luamin.minify(code)
const folder='pandora-'+script
const out=resolve('releases',engine+'-'+script+'-'+version+'-'+token.slice(0,8))
const file=engine==='gmod'?'lua/autorun/server/pandora_'+script+'.lua':'Server/Index.lua'
const files=[]
function write(path,data){
 const full=join(out,path)
 fs.mkdirSync(dirname(full),{recursive:true})
 fs.writeFileSync(full,data,{flag:'wx'})
}
function include(path,data){
 write(folder+'/'+path,data)
 files.push([path,createHash('sha256').update(data).digest('hex')])
}
include(file,compact)
const html=read('shield/denied.html')
const client=read('shield/'+engine+'-client.lua').replaceAll('__ID__',id)
const image=fs.readFileSync('public/mountain.png')
if(engine==='gmod'){
 include('lua/autorun/client/pandora_'+script+'.lua',client.replace('__HTML__',()=>html.replace('mountain.png','asset://garrysmod/materials/pandora_shield/mountain.png')))
 include('materials/pandora_shield/mountain.png',image)
}else{
 include('Client/Index.lua',client)
 include('Client/UI/denied.html',html)
 include('Client/UI/mountain.png',image)
}
if(engine==='nanos')include('Package.toml','[package]\nname = "Pandora '+script+'"\nauthor = "Pandora Shield"\nversion = "1.0.0"\ntype = "script"\n')
const manifest=JSON.stringify({engine,script,version,files})
write(folder+'/pandora.json',JSON.stringify({manifest,signature:sign(null,Buffer.from(manifest),key).toString('base64url')}))
write('shield.json',JSON.stringify({origin,script,version,token,port,root:folder,publicKey},null,2))
for(const path of ['client.mjs','shield/bridge.mjs'])write(path,read(path))
write('license.env.example','PANDORA_LICENSE=\n')
write('start-bridge.bat','@echo off\r\ncd /d "%~dp0"\r\nnode --env-file=license.env shield/bridge.mjs shield.json\r\npause\r\n')
console.log(out)
