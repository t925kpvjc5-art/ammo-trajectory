import { test, expect } from '@playwright/test';
import {
  crosshairDotDelta,
  crosshairInFrame,
  dragDialClockwise,
  expectAimFits,
  installFakeCamera,
  northOffset,
  openLoad,
  openMain,
  phoneContext,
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
  const heights = await page.locator('#formView input:visible, #formView select:visible, #formBack, #formGo').evaluateAll((els) =>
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

const ESTIMATE = /Estimate\. Assumes [\d.]+ in sight height and the zero shown\. Confirm your zero at the range\./;

test('long-range crosshair stays inside the deer picture', async ({ browser }) => {
  for (const [, width, height] of PHONES) {
    const context = await phoneContext(browser, width, height);
    const page = await context.newPage();
    await openLoad(page, 'copper');
    await expect(page.locator('#aimCaption')).toHaveText(ESTIMATE);
    await expect(page.locator('#aimCaption')).toContainText('1.5 in sight height');
    const caption = await page.locator('#aimCaption').boundingBox();
    expect(caption.y + caption.height).toBeLessThanOrEqual(height + 1);
    await expectAimFits(page);
    await setDistance(page, 400);
    expect(await crosshairInFrame(page)).toBe(true);
    await expect(page.locator('#edgeAim')).toContainText(/above|below|left|right/);
    await setDistance(page, 500);
    expect(await crosshairInFrame(page)).toBe(true);
    await expect(page.locator('#edgeAim')).toContainText('above');
    await context.close();
  }
});

test('reload restores wind, distance, and a fetched wind time', async ({ page }) => {
  await openMain(page);
  await setDistance(page, 300);
  await setWind(page, 10, 270);
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('holdover.v1'));
    saved.windAt = '3:42 PM';
    localStorage.setItem('holdover.v1', JSON.stringify(saved));
  });
  await page.reload();
  await expect(page.locator('#mainView')).toBeVisible();
  await expect(page.locator('#readout')).toHaveText('300.0 yards');
  await expect(page.locator('#windChip')).toHaveText('10 mph from W · 3:42 PM');
  await expect(page.locator('#windSpeed')).toHaveValue('10');
  await expect(page.locator('#windFrom')).toHaveValue('270');
  await expect(page.locator('#windReport')).toHaveText('Fetched 3:42 PM. Tap Get Wind to refresh.');
});

test('the wind panel repeats the hold', async ({ page }) => {
  await openMain(page);
  await setDistance(page, 200);
  await setWind(page, 10, 270);
  const hold = await page.locator('#aimText').innerText();
  await page.locator('#windChip').click();
  await expect(page.locator('#windSheet')).toBeVisible();
  await expect(page.locator('#windHold')).toBeVisible();
  await expect(page.locator('#windHold')).toHaveText(hold);
  await expect(page.locator('#windFromName')).toHaveText('270 = W');
  await expect(page.locator('#dialHint')).toHaveText("Turn the dial to the direction you're shooting.");
  await expect(page.locator('#turnUp')).toBeHidden();
});

test('landscape aim screen asks for portrait', async ({ browser }) => {
  const sizes = [[548, 375], [659, 393], [681, 402]];
  for (const [width, height] of sizes) {
    const context = await phoneContext(browser, width, height);
    const page = await context.newPage();
    await openMain(page);
    await expect(page.locator('#turnUp')).toBeVisible();
    await expect(page.locator('#turnUp')).toHaveText('Turn your phone upright');
    await context.close();
  }
});

test('deleting a custom load asks first', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-target="deer"]').click();
  await page.locator('#addAmmo').click();
  await page.locator('#welcomeManual').click();
  await page.locator('#fName').fill('Test 150 gr');
  await page.locator('#fFirearm').selectOption('rifle');
  await page.locator('#fWeight').fill('150');
  await page.locator('#fVelocity').fill('2700');
  await page.locator('#fBc').fill('0.4');
  await page.locator('#fModel').selectOption('G1');
  await page.locator('#fZero').fill('100');
  await page.locator('#fSight').fill('2');
  await page.locator('#formGo').click();
  await page.locator('#goBtn').click();
  await expect(page.locator('#aimCaption')).toHaveText('Estimate. Assumes 2 in sight height and the zero shown. Confirm your zero at the range.');
  await page.locator('#backWelcome').click();
  const del = page.locator('[data-delete]');
  await del.click();
  await expect(del).toHaveText('Delete?');
  await expect(page.locator('.ammo-row', { hasText: 'Test 150 gr' })).toBeVisible();
  await del.click();
  await expect(page.locator('.ammo-row', { hasText: 'Test 150 gr' })).toHaveCount(0);
});

test('the load form shows only fields that fit', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-target="deer"]').click();
  await page.locator('[data-ammo="copper"]').click();
  await page.locator('#editBtn').click();
  await expect(page.locator('#fName')).toHaveValue('.308 Win 150 gr Winchester Copper Impact');
  await expect(page.locator('[data-badge="caliber"]')).toHaveText('');
  await expect(page.locator('[data-badge="weight"]')).toHaveText('manufacturer data');
  await expect(page.locator('#fWind')).toHaveCount(0);
  await expect(page.locator('label.shot-only')).toHaveCount(3);
  for (const label of await page.locator('label.shot-only').all()) await expect(label).toBeHidden();
  const order = await page.evaluate(() => {
    const err = document.getElementById('formError');
    const name = document.getElementById('fName');
    return !!(err.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(order).toBe(true);
  await page.locator('#fFirearm').selectOption('shotgun');
  await expect(page.locator('label.shot-only').first()).toBeVisible();
  await page.locator('#formBack').click();
  await page.locator('#addAmmo').click();
  await page.locator('#welcomeManual').click();
  await page.locator('#formGo').click();
  await expect(page.locator('#formError')).toContainText('Still needs input');
  const errorBox = await page.locator('#formError').boundingBox();
  const nameBox = await page.locator('#fName').boundingBox();
  expect(errorBox.y).toBeLessThan(nameBox.y);
});
