import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1440,height:810}})
 await page.goto(pathToFileURL(resolve(process.argv[2])).href)
 await page.screenshot({path:'test-results/kimetsu.png'})
}finally{await browser.close()}