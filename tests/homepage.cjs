// Run after python3 publish.py with Playwright and its Chromium/WebKit browsers installed:
// node --test tests/homepage.cjs
const assert = require('node:assert/strict')
const test = require('node:test')
const { pathToFileURL } = require('node:url')
const { chromium, webkit } = require('playwright')

for (const engine of [chromium, webkit]) {
  test(`mobile homepage in ${engine.name()}`, async t => {
    const browser = await engine.launch()
    t.after(() => browser.close())
    const page = await browser.newPage({
      viewport: { width: 320, height: 640 },
      hasTouch: true,
      isMobile: true,
      timezoneId: 'Asia/Tokyo',
    })
    const errors = []
    page.on('pageerror', error => errors.push(error))
    const sign = page.locator('output')
    const board = page.locator('h1 button')
    const tower = page.locator('#tower')
    const bus = page.locator('#bus')

    // Cross 2 AM in San Francisco from a visitor's unrelated timezone.
    await page.clock.install({ time: new Date('2026-12-13T09:59:55Z') })
    await page.goto(pathToFileURL('build/index.html').href)
    await page.clock.pauseAt(new Date('2026-12-13T09:59:59Z'))
    assert.equal(await sign.innerText(), '')
    await page.clock.runFor(61000)
    assert.equal(await sign.innerText(), 'OWL SERVICE')

    const before = await bus.boundingBox()
    await bus.tap()
    await page.clock.runFor(900)
    assert.equal(await sign.innerText(), 'STOP REQUESTED')
    const stopped = await bus.boundingBox()
    assert.ok(stopped.x > before.x)
    await page.clock.runFor(1000)
    assert.deepEqual(await bus.boundingBox(), stopped)
    await page.clock.runFor(2500)
    assert.ok((await bus.boundingBox()).x > stopped.x)
    assert.equal(await sign.innerText(), 'OWL SERVICE')

    await tower.tap()
    await page.clock.runFor(2300)
    assert.equal(await tower.getAttribute('aria-pressed'), 'true')
    await page.keyboard.type('fog')
    assert.equal(await tower.getAttribute('aria-pressed'), 'false')

    const nav = page.locator('nav')
    const layout = await nav.boundingBox()
    await board.tap()
    await page.clock.runFor(300)
    for (const label of ['49 VAN NESS', '14 MISSION', '33 ASHBURY', '48 QUINTARA', '24 DIVISADERO', 'OUT OF SVC']) {
      assert.equal(await board.innerText(), label)
      assert.deepEqual(await nav.boundingBox(), layout)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.clock.runFor(750)
    }
    assert.equal(await board.innerText(), 'Rishav Rout')
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.fastForward(3 * 3600000)
    assert.equal(await sign.innerText(), '')
    await page.reload()
    const frame = () => page.locator('canvas').evaluate(canvas => canvas.toDataURL())
    const clear = await frame()
    await tower.tap()
    assert.notEqual(await frame(), clear)
    await tower.tap()
    assert.equal(await frame(), clear)
    await bus.press('Space')
    assert.equal(await sign.innerText(), 'STOP REQUESTED')
    assert.notEqual(await frame(), clear)
    await page.clock.runFor(5000)
    assert.equal(await sign.innerText(), '')
    assert.equal(await frame(), clear)
    assert.deepEqual(errors, [])
  })
}
