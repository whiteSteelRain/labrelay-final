import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
let browser
try {
  const [ready] = await once(server.stdout, 'data')
  const origin = 'http://127.0.0.1:' + ready.toString().trim().split(' ').at(-1)
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } })
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const button = (name) => page.getByRole('button', { name }).first()
    const click = (name) => button(name).click()
    const toggle = async (name) => {
      await page.getByRole('switch', { name }).click()
      await page.waitForSelector('main[aria-busy=false]')
    }
    const see = async (text) => page.getByText(text).first().waitFor()
    const snap = async (name) => {
      assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
      if (process.env.SHOTS)
        await page.screenshot({ path: process.env.SHOTS + '/' + name + '-' + width + '.png' })
    }
    await page.goto(origin)
    await see('Replacement slots')
    assert.equal(await page.locator('.slot').count(), 6)
    await snap('console')
    await click(/Rejected/)
    await see('$60 over budget')
    await see('FL-2 training required')
    await see('Ends after deadline')
    await click('Details')
    await see('Availability')
    await click(/Eligible/)
    await click('Review')
    await see('All eligibility checks passed')
    await snap('review')
    await click('Cancel')
    assert.equal(await page.locator('.receipt').count(), 0)
    await click('Review')
    await click(/Approve & book/)
    await see('Booking confirmed')
    await snap('booked')
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('a[download]').click(),
    ])
    assert.match(await readFile(await download.path(), 'utf8'), /MB-101/)
    await page.reload()
    await see('Booking confirmed')
    await click(/Slot conflict/)
    await see('Confirmed slot lost')
    await see('Slot already taken')
    await snap('recovered')
    assert.equal(await page.locator('.receipt').count(), 0)
    assert.equal(await page.locator('.best h3').innerText(), 'Helix Imaging Core')
    await toggle('Revoke eligibility')
    assert.equal(await page.locator('.best h3').innerText(), 'Atlas Research Lab')
    await toggle('Booking timeout')
    await click('Review')
    await click(/Approve & book/)
    await see('The lab verified the original reservation')
    await page.getByRole('link', { name: 'Facilities' }).click()
    await see('View facility')
    assert.equal(await page.locator('.facility').count(), 3)
    await page.getByRole('button', { name: 'View facility' }).last().click()
    await see('Slot catalog')
    await snap('facility')
    const catalog = await (await page.request.get(origin + '/api/labs/atlas/catalog')).json()
    assert.equal(catalog.slots[0].status, 'booked')
    await page.getByRole('link', { name: 'Activity log' }).click()
    await see('Reservation verified')
    await page.getByRole('link', { name: 'Recovery' }).click()
    await click('Reset demo')
    await page.locator('dialog .primary').click()
    await see('Home instrument online')
    await click('Simulate instrument failure')
    await see('Replacement slots')
    await toggle('Slot conflict')
    await click('Review')
    await click(/Approve & book/)
    await see('Slot conflict · Search complete')
    await click('Edit experiment')
    await page.getByLabel(/Maximum budget/).fill('100')
    await click('Save changes')
    await see('No eligible slots')
    assert.equal(await page.locator('.slot .primary').count(), 0)
    assert.deepEqual(errors, [])
    console.log(width + 'px: browser flow passed')
    await page.close()
  }
} finally {
  await browser?.close()
  server.kill()
}
