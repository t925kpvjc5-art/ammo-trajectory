import { test, expect } from '@playwright/test';
import { dragDialClockwise, openMain, phoneContext, setDistance, setWind } from './helpers.js';

const EXPLAIN = "Live uses your phone's compass to follow which way you're facing.";

async function grantCompass(page) {
  await page.addInitScript(() => {
    window.__perm = [];
    const Existing = window.DeviceOrientationEvent;
    const DOE = Existing || function DeviceOrientationEvent() {};
    window.DeviceOrientationEvent = DOE;
    DOE.requestPermission = () => {
      window.__perm.push(document.getElementById('dialNote') ? document.getElementById('dialNote').textContent : '');
      return Promise.resolve('granted');
    };
  });
}

async function denyCompass(page) {
  await page.addInitScript(() => {
    window.__perm = [];
    const Existing = window.DeviceOrientationEvent;
    const DOE = Existing || function DeviceOrientationEvent() {};
    window.DeviceOrientationEvent = DOE;
    DOE.requestPermission = () => {
      window.__perm.push('asked');
      return Promise.resolve('denied');
    };
  });
}

async function noCompass(page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'DeviceOrientationEvent', { configurable: true, writable: true, value: undefined });
  });
}

async function point(page, heading, { alpha = false } = {}) {
  await page.evaluate(({ heading: h, alpha }) => {
    const ev = new Event('deviceorientation');
    if (alpha) ev.alpha = h;
    else ev.webkitCompassHeading = h;
    window.dispatchEvent(ev);
  }, { heading, alpha });
}

async function swipeRow(page, text, dir) {
  const row = page.locator('.ammo-row', { hasText: text });
  const box = await row.boundingBox();
  const y = box.y + box.height / 2;
  const from = dir < 0 ? box.x + box.width - 20 : box.x + 16;
  const to = dir < 0 ? box.x + 12 : box.x + box.width - 12;
  await page.mouse.move(from, y);
  await page.mouse.down();
  await page.mouse.move(to, y, { steps: 12 });
  await page.mouse.up();
  return row;
}

test('Live follows the compass, the lock freezes it, and the dial still wins', async ({ page }) => {
  await grantCompass(page);
  await openMain(page);
  expect(await page.evaluate(() => window.__perm.length)).toBe(0);
  await page.locator('#liveBtn').click();
  expect(await page.evaluate(() => window.__perm)).toEqual([EXPLAIN]);
  await expect(page.locator('#dial')).toHaveClass(/live/);
  await expect(page.locator('#dialNote')).toBeHidden();
  const liveColor = await page.locator('#liveBtn').evaluate((el) => getComputedStyle(el).color);
  expect(liveColor).toBe('rgb(255, 152, 0)');

  await point(page, 90);
  await expect(page.locator('#dialReadout')).toHaveText('Facing 90° E');
  await point(page, 90, { alpha: true });
  await expect(page.locator('#dialReadout')).toHaveText('Facing 270° W');

  await page.locator('#lockBtn').click();
  await expect(page.locator('#dial')).toHaveClass(/locked/);
  await expect(page.locator('#dial')).not.toHaveClass(/\blive\b/);
  const lockColor = await page.locator('#lockBtn').evaluate((el) => getComputedStyle(el).color);
  expect(lockColor).toBe('rgb(255, 152, 0)');
  const dim = await page.locator('#liveBtn').evaluate((el) => Number(getComputedStyle(el).opacity));
  expect(dim).toBeLessThan(0.5);
  await point(page, 10);
  await expect(page.locator('#dialReadout')).toHaveText('Facing 270° W');

  await dragDialClockwise(page);
  await expect(page.locator('#dial')).not.toHaveClass(/live/);
  await expect(page.locator('#dial')).not.toHaveClass(/locked/);
  const held = await page.locator('#dial').getAttribute('aria-valuenow');
  await point(page, 10);
  await expect(page.locator('#dial')).toHaveAttribute('aria-valuenow', held);

  await page.locator('#liveBtn').click();
  await expect(page.locator('#dial')).toHaveClass(/live/);
  await point(page, 45);
  await expect(page.locator('#dialReadout')).toHaveText('Facing 45° NE');
});

