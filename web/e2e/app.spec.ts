import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const saved = (n: string) => JSON.parse(readFileSync(new URL(`../../results/${n}.json`, import.meta.url), 'utf8'))
const problems: string[] = []
test.beforeEach(({ page }) => {
  problems.length = 0
  page.on('pageerror', e => problems.push(String(e)))
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()) })
  // the demo must work with no outside network
  page.on('request', r => { if (!/^(http:\/\/localhost|blob:|data:)/.test(r.url())) problems.push(r.url()) })
})
test.afterEach(() => expect(problems).toEqual([]))
const road = (page: Page, id: number) => page.locator(`[data-link="${id}"]`)

test('textbook: closing the shortcut takes 80 to 65 and reopening restores it', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('avg')).toHaveText('80.0 min')
  await road(page, 3).click()
  await expect(page.getByTestId('avg')).toHaveText('65.0 min')
  await expect(page.getByTestId('verdict')).toContainText('18.8% faster, was 80.0')
  await expect(page.getByTestId('faster')).toHaveText('4,000')
  await expect(page.getByTestId('proof')).toContainText('Yes. ')
  await expect(page.getByTestId('range')).toContainText('helps from about 0.80× to 2.20×')
  await page.getByRole('button', { name: 'Reopen all roads' }).click()
  await expect(page.getByTestId('avg')).toHaveText('80.0 min')
})

test('traffic slider removes the benefit', async ({ page }) => {
  await page.goto('/')
  await road(page, 3).click()
  await page.getByRole('slider').fill('0.5')
  await expect(page.getByTestId('avg')).toHaveText('55.0 min')
  await expect(page.getByTestId('verdict')).toContainText('slower, was 40.0')
})

test('Sioux Falls: ranking agrees with the saved search and no closure helps', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Sioux Falls' }).click()
  await expect(page.getByText('None helps.')).toBeVisible({ timeout: 30_000 })
  const best = Math.min(...saved('siouxfalls').twoWay.map((r: { pct: number }) => r.pct))
  const first = page.locator('.ranking li button').first()
  await expect(first).toContainText(`+${best.toFixed(1)}%`)
  await first.click()
  await expect(page.getByTestId('verdict')).toContainText(`${best.toFixed(1)}% slower`)
})

test('roads can be closed from the keyboard, one direction at a time', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Sioux Falls' }).click()
  await page.getByLabel('Close both directions').uncheck()
  await road(page, 1).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Closed: 1 → 2')).toBeVisible()
})

test('cut-off trips are called out, not averaged away', async ({ page }) => {
  await page.goto('/')
  await road(page, 1).click()
  await road(page, 2).click()
  await expect(page.getByTestId('verdict')).toHaveText('4,000 trips have no route left')
  await expect(page.getByText('No open route is left')).toBeVisible()
})

test('findings open the matching map', async ({ page }) => {
  await page.goto('/#/findings')
  await page.locator('.worst button').first().click()
  const worst = Math.max(...saved('siouxfalls').twoWay.map((r: { pct: number }) => r.pct))
  await expect(page.getByTestId('verdict')).toContainText(`${worst.toFixed(1)}% slower`)
})

test('checks page re-solves every closure in the browser', async ({ page }) => {
  await page.goto('/#/checks')
  await page.getByRole('button', { name: 'Solve every closure' }).click()
  await expect(page.getByTestId('live')).toContainText('114 of 114', { timeout: 40_000 })
  await expect(page.getByTestId('live')).toContainText('percentage points')
})

test('your own network: loads files and explains bad ones', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Your own' }).click()
  const net = page.getByLabel('Network', { exact: true }).last(), trips = page.getByLabel('Trip table')
  const file = (name: string, text: string) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) })
  await trips.setInputFiles(file('t.tntp', 'Origin 1\n 3 : 100;\n'))
  await net.setInputFiles(file('bad_net.tntp', '1 2 0 1 1 0.15 4 ;'))
  await page.getByRole('button', { name: 'Load network' }).click()
  await expect(page.getByRole('alert')).toContainText('capacity must be above zero')
  await net.setInputFiles(file('mini_net.tntp', '1 2 100 1 5 0.15 4 ;\n2 3 100 1 5 0.15 4 ;\n1 3 100 1 12 0 1 ;'))
  await page.getByRole('button', { name: 'Load network' }).click()
  await expect(page.getByText('Loaded: mini')).toBeVisible()
  await expect(page.getByTestId('avg')).toHaveText('11.50 units') // 5 * 1.15 twice
})

for (const path of ['map', 'planner', 'findings', 'checks', 'limits']) {
  test(`${path} fits a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    await page.goto(`/#/${path}`)
    await expect(page.locator('h1')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  })
}

test('roadworks picks a window and carries demand into the NYC map', async ({ page }) => {
  await page.goto('/#/planner')
  await page.getByLabel('Street segment').selectOption('52')
  await expect(page.getByTestId('window')).toHaveText('10:00–13:00')
  await page.locator('.profile button').first().click()
  await expect(page.locator('.closedlist')).toContainText('West 91st Street 35 → 21')
  await expect(page.locator('.sign')).toContainText('0.80× traffic')
})

test('Helsinki direction matters, and the sensor comparison uses later weekdays', async ({page}) => {
  await page.goto('/')
  await page.getByRole('button',{name:/Try Fabianinkatu/}).click()
  await expect(page.getByTestId('verdict')).toContainText('0.22% faster')
  await page.getByRole('button',{name:'Both directions'}).click()
  await expect(page.getByTestId('verdict')).toContainText('0.92% slower')
  await page.getByRole('link',{name:'Roadworks'}).click()
  await page.getByRole('button',{name:/I-94/}).click()
  await expect(page.getByTestId('holdout')).toContainText('186 of 188')
})
