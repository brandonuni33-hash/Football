import {chromium} from 'playwright'
import binary from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const url=process.env.URL||'https://street-to-pro-dribble-lab.vercel.app/'
const browser=await chromium.launch({executablePath:await binary.executablePath(),proxy:process.env.TEST_PROXY?{server:process.env.HTTPS_PROXY||process.env.https_proxy}:undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try{
const errors=[]
for(const viewport of [{width:844,height:390},{width:390,height:844}]){
 const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,ignoreHTTPSErrors:!!process.env.TEST_PROXY})
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 const r=await page.goto(url,{timeout:60000})
 assert.equal(r.status(),200)
 await page.locator('#loading').waitFor({state:'hidden',timeout:45000})
 const cdp=await page.context().newCDPSession(page)
 const stick=await page.locator('.stp-stick').boundingBox(), sprint=await page.locator('[data-act=sprint]').boundingBox()
 assert(stick&&sprint)
 const a={x:stick.x+stick.width*.82,y:stick.y+stick.height*.5,id:1}
 const b={x:sprint.x+sprint.width/2,y:sprint.y+sprint.height/2,id:2}
 const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 await send('touchStart',[a])
 await page.waitForTimeout(500)
 await send('touchStart',[a,b])
 await page.waitForTimeout(2000)
 assert(await page.locator('.stp-stick').evaluate(e=>e.classList.contains('pressed')))
 assert(await page.locator('[data-act=sprint]').evaluate(e=>e.classList.contains('pressed')))
 assert.notEqual(await page.locator('#touch').textContent(),'—')
 console.log(viewport,'touch + sprint',await page.locator('#touch').textContent(),await page.locator('#pace').textContent(),await page.locator('#gap').textContent())
 await send('touchEnd',[])
 await page.tap('#foot')
 assert.match(await page.locator('#foot').textContent(),/gauche/)
 await page.tap('#slow');assert.equal(await page.locator('#slow').textContent(),'0,5×')
 await page.tap('#camera')
 assert.equal(await page.locator('#camera').textContent(),'Vue appuis')
 await page.tap('#camera');assert.equal(await page.locator('#camera').textContent(),'Vue large')
 await page.tap('#reset');assert.equal(await page.locator('#touch').textContent(),'—')
 const h=await page.locator("[data-act=shield]").boundingBox()
 await send("touchStart",[a,{id:2,x:h.x+h.width/2,y:h.y+h.height/2}])
 await page.waitForFunction(()=>document.querySelector("#pace").textContent==="Protection",{},{timeout:5000})
 await send("touchEnd",[])
 await page.tap("#reset")
 await page.tap('#duel');assert.equal(await page.locator('#duel').textContent(),'Solo');await page.waitForTimeout(300)
 mkdirSync('captures/lab',{recursive:true})
 await page.screenshot({path:'captures/lab/public-'+viewport.width+'.png'})
 await page.close()
}
assert.deepEqual(errors,[])
console.log('Public mobile OK, no JavaScript errors')
}finally{await browser.close()}
