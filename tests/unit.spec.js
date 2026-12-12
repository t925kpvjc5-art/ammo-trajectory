import fs from 'node:fs';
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

test('Home tab returns home and keeps the target, load, wind, and distance', async ({ page }) => {
  await openMain(page);
  await setDistance(page, 200);
  await setWind(page, 10, 270);
  await expect(page.locator('#tabDeer')).toHaveAttribute('aria-current', 'page');
  await page.locator('#tabHome').click();
  await expect(page.locator('#welcome')).toBeVisible();
  await expect(page.locator('.brand svg')).toHaveAttribute('aria-label', 'Holdover');
  await expect(page.locator('.brand svg title')).toHaveText('Holdover');
  await expect(page.locator('.brand svg text')).toHaveText(['HOLD', 'OVER']);
  await expect(page.locator('#mainView')).toBeHidden();
  await expect(page.locator('#tabHome')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('[data-target="deer"]')).toHaveClass(/selected/);
  await expect(page.locator('[data-ammo="m193"]')).toHaveClass(/selected/);
  await expect(page.locator('#goBtn')).toBeEnabled();
  await page.locator('#goBtn').click();
  await expect(page.locator('#mainView')).toBeVisible();
  await expect(page.locator('#readout')).toHaveText('200.0 yards');
  await expect(page.locator('#windChip')).toHaveText('10 mph from W');
  await expect(page.locator('#dialReadout')).toHaveText('Facing 0° N');
  await expect(page.locator('#tabDeer')).toHaveAttribute('aria-current', 'page');
});

test('aim screen fits the phone viewports without scrolling', async ({ browser }) => {
  for (const [, width, height] of [['w320', 320, 568], ...PHONES]) {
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
    const edge = await page.locator('#edgeAim').evaluate((el) => {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const frame = document.getElementById('deerBox').getBoundingClientRect();
      const parts = style.backgroundColor.match(/[\d.]+/g).map(Number);
      return {
        alpha: parts.length === 4 ? parts[3] : 1,
        text: el.textContent,
        inside: box.width > 8 && box.left >= frame.left - 1 && box.right <= frame.right + 1 && box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1,
      };
    });
    expect(edge.inside).toBe(true);
    expect(edge.alpha).toBeGreaterThan(0.6);
    expect(edge.text).toMatch(/[↑↓←→]/);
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
});

test('wide screens put the target beside the controls', async ({ browser }) => {
  const sizes = [[548, 375], [852, 393], [820, 1180], [1180, 820], [1440, 900]];
  for (const [width, height] of sizes) {
    const context = await phoneContext(browser, width, height);
    const page = await context.newPage();
    await openMain(page);
    await expect(page.locator('#turnUp')).toHaveCount(0);
    await expectAimFits(page);
    const place = await page.evaluate(() => {
      const aim = document.querySelector('.aim-box').getBoundingClientRect();
      const dial = document.getElementById('dial').getBoundingClientRect();
      return { aimRight: aim.right, dialLeft: dial.left };
    });
    expect(place.aimRight).toBeLessThanOrEqual(place.dialLeft + 4);
    await context.close();
  }
});

test('tabs open the right screen and keep wind, distance, and facing', async ({ page }) => {
  await openMain(page);
  await setDistance(page, 200);
  await setWind(page, 10, 270);
  await page.locator('#tabBull').click();
  await expect(page.locator('#mainView')).toBeVisible();
  await expect(page.locator('#aimCaption')).toContainText('NRA B-8');
  await expect(page.locator('#readout')).toHaveText('200.0 yards');
  await expect(page.locator('#windChip')).toHaveText('10 mph from W');
  await expect(page.locator('#dialReadout')).toHaveText('Facing 0° N');
  await expect(page.locator('#tabBull')).toHaveAttribute('aria-current', 'page');
  await page.locator('#tabDeer').click();
  await expect(page.locator('#aimCaption')).not.toContainText('NRA');
  await expect(page.locator('#readout')).toHaveText('200.0 yards');
  await expect(page.locator('#windChip')).toHaveText('10 mph from W');
  await expect(page.locator('#tabDeer')).toHaveAttribute('aria-current', 'page');
  await page.locator('#tabHome').click();
  await expect(page.locator('#welcome')).toBeVisible();
  await expect(page.locator('#tabHome')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('[data-ammo="m193"]')).toHaveClass(/selected/);
  await page.locator('#tabAdd').click();
  await expect(page.locator('#formView')).toBeVisible();
  await expect(page.locator('#tabAdd')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('#fName')).toHaveValue('');
  const hits = await page.locator('#tabBar button').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  for (const height of hits) expect(height).toBeGreaterThanOrEqual(44);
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
  await page.locator('#tabHome').click();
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

test('the load form scrolls to Sight height on short phones', async ({ browser }) => {
  fs.mkdirSync('/opt/cursor/artifacts', { recursive: true });
  for (const [name, width, height] of [['w320', 320, 568], ['iphone_se', 375, 548]]) {
    const context = await phoneContext(browser, width, height);
    const page = await context.newPage();
    await page.goto('/');
    await page.locator('#tabAdd').click();
    const form = page.locator('#formView');
    await expect(form).toBeVisible();
    const scrolling = await form.evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        overflowY: style.overflowY,
        overscroll: style.getPropertyValue('overscroll-behavior'),
        canScroll: el.scrollHeight > el.clientHeight + 8,
      };
    });
    expect(scrolling.overflowY).toBe('auto');
    expect(scrolling.overscroll === 'contain' || scrolling.overscroll === '').toBe(true);
    expect(scrolling.canScroll).toBe(true);
    await expect(page.locator('#formBack')).toBeVisible();
    const sight = page.locator('#fSight');
    const before = await sight.evaluate((el) => {
      const row = el.closest('label').getBoundingClientRect();
      const box = document.getElementById('formView').getBoundingClientRect();
      return row.top >= box.top && row.bottom <= box.bottom;
    });
    expect(before).toBe(false);
    await page.screenshot({ path: `/opt/cursor/artifacts/${name}_add_top.png` });
    await form.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    const placed = await page.evaluate(() => {
      const row = document.getElementById('fSight').closest('label').getBoundingClientRect();
      const go = document.getElementById('formGo').getBoundingClientRect();
      const back = document.getElementById('formBack').getBoundingClientRect();
      const formBox = document.getElementById('formView').getBoundingClientRect();
      const tab = document.getElementById('tabBar').getBoundingClientRect();
      const plus = document.querySelector('#tabAdd .plus').getBoundingClientRect();
      const limit = Math.min(formBox.bottom, plus.top);
      return {
        sightTop: row.top,
        sightBottom: row.bottom,
        goBottom: go.bottom,
        backHeight: back.height,
        formTop: formBox.top,
        limit,
        tabTop: tab.top,
      };
    });
    expect(placed.sightTop).toBeGreaterThanOrEqual(placed.formTop - 1);
    expect(placed.sightBottom).toBeLessThanOrEqual(placed.limit + 1);
    expect(placed.goBottom).toBeLessThanOrEqual(placed.limit + 1);
    expect(placed.backHeight).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: `/opt/cursor/artifacts/${name}_add_bottom.png` });
    await context.close();
  }
});

