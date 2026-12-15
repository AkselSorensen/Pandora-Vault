import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('test-results',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
for(const [width,height] of [[1440,900],[390,844]]){
 const page=await browser.newPage({viewport:{width,height}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://localhost:3000')
 await page.locator('.landing h1').waitFor()
 await page.waitForTimeout(1800)
 assert.equal(await page.locator(".toast.bad").count(),0)
 await page.screenshot({path:'test-results/landing-'+width+'.png'})
 await page.getByText('Voir la démo',{exact:false}).click()
 await page.getByRole('button',{name:'IP refusée'}).click()
 await page.getByText('Exécution bloquée').waitFor()
 await page.locator('summary').first().click()
 await page.getByRole('button',{name:'Demander un devis',exact:false}).click()
 await page.getByLabel('Nom complet').waitFor()
 await page.getByText('← Accueil').click()
 await page.locator('.login').click()
 await page.getByRole('button',{name:/Se connecter/}).waitFor()
 assert.deepEqual(errors,[])
 console.log('OK',width)
 await page.close()
}
}finally{await browser.close()}