import { test, expect } from '@playwright/test';
import { LOADS } from '../scan.js';
import { phoneContext, setDistance } from './helpers.js';

const PRESETS = [
  '20 GA 250 gr Hornady SST (Shotgun)',
  '.308 Win 150 gr Winchester Copper Impact',
  '.308 Win 150 gr Winchester Deer Season XP',
  '5.56mm M193 55 gr Winchester Target & Practice',
];

async function openSearch(page) {
  await page.locator('#ammoSearch').click();
  await expect(page.locator('#ammoResults')).toBeVisible();
}

async function pickResult(page, query, name) {
  const input = page.locator('#ammoSearch');
  await input.click();
  await input.fill(query);
  await page.locator('#ammoResults button', { hasText: name }).click();
  await expect(page.locator('#ammoResults')).toBeHidden();
}

test('the ammo picker lists, filters, remembers, and edits loads', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-target="deer"]').click();
  await openSearch(page);
  const texts = await page.locator('#ammoResults button').allTextContents();
  expect(texts.length).toBe(LOADS.length);
  for (const row of LOADS) {
    expect(texts.some((text) => text.toLowerCase().includes(row.name.toLowerCase()))).toBe(true);
  }
  for (const name of PRESETS) expect(texts).toContain(name);

  await page.locator('#ammoSearch').fill('.308');
  const dotted = await page.locator('#ammoResults button').allTextContents();
  await page.locator('#ammoSearch').fill('308');
  const plain = await page.locator('#ammoResults button').allTextContents();
  expect(dotted.length).toBeGreaterThan(3);
  expect(plain).toEqual(dotted);
  expect(plain.every((text) => text.includes('308') || text.includes('.308'))).toBe(true);

  await page.locator('#ammoSearch').fill('hornady 6.5');
  const hornady = await page.locator('#ammoResults button').allTextContents();
  expect(hornady).toContain('6.5 Creedmoor 129 gr Hornady SST Superformance');
  expect(hornady.some((text) => text.includes('20 GA'))).toBe(false);

  await page.locator('#ammoSearch').fill('copper');
  const copper = await page.locator('#ammoResults button').allTextContents();
  expect(copper.some((text) => text.includes('Copper Impact'))).toBe(true);
  expect(copper.some((text) => text.includes('Core-Lokt'))).toBe(false);

  await pickResult(page, 'fusion', '.308 Win 150 gr Federal Fusion');
  await page.locator('#goBtn').click();
  await expect(page.locator('#infoLine')).toContainText('.308 Win 150 gr Federal Fusion');
  await setDistance(page, 0);
  await expect(page.locator('#velVal')).toHaveText('2820 fps');
  await expect(page.locator('#ammoSelect option:checked')).toHaveText('.308 Win 150 gr Federal Fusion');

  await page.locator('#tabHome').click();
  await page.locator('#editBtn').click();
  await expect(page.locator('#fName')).toHaveValue('.308 Win 150 gr Federal Fusion');
  await expect(page.locator('#fVelocity')).toHaveValue('2820');
  await expect(page.locator('#fBc')).toHaveValue('0.414');
  await expect(page.locator('#fModel')).toHaveValue('G1');
  await expect(page.locator('#fZero')).toHaveValue('200');
  await page.locator('#fName').fill('Edited Fusion');
  await page.locator('#fVelocity').fill('2400');
  await page.locator('#formGo').click();
  await page.locator('#goBtn').click();
  await expect(page.locator('#infoLine')).toContainText('Edited Fusion');
  await setDistance(page, 0);
  await expect(page.locator('#velVal')).toHaveText('2400 fps');

  await page.locator('#tabHome').click();
  await expect(page.locator('#ammoFavs')).toContainText('Edited Fusion');
  await page.locator('#ammoFavs button', { hasText: 'Edited Fusion' }).click();
  await page.locator('#editBtn').click();
  await expect(page.locator('#fVelocity')).toHaveValue('2400');
  await page.locator('#fBc').fill('0.5');
  await page.locator('#fName').fill('Favorite Fusion');
  await page.locator('#formGo').click();
  await page.locator('#goBtn').click();
  await expect(page.locator('#infoLine')).toContainText('Favorite Fusion');
  await setDistance(page, 0);
  await expect(page.locator('#velVal')).toHaveText('2400 fps');
  const path = await page.locator('#pathVal').textContent();
  await page.locator('#tabHome').click();
  await page.locator('#ammoFavs button', { hasText: 'Favorite Fusion' }).click();
  await page.locator('#editBtn').click();
  await page.locator('#fVelocity').fill('1800');
  await page.locator('#formGo').click();
  await page.locator('#goBtn').click();
  await setDistance(page, 0);
  await expect(page.locator('#velVal')).toHaveText('1800 fps');
  await setDistance(page, 300);
  await expect(page.locator('#pathVal')).not.toHaveText(path);
});

