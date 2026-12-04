// Smoke test for the local site. The receiver is simulated; remote navigation is blocked.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, headless: true });
  const local = 'http://127.0.0.1:18081';
  const receiver = 'https://edgeuno.com/wp-json/edgeuno-quotes/v1/';
  const reference = 'E1Q-0123456789ABCDEF';
  try {
    for (const [directory, width] of [['', 1280], ['pt-br/', 390], ['es/', 1280], ['zh/', 390]]) {
      const page = await browser.newPage({ viewport: { width, height: 850 } });
      const submissions = [];
      await page.route('**/*', async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin === local) return route.continue();
        if (!url.href.startsWith(receiver)) return route.abort();
        const headers = {
          'Access-Control-Allow-Origin': local, 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json'
        };
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        if (url.href === receiver + 'status' && request.method() === 'GET') {
          return route.fulfill({ status: 200, headers, body: JSON.stringify({ accepting: true, version: 1 }) });
        }
        if (url.href === receiver + 'requests' && request.method() === 'POST') {
          submissions.push(request.postDataJSON());
          return route.fulfill({ status: 201, headers, body: JSON.stringify({ received: true, reference }) });
        }
        throw new Error('Unexpected receiver request ' + request.method() + ' ' + url.pathname);
      });

      await page.goto(local + '/' + directory + 'contact.html?product=ip-transit&market=Brazil&site=GRU1&capacity=100G');
      const form = page.locator('#project-request');
      await page.waitForFunction(() => {
        const form = document.querySelector('#project-request');
        return form.querySelector('[type=submit]').textContent === form.dataset.send;
      });
      const typed = await form.locator('input:is([type=text],[type=email],[type=tel]):visible, textarea:visible')
        .evaluateAll(nodes => nodes.map(node => node.name).sort());
      assert.deepEqual(typed, ['company','email','firstName','lastName','phone']);
      const field = name => form.locator('[name="' + name + '"]');
      assert.equal(await field('site').inputValue(), 'GRU1');
      assert.equal(await field('capacity').inputValue(), '100G');
      await field('market').selectOption('Mexico');
      assert.equal(await field('site').locator('option[value=GRU1]').count(), 0);
      await field('market').selectOption('Brazil');
      await field('site').selectOption('GRU1');
      for (const [name, value] of Object.entries({
        firstName: 'Fixture', lastName: 'Buyer', email: 'buyer@example.test', phone: '+55 11 5555 0100', company: 'CI fixture'
      })) await field(name).fill(value);
      await field('consent').check();
      await form.locator('[type=submit]').click();
      await page.locator('#quote-receipt').waitFor({ state: 'visible' });
      assert.equal(await page.locator('#quote-reference').textContent(), reference);
      assert.equal(submissions.length, 1);
      const sent = submissions[0];
      assert.equal(sent.phone, '+55 11 5555 0100');
      assert.deepEqual([sent.product, sent.market, sent.site, sent.capacity], ['ip-transit', 'Brazil', 'GRU1', '100G']);
      assert.match(sent.requestId, /^[0-9a-f-]{36}$/i);
      await page.close();
      console.log((directory || 'en/') + ' five typed fields, market filter, preselected 100G and receipt passed.');
    }
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
