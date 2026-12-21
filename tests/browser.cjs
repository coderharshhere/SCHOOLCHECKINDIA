// Optional end-to-end test. Run with Playwright and Chromium installed.
// Local assets only, so it also checks behavior when the CDNs cannot load.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function main() {
  const { createPortal } = await import('../server.mjs');
  const app = createPortal(':memory:');
  await new Promise(resolve => app.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + app.address().port + '/';
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
    const errors = [];
    async function visit(route, mobile = false, local = false) {
      const page = await browser.newPage({ viewport: mobile ? { width: 375, height: 820 } : { width: 1366, height: 820 } });
      page.on('pageerror', e => { console.error(e); errors.push(e.message); });
      page.setDefaultTimeout(6000);
      await page.route('**/*', async r => {
        if (!r.request().url().startsWith(base)) return r.abort();
        if (local && r.request().resourceType() === 'document') {
          const response = await r.fetch();
          return r.fulfill({ response, body: (await response.text()).replace('data-ratings="shared"', 'data-ratings="local"') });
        }
        return r.continue();
      });
      await page.goto(base + '#' + route);
      await page.waitForSelector('#app-root h1');
      return page;
    }
    async function vote(page, n, expected) {
      if (n) {
        await page.check('#rating-form input[value="' + n + '"]');
        await page.click('#rating-form button[type="submit"]');
      } else await page.click('#rating-remove');
      await page.waitForFunction(text => document.querySelector('#rating-panel .rating-summary').innerText.includes(text), expected);
      assert.equal(await page.locator('#rating-form input:checked').count(), n ? 1 : 0);
    }
    const id = 'dl-1001153';
    const profile = 'school/' + id;
    const first = await visit(profile);
    await vote(first, 5, '5.0/5');
    const second = await visit(profile, true);
    await vote(second, 3, '4.0/5');
    await vote(second, 1, '3.0/5');
    assert.match(await second.innerText('.rating-summary'), /2 votes/);
    await second.reload();
    await second.waitForSelector('#rating-form input[value="1"]:checked');
    await vote(second, null, '5.0/5');
    assert.match(await second.innerText('.rating-summary'), /1 vote/);
    await second.click('#lang-toggle-btn');
    assert.match(await second.innerText('#rating-panel'), /स्कूल की रेटिंग/);
    await second.click('#lang-toggle-btn');
    console.log('Shared ratings, reload, updates, removal and Hindi verified');
    await first.goto(base + '#home');
    await first.selectOption('#sort-select', 'rating');
    assert.equal(await first.locator('article [data-action="open-school"]').first().getAttribute('data-id'), id);
    await first.locator('article [data-action="toggle-compare"]').first().click();
    await first.goto(base + '#compare');
    await first.fill('#compare-search', '2788046');
    await first.selectOption('#compare-add-select', 'cbse-2788046');
    await first.reload();
    await first.waitForSelector('#app-root table');
    assert.equal(await first.locator('thead [data-action="open-school"]').count(), 2);
    assert.match(await first.innerText('table'), /5.0\/5/);
    console.log('Rating sort, full directory search and saved comparison verified');
    await second.goto(base + '#report');
    await second.fill('#rep-search', '2788046');
    await second.selectOption('#rep-school-select', 'cbse-2788046');
    await second.fill('#rep-desc', 'Example demo report with private details.');
    await second.setInputFiles('#rep-file', { name: 'demo.pdf', mimeType: 'application/pdf', buffer: Buffer.from('sample') });
    await second.click('#parent-report-form [type="submit"]');
    await second.waitForSelector('#dismiss-submitted-banner');
    const idMatch = (await second.innerText('#app-root')).match(/SC-IND-\d{4}-[A-F0-9]{32}/);
    assert(idMatch);
    await second.reload();
    await second.fill('#report-lookup-input', idMatch[0]);
    await second.click('#report-lookup-form button');
    assert.match(await second.innerText('#report-lookup-result'), /Under Verification/);
    assert.doesNotMatch(await second.innerText('#report-lookup-result'), /private details/);
    await second.goto(base + '#admin');
    await second.locator('[data-demo-fill-email]').first().click();
    await second.click('#admin-login-form button[type="submit"]');
    await second.click('[data-admin-tab="reports"]');
    assert.equal(await second.locator('a[download="evidence.pdf"]').count(), 1);
    for (const name of ['cases', 'audit', 'tools', 'schools']) await second.click('[data-admin-tab="' + name + '"]');
    await second.click('#admin-logout-btn');
    console.log('Report picker, file, receipt, lookup and admin tabs verified');
    await first.goto(base + '#records');
    for (const name of ['fee-orders','proceedings','cbse-history','register','fire','safety','petitions','guidance']) {
      await first.locator('.profile-tab[data-records-tab="' + name + '"]').click();
    }
    const local = await visit(profile, true, true);
    await vote(local, 4, '4.0/5');
    await local.reload();
    await local.waitForSelector('#rating-form input[value="4"]:checked');
    assert.match(await local.innerText('.rating-summary'), /This browser only/);
    await vote(local, null, 'Unrated');
    assert.deepEqual(errors, []);
    console.log('Public record tabs and static browser-local ratings verified');
  } finally {
    await browser?.close();
    app.close();
  }
}
main().catch(err => { console.error(err); process.exitCode = 1; });