test('wind shift still follows a live heading', async ({ page }) => {
  await grantCompass(page);
  await openMain(page);
  await setDistance(page, 200);
  await setWind(page, 10, 270);
  await expect(page.locator('#aimText')).toHaveText(/Hold 4\.9" left/);
  await page.locator('#liveBtn').click();
  await point(page, 270);
  await expect(page.locator('#dialReadout')).toHaveText('Facing 270° W');
  await expect(page.locator('#aimText')).toHaveText('Aim dead on');
});

test('a denied compass stays on the manual dial', async ({ page }) => {
  await denyCompass(page);
  await openMain(page);
  expect(await page.evaluate(() => window.__perm.length)).toBe(0);
  await page.locator('#liveBtn').click();
  expect(await page.evaluate(() => window.__perm.length)).toBe(1);
  await expect(page.locator('#dialNote')).toHaveText('Compass permission was denied. Turn the dial by hand.');
  await expect(page.locator('#dial')).not.toHaveClass(/live/);
  await point(page, 90);
  await expect(page.locator('#dialReadout')).toHaveText('Facing 0° N');
  await dragDialClockwise(page);
  await expect(page.locator('#dialReadout')).toContainText('W');
});

test('a phone without a compass keeps the manual dial', async ({ page }) => {
  await noCompass(page);
  await openMain(page);
  await page.locator('#liveBtn').click();
  await expect(page.locator('#dialNote')).toHaveText('No compass on this phone. Turn the dial by hand.');
  await expect(page.locator('#dial')).not.toHaveClass(/live/);
  await dragDialClockwise(page);
  await expect(page.locator('#dialReadout')).toContainText('W');
});

test('swiping a favorite reveals the trash can and only forgets that slot', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('holdover.v1', JSON.stringify({
      target: 'deer',
      ammoId: null,
      customs: [{
        id: 'c-keep',
        option: 'Kept 150 gr',
        name: 'Kept 150 gr',
        maxYards: 500,
        zeroYards: 100,
        ticks: [100, 200, 300, 400, 500],
        firearm: 'rifle',
        sightInches: 1.5,
        windMph: 0,
        projectile: { kind: 'bc', weightGrains: 150, bc: 0.4, model: 'G1', muzzleVelocityFps: 2700 },
      }],
      location: '',
      shoot: 0,
      yards: null,
      windMph: 0,
      windFrom: 0,
      windAt: '',
      picks: {
        copper: { n: 4, t: 4 },
        m193: { n: 3, t: 3 },
        xp: { n: 2, t: 2 },
        shotgun: { n: 1, t: 1 },
      },
    }));
  });
  await page.reload();
  await expect(page.locator('#ammoFavs [data-ammo]')).toHaveText([
    '.308 Win 150 gr Winchester Copper Impact',
    '5.56mm M193 55 gr Winchester Target & Practice',
    '.308 Win 150 gr Winchester Deer Season XP',
  ]);

  await page.locator('#ammoFavs [data-ammo="m193"]').click();
  await expect(page.locator('#ammoFavs [data-ammo="m193"]')).toHaveClass(/selected/);
  await expect(page.locator('.ammo-row.open')).toHaveCount(0);

  const row = await swipeRow(page, 'Copper Impact', -1);
  await expect(row).toHaveClass(/open/);
  await expect(row.locator('.fav-trash')).toBeVisible();
  await swipeRow(page, 'Copper Impact', 1);
  await expect(row).not.toHaveClass(/open/);
  await swipeRow(page, 'Copper Impact', -1);
  await page.locator('.step', { hasText: 'Ammunition' }).click();
  await expect(page.locator('.ammo-row.open')).toHaveCount(0);

  await swipeRow(page, 'Copper Impact', -1);
  await row.locator('.fav-trash').click();
  await expect(page.locator('#ammoFavs [data-ammo]')).toHaveText([
    '5.56mm M193 55 gr Winchester Target & Practice',
    '.308 Win 150 gr Winchester Deer Season XP',
    '20 GA 250 gr Hornady SST (Shotgun)',
  ]);
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('holdover.v1')));
  expect(kept.customs.map((load) => load.id)).toEqual(['c-keep']);
  expect(kept.picks.copper.hide).toBe(1);
  expect(kept.picks.copper.n).toBe(4);

  await page.reload();
  await expect(page.locator('#ammoFavs [data-ammo="copper"]')).toHaveCount(0);
  await expect(page.locator('#ammoFavs [data-ammo]')).toHaveText([
    '5.56mm M193 55 gr Winchester Target & Practice',
    '.308 Win 150 gr Winchester Deer Season XP',
    '20 GA 250 gr Hornady SST (Shotgun)',
  ]);

  await page.locator('#ammoSearch').click();
  await page.locator('#ammoSearch').fill('Copper Impact');
  await page.locator('#ammoResults [data-ammo="copper"]').click();
  await expect(page.locator('#ammoFavs [data-ammo="copper"]')).toBeVisible();
});

test('a touch drag that passes the open threshold stays open after pointercancel', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-target="deer"]').click();
  const row = page.locator('.ammo-row', { hasText: 'Copper Impact' });
  await expect(row).toHaveCSS('touch-action', 'pan-y');
  const swipe = (distance) => row.evaluate((el, distance) => {
    const card = el.querySelector('[data-ammo]');
    const box = card.getBoundingClientRect();
    const y = box.top + box.height / 2;
    const start = box.right - 24;
    const fire = (type, x) => card.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 7,
      pointerType: 'touch',
      clientX: x,
      clientY: y,
      isPrimary: true,
    }));
    fire('pointerdown', start);
    fire('pointermove', start - Math.min(16, distance));
    if (distance > 16) fire('pointermove', start - distance);
    fire('pointercancel', start - distance);
  }, distance);
  await swipe(12);
  await expect(row).not.toHaveClass(/open/);
  await swipe(80);
  await expect(row).toHaveClass(/open/);
  await expect(row.locator('.fav-trash')).toBeVisible();
});

