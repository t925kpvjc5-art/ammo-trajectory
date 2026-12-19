import { test, expect } from '@playwright/test';
import { LOADS, POPULAR } from '../scan.js';
import { phoneContext, setDistance } from './helpers.js';

const SUBSONIC = [
  '300 Blackout 200 gr Winchester Power-Point Subsonic',
  '300 Blackout 220 gr Federal American Eagle Subsonic',
];

test('the popular set is twenty sourced hunting and target loads', () => {
  expect(POPULAR).toHaveLength(20);
  expect(new Set(POPULAR).size).toBe(20);
  expect(POPULAR.some((name) => name.includes('.308 Win'))).toBe(true);
  expect(POPULAR.some((name) => /20 GA/i.test(name))).toBe(true);
  expect(POPULAR.filter((name) => /7\.62x39/i.test(name))).toHaveLength(1);
  expect(POPULAR.filter((name) => /300 blackout/i.test(name) && /subsonic/i.test(name))).toEqual(SUBSONIC);
  const added = LOADS.filter((load) => load.caliber === '762x39' || load.caliber === '300blk');
  expect(added.map((load) => load.name)).toEqual([
    '7.62x39 123 gr Federal Power-Shok',
    ...SUBSONIC,
  ]);
  for (const load of added) {
    expect(load.mv).toBeGreaterThan(500);
    expect(load.bc).toBeGreaterThan(0.05);
    expect(load.sourceUrl).toBe(load.source);
    expect(load.sourceNote).toMatch(/ballistic coefficient/i);
    expect(load.sourceNote).toMatch(/muzzle velocity/i);
  }
  expect(LOADS.find((load) => load.caliber === '762x39')).toMatchObject({ mv: 2350, bc: 0.274, zero: 200 });
  expect(LOADS.find((load) => load.name.startsWith('300 Blackout 200'))).toMatchObject({ mv: 1060, bc: 0.306, zero: 100, max: 200 });
  expect(LOADS.find((load) => load.name.startsWith('300 Blackout 220'))).toMatchObject({ mv: 1000, bc: 0.65, zero: 100, max: 200 });
});

test('search sits under Ammunition and Recents is the smaller heading', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-target="deer"]').click();
  const layout = await page.evaluate(() => {
    const step = [...document.querySelectorAll('.step')].find((el) => el.textContent.includes('Ammunition'));
    const search = document.getElementById('ammoSearch').getBoundingClientRect();
    const recents = document.getElementById('recentsLabel');
    const favs = document.getElementById('ammoFavs').getBoundingClientRect();
    const stepBox = step.getBoundingClientRect();
    const recentsBox = recents.getBoundingClientRect();
    return {
      next: [step.nextElementSibling.id, step.nextElementSibling.nextElementSibling.id, step.nextElementSibling.nextElementSibling.nextElementSibling.id],
      under: search.top - stepBox.bottom,
      recentsAfter: recentsBox.top - search.bottom,
      favsAfter: favs.top - recentsBox.bottom,
      stepSize: parseFloat(getComputedStyle(step).fontSize),
      recentsSize: parseFloat(getComputedStyle(recents).fontSize),
      label: recents.textContent,
    };
  });
  expect(layout.next).toEqual(['ammoPick', 'recentsLabel', 'ammoFavs']);
  expect(layout.label).toBe('Recents');
  expect(layout.under).toBeGreaterThanOrEqual(0);
  expect(layout.under).toBeLessThan(20);
  expect(layout.recentsAfter).toBeGreaterThan(8);
  expect(layout.favsAfter).toBeGreaterThanOrEqual(0);
  expect(layout.recentsSize).toBeGreaterThanOrEqual(12);
  expect(layout.recentsSize).toBeLessThan(layout.stepSize);
});

test('the dropdown leads with the popular set and search finds the new loads', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-target="deer"]').click();
  await page.locator('#ammoSearch').click();
  const open = await page.locator('#ammoResults button').allTextContents();
  expect(open.slice(0, 20)).toEqual(POPULAR);
  expect(new Set(open).size).toBe(open.length);
  expect(open.length).toBe(LOADS.length);

  const find = async (query) => {
    await page.locator('#ammoSearch').fill(query);
    return page.locator('#ammoResults button').allTextContents();
  };
  expect(await find('300 blk')).toEqual(SUBSONIC);
  expect(await find('blackout')).toEqual(SUBSONIC);
  const gauge = await find('20 ga');
  expect(gauge.some((text) => text.includes('20 GA'))).toBe(true);
  expect(gauge.some((text) => text.includes('12 GA'))).toBe(false);
  const x39 = await find('7.62');
  expect(x39).toContain('7.62x39 123 gr Federal Power-Shok');
  const dotted = await find('.308');
  const popular308 = POPULAR.filter((name) => name.includes('.308'));
  expect(dotted.slice(0, popular308.length)).toEqual(popular308);
  expect(dotted.indexOf('.308 Win 180 gr Remington Core-Lokt')).toBeGreaterThan(popular308.length - 1);
});

