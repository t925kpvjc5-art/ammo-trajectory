import { defineConfig } from '@playwright/test';

const iphone = {
  browserName: 'webkit',
  viewport: { width: 402, height: 681 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  colorScheme: 'dark',
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
};

export default defineConfig({
  testDir: 'tests',
  fullyParallel: false,
  workers: 1,
  timeout: 90000,
  expect: { timeout: 20000 },
  use: {
    baseURL: 'http://127.0.0.1:8765',
    ...iphone,
  },
  webServer: {
    command: 'python3 -m http.server 8765 --bind 127.0.0.1',
    port: 8765,
    reuseExistingServer: true,
  },
  projects: [
    { name: 'unit', testMatch: ['**/unit.spec.js', '**/scan.spec.js', '**/hold.spec.js', '**/picker.spec.js', '**/live.spec.js', '**/home.spec.js'] },
    { name: 'webkit', testMatch: ['**/webkit.spec.js', '**/shots.spec.js'] },
  ],
});
