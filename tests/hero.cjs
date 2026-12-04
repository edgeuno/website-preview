// Smoke test for the home hero: console, scroll zoom and KPI cards. Needs the site served on :18081.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

const URL_HOME = 'http://127.0.0.1:18081/index.html';
const KPIS = ['43', '3,500+', '26', '1G–400G'];

const termWidth = page => page.evaluate(() => document.querySelector('.pty .term').getBoundingClientRect().width);
const scrollTo = (page, y) => page.evaluate(top => window.scrollTo(0, top), y);

async function open(browser, options) {
  const page = await browser.newPage(options);
  await page.route('**/*', route => (new URL(route.request().url()).origin === 'http://127.0.0.1:18081' ? route.continue() : route.abort()));
  await page.goto(URL_HOME);
  return page;
}

async function checkHero(page) {
  assert.equal(await page.locator('.hero-map').count(), 0, 'old map hero is gone');
  assert.equal(await page.locator('.hly canvas.hly-cv').count(), 1, 'globe canvas present');
  const text = await page.locator('.pty .term').innerText();
  for (const s of ['rtt gru1 eze1', '28 ms', '13 ms', '20 ms']) assert.ok(text.includes(s), `console has ${s}`);
  assert.ok(await page.locator('.hly h1').innerText().then(t => /Latin America/.test(t)), 'headline kept');
}

async function checkZoom(page) {
  const before = await termWidth(page);
  const top = await page.evaluate(() => document.querySelector('.pty').getBoundingClientRect().top + scrollY);
  await scrollTo(page, top + 700);
  await page.waitForTimeout(900);
  assert.ok(await termWidth(page) > before * 1.1, 'console grows on scroll');
}

async function checkKpis(page) {
  await page.locator('.kpis').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1800);
  const values = await page.locator('.kpi b').allInnerTexts();
  assert.deepEqual(values.map(v => v.trim()), KPIS, 'KPI values');
  assert.equal(await page.locator('.pty h2').innerText(), 'Cross-border traffic stays on our network');
  assert.equal(await page.locator('.kpis h2').innerText(), 'AS7195 in numbers');
}

async function checkShip(page) {
  assert.equal((await page.locator('.ship h2').innerText()).replace(/\s+/g, ' '), 'Ship more. Page less.');
  assert.equal(await page.locator('.ship h2 em').innerText(), 'Page less.');
  await page.locator('.ship .panel').scrollIntoViewIfNeeded();
  await page.waitForTimeout(4800);
  assert.equal(await page.locator('.ship .steps li.on').count(), 5, 'all steps ticked');
  assert.ok(await page.locator('.ship .pane .fix.on').first().isVisible(), 'fix card shown');
  await page.locator('.ship [role=tab]').nth(1).click();
  assert.ok(await page.locator('.ship .report').isVisible(), 'report tab opens');
}

async function checkFamilies(page) {
  await page.locator('.fam').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);
  assert.equal(await page.locator('.fam [role=tab]').count(), 3, 'three families');
  assert.equal(await page.locator('.fam-grid:not([hidden]) a').count(), 4, 'Connectivity has 4 products');
  await page.locator('.fam [role=tab]').nth(1).click();
  assert.equal(await page.locator('.fam-grid:not([hidden]) a').count(), 7, 'Edge has 7 products');
  await page.locator('.fam [role=tab]').nth(2).click();
  assert.equal(await page.locator('.fam-grid:not([hidden]) a').count(), 2, 'Security has 2 products');
}

async function checkFooter(page) {
  await page.locator('.site-footer').scrollIntoViewIfNeeded();
  assert.equal(await page.locator('.foot-brand .foot-soc a').count(), 2, 'LinkedIn and X buttons under the brand');
  assert.equal(await page.locator('.foot-base a[href*="linkedin.com"], .foot-base a[href*="//x.com"]').count(), 0, 'socials left the bottom row');
  assert.equal(await page.locator('.foot-grid > div:not(.foot-brand)').count(), 4, 'four link columns');
}

async function checkNoOverflow(page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  assert.equal(wide, false, 'no horizontal scroll');
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, headless: true });
  try {
    const desktop = await open(browser, { viewport: { width: 1440, height: 900 } });
    await checkHero(desktop); await checkZoom(desktop); await checkShip(desktop); await checkFamilies(desktop); await checkKpis(desktop); await checkFooter(desktop); await checkNoOverflow(desktop);
    const phone = await open(browser, { viewport: { width: 390, height: 844 } });
    await checkNoOverflow(phone);
    const still = await open(browser, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    await still.locator('.kpis').scrollIntoViewIfNeeded();
    assert.deepEqual((await still.locator('.kpi b').allInnerTexts()).map(v => v.trim()), KPIS, 'reduced motion shows final values');
    console.log('hero ok');
  } finally { await browser.close(); }
}

main().catch(error => { console.error(error); process.exit(1); });
