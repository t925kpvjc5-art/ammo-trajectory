import fs from 'node:fs';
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
      await expect(page.locator('#backWelcome')).toHaveText('Back');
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

      await page.locator('#backWelcome').click();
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
      await expect(page.locator('#fSight')).toHaveValue('1.5');
      const heights = await page.locator('#formView input, #formView select').evaluateAll((els) =>
        els.map((el) => el.getBoundingClientRect().height),
      );
      for (const fieldHeight of heights) expect(fieldHeight).toBeGreaterThanOrEqual(44);
      await page.screenshot({ path: `${OUT}/${name}_manual_form.png`, fullPage: true });
    });
  });
}