test('Home scrolls its last controls clear of the tab bar', async ({ browser }) => {
  fs.mkdirSync('/opt/cursor/artifacts', { recursive: true });
  for (const [name, width, height] of [['iphone_se', 375, 548], ['iphone_17_pro', 402, 681]]) {
    const context = await phoneContext(browser, width, height);
    const page = await context.newPage();
    await page.goto('/');
    const welcome = page.locator('#welcome');
    await welcome.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    const placed = await page.evaluate(() => {
      const go = document.getElementById('goBtn').getBoundingClientRect();
      const add = document.getElementById('addAmmo').getBoundingClientRect();
      const plus = document.querySelector('#tabAdd .plus').getBoundingClientRect();
      const welcomeBox = document.getElementById('welcome').getBoundingClientRect();
      return {
        goTop: go.top,
        goBottom: go.bottom,
        addBottom: add.bottom,
        plusTop: plus.top,
        welcomeTop: welcomeBox.top,
      };
    });
    expect(placed.goTop).toBeGreaterThanOrEqual(placed.welcomeTop - 1);
    expect(placed.goBottom).toBeLessThanOrEqual(placed.plusTop + 1);
    expect(placed.addBottom).toBeLessThanOrEqual(placed.plusTop + 1);
    await page.screenshot({ path: `/opt/cursor/artifacts/${name}_home_cleared.png` });
    await context.close();
  }
});

test('a long ammo name stays on screen at 320px', async ({ browser }) => {
  const context = await phoneContext(browser, 320, 568);
  const page = await context.newPage();
  await openLoad(page, 'copper');
  const shown = await page.evaluate(() => {
    const sel = document.getElementById('ammoSelect');
    return {
      option: sel.options[sel.selectedIndex].text,
      info: document.getElementById('infoLine').textContent,
      ellipsis: getComputedStyle(sel).textOverflow,
    };
  });
  expect(shown.option).toBe('.308 Win 150 gr Winchester Copper Impact');
  expect(shown.info).toContain('.308 Win 150 gr Winchester Copper Impact');
  expect(shown.ellipsis).toBe('ellipsis');
  await context.close();
});