test('the top buttons follow the three highest selection counts', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-target="deer"]').click();
  await expect(page.locator('#ammoFavs [data-ammo]')).toHaveText([
    '.308 Win 150 gr Winchester Copper Impact',
    '5.56mm M193 55 gr Winchester Target & Practice',
    '.308 Win 150 gr Winchester Deer Season XP',
  ]);

  const pick = async (query, name, times) => {
    for (let i = 0; i < times; i += 1) await pickResult(page, query, name);
  };
  await pick('Power-Shok 180', '.308 Win 180 gr Federal Power-Shok', 1);
  await pick('Core-Lokt Tipped 150', '.308 Win 150 gr Remington Core-Lokt Tipped', 2);
  await pick('Super-X 243', '.243 Win 80 gr Winchester Super-X', 3);
  await expect(page.locator('#ammoFavs [data-ammo]')).toHaveText([
    '.243 Win 80 gr Winchester Super-X',
    '.308 Win 150 gr Remington Core-Lokt Tipped',
    '.308 Win 180 gr Federal Power-Shok',
  ]);

  await pick('12 GA', '12 GA 300 gr Hornady SST', 2);
  const labels = await page.locator('#ammoFavs [data-ammo]').allTextContents();
  expect(labels[0]).toBe('.243 Win 80 gr Winchester Super-X');
  expect(labels[1]).toBe('12 GA 300 gr Hornady SST');
  expect(labels[2]).toBe('.308 Win 150 gr Remington Core-Lokt Tipped');
  await page.locator('#goBtn').click();
  await expect(page.locator('#distSlider')).toHaveAttribute('max', '200');
  await expect(page.locator('#infoLine')).toContainText('12 GA 300 gr Hornady SST');
});

test('the picker is readable on iPhone SE and iPhone 17 Pro', async ({ browser }) => {
  for (const [width, height, name] of [[375, 667, 'se'], [402, 874, 'pro']]) {
    const context = await phoneContext(browser, width, height);
    const page = await context.newPage();
    await page.goto('/');
    await page.locator('[data-target="deer"]').click();
    await page.locator('#ammoSearch').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `/opt/cursor/artifacts/pr10_${name}_favorites.png` });
    await page.locator('#ammoSearch').click();
    await page.locator('#ammoSearch').fill('hornady 6.5');
    await page.screenshot({ path: `/opt/cursor/artifacts/pr10_${name}_search.png` });
    await page.locator('#ammoResults button', { hasText: '6.5 Creedmoor 129 gr Hornady SST Superformance' }).click();
    await page.locator('#ammoSearch').click();
    await page.locator('#ammoSearch').fill('Core-Lokt Tipped 150');
    await page.locator('#ammoResults button', { hasText: '.308 Win 150 gr Remington Core-Lokt Tipped' }).click();
    await page.locator('#ammoSearch').click();
    await page.locator('#ammoSearch').fill('Super-X 243');
    await page.locator('#ammoResults button', { hasText: '.243 Win 80 gr Winchester Super-X' }).click();
    await page.locator('#ammoFavs').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `/opt/cursor/artifacts/pr10_${name}_top.png` });
    await context.close();
  }
});

test('search results stay above a short keyboard viewport', async ({ browser }) => {
  const context = await phoneContext(browser, 375, 380);
  const page = await context.newPage();
  await page.goto('/');
  await page.locator('#ammoSearch').click();
  await page.locator('#ammoSearch').fill('308');
  const box = await page.evaluate(() => {
    const results = document.getElementById('ammoResults').getBoundingClientRect();
    const input = document.getElementById('ammoSearch').getBoundingClientRect();
    const bar = document.getElementById('tabBar').getBoundingClientRect();
    const welcome = document.getElementById('welcome').getBoundingClientRect();
    const visibleTop = Math.max(results.top, welcome.top, 0);
    const visibleBottom = Math.min(results.bottom, input.top, bar.top);
    return {
      resultsTop: results.top,
      resultsBottom: results.bottom,
      inputTop: input.top,
      inputBottom: input.bottom,
      barTop: bar.top,
      visible: visibleBottom - visibleTop,
    };
  });
  expect(box.resultsTop).toBeGreaterThanOrEqual(box.inputBottom - 2);
  expect(box.resultsBottom).toBeLessThanOrEqual(box.barTop + 2);
  expect(box.inputTop).toBeGreaterThanOrEqual(0);
  expect(box.inputBottom).toBeLessThanOrEqual(box.barTop + 2);
  expect(box.resultsBottom - box.resultsTop).toBeGreaterThan(80);
  await page.screenshot({ path: '/opt/cursor/artifacts/pr10_keyboard.png' });
  await context.close();
});
