import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const { chromium } = require(process.argv[2] || 'playwright')
const browser = await chromium.launch({ executablePath: process.argv[3] || process.env.REVIEW_BROWSER, headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
const page = await context.newPage()
const errors = []
page.on('pageerror', e => errors.push(e.message))
const base = process.env.REVIEW_URL || 'http://127.0.0.1:4178'
const key = 'medi-sync-residential-v1'
const nav = async name => { await page.getByRole('navigation', { name: 'Care workspace' }).getByRole('button', { name, exact: true }).click() }
const text = async value => { await page.getByText(value, { exact: true }).first().waitFor() }
const saved = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key)
try {
  await page.goto(base)
  await page.getByRole('link', { name: 'How it works', exact: true }).click()
  await page.getByRole('heading', { name: 'Information moves. Responsibility stays clear.' }).waitFor()
  await page.getByRole('link', { name: 'Explore the workspace', exact: true }).click()
  await page.getByLabel('Your demo role').selectOption('Direct support professional')
  await page.getByRole('button', { name: 'Enter demo workspace' }).click()
  await nav('Daily observations')
  await page.getByLabel('Observation', { exact: true }).fill('Review test: Alex declined lunch and requested a quiet room.')
  await page.getByRole('button', { name: 'Save observation' }).click()
  await text('Observation recorded for Alex.')
  assert.equal((await saved()).observations.length, 2)
  await page.getByRole('button', { name: 'Review observation', exact: true }).first().click()
  assert.match(await page.getByLabel('Source observation').inputValue(), /.+/)
  const due = '2099-12-15'
  await page.getByLabel('Responsible person or team').fill('Residential manager')
  await page.getByLabel('Follow-up due').fill(due)
  await page.getByRole('button', { name: 'Assign review', exact: true }).click()
  await text('Concern assigned to Residential manager.')
  assert.equal(await page.getByRole('button', { name: 'Acknowledge review' }).count(), 0)
  await page.getByLabel('Responsible person or team').fill('Duplicate owner')
  await page.getByLabel('Follow-up due').fill(due)
  await page.getByRole('button', { name: 'Assign review', exact: true }).click()
  await text('This observation already has an open concern. Continue its existing review.')
  assert.equal(await page.getByLabel('Responsible person or team').inputValue(), 'Duplicate owner')
  assert.equal((await saved()).concerns.length, 1)
  await page.getByLabel('Viewing as').selectOption('Care coordinator')
  await nav('Care coordination')
  await page.getByLabel('Acknowledgement and next action').fill('Review accepted; relevant context checked.')
  await page.getByRole('button', { name: 'Acknowledge review', exact: true }).click()
  await text('Acknowledgement')
  assert.equal((await saved()).concerns[0].status, 'Acknowledged')
  await page.getByLabel('Follow-up outcome and completion evidence').fill('Follow-up completed and documented by the responsible team.')
  await page.getByRole('button', { name: 'Record outcome and close', exact: true }).click()
  await text('Completion evidence')
  const closed = await saved()
  assert.equal(closed.concerns[0].history.length, 2)
  assert.equal(closed.concerns[0].status, 'Closed')
  assert.equal(await page.getByRole('button', { name: 'Record outcome and close' }).count(), 0)
  await nav('Dashboard')
  assert.equal(await page.locator('.metric').filter({ hasText: 'Open concerns' }).locator('b').innerText(), '0')
  assert.equal(await page.locator('.metric').filter({ hasText: 'Closed concerns' }).locator('b').innerText(), '1')
  await page.getByLabel('Viewing as').selectOption('Residential manager')
  await nav('Reports')
  assert.equal(await page.locator('.metric').filter({ hasText: 'Closed' }).locator('b').innerText(), '1')
  await nav('Care timeline')
  await page.getByText('Concern acknowledged: Review accepted; relevant context checked.', { exact: true }).waitFor()
  await page.getByText('Concern closed: Follow-up completed and documented by the responsible team.', { exact: true }).waitFor()
  // Anchor-only navigation must keep the workspace mounted.
  await page.evaluate(() => { location.hash = 'workspace' })
  await page.getByRole('heading', { name: 'Care timeline', exact: true }).waitFor()
  await nav('Resident profile')
  const preferences = 'Quiet space, visual schedule, and time to respond. Updated review preference.'
  await page.getByLabel('Preferences and support needs').fill(preferences)
  await page.getByRole('button', { name: 'Save preferences' }).click()
  await nav('Care plans'); await text(preferences)
  await nav('Emergency summary'); assert.match(await page.locator('main').innerText(), /Updated review preference/)
  await page.emulateMedia({ media: 'print' })
  assert.equal(await page.locator('.sidebar').isVisible(), false)
  await page.emulateMedia({ media: 'screen' })
  await nav('Sharing and audit')
  await page.getByLabel('Pharmacy', { exact: true }).check()
  assert.ok((await saved()).sharing.includes('Pharmacy'))
  // Family is read-only everywhere, while saved values remain visible.
  await page.getByLabel('Viewing as').selectOption('Family representative')
  assert.equal(await page.getByRole('navigation', { name: 'Care workspace' }).getByRole('button', { name: 'Daily observations', exact: true }).count(), 0)
  assert.equal(await page.getByRole('button', { name: 'Record an observation' }).count(), 0)
  assert.equal(await page.getByRole('heading', { name: 'Latest observations' }).count(), 0)
  await nav('Resident profile')
  assert.equal(await page.getByLabel('Preferences and support needs').getAttribute('readonly'), '')
  assert.equal(await page.getByRole('navigation', { name: 'Care workspace' }).getByRole('button', { name: 'Sharing and audit', exact: true }).count(), 0)
  await nav('Care coordination')
  assert.equal(await page.getByRole('button', { name: 'Assign review', exact: true }).count(), 0)
  assert.equal(await page.getByRole('button', { name: 'View care timeline', exact: true }).count(), 0)
  await page.reload()
  await page.getByRole('heading', { name: 'Welcome to Afya-Sync' }).waitFor()
  await page.getByRole('button', { name: 'Enter demo workspace' }).click()
  await nav('Care coordination'); await text('Completion evidence'); await text('Acknowledgement')
  assert.equal((await saved()).concerns[0].history.length, 2)
  // Verify updates from a second browser tab do not lose existing records.
  const other = await context.newPage()
  await other.goto(`${base}/#/login`)
  await other.getByRole('button', { name: 'Enter demo workspace' }).click()
  await other.getByRole('navigation', { name: 'Care workspace' }).getByRole('button', { name: 'Daily observations', exact: true }).click()
  await other.getByLabel('Observation', { exact: true }).fill('Second tab observation.')
  await other.getByRole('button', { name: 'Save observation' }).click()
  await page.getByRole('status').filter({ hasText: 'changed in another tab' }).waitFor()
  await nav('Daily observations'); await text('Second tab observation.')
  await other.close()
  await page.bringToFront()
  // Quota failure preserves the user's draft and does not mutate saved data.
  await page.getByLabel('Observation', { exact: true }).fill('Unsaved draft must remain.')
  await page.evaluate(() => {
    window.__originalSetItem = Storage.prototype.setItem
    Storage.prototype.setItem = function () { throw new DOMException('Quota reached', 'QuotaExceededError') }
  })
  const before = await saved()
  await page.getByRole('button', { name: 'Save observation' }).click()
  await page.getByRole('status').filter({ hasText: 'Your draft is preserved' }).waitFor()
  assert.equal(await page.getByLabel('Observation', { exact: true }).inputValue(), 'Unsaved draft must remain.')
  assert.deepEqual(await saved(), before)
  await page.evaluate(() => { Storage.prototype.setItem = window.__originalSetItem })
  await nav('Exchange administration')
  await page.getByRole('button', { name: 'Open exchange tools' }).click()
  await page.getByRole('button', { name: 'Exit demo', exact: true }).click()
  await page.getByRole('heading', { name: 'Exchange administration', exact: true }).waitFor()
  assert.equal(await page.title(), 'Afya-Sync · Exchange administration')
  // Verify each role's initial login, exact navigation, accessible screens, and cross-page links.
  const rolePages = {
    'Demo operator': ['Dashboard', 'Resident profile', 'Daily observations', 'Care timeline', 'Care plans', 'Care coordination', 'Care network', 'Emergency summary', 'Reports', 'Sharing and audit', 'Exchange administration'],
    'Direct support professional': ['Dashboard', 'Resident profile', 'Daily observations', 'Care plans', 'Care coordination', 'Emergency summary'],
    'Residential manager': ['Dashboard', 'Resident profile', 'Daily observations', 'Care timeline', 'Care plans', 'Care coordination', 'Care network', 'Emergency summary', 'Reports', 'Sharing and audit'],
    'Care coordinator': ['Dashboard', 'Resident profile', 'Care timeline', 'Care plans', 'Care coordination', 'Care network', 'Emergency summary', 'Sharing and audit'],
    'Clinical reviewer': ['Dashboard', 'Resident profile', 'Daily observations', 'Care timeline', 'Care plans', 'Care coordination', 'Emergency summary'],
    'Family representative': ['Dashboard', 'Resident profile', 'Care plans', 'Care coordination', 'Care network'],
  }
  for (const [role, pages] of Object.entries(rolePages)) {
    await page.getByRole('button', { name: 'Exit demo', exact: true }).click()
    await page.getByLabel('Your demo role').selectOption(role)
    await page.getByRole('button', { name: 'Enter demo workspace' }).click()
    assert.equal(await page.getByLabel('Viewing as').inputValue(), role)
    assert.deepEqual(await page.getByRole('navigation', { name: 'Care workspace' }).getByRole('button').allTextContents(), pages)
    assert.equal(await page.getByRole('button', { name: 'Record an observation', exact: true }).count(), pages.includes('Daily observations') ? 1 : 0)
    for (const target of pages.filter(p => p !== 'Dashboard')) {
      await nav(target)
      assert.equal(await page.getByRole('navigation', { name: 'Care workspace' }).locator('[aria-current="page"]').innerText(), target)
      assert.ok((await page.locator('main').innerText()).length > 80)
    }
    await nav('Care coordination')
    assert.equal(await page.getByRole('button', { name: 'View care timeline', exact: true }).count(), pages.includes('Care timeline') ? 1 : 0)
    // Switching from any screen to family access must clear the old page and editing forms.
    await page.getByLabel('Viewing as').selectOption('Family representative')
    assert.equal(await page.getByRole('navigation', { name: 'Care workspace' }).locator('[aria-current="page"]').innerText(), 'Dashboard')
    assert.equal(await page.getByRole('heading', { name: 'Latest observations' }).count(), 0)
  }
  // Check compact navigation for a restricted role as well as the full demo menu.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Open navigation' }).click()
  assert.deepEqual(await page.getByRole('navigation', { name: 'Care workspace' }).getByRole('button').allTextContents(), rolePages['Family representative'])
  await nav('Care plans')
  await page.getByLabel('Viewing as').selectOption('Demo operator')
  // Check compact navigation and layout.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await nav('Dashboard')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  await page.screenshot({ path: '/tmp/medi-sync-mobile-review.png', animations: 'disabled', timeout: 15000 })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: '/tmp/medi-sync-desktop-review.png', animations: 'disabled', timeout: 15000 })
  assert.deepEqual(errors, [])
  console.log('PASS: observation → assignment → acknowledgement → closure; all six role menus, login roles, guarded shortcuts and role switching; dashboard/reports/timeline; preferences and emergency summary; sharing; reload; cross-tab sync; failed-save recovery; legacy return; mobile layout. No browser runtime errors.')
} finally { await browser.close() }
