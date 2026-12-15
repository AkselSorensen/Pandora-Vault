import {PDFDocument,StandardFonts,rgb} from 'pdf-lib'
// Dossier d’une demande en PDF. Seuls les caractères WinAnsi sont écrits ; les autres sont remplacés.
const safe=(t:string)=>t.replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF\u0152\u0153\u2018\u2019\u201C\u201D\u2026\u20AC]/g,'?')
function wrap(font:any,text:string,size:number,width:number){
 const out:string[]=[]
 for(const para of safe(text).split(/\r?\n/)){
 let line=''
 for(const word of para.split(' ')){
  const test=line?line+' '+word:word
  if(font.widthOfTextAtSize(test,size)>width&&line){out.push(line);line=word}else line=test
 }
 out.push(line)
 }
 return out
}
export async function dossierPdf(d:{id:number,kind:string,name:string,status:string,createdAt:Date,messages:Array<{name:string,body:string,createdAt:Date,internal:boolean}>,files:Array<{name:string,kind:string,hash:string}>}){
 const pdf=await PDFDocument.create()
 const font=await pdf.embedFont(StandardFonts.Helvetica)
 const bold=await pdf.embedFont(StandardFonts.HelveticaBold)
 const red=rgb(0.82,0.2,0.24), ink=rgb(0.1,0.1,0.12), grey=rgb(0.4,0.42,0.46)
 let page=pdf.addPage([595,842]),y=790
 const newPage=()=>{page=pdf.addPage([595,842]);y=790}
 const line=(text:string,f:any,size:number,color:any)=>{for(const l of wrap(f,text,size,499)){if(y<60)newPage();page.drawText(l,{x:48,y,size,font:f,color});y-=size+5}}
 line('PANDORA SHIELD · DOSSIER',bold,9,red)
 line('DR-'+d.id+' · '+safe(d.name),bold,18,ink)
 y-=6
 line('Type : '+safe(d.kind)+' · Statut : '+safe(d.status),font,10,grey)
 line('Ouvert le '+d.createdAt.toISOString().slice(0,16).replace('T',' ')+' UTC',font,10,grey)
 y-=10
 line('Fichiers',bold,12,red)
 if(!d.files.length)line('Aucun fichier.',font,10,grey)
 for(const f of d.files)line(safe(f.name)+' · '+safe(f.kind)+' · SHA-256 '+f.hash,font,9,ink)
 y-=10
 line('Messages et décisions',bold,12,red)
 if(!d.messages.length)line('Aucun message.',font,10,grey)
 for(const m of d.messages)line(m.createdAt.toISOString().slice(0,16).replace('T',' ')+' · '+safe(m.name)+(m.internal?' · note interne':'')+'\n'+safe(m.body),font,10,ink)
 pdf.setTitle('Dossier DR-'+d.id)
 return Buffer.from(await pdf.save())
}