test('edit still works from the dropdown, from Recents, and from search', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-target="deer"]').click();
  await page.locator('#ammoFavs [data-ammo="m193"]').click();
  await page.locator('#editBtn').click();
  await expect(page.locator('#fName')).toHaveValue('5.56mm M193 55 gr Winchester Target & Practice');
  await expect(page.locator('#fVelocity')).toHaveValue('3180');
  await expect(page.locator('#fBc')).toHaveValue('0.246');
  await page.locator('#formBack').click();
  await page.locator('#ammoSearch').click();
  await page.locator('#ammoResults button', { hasText: '7.62x39 123 gr Federal Power-Shok' }).click();
  await page.locator('#editBtn').click();
  await expect(page.locator('#fName')).toHaveValue('7.62x39 123 gr Federal Power-Shok');
  await expect(page.locator('#fVelocity')).toHaveValue('2350');
  await expect(page.locator('#fBc')).toHaveValue('0.274');
  await page.locator('#fName').fill('Edited 7.62');
  await page.locator('#fVelocity').fill('2200');
  await page.locator('#formGo').click();
  await page.locator('#goBtn').click();
  await expect(page.locator('#infoLine')).toContainText('Edited 7.62');
  await setDistance(page, 0);
  await expect(page.locator('#velVal')).toHaveText('2200 fps');

  await page.locator('#tabHome').click();
  await page.locator('#ammoFavs button', { hasText: 'Edited 7.62' }).click();
  await page.locator('#editBtn').click();
  await expect(page.locator('#fVelocity')).toHaveValue('2200');
  await page.locator('#fVelocity').fill('2100');
  await page.locator('#formGo').click();
  await page.locator('#goBtn').click();
  await setDistance(page, 0);
  await expect(page.locator('#velVal')).toHaveText('2100 fps');

  await page.locator('#tabHome').click();
  await page.locator('#ammoSearch').click();
  await page.locator('#ammoSearch').fill('blackout');
  await page.locator('#ammoResults button', { hasText: '300 Blackout 220 gr Federal American Eagle Subsonic' }).click();
  await page.locator('#editBtn').click();
  await expect(page.locator('#fVelocity')).toHaveValue('1000');
  await expect(page.locator('#fBc')).toHaveValue('0.65');
  await expect(page.locator('#fZero')).toHaveValue('100');
  await page.locator('#fVelocity').fill('900');
  await page.locator('#formGo').click();
  await page.locator('#goBtn').click();
  await expect(page.locator('#distSlider')).toHaveAttribute('max', '200');
  await setDistance(page, 0);
  await expect(page.locator('#velVal')).toHaveText('900 fps');
  await expect(page.locator('#infoLine')).toContainText('300 Blackout 220 gr Federal American Eagle Subsonic');
});

async function mockVisualViewport(page) {
  await page.addInitScript(() => {
    const listeners = { resize: new Set(), scroll: new Set() };
    let height = window.innerHeight;
    let offsetTop = 0;
    const fake = {
      get offsetTop() { return offsetTop; },
      get offsetLeft() { return 0; },
      get height() { return height; },
      get width() { return window.innerWidth; },
      get pageTop() { return offsetTop; },
      get pageLeft() { return 0; },
      get scale() { return 1; },
      addEventListener(type, fn) { (listeners[type] || (listeners[type] = new Set())).add(fn); },
      removeEventListener(type, fn) { listeners[type] && listeners[type].delete(fn); },
    };
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => fake });
    window.__setVV = (next, top = 0) => {
      height = next;
      offsetTop = top;
      for (const fn of listeners.resize) fn(new Event('resize'));
    };
    window.__vvCount = () => (listeners.resize ? listeners.resize.size : 0) + (listeners.scroll ? listeners.scroll.size : 0);
  });
}

