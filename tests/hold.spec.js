import { test, expect } from '@playwright/test';
import { crosshairInFrame, phoneContext, setDistance } from './helpers.js';

// The aim picture is 150 units tall at 4.5 units per inch.
const REAL_IN = 150 / 4.5;

const LOADS = [
  ['copper', 200, 500],
  ['xp', 200, 400],
  ['m193', 200, 500],
  ['shotgun', 150, 200],
];

test('the crosshair keeps rising with the hold out to max range', async ({ browser }) => {
  const context = await phoneContext(browser, 375, 667);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  for (const [ammo, zero, max] of LOADS) {
    await page.goto('/');
    if (await page.locator('#welcome').isHidden()) await page.locator('#tabHome').click();
    await page.locator('[data-target="deer"]').click();
    await page.locator(`[data-ammo="${ammo}"]`).click();
    await page.locator('#goBtn').click();
    await expect(page.locator('#mainView')).toBeVisible();
    for (const target of ['deer', 'bullseye']) {
      await page.locator(target === 'deer' ? '#tabDeer' : '#tabBull').click();
      let previous = null;
      let heightAtZero = 0;
      const rows = [];
      for (let yards = zero; yards <= max; yards += 50) {
        await setDistance(page, yards);
        expect(await crosshairInFrame(page)).toBe(true);
        const row = await page.evaluate(() => {
          const hair = document.getElementById('crosshair').getBoundingClientRect();
          const dot = document.querySelector('.heart-dot').getBoundingClientRect();
          const img = document.querySelector('.deer-img').getBoundingClientRect();
          const hold = -parseFloat(document.getElementById('pathVal').textContent);
          const offset = (dot.y + dot.height / 2) - (hair.y + hair.height / 2);
          return { hold, offset, height: img.height, edge: document.getElementById('edgeAim').textContent };
        });
        expect(row.edge).toBe('');
        if (previous !== null) expect(row.offset).toBeGreaterThan(previous);
        if (Math.abs(row.hold) >= 0.5) {
          expect(Math.abs(row.offset / row.height - row.hold / REAL_IN)).toBeLessThan(0.04);
        }
        if (yards === zero) heightAtZero = row.height;
        previous = row.offset;
        rows.push({ yards, ...row });
      }
      if (ammo !== 'shotgun') expect(rows.at(-1).height).toBeLessThan(heightAtZero * 0.85);
      if (ammo === 'copper' && target === 'deer') {
        console.log('COPPER', rows.map((row) => `${row.yards}:${row.offset.toFixed(1)}px/${row.height.toFixed(0)}px`).join(' '));
      }
    }
  }
  expect(errors).toEqual([]);
  await context.close();
});
