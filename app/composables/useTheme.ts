// Thème clair par défaut ; le choix de l’utilisateur est gardé dans son navigateur.
const KEY='pandora-theme'
export function useTheme(){
 const dark=useState('pandora-dark',()=>false)
 function apply(){
  if(import.meta.client)document.documentElement.classList.toggle('dark',dark.value)
 }
 function init(){
  try{dark.value=localStorage.getItem(KEY)==='dark'}catch{}
  apply()
 }
 function toggle(){
  dark.value=!dark.value
  try{localStorage.setItem(KEY,dark.value?'dark':'light')}catch{}
  apply()
 }
 return {dark,init,toggle}
}
