import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { sampleJpeg } from '../apps/web/test/fixtures';
import { startIsolatedApp } from './isolated-app';

const browser = await chromium.launch();
const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };
const collectionSize = 9;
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
  await page.getByRole('heading', { name: 'Il filo della bellezza.' }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'artifacts/desktop.png' });
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await page.waitForURL(/lang=en/);
  await page.reload();
  await page.getByRole('heading', { name: 'A thread of beauty.' }).waitFor();
  const tabs = page.getByRole('tab');
  await tabs.first().click();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('tabpanel').getByText('The surface of silk.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Look closer' }).click();
  await page.getByRole('button', { name: 'Full view', pressed: true }).waitFor();
  await tabs.last().click();
  await page.getByRole('tabpanel').getByText('Two sides, two colourways.').waitFor();
  const products = page.getByRole('button', { name: /^Explore / });
  assert.equal(await products.count(), collectionSize);
  for (const product of await products.all()) {
    const title = await product.getByRole('heading').innerText();
    await product.click();
    const dialog = page.getByRole('dialog', { name: title });
    await dialog.waitFor();
    assert.match(
      (await dialog.getByRole('link').getAttribute('href')) ?? '',
      /^https:\/\/www\.gmgseta\.com\/prodotto\//,
    );
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
  }
  await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())));
  await page.setViewportSize(mobile);
  await page.goto(app.origin);
  await page.waitForURL(/lang=it/);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'artifacts/mobile.png' });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.getByRole('button', { name: 'Apri menu' }).click();
  await page.getByRole('link', { name: 'Su misura ↗' }).click();
  await page.waitForURL(/#su-misura$/);
  assert.equal(
    await page.getByRole('link', { name: /Parliamo del vostro progetto/ }).getAttribute('href'),
    'mailto:stylist@gmgseta.com',
  );
  {
    await page.goto(new URL('/manage', app.origin).href);
    await page.getByLabel('Access token').fill(app.token);
    await page.getByRole('button', { name: 'Open library' }).click();
    const hero = page.getByRole('article').filter({ hasText: 'silk detail' });
    const original = await hero.getByRole('img').getAttribute('src');
    const shade = 200;
    await hero
      .getByLabel('Choose photo for silk-detail')
      .setInputFiles({ name: 'new.jpg', mimeType: 'image/jpeg', buffer: sampleJpeg(shade) });
    await hero.getByRole('button', { name: 'Publish photo' }).click();
    await hero.getByText('Previous versions').click();
    assert.notEqual(await hero.getByRole('img').getAttribute('src'), original);
    await hero
      .getByRole('button', { name: /Restore/ })
      .first()
      .click();
    await hero.locator(`img[src="${original}"]`).waitFor();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByLabel('Access token').waitFor();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await app.stop();
}
