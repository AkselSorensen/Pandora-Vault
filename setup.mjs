import {randomBytes} from 'node:crypto'
import {existsSync,writeFileSync} from 'node:fs'
const hex=(n=32)=>randomBytes(n).toString('hex')
const base32=bytes=>bytes.toString('hex').split('').map(x=>parseInt(x,16).toString(2).padStart(4,'0')).join('').match(/.{5}/g).map(x=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[parseInt(x,2)]).join('')
if(!existsSync('.env')){
 const otp=randomBytes(20)
 writeFileSync('.env',Object.entries({
  APP_ORIGIN:'http://localhost:3000',MASTER_KEY:hex(),POSTGRES_PASSWORD:hex(),STORAGE_PASSWORD:hex(),ADMIN_EMAIL:'admin@pandora.local',ADMIN_PASSWORD:hex(16),ADMIN_TOTP:otp.toString('hex'),ENROLL_BASE32:base32(otp)
 }).map(([k,v])=>k+'='+v).join('\n')+'\n',{mode:0o600,flag:'wx'})
 console.log('Accès admin dans .env. Ajouter ENROLL_BASE32 comme clé TOTP dans votre application Authenticator, puis retirer ENROLL_BASE32 du fichier.')
}

const {readFileSync,appendFileSync}=await import('node:fs')
const env=readFileSync('.env','utf8')
if(!env.includes('DATABASE_URL='))appendFileSync('.env','\nDATABASE_URL=postgresql://shield:'+env.match(/POSTGRES_PASSWORD=(\w+)/)[1]+'@127.0.0.1:55439/shield\n')
