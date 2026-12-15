import {PDFDocument,StandardFonts,rgb} from 'pdf-lib'
import QRCode from 'qrcode'
import type {SignedAttestation} from './attestation'

// Certificat PDF d’une attestation : noir et rouge, sans nom de client ni nom de projet, sans preuve interne.
export async function certificatePdf(doc:SignedAttestation,origin:string,example=false){
 const b=doc.body
 const url=origin.replace(/\/$/,'')+'/verifier/'+b.publicId
 const pdf=await PDFDocument.create()
 const page=pdf.addPage([595,842])
 const font=await pdf.embedFont(StandardFonts.Helvetica)
 const bold=await pdf.embedFont(StandardFonts.HelveticaBold)
 const red=rgb(0.82,0.2,0.24), white=rgb(0.95,0.95,0.96), grey=rgb(0.62,0.65,0.7), line=rgb(0.16,0.18,0.22)
 page.drawRectangle({x:0,y:0,width:595,height:842,color:rgb(0.03,0.03,0.04)})
 page.drawText('PANDORA SHIELD',{x:48,y:790,size:10,font:bold,color:red})
 if(example)page.drawText('EXEMPLE · document non valide',{x:48,y:806,size:9,font:bold,color:red})
 page.drawText('Attestation de protection et d’intégrité',{x:48,y:760,size:20,font:bold,color:white})
 page.drawText('Attestation interne. Elle ne certifie pas un audit indépendant du code.',{x:48,y:738,size:9,font,color:grey})
 const qr=await pdf.embedPng(await QRCode.toBuffer(url,{type:'png',margin:1,width:220,color:{dark:'#000000',light:'#ffffff'}}))
 page.drawImage(qr,{x:440,y:640,width:120,height:120})
 page.drawText('Vérifier ce certificat',{x:440,y:626,size:8,font:bold,color:red})
 page.drawText(url.slice(0,url.indexOf('/verifier/')+10),{x:440,y:614,size:6.5,font,color:grey})
 page.drawText(url.slice(url.indexOf('/verifier/')+10),{x:440,y:606,size:6.5,font,color:grey})
 const rows:Array<[string,string]>=[
  ['Identifiant public',b.publicId],
  ['Version',b.scriptVersion],
  ['Moteur',b.engine],
  ['Émise le',new Date(b.issuedAt).toISOString().replace('T',' ').slice(0,16)+' UTC'],
  ['SHA-256 du ZIP livré',b.zipSha256],
  ['SHA-256 du manifeste',b.manifestSha256],
  ['Clé de signature',b.keyId]
 ]
 let y=590
 for(const [k,v] of rows){
  page.drawText(k.toUpperCase(),{x:48,y,size:8,font:bold,color:red})
  page.drawText(v,{x:190,y,size:9.5,font,color:white,maxWidth:360})
  y-=24
  page.drawLine({start:{x:48,y:y+14},end:{x:547,y:y+14},thickness:0.5,color:line})
 }
 y-=18
 page.drawText('CONTRÔLES',{x:48,y,size:10,font:bold,color:red})
 y-=20
 for(const c of b.checks){
  page.drawText(c.id,{x:48,y,size:9,font,color:white})
  page.drawText(c.result,{x:330,y,size:9,font:bold,color:c.result==='Réussi'?white:red})
  page.drawText(c.testedAt.slice(0,10),{x:450,y,size:9,font,color:grey})
  y-=17
 }
 y-=14
 page.drawText('Texte de l’attestation',{x:48,y,size:9,font:bold,color:red})
 y-=15
 const text='Pandora Shield atteste que le fichier identifié par cette empreinte SHA-256 a passé les contrôles indiqués à la date d’émission. Cette attestation couvre uniquement la version et les environnements mentionnés. Elle ne garantit ni l’absence de vulnérabilités ni l’impossibilité de contourner la protection.'
 const words=text.split(' '); let lineText=''
 for(const w of words){
  const test=lineText?lineText+' '+w:w
  if(font.widthOfTextAtSize(test,9)>499){page.drawText(lineText,{x:48,y,size:9,font,color:grey});y-=13;lineText=w}else lineText=test
 }
 if(lineText)page.drawText(lineText,{x:48,y,size:9,font,color:grey})
 pdf.setTitle('Attestation Pandora Shield '+b.publicId)
 pdf.setSubject('Version '+b.scriptVersion)
 return Buffer.from(await pdf.save())
}
