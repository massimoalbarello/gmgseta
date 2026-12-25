import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, type Page } from 'playwright';
import { heroPhoto, photoUrl } from '../apps/web/shared/photos';
import { products as catalogue } from '../apps/web/shared/products';
import { startIsolatedApp } from './isolated-app';
import { testConnections } from './test-connections';

async function checkPublicPage(page: Page) {
  assert.doesNotMatch(
    (await page.locator('a, button').allTextContents()).join(''),
    /↗/,
    'Diagonal arrows in controls can render as emoji on iOS when included as text',
  );
  const orders = page.locator('#su-misura a[href^="mailto:"]');
  assert.equal(await orders.count(), 1);
  assert.equal(await orders.getAttribute('href'), 'mailto:miriam@gmgseta.com');
  assert.ok(await orders.getByText('miriam@gmgseta.com', { exact: true }).isVisible());
  const stylist = page.locator('a[href="mailto:stylist@gmgseta.com"]');
  assert.equal(await stylist.count(), 1);
  assert.ok(
    await page.locator('footer address').filter({ has: stylist }).getByText('INTRECCI').isVisible(),
  );
  const profiles = {
    Facebook: 'https://www.facebook.com/intreccietrame',
    Instagram: 'https://www.instagram.com/g.m.g.seta_intrecci/',
  };
  const header = page.getByRole('banner');
  for (const [name, url] of Object.entries(profiles)) {
    const link = header.getByRole('link', { name, exact: true });
    assert.equal(await page.locator(`a[href="${url}"]`).count(), 1);
    assert.ok(await link.isVisible());
    assert.equal(await link.getAttribute('href'), url);
  }
  const offsite = await page.locator('a[href]').evaluateAll((anchors) =>
    anchors
      .map((anchor) => new URL(anchor.getAttribute('href')!, location.href))
      .filter(
        (url) => url.origin !== location.origin && !['mailto:', 'tel:'].includes(url.protocol),
      )
      .map((url) => url.href),
  );
  const destinations = new Set([
    'https://goo.gl/maps/CcgByyv2oq1sbfkw7',
    ...Object.values(profiles),
  ]);
  assert.ok(
    offsite.every((url) => destinations.has(url)),
    'Only directions and the official social profiles should leave the site',
  );

  assert.equal(
    await page.locator('a[href*="/admin"], form[action*="/admin"], [formaction*="/admin"]').count(),
    0,
  );
  assert.equal(await page.getByRole('button', { name: /admin|dashboard|mcp/i }).count(), 0);
  const adminRequests = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map((entry) => new URL(entry.name).pathname)
      .filter((path) =>
        /^\/(?:admin|bundles\/admin-|src\/admin\.|api\/(?:auth|mcp|owner-registration)|mcp)/.test(
          path,
        ),
      ),
  );
  assert.deepEqual(adminRequests, []);
}

