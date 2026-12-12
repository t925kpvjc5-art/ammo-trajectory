import { test, expect } from '@playwright/test';
import {
  crosshairDotDelta,
  dragDialClockwise,
  expectAimFits,
  installFakeCamera,
  northOffset,
  openMain,
  PHONES,
  setDistance,
  setWind,
} from './helpers.js';

test('10 mph from W, facing N, M193 at 200 yd holds left about 4.9 inches', async ({ page }) => {
  await openMain(page);
  await setDistance(page, 200);
  await setWind(page, 10, 270);
  await expect(page.locator('#dialReadout')).toHaveText('Facing 0° N');
  await expect(page.locator('#windChip')).toHaveText('10 mph from W');
  await expect(page.locator('#aimText')).toHaveText(/Hold 4\.9" left/);
  await expect(page.locator('#windMarker')).toHaveCount(0);
  await expect(page.locator('#dial [fill="#4fc3f7"]')).toHaveCount(0);
});

test('clockwise dial drag spins the rose the same way', async ({ page }) => {
  await openMain(page);
  const before = await northOffset(page);
  expect(before.dy).toBeLessThan(-8);
  await dragDialClockwise(page);
  const heading = Number(await page.locator('#dial').getAttribute('aria-valuenow'));
  const after = await northOffset(page);
  expect(heading).toBeGreaterThan(180);
  expect(heading).toBeLessThan(360);
  expect(after.dx).toBeGreaterThan(12);
  expect(after.dx).toBeGreaterThan(Math.abs(after.dy));
  await expect(page.locator('#dialReadout')).toContainText('W');
});

test('Aim dead on puts the crosshair on the vital dot in a pure headwind', async ({ page }) => {
  await openMain(page);
  await setDistance(page, 200);
  await setWind(page, 10, 270);
  await dragDialClockwise(page);
  await expect(page.locator('#aimText')).toHaveText('Aim dead on');
  await expect(page.locator('#dialReadout')).toHaveText('Facing 270° W');
  const delta = await crosshairDotDelta(page);
  expect(Math.abs(delta.x)).toBeLessThan(1);
  expect(Math.abs(delta.y)).toBeLessThan(1);
});

test('Back returns home and keeps the target, load, wind, and distance', async ({ page }) => {
  await openMain(page);
  await setDistance(page, 200);
  await setWind(page, 10, 270);
  await expect(page.locator('#backWelcome')).toHaveText('Back');
  await page.locator('#backWelcome').click();
  await expect(page.locator('#welcome')).toBeVisible();
  await expect(page.locator('#mainView')).toBeHidden();
  await expect(page.locator('[data-target="deer"]')).toHaveClass(/selected/);
  await expect(page.locator('[data-ammo="m193"]')).toHaveClass(/selected/);
  await expect(page.locator('#goBtn')).toBeEnabled();
  await page.locator('#goBtn').click();
  await expect(page.locator('#mainView')).toBeVisible();
  await expect(page.locator('#readout')).toHaveText('200.0 yards');
  await expect(page.locator('#windChip')).toHaveText('10 mph from W');
  await expect(page.locator('#dialReadout')).toHaveText('Facing 0° N');
  await expect(page.locator('#backWelcome')).toHaveText('Back');
});

test('aim screen fits the phone viewports without scrolling', async ({ browser }) => {
  for (const [, width, height] of PHONES) {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      colorScheme: 'dark',
    });
    const page = await context.newPage();
    await openMain(page);
    await expectAimFits(page);
    await context.close();
  }
});

test('Scan calls getUserMedia with the rear camera and stays off the form', async ({ page }) => {
  await installFakeCamera(page);
  await page.goto('/');
  await page.locator('#addAmmo').click();
  await page.locator('#welcomeScan').click();
  await expect(page.locator('#camView')).toBeVisible();
  await expect(page.locator('#formView')).toBeHidden();
  await expect(page.locator('#camVideo')).toBeVisible();
  await expect(page.locator('#camNote')).toContainText("can't read the box");
  const calls = await page.evaluate(() => window.__gumCalls);
  expect(calls).toHaveLength(1);
  expect(calls[0].video.facingMode).toBe('environment');
  expect(calls[0].audio).toBe(false);
  await page.locator('#camShot').click();
  await expect(page.locator('#formView')).toBeVisible();
  await expect(page.locator('#camView')).toBeHidden();
  await expect(page.locator('#formStatus')).toContainText("can't read the box");
  await expect(page.locator('#fName')).toHaveValue('');
});

test('manual entry does not open the camera', async ({ page }) => {
  await installFakeCamera(page);
  await page.goto('/');
  await page.locator('#addAmmo').click();
  await page.locator('#welcomeManual').click();
  await expect(page.locator('#formView')).toBeVisible();
  await expect(page.locator('#camView')).toBeHidden();
  expect(await page.evaluate(() => window.__gumCalls)).toEqual([]);
  const heights = await page.locator('#formView input, #formView select, #formBack, #formGo').evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect().height),
  );
  for (const height of heights) expect(height).toBeGreaterThanOrEqual(44);
});

test('a denied camera shows a short message and the manual path', async ({ page }) => {
  await installFakeCamera(page, { deny: true });
  await page.goto('/');
  await page.locator('#addAmmo').click();
  await page.locator('#welcomeScan').click();
  await expect(page.locator('#camView')).toBeHidden();
  await expect(page.locator('#formView')).toBeHidden();
  await expect(page.locator('#scanMsg')).toHaveText('Camera permission denied. Use Enter manually.');
  await expect(page.locator('#welcomeManual')).toBeVisible();
  await page.locator('#welcomeManual').click();
  await expect(page.locator('#formView')).toBeVisible();
});
