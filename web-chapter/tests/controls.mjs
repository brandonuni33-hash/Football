// Run from the game directory: node tests/controls.mjs
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import binary from '@sparticuz/chromium'

const server = await createServer({server:{port:0,host:'127.0.0.1'},logLevel:'error'})
await server.listen()
let browser
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM || await binary.executablePath(), args:['--no-sandbox']})
  const page = await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390}})
  await page.route('**/controller-test', r=>r.fulfill({contentType:'text/html',body:
    '<meta name="viewport" content="width=device-width, initial-scale=1"><div id="pad" style="position:fixed;inset:0"></div>'}))
  await page.goto(server.resolvedUrls.local[0]+'controller-test')
  await page.evaluate(async () => {
    const {Controls} = await import('/src/controls.ts')
    window.padControl = new Controls(document.querySelector('#pad'))
  })
  const sample = ()=>page.evaluate(()=>window.padControl.sample())
  const mode = (owner,receiving=false)=>page.evaluate(([owner,receiving])=>window.padControl.update({
    owner,receiving,players:[0,0,0,1,1,1,0,1].map(team=>({team}))
  }),[owner,receiving])
  await mode(1)
  await page.tap('[data-act=call]')
  assert.equal((await sample()).call,true)
  assert.equal((await sample()).call,undefined)
  await mode(0)
  const cdp = await page.context().newCDPSession(page)
  const touch = (type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  const centre = async (selector,id)=>{
    const b = await page.locator(selector).boundingBox()
    return {x:b.x+b.width/2,y:b.y+b.height/2,id}
  }
  const stick = await centre('#move-joystick',1)
  const pass = await centre('[data-act=pass]',2)
  stick.x+=16
  await touch('touchStart',stick)
  await touch('touchStart',stick,pass)
  const target = {...pass,y:pass.y-40}
  await touch('touchMove',stick,target)
  const drag = await sample()
  assert(drag.x>0.1 && drag.x<1 && drag.aimZ<-.9 && !drag.pass)
  await touch('touchEnd',target)
  const released = await sample()
  assert(released.pass && released.aimZ<-.9 && released.x>0)
  await touch('touchEnd')
  assert.equal((await sample()).x,0)
  await mode(-1,true)
  await page.tap('[data-act=shoot]')
  assert((await sample()).shoot)
  await mode(3)
  await page.tap('[data-act=tackle]')
  assert((await sample()).tackle)
  await page.keyboard.down('KeyD')
  await page.keyboard.down('ArrowUp')
  await page.keyboard.down('Shift')
  await page.keyboard.press('KeyK')
  const k = await sample()
  assert(k.x===1 && k.aimZ===-1 && k.sprint && k.shoot)
  await page.evaluate(()=>window.padControl.reset())
  const empty = await sample()
  assert(!empty.sprint && !empty.x && !empty.z && !empty.shoot)
  await mode(0)
  for(const [width,height] of [[844,390],[390,844],[320,568],[667,375]]) {
    await page.setViewportSize({width,height})
    const nodes = await page.locator('#move-joystick, [data-act]').evaluateAll(els=>els.map(e=>{
      const r=e.getBoundingClientRect()
      return [r.left+r.width/2,r.top+r.height/2,r.width/2]
    }))
    for (const [i,[x,y,r]] of nodes.entries()) {
      assert(r>=22 && x>=r && y>=r && x+r<=width && y+r<=height)
      for (const [u,v,s] of nodes.slice(0,i)) assert(Math.hypot(u-x,v-y)>=s+r)
    }
  }
  // Drive the real Rapier match, without rendering, from browser touch events.
  await page.evaluate(async () => {
    const {createMatch} = await import('/src/sim.ts')
    window.kickoff = async function() {
      const match = window.match = await createMatch('Alex')
      window.frame = (n, untilTouch=false) => {
        for(let i=0;i<n;++i) {
          match.step(1/60,window.padControl.sample())
          window.padControl.update(match)
          if (untilTouch && match.owner===0) return true
        }
        return false
      }
      return window.frame(180,true)
    }
  })
  for (const [command,stat] of [['pass','passes'],['shoot','shots']]) {
    assert(await page.evaluate(()=>window.kickoff()),'initial pass must reach human')
    await page.tap('[data-act='+command+']')
    const count = await page.evaluate(s=>{
      window.frame(30)
      const n = window.match.stats[s]
      window.match.dispose()
      return n
    },stat)
    assert.equal(count,1)
  }
  console.log('Rapier + touch: opening reception, pass and shot confirmed by match statistics')
  await page.evaluate(()=>window.padControl.dispose())
  console.log('Controls passed: simultaneous movement and aimed pass, contextual buttons, keyboard, reset, four layouts')
} finally {
  await browser?.close()
  await server.close()
}

