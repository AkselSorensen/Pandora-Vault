import {PrismaClient} from '@prisma/client'
import {attestationPublicKey} from '../attestation'
// Statut public : aucune donnée client, seulement l’état des services.
const db=new PrismaClient()
async function check(fn:()=>Promise<unknown>){
 try{await fn();return {ok:true}}catch{return {ok:false}}
}
export default defineEventHandler(async e=>{
 const checks=[
  {name:'Base de données',...await check(()=>db.$queryRaw`SELECT 1`)},
  {name:'Clé de signature des attestations',...await check(async()=>{if(!attestationPublicKey(process.env.MASTER_KEY!).includes('BEGIN PUBLIC KEY'))throw Error('clé')})},
  {name:'Vérification publique des attestations',...await check(()=>db.attestation.count())}
 ]
 const allOk=checks.every(c=>c.ok)
 setResponseHeaders(e,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'})
 const rows=checks.map(c=>'<tr><td>'+c.name+'</td><td style="color:'+(c.ok?'#3ccf8e':'#ff6b73')+'">'+(c.ok?'Opérationnel':'Indisponible')+'</td></tr>').join('')
 return '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Statut · Pandora Shield</title><style>body{margin:0;background:#06070a;color:#eef0f4;font:16px/1.5 system-ui,sans-serif}main{width:min(92%,640px);margin:0 auto;padding:56px 0}table{width:100%;border-collapse:collapse;margin-top:24px}td{padding:14px 0;border-bottom:1px solid #1d2129}h1{font-size:30px;margin:0}</style></head><body><main><h1>Statut du service</h1><p style="color:#a4aab6">'+(allOk?'Tous les services répondent.':'Un service est indisponible.')+'</p><table>'+rows+'</table></main></body></html>'
})
