import {test,expect} from '@playwright/test'
import {createHmac} from 'node:crypto'
test('Autorisation IP, refus et acceptation',async({page,browser})=>{
 const origin=process.env.APP_ORIGIN!
 test.skip(!origin?.includes(':3101'),'Instance de test requise')
 const admin=await browser.newPage()
 const send=async(p:any,action:string,data:any={},status=200)=>{
 const res=await p.request.post(origin+'/api/'+action,{headers:{origin,'X-Shield':'1'},data})
 const json=await res.json()
 expect(res.status(),JSON.stringify(json.error)).toBe(status)
 return json
 }
 const buf=Buffer.alloc(8)
 buf.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)))
 const h=createHmac('sha1',Buffer.from(process.env.ADMIN_TOTP!,'hex')).update(buf).digest()
 const otp=String((h.readUInt32BE(h[19]&15)&0x7fffffff)%1000000).padStart(6,'0')
 await send(admin,'login',{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD,otp})
 await send(page,'register',{name:'Test IP',email:Date.now()+'@example.org',password:'test-ip-'+Date.now()})
 const {id}=await send(page,'request',{kind:'Protection',name:'Pandora Core',description:'Protection'})
 const res=await admin.request.post(origin+'/api/deliver',{headers:{origin,'X-Shield':'1'},multipart:{payload:JSON.stringify({id}),file:{name:'test.js',mimeType:'text/plain',buffer:Buffer.from('test')}}})
 expect(res.ok()).toBeTruthy()
 await send(admin,'review',{id,status:'Terminée',version:'1',maxServers:2})
 const licenseId=(await send(page,'state')).licenses[0].id
 await send(page,'request',{kind:'Ajout IP',licenseId,ip:'invalid',description:'Erreur'},400)
 await page.goto(origin)
 admin.on('dialog',d=>d.accept())
 for(const accept of [false,true]){
 await page.getByRole('button',{name:/Demander une autorisation/}).click()
 const dialog=page.getByRole('dialog')
 await expect(dialog.getByLabel('Script concerné')).toHaveValue(String(licenseId))
 await dialog.getByLabel('Adresse IP').fill('192.0.2.77')
 await dialog.getByLabel('Message à l’administrateur').fill('Serveur de production')
 if(!accept)await page.screenshot({path:'test-results/ip.png'})
 await dialog.getByText('Envoyer la demande').click()
 await expect(dialog).not.toBeVisible()
 const req=(await send(page,'state')).requests[0]
 expect((await send(page,'state')).servers).toHaveLength(0)
 await send(page,'review',{id:req.id,status:'Terminée'},403)
 await admin.goto(origin)
 await admin.getByText('DR-'+req.id,{exact:true}).click()
 await expect(admin.getByText('Serveur de production',{exact:false}).first()).toBeVisible()
 await admin.getByRole('button',{name:accept?'Accepter':'Refuser',exact:true}).click()
 await expect(admin.getByRole('button',{name:'Accepter',exact:true})).toHaveCount(0)
 const state=await send(page,'state')
 expect(state.requests[0].status).toBe(accept?'Terminée':'Refusée')
 expect(state.servers.map((s:any)=>s.ip)).toEqual(accept?['192.0.2.77']:[])
 }
 await admin.close()
})