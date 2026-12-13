/* eslint-disable @typescript-eslint/no-require-imports */
// CEO 2026-11-30 real-browser check of the online services step with the full menu: every category word shows from
// 640 px up (no sideways-scrolling tab row), and a long quote price ("For quote · est. ₱3,500.00 · per panel") never
// runs over the service's name. Catalog and quote are stubbed in the browser with synthetic services. Loopback app
// only; never loads .env.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const id = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const vehicleCategories = [{ id: id(100), code: 'S', name: 'Small', description: 'Hatchbacks and small sedans', sortOrder: 0 }];
const priced = (n, price) => ({ id: id(5000 + n), vehicleCategoryId: id(100), duration: { kind: 'TIMED', minutes: 90 }, onlineBooking: 'PRICED', state: 'OFFERED', bookingMode: 'FIXED_ONLINE', unitPriceCentavos: price, compareAtCentavos: null });
const forQuote = (n) => ({ id: id(5000 + n), vehicleCategoryId: id(100), duration: { kind: 'UNKNOWN' }, onlineBooking: 'FOR_QUOTE', state: 'UNCONFIRMED', bookingMode: 'QUOTE_REQUIRED', unitPriceCentavos: null, compareAtCentavos: null });
const svc = (n, name, category, unit, offer, reference = null) => ({ id: id(n), slug: name.toLowerCase().replace(/\W+/g, '-'), name, description: null, category, type: 'BASE', unit, inclusions: [], productName: null, hardness: null, warrantyMonths: null, referenceUnitPriceCentavos: reference, offers: [offer] });
const catalog = {
  catalogReleaseId: id(1), catalogVersion: 'synthetic', vehicleCategories, addOnCompatibility: [],
  services: [
    svc(1, 'Basic Wash', 'WASH', 'VEHICLE', priced(1, 40000)),
    svc(2, 'Interior Detail', 'DETAILING', 'VEHICLE', priced(2, 250000)),
    svc(3, 'Graphene Coating', 'GRAPHENE', 'VEHICLE', priced(3, 1500000)),
    svc(4, 'Window Tint', 'TINT', 'VEHICLE', priced(4, 800000)),
    svc(5, 'Paint Protection Film', 'PPF', 'VEHICLE', priced(5, 6000000)),
    svc(6, 'Panel repaint', 'REPAINT', 'PANEL', forQuote(6), 350000),
    svc(7, 'Washover repaint (full)', 'REPAINT', 'VEHICLE', priced(7, 7000000)),
  ],
};

test('services step: every category shows from 640 px up, and a long quote price never covers the name', { timeout: 200_000 }, async () => {
  const origin = new URL(process.env.P120_APP_ORIGIN).origin;
  const upstream = new URL(process.env.P120_BROWSER_ORIGIN);
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(upstream.hostname), 'Synthetic loopback app only');
  const browser = await chromium.launch({ headless: true, ...(process.env.P120_CHROME_EXECUTABLE ? { executablePath: process.env.P120_CHROME_EXECUTABLE } : {}) });
  try {
    for (const [width, height] of [[640, 900], [1024, 768], [1280, 720], [1533, 730]]) {
      const context = await browser.newContext({ viewport: { width, height } });
      await context.route('**/*', async (route) => {
        const request = route.request(), u = request.url(), p = new URL(u).pathname;
        if (!u.startsWith(origin + '/')) return route.abort();
        if (p === '/api/catalog') return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, data: catalog }) });
        if (p.startsWith('/api/')) return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ ok: false, error: { code: 'UNAVAILABLE', message: 'stub' } }) });
        try {
          const response = await route.fetch({ url: u.replace(origin, upstream.origin), headers: { ...request.headers(), 'x-forwarded-for': '198.51.100.153' } });
          await route.fulfill({ response });
        } catch { /* the page closed while a request was in flight */ }
      });
      const page = await context.newPage();
      await page.goto(origin + '/book', { waitUntil: 'networkidle' });
      await page.getByLabel(/^Small/).check({ force: true }); // the row's radio sits under its menu-line styling
      await page.getByRole('button', { name: 'Continue', exact: true }).filter({ visible: true }).first().click();
      await page.getByRole('heading', { name: 'Choose your services' }).waitFor();
      await page.getByRole('button', { name: 'Repaint' }).click();
      await page.getByText('Panel repaint').waitFor();

      const tabs = await page.evaluate(() => {
        const nav = document.querySelector('nav[aria-label="Service categories"]'), n = nav.getBoundingClientRect();
        return { scroll: nav.scrollWidth - nav.clientWidth, count: nav.children.length, hidden: [...nav.children].filter((t) => { const r = t.getBoundingClientRect(); return r.left < n.left - 1 || r.right > n.right + 1; }).map((t) => t.textContent) };
      });
      assert.equal(tabs.count, 6, `${width}px all six categories`);
      assert.ok(tabs.scroll <= 0 && tabs.hidden.length === 0, `${width}px every category word shows, none scrolled away (${tabs.hidden.join(', ')})`);

      const rows = await page.locator('[data-part="menu-tile"]').evaluateAll((tiles) => tiles.map((t) => {
        const name = t.querySelector(':scope > span:nth-child(2) > span:first-child'), price = t.querySelector(':scope > span:nth-child(2) > span:last-child');
        const range = document.createRange(); range.selectNodeContents(name);
        const right = Math.max(...[...range.getClientRects()].map((r) => r.right));
        return { name: name.textContent, right, priceLeft: price.getBoundingClientRect().left, price: price.textContent };
      }));
      assert.ok(rows.some((r) => /For quote · est\. ₱3,500\.00 · per panel/.test(r.price)), 'the panel quote price is on the menu');
      for (const r of rows) assert.ok(r.right <= r.priceLeft + 1, `${width}px "${r.name}" ends at ${r.right}, before its price at ${r.priceLeft}`);
      assert.equal(await page.evaluate(() => document.scrollingElement.scrollWidth <= document.scrollingElement.clientWidth), true, `${width}px no sideways scroll`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
});
