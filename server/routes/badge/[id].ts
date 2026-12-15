import {PrismaClient} from '@prisma/client'
import {attestationPublicKey,checkArtifact,type SignedAttestation} from '../../attestation'
// Badge SVG : vert uniquement pour une attestation réellement valide, gris sinon.
const db=new PrismaClient()
function svg(text:string,color:string){
 const w=230
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="28" role="img" aria-label="'+text+'">'
 +'<rect width="'+w+'" height="28" rx="6" fill="#0b0d12"/><rect x="0" y="0" width="6" height="28" rx="3" fill="'+color+'"/>'
 +'<text x="18" y="18" fill="#eef0f4" font-family="Segoe UI,Arial,sans-serif" font-size="13">'+text+'</text></svg>'
}
export default defineEventHandler(async e=>{
 setResponseHeaders(e,{'content-type':'image/svg+xml; charset=utf-8','cache-control':'public, max-age=300','x-content-type-options':'nosniff'})
 const id=String(e.context.params?.id||'').replace(/\.svg$/,'')
 if(!/^[A-Za-z0-9_-]{24,40}$/.test(id))return svg('Pandora Shield · identifiant invalide','#6f7685')
 const row=await db.attestation.findUnique({where:{publicId:id}})
 if(!row)return svg('Pandora Shield · non vérifié','#6f7685')
 const doc:SignedAttestation={body:JSON.parse(row.body),signature:row.signature}
 const revoked=!!(await db.audit.findFirst({where:{action:'attestation-revoke',target:id}}))
 const later=(await db.attestation.findMany({where:{scriptId:row.scriptId,createdAt:{gt:row.createdAt}}})).some(x=>JSON.parse(x.body).scriptVersion===doc.body.scriptVersion)
 const verdict=checkArtifact(doc,attestationPublicKey(process.env.MASTER_KEY!),doc.body.zipSha256,revoked)
 if(verdict==='valide'&&!later)return svg('Pandora Shield · attestation valide','#3ccf8e')
 return svg('Pandora Shield · non vérifié','#6f7685')
})
