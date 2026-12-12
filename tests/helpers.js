import { expect } from '@playwright/test';

export const PHONES = [
  ['iphone_se', 375, 548],
  ['iphone_15', 393, 659],
  ['iphone_17_pro', 402, 681],
];

const AMMO_QUERY = {
  shotgun: '20 GA Hornady',
  copper: 'Copper Impact',
  xp: 'Deer Season XP',
  m193: 'M193',
};

export async function pickAmmo(page, ammo) {
  const fav = page.locator(`#ammoFavs [data-ammo="${ammo}"]`);
  if (await fav.count()) {
    await fav.click();
    return;
  }
  const input = page.locator('#ammoSearch');
  await input.click();
  await input.fill(AMMO_QUERY[ammo] || ammo);
  await page.locator(`#ammoResults [data-ammo="${ammo}"]`).click();
}

export async function openMain(page) {
  await page.goto('/');
  await page.locator('[data-target="deer"]').click();
  await pickAmmo(page, 'm193');
  await page.locator('#goBtn').click();
  await expect(page.locator('#mainView')).toBeVisible();
  await expect(page.locator('#aimText')).not.toHaveText('');
}

export async function openLoad(page, ammo) {
  await page.goto('/');
  if (await page.locator('#welcome').isHidden()) await page.locator('#tabHome').click();
  await expect(page.locator('#welcome')).toBeVisible();
  await page.locator('[data-target="deer"]').click();
  await pickAmmo(page, ammo);
  await page.locator('#goBtn').click();
  await expect(page.locator('#mainView')).toBeVisible();
  await expect(page.locator('#aimText')).not.toHaveText('');
}

export function phoneContext(browser, width, height) {
  return browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    colorScheme: 'dark',
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });
}

export async function crosshairInFrame(page) {
  return page.evaluate(() => {
    const box = document.getElementById('deerBox').getBoundingClientRect();
    const hair = document.getElementById('crosshair').getBoundingClientRect();
    return hair.width > 0
      && hair.left >= box.left - 1
      && hair.right <= box.right + 1
      && hair.top >= box.top - 1
      && hair.bottom <= box.bottom + 1;
  });
}

export async function setDistance(page, yards) {
  await page.locator('#distSlider').evaluate((el, y) => {
    el.value = String(y);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, yards);
  await expect(page.locator('#readout')).toHaveText(`${Number(yards).toFixed(1)} yards`);
}

export async function setWind(page, speed, fromDeg) {
  const sheet = page.locator('#windSheet');
  if (await sheet.isHidden()) await page.locator('#windChip').click();
  await expect(sheet).toBeVisible();
  await page.locator('#windSpeed').fill(String(speed));
  await page.locator('#windFrom').fill(String(fromDeg));
  await page.locator('#windChip').click();
  await expect(sheet).toBeHidden();
}

export async function dragDialClockwise(page) {
  const box = await page.locator('#dial').boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const radius = box.width * 0.34;
  await page.mouse.move(cx, cy - radius);
  await page.mouse.down();
  await page.mouse.move(cx + radius, cy, { steps: 12 });
  await page.mouse.up();
}

export async function crosshairDotDelta(page) {
  return page.evaluate(() => {
    const dot = document.querySelector('.heart-dot').getBoundingClientRect();
    const hair = document.getElementById('crosshair').getBoundingClientRect();
    return {
      x: dot.x + dot.width / 2 - (hair.x + hair.width / 2),
      y: dot.y + dot.height / 2 - (hair.y + hair.height / 2),
    };
  });
}

export async function northOffset(page) {
  return page.evaluate(() => {
    const dial = document.getElementById('dial').getBoundingClientRect();
    const n = [...document.querySelectorAll('#dialRose text')].find((el) => el.textContent === 'N');
    const box = n.getBoundingClientRect();
    return {
      dx: box.x + box.width / 2 - (dial.x + dial.width / 2),
      dy: box.y + box.height / 2 - (dial.y + dial.height / 2),
    };
  });
}

export async function expectAimFits(page) {
  const fit = await page.evaluate(() => {
    const meter = document.querySelector('.meter').getBoundingClientRect();
    const dial = document.getElementById('dial').getBoundingClientRect();
    const tab = document.getElementById('tabBar').getBoundingClientRect();
    return {
      meterBottom: meter.bottom,
      dialTop: dial.top,
      tabTop: tab.top,
      innerHeight: window.innerHeight,
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
  expect(fit.dialTop).toBeGreaterThanOrEqual(0);
  expect(fit.meterBottom).toBeLessThanOrEqual(fit.tabTop + 1);
  expect(fit.tabTop).toBeLessThanOrEqual(fit.innerHeight);
  expect(fit.scrollWidth).toBeLessThanOrEqual(fit.innerWidth + 1);
}

export async function installFakeCamera(page, { deny = false } = {}) {
  await page.addInitScript((rejected) => {
    window.__gumCalls = [];
    const devices = navigator.mediaDevices || {};
    navigator.mediaDevices = devices;
    devices.getUserMedia = async (constraints) => {
      window.__gumCalls.push(JSON.parse(JSON.stringify(constraints)));
      if (rejected) throw new DOMException('denied', 'NotAllowedError');
      // A real MediaStream attached to <video> crashes this WebKit build.
      // Return a stand-in with stoppable tracks so the page can open the preview.
      return { getTracks() { return [{ stop() {} }]; } };
    };
  }, deny);
}