test('the dropdown stays inside the visual viewport when the keyboard shrinks it', async ({ browser }) => {
  const context = await phoneContext(browser, 390, 844);
  const page = await context.newPage();
  await mockVisualViewport(page);
  await page.goto('/');
  await page.locator('[data-target="deer"]').click();
  await page.locator('#ammoSearch').click();
  await page.locator('#ammoSearch').fill('308');
  await page.evaluate(() => window.__setVV(500, 80));
  const box = await page.evaluate(() => {
    const results = document.getElementById('ammoResults');
    const rect = results.getBoundingClientRect();
    const input = document.getElementById('ammoSearch').getBoundingClientRect();
    const vv = window.visualViewport;
    const full = [...results.querySelectorAll('button')].filter((el) => {
      const row = el.getBoundingClientRect();
      return row.height > 30 && row.top >= rect.top - 1 && row.bottom <= rect.bottom + 1 && row.bottom <= vv.offsetTop + vv.height + 1;
    }).length;
    const style = getComputedStyle(results);
    return {
      top: rect.top,
      bottom: rect.bottom,
      inputTop: input.top,
      inputBottom: input.bottom,
      vvBottom: vv.offsetTop + vv.height,
      offsetTop: vv.offsetTop,
      full,
      scroll: results.scrollTop,
      position: style.position,
      z: Number(style.zIndex),
      shadow: style.boxShadow,
      parent: results.parentElement.id,
    };
  });
  expect(box.position).toBe('absolute');
  expect(box.parent).toBe('ammoPick');
  expect(box.offsetTop).toBe(80);
  expect(box.z).toBeGreaterThan(1);
  expect(box.shadow).not.toBe('none');
  expect(box.top).toBeGreaterThanOrEqual(box.inputBottom - 1);
  expect(box.inputBottom).toBeLessThanOrEqual(box.vvBottom + 1);
  expect(box.bottom).toBeLessThanOrEqual(box.vvBottom + 1);
  expect(box.full).toBeGreaterThanOrEqual(3);
  expect(box.scroll).toBe(0);
  await page.locator('#ammoSearch').evaluate((el) => el.blur());
  await expect(page.locator('#ammoResults')).toBeHidden();
  expect(await page.evaluate(() => window.__vvCount())).toBe(0);
  await context.close();
});

test('a touch tap selects a match and edit still opens', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-target="deer"]').click();
  await page.locator('#ammoSearch').click();
  await page.locator('#ammoSearch').fill('Federal Fusion');
  const button = page.locator('#ammoResults button', { hasText: '.308 Win 150 gr Federal Fusion' });
  await button.dispatchEvent('touchstart', { bubbles: true, cancelable: true });
  await button.dispatchEvent('pointerdown', {
    bubbles: true,
    cancelable: true,
    pointerType: 'touch',
    pointerId: 1,
    isPrimary: true,
  });
  await button.dispatchEvent('click', { bubbles: true });
  await expect(page.locator('#ammoSearch')).toHaveValue('.308 Win 150 gr Federal Fusion');
  await expect(page.locator('#ammoResults')).toBeHidden();
  await page.locator('#editBtn').click();
  await expect(page.locator('#fName')).toHaveValue('.308 Win 150 gr Federal Fusion');
  await expect(page.locator('#fVelocity')).toHaveValue('2820');
  await expect(page.locator('#fBc')).toHaveValue('0.414');
});

test('the home hierarchy fits iPhone widths', async ({ browser }) => {
  for (const width of [393, 430, 402]) {
    const context = await phoneContext(browser, width, width === 402 ? 874 : 800);
    const page = await context.newPage();
    await page.goto('/');
    await page.locator('[data-target="deer"]').click();
    const closed = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    expect(closed).toBe(true);
    await page.locator('#ammoSearch').click();
    await page.locator('#ammoSearch').fill('308');
    const open = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    expect(open).toBe(true);
    if (width === 402) {
      await page.locator('#ammoSearch').fill('');
      await page.locator('body').click({ position: { x: 8, y: 8 } });
      await expect(page.locator('#ammoResults')).toBeHidden();
      await page.locator('.step', { hasText: 'Ammunition' }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: '/opt/cursor/artifacts/pr14_home_width.png' });
      await page.locator('#ammoSearch').click();
      await page.locator('#ammoSearch').fill('blackout');
      await page.screenshot({ path: '/opt/cursor/artifacts/pr12_search.png' });
    }
    await context.close();
  }
});

test('keyboard and closed home screenshots at iPhone 17 Pro size', async ({ browser }) => {
  const context = await phoneContext(browser, 402, 874);
  const page = await context.newPage();
  await mockVisualViewport(page);
  await page.goto('/');
  await page.locator('[data-target="deer"]').click();
  await expect(page.locator('#addAmmo')).toHaveCount(0);
  await expect(page.locator('#editBtn')).toBeVisible();
  await expect(page.locator('#goBtn')).toBeEnabled();
  await page.screenshot({ path: '/opt/cursor/artifacts/pr14_home.png' });
  await page.locator('#ammoSearch').click();
  await page.locator('#ammoSearch').fill('308');
  await page.evaluate(() => window.__setVV(500, 80));
  const gap = await page.evaluate(() => {
    const input = document.getElementById('ammoSearch').getBoundingClientRect();
    const results = document.getElementById('ammoResults').getBoundingClientRect();
    return results.top - input.bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(4);
  await page.screenshot({ path: '/opt/cursor/artifacts/pr14_keyboard.png' });
  await context.close();
});
