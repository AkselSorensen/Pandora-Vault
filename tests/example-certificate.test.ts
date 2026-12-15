import {test,expect} from 'vitest'
import fs from 'node:fs'
import {REQUIRED_CHECKS,issueAttestation,sha256Hex,type Check} from '../server/attestation'
import {certificatePdf} from '../server/certificate'
// Génère public/exemple-certificat.pdf une seule fois : WRITE_EXAMPLE=1 npx vitest run tests/example-certificate.test.ts
const MASTER='05'.repeat(32)
const ZIP=sha256Hex('exemple-livrable')
const checks:Check[]=REQUIRED_CHECKS.map(id=>({id,result:'Réussi',testedAt:'2026-01-01T00:00:00Z',environment:'exemple',engineVersion:'exemple',verifier:'exemple',evidenceRef:'exemple',fileSha256:ZIP}))
test('certificat d’exemple',async()=>{
 const doc=issueAttestation({orderId:0,scriptId:0,scriptVersion:'1.0.0',engine:'nanos',zipSha256:ZIP,manifestSha256:sha256Hex('exemple-manifeste'),deliveryId:0,publicId:'exemple00000000000000000',checks},MASTER)
 const pdf=await certificatePdf(doc,'https://pandora.example',true)
 expect(pdf.subarray(0,5).toString('latin1')).toBe('%PDF-')
 if(process.env.WRITE_EXAMPLE==='1')fs.writeFileSync('public/exemple-certificat.pdf',pdf)
})
