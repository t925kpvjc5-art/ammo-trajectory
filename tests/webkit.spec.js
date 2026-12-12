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
  PHONES,
  setDistance,
  setWind,
} from './helpers.js';

const OUT = '/opt/cursor/artifacts';

test.beforeAll(() => {
  fs.mkdirSync(OUT, { recursive: true });
});

for (const [name, width, height] of PHONES) {
  test.describe(name, () => {
    test.use({ viewport: { width, height } });

    test('compass, back, and home', async ({ page }) => {
      await openMain(page);
      await setDistance(page, 200);
      await setWind(page, 10, 270);
      await expect(page.locator('#aimText')).toHaveText(/Hold 4\.9" left/);
      await expect(page.locator('#tabDeer')).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('#windMarker')).toHaveCount(0);
      await expectAimFits(page);
      await page.screenshot({ path: `${OUT}/${name}_compass_before_v2.png` });

      const before = await northOffset(page);
      expect(before.dy).toBeLessThan(-8);
      await dragDialClockwise(page);
      const after = await northOffset(page);
      const heading = Number(await page.locator('#dial').getAttribute('aria-valuenow'));
      expect(heading).toBeGreaterThan(180);
      expect(after.dx).toBeGreaterThan(12);
      await expect(page.locator('#aimText')).toHaveText('Aim dead on');
      const delta = await crosshairDotDelta(page);
      expect(Math.abs(delta.x)).toBeLessThan(1);
      expect(Math.abs(delta.y)).toBeLessThan(1);
      await expect(page.locator('#windMarker')).toHaveCount(0);
      await expectAimFits(page);
      await page.screenshot({ path: `${OUT}/${name}_compass_after_v2.png` });

      await page.locator('#tabHome').click();
      await expect(page.locator('#welcome')).toBeVisible();
      await expect(page.locator('[data-target="deer"]')).toHaveClass(/selected/);
      await expect(page.locator('[data-ammo="m193"]')).toHaveClass(/selected/);
      await page.screenshot({ path: `${OUT}/${name}_home.png` });
    });

    test('scan preview and manual form', async ({ page }) => {
      await installFakeCamera(page);
      await page.goto('/');
      await page.locator('#addAmmo').click();
      await page.locator('#welcomeScan').click();
      await expect(page.locator('#camView')).toBeVisible();
      await expect(page.locator('#formView')).toBeHidden();
      await expect(page.locator('#camVideo')).toBeVisible();
      await expect(page.locator('#camNote')).toContainText("can't read the box");
      const calls = await page.evaluate(() => window.__gumCalls);
      expect(calls[0].video.facingMode).toBe('environment');
      await page.screenshot({ path: `${OUT}/${name}_scan_preview.png` });

      await page.locator('#camCancel').click();
      await page.locator('#welcomeManual').click();
      await expect(page.locator('#formView')).toBeVisible();
      await expect(page.locator('#fSight')).toHaveCount(0);
      await expect(page.locator('#fVelocity')).toBeVisible();
      const heights = await page.locator('#formView input:visible, #formView select:visible').evaluateAll((els) =>
        els.map((el) => el.getBoundingClientRect().height),
      );
      for (const fieldHeight of heights) expect(fieldHeight).toBeGreaterThanOrEqual(44);
      await page.screenshot({ path: `${OUT}/${name}_manual_form.png`, fullPage: true });
    });

    test('review UI states', async ({ page }) => {
      await openMain(page);
      await expect(page.locator('#aimCaption')).toHaveText('');
      await expect(page.locator('#infoLine')).toContainText('1.5" sight height');
      await expect(page.locator('#dialHint')).toBeVisible();
      await expectAimFits(page);
      await page.screenshot({ path: `${OUT}/${name}_estimate.png` });

      await setDistance(page, 300);
      await setWind(page, 10, 270);
      await page.evaluate(() => {
        const saved = JSON.parse(localStorage.getItem('holdover.v1'));
        saved.windAt = '3:42 PM';
        localStorage.setItem('holdover.v1', JSON.stringify(saved));
      });
      await page.reload();
      await expect(page.locator('#readout')).toHaveText('300.0 yards');
      await expect(page.locator('#windChip')).toContainText('3:42 PM');
      await page.screenshot({ path: `${OUT}/${name}_reload.png` });

      await page.locator('#windChip').click();
      await expect(page.locator('#windHold')).toBeVisible();
      await expect(page.locator('#windFromName')).toHaveText('270 = W');
      await page.screenshot({ path: `${OUT}/${name}_wind_panel.png` });
      await page.screenshot({ path: `${OUT}/${name}_wind_words.png` });

      await openLoad(page, 'copper');
      await setWind(page, 0, 0);
      await setDistance(page, 400);
      expect(await crosshairInFrame(page)).toBe(true);
      await expect(page.locator('#edgeAim')).toContainText(/above|below/);
      await expect(page.locator('#windChip')).toHaveText('No wind');
      await page.screenshot({ path: `${OUT}/${name}_copper_400.png` });

      await page.locator('#tabHome').click();
      await page.locator('#editBtn').click();
      await expect(page.locator('#fVelocity')).toHaveValue('2810');
      await expect(page.locator('#fWind')).toHaveCount(0);
      await expect(page.locator('#fSight')).toHaveCount(0);
      await page.screenshot({ path: `${OUT}/${name}_preset_form.png`, fullPage: true });

      await page.locator('#formBack').click();
      await page.locator('#addAmmo').click();
      await page.locator('#welcomeManual').click();
      await page.locator('#formGo').click();
      await expect(page.locator('#formError')).toContainText('Still needs input');
      await page.screenshot({ path: `${OUT}/${name}_form_error.png` });

      await page.evaluate(() => {
        localStorage.setItem('holdover.v1', JSON.stringify({
          target: null,
          ammoId: null,
          customs: [{
            id: 'c-test',
            option: 'Test 150 gr',
            name: 'Test 150 gr',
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
        }));
      });
      await page.goto('/');
      await page.locator('[data-delete="c-test"]').click();
      await expect(page.locator('[data-delete="c-test"]')).toHaveText('Delete?');
      await page.screenshot({ path: `${OUT}/${name}_delete.png`, fullPage: true });
    });
  });
}

const LANDSCAPE = [
  ['iphone_se', 548, 375],
  ['iphone_15', 659, 393],
  ['iphone_17_pro', 681, 402],
];

for (const [name, width, height] of LANDSCAPE) {
  test.describe(`${name} landscape`, () => {
    test.use({ viewport: { width, height } });

    test('target sits beside the controls', async ({ page }) => {
      await openMain(page);
      await expect(page.locator('#turnUp')).toHaveCount(0);
      await expectAimFits(page);
      const place = await page.evaluate(() => {
        const aim = document.querySelector('.aim-box').getBoundingClientRect();
        const dial = document.getElementById('dial').getBoundingClientRect();
        return { aimRight: aim.right, dialLeft: dial.left };
      });
      expect(place.aimRight).toBeLessThanOrEqual(place.dialLeft + 4);
      await page.screenshot({ path: `${OUT}/${name}_landscape.png` });
    });
  });
}