async function checkStudioScroll(page: Page) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const track = page.locator('.studio-track');
  await track.evaluate((element) =>
    element.scrollIntoView({ block: 'center', behavior: 'instant' }),
  );
  const progress = page.locator('.studio-progress');
  await progress.waitFor({ state: 'attached' });
  const appearance = await track.evaluate((element) => {
    const { opacity, clipPath } = getComputedStyle(element);
    return { opacity, clipPath };
  });
  assert.deepEqual(appearance, { opacity: '1', clipPath: 'none' });
  const copy = await page
    .locator('.manifesto > *')
    .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).opacity));
  assert.ok(copy.length && copy.every((opacity) => opacity === '1'), 'Studio copy stays visible');

  await track.hover();
  await page.mouse.wheel(2, 60);
  const studio = page.getByRole('figure', { name: 'About us' });
  await studio.getByRole('heading', { name: 'The print archive' }).waitFor({ timeout: 8000 });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await progress.waitFor({ state: 'detached' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
}

async function checkCover(page: Page) {
  const opener = page.getByRole('button', { name: 'Mostra la foto intera' });
  const cover = page.locator('.hero-visual img');
  assert.equal((await cover.boundingBox())?.width, page.viewportSize()?.width);
  await opener.click();
  const viewer = page.getByRole('dialog', { name: 'VINTAGE LAKE COMO' });
  const image = viewer.getByRole('img');
  await image.waitFor();
  assert.equal(await image.getAttribute('src'), photoUrl(heroPhoto));
  await page.keyboard.press('Escape');
  await viewer.waitFor({ state: 'hidden' });
  assert.ok(await opener.evaluate((element) => element === document.activeElement));
}

async function checkNavigation(page: Page) {
  const logo = await page
    .getByRole('banner')
    .getByRole('link', { name: 'GMG Seta home' })
    .boundingBox();
  const navigation = page.getByRole('navigation');
  const row = await navigation.boundingBox();
  assert.ok(logo && row && row.y >= logo.y + logo.height, 'Section links sit below the logo');
  const links = navigation.getByRole('link');
  const sections = ['#su-misura', '#creazioni', '#dettagli', '#boutique', '#contatti'];
  assert.deepEqual(
    await links.evaluateAll((items) => items.map((item) => item.getAttribute('href'))),
    sections,
  );
  assert.deepEqual(
    await page
      .locator(sections.join(','))
      .evaluateAll((items) => items.map((item) => `#${item.id}`)),
    sections,
    'Page sections follow the navigation order',
  );
  for (const link of await links.all()) {
    assert.ok(await link.isVisible());
  }
}

const browser = await chromium.launch();
const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

const errors: string[] = [];
const app = await startIsolatedApp({ compiled: Bun.argv.includes('--compiled') }).catch(
  async (error) => {
    await browser.close();
    throw error;
  },
);
try {
  const page = await browser.newPage({ viewport: desktop, reducedMotion: 'reduce' });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  await mkdir('artifacts', { recursive: true });
  await page.goto(app.origin);
  await page.waitForURL(/lang=it/);
  await page.getByRole('heading', { name: 'Foulard e sciarpe Made in Italy.' }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await checkPublicPage(page);
  await checkNavigation(page);
  await page.screenshot({ path: 'artifacts/desktop.png' });
  await checkCover(page);
  await page.getByRole('heading', { name: 'Produzione per i brand di moda' }).waitFor();
  await page.getByRole('navigation').getByRole('link', { name: 'Per le aziende' }).click();
  await page.waitForURL(/#su-misura$/);
  assert.ok(
    await page.locator('#su-misura').evaluate((section) =>
      Array.from(section.children).every((child) => {
        const { top, bottom } = child.getBoundingClientRect();
        return top >= 0 && bottom <= innerHeight;
      }),
    ),
    'The production offer and project steps fit together in the desktop viewport',
  );
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await page.waitForURL(/lang=en/);
  await page.reload();
  await page.getByRole('heading', { name: 'Silk scarves made in Italy.' }).waitFor();
  await checkPublicPage(page);
  assert.equal(
    await page.getByRole('link', { name: 'Production for brands' }).getAttribute('href'),
    '#su-misura',
  );
  assert.equal(
    await page.getByRole('link', { name: 'Discover INTRECCI' }).getAttribute('href'),
    '#creazioni',
  );
  const tabs = page.getByRole('tab');
  await tabs.first().click();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('tabpanel').getByText('The surface of silk.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Look closer' }).click();
  await page.getByRole('button', { name: 'Zoom out', pressed: true }).waitFor();
  await tabs.last().click();
  await page.getByRole('tabpanel').getByText('Two sides, two colourways.').waitFor();
  await page.getByRole('heading', { name: 'Custom accessories' }).waitFor();
  await page.getByText('Each piece carries your own label.', { exact: false }).waitFor();
  await page.getByRole('heading', { name: 'Production for fashion brands' }).waitFor();
  await checkStudioScroll(page);
  const studio = page.getByRole('figure', { name: 'About us' });
  assert.equal(await studio.getByRole('button', { name: 'Pause slideshow' }).count(), 0);
  await studio.getByRole('heading', { name: 'The print archive' }).waitFor();
  const next = studio.getByRole('button', { name: 'Next photo' });
  await next.click();
  await studio.getByRole('heading', { name: 'At the design table' }).waitFor();
  await next.press('ArrowLeft');
  await studio.getByRole('heading', { name: 'The print archive' }).waitFor();
  await studio.getByRole('button', { name: 'Previous photo' }).click();
  await studio.getByRole('heading', { name: 'At the design table' }).waitFor();
  const finishedScarf = page.getByRole('button', { name: 'The finished scarf' });
  await finishedScarf.click();
  const project = page.getByRole('dialog');
  await project.getByRole('heading', { name: 'The finished scarf' }).waitFor();
  await project.getByText('Once the scarf is tied', { exact: false }).waitFor();
  await page.keyboard.press('ArrowRight');
  await project.getByRole('img', { name: 'The gift' }).waitFor();
  await project.getByRole('button', { name: 'Next photo' }).click();
  await project.getByRole('heading', { name: 'The watercolour' }).waitFor();
  await page.keyboard.press('Escape');
  await project.waitFor({ state: 'hidden' });
  assert.ok(await finishedScarf.evaluate((button) => button === document.activeElement));
  await page
    .getByRole('region', { name: 'The boutique' })
    .getByRole('link', { name: 'Get directions' })
    .waitFor();
  const products = page.getByRole('button', { name: /^Explore / });
  assert.deepEqual(
    await products
      .locator('img')
      .evaluateAll((images) => images.map((image) => image.getAttribute('src'))),
    catalogue.map((product) => photoUrl(product.photo)),
  );
  for (const product of await products.all()) {
    const title = await product.getByRole('heading').innerText();
    await product.click();
    const dialog = page.getByRole('dialog', { name: title });
    await dialog.waitFor();
    assert.equal(await dialog.getByRole('link').count(), 0);
    await dialog.getByText('Made in Italy', { exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
  }
  await page.evaluate(() =>
    Promise.all(
      Array.from(document.images, (img) => {
        img.loading = 'eager';
        return img.decode();
      }),
    ),
  );
  await page.setViewportSize(mobile);
  await checkNavigation(page);
  await checkPublicPage(page);
  await page.goto(app.origin);
  await page.waitForURL(/lang=it/);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'artifacts/mobile.png' });
  await checkCover(page);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await checkNavigation(page);
  await checkPublicPage(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Per le aziende' }).click();
  await page.waitForURL(/#su-misura$/);
  const production = page.getByRole('heading', {
    level: 2,
    name: 'Produzione per i brand di moda',
  });
  const accessories = page.getByRole('heading', { level: 3, name: 'Accessori personalizzati' });
  const fontSize = (heading: Element) => Number.parseFloat(getComputedStyle(heading).fontSize);
  const minimumHeadingRatio = 1.4;
  assert.ok(
    (await production.evaluate(fontSize)) >=
      minimumHeadingRatio * (await accessories.evaluate(fontSize)),
    'The production heading stays clearly larger than the accessories subheading on phones',
  );
  const contact = await page.locator('#su-misura a[href^="mailto:"]').boundingBox();
  const subheading = await accessories.boundingBox();
  assert.ok(contact && subheading && contact.y + contact.height < subheading.y);
  for (const email of ['stylist', 'miriam', 'info']) {
    const address = `${email}@gmgseta.com`;
    assert.equal(
      await page.getByRole('contentinfo').getByRole('link', { name: address }).getAttribute('href'),
      `mailto:${address}`,
    );
  }
  await page.setViewportSize(desktop);
  await testConnections({ page, origin: app.origin, setupCode: app.setupCode });
  await page.goto(app.origin);
  await page.locator(`img[src="${photoUrl(heroPhoto)}"]`).waitFor();
  assert.equal(await page.locator('img[src*="unused-shot"]').count(), 0);
  await checkPublicPage(page);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await app.stop();
}
