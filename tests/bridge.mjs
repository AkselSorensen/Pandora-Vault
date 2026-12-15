import assert from 'node:assert/strict'
import {ticket,challenge,checkTicket} from '../client.mjs'
import {spawn,execFileSync} from 'node:child_process'
import {readFileSync,appendFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
export async function testBridge({origin,key,scriptId,version,publicKey,revoke}){
 const req=challenge(key,scriptId,version)
 assert(!JSON.stringify(req).includes(key))
 const send=()=>fetch(origin+'/api/validate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req)})
 const res=await send()
 assert.equal(res.status,200)
 const reply=await res.json()
 assert(checkTicket(reply,req,publicKey))
 assert(!checkTicket({...reply,payload:reply.payload+' '},req,publicKey))
 assert.equal((await send()).status,403)
 assert.equal(await ticket('http://127.0.0.1:1',key,scriptId,version,publicKey),null)
 const out=execFileSync(process.execPath,['shield/pack.mjs','gmod',String(scriptId),version,'shield/example.lua','19487',origin],{encoding:'utf8'}).trim()
 const config=JSON.parse(readFileSync(join(out,'shield.json'),'utf8'))
 const env={PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,PANDORA_LICENSE:key}
 const start=()=>spawn(process.execPath,['shield/bridge.mjs','shield.json'],{cwd:out,env,stdio:'inherit',windowsHide:true})
 const lease=async(body=config.token)=>{
 for(let i=0;i<30;i++){
 try{return (await fetch('http://127.0.0.1:19487/lease',{method:'POST',body})).status}catch{await delay(400)}
 }
 throw Error('Relais indisponible')
 }
 const file=join(out,config.root,'lua','autorun','server','pandora_'+scriptId+'.lua')
 const original=readFileSync(file)
 appendFileSync(file,'--tampered')
 let child=start()
 try{assert.equal(await lease(),403)}finally{child.kill()}
 await delay(700)
 writeFileSync(file,original)
 child=start()
 try{
 assert.equal(await lease(),200)
 assert.equal(await lease('0'.repeat(64)),403)
 await revoke()
 await delay(21500)
 assert.equal(await lease(),403)
 }finally{child.kill()}
 console.log('OK · ticket signé, rejet du rejeu, panne, relais, coupure après révocation')
}
