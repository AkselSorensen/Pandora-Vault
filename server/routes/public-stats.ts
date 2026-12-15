import {PrismaClient} from '@prisma/client'
// Chiffres agrégés publics : aucun nom, aucune IP, aucun client.
const db=new PrismaClient()
export default defineEventHandler(async e=>{
 setResponseHeaders(e,{'content-type':'application/json','cache-control':'public, max-age=300','x-content-type-options':'nosniff'})
 const [licences,servers]=await Promise.all([
  db.license.count({where:{status:'Active'}}),
  db.server.count({where:{status:'Active'}})
 ])
 return {licencesActives:licences,serveursAutorises:servers}
})
