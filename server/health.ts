// Santé d’un serveur autorisé, déduite de sa dernière validation réussie.
export type Health={label:string,tone:'green'|'amber'|'red'|''}
export function serverHealth(checkedAt:Date|string|null|undefined,now:Date=new Date()):Health{
 if(!checkedAt)return {label:'Jamais vu',tone:''}
 const age=now.getTime()-new Date(checkedAt).getTime()
 if(age<0||age<3600000)return {label:'Actif',tone:'green'}
 if(age<86400000)return {label:'Récent',tone:'amber'}
 return {label:'Silencieux',tone:'red'}
}
