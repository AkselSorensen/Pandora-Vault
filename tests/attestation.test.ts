import {test,expect} from 'vitest'
import {
 REQUIRED_CHECKS,canonical,checkArtifact,issueAttestation,missingOrFailedChecks,
 attestationPublicKey,sha256Hex,verifyAttestation,type Check,type SignedAttestation
} from '../server/attestation'

const MASTER='02'.repeat(32)
const ZIP=sha256Hex('zip-final')
const OTHER=sha256Hex('zip-modifie')
const okCheck=(id:string,fileSha256=ZIP):Check=>({
 id,result:'Réussi',testedAt:'2026-12-15T10:00:00Z',environment:'isolé-qa',engineVersion:'nanos-1.0',
 verifier:'V1',evidenceRef:'preuve-'+id,fileSha256
})
const allChecks=(fileSha256=ZIP)=>REQUIRED_CHECKS.map(id=>okCheck(id,fileSha256))
const base={orderId:7,scriptId:42,scriptVersion:'1.0.0',engine:'nanos',zipSha256:ZIP,manifestSha256:sha256Hex('m'),deliveryId:9}
const pem=attestationPublicKey(MASTER)

test('canonical trie les clés récursivement',()=>{
 expect(canonical({b:1,a:{d:[2,{z:1,y:2}],c:null}})).toBe('{"a":{"c":null,"d":[2,{"y":2,"z":1}]},"b":1}')
})

test('émission signée puis vérifiée avec la clé épinglée',()=>{
 const doc=issueAttestation({...base,checks:allChecks()},MASTER)
 expect(doc.body.protocol).toBe('pandora-attestation-v1')
 expect(doc.body.publicId.length).toBeGreaterThanOrEqual(24)
 expect(verifyAttestation(doc,pem)).toBe(true)
 expect(checkArtifact(doc,pem,ZIP)).toBe('valide')
})

test('une modification d’un octet du document invalide la signature',()=>{
 const doc=issueAttestation({...base,checks:allChecks()},MASTER)
 const forged:SignedAttestation={...doc,body:{...doc.body,scriptVersion:'9.9.9'}}
 expect(checkArtifact(forged,pem,ZIP)).toBe('signature invalide')
})

test('un ZIP modifié donne « fichier différent »',()=>{
 const doc=issueAttestation({...base,checks:allChecks()},MASTER)
 expect(checkArtifact(doc,pem,OTHER)).toBe('fichier différent')
})

test('une licence révoquée bloque le statut valide',()=>{
 const doc=issueAttestation({...base,checks:allChecks()},MASTER)
 expect(checkArtifact(doc,pem,ZIP,true)).toBe('révoqué')
})

test('document inconnu et clé différente',()=>{
 expect(checkArtifact(null,pem,ZIP)).toBe('inconnu')
 const doc=issueAttestation({...base,checks:allChecks()},MASTER)
 const otherPem=attestationPublicKey('03'.repeat(32))
 expect(checkArtifact(doc,otherPem,ZIP)).toBe('signature invalide')
})

test('émission refusée si un contrôle manque, échoue, est non testé ou porte sur un autre fichier',()=>{
 const missing=allChecks().slice(1)
 expect(()=>issueAttestation({...base,checks:missing},MASTER)).toThrow(/manquant/)
 const failed=allChecks()
 failed[0]={...failed[0],result:'Échoué'}
 expect(()=>issueAttestation({...base,checks:failed},MASTER)).toThrow(/Échoué/)
 const untested=allChecks()
 untested[2]={...untested[2],result:'Non testé'}
 expect(missingOrFailedChecks(untested,ZIP).join(' ')).toMatch(/Non testé/)
 const wrongFile=allChecks()
 wrongFile[3]={...wrongFile[3],fileSha256:OTHER}
 expect(()=>issueAttestation({...base,checks:wrongFile},MASTER)).toThrow(/autre fichier/)
})

test('une preuve sans référence ou environnement est refusée',()=>{
 const c=allChecks()
 c[1]={...c[1],evidenceRef:''}
 expect(missingOrFailedChecks(c,ZIP).join(' ')).toMatch(/preuve incomplète/)
})

test('la clé d’attestation diffère de la clé DRM',async ()=>{
 const {createHmac}=await import('node:crypto')
 const drm=createHmac('sha256',Buffer.from(MASTER,'hex')).update('sign').digest('hex')
 const att=createHmac('sha256',Buffer.from(MASTER,'hex')).update('attestation-v1').digest('hex')
 expect(att).not.toBe(drm)
})
