import {createHash,createHmac,createPrivateKey,createPublicKey,randomBytes,sign,verify} from 'node:crypto'

// Attestation interne par version livrée. Clé Ed25519 dédiée, dérivée de MASTER_KEY
// avec un libellé distinct de la clé DRM (libellé « sign »).
export const ATTESTATION_PROTOCOL='pandora-attestation-v1'
export const REQUIRED_CHECKS=[
 'signed-manifest',
 'file-hashes',
 'no-secrets-in-zip',
 'start-authorized',
 'refuse-unauthorized-ip',
 'refuse-revoked-license',
 'refuse-wrong-version',
 'refuse-tampered-file',
 'refuse-expired-ticket',
 'functions-stopped-on-disable',
 'kimetsu-screen',
] as const
export type CheckResult='Réussi'|'Échoué'|'Non testé'
export type Check={
 id:string
 result:CheckResult
 testedAt:string // ISO UTC
 environment:string
 engineVersion:string
 verifier:string
 evidenceRef:string // référence de preuve privée, jamais le contenu
 fileSha256:string // empreinte du fichier réellement testé
}
export type AttestationBody={
 protocol:typeof ATTESTATION_PROTOCOL
 publicId:string
 orderId:number
 scriptId:number
 scriptVersion:string
 engine:string
 zipSha256:string
 manifestSha256:string
 deliveryId:number
 issuedAt:string
 keyId:string
 checks:Check[]
}
export type SignedAttestation={body:AttestationBody;signature:string}
export type Verdict='valide'|'remplacé'|'révoqué'|'inconnu'|'signature invalide'|'fichier différent'|'indisponible'

// Sérialisation canonique : clés triées récursivement, pas d'espaces.
export function canonical(value:unknown):string{
 if(value===null||typeof value!=='object')return JSON.stringify(value)
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']'
 const keys=Object.keys(value as Record<string,unknown>).sort()
 return '{'+keys.map(k=>JSON.stringify(k)+':'+canonical((value as Record<string,unknown>)[k])).join(',')+'}'
}

const DER_PREFIX=Buffer.from('302e020100300506032b657004220420','hex')
export function attestationPrivateKey(masterHex:string){
 if(!/^[0-9a-f]{64}$/i.test(masterHex))throw Error('MASTER_KEY invalide')
 const seed=createHmac('sha256',Buffer.from(masterHex,'hex')).update('attestation-v1').digest()
 return createPrivateKey({format:'der',type:'pkcs8',key:Buffer.concat([DER_PREFIX,seed])})
}
export function attestationPublicKey(masterHex:string){
 return createPublicKey(attestationPrivateKey(masterHex)).export({format:'pem',type:'spki'}).toString()
}
export function keyIdOf(publicPem:string){
 return createHash('sha256').update(publicPem).digest('hex').slice(0,16)
}

// Identifiant public aléatoire, non séquentiel.
export function newPublicId(){
 return randomBytes(18).toString('base64url')
}

export const sha256Hex=(data:Uint8Array|string)=>createHash('sha256').update(data).digest('hex')

// Refuse l'émission si un contrôle obligatoire manque, échoue, est « Non testé »,
// ou porte sur un fichier différent de l'artefact final.
export function missingOrFailedChecks(checks:Check[],zipSha256:string):string[]{
 const problems:string[]=[]
 for(const id of REQUIRED_CHECKS){
 const c=checks.find(x=>x.id===id)
 if(!c){problems.push('manquant : '+id);continue}
 if(c.result!=='Réussi')problems.push(c.result+' : '+id)
 if(c.fileSha256!==zipSha256)problems.push('autre fichier : '+id)
 if(!c.environment||!c.engineVersion||!c.verifier||!c.evidenceRef)problems.push('preuve incomplète : '+id)
 }
 return problems
}

export function issueAttestation(body:Omit<AttestationBody,'protocol'|'keyId'|'issuedAt'|'publicId'>&{publicId?:string;issuedAt?:string},masterHex:string):SignedAttestation{
 const problems=missingOrFailedChecks(body.checks,body.zipSha256)
 if(problems.length)throw Error('Émission refusée · '+problems.join(', '))
 const publicPem=attestationPublicKey(masterHex)
 const full:AttestationBody={
 ...body,
 protocol:ATTESTATION_PROTOCOL,
 publicId:body.publicId||newPublicId(),
 issuedAt:body.issuedAt||new Date().toISOString(),
 keyId:keyIdOf(publicPem),
 }
 const signature=sign(null,Buffer.from(canonical(full)),attestationPrivateKey(masterHex)).toString('base64url')
 return {body:full,signature}
}

// Vérifie la signature avec la clé publique épinglée, pas celle fournie dans le document.
export function verifyAttestation(doc:SignedAttestation,publicPem:string):boolean{
 try{
 return verify(null,Buffer.from(canonical(doc.body)),createPublicKey(publicPem),Buffer.from(doc.signature,'base64url'))
 }catch{
 return false
 }
}

// Compare l'empreinte du ZIP sélectionné au certificat.
export function checkArtifact(doc:SignedAttestation|null,publicPem:string,zipSha256:string,revoked=false):Verdict{
 if(!doc)return 'inconnu'
 if(!verifyAttestation(doc,publicPem))return 'signature invalide'
 if(revoked)return 'révoqué'
 if(doc.body.zipSha256!==zipSha256)return 'fichier différent'
 return 'valide'
}
