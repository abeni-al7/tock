// Records the demo video from a running site:
//   node scripts/record-demo.mjs [url] [out-dir]
// Writes a .webm; docs/media holds the mp4 and gif made from it with ffmpeg.

import { chromium } from 'playwright'

const url = (process.argv[2] ?? 'https://tock-cron.vercel.app/').replace(/\/$/, '')
const out = process.argv[3] ?? 'demo-out'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const scrollTo = (page, selector) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 72, behavior: 'smooth' })
  }, selector)

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: out, size: { width: 1440, height: 900 } },
})
const page = await context.newPage()
await page.goto(url + '/?e=crowded-crontab')
await page.evaluate(() => document.fonts.ready)
await page.locator('.verdict').waitFor()
await pause(3400)

// The week: every job added at minute 0, and a sync that runs over itself.
await scrollTo(page, '.roll-panel')
await pause(3600)
await page.getByRole('tab', { name: 'Wed 9 Dec' }).click()
await pause(1800)

// The suggested schedule on the same week.
await page.getByRole('tab', { name: 'Suggested' }).click()
await pause(3600)
await scrollTo(page, '.fix')
await pause(3400)

// Kubernetes across the clock change: a run skipped in March, one doubled in November.
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
await pause(800)
await page.getByRole('button', { name: 'Examples' }).click()
await pause(1300)
await page.getByRole('button', { name: /CronJobs in New York/ }).click()
await page.locator('.verdict').waitFor()
await pause(2800)
await page.getByRole('button', { name: 'Show on the roll' }).nth(1).click()
await pause(4200)

// Editing a line updates everything as you type.
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
await pause(800)
const box = page.locator('.code-input')
await box.fill((await box.inputValue()).replace('schedule: "30 1 * * *"', 'schedule: "30 4 * * *"'))
await pause(3600)

await context.close()
await browser.close()
console.log(`video written to ${out}`)