test('one trash tap deletes after a touch swipe', async ({ browser }) => {
  const context = await phoneContext(browser, 402, 874);
  const page = await context.newPage();
  await page.goto('/');
  await page.locator('[data-target="deer"]').click();
  const touchSwipe = (name, end) => page.locator('.ammo-row', { hasText: name }).evaluate((el, end) => {
    const card = el.querySelector('[data-ammo]');
    const box = card.getBoundingClientRect();
    const y = box.top + box.height / 2;
    const start = box.right - 24;
    const fire = (type, x) => card.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 7,
      pointerType: 'touch',
      clientX: x,
      clientY: y,
      isPrimary: true,
    }));
    fire('pointerdown', start);
    for (let i = 1; i <= 6; i += 1) fire('pointermove', start - 15 * i);
    fire(end, start - 90);
  }, end);

  await touchSwipe('Copper Impact', 'pointercancel');
  await expect(page.locator('.ammo-row', { hasText: 'Copper Impact' })).toHaveClass(/open/);
  await page.locator('.ammo-row.open .fav-trash').click();
  await expect(page.locator('#ammoFavs [data-ammo="copper"]')).toHaveCount(0);

  await touchSwipe('M193', 'pointerup');
  await expect(page.locator('.ammo-row', { hasText: 'M193' })).toHaveClass(/open/);
  await page.locator('.ammo-row.open .fav-trash').click();
  await expect(page.locator('#ammoFavs [data-ammo="m193"]')).toHaveCount(0);
  await context.close();
});

test('edit still opens after a dropdown pick and after a favorite', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-target="deer"]').click();
  const input = page.locator('#ammoSearch');
  await input.click();
  await input.fill('fusion');
  await page.locator('#ammoResults button', { hasText: '.308 Win 150 gr Federal Fusion' }).click();
  await page.locator('#editBtn').click();
  await expect(page.locator('#fVelocity')).toHaveValue('2820');
  await expect(page.locator('#fBc')).toHaveValue('0.414');
  await page.locator('#fName').fill('Edited Fusion');
  await page.locator('#fVelocity').fill('2400');
  await page.locator('#formGo').click();
  await page.locator('#goBtn').click();
  await expect(page.locator('#infoLine')).toContainText('Edited Fusion');
  await setDistance(page, 0);
  await expect(page.locator('#velVal')).toHaveText('2400 fps');

  await page.locator('#tabHome').click();
  await page.locator('#ammoFavs button', { hasText: 'Edited Fusion' }).click();
  await page.locator('#editBtn').click();
  await expect(page.locator('#fName')).toHaveValue('Edited Fusion');
  await page.locator('#fVelocity').fill('1800');
  await page.locator('#formGo').click();
  await page.locator('#goBtn').click();
  await setDistance(page, 0);
  await expect(page.locator('#velVal')).toHaveText('1800 fps');
  await expect(page.locator('#infoLine')).toContainText('Edited Fusion');
});

test('favorites stay inside iPhone widths', async ({ browser }) => {
  for (const width of [393, 430]) {
    const context = await phoneContext(browser, width, 800);
    const page = await context.newPage();
    await page.goto('/');
    await page.locator('[data-target="deer"]').click();
    await swipeRow(page, 'Copper Impact', -1);
    const fit = await page.evaluate(() => ({
      wide: document.documentElement.scrollWidth > window.innerWidth + 1,
      rows: [...document.querySelectorAll('.ammo-row')].some((el) => el.getBoundingClientRect().right > window.innerWidth + 1),
    }));
    expect(fit.wide).toBe(false);
    expect(fit.rows).toBe(false);
    await context.close();
  }
});

test('compass and favorite screenshots', async ({ browser }) => {
  const context = await phoneContext(browser, 402, 874);
  const page = await context.newPage();
  await grantCompass(page);
  await openMain(page);
  await page.locator('#liveBtn').click();
  await point(page, 90);
  await page.locator('.wind-row').screenshot({ path: '/opt/cursor/artifacts/pr11_live.png' });
  await page.locator('#lockBtn').click();
  await page.locator('.wind-row').screenshot({ path: '/opt/cursor/artifacts/pr11_locked.png' });
  await context.close();

  const bare = await phoneContext(browser, 402, 874);
  const denied = await bare.newPage();
  await noCompass(denied);
  await openMain(denied);
  await denied.locator('#liveBtn').click();
  await denied.locator('.wind-row').screenshot({ path: '/opt/cursor/artifacts/pr11_unsupported.png' });
  await bare.close();

  const home = await phoneContext(browser, 402, 874);
  const welcome = await home.newPage();
  await welcome.goto('/');
  await welcome.locator('[data-target="deer"]').click();
  await swipeRow(welcome, 'Copper Impact', -1);
  await welcome.locator('#ammoFavs').screenshot({ path: '/opt/cursor/artifacts/pr11_trash.png' });
  await welcome.locator('.ammo-row.open .fav-trash').click();
  await welcome.locator('#ammoFavs').screenshot({ path: '/opt/cursor/artifacts/pr11_after_delete.png' });
  await home.close();
});
