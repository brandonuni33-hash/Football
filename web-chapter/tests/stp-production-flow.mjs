import {preview} from 'vite'
import {chromium,devices} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:0,host:'127.0.0.1'},logLevel:'error'})
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||await binary.executablePath(),args:['--no-sandbox']})
try {
 for(const width of [667,390]){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],viewport:{width,height:375}})
  await page.goto(base+'studio/?_vercel_share=test-preview')
  await page.getByRole('link',{name:'Production Manager'}).click()
  await page.getByText('Production Manager',{exact:true}).waitFor()
  await page.locator('.card').nth(3).waitFor()
  assert.equal(await page.locator('.card').count(),4)
  assert.equal(await page.locator('article').getByRole('link',{name:'Ouvrir le ticket #56'}).getAttribute('href'),'https://github.com/brandonuni33-hash/Football/issues/56')
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.equal(new URL(page.url()).searchParams.get('_vercel_share'),'test-preview')
  await page.getByRole('link',{name:'← STP Studio'}).click()
  assert.equal(new URL(page.url()).searchParams.get('_vercel_share'),'test-preview')
  await page.route('**/production/missions.json',async route=>{
   const original=await route.fetch()
   const body=await original.json()
   body.missions[3].evidence=null
   await route.fulfill({json:body})
  })
  await page.getByRole('link',{name:'Production Manager'}).click()
  await page.getByText('Registre indisponible. Consulte les tickets GitHub.').waitFor()
  assert.equal(await page.locator('.card').count(),0)
  await page.close()
 }
 console.log('Production : quatre missions, navigation et accès preview conservés, pas de débordement à 390/667px, registre malformé rejeté entièrement.')
} finally {
 await browser.close()
 await new Promise(resolve=>server.httpServer.close(resolve))
}
