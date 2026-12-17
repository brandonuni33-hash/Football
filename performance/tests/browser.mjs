import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--no-sandbox'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1240, height: 840 } }),
    errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  await p.goto(pathToFileURL(process.argv[2] || 'STP-Lab-V1.html').href)
  await p.waitForFunction(() => document.querySelector('#loading').textContent === '')
  assert.equal(await p.locator('input[type=range]').count(), 27)
  await p.selectOption('#clip', 'idle')
  await p.click('#pause')
  await p.click('#step')
  await p.click('#save')
  await p.selectOption('#profile', { label: 'Élite' })
  await p.check('#dual')
  await p.check('#bones')
  await p.uncheck('#dual')
  await p.click('#play')
  await p.click('#carry')
  await p.keyboard.down('ArrowRight')
  await p.click('#receive')
  await p.waitForFunction(
    () =>
      document.querySelector('#m7').textContent.endsWith(' m') &&
      !document.querySelector('#m7').textContent.includes('≈'),
  )
  await p.keyboard.up('ArrowRight')
  for (const n of [20, 95]) {
    await p.locator('#puissance').fill(String(n))
    await p.click('#carry')
    await p.click('#shoot')
    await p.waitForFunction((n) => {
      const v = parseFloat(document.querySelector('#m5').textContent)
      return n < 50 ? v < 23 : v > 28
    }, n)
    console.log('Power', n, await p.locator('#m5').textContent())
  }
  await p.setViewportSize({ width: 390, height: 844 })
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await p.click('#studio')
  await p.selectOption('#person', { label: 'Kemi' })
  await p.selectOption('#clip', 'shoot')
  await p.click('#sim')
  await p.waitForFunction(() => document.querySelector('#simOut').textContent.includes('Score'))
  await p.click('#restore')
  assert.equal(await p.locator('#vitesse').inputValue(), '52')
  assert.deepEqual(errors, [])
  console.log('PASS studio / game / sliders / mobile viewport / A-B')
} finally {
  await browser.close()
}
