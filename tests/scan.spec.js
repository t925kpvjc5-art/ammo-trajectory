import { test, expect } from '@playwright/test';
import { matchLoad, parseBoxText, LOADS } from '../scan.js';
import { installFakeCamera } from './helpers.js';

test('the factory table only keeps sourced velocities and coefficients', () => {
  expect(LOADS.length).toBeGreaterThanOrEqual(34);
  const sources = new Set();
  for (const load of LOADS) {
    expect(load.mv).toBeGreaterThan(500);
    expect(load.bc).toBeGreaterThan(0.05);
    expect(load.bc).toBeLessThan(1);
    expect(load.model).toBe('G1');
    expect(load.source).toMatch(/^https:\/\/(winchester\.com|www\.federalpremium\.com|www\.hornady\.com|www\.remington\.com)\//);
    expect(load.lines.length).toBeGreaterThan(0);
    sources.add(load.source);
  }
  expect(sources.size).toBeGreaterThanOrEqual(8);
  const copper = matchLoad('WINCHESTER COPPER IMPACT .308 WIN 150 GRAIN').load;
  expect(copper.name).toContain('Copper Impact');
  expect(copper.mv).toBe(2810);
  expect(copper.bc).toBe(0.387);
  expect(copper.zero).toBe(200);
  const m193 = matchLoad('WINCHESTER M193 5.56mm 55 GRAIN').load;
  expect(m193.mv).toBe(3180);
  expect(m193.bc).toBe(0.246);
  const slug = matchLoad('HORNADY SST 20 GA 250 GRAIN').load;
  expect(slug.mv).toBe(1800);
  expect(slug.bc).toBe(0.2);
  expect(slug.zero).toBe(150);
  expect(matchLoad('WINCHESTER .308 WIN 150 GRAIN').load).toBeNull();
  const partial = parseBoxText('FEDERAL .30-06 200 GRAIN');
  expect(partial.label).toBe('Federal .30-06 200 gr');
  expect(matchLoad(partial).load).toBeNull();
  const tipped = matchLoad('REMINGTON CORE-LOKT TIPPED .308 WIN 150 GRAIN').load;
  expect(tipped.name).toContain('Tipped');
  expect(tipped.mv).toBe(2840);
});

async function png(page, lines) {
  const bytes = await page.evaluate(async (rows) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 140 + rows.length * 100;
    const pen = canvas.getContext('2d');
    pen.fillStyle = rows.length ? '#f6f3ea' : '#d9d9d9';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.fillStyle = '#111';
    pen.font = 'bold 78px Arial, sans-serif';
    rows.forEach((row, index) => pen.fillText(row, 36, 120 + index * 100));
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  }, lines);
  return Buffer.from(bytes);
}

test('a photo is read on the page and prefills the load form', async ({ page }) => {
  test.setTimeout(180000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  await installFakeCamera(page);
  await page.goto('/');
  const early = await page.evaluate(() => performance.getEntriesByType('resource').map((entry) => entry.name).join(' '));
  expect(early).not.toMatch(/tesseract|tessdata/);
  await page.locator('#addAmmo').click();
  await page.locator('#welcomeScan').click();
  await expect(page.locator('#camView')).toBeVisible();

  await page.locator('#camFile').setInputFiles({
    name: 'copper.png',
    mimeType: 'image/png',
    buffer: await png(page, ['WINCHESTER', 'COPPER IMPACT', '.308 WIN', '150 GRAIN']),
  });
  await expect(page.locator('#formView')).toBeVisible({ timeout: 150000 });
  await expect(page.locator('#fName')).toHaveValue('.308 Win 150 gr Winchester Copper Impact');
  await expect(page.locator('#fVelocity')).toHaveValue('2810');
  await expect(page.locator('#fBc')).toHaveValue('0.387');
  await expect(page.locator('#fModel')).toHaveValue('G1');
  await expect(page.locator('#fZero')).toHaveValue('200');
  await expect(page.locator('#formStatus')).toContainText('Matched');
  await expect(page.locator('#formStatus')).toContainText('Copper Impact');
  const first = await page.evaluate(() => window.__lastScan);
  expect(first.ms).toBeGreaterThan(0);
  console.log('SCAN_MS', first.ms);

  await page.locator('#formBack').click();
  if (await page.locator('#welcomeScan').isHidden()) await page.locator('#addAmmo').click();
  await page.locator('#welcomeScan').click();
  await page.locator('#camFile').setInputFiles({
    name: 'partial.png',
    mimeType: 'image/png',
    buffer: await png(page, ['FEDERAL', '.30-06 SPRINGFIELD', '200 GRAIN']),
  });
  await expect(page.locator('#fName')).toHaveValue('Federal .30-06 200 gr', { timeout: 60000 });
  await expect(page.locator('#fVelocity')).toHaveValue('');
  await expect(page.locator('#fBc')).toHaveValue('');
  await expect(page.locator('#formStatus')).toContainText('maker\'s website');

  await page.locator('#formBack').click();
  if (await page.locator('#welcomeScan').isHidden()) await page.locator('#addAmmo').click();
  await page.locator('#welcomeScan').click();
  await page.locator('#camFile').setInputFiles({
    name: 'blank.png',
    mimeType: 'image/png',
    buffer: await png(page, []),
  });
  await expect(page.locator('#formStatus')).toContainText('No text found', { timeout: 60000 });
  await expect(page.locator('#fName')).toHaveValue('');
  const downloads = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter((entry) => /tesseract|tessdata/.test(entry.name))
    .map((entry) => ({ name: entry.name.split('/').slice(-2).join('/'), transfer: entry.transferSize, encoded: entry.encodedBodySize })));
  console.log('SCAN_BYTES', JSON.stringify(downloads));
  expect(errors).toEqual([]);
});

test('an offline phone tells you to enter the load by hand', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
  });
  await installFakeCamera(page);
  await page.goto('/');
  await page.locator('#addAmmo').click();
  await page.locator('#welcomeScan').click();
  await page.locator('#camFile').setInputFiles({
    name: 'box.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not-a-real-png'),
  });
  await expect(page.locator('#formStatus')).toContainText('offline');
  await expect(page.locator('#fName')).toHaveValue('');
  const fetched = await page.evaluate(() => performance.getEntriesByType('resource').some((entry) => /tesseract|tessdata/.test(entry.name)));
  expect(fetched).toBe(false);
});
