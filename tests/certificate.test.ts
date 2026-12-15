import {test,expect} from 'vitest'
import {REQUIRED_CHECKS,issueAttestation,sha256Hex,type Check} from '../server/attestation'
import {certificatePdf} from '../server/certificate'
const MASTER='04'.repeat(32)
const ZIP=sha256Hex('zip-certificat')
const checks:Check[]=REQUIRED_CHECKS.map(id=>({id,result:'Réussi',testedAt:'2026-12-15T10:00:00Z',environment:'isolé-qa',engineVersion:'nanos-1.0',verifier:'V1',evidenceRef:'preuve-'+id,fileSha256:ZIP}))
const doc=issueAttestation({orderId:1,scriptId:2,scriptVersion:'1.0.0',engine:'nanos',zipSha256:ZIP,manifestSha256:sha256Hex('m'),deliveryId:3,checks},MASTER)
test('le certificat est un PDF valide',async()=>{
 const pdf=await certificatePdf(doc,'http://localhost:3000')
 expect(pdf.subarray(0,5).toString('latin1')).toBe('%PDF-')
 expect(pdf.toString('latin1',pdf.length-30)).toContain('%%EOF')
 expect(pdf.length).toBeGreaterThan(3000)
})
test('le certificat accepte une origine avec un slash final',async()=>{
 const pdf=await certificatePdf(doc,'https://pandora.example/')
 expect(pdf.subarray(0,5).toString('latin1')).toBe('%PDF-')
})
test('le certificat génère un PDF pour chaque moteur et une version longue',async()=>{
 const long=issueAttestation({orderId:1,scriptId:2,scriptVersion:'9.9.9-'+'x'.repeat(40),engine:'gmod',zipSha256:ZIP,manifestSha256:sha256Hex('m'),deliveryId:3,checks},MASTER)
 const pdf=await certificatePdf(long,'http://localhost:3000')
 expect(pdf.subarray(0,5).toString('latin1')).toBe('%PDF-')
})
