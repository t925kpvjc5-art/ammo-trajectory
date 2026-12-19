import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import { expectAimFits, installFakeCamera, openLoad, setDistance, setWind } from './helpers.js';

const OUT = '/opt/cursor/artifacts';

const SIZES = [
  ['w320', 320, 568, 2],
  ['iphone_se', 375, 548, 2],
  ['iphone_15', 393, 659, 2],
  ['iphone_17_pro', 402, 681, 2],
  ['phone_land', 852, 393, 1],
  ['ipad_portrait', 820, 1180, 1],
  ['ipad_landscape', 1180, 820, 1],
  ['desktop', 1440, 900, 1],
];

const PHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

test.beforeAll(() => {
  fs.mkdirSync(OUT, { recursive: true });
});

function shot(name) {
  return `${OUT}/${name}.png`;
}

async function noOverflow(page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(wide).toBe(false);
}

async function tapTargets(page) {
  const short = await page.locator('button:visible, input:visible, select:visible, #dial:visible').evaluateAll((els) =>
    els
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { id: el.id || el.className, w: Math.round(r.width), h: Math.round(r.height) };
      })
      .filter((box) => box.w < 44 || box.h < 44),
  );
  expect(short).toEqual([]);
}

async function textFits(page) {
  const clipped = await page.evaluate(() => {
    const nodes = [...document.querySelectorAll('.info, .caption, .aim-text, h1, .step, .card, .dial-readout')];
    return nodes
      .filter((el) => el.getClientRects().length && getComputedStyle(el).display !== 'none')
      .filter((el) => el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2)
      .map((el) => ({ id: el.id || el.className, text: el.textContent.slice(0, 60) }));
  });
  expect(clipped).toEqual([]);
}

for (const [name, width, height, scale] of SIZES) {
  test(`${name} screens stay in frame`, async ({ browser }) => {
    const phone = Math.min(width, height) < 500 || (width < 700 && height > width);
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: scale,
      isMobile: phone,
      hasTouch: phone,
      colorScheme: 'dark',
      userAgent: phone
        ? PHONE_UA
        : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
    });
    const page = await context.newPage();
    await installFakeCamera(page);
    await page.goto('/');
    await expect(page.locator('#welcome')).toBeVisible();
    await expect(page.locator('#tabHome')).toHaveAttribute('aria-current', 'page');
    await noOverflow(page);
    await tapTargets(page);
    await textFits(page);
    await page.screenshot({ path: shot(`${name}_tab_home`) });

    await page.locator('#tabAdd').click();
    await page.locator('#welcomeScan').click();
    await expect(page.locator('#camView')).toBeVisible();
    await expect(page.locator('#tabAdd')).toHaveAttribute('aria-current', 'page');
    await noOverflow(page);
    await tapTargets(page);
    await page.screenshot({ path: shot(`${name}_scan`) });
    await page.locator('#camCancel').click();
    await expect(page.locator('#welcomeScan')).toBeVisible();

    await page.locator('#welcomeManual').click();
    await expect(page.locator('#formView')).toBeVisible();
    await expect(page.locator('#tabAdd')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#fName')).toHaveValue('');
    await noOverflow(page);
    await tapTargets(page);
    await textFits(page);
    await page.screenshot({ path: shot(`${name}_tab_add`) });
    if (name === 'iphone_17_pro') await page.screenshot({ path: shot('iphone_17_pro_manual_after') });

    await page.locator('#tabHome').click();
    await expect(page.locator('#welcome')).toBeVisible();
    await page.locator('[data-target="deer"]').click();
    await page.locator('[data-ammo="m193"]').click();
    await page.locator('#goBtn').click();
    await expect(page.locator('#mainView')).toBeVisible();
    await setDistance(page, 200);
    await setWind(page, 10, 270);
    await page.locator('#tabDeer').click();
    await expect(page.locator('#tabDeer')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#readout')).toHaveText('200.0 yards');
    await expect(page.locator('#windChip')).toHaveText('10 mph from W');
    await expectAimFits(page);
    await noOverflow(page);
    await tapTargets(page);
    await textFits(page);
    await page.screenshot({ path: shot(`${name}_tab_deer`) });
    if (name === 'iphone_17_pro') await page.screenshot({ path: shot('iphone_17_pro_aim_after') });

    await page.locator('#windChip').click();
    await expect(page.locator('#windSheet')).toBeVisible();
    await noOverflow(page);
    await page.screenshot({ path: shot(`${name}_wind`) });
    await page.locator('#windChip').click();

    await page.locator('#tabBull').click();
    await expect(page.locator('#tabBull')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#aimCaption')).toHaveText('');
    await expect(page.locator('#infoLine')).toContainText('5.56mm M193');
    await expect(page.locator('#readout')).toHaveText('200.0 yards');
    await expect(page.locator('#windChip')).toHaveText('10 mph from W');
    await expect(page.locator('#dialReadout')).toHaveText('Facing 0° N');
    await expectAimFits(page);
    await page.screenshot({ path: shot(`${name}_tab_bullseye`) });
    if (name === 'iphone_17_pro') await page.screenshot({ path: shot('iphone_17_pro_bullseye_after') });

    if (['iphone_se', 'iphone_15', 'iphone_17_pro'].includes(name)) {
      await openLoad(page, 'copper');
      await setWind(page, 0, 0);
      await setDistance(page, 400);
      await expect(page.locator('#edgeAim')).toHaveText('');
      const edgeName = name === 'iphone_se' ? 'iphone_se_edge_after' : `${name}_copper_400`;
      await page.screenshot({ path: shot(edgeName) });
    }

    await context.close();
  });
}
